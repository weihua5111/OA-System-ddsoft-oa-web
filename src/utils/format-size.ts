/**
 * 20261005-陈伟华-文件体积格式化工具
 *
 * 背景：filemanager 模块内formatSize 曾有 6 份各自实现（FileSelector / Inspector /
 *   SideNav / TransferCenter / library / SliceUploader），空值占位有 '0 B'、'—'、'-' 三种，
 *   小数位有 1 位与 2 位两种，同一模块内展示口径不一致。
 *
 * 方案：统一到本文件。展示差异通过选项表达（empty 占位符、decimals 小数位），
 *   调用方按自身语义显式声明，而不是各自复制一份算法。
 *
 * 用法：
 *   import { formatSize } from '@/utils/format';
 *   formatSize(1024);                      // '1.00 KB'
 *   formatSize(0);                         // '0 B'（empty 默认值）
 *   formatSize(undefined, { empty: '—' });  // '—'
 */

/** 单位梯度上限，1TB 以上统一按 TB 显示，避免出现不认得的单位 */
const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'] as const;

export interface FormatSizeOptions {
  /** 空值（null / undefined / 非数字）时的占位符，默认 '0 B' */
  empty?: string;
  /** 非整字节单位的小数位数，默认 2 */
  decimals?: number;
}

/**
 * 20261005-陈伟华-格式化文件体积
 * 逐级按 1024 降维，字节单位不追加小数（避免出现「1.00 B」这种视觉噪声）
 * @param bytes 字节数，允许为 null / undefined / NaN
 * @param options 展示选项，用于保留各调用点原有的空值占位符与小数位
 * @returns 形如 '0 B' / '1.00 KB' / '1.50 MB' 的字符串
 */
export function formatSize(bytes?: number | null, options: FormatSizeOptions = {}): string {
  const { empty = '0 B', decimals = 2 } = options;

  // 非有限数（NaN / Infinity）与空值同路径处理，避免出现 'NaN undefined'
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return empty;
  // 负数没有业务含义（体积不可能为负），按空值展示，避免输出 '-3.00 KB'
  if (bytes < 0) return empty;

  if (bytes < 1024) return `${bytes} B`;

  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(decimals)} ${UNITS[unitIndex]}`;
}
