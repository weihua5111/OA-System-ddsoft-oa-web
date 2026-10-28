/**
 * 排名指标集（原型《个人排名》8 张 + 《部门排名》8 张）
 *
 * 20261027-chenweihua：原型里「个人排名」导出成 8 张图、「部门排名」也 8 张，
 * 逐张对比下来是**同一个页面 + 8 个指标集**：筛选行里多一个「指标」下拉，
 * 切指标时上面的统计条（目标金额 / 成交金额 / 完成率…）跟着换，
 * 下面的排行条形图与表格跟着换口径。
 * 所以这一页做 2 个（个人 / 部门），8 个指标各一份配置，不做 16 个页面。
 *
 * 20261027-chenweihua：指标 key 直接当后端 `dimension` 传。
 * 后端的 dimension 是自由字符串、不认的维度会返回空分组，
 * 真实可用的维度名要等 BP-01 交付通用报表端点后对齐 ——
 * 这里把 8 个指标的 key 集中在一处，后端照着认就行。
 */

/** 统计条上的一项 */
export interface CrmRankStat {
  /** 指标字段 key */
  key: string;
  /** 文案（原型） */
  label: string;
  /** 取值格式 */
  format?: 'money' | 'percent' | 'number';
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
}

/** 8 个指标集 */
export const CRM_RANK_METRICS: CrmRankMetric[] = [
  {
    key: 'dealAmount',
    label: '成交金额',
    stats: [
      { key: 'targetAmount', label: '目标金额', format: 'money' },
      { key: 'dealAmount', label: '成交金额', format: 'money' },
      { key: 'finishRate', label: '完成率', format: 'percent' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'amount', title: '成交金额', format: 'money' }
    ]
  },
  {
    key: 'bizCount',
    label: '线索/商机/客户/订单数量',
    stats: [
      { key: 'leadCount', label: '线索数量' },
      { key: 'opportunityCount', label: '商机数量' },
      { key: 'customerCount', label: '客户数量' },
      { key: 'orderCount', label: '订单数量' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '数量' }
    ]
  },
  {
    key: 'dealOrder',
    label: '成交订单',
    stats: [
      { key: 'dealAmount', label: '成交金额', format: 'money' },
      { key: 'dealOrderCount', label: '成交订单' },
      { key: 'productCount', label: '成交产品数量' },
      { key: 'avgAmount', label: '平均客单价', format: 'money' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '成交订单' },
      { key: 'amount', title: '成交金额', format: 'money' }
    ]
  },
  {
    key: 'payment',
    label: '回款金额',
    stats: [
      { key: 'receivedAmount', label: '回款金额', format: 'money' },
      { key: 'paymentCount', label: '回款次数' },
      { key: 'overdueCount', label: '逾期数量' },
      { key: 'invoicedAmount', label: '开票金额', format: 'money' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'amount', title: '回款金额', format: 'money' },
      { key: 'count', title: '回款次数' }
    ]
  },
  {
    key: 'leadRate',
    label: '线索转化率',
    stats: [
      { key: 'newLeadCount', label: '新增线索' },
      { key: 'convertedCount', label: '已转客户' },
      { key: 'convertRate', label: '转化率', format: 'percent' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '已转客户' }
    ]
  },
  {
    key: 'profit',
    label: '利润率',
    stats: [
      { key: 'dealAmount', label: '成交金额', format: 'money' },
      { key: 'expenseAmount', label: '费用金额', format: 'money' },
      { key: 'profitRate', label: '利润率', format: 'percent' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'amount', title: '成交金额', format: 'money' }
    ]
  },
  {
    key: 'followup',
    label: '跟进次数',
    stats: [
      { key: 'followupCount', label: '跟进次数' },
      { key: 'visitCount', label: '拜访次数' },
      { key: 'signInCount', label: '签到次数' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '跟进次数' }
    ]
  },
  {
    key: 'call',
    label: '有效呼出',
    stats: [
      { key: 'outCount', label: '呼出次数' },
      { key: 'validOutCount', label: '有效呼出' },
      { key: 'inCount', label: '呼入次数' }
    ],
    columns: [
      { key: 'rank', title: '名次' },
      { key: 'ownerName', title: '姓名' },
      { key: 'deptName', title: '部门' },
      { key: 'count', title: '呼出次数' }
    ]
  }
];

/** 指标下拉选项 */
export function buildRankMetricOptions(): { label: string; value: string }[] {
  return CRM_RANK_METRICS.map(metric => ({ label: metric.label, value: metric.key }));
}

/** 排行维度：个人 / 部门 */
export type CrmRankDimension = 'personal' | 'dept';
