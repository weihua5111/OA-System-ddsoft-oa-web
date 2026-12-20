// 会议中心演示数据开关，形态与伙伴/CRM 一致：默认演示态，关闭后走后台服务。
// 依赖：vue。被依赖：demo/source、meeting-center-shell、McTopbar、signin。
// 约束：开关持久化到 localStorage；关闭演示后不静默回退种子数据，未接入资源显示空态。
import { ref } from 'vue';

const KEY = 'meeting-demo-mode';

/** 默认开启：首次进入会议中心即可看到完整演示数据 */
export const demoMode = ref(localStorage.getItem(KEY) !== 'off');

/** 后台探测结果：由 info 接口成功与否驱动，决定外壳横幅文案 */
export const backendReady = ref(false);

export function setDemoMode(on: boolean): void {
  demoMode.value = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}

export function isDemo(): boolean {
  return demoMode.value;
}
