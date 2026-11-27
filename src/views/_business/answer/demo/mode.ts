// 20261127-chenweihua：问答模块演示数据开关（仿 partner 决策 D4）。
// 依赖：vue。被依赖：demo/source、answer-shell（顶栏开关）。
// 约束：开发环境默认可用；生产构建默认强制走后台真实接口，仅当 .env.prod 显式
//       配置 VITE_ANSWER_DEMO=Y（演示站专用）时才放开演示分支，避免把种子数据/本地写当成线上数据。
import { ref } from 'vue';

const KEY = 'answer-demo-mode';

/** 演示模式是否可用：DEV 环境默认可用；生产由 VITE_ANSWER_DEMO=Y 显式开启 */
export const demoSupported = import.meta.env.DEV || import.meta.env.VITE_ANSWER_DEMO === 'Y';

export const demoMode = ref(demoSupported && localStorage.getItem(KEY) !== 'off');

export function setDemoMode(on: boolean): void {
  demoMode.value = demoSupported && on;
  localStorage.setItem(KEY, demoMode.value ? 'on' : 'off');
}
