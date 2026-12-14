import dayjs from 'dayjs';

/** 千分位金额格式化，保留 2 位小数 */
export function formatMoney(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

/** 金额简写：1.2亿 / 3456万 / 789万 */
export function formatMoneyShort(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(2)}亿`;
  if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(0)}万`;
  return `${sign}${abs.toLocaleString('zh-CN')}`;
}

/** 日期格式化 */
export function formatDate(date: string | Date | null | undefined, template = 'YYYY-MM-DD'): string {
  if (!date) return '-';
  const d = dayjs(date);
  return d.isValid() ? d.format(template) : '-';
}

/** 日期时间格式化 */
export function formatDateTime(date: string | Date | null | undefined): string {
  return formatDate(date, 'YYYY-MM-DD HH:mm:ss');
}

/** 今天相对某天的剩余天数（正=未来，负=已过） */
export function diffDays(date: string | Date | null | undefined, base = dayjs()): number {
  if (!date) return 0;
  const d = dayjs(date);
  return d.isValid() ? d.startOf('day').diff(base.startOf('day'), 'day') : 0;
}

/** 到期提示文案 */
export function expiryText(days: number): { text: string; type: 'danger' | 'warning' | 'success' | 'default' } {
  if (days < 0) return { text: `已逾期 ${Math.abs(days)} 天`, type: 'danger' };
  if (days === 0) return { text: '今日到期', type: 'warning' };
  if (days <= 7) return { text: `${days} 天后到期`, type: 'warning' };
  if (days <= 30) return { text: `${days} 天后到期`, type: 'default' };
  return { text: `${days} 天后到期`, type: 'success' };
}

/** 文件大小格式化 */
export function formatSize(bytes: number): string {
  if (!bytes && bytes !== 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** 进度百分比 */
export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

/** 掩码手机号 */
export function maskPhone(phone: string): string {
  if (!phone || phone.length < 7) return phone || '-';
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

/** 掩码账号 */
export function maskAccount(account: string): string {
  if (!account) return '-';
  if (account.length <= 8) return `****${account.slice(-4)}`;
  return `${account.slice(0, 4)}****${account.slice(-4)}`;
}

/** 百分比数值转小数（输入 10 表示 10%） */
export function percentToRatio(value: number): number {
  return value / 100;
}

/** 加减安全聚合（避免浮点误差） */
export function sum(numbers: number[]): number {
  return Number(numbers.reduce((acc, n) => acc + (Number(n) || 0), 0).toFixed(2));
}
