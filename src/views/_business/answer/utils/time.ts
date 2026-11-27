// 20261127-chenweihua：问答模块时间/计数展示工具。
// 依赖：无。被依赖：QuestionCard / AnswerItem / CommentSection / detail / my。
// 约束：入参一律为后端口径 'yyyy-MM-dd HH:mm:ss'；解析失败原样返回，不显示 Invalid Date。

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function parse(input: string): number | null {
  const ts = new Date(input.replace(' ', 'T')).getTime();
  return Number.isFinite(ts) ? ts : null;
}

/** 相对时间：刚刚 / n 分钟前 / n 小时前 / n 天前，超过 7 天回落到日期 */
export function relativeTime(input: string, now = Date.now()): string {
  const ts = parse(input);
  if (ts === null) return input;
  const diff = now - ts;
  if (diff < 0) return '刚刚';
  if (diff < MINUTE) return '刚刚';
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} 分钟前`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)} 小时前`;
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)} 天前`;
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  const date = sameYear
    ? `${p(d.getMonth() + 1)}-${p(d.getDate())}`
    : `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  return `${date} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 计数缩写：9999 以内原样，万级保留一位小数 */
export function formatCount(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0';
  if (n >= 10000) return `${(n / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  return String(n);
}

/** 悬赏倒计时文案；已过期返回「已截止」，无截止时间返回空串 */
export function bountyCountdown(deadline: string | null, now = Date.now()): string {
  if (!deadline) return '';
  const ts = parse(deadline);
  if (ts === null) return '';
  const diff = ts - now;
  if (diff <= 0) return '已截止';
  const days = Math.floor(diff / DAY);
  if (days >= 1) return `剩 ${days} 天`;
  const hours = Math.floor(diff / HOUR);
  if (hours >= 1) return `剩 ${hours} 小时`;
  return '不足 1 小时';
}
