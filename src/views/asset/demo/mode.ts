/**
 * 依赖：vue。
 * 被依赖：demo/source.ts、asset-shell.vue、AsTopbar.vue、各读写页面。
 * 约束：开关持久化到 localStorage；关闭后绝不静默回退静态种子，后台错误由请求层原样提示。
 */
// 20261219-chenweihua：照 partner 决策 D4 引入资产域演示开关，默认静态演示，关闭即切后台服务。
import { ref } from 'vue';

const KEY = 'asset-demo-mode';

export const demoMode = ref(localStorage.getItem(KEY) !== 'off');
export const backendReady = ref(false);

export function setDemoMode(on: boolean): void {
  demoMode.value = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}
