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
export type FormControlKind =
  | 'input'
  | 'textarea'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'switch'
  | 'date'
  | 'rate'
  | 'slider'
  // 20261028-chenweihua：这四类此前只在 capabilities.ts 里声明了 formControl 能力，
  // 却没有在这里登记 kind —— 结果 isLiveXxx() 查不到控件种类、模板里又没有
  // `&& !readonly` 守卫，预览态继续渲染成 div+span 静态稿，DOM 上不存在任何可聚焦元素。
  // 表现就是「点了没反应、也不报错」。登记 kind 是让它们能拿到真控件的前提。
  | 'cascader'
  | 'treeSelect'
  | 'upload'
  | 'transfer';

export interface FormControlSpec {
  kind: FormControlKind;
  /** 预览态渲染用的真实 HTML 标签。 */
  tag: 'input' | 'textarea' | 'select' | 'div';
  /**
   * 运行时值的存储口径：
   * - `text`：字符串存 text（input/textarea/select/date/slider/rate/upload/cascader/treeSelect）
   * - `boolean`：布尔存 checked（switch）
   * - `index`：字符串索引存 text（radio —— 一个节点代表一组单选项，
   *   要表达的是「第几项选中」，与单个布尔不是一回事）
   * - `list`：多个字符串存 text（checkbox 组、transfer 已选项 —— 一个节点承载多项选中/多项搬运）
   */
  valueType: 'text' | 'boolean' | 'index' | 'list';
}

/**
 * 控件能力声明表。
 * 编辑态与预览态读同一份声明 —— 这是「不让两套模板漂移」的唯一依据。
 */
export const FORM_CONTROL_SPECS: Record<FormControlKind, FormControlSpec> = {
  input: { kind: 'input', tag: 'input', valueType: 'text' },
  textarea: { kind: 'textarea', tag: 'textarea', valueType: 'text' },
  select: { kind: 'select', tag: 'select', valueType: 'text' },
  // checkbox 一组多个选中，用「选中项下标列表」表达；单个布尔会让点任一项点亮整组。
  checkbox: { kind: 'checkbox', tag: 'input', valueType: 'list' },
  // radio 一个节点承载一组选项，用索引表达选中项，不能退化成布尔。
  radio: { kind: 'radio', tag: 'input', valueType: 'index' },
  switch: { kind: 'switch', tag: 'input', valueType: 'boolean' },
  date: { kind: 'date', tag: 'input', valueType: 'text' },
  rate: { kind: 'rate', tag: 'div', valueType: 'text' },
  slider: { kind: 'slider', tag: 'input', valueType: 'text' },
  // 级联与树选在预览态退化成原生 <select>：层级用缩进/路径前缀表达，
  // 值走 text（级联存 `省 / 市` 全路径，树选存节点名）。
  cascader: { kind: 'cascader', tag: 'select', valueType: 'text' },
  treeSelect: { kind: 'treeSelect', tag: 'select', valueType: 'text' },
  // upload 用原生 <input type=file> 承载：文件选择器交给操作系统，JS 只管校验与留名。
  upload: { kind: 'upload', tag: 'input', valueType: 'text' },
  // transfer 的运行时值 = 右栏（已选）条目，多个用换行连接。
  transfer: { kind: 'transfer', tag: 'div', valueType: 'list' }
};

export const CONTROL_KINDS = Object.keys(FORM_CONTROL_SPECS) as FormControlKind[];

const KIND_BY_NODE_TYPE: Record<string, FormControlKind> = {
  input: 'input',
  textarea: 'textarea',
  select: 'select',
  checkbox: 'checkbox',
  radio: 'radio',
  switch: 'switch',
  date: 'date',
  rate: 'rate',
  slider: 'slider',
  cascader: 'cascader',
  treeSelect: 'treeSelect',
  upload: 'upload',
  transfer: 'transfer'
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
  // list 型（多选、穿梭框）一个节点承载多项，单值写进来会把整组点亮。
  // 走 buildRuntimeIndexPatch，这里一律拒绝 —— 静默接受过是 20261028「点一个选中一片」的成因。
  if (spec.valueType === 'list') return null;
  if (spec.valueType === 'boolean') {
    const next = value === true;
    if (current?.checked === next) return null;
    return { checked: next };
  }
  // index 与 text 同走text 字段：radio 存的是「第几项」，其余控件存的是用户输入。
  // 两者共用字段是有意的 —— 同一个节点不会同时是 radio 又是输入框。
  // 多行文本不钳制：textarea 的换行是内容的一部分，单行钳制会吃掉它。
  const next = typeof value === 'string' ? value : String(value);
  if (current?.text === next) return null;
  return { text: next };
}

// ---------- 列表型运行时值（多选框组 / 穿梭框） ----------
// 编码口径：`override.text` = 选中项在**该控件自有选项数组**里的下标，升序、逗号分隔（`1,3,4`）。
// 为什么存下标而不是存文本：
//   1. 选项文本由设计器随时可改，存文本会在改名后丢选中态；下标跟着选项数组走。
//   2. 表单提交只读 override.text（usePrototypeRuntime 的 validateFormTree），
//      借用 checked 的单个布尔根本装不下「选中了哪几项」。
//   3. 下标不含逗号与换行，分隔符无歧义。
// 空串是合法值（＝一项都没选），因此判定「有没有交互过」必须用 `!== undefined`。

/** 解析下标列表；脏片段直接丢弃，不让一个 NaN 毁掉整组选中态。 */
function parseIndexList(raw: string): number[] {
  const out: number[] = [];
  for (const part of raw.split(',')) {
    const seg = part.trim();
    const n = Number(seg);
    // 空片段必须先挡掉（seg 为空 → 条件短路）：Number('') === 0 是合法整数，
    // 不挡的话「一项都没选」的空串会被解析成「选中第 0 项」——多选框取消全部选中后又自动亮起第一项。
    if (seg && Number.isInteger(n) && n >= 0 && !out.includes(n)) out.push(n);
  }
  return out.sort((a, b) => a - b);
}

/**
 * 列表型控件的选中下标。
 * override 缺省时用文档态（每行的布尔标志）换算，保证「没点过」时预览与设计稿一致。
 */
export function resolveRuntimeIndices(
  optionCount: number,
  documentFlags: boolean[],
  override: NodeRuntimeOverride | undefined
): number[] {
  const ov = override?.text;
  if (ov === undefined) {
    const out: number[] = [];
    for (let i = 0; i < optionCount; i += 1) if (documentFlags[i] === true) out.push(i);
    return out;
  }
  // 越界下标（选项被删过）静默剔除，模板上取不到对应行也就不会误亮。
  return parseIndexList(ov).filter(i => i < optionCount);
}

/** 取反下标 index，返回新的升序下标数组。 */
export function toggleRuntimeIndex(selected: number[], index: number): number[] {
  return selected.includes(index) ? selected.filter(i => i !== index) : [...selected, index].sort((a, b) => a - b);
}

/** 穿梭框按标签回落成下标：文档 target 里的标签在 source 中逐个匹配，匹配不到的忽略。 */
export function indicesByLabels(source: string[], labels: string[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < source.length; i += 1) if (labels.includes(source[i] as string)) out.push(i);
  return out;
}

/** 列表型补丁：下标数组写回 text。未变化返回 null（同 buildRuntimeTextPatch 的省渲染约定）。 */
export function buildRuntimeIndexPatch(
  kind: FormControlKind | null,
  selected: number[],
  current?: NodeRuntimeOverride
): Partial<NodeRuntimeOverride> | null {
  const spec = kind ? FORM_CONTROL_SPECS[kind] : undefined;
  if (!spec || spec.valueType !== 'list') return null;
  const next = selected.join(',');
  if (current?.text === next) return null;
  return { text: next };
}

// 链接打开策略不在本模块：core/elementLink.ts 已有 ElementLink.openType
// （modal/blank）+ resolveLinkTarget 全套解析与尺寸档位，重复实现必然两处漂移。
// 预览端的默认打开方式属于「默认配置」问题，应改 ELEMENT_LINK_DEFAULT.openType，
// 而不是在这里另开一套判定。
