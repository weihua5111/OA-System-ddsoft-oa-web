// 20261123-chenweihua：CRM 演示数据开关。
// 依赖：vue。被依赖：demo/source、crm-shell、顶栏、各页数据集。
// 约束：开关持久化到 localStorage；关闭后不静默回退演示数据 —— 未接入后台的页面显示空态，
// 由外壳顶部横幅明示原因（与 /partner 同一口径，规范 §1.2）。
import { ref } from 'vue';

const KEY = 'crm-demo-mode';

/** 默认开启：本地第一次进入 /crm 时直接看到完整演示数据 */
export const demoMode = ref(localStorage.getItem(KEY) !== 'off');

/** 后台探测结果：false = 接口未就绪或未接入，外壳横幅据此换文案 */
export const backendReady = ref(false);

export function setDemoMode(on: boolean): void {
  demoMode.value = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}

export function isDemo(): boolean {
  return demoMode.value;
}
