/**
 * 20261225-chenweihua：内控审计数据源桥（与 /crm 的 demo/source 同手法）。
 * 职责只有「开关 → 探测后台 → 递增 dataEpoch 通知外壳重挂当前页」；
 * 取数分流在 api.ts，演示内存库在 demo/store.ts。
 */
import { ref } from 'vue';
import { auditApi } from '../api';
import { backendReady, demoMode, setDemoMode } from './mode';

/** 数据版本号：变化时外壳重挂当前页，让页面按新数据源重新取数 */
export const dataEpoch = ref(0);

let reloadSeq = 0;
let loadedMode: boolean | null = null;

/** 探测后台 /audit/v1/health，成功即认为 audit 接口已就绪 */
export async function reloadAuditData(): Promise<void> {
  reloadSeq += 1;
  const seq = reloadSeq;
  loadedMode = demoMode.value;
  dataEpoch.value += 1;
  if (demoMode.value) {
    backendReady.value = false;
    return;
  }
  try {
    const res = await auditApi.health();
    if (seq !== reloadSeq) return;
    backendReady.value = res?.status === 'UP';
  } catch {
    if (seq !== reloadSeq) return;
    backendReady.value = false;
  }
}

/** 首次进入 /audit 时按当前模式装载一次 */
export async function ensureAuditData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadAuditData();
}

/** 外壳顶栏「演示数据」一键开关：写偏好 + 重载 + 通知页面重挂 */
export async function toggleAuditDemo(on: boolean): Promise<void> {
  setDemoMode(on);
  await reloadAuditData();
}

/** 刷新当前页数据（写操作后也可只重挂当前页） */
export function bumpAuditEpoch(): void {
  dataEpoch.value += 1;
}