/**
 * 依赖：vue。
 * 被依赖：demo/source.ts、asset-shell.vue、AsTopbar.vue、各读写页面。
 * 约束：开关持久化到 localStorage；关闭后绝不静默回退静态种子，后台错误由请求层原样提示。
 */
// 20261219-chenweihua：照 partner 决策 D4 引入资产域演示开关，默认静态演示，关闭即切后台服务。
// 20261220-chenweihua：演示开关默认值改为按环境决定——生产构建强制关闭且不可开启，
// 避免「后台未接入」被演示数据伪装成「有数据」；开发环境保留默认开启以便脱机看页面。
import { ref } from 'vue';

const KEY = 'asset-demo-mode';

/** 生产构建下演示态被硬锁定：既不默认开启，也不允许通过开关或 localStorage 打开 */
export const demoLocked = import.meta.env.PROD;

/** 开发环境默认开启演示态；生产恒为 false */
const DEV_DEFAULT = import.meta.env.DEV;

function resolveInitial(): boolean {
  if (demoLocked) return false;
  const saved = localStorage.getItem(KEY);
  if (saved === 'on') return true;
  if (saved === 'off') return false;
  return DEV_DEFAULT;
}

export const demoMode = ref(resolveInitial());
export const backendReady = ref(false);

export function setDemoMode(on: boolean): void {
  // 生产环境忽略开启请求：演示种子绝不能出现在生产页面上
  if (demoLocked && on) return;
  demoMode.value = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}
