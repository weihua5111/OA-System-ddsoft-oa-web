/**
 * CRM 分析页的公共筛选口径
 *
 * 20261027-chenweihua：客户属性分析 / 销售漏斗分析 / 业务综合统计三张原型都有同一个
 * 「按月统计」下拉，Axure 注释写明了四个选项各自的默认跨度：
 * 按月统计近 12 个月 / 按周统计近 15 个周 / 按日统计近 90 天 / 按年统计近 3 年。
 *
 * <p>后端统计端点只认日期区间（dateStart / dateEnd），没有「粒度」入参 ——
 * 所以粒度在前端落地成「按粒度算出默认区间再下发」，而不是发一个后端不认的参数。
 */

/** 统计粒度选项（原型「按月统计」下拉） */
export const CRM_STAT_GRANULARITY_OPTIONS = [
  { label: '按月统计', value: 'month' },
  { label: '按周统计', value: 'week' },
  { label: '按日统计', value: 'day' },
  { label: '按年统计', value: 'year' }
];

/** 统计粒度默认值 */
export const CRM_STAT_DEFAULT_GRANULARITY = 'month';

/**
 * 按粒度算默认统计区间（毫秒时间戳对）。
 *
 * @param granularity 粒度 code：month / week / day / year
 */
export function defaultStatRange(granularity: string): [number, number] {
  const end = new Date();
  const start = new Date();
  switch (granularity) {
    case 'week':
      start.setDate(start.getDate() - 15 * 7);
      break;
    case 'day':
      start.setDate(start.getDate() - 90);
      break;
    case 'year':
      start.setFullYear(start.getFullYear() - 3);
      break;
    default:
      start.setMonth(start.getMonth() - 12);
      break;
  }
  return [start.getTime(), end.getTime()];
}

/**
 * 年份选项（近 5 年，含今年，倒序）。
 *
 * 20261027-chenweihua：原型下拉写的是 2019~2015 年，那是原型出稿那年的固定值；
 * 直接照抄会让页面查任何一年都没有数据，所以按「近 5 年」给。
 */
export function statYearOptions(): { label: string; value: number }[] {
  const current = new Date().getFullYear();
  return Array.from({ length: 5 }, (_item, index) => {
    const year = current - index;
    return { label: `${year}年`, value: year };
  });
}
