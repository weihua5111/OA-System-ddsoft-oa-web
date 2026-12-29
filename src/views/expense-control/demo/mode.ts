// 20261229-chenweihua：费控模块演示数据开关（默认开启演示数据；关闭后走真实接口）。
// 约束：开关持久化 localStorage；关闭后不静默回退演示数据，接口错误原样展示。
import { ref } from 'vue';

const DEMO_KEY = 'expense-control-demo-mode';
const AI_KEY = 'expense-control-ai-enabled';

function readFlag(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return raw === 'on' || raw === 'true';
  } catch {
    return fallback;
  }
}

function writeFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? 'on' : 'off');
  } catch {
    // localStorage 不可用时仅保留本次会话内存态，不影响业务流程
  }
}

export const demoMode = ref(readFlag(DEMO_KEY, true));
export const aiEnabled = ref(readFlag(AI_KEY, true));

export function setDemoMode(on: boolean): void {
  demoMode.value = on;
  writeFlag(DEMO_KEY, on);
}

export function setAiEnabled(on: boolean): void {
  aiEnabled.value = on;
  writeFlag(AI_KEY, on);
}
