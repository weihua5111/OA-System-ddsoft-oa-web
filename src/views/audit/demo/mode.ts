/**
 * 20261225-chenweihua：内控审计演示数据开关（与 /crm、/partner 同口径）。
 * 开关持久化到 localStorage；关闭后由 api.ts 走 /audit/v1/** 后台接口，不在演示态静默回退。
 */
import { ref } from 'vue';

const KEY = 'audit-demo-mode';

/** 默认开启：首次进入 /audit 直接看到完整演示数据 */
export const demoMode = ref(localStorage.getItem(KEY) !== 'off');

/** 后台探针结果：/audit/v1/health 不通时为 false */
export const backendReady = ref(false);

export function setDemoMode(on: boolean): void {
  demoMode.value = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}

export function isDemo(): boolean {
  return demoMode.value;
}