// 20261113-chenweihua：伙伴模块演示数据开关（决策 D4）。默认开启静态演示；关闭后数据层改走后台服务。
// 依赖：vue。被依赖：demo/source、partner-shell。
// 约束：开关持久化到 localStorage；关闭后不静默回退假数据（后台报错原样冒出/显示空态），符合规范 §1.2。
import { ref } from 'vue';

const KEY = 'partner-demo-mode';
export const demoMode = ref(localStorage.getItem(KEY) !== 'off');
export const backendReady = ref(false);

export function setDemoMode(on: boolean): void {
  demoMode.value = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}
