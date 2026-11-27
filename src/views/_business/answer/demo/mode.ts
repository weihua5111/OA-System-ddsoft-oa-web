// 20261127-chenweihua：问答模块演示数据开关（仿 partner 决策 D4）。
// 依赖：vue。被依赖：demo/source、answer-shell（顶栏开关）。
// 约束：开关持久化 localStorage；默认开启静态演示；关闭后读写走后台真实接口，不静默回退假数据。
import { ref } from 'vue';

const KEY = 'answer-demo-mode';

export const demoMode = ref(localStorage.getItem(KEY) !== 'off');

export function setDemoMode(on: boolean): void {
  demoMode.value = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}
