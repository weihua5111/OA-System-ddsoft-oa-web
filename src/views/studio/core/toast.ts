/**
 * Studio 模块内的轻量提示队列。
 *
 * 收藏、删除这类一次性操作必须给出成败反馈：原先只在页面顶部写一行 errorText，
 * 列表滚到下面时根本看不到，失败就变成了「点了没反应」。
 *
 * 依赖：vue（ref）
 * 被依赖：components/ToastHost.vue（渲染）、index.vue（调用）
 * 约束：
 *   1. 队列放在模块作用域而不是组件里 —— 提示条要能在组件卸载前把话说完，
 *      也免得每个页面各存一份。测试里用 __resetToastsForTest 清干净（避免用例互相串味）。
 *   2. 成功文案由调用方给全（「已收藏」而不是「操作成功」），这里不做文案拼装，
 *      否则失败原因这种带上下文的句子会被套上一层壳。
 */

import { ref } from 'vue';

export type StudioToastKind = 'success' | 'error';

export interface StudioToastItem {
  id: number;
  text: string;
  kind: StudioToastKind;
}

/** 提示停留时长：够读完一句短文案，又不至于堆在屏幕上挡操作 */
const TOAST_TTL_MS = 2600;
/** 同时最多显示几条。超出丢最早的那条，连点收藏时不会叠成一片 */
const MAX_TOASTS = 3;

export const toasts = ref<StudioToastItem[]>([]);

let nextId = 0;

/**
 * 推一条提示。
 *
 * @param text 展示文案；空串直接忽略，避免出现一个没有内容的色块
 * @param kind 成功 / 失败，只影响配色与图标
 */
export function notify(text: string, kind: StudioToastKind = 'success'): void {
  if (!text) return;
  nextId += 1;
  const item: StudioToastItem = { id: nextId, text, kind };
  toasts.value = [...toasts.value, item].slice(-MAX_TOASTS);
  setTimeout(() => dismissToast(item.id), TOAST_TTL_MS);
}

/** 手动关掉一条（点击提示条，或到时自动关） */
export function dismissToast(id: number): void {
  toasts.value = toasts.value.filter(item => item.id !== id);
}

/** 仅供测试：清空队列，免得上一条用例的提示漏到下一条 */
export function resetToastsForTest(): void {
  toasts.value = [];
  nextId = 0;
}
