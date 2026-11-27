// 20261127-chenweihua：问答模块演示数据开关（仿 partner 决策 D4）。
// 依赖：vue。被依赖：demo/source、answer-shell（顶栏开关）。
// 约束：仅开发环境可用；生产环境强制走后台真实接口，避免把种子数据/本地写当成线上数据。
import { ref } from 'vue';

const KEY = 'answer-demo-mode';

/** 生产构建必须为 false：开关隐藏、演示分支不可达、种子 chunk 不加载 */
export const demoSupported = import.meta.env.DEV;

export const demoMode = ref(demoSupported && localStorage.getItem(KEY) !== 'off');

export function setDemoMode(on: boolean): void {
  demoMode.value = demoSupported && on;
  localStorage.setItem(KEY, demoMode.value ? 'on' : 'off');
}
