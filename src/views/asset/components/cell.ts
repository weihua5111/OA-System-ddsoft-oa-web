// 20261219-chenweihua：表格单元格渲染助手（状态徽章 / 金额 / 主副两行）。
// 依赖：vue h、naive-ui NTag。被依赖：各列表页的 columns 定义。
// 约束：状态值必须先映射成中文再渲染（UI 规范 §9.3）；金额统一 tabular-nums，数值列字重 600 只留给关键数值。

import { h } from 'vue';
import { NTag } from 'naive-ui';

export type TagTone = 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error';

/** 语义色查表：避免嵌套三元（eslint no-nested-ternary），未命中回落默认值 */
export function toneFrom(map: Record<string, TagTone>, key: string, fallback: TagTone = 'default'): TagTone {
  return map[key] ?? fallback;
}

/** 状态徽章：无圆点、无多重编码，只留浅底 + 彩字（UI 规范 §9.4） */
export function tagCell(label: string, tone: TagTone = 'default') {
  return h(NTag, { size: 'small', bordered: false, type: tone }, { default: () => label });
}

/** 金额单元格：千分位 + 等宽数字 */
export function moneyCell(text: string) {
  return h('span', { class: 'cell-money' }, text);
}

/** 关键数值（数量、金额、比率） */
export function numCell(text: string | number) {
  return h('span', { class: 'cell-num' }, String(text));
}

/** 主副两行：主文本 13px/500，副文本 12px/弱化，两行都截断不折行 */
export function twoLineCell(main: string, sub?: string) {
  // 主副文本相同（如位置树根节点的 name 与 path 都是「临高智能制造园」）时只渲染主行，避免同一段文字显示两遍
  const showSub = Boolean(sub) && sub !== main;
  return h('div', { class: 'cell-two' }, [
    h('strong', { class: 'cell-main' }, main),
    showSub ? h('span', { class: 'cell-sub' }, sub) : null
  ]);
}
