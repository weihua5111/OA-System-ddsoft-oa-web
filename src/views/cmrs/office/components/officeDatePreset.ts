/**
 * 办公域的「时间范围预设」
 *
 * 20261027-chenweihua：原型的「选择日期」下拉给的是一串口径预设
 * （本财年 / 上财年 / 本季度 / 上季度 / 本月 / 上月 / 本周 / 上周 / 今天 / 昨天 / 前 7 天 / 前 30 天 / 前 60 天 / 前 90 天），
 * 不是让用户自己挑两个日期。员工绩效、业绩提成两页的筛选行都用了它，
 * 口径必须一致 —— 两页各写一遍必然分叉（一个按自然年、一个按财年）。
 *
 * <p>20261027-chenweihua：**财年按自然年算**（1 月 1 日起）。
 * 后端没有财务年度配置表，无法按「本公司的财年起止月」算，
 * 这里写明口径，免得把自然年当成财年用。
 */

/** 预设取值 */
export type OfficeDatePresetKey =
  | 'thisFiscalYear'
  | 'lastFiscalYear'
  | 'thisQuarter'
  | 'lastQuarter'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisWeek'
  | 'lastWeek'
  | 'today'
  | 'yesterday'
  | 'last7Days'
  | 'last30Days'
  | 'last60Days'
  | 'last90Days';

/** 预设选项（文案按原型 Axure 注释原文） */
export const OFFICE_DATE_PRESET_OPTIONS: { label: string; value: OfficeDatePresetKey }[] = [
  { label: '本财年', value: 'thisFiscalYear' },
  { label: '上财年', value: 'lastFiscalYear' },
  { label: '本季度', value: 'thisQuarter' },
  { label: '上季度', value: 'lastQuarter' },
  { label: '本月', value: 'thisMonth' },
  { label: '上月', value: 'lastMonth' },
  { label: '本周', value: 'thisWeek' },
  { label: '上周', value: 'lastWeek' },
  { label: '今天', value: 'today' },
  { label: '昨天', value: 'yesterday' },
  { label: '前7天', value: 'last7Days' },
  { label: '前30天', value: 'last30Days' },
  { label: '前60天', value: 'last60Days' },
  { label: '前90天', value: 'last90Days' }
];

/** 日期区间 */
export interface OfficeDateRange {
  dateStart: string;
  dateEnd: string;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function formatDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function startOfWeek(date: Date): Date {
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + diff);
  return next;
}

function startOfQuarter(date: Date): Date {
  const month = Math.floor(date.getMonth() / 3) * 3;
  return new Date(date.getFullYear(), month, 1);
}

/**
 * 按预设算出日期区间（含首尾两天）。
 *
 * @param key 预设取值
 * @param base 基准日（默认今天）
 */
export function resolveOfficeDateRange(key: OfficeDatePresetKey, base: Date = new Date()): OfficeDateRange {
  const start = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const end = new Date(base.getFullYear(), base.getMonth(), base.getDate());

  switch (key) {
    case 'thisFiscalYear':
      start.setMonth(0, 1);
      end.setMonth(11, 31);
      break;
    case 'lastFiscalYear':
      start.setFullYear(start.getFullYear() - 1, 0, 1);
      end.setFullYear(end.getFullYear() - 1, 11, 31);
      break;
    case 'thisQuarter': {
      const quarterStart = startOfQuarter(start);
      start.setTime(quarterStart.getTime());
      end.setMonth(start.getMonth() + 2, 1);
      end.setMonth(end.getMonth() + 1, 0);
      break;
    }
    case 'lastQuarter': {
      const quarterStart = startOfQuarter(start);
      start.setMonth(quarterStart.getMonth() - 3, 1);
      end.setMonth(start.getMonth() + 2, 1);
      end.setMonth(end.getMonth() + 1, 0);
      break;
    }
    case 'thisMonth':
      start.setDate(1);
      end.setMonth(end.getMonth() + 1, 0);
      break;
    case 'lastMonth':
      start.setMonth(start.getMonth() - 1, 1);
      end.setMonth(end.getMonth(), 0);
      break;
    case 'thisWeek':
      start.setTime(startOfWeek(start).getTime());
      end.setDate(start.getDate() + 6);
      break;
    case 'lastWeek':
      start.setTime(startOfWeek(start).getTime());
      start.setDate(start.getDate() - 7);
      end.setDate(start.getDate() + 6);
      break;
    case 'today':
      break;
    case 'yesterday':
      start.setDate(start.getDate() - 1);
      end.setDate(end.getDate() - 1);
      break;
    case 'last7Days':
      start.setDate(start.getDate() - 6);
      break;
    case 'last30Days':
      start.setDate(start.getDate() - 29);
      break;
    case 'last60Days':
      start.setDate(start.getDate() - 59);
      break;
    case 'last90Days':
      start.setDate(start.getDate() - 89);
      break;
    default:
      // 20261027-chenweihua：未知预设按「今天」处理 —— 宁可给一天，也不给一段错乱的区间
      break;
  }

  return { dateStart: formatDate(start), dateEnd: formatDate(end) };
}
