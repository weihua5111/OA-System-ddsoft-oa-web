/**
 * 20261228-chenweihua
 * 预约模块演示数据开关（与 /audit、/asset 同口径）。
 *
 * 依赖：vue
 * 被依赖：src/service/api/reservation/*、外壳顶栏演示开关
 * 约束：开发环境默认开启，关闭后所有接口走真实 /reservation/** 后端；
 *      生产构建强制关闭且不可开启（避免「后台未接入」被假数据伪装成「有数据」）；
 *      测试环境默认关闭，保证 API 契约测试能捕获真实请求配置；
 *      localStorage 不可用时（隐私模式）仅本次会话内存生效，不抛错。
 */
import { ref } from 'vue';

const STORAGE_KEY = 'reservation-demo-mode';

/** 生产构建下演示态被硬锁定：既不默认开启，也不允许通过开关或 localStorage 打开 */
export const reservationDemoLocked = import.meta.env.PROD;

function resolveInitialDemoMode(): boolean {
  if (reservationDemoLocked) return false;
  // 单测里 mock 的是 @/service/request，演示层若默认开启会把请求全部短路，契约测试形同虚设
  if (import.meta.env.MODE === 'test') return false;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'on') return true;
    if (saved === 'off') return false;
  } catch {
    // 存储受限时按默认值（开发环境默认开启）
  }
  return true;
}

export const reservationDemoMode = ref<boolean>(resolveInitialDemoMode());

export function isReservationDemo(): boolean {
  return reservationDemoMode.value;
}

export function setReservationDemo(on: boolean): void {
  // 生产环境忽略开启请求：演示种子绝不能出现在生产页面上
  if (reservationDemoLocked && on) return;
  reservationDemoMode.value = on;
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // 存储受限时仅内存生效
  }
}
