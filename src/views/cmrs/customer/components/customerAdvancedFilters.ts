/**
 * 客户高级筛选的档位与已选条件
 *
 * 20261027-chenweihua：原型《高级筛选》是一整块 9 行面板，
 * 每一行都是「标签 + 一排可点的档位」，最后一行的「已选条件」把前面选过的档位
 * 收敛成可删的标签。这套模型与列表页的主筛选行是两回事，所以单独放一个文件。
 */

/** 客户分类档位（原型第一行） */
export type CrmCustomerAdvancedCategory =
  'all' | 'mine' | 'subordinate' | 'key' | 'collaborated' | 'subordinateCollaborated' | 'todayNew' | 'public' | 'trash';

/** 客户分类选项 */
export const CRM_CUSTOMER_ADVANCED_CATEGORY_OPTIONS: { label: string; value: CrmCustomerAdvancedCategory }[] = [
  { label: '全部', value: 'all' },
  { label: '我的客户', value: 'mine' },
  { label: '下属客户', value: 'subordinate' },
  { label: '重点客户', value: 'key' },
  { label: '我协作的', value: 'collaborated' },
  { label: '下属协作的', value: 'subordinateCollaborated' },
  { label: '今日新增', value: 'todayNew' },
  { label: '公海客户', value: 'public' },
  { label: '垃圾客户', value: 'trash' }
];

/** 客户分类 label 表（已选条件标签用） */
export const CRM_CUSTOMER_ADVANCED_CATEGORY_LABEL: Record<CrmCustomerAdvancedCategory, string> = {
  all: '全部',
  mine: '我的客户',
  subordinate: '下属客户',
  key: '重点客户',
  collaborated: '我协作的',
  subordinateCollaborated: '下属协作的',
  todayNew: '今日新增',
  public: '公海客户',
  trash: '垃圾客户'
};

/** 下次跟进时间档位（原型第五行） */
export type CrmNextFollowupPreset =
  'all' | 'today' | 'tomorrow' | 'thisWeek' | 'nextWeek' | 'thisMonth' | 'nextMonth' | 'none' | 'custom';

/** 下次跟进时间档位选项 */
export const CRM_NEXT_FOLLOWUP_PRESET_OPTIONS: { label: string; value: CrmNextFollowupPreset }[] = [
  { label: '全部', value: 'all' },
  { label: '今天', value: 'today' },
  { label: '明天', value: 'tomorrow' },
  { label: '本周', value: 'thisWeek' },
  { label: '下周', value: 'nextWeek' },
  { label: '本月', value: 'thisMonth' },
  { label: '下月', value: 'nextMonth' },
  { label: '无', value: 'none' },
  { label: '自定义时间段', value: 'custom' }
];

/** 下次跟进时间档位 label 表（已选条件标签用） */
export const CRM_NEXT_FOLLOWUP_LABEL: Record<CrmNextFollowupPreset, string> = {
  all: '全部',
  today: '今天',
  tomorrow: '明天',
  thisWeek: '本周',
  nextWeek: '下周',
  thisMonth: '本月',
  nextMonth: '下月',
  none: '无',
  custom: '自定义时间段'
};

/** 首字母筛选档位（原型第六行）：A~Z 去掉 I/O（与电话九宫格一致）+ # */
export const CRM_FIRST_LETTER_OPTIONS: { label: string; value: string }[] = [
  { label: '全部', value: 'all' },
  ...'ABCDEFGHJKLMNPQRSTUVWXYZ'.split('').map(letter => ({ label: letter, value: letter })),
  { label: '#', value: '#' }
];

/** 所属行业候选（原型第七行给出 12 个「行业名称」占位） */
export const CRM_INDUSTRY_OPTIONS: string[] = [
  '家用电器',
  '交通运输',
  '商务服务',
  '家居用品',
  '电工电气',
  '数码产品',
  '通信产品',
  '机械设备',
  '建筑材料',
  '食品饮料',
  '纺织服装',
  '医药生物'
];

/** 已选条件里的一枚标签 */
export interface CrmAdvancedTag {
  /** 标签展示名 */
  label: string;
  /** 所属维度（清除时按维度回写） */
  field: string;
}

/**
 * 按档位算出下次跟进时间的日期区间。
 *
 * 20261027-chenweihua：原型这一行是「今天 / 明天 / 本周 / 下周 / 本月 / 下月 / 无 / 自定义」，
 * 换算成日期区间才能下发给后端；「无」表示「没有下次跟进时间」，用空区间表达不了，
 * 所以单列一个标记（nextFollowupEmpty）。
 *
 * @param preset 档位
 * @param custom 自定义区间（preset = custom 时用）
 */
export function resolveNextFollowupRange(
  preset: CrmNextFollowupPreset,
  custom: [number, number] | null
): { start: string; end: string } | null {
  const now = new Date();
  const pad = (value: number): string => String(value).padStart(2, '0');
  const day = (date: Date): string =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} 00:00:00`;
  const endOfDay = (date: Date): string =>
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} 23:59:59`;

  if (preset === 'today') return { start: day(now), end: endOfDay(now) };
  if (preset === 'tomorrow') {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return { start: day(tomorrow), end: endOfDay(tomorrow) };
  }
  if (preset === 'thisWeek') {
    const start = new Date(now);
    const weekday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - weekday);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { start: day(start), end: endOfDay(end) };
  }
  if (preset === 'nextWeek') {
    const start = new Date(now);
    const weekday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - weekday + 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return { start: day(start), end: endOfDay(end) };
  }
  if (preset === 'thisMonth') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return { start: day(start), end: endOfDay(end) };
  }
  if (preset === 'nextMonth') {
    const start = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 2, 0);
    return { start: day(start), end: endOfDay(end) };
  }
  if (preset === 'custom' && custom) {
    const toText = (timestamp: number): string => {
      const date = new Date(timestamp);
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} 00:00:00`;
    };
    return { start: toText(custom[0]), end: endOfDay(new Date(custom[1])) };
  }
  return null;
}
