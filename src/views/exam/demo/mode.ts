// 20261115-chenweihua：考试管理系统数据源开关。默认走真实后台 /exam/*；仅当显式开启时走静态演示。
// 依赖：vue。被依赖：demo/source、exam-shell。
// 约束：开关持久化 localStorage；后台态不静默回退假数据（后台报错原样冒出/显示空态），符合规范 §1.2。
import { ref } from 'vue';

const KEY = 'exam-demo-mode';
export const demoMode = ref(localStorage.getItem(KEY) === 'on');
export const backendReady = ref(false);

export function setDemoMode(on: boolean): void {
  demoMode.value = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}
