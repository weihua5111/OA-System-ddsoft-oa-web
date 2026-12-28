/**
 * 20261227-chenweihua：全局悬浮入口（AI 悬浮球）与 IM 消息浮层之间的显隐桥接。
 *
 * 全站只保留一个 AI 风格悬浮球，点击后不再弹出独立 AI 小窗，
 * 而是打开 IM 消息浮层（左侧会话列表顶部固定「AI 助手」虚拟会话承接 AI 对话）。
 * 两个组件都挂在 App.vue 下且为异步 chunk，因此用模块级 ref 通信，避免跨组件事件总线。
 */
import { ref } from 'vue';

/** IM 消息浮层显隐（由悬浮球置 true，浮层自身关闭/ESC/遮罩点击时置 false） */
export const imFloatModalVisible = ref(false);

/** 打开 IM 消息浮层 */
export function openImFloatModal(): void {
  imFloatModalVisible.value = true;
}

/** 设置 IM 消息浮层显隐（供弹层 v-model:show 回调使用） */
export function setImFloatModalVisible(value: boolean): void {
  imFloatModalVisible.value = value;
}
