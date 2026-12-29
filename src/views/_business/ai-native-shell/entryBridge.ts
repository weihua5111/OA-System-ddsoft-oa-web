import { ref } from 'vue';

/**
 * 20261229-chenweihua：全局悬浮助手面板与模块 AI 入口的联动桥。
 * 模块 AI 入口不再单独渲染右下角悬浮球，改由悬浮球面板内的「AI 工具」按钮触发打开抽屉。
 */
export const moduleAiEntryOpenSeq = ref(0);

export function requestOpenModuleAiEntry(): void {
  moduleAiEntryOpenSeq.value += 1;
}
