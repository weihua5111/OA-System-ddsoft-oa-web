/**
 * 预览态控件能力声明 + 运行时表单值（纯 TS，零 Vue 依赖）。
 * 20261013-chenweihua
 *
 * 依赖：core/specific/read.ts（取值口径与 DomNode 单一来源）、core/event/actions.ts（仅类型）
 * 被依赖：engine/dom/DomNode.vue（readonly 分支渲染真控件）、preview/index.vue（链接策略）
 * 约束：
 *   1. **预览绝不写文档**：本模块只产出 NodeRuntimeOverride 补丁，写入动作由调用方
 *      执行到 nodeOverrides；这里任何函数都不接触 documentStore。
 *   2. 纯函数是为了覆盖率与可断言性 —— 组件初始化期抛错会让整块 Tab 空白（历史踩坑），
 *      逻辑放在这里可在单测里穷举，组件侧只剩一次调用。
 *   3. 空串是合法运行时值：`override.text === ''` 表示用户清空了输入框，
 *      不能用 `||` 回落文档值，否则清空后立刻又显示回旧值。
 */

import type { NodeRuntimeOverride } from '../event/actions';
import { readBool, readSingleLine } from '../specific/read';

/** 预览态可交互控件的种类。 */
export type FormControlKind = 'input' | 'textarea' | 'select' | 'checkbox' | 'switch' | 'date' | 'rate' | 'slider';

export interface FormControlSpec {
  kind: FormControlKind;
  /** 预览态渲染用的真实 HTML 标签。 */
  tag: 'input' | 'textarea' | 'select';
  valueType: 'string' | 'boolean';
}

/**
 * 控件能力声明表。
 * 编辑态与预览态读同一份声明 —— 这是「不让两套模板漂移」的唯一依据。
 */
export const FORM_CONTROL_SPECS: Record<FormControlKind, FormControlSpec> = {
  input: { kind: 'input', tag: 'input', valueType: 'string' },
  textarea: { kind: 'textarea', tag: 'textarea', valueType: 'string' },
  select: { kind: 'select', tag: 'select', valueType: 'string' },
  checkbox: { kind: 'checkbox', tag: 'input', valueType: 'boolean' },
  switch: { kind: 'switch', tag: 'input', valueType: 'boolean' },
  date: { kind: 'date', tag: 'input', valueType: 'string' },
  rate: { kind: 'rate', tag: 'input', valueType: 'string' },
  slider: { kind: 'slider', tag: 'input', valueType: 'string' }
};

export const CONTROL_KINDS = Object.keys(FORM_CONTROL_SPECS) as FormControlKind[];

const KIND_BY_NODE_TYPE: Record<string, FormControlKind> = {
  input: 'input',
  textarea: 'textarea',
  select: 'select',
  checkbox: 'checkbox',
  switch: 'switch',
  date: 'date',
  rate: 'rate',
  slider: 'slider'
};

/**
 * 节点类型 → 控件种类；非表单控件返回 null。
 * 未知类型**不猜**：猜成 input 会把任意节点变成可输入框，比不可编辑更糟。
 */
export function formControlKind(nodeType: string | undefined): FormControlKind | null {
  if (!nodeType) return null;
  return KIND_BY_NODE_TYPE[nodeType] ?? null;
}

export function isFormControlNode(nodeType: string | undefined): boolean {
  return formControlKind(nodeType) !== null;
}

export function controlSpec(kind: FormControlKind): FormControlSpec {
  return FORM_CONTROL_SPECS[kind];
}

/**
 * 运行时文本：override 优先，其次文档值。
 *
 * - 用 `!== undefined` 而非真值判断 —— `text: ''` 是用户清空后的合法状态，
 *   用`||` 回落会让用户清空输入框后立刻又显示回旧值。
 * - **占位不进这里**：它必须走真 input 的 placeholder 属性。塞进 value 会让控件
 *   一上来就非空，且 HTML 规范下placeholder 在有 value 时永不渲染。假控件时代
 *   是把占位当文本画的，接真控件后这个口径必须反过来。
 */
export function resolveRuntimeText(
  documentText: string | undefined,
  override: NodeRuntimeOverride | undefined
): string {
  const ov = override?.text;
  if (ov !== undefined) return ov;
  return documentText ?? '';
}

/**
 * 控件真实值（用于真input 的 :value 绑定）。
 * 密码型按**运行时明文长度**打点，且限6 位上限 —— 直接给 type=password 让浏览器处理，
 * 这里的掩码只用于不原生渲染的场合（如导出文本快照）。
 */
export function resolveRuntimeValue(
  props: Record<string, unknown> | undefined,
  override: NodeRuntimeOverride | undefined
): string {
  const raw = override?.text ?? readSingleLine(props?.value, '');
  if (!readBool(props?.password, false)) return raw;
  return '•'.repeat(Math.min(raw.length, 6));
}

/** 运行时布尔值：override.checked 优先，其次文档 checked。 */
export function resolveRuntimeChecked(documentChecked: boolean, override: NodeRuntimeOverride | undefined): boolean {
  const ov = override?.checked;
  return ov === undefined ? documentChecked : ov;
}

/**
 * 构造写入 runtime override 的补丁；**不写文档**。
 *
 * 返回 null 表示「无需写入」，调用方据此跳过 bump overrideTick —— 高频输入场景下
 * 这是性能关键：每次按键都触发整棵画布重渲染会让预览明显发涩。
 * 非表单控件一律拒绝，防止误把形状/按钮的文本写进运行时。
 */
export function buildRuntimeTextPatch(
  kind: FormControlKind | null,
  value: string | boolean,
  current?: NodeRuntimeOverride
): Partial<NodeRuntimeOverride> | null {
  // 用声明表反查而不是直接索引：kind 来自 node.type，
  // 存量脏数据里出现过未登记的类型，直接索引会拿到 undefined 再取 .valueType 崩掉。
  const spec = kind ? FORM_CONTROL_SPECS[kind] : undefined;
  if (!spec) return null;
  if (spec.valueType === 'boolean') {
    const next = value === true;
    if (current?.checked === next) return null;
    return { checked: next };
  }
  // 多行文本不钳制：textarea 的换行是内容的一部分，单行钳制会吃掉它。
  const next = typeof value === 'string' ? value : String(value);
  if (current?.text === next) return null;
  return { text: next };
}

export type LinkOpenMode = 'blank' | 'modal';

/**
 * 链接打开策略：**默认新标签**，与真实网页 `<a target="_blank">` 一致。
 * 非法 mode 回落 blank —— 预览态不该因为一个脏配置意外弹出 iframe 模态框。
 */
export function openLinkTargetMode(link: Record<string, unknown> | undefined | null): LinkOpenMode {
  const mode = readSingleLine(link?.mode, '');
  return mode === 'modal' ? 'modal' : 'blank';
}
