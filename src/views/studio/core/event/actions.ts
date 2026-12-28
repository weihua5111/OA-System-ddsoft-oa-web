/**
 * 原型动作执行器（文档 34 §5 / §10.4 / E3-T7）。
 *
 * 意图：动作只改 runtime 快照 + 经 hooks 抛副作用；targetId 失效跳过不抛。
 * 兼容：无 runtime 时仍只跑 navigate/back/openUrl/wait（T27-04）。
 * 20260922-chenweihua（P1-T27-04）；20260923 升文档 34 全集
 */

import type { EventAction, EventTransition } from '../../types/event';
import type { BuiltinSnapshot } from './builtin';
import type { EventBus } from './bus';
import type { EvalContext } from './expression';
import { pickConditionActions } from './expression';
import { beginDebugChain, endDebugChain, waitDebugContinue } from './debugGate';
import { defaultTransition, runTween } from './transition';
import type { LowcodeExecutionResult } from './actionExecutors';
import { isLowcodeActionType } from './actionExecutors';
import { isDangerousActionUrl, nowMs } from './expressionSafety';
import { type RuntimeActionStatus, recordRuntimeAction } from './runtimeDiagnostics';

/** 节点运行期覆写（渲染层订阅；执行器不碰 DOM） */
export interface NodeRuntimeOverride {
  hidden?: boolean;
  opacity?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  rotate?: number;
  text?: string;
  /** 预览态勾选/开关的运行时值。20261013-chenweihua：与 text 分开，
   *  因为布尔值写进 text 会被表单校验当字符串读，required 判定会失真。 */
  checked?: boolean;
  imageUrl?: string;
  enabled?: boolean;
  selected?: boolean;
  focused?: boolean;
  variant?: string;
  zOrder?: string;
  /** 浮层栈序号（1-based）；有值则强制可见并抬升 z-index。20260923-chenweihua */
  overlayLayer?: number;
}

/** 动作可写的运行时子集（与 EventRuntimeState 同形，避免循环 import） */
export interface ActionRuntimeBag {
  variables: Map<string, string | number | boolean>;
  overlays: { nodeId: string; transition?: EventTransition }[];
  nodeOverrides: Map<string, NodeRuntimeOverride>;
  builtins?: BuiltinSnapshot;
  /** 覆写版本号；patch 时 +1，供预览 DomNode 订阅 */
  overrideTick?: number;
}

export interface ActionHooks {
  /** 可返回 Promise：切页过渡未完成前不跑后续动作。20260923-chenweihua */
  navigate: (pageId: string, transition?: EventTransition) => void | Promise<void>;
  back: (transition?: EventTransition) => void | Promise<void>;
  openUrl: (url: string, newWindow?: boolean) => void;
  /** 可测：注入假时钟 */
  wait?: (ms: number) => Promise<void>;
  scrollTo?: (targetId: string, align?: string) => void;
  focus?: (targetId: string, mode: 'focus' | 'blur') => void;
  mediaPlay?: (targetId: string, play?: boolean) => void;
  /** 低代码追加 */
  toast?: (message: string) => void;
  openDrawer?: (targetId: string) => void;
  fetchData?: (action: EventAction) => void | Promise<void>;
  submitForm?: (action: EventAction) => void | Promise<void>;
  validateForm?: (action: EventAction) => void | Promise<void>;
  refreshComponent?: (targetId: string) => void;
  /** 运行期告警（表达式失败 / 目标丢失） */
  warn?: (message: string) => void;
  /** Design Token 模式切换（预览/编辑器共用 store）。20260923-chenweihua（P2-T36-02） */
  setTokenMode?: (modeId: string) => void;
}

export interface ActionRunOptions {
  runtime?: ActionRuntimeBag;
  evalContext?: EvalContext;
  bus?: EventBus;
  /** capability.lowcode 开门后才执行后 6 项 */
  lowcode?: boolean;
  /**
   * STUDIO-FE-08：低代码动作统一执行器（fetchData/submitForm/validateForm/openDrawer/refreshComponent/toast）。
   * 提供时优先于旧 hooks 回调，返回结构化执行结果（含 HITL 回执），由执行器负责治理通道。
   */
  lowcodeExecutor?: (action: EventAction) => Promise<LowcodeExecutionResult>;
  /**
   * 几何覆写后通知（move/resize/rotate 触发器用）。
   * 同链内由调用方去抖，避免自触发死循环。20260923-chenweihua
   */
  onGeometryChange?: (nodeId: string, kind: 'move' | 'resize' | 'rotate') => void;
  /** showHide 导致 hidden 变化时通知。20260923-chenweihua */
  onVisibilityChange?: (nodeId: string, hidden: boolean) => void;
}

const OVERLAY_CAP = 5;

/** 同一帧内多次 patch 合并为一次 overrideTick（§10.6 P5）。20260923-chenweihua */
const pendingTickRuntimes = new Set<ActionRuntimeBag>();
let overrideRaf = 0;

function scheduleOverrideTick(runtime: ActionRuntimeBag): void {
  pendingTickRuntimes.add(runtime);
  if (overrideRaf) return;
  overrideRaf = requestAnimationFrame(() => {
    overrideRaf = 0;
    for (const rt of pendingTickRuntimes) {
      rt.overrideTick = (rt.overrideTick ?? 0) + 1;
    }
    pendingTickRuntimes.clear();
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => {
    window.setTimeout(resolve, Math.max(0, ms));
  });
}

function warn(hooks: ActionHooks, msg: string): void {
  hooks.warn?.(msg);
}

function requireTarget(action: EventAction, hooks: ActionHooks): string | null {
  const id = action.targetId?.trim();
  if (!id) {
    warn(hooks, `动作 ${action.type} 缺少 targetId，已跳过`);
    return null;
  }
  return id;
}

function patchNode(runtime: ActionRuntimeBag, nodeId: string, patch: Partial<NodeRuntimeOverride>): void {
  const prev = runtime.nodeOverrides.get(nodeId) ?? {};
  runtime.nodeOverrides.set(nodeId, { ...prev, ...patch });
  scheduleOverrideTick(runtime);
}

/** 导出给 smartAnimate 帧写入。20260923-chenweihua */
export function applyNodeOverride(
  runtime: ActionRuntimeBag,
  nodeId: string,
  patch: Partial<NodeRuntimeOverride>
): void {
  patchNode(runtime, nodeId, patch);
}

/** 一帧批量写覆写，只 bump 一次 tick（smartAnimate 热路径）。20260923-chenweihua */
export function applyNodeOverridesBatch(
  runtime: ActionRuntimeBag,
  frame: Record<string, Partial<NodeRuntimeOverride>>
): void {
  for (const id of Object.keys(frame)) {
    const patch = frame[id];
    if (!patch) continue;
    const prev = runtime.nodeOverrides.get(id) ?? {};
    runtime.nodeOverrides.set(id, { ...prev, ...patch });
  }
  scheduleOverrideTick(runtime);
}

function interpolateText(template: string, runtime: ActionRuntimeBag): string {
  return template.replace(/\{\{\s*([\p{L}_$][\p{L}\p{N}_$]*)\s*\}\}/gu, (_, name: string) => {
    if (!runtime.variables.has(name)) return '';
    return String(runtime.variables.get(name));
  });
}

function readNumber(params: EventAction['params'], key: string): number | undefined {
  const v = params?.[key];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

function readString(params: EventAction['params'], key: string): string | undefined {
  const v = params?.[key];
  return typeof v === 'string' ? v : undefined;
}

/**
 * 顺序执行动作链。未知 type / 缺参 / 低代码未开门 → 跳过。
 */
export async function runActions(
  actions: readonly EventAction[],
  hooks: ActionHooks,
  options?: ActionRunOptions
): Promise<void> {
  const runtime = options?.runtime;
  const bus = options?.bus;
  const lowcode = options?.lowcode === true;

  beginDebugChain();
  try {
    for (const action of actions) {
      const type = action.type;
      // eslint-disable-next-line no-await-in-loop -- 事件动作必须按声明顺序串行执行（等待跳转/动效/低代码调用返回后才轮到下一步）
      await waitDebugContinue(type);

      const startedAt = nowMs();
      let actionStatus: RuntimeActionStatus = isLowcodeActionType(type) && !lowcode ? 'skipped' : 'success';
      let actionDetail: string | undefined;
      try {
      if (type === 'navigate') {
        const id = action.targetId?.trim();
        // eslint-disable-next-line no-await-in-loop -- 事件动作必须按声明顺序串行执行（等待跳转/动效/低代码调用返回后才轮到下一步）
        if (id) await hooks.navigate(id, action.transition);
        else warn(hooks, 'navigate 缺少 targetId，已跳过');
        continue;
      }
      if (type === 'back') {
        // eslint-disable-next-line no-await-in-loop -- 事件动作必须按声明顺序串行执行（等待跳转/动效/低代码调用返回后才轮到下一步）
        await hooks.back(action.transition);
        continue;
      }
      if (type === 'openUrl') {
        const url = action.url?.trim();
        if (!url) warn(hooks, 'openUrl 缺少 url，已跳过');
        else if (isDangerousActionUrl(url)) warn(hooks, `openUrl 协议被拦截：${url.slice(0, 24)}`);
        else hooks.openUrl(url, action.newWindow);
        continue;
      }
      if (type === 'wait') {
        const ms = Number(action.delayMs) || 0;
        // eslint-disable-next-line no-await-in-loop -- 事件动作必须按声明顺序串行执行（等待跳转/动效/低代码调用返回后才轮到下一步）
        await (hooks.wait ?? sleep)(ms);
        continue;
      }
      if (type === 'setVariableMode') {
        const modeId =
          (typeof action.params?.modeId === 'string' ? action.params.modeId.trim() : '') ||
          (typeof action.params?.mode === 'string' ? action.params.mode.trim() : '');
        if (!modeId) {
          warn(hooks, 'setVariableMode 缺少 modeId，已跳过');
          continue;
        }
        if (!hooks.setTokenMode) {
          warn(hooks, 'setVariableMode 未接线 setTokenMode，已跳过');
          continue;
        }
        hooks.setTokenMode(modeId);
        continue;
      }
      if (type === 'scrollTo') {
        const id = requireTarget(action, hooks);
        if (id) hooks.scrollTo?.(id, readString(action.params, 'align'));
        continue;
      }

      // —— 以下依赖 runtime ——
      if (!runtime) {
        if (
          type === 'setVariable' ||
          type === 'conditional' ||
          type === 'openOverlay' ||
          type === 'closeOverlay' ||
          type === 'swapOverlay'
        ) {
          warn(hooks, `动作 ${type} 需要 runtime，已跳过`);
        }
        if (type === 'focus') {
          const id = requireTarget(action, hooks);
          const mode = action.mode === 'blur' ? 'blur' : 'focus';
          if (id) hooks.focus?.(id, mode);
        } else if (type === 'mediaPlay') {
          const id = requireTarget(action, hooks);
          if (id) hooks.mediaPlay?.(id, action.params?.play !== false);
        } else if (lowcode) {
          // eslint-disable-next-line no-await-in-loop -- 事件动作必须按声明顺序串行执行（等待跳转/动效/低代码调用返回后才轮到下一步）
          const lowResult = await runLowcode(action, hooks, options);
          if (lowResult) {
            actionStatus = lowResult.status;
            actionDetail = lowResult.message;
          }
        }
        continue;
      }

      if (type === 'setVariable') {
        const key =
          action.variable?.id?.trim() ||
          (typeof action.params?.name === 'string' ? action.params.name.trim() : '') ||
          '';
        if (!key) {
          warn(hooks, 'setVariable 缺少变量名，已跳过');
          continue;
        }
        const value = action.variable?.value ?? action.params?.value;
        if (value === undefined) {
          warn(hooks, `setVariable ${key} 缺少值，已跳过`);
          continue;
        }
        if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
          runtime.variables.set(key, value);
        }
        continue;
      }

      if (type === 'conditional') {
        const ctx: EvalContext = options?.evalContext ?? {
          variables: runtime.variables,
          builtins: runtime.builtins
        };
        const next = pickConditionActions(action.conditions, ctx);
        // eslint-disable-next-line no-await-in-loop -- 事件动作必须按声明顺序串行执行（等待跳转/动效/低代码调用返回后才轮到下一步）
        if (next.length) await runActions(next, hooks, options);
        continue;
      }

      if (type === 'openOverlay') {
        const id = requireTarget(action, hooks);
        if (!id) continue;
        if (runtime.overlays.length >= OVERLAY_CAP) {
          warn(hooks, '浮层已达 5 层上限，已跳过 openOverlay');
          continue;
        }
        const tr = defaultTransition(action.transition);
        runtime.overlays.push({ nodeId: id, transition: action.transition });
        // 非即时：从透明淡入（与页过渡共用缓动）。20260923-chenweihua
        if (tr.type !== 'instant' && tr.durationMs > 0) {
          patchNode(runtime, id, { opacity: 0, hidden: false });
          // eslint-disable-next-line no-await-in-loop -- 事件动作必须按声明顺序串行执行（等待跳转/动效/低代码调用返回后才轮到下一步）
          await runTween({
            transition: tr,
            onFrame(t) {
              patchNode(runtime, id, { opacity: t, hidden: false });
            }
          });
        } else {
          scheduleOverrideTick(runtime);
        }
        continue;
      }
      if (type === 'swapOverlay') {
        const id = requireTarget(action, hooks);
        if (!id) continue;
        if (!runtime.overlays.length) {
          runtime.overlays.push({ nodeId: id, transition: action.transition });
        } else {
          runtime.overlays[runtime.overlays.length - 1] = {
            nodeId: id,
            transition: action.transition
          };
        }
        scheduleOverrideTick(runtime);
        continue;
      }
      if (type === 'closeOverlay') {
        runtime.overlays.pop();
        scheduleOverrideTick(runtime);
        continue;
      }

      if (type === 'showHide') {
        const id = requireTarget(action, hooks);
        if (!id) continue;
        const cur = runtime.nodeOverrides.get(id)?.hidden ?? false;
        let hidden = cur;
        if (action.mode === 'show') hidden = false;
        else if (action.mode === 'hide') hidden = true;
        else hidden = !cur;
        if (hidden !== cur) {
          patchNode(runtime, id, { hidden });
          options?.onVisibilityChange?.(id, hidden);
        }
        continue;
      }
      if (type === 'changeVariant') {
        const id = requireTarget(action, hooks);
        const variant = readString(action.params, 'variant') ?? readString(action.params, 'value');
        if (id && variant != null) patchNode(runtime, id, { variant });
        continue;
      }
      if (type === 'focus') {
        const id = requireTarget(action, hooks);
        const mode = action.mode === 'blur' ? 'blur' : 'focus';
        if (id) {
          patchNode(runtime, id, { focused: mode === 'focus' });
          hooks.focus?.(id, mode);
        }
        continue;
      }
      if (type === 'resize') {
        const id = requireTarget(action, hooks);
        if (!id) continue;
        const width = readNumber(action.params, 'width') ?? readNumber(action.params, 'w');
        const height = readNumber(action.params, 'height') ?? readNumber(action.params, 'h');
        if (width == null && height == null) continue;
        patchNode(runtime, id, {
          ...(width != null ? { width } : {}),
          ...(height != null ? { height } : {})
        });
        options?.onGeometryChange?.(id, 'resize');
        continue;
      }
      if (type === 'move') {
        const id = requireTarget(action, hooks);
        if (!id) continue;
        const x = readNumber(action.params, 'x');
        const y = readNumber(action.params, 'y');
        if (x == null && y == null) continue;
        patchNode(runtime, id, {
          ...(x != null ? { x } : {}),
          ...(y != null ? { y } : {})
        });
        options?.onGeometryChange?.(id, 'move');
        continue;
      }
      if (type === 'rotate') {
        const id = requireTarget(action, hooks);
        const angle = readNumber(action.params, 'angle') ?? readNumber(action.params, 'rotate');
        if (id && angle != null) {
          patchNode(runtime, id, { rotate: angle });
          options?.onGeometryChange?.(id, 'rotate');
        }
        continue;
      }
      if (type === 'zOrder') {
        const id = requireTarget(action, hooks);
        const dir = readString(action.params, 'direction') ?? readString(action.params, 'z');
        if (id && dir) patchNode(runtime, id, { zOrder: dir });
        continue;
      }
      if (type === 'setText') {
        const id = requireTarget(action, hooks);
        const raw = readString(action.params, 'text') ?? readString(action.params, 'value') ?? '';
        if (id) patchNode(runtime, id, { text: interpolateText(raw, runtime) });
        continue;
      }
      if (type === 'setImage') {
        const id = requireTarget(action, hooks);
        const url = readString(action.params, 'url') ?? action.url?.trim() ?? '';
        if (id && url) patchNode(runtime, id, { imageUrl: url });
        continue;
      }
      if (type === 'enableDisable') {
        const id = requireTarget(action, hooks);
        if (!id) continue;
        const enabled = action.mode !== 'disable';
        patchNode(runtime, id, { enabled });
        continue;
      }
      if (type === 'setSelected') {
        const id = requireTarget(action, hooks);
        if (!id) continue;
        const selected = action.mode !== 'unchecked';
        patchNode(runtime, id, { selected });
        continue;
      }
      if (type === 'setOpacity') {
        const id = requireTarget(action, hooks);
        let opacity = readNumber(action.params, 'opacity');
        if (opacity != null && opacity > 1) opacity /= 100;
        if (id && opacity != null) {
          patchNode(runtime, id, { opacity: Math.min(1, Math.max(0, opacity)) });
        }
        continue;
      }
      if (type === 'mediaPlay') {
        const id = requireTarget(action, hooks);
        if (id) hooks.mediaPlay?.(id, action.params?.play !== false);
        continue;
      }
      if (type === 'raiseEvent') {
        const name = action.eventName?.trim();
        if (!name) {
          warn(hooks, 'raiseEvent 缺少 eventName，已跳过');
          continue;
        }
        bus?.raise(name, action.eventParams);
        continue;
      }

      if (lowcode) {
        // eslint-disable-next-line no-await-in-loop -- 事件动作必须按声明顺序串行执行（等待跳转/动效/低代码调用返回后才轮到下一步）
        const lowResult = await runLowcode(action, hooks, options);
        if (lowResult) {
          actionStatus = lowResult.status;
          actionDetail = lowResult.message;
        }
      }
      } catch (err) {
        actionStatus = 'error';
        actionDetail = err instanceof Error ? err.message : String(err);
        throw err;
      } finally {
        recordRuntimeAction({
          type,
          status: actionStatus,
          durationMs: nowMs() - startedAt,
          detail: actionDetail,
          nodeId: action.targetId
        });
      }
    }
  } finally {
    endDebugChain();
  }
}

async function runLowcode(
  action: EventAction,
  hooks: ActionHooks,
  options?: ActionRunOptions
): Promise<LowcodeExecutionResult | undefined> {
  if (options?.lowcodeExecutor) {
    return options.lowcodeExecutor(action);
  }
  switch (action.type) {
    case 'toast': {
      const msg = typeof action.params?.message === 'string' ? action.params.message : '';
      if (msg) hooks.toast?.(msg);
      break;
    }
    case 'openDrawer': {
      const id = action.targetId?.trim();
      if (id && hooks.openDrawer) hooks.openDrawer(id);
      else warn(hooks, 'openDrawer 尚未接入预览壳，已跳过');
      break;
    }
    case 'fetchData':
      if (hooks.fetchData) await hooks.fetchData(action);
      else warn(hooks, 'fetchData 尚未接入，已跳过');
      break;
    case 'submitForm':
      if (hooks.submitForm) await hooks.submitForm(action);
      else warn(hooks, 'submitForm 尚未接入，已跳过');
      break;
    case 'validateForm':
      if (hooks.validateForm) await hooks.validateForm(action);
      else warn(hooks, 'validateForm 尚未接入，已跳过');
      break;
    case 'refreshComponent': {
      const id = action.targetId?.trim();
      if (id && hooks.refreshComponent) hooks.refreshComponent(id);
      else warn(hooks, 'refreshComponent 尚未接入，已跳过');
      break;
    }
    default:
      break;
  }
  return undefined;
}
