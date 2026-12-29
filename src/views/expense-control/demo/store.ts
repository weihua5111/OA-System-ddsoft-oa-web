// 20261229-chenweihua：费控演示态仓库（唯一 reactive 数据源 + 全局提示）。
// 约束：仅演示模式使用；后台模式由 adapter/model 走真实接口，不静默回退本文件数据。
import { reactive, ref } from 'vue';
import { type ExpenseDemoState, createSeedState } from './seed';

export const ecState = reactive<ExpenseDemoState>(createSeedState());

export function resetExpenseDemoState(): void {
  Object.assign(ecState, createSeedState());
}

export interface EcToast {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  text: string;
}

export const ecToasts = ref<EcToast[]>([]);
let toastSeq = 0;

export function pushToast(text: string, type: EcToast['type'] = 'success', duration = 3200): void {
  toastSeq += 1;
  const id = `ec-toast-${toastSeq}`;
  ecToasts.value = [...ecToasts.value, { id, type, text }];
  window.setTimeout(() => dismissToast(id), duration);
}

export function dismissToast(id: string): void {
  ecToasts.value = ecToasts.value.filter(item => item.id !== id);
}

/** 20261229-chenweihua：演示时间戳取当前时间（YYYY-MM-DD HH:mm），仅作展示与排序。 */
export function nowStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function todayStr(): string {
  return nowStamp().slice(0, 10);
}
