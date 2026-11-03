/**
 * 统计条形图的数据结构
 *
 * 20261026-chenweihua：单独放一个 .ts 而不是塞在组件里 ——
 * 从 .vue 文件里 import 类型在 vue-tsc 下虽然能过，但 SFC 的类型导出
 * 会把「组件」和「类型」耦合在一起，拆开后类型可以被多个页面直接复用。
 */
export interface CrmBarItem {
  /** 左侧标签 */
  label: string;
  /** 条长依据的数值 */
  value: number;
  /** 右侧展示文本；不给则用格式化后的 value */
  text?: string;
  /** 副标题（标签下方的一行小字） */
  sub?: string;
}
