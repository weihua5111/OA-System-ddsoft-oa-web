/**
 * 排名指标集（原型《个人排名》8 张 + 《部门排名》8 张）
 *
 * 20261027-chenweihua：原型里「个人排名」导出成 8 张图、「部门排名」也 8 张，
 * 逐张对比下来是**同一个页面 + 8 个指标集**：筛选行里多一个「指标」下拉，
 * 切指标时上面的统计条（目标金额 / 成交金额 / 完成率…）跟着换，
 * 下面的排行条形图与表格跟着换口径。
 * 所以这一页做 2 个（个人 / 部门），8 个指标各一份配置，不做 16 个页面。
 *
 * 20261031-chenweihua：指标 key 就是后端 `dimension` 入参。
 * 后端原来只认 amount / count / customer 三个口径，8 个指标集里有 7 个取不到自己的数，
 * 全部回落成成交额排行 —— 同一个数字换 7 个名字展示。
 * 现在后端按这 8 个 key 各自取数（见 CrmRankMetricEnum），
 * 前端每个统计项用 `source` / `numerator` / `denominator` 指明这个数从排行行的哪来。
 */

import type { CrmRankVO } from '@/types/api/crms';

/**
 * 排行行上的数字字段。
 * 统计项只能从这些字段取数 —— 写成 keyof 之后，取错字段名编译期就报错。
 *
 * 20261031-chenweihua：映射类型上加 `-?` 是必须的 ——
 * 不加的话可选字段（`amount?: number | null`）会把 `undefined` 混进索引类型，
 * 用它去索引就变成「不能拿 undefined 当下标」。
 */
export type CrmRankNumericField = {
  [K in keyof CrmRankVO]-?: CrmRankVO[K] extends number | null | undefined ? K : never;
}[keyof CrmRankVO];

/** 统计条上的一项 */
export interface CrmRankStat {
  /** 指标字段 key */
  key: string;
  /** 文案（原型） */
  label: string;
  /** 取值格式 */
  format?: 'money' | 'percent' | 'number';
  /**
   * 按排行维度覆盖标签。
   *
   * 20261030-chenweihua：原型的个人排名与部门排名对同一个指标的措辞有出入
   * （个人写「开票金额」、部门写「开票数量」），这里按维度覆盖。
   */
  labelByDimension?: Record<string, string>;
  /**
   * 取值来源：排行行上的字段名，统计条 = 各行该字段之和。
   *
   * 20261031-chenweihua：原来这里是空的（没有 source 的项一律显示「—」），
   * 8 个指标集的统计条大半没有数 —— 现在每一项都指向自己的口径。
   */
  source?: CrmRankNumericField;
  /**
   * 派生口径的分子（占比、转化率这类「两个数相除」的项）。
   * 与 denominator 同时给出时，统计条 = Σ分子 ÷ Σ分母。
   */
  numerator?: CrmRankNumericField;
  /** 派生口径的分母 */
  denominator?: CrmRankNumericField;
}

/** 一个指标集 */
export interface CrmRankMetric {
  /** 指标 key（同时是后端 dimension 值） */
  key: string;
  /** 指标名（原型下拉文案） */
  label: string;
  /** 统计条 */
  stats: CrmRankStat[];
  /** 表格列 */
  columns: { key: string; title: string; format?: 'money' | 'percent' | 'number' }[];
  /**
   * 本指标集的主数值字段。
   *
   * 20261031-chenweihua：排行条形图与本地排序都按主数值走 ——
   * 以前固定用 amount，线索转化率 / 利润率这些指标集拿不到 amount，条形图直接画不出来。
   */
  primaryField: CrmRankNumericField;
  /** 主数值的显示格式（条形图上的数值用它排版） */
  primaryFormat?: 'money' | 'percent' | 'number';
}

/** 8 个指标集 */
export const CRM_RANK_METRICS: CrmRankMetric[] = [
  {
    key: 'dealAmount',
    label: '成交金额',
    stats: [
      { key: 'targetAmount', label: '目标金额', format: 'money', source: 'targetAmount' },
      { key: 'dealAmount', label: '成交金额', format: 'money', source: 'amount' },
      { key: 'finishRate', label: '完成率', format: 'percent', numerator: 'amount', denominator: 'targetAmount' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'amount', title: '成交金额', format: 'money' },
      { key: 'targetAmount', title: '目标金额', format: 'money' },
      { key: 'finishRate', title: '完成率', format: 'percent' },
      { key: 'dealRatio', title: '成交金额占比', format: 'percent' }
    ],
    primaryField: 'amount',
    primaryFormat: 'money'
  },
  {
    key: 'bizCount',
    label: '线索/商机/客户/订单数量',
    stats: [
      { key: 'leadCount', label: '线索数量', source: 'leadCount' },
      { key: 'opportunityCount', label: '商机数量', source: 'opportunityCount' },
      { key: 'customerCount', label: '客户数量', source: 'customerCount' },
      { key: 'orderCount', label: '订单数量', source: 'orderCount' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '数量' }
    ],
    primaryField: 'count',
    primaryFormat: 'number'
  },
  {
    key: 'dealOrder',
    label: '成交订单',
    stats: [
      { key: 'dealAmount', label: '成交金额', format: 'money', source: 'amount' },
      { key: 'dealOrderCount', label: '成交订单', source: 'dealOrderCount' },
      { key: 'productCount', label: '成交产品数量', source: 'productCount' },
      { key: 'avgAmount', label: '平均客单价', format: 'money', numerator: 'amount', denominator: 'dealOrderCount' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '成交订单' },
      { key: 'amount', title: '成交金额', format: 'money' }
    ],
    primaryField: 'dealOrderCount',
    primaryFormat: 'number'
  },
  {
    key: 'payment',
    label: '回款金额',
    stats: [
      { key: 'receivedAmount', label: '回款金额', format: 'money', source: 'receivedAmount' },
      { key: 'paymentCount', label: '回款次数', source: 'paymentCount' },
      { key: 'overdueCount', label: '逾期数量', source: 'overdueCount' },
      // 20261030-chenweihua：原型的个人排名写「开票金额」、部门排名写「开票数量」，
      // 同一套指标集在两个维度下措辞不同，这里按维度覆盖标签。
      {
        key: 'invoicedAmount',
        label: '开票金额',
        format: 'money',
        source: 'invoicedAmount',
        labelByDimension: { dept: '开票数量' }
      }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'amount', title: '回款金额', format: 'money' },
      { key: 'count', title: '回款次数' }
    ],
    primaryField: 'receivedAmount',
    primaryFormat: 'money'
  },
  {
    key: 'leadRate',
    label: '线索转化率',
    stats: [
      { key: 'newLeadCount', label: '新增线索', source: 'newLeadCount' },
      { key: 'convertedCount', label: '已转客户', source: 'convertedCount' },
      {
        key: 'convertRate',
        label: '转化率',
        format: 'percent',
        numerator: 'convertedCount',
        denominator: 'newLeadCount'
      }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '已转客户' }
    ],
    primaryField: 'convertRate',
    primaryFormat: 'percent'
  },
  {
    key: 'profit',
    label: '利润率',
    stats: [
      { key: 'dealAmount', label: '成交金额', format: 'money', source: 'amount' },
      { key: 'expenseAmount', label: '费用金额', format: 'money', source: 'expenseAmount' },
      { key: 'profitRate', label: '利润率', format: 'percent', numerator: 'profitAmount', denominator: 'amount' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'amount', title: '成交金额', format: 'money' }
    ],
    primaryField: 'profitRate',
    primaryFormat: 'percent'
  },
  {
    key: 'followup',
    label: '跟进次数',
    stats: [
      { key: 'followupCount', label: '跟进次数', source: 'followupCount' },
      { key: 'visitCount', label: '拜访次数', source: 'visitCount' },
      // 20261031-chenweihua：签到次数的事实源在宿主 attendance 模块的打卡记录，
      // BP-05 收尾后后端已能给出真实条数；源不可用时后端仍会返回 null，
      // 页面显示「—」，不是「0 次签到」。
      { key: 'signInCount', label: '签到次数', source: 'signInCount' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '跟进次数' }
    ],
    primaryField: 'followupCount',
    primaryFormat: 'number'
  },
  {
    key: 'call',
    label: '有效呼出',
    stats: [
      { key: 'outCount', label: '呼出次数', source: 'outCount' },
      { key: 'validOutCount', label: '有效呼出', source: 'validOutCount' },
      { key: 'inCount', label: '呼入次数', source: 'inCount' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '呼出次数' },
      { key: 'inDuration', title: '呼入时长' },
      { key: 'validDuration', title: '有效时长' }
    ],
    primaryField: 'validOutCount',
    primaryFormat: 'number'
  }
];

/** 指标下拉选项 */
export function buildRankMetricOptions(): { label: string; value: string }[] {
  return CRM_RANK_METRICS.map(metric => ({ label: metric.label, value: metric.key }));
}

/** 排行维度：个人 / 部门 */
export type CrmRankDimension = 'personal' | 'dept';
