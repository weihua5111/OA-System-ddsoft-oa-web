/**
 * 预览端原型运行时状态机（文档 34 §10 / E3-T8）。
 *
 * 意图：页生命周期、导航历史、浮层栈、变量表、节点覆写；零写文档。
 * 兼容：PrototypeRuntimeState 别名保留，旧 click 链仍走 hooks.navigate。
 * 20260922-chenweihua（P1-T27-04）；20260923 升文档 34
 */

import type { ComponentSchema } from '../../types/schema';
import type { EventTransition, EventTrigger, StudioEvent, VariableDef } from '../../types/event';
import type { BuiltinSnapshot } from './builtin';
import { emptyBuiltinSnapshot } from './builtin';
import type { EventBus } from './bus';
import { type ActionHooks, type ActionRunOptions, type NodeRuntimeOverride, runActions } from './actions';

const HISTORY_CAP = 50;
const OVERLAY_CAP = 5;

export type { NodeRuntimeOverride };

export interface HistoryEntry {
  pageId: string;
  scroll?: number;
}

export interface OverlayEntry {
  nodeId: string;
  transition?: EventTransition;
}

/**
 * 预览运行时唯一状态（§10.1）。
 * 动作执行器只改它；DOM 由渲染层订阅。
 */
export interface EventRuntimeState {
  currentPageId: string;
  overlays: OverlayEntry[];
  variables: Map<string, string | number | boolean>;
  history: HistoryEntry[];
  nodeOverrides: Map<string, NodeRuntimeOverride>;
  builtins: BuiltinSnapshot;
  /** 单调触发序号（调试日志用，不用时间戳） */
  seq: number;
  /** 节点覆写变更序号（预览 DomNode 订阅） */
  overrideTick: number;
}

/** @deprecated 用 EventRuntimeState；保留字段子集兼容 usePrototypeRuntime */
export type PrototypeRuntimeState = EventRuntimeState;

export function createEventRuntime(initialPageId: string, variableDefs?: readonly VariableDef[]): EventRuntimeState {
  const variables = new Map<string, string | number | boolean>();
  if (variableDefs) {
    for (const v of variableDefs) {
      // 用 name 作键：表达式写变量名；id 同时挂一份便于 setVariable 用 id
      variables.set(v.name, v.defaultValue);
      if (v.id && v.id !== v.name) variables.set(v.id, v.defaultValue);
    }
  }
  return {
    currentPageId: initialPageId,
    overlays: [],
    variables,
    history: [],
    nodeOverrides: new Map(),
    builtins: emptyBuiltinSnapshot(),
    seq: 0,
    overrideTick: 0
  };
}

/** 兼容旧名 */
export function createPrototypeRuntime(initialPageId: string): EventRuntimeState {
  return createEventRuntime(initialPageId);
}

export function runtimeNavigate(state: EventRuntimeState, pageId: string, scroll?: number): void {
  if (!pageId || pageId === state.currentPageId) return;
  state.history.push({ pageId: state.currentPageId, scroll });
  if (state.history.length > HISTORY_CAP) state.history.shift();
  state.currentPageId = pageId;
  // 切页清浮层与节点覆写（局部变量随页走；全局变量保留在 Map）
  state.overlays.length = 0;
  state.nodeOverrides.clear();
}

export function runtimeBack(state: EventRuntimeState): boolean {
  const prev = state.history.pop();
  if (!prev) return false;
  state.currentPageId = prev.pageId;
  state.overlays.length = 0;
  state.nodeOverrides.clear();
  return true;
}

/** 浮层入栈；超 5 层返回 false */
export function runtimeOpenOverlay(state: EventRuntimeState, nodeId: string, transition?: EventTransition): boolean {
  if (!nodeId || state.overlays.length >= OVERLAY_CAP) return false;
  state.overlays.push({ nodeId, transition });
  return true;
}

export function runtimeCloseOverlay(state: EventRuntimeState): boolean {
  return state.overlays.pop() != null;
}

/** 事件是否启用；旧数据无 enabled 字段视为 true */
function isEventEnabled(e: StudioEvent): boolean {
  return e.enabled !== false;
}

/** 收集节点上指定 trigger 的已启用事件（按数组顺序）；可选按 triggerParam 精确匹配（keyDown 的 event.code）。20260923-chenweihua */
export function eventsForTrigger(
  node: ComponentSchema | null | undefined,
  trigger: EventTrigger,
  triggerParam?: number | string
): StudioEvent[] {
  const list = node?.events;
  if (!list?.length) return [];
  return list.filter(e => {
    if (e.trigger !== trigger || !isEventEnabled(e)) return false;
    if (triggerParam === undefined) return true;
    return e.triggerParam === triggerParam || String(e.triggerParam) === String(triggerParam);
  });
}

export function pageEventsForTrigger(
  events: readonly StudioEvent[] | null | undefined,
  trigger: EventTrigger,
  triggerParam?: number | string
): StudioEvent[] {
  if (!events?.length) return [];
  return events.filter(e => {
    if (e.trigger !== trigger || !isEventEnabled(e)) return false;
    if (triggerParam === undefined) return true;
    return e.triggerParam === triggerParam || String(e.triggerParam) === String(triggerParam);
  });
}

/**
 * 页面生命周期派发顺序：load → ready → show（§10.2）。
 * 调用方负责在首帧后插入 ready；本函数一次跑完三条链便于单测。
 */
export async function dispatchPageLifecycle(
  pageEvents: readonly StudioEvent[] | null | undefined,
  hooks: ActionHooks,
  state: EventRuntimeState,
  phases: readonly EventTrigger[] = ['pageLoad', 'pageReady', 'pageShow']
): Promise<void> {
  for (const phase of phases) {
    const events = pageEventsForTrigger(pageEvents, phase);
    if (!events.length) continue;
    state.seq += 1;
    const actions = events.flatMap(e => e.actions);
    // eslint-disable-next-line no-await-in-loop -- 节点触发器按顺序执行，前一个动作可能改变后一个的前置条件
    await runActions(actions, hooks, {
      runtime: state,
      evalContext: { variables: state.variables, builtins: state.builtins }
    });
  }
}

/** 点击节点：合并该节点全部 click 事件的动作链 */
export async function dispatchNodeClick(
  node: ComponentSchema | null | undefined,
  hooks: ActionHooks,
  state?: EventRuntimeState,
  options?: { lowcode?: boolean }
): Promise<boolean> {
  return dispatchNodeTrigger(node, 'click', hooks, state, options);
}

/**
 * 按触发器分发节点事件。无匹配返回 false。
 * options.triggerParam：keyDown 等需精确匹配 event.code。20260923-chenweihua
 */
export async function dispatchNodeTrigger(
  node: ComponentSchema | null | undefined,
  trigger: EventTrigger,
  hooks: ActionHooks,
  state?: EventRuntimeState,
  options?: {
    lowcode?: boolean;
    /** STUDIO-FE-08：低代码动作结构化执行器（uniform preview/publish runtime） */
    lowcodeExecutor?: ActionRunOptions['lowcodeExecutor'];
    triggerParam?: number | string;
    bus?: EventBus;
    onGeometryChange?: (nodeId: string, kind: 'move' | 'resize' | 'rotate') => void;
    onVisibilityChange?: (nodeId: string, hidden: boolean) => void;
  }
): Promise<boolean> {
  const events = eventsForTrigger(node, trigger, options?.triggerParam);
  if (!events.length) return false;
  if (state) state.seq += 1;
  const actions = events.flatMap(e => e.actions);
  await runActions(
    actions,
    hooks,
    state
      ? {
          runtime: state,
          evalContext: { variables: state.variables, builtins: state.builtins },
          bus: options?.bus,
          lowcode: options?.lowcode === true,
          lowcodeExecutor: options?.lowcodeExecutor,
          onGeometryChange: options?.onGeometryChange,
          onVisibilityChange: options?.onVisibilityChange
        }
      : {
          bus: options?.bus,
          ...(options?.lowcode ? { lowcode: true } : {}),
          ...(options?.lowcodeExecutor ? { lowcodeExecutor: options.lowcodeExecutor } : {}),
          onGeometryChange: options?.onGeometryChange,
          onVisibilityChange: options?.onVisibilityChange
        }
  );
  return true;
}

/** @deprecated 历史字段别名：旧代码读 activePageId */
export function getActivePageId(state: EventRuntimeState): string {
  return state.currentPageId;
}
