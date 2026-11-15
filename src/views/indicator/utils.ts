/**
 * 指标在线动态监测 — 展示层工具
 *
 * 依赖：无
 * 被依赖：模块全部视图与组件
 * 约束：只做格式化，不含业务判断；业务口径一律在 data 层算好再传进来。
 */

/** 千分位 + 固定小数位；空值/非数显示 `--`，不用 0 冒充「没出数」 */
export function fmtNum(value: number | null | undefined, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return '--';
  const [int, dec] = Number(value).toFixed(digits).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return dec ? `${grouped}.${dec}` : grouped;
}

/** 带符号百分比，用于同比/环比/偏差 */
export function fmtSigned(value: number | null | undefined, digits = 2, suffix = '%') {
  if (value === null || value === undefined || Number.isNaN(value)) return '--';
  const sign = value > 0 ? '+' : '';
  return `${sign}${fmtNum(value, digits)}${suffix}`;
}

export function fmtNow() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 时间戳 → YYYY-MM-DD，供 NDatePicker 与后端日期字符串互转 */
export function fmtDate(ts: number) {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** YYYY-MM-DD → 当地零点时间戳；空串返回 null（NDatePicker 的空值是 null，不是 ''） */
export function parseDate(value: string) {
  if (!value) return null;
  const ts = new Date(`${value}T00:00:00`).getTime();
  return Number.isNaN(ts) ? null : ts;
}

/** 涨跌方向：正向量指标涨为好，负向量指标跌为好 */
export function deltaTone(value: number, dir: number) {
  if (value === 0) return 'flat';
  return value * dir > 0 ? 'up' : 'down';
}
