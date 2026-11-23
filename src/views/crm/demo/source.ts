/**
 * CRM 数据源桥（20261123-chenweihua）
 *
 * 演示态：api.ts 直接返回本目录 mockData / 页面内联静态数据；后台态：api.ts 走 demo/backend.ts 的契约适配。
 * 本文件只负责「开关 → 重载 → 通知页面重挂」这一条链路，具体取数分流在 api.ts。
 *
 * 与 /partner 的差异：伙伴域把全部集合放在 demo/store 里整体播种/清空；
 * CRM 页面的静态数据是各页内联的常量（历史实现），没有统一 store，
 * 所以这里用 dataEpoch 通知外壳重挂当前页 —— 页面 mounted 时会按 demoMode 重新取数，
 * 关闭演示后未接入后台的页面自然落到空态，不需要每页再写一套清空逻辑。
 */
import { ref } from 'vue';
import { crmCustomerApi } from '@/service/api/crms';
import { backendReady, demoMode, setDemoMode } from './mode';

/** 数据版本号：变化时外壳重挂当前页，让页面按新数据源重新取数 */
export const dataEpoch = ref(0);

let reloadSeq = 0;
let loadedMode: boolean | null = null;

/**
 * 演示态同步返回（保留原 mock 的 200~300ms 延迟观感），后台态由调用方另起契约请求。
 * 统一包成 `{ data }` 是因为演示页既有的 `res.data` 读取习惯不改。
 */
export function crmMock<T>(factory: () => T, delay = 200): Promise<{ data: T }> {
  return new Promise(resolve => {
    setTimeout(() => resolve({ data: factory() }), delay);
  });
}

/** 已提示过的未接入接口，避免每次进页面刷一屏 console */
const warnedLabels = new Set<string>();

/**
 * 后台态下接口尚未接入时的兜底：给空数据并只在控制台提示一次。
 * 绝不在后台态回退演示数据 —— 那会让联调时看不出「接口没接」。
 */
export function crmPending<T>(empty: T, label: string): Promise<{ data: T }> {
  if (!warnedLabels.has(label)) {
    warnedLabels.add(label);
    // 联调提示只在控制台输出一次，不进用户视野（页面上以空态 + 顶部横幅表达）
    // eslint-disable-next-line no-console
    console.warn(`[crm] ${label} 尚未接入后台接口，已返回空数据（演示态可见完整静态数据）`);
  }
  return new Promise(resolve => {
    setTimeout(() => resolve({ data: empty }), 120);
  });
}

/** 重新装载数据源：切模式、刷新页面、重置演示数据都走这里 */
export async function reloadCrmData(): Promise<void> {
  reloadSeq += 1;
  const seq = reloadSeq;
  loadedMode = demoMode.value;
  dataEpoch.value += 1;

  if (demoMode.value) {
    backendReady.value = false;
    return;
  }

  try {
    // 探针只取 1 条，成功即认为 /crm/** 已就绪；具体资源是否接齐由各页面各自的表现说明
    await crmCustomerApi.page({ pageNum: 1, pageSize: 1 } as never);
    if (seq !== reloadSeq) return;
    backendReady.value = true;
  } catch {
    if (seq !== reloadSeq) return;
    backendReady.value = false;
  }
}

/** 首次进入 /crm 时按当前模式装载一次 */
export async function ensureCrmData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadCrmData();
}

/** 外壳开关：写偏好 + 重载 + 通知页面重挂 */
export async function toggleCrmDemo(on: boolean): Promise<void> {
  setDemoMode(on);
  await reloadCrmData();
}

/** 重置演示数据：静态种子是页面内联常量，重挂即回到初始态 */
export function resetCrmData(): void {
  dataEpoch.value += 1;
}
