/**
 * 20261226-chenweihua：W09 领导洞察页面共享工具（仅 insight/** 内使用）。
 * - 操作人：优先 localStorage 记忆，其次登录态用户，最后回退到审计委员会办公室（演示态）；
 * - 浏览器真实下载：Blob + a[download]，CSV 带 BOM 保证 Excel 中文不乱码。
 * 不依赖任何第三方下载库，避免引入额外打包体积。
 */
import { useAuthStore } from '@/store/modules/auth';

const OPERATOR_KEY = 'audit-insight-operator';

export function getOperator(): string {
  try {
    const saved = localStorage.getItem(OPERATOR_KEY);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // localStorage 不可用时继续走登录态 / 回退
  }
  try {
    const auth = useAuthStore();
    const user = auth.userInfo?.user as Record<string, unknown> | undefined;
    const name = user?.nickName ?? user?.userName ?? user?.username;
    if (typeof name === 'string' && name.trim()) return name.trim();
  } catch {
    // Pinia 未就绪（如独立演示入口）时使用回退操作人
  }
  return '审计委员会办公室';
}

export function setOperator(name: string): void {
  try {
    localStorage.setItem(OPERATOR_KEY, name.trim());
  } catch {
    // 忽略持久化失败，仅影响下次默认值
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** 文件名时间戳：YYYYMMDD-HHmm */
export function fileStamp(d: Date = new Date()): string {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`;
}

export function downloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // 延迟回收，确保下载已开始
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadText(filename: string, content: string, mime: string): void {
  downloadBlob(filename, new Blob([content], { type: mime }));
}

function csvCell(v: string | number | null | undefined): string {
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

/** 导出带 BOM 的 UTF-8 CSV，Excel 直接打开中文不乱码 */
export function downloadCsv(
  filename: string,
  header: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const lines = [header.map(csvCell).join(','), ...rows.map(r => r.map(csvCell).join(','))];
  downloadText(filename, `\uFEFF${lines.join('\r\n')}`, 'text/csv;charset=utf-8');
  // 前缀 \uFEFF 为 UTF-8 BOM，保证 Excel 打开中文不乱码
}
