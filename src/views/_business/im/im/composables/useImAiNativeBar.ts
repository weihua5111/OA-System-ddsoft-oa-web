import { ref } from 'vue';

/**
 * 20261227-chenweihua：IM 原生 AI 投影条显隐状态（模块级单例）。
 * 投影条由 wecom-chat 渲染、触发按钮在 SendBox 工具栏，两端共用同一个 ref，
 * 不依赖父组件手动监听事件，避免出现「点了按钮投影条不显示」的联动失效。
 */
export const imAiNativeBarVisible = ref(false);

/** 20261227-chenweihua：切换 AI 投影条显隐 */
export function toggleImAiNativeBar(): void {
  imAiNativeBarVisible.value = !imAiNativeBarVisible.value;
}
