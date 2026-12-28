/**
 * 动作目录：分组 / 显示名 / 未设置判定（文档 34 §5 / E4）。
 *
 * 意图：面板下拉与「未设置」告警只问本模块；执行器不依赖本文件。
 * 20260923-chenweihua
 */

import type { EventAction, EventActionType } from '../../types/event';

export type ActionGroupId = 'nav' | 'overlay' | 'state' | 'content' | 'data' | 'flow' | 'media' | 'comm' | 'lowcode';

/** 核心 25 + 低代码 6；顺序即下拉默认序 */
export const CORE_ACTION_TYPES: readonly EventActionType[] = [
  'navigate',
  'back',
  'openUrl',
  'scrollTo',
  'openOverlay',
  'swapOverlay',
  'closeOverlay',
  'showHide',
  'changeVariant',
  'focus',
  'resize',
  'move',
  'rotate',
  'zOrder',
  'setVariable',
  'setVariableMode',
  'conditional',
  'wait',
  'mediaPlay',
  'setText',
  'setImage',
  'enableDisable',
  'setSelected',
  'setOpacity',
  'raiseEvent'
] as const;

export const LOWCODE_ACTION_TYPES: readonly EventActionType[] = [
  'fetchData',
  'submitForm',
  'validateForm',
  'toast',
  'openDrawer',
  'refreshComponent'
] as const;

/**
 * 低代码动作中「运行时已接线」的子集；其余面板标「未实现」。
 * STUDIO-FE-08：submitForm 接入 Action Mesh（/action/invoke + HITL 回执），6 项全部实现。
 */
export const LOWCODE_IMPLEMENTED: ReadonlySet<EventActionType> = new Set([
  'toast',
  'fetchData',
  'validateForm',
  'submitForm',
  'refreshComponent',
  'openDrawer'
]);

export function isLowcodeStub(type: EventActionType): boolean {
  return (LOWCODE_ACTION_TYPES as readonly EventActionType[]).includes(type) && !LOWCODE_IMPLEMENTED.has(type);
}

export type ActionGovernanceKind = 'local' | 'managed-proxy' | 'action-mesh' | 'runtime' | 'validation';

export interface ActionCapabilityMeta {
  /** 是否需要预览 runtime（nodeOverrides/variables/overlays）才生效 */
  requiresRuntime: boolean;
  /** 是否写副作用（提交 / 受管写 Action 需 HITL 回执） */
  sideEffect: boolean;
  /** 是否可能返回 HITL 待确认回执（不得伪造成功） */
  hitl: boolean;
  /** 动作执行时的治理通道 */
  governance: ActionGovernanceKind;
  /** 运行时执行器是否已实现（与 LOWCODE_IMPLEMENTED 对齐） */
  implemented: boolean;
}

const CORE_ACTIONS_WITH_RUNTIME: ReadonlySet<EventActionType> = new Set<EventActionType>([
  'openOverlay',
  'swapOverlay',
  'closeOverlay',
  'showHide',
  'changeVariant',
  'focus',
  'resize',
  'move',
  'rotate',
  'zOrder',
  'setVariable',
  'conditional',
  'setText',
  'setImage',
  'enableDisable',
  'setSelected',
  'setOpacity',
  'raiseEvent'
]);

/**
 * STUDIO-FE-08：动作治理元数据（面板 / 审计 / 单测共用）。
 * 治理口径：
 *   - fetchData：经 PRD DataSource 受管代理（后端 data-source/proxy）；
 *   - submitForm：经 Action Mesh（/action/invoke，写操作 HITL 默认开启）；
 *   - validateForm：本地表单校验（只读）；
 *   - openDrawer / refreshComponent：驱动预览运行时状态；
 *   - toast：本地提示。
 */
export const LOWCODE_ACTION_META: Readonly<Record<EventActionType, ActionCapabilityMeta>> = {
  fetchData: { requiresRuntime: true, sideEffect: true, hitl: true, governance: 'managed-proxy', implemented: true },
  submitForm: { requiresRuntime: true, sideEffect: true, hitl: true, governance: 'action-mesh', implemented: true },
  validateForm: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'validation', implemented: true },
  toast: { requiresRuntime: false, sideEffect: false, hitl: false, governance: 'local', implemented: true },
  openDrawer: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  refreshComponent: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  // 核心动作补齐默认项，便于统一查表；未列出的动作按运行时表推断
  navigate: { requiresRuntime: false, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  back: { requiresRuntime: false, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  openUrl: { requiresRuntime: false, sideEffect: false, hitl: false, governance: 'local', implemented: true },
  scrollTo: { requiresRuntime: false, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  openOverlay: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  swapOverlay: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  closeOverlay: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  showHide: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  changeVariant: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  focus: { requiresRuntime: false, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  resize: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  move: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  rotate: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  zOrder: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  setVariable: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  setVariableMode: { requiresRuntime: false, sideEffect: false, hitl: false, governance: 'local', implemented: true },
  conditional: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  wait: { requiresRuntime: false, sideEffect: false, hitl: false, governance: 'local', implemented: true },
  mediaPlay: { requiresRuntime: false, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  setText: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  setImage: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  enableDisable: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  setSelected: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  setOpacity: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true },
  raiseEvent: { requiresRuntime: true, sideEffect: false, hitl: false, governance: 'runtime', implemented: true }
};

/** 查动作治理元数据：低代码动作取显式表，核心动作按是否依赖 runtime 推断。 */
export function actionCapabilityMeta(type: EventActionType): ActionCapabilityMeta {
  const meta = LOWCODE_ACTION_META[type];
  if (meta) return meta;
  return {
    requiresRuntime: CORE_ACTIONS_WITH_RUNTIME.has(type),
    sideEffect: false,
    hitl: false,
    governance: 'runtime',
    implemented: true
  };
}

export const ACTION_LABELS: Readonly<Record<EventActionType, string>> = {
  navigate: '跳转页面',
  back: '返回来源页面',
  openUrl: '跳转超链接',
  scrollTo: '滚动到',
  openOverlay: '打开浮层',
  swapOverlay: '切换到浮层',
  closeOverlay: '关闭浮层',
  showHide: '显示/隐藏',
  changeVariant: '切换组件状态',
  focus: '聚焦/失焦',
  resize: '调整大小',
  move: '移动',
  rotate: '旋转',
  zOrder: '图层排序',
  setVariable: '设置变量值',
  setVariableMode: '设置变量模式',
  conditional: '条件判断',
  wait: '等待',
  mediaPlay: '播放/暂停',
  setText: '设置文本',
  setImage: '设置图像',
  enableDisable: '启用/禁用',
  setSelected: '勾选/选中',
  setOpacity: '设置透明度',
  raiseEvent: '发起自定义事件',
  fetchData: '请求数据',
  submitForm: '提交表单',
  validateForm: '校验表单',
  toast: '打开提示',
  openDrawer: '打开抽屉',
  refreshComponent: '刷新组件'
};

export const ACTION_GROUPS: ReadonlyArray<{
  id: ActionGroupId;
  label: string;
  actions: readonly EventActionType[];
}> = [
  { id: 'nav', label: '导航', actions: ['navigate', 'back', 'openUrl', 'scrollTo'] },
  { id: 'overlay', label: '浮层', actions: ['openOverlay', 'swapOverlay', 'closeOverlay'] },
  {
    id: 'state',
    label: '状态',
    actions: [
      'showHide',
      'changeVariant',
      'focus',
      'resize',
      'move',
      'rotate',
      'zOrder',
      'enableDisable',
      'setSelected',
      'setOpacity'
    ]
  },
  { id: 'content', label: '内容', actions: ['setText', 'setImage'] },
  { id: 'data', label: '数据', actions: ['setVariable', 'setVariableMode', 'conditional'] },
  { id: 'flow', label: '流程', actions: ['wait'] },
  { id: 'media', label: '媒体', actions: ['mediaPlay'] },
  { id: 'comm', label: '通信', actions: ['raiseEvent'] },
  { id: 'lowcode', label: '低代码', actions: LOWCODE_ACTION_TYPES }
];

export function actionLabel(t: EventActionType): string {
  const base = ACTION_LABELS[t] ?? t;
  return isLowcodeStub(t) ? `${base}（未实现）` : base;
}

/**
 * 必须指定目标对象的动作：targetId 为空即「未设置」。
 * 20260929-chenweihua
 * 用集合表达「哪些动作认 targetId」，比在 switch 里堆 19 个 case 更直白：
 * 新增动作时要么进这张表，要么进下面 INCOMPLETE_PREDICATES，漏配一眼可见。
 */
const TARGET_REQUIRED_ACTIONS: ReadonlySet<EventActionType> = new Set<EventActionType>([
  'navigate',
  'scrollTo',
  'openOverlay',
  'swapOverlay',
  'showHide',
  'changeVariant',
  'focus',
  'resize',
  'move',
  'rotate',
  'zOrder',
  'mediaPlay',
  'setText',
  'setImage',
  'enableDisable',
  'setSelected',
  'setOpacity',
  'openDrawer',
  'refreshComponent'
]);

/**
 * 动作专属的「必填参数缺失」判定，返回 true 表示未设置完整。
 * 20260929-chenweihua（原为 isActionIncomplete 里的大 switch，等价拆成数据表）
 * 未列出的动作一律视为完整：无参动作（back / closeOverlay）与
 * 低代码未接线动作（fetchData / submitForm / validateForm）都走这条兜底。
 */
const INCOMPLETE_PREDICATES: Partial<Record<EventActionType, (action: EventAction) => boolean>> = {
  openUrl: action => !action.url?.trim(),
  wait: action => {
    // T27-04 旧数据可能把 delayMs 落成 null 或数字字符串，统一转换后再判有限性
    const delay = action.delayMs as number | string | null | undefined;
    return delay === null || delay === undefined || !Number.isFinite(Number(delay));
  },
  setVariable: action => !action.variable?.id?.trim() || action.variable.value === undefined,
  setVariableMode: action =>
    (typeof action.params?.modeId !== 'string' || !action.params.modeId.trim()) &&
    (typeof action.params?.mode !== 'string' || !action.params.mode.trim()),
  conditional: action => !action.conditions?.length,
  raiseEvent: action => !action.eventName?.trim(),
  toast: action => typeof action.params?.message !== 'string' || !action.params.message.trim()
};

/**
 * 动作必填参数是否缺失（面板「未设置」橙标）。
 * 查找顺序：专属校验 → 认 targetId 的动作 → 其余恒完整。
 */
export function isActionIncomplete(action: EventAction): boolean {
  const check = INCOMPLETE_PREDICATES[action.type];
  if (check) return check(action);
  return TARGET_REQUIRED_ACTIONS.has(action.type) ? !action.targetId?.trim() : false;
}
