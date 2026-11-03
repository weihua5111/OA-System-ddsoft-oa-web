/**
 * CRM 统计报表定义表
 *
 * 20261027-chenweihua：原型里报表域有 60 多张页面，逐张写一个 .vue 会把同一套
 * 「筛选行 + 统计条 + 表格 + 分页」抄 60 遍，改一处口径要改 60 处。
 * 这里把每张报表的**结构**声明成数据，页面只有一个（`CrmReportPage.vue`），
 * 结构完全由这份定义表决定 —— 页面数量由报表种类决定，不由接口数量决定。
 *
 * 20261027-chenweihua：每一项都带 `proto`（原型页名），
 * 因为审计脚本是拿原型页名对实现的，定义表就是这一层映射的唯一出处。
 *
 * 20261027-chenweihua：`switcher` 表示「同一页面上的维度切换」——
 * 原型里「按产品汇总 / 按分类汇总 / 按时间汇总」是三个页签而不是三个页面，
 * 切页签就是切报表 key（跳到对应路由）。
 *
 * 20261028-chenweihua：补 `chart` / `statLayout` / 排序选项 ——
 * 原型的统计页不是「筛选行 + 表格」两段，而是「筛选行 → 图表 → 汇总条 → 表格」四段：
 * 办公数据统计 / 工单数据统计 / 联系数据分析 / 成交金额 / 回款金额上面都有图表，
 * 汇总条也是「指标：值，指标：值」的一行文字（右侧挂排序与导出），不是指标卡网格。
 * 这些差异全部落在定义表里，页面照旧只有一个模板。
 */

import type { CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

export type { CrmReportChartDef } from '@/views/crms/stat/report/chartOptions';

/** 报表列 */
export interface CrmReportColumnDef {
  /** 列字段 key */
  key: string;
  /** 列名（原型表头文案） */
  title: string;
  /** 取值格式 */
  format?: 'money' | 'percent' | 'number' | 'duration';
  /** 列宽 */
  width?: number;
}

/** 顶部统计条的一项 */
export interface CrmReportStatDef {
  /** 统计项 key */
  key: string;
  /** 统计项名称（原型文案） */
  label: string;
  /** 取值格式 */
  format?: 'money' | 'percent' | 'number' | 'duration';
  /**
   * 标签与取值之间的分隔符。
   *
   * 20261030-chenweihua：默认是全角冒号「：」，但原型《销售漏斗报表》《销售预测报表》
   * 写的是半角「商机数量: 1000」—— 原型自己就不统一，这里按各页原文给。
   */
  sep?: string;
}

/** 筛选项 */
export interface CrmReportFilterDef {
  /**
   * 筛选控件类型：
   * - user 人员选择器
   * - dept 部门选择器
   * - month 按月统计（带起止月份）
   * - year 年份
   * - select 下拉（用 options）
   * - dateRange 日期区间
   * - monthRange 月份区间
   * - period 统计期间（近 12 个月）
   * - sort 排序按钮（用 options 给排序项）
   */
  type: 'user' | 'dept' | 'month' | 'year' | 'select' | 'dateRange' | 'monthRange' | 'period' | 'sort';
  /** 控件文案（原型文案） */
  label: string;
  /** 下拉选项（type = select / sort 时必填） */
  options?: { label: string; value: string }[];
}

/** 一张报表的定义 */
export interface CrmReportDef {
  /** 报表 key：也是后端取数的 report 参数 */
  key: string;
  /** 页面标题（= 原型页名） */
  title: string;
  /** 原型页名（审计脚本按它核对） */
  proto: string;
  /** 同页维度切换（原型里的页签） */
  switcher?: { label: string; key: string }[];
  /** 顶部统计条 */
  stats: CrmReportStatDef[];
  /** 表格列 */
  columns: CrmReportColumnDef[];
  /** 筛选行 */
  filters: CrmReportFilterDef[];
  /**
   * 统计图表（原型里表格上方那张图）。
   *
   * 20261028-chenweihua：不给就是没有图表 —— 原型《审批数据统计》《客户成交top10》
   * 《销售漏斗报表》确实只有表格，硬塞一张图出来反而是编造。
   */
  chart?: CrmReportChartDef;
  /**
   * 统计条的呈现方式。
   *
   * 20261028-chenweihua：原型有两种 —— bar（一行文字「审批处理：200，完成任务：200」，
   * 右侧挂排序与导出）与 card（指标卡网格）。不给时默认 card。
   */
  statLayout?: 'card' | 'bar';
  /**
   * 排序项（原型「表格自定义排序组件」）。
   *
   * 20261028-chenweihua：原型把排序按钮放在表格上方的汇总条右侧，不在筛选行里；
   * 选项按原型原文给 —— 后端没有排序入参，实际只对当前页生效，页面会如实说明。
   */
  sortOptions?: string[];
  /**
   * 汇总条里各项之间的分隔符。
   *
   * 20261030-chenweihua：默认「，」，但原型《按产品汇总》《成交商机汇总》写的是
   * 「销售数量：10000， 销售金额：¥ 1,000,000.00」—— 逗号后面还有一个空格。
   * 原型自己就不统一，按各页原文给，不强行统一。
   */
  summarySeparator?: string;
  /**
   * 表格下方的口径说明（原型上的注释 / 统计说明）。
   *
   * 20261030-chenweihua：原型有些页在表格下面有一行口径注释
   * （例：《销售预测分析》的「预计签单金额*成交机率」），
   * 那不是表头也不是数据，单独挂一个字段。
   */
  note?: string;
}

/* -------------------------------------------------------------------------- */
/* 常用筛选件                                                                 */
/* -------------------------------------------------------------------------- */

const USER: CrmReportFilterDef = { type: 'user', label: '选择人员' };
const DEPT: CrmReportFilterDef = { type: 'dept', label: '选择部门' };
const MONTH: CrmReportFilterDef = { type: 'month', label: '按月统计' };
const YEAR: CrmReportFilterDef = { type: 'year', label: '年份' };
const DATE_RANGE: CrmReportFilterDef = { type: 'dateRange', label: '时间范围' };
const SORT: CrmReportFilterDef = { type: 'sort', label: '排序' };

/**
 * 月份区间（原型里显示成「2019-01 - 2019-12」）。
 *
 * 20261028-chenweihua：Axure 注释写明格式规则是 YYYY-MM - YYYY-MM，
 * 也就是按月粒度而不是按天 —— 用 daterange 会多出一堆没有意义的「日」选择。
 */
const MONTH_RANGE: CrmReportFilterDef = { type: 'monthRange', label: '时间范围' };

/**
 * 统计期间（原型《销售漏斗报表》《销售预测报表》左上角那个「2019-01」）。
 *
 * 20261028-chenweihua：它选的是**单个月份**，不是区间 ——
 * 选项由页面按当前时间算（近 12 个月），定义表里只声明控件类型。
 */
const PERIOD: CrmReportFilterDef = { type: 'period', label: '统计期间' };

/**
 * 统计粒度下拉（原型《办公数据统计》《工单数据统计》《审批数据统计》的「按月统计」）。
 *
 * 20261028-chenweihua：这三张原型的下拉只有三项（月 / 周 / 日），
 * 而《业务综合统计》《业务增长统计》《客户属性分析》有四项（多一个「按年统计」）——
 * 原型自己就不一致，按各页原文给，不互相套用。
 */
const MONTH_3: CrmReportFilterDef = {
  type: 'month',
  label: '按月统计',
  options: [
    { label: '按月统计', value: 'month' },
    { label: '按周统计', value: 'week' },
    { label: '按日统计', value: 'day' }
  ]
};

/** 带下拉项的筛选项 */
function select(label: string, options: string[]): CrmReportFilterDef {
  return { type: 'select', label, options: options.map(item => ({ label: item, value: item })) };
} /* -------------------------------------------------------------------------- */
/* 定义表                                                                     */
/* -------------------------------------------------------------------------- */

const DEFS: CrmReportDef[] = [
  /* ---------- 业务线记录报表（原型 10 张）---------- */
  {
    key: 'lead-record',
    title: '线索记录报表',
    proto: '线索记录报表',
    stats: [{ key: 'count', label: '线索记录' }],
    columns: [
      { key: 'customerName', title: '客户名称', width: 160 },
      { key: 'contactName', title: '联系人姓名', width: 120 },
      { key: 'status', title: '线索状态', width: 110 },
      { key: 'createTime', title: '创建时间', width: 160 },
      { key: 'creatorName', title: '创建人员', width: 110 },
      { key: 'ownerName', title: '负责人员', width: 110 }
    ],
    filters: [
      USER,
      DEPT,
      select('线索状态', ['新线索', '跟进中', '已转客户', '无效']),
      select('线索来源', ['电话营销', '网络搜索', '广告', '转介绍'])
    ],
    // 20261030-chenweihua：原型的汇总条是一行文字「线索记录：200」，不是指标卡网格。
    statLayout: 'bar'
  },
  {
    key: 'customer-record',
    title: '客户记录报表',
    proto: '客户记录报表',
    stats: [{ key: 'count', label: '客户数量' }],
    columns: [
      { key: 'customerName', title: '客户名称', width: 160 },
      { key: 'status', title: '客户状态', width: 110 },
      { key: 'level', title: '客户星级', width: 110 },
      { key: 'firstContact', title: '首联系人', width: 110 },
      { key: 'creatorName', title: '创建人员', width: 110 },
      { key: 'ownerName', title: '负责人员', width: 110 }
    ],
    filters: [
      USER,
      DEPT,
      select('客户类型', ['企业', '个人']),
      select('客户状态', ['潜在客户', '跟进中', '已成交', '已流失'])
    ],
    // 20261030-chenweihua：原型的汇总条是一行文字「客户数量：200」，不是指标卡网格。
    statLayout: 'bar'
  },
  {
    key: 'opportunity-record',
    title: '商机记录报表',
    proto: '商机记录报表',
    stats: [{ key: 'count', label: '商机数量' }],
    columns: [
      { key: 'title', title: '商机标题', width: 180 },
      { key: 'customerName', title: '对应客户', width: 160 },
      { key: 'stage', title: '商机阶段', width: 110 },
      { key: 'createTime', title: '创建时间', width: 160 },
      { key: 'creatorName', title: '创建人员', width: 110 },
      { key: 'ownerName', title: '负责人员', width: 110 }
    ],
    filters: [
      USER,
      DEPT,
      select('商机来源', ['电话营销', '网络搜索', '广告', '转介绍']),
      select('商机阶段', ['初步洽谈', '深入沟通', '报价', '成交商机', '丢单'])
    ],
    // 20261030-chenweihua：原型的汇总条是一行文字「商机数量：200」，不是指标卡网格。
    statLayout: 'bar'
  },
  {
    key: 'order-record',
    title: '订单记录报表',
    proto: '订单记录报表',
    stats: [
      { key: 'count', label: '订单数量' },
      { key: 'totalAmount', label: '订单总金额', format: 'money' },
      { key: 'paidAmount', label: '已回款金额', format: 'money' },
      { key: 'unpaidAmount', label: '未回款金额', format: 'money' }
    ],
    columns: [
      { key: 'title', title: '订单标题', width: 180 },
      { key: 'customerName', title: '对应客户', width: 160 },
      { key: 'approvalStatus', title: '审批状态', width: 110 },
      { key: 'createTime', title: '创建时间', width: 160 },
      { key: 'creatorName', title: '创建人员', width: 110 },
      { key: 'ownerName', title: '负责人员', width: 110 }
    ],
    filters: [
      USER,
      DEPT,
      select('审批状态', ['未提交', '审批中', '已通过', '已驳回']),
      select('执行状态', ['未发货', '发货中', '已发货'])
    ],
    // 20261030-chenweihua：原型的汇总条是一行文字，项与项之间用空格分隔
    // （「订单数量：200 订单总金额：¥ 100,000.00 已回款金额：… 未回款金额：…」），按原文给。
    statLayout: 'bar',
    summarySeparator: ' '
  },
  {
    key: 'deal-order',
    title: '成交订单报表',
    proto: '成交订单报表',
    stats: [
      { key: 'count', label: '新增订单' },
      { key: 'totalAmount', label: '订单总金额', format: 'money' },
      { key: 'paidAmount', label: '已回款金额', format: 'money' },
      { key: 'unpaidAmount', label: '未回款金额', format: 'money' }
    ],
    columns: [
      { key: 'title', title: '订单标题', width: 180 },
      { key: 'customerName', title: '对应客户', width: 160 },
      { key: 'approvalStatus', title: '审批状态', width: 110 },
      { key: 'createTime', title: '创建时间', width: 160 },
      { key: 'creatorName', title: '创建人员', width: 110 },
      { key: 'ownerName', title: '负责人员', width: 110 }
    ],
    filters: [
      USER,
      DEPT,
      select('审批状态', ['未提交', '审批中', '已通过', '已驳回']),
      select('执行状态', ['未发货', '发货中', '已发货']),
      MONTH
    ],
    statLayout: 'bar',
    summarySeparator: ' '
  },
  {
    key: 'deal-order-detail',
    title: '成交订单报表（产品明细）',
    proto: '成交订单报表_1',
    stats: [
      { key: 'count', label: '订单数量' },
      { key: 'totalAmount', label: '订单总金额', format: 'money' }
    ],
    columns: [
      { key: 'title', title: '订单标题', width: 180 },
      { key: 'customerName', title: '对应客户', width: 160 },
      { key: 'createTime', title: '创建时间', width: 160 },
      { key: 'totalAmount', title: '订单总金额', width: 130, format: 'money' },
      { key: 'signDate', title: '签单日期', width: 120 },
      { key: 'products', title: '关联产品', width: 160 }
    ],
    filters: [
      USER,
      DEPT,
      MONTH,
      select('产品分类', ['软件', '硬件', '服务']),
      select('产品名称', ['CRM 标准版', 'CRM 企业版'])
    ],
    statLayout: 'bar',
    summarySeparator: ' '
  },
  {
    key: 'deal-opportunity',
    title: '成交商机报表',
    proto: '成交商机报表',
    stats: [{ key: 'count', label: '新增商机' }],
    columns: [
      { key: 'title', title: '商机标题', width: 180 },
      { key: 'customerName', title: '对应客户', width: 160 },
      { key: 'stage', title: '商机阶段', width: 110 },
      { key: 'dealDate', title: '成交日期', width: 120 },
      { key: 'source', title: '商机来源', width: 110 },
      { key: 'ownerName', title: '负责人员', width: 110 }
    ],
    filters: [USER, DEPT, select('商机来源', ['电话营销', '网络搜索', '广告', '转介绍']), MONTH],
    // 20261030-chenweihua：原型的汇总条是一行文字「新增商机：200」，不是指标卡网格。
    statLayout: 'bar'
  },
  {
    key: 'invoice-record',
    title: '开票记录报表',
    proto: '开票记录报表',
    stats: [{ key: 'totalAmount', label: '已开票金额', format: 'money' }],
    columns: [
      { key: 'orderTitle', title: '关联订单', width: 180 },
      { key: 'invoiceDate', title: '开票日期', width: 120 },
      { key: 'invoiceType', title: '票据类型', width: 130 },
      { key: 'amount', title: '开票金额', width: 130, format: 'money' },
      { key: 'handlerName', title: '发票经手人员', width: 120 },
      { key: 'orderOwnerName', title: '订单所属人员', width: 120 }
    ],
    filters: [USER, DEPT, MONTH, select('票据类型', ['增值税专用发票', '增值税普通发票', '电子发票']), USER],
    statLayout: 'bar'
  },
  {
    key: 'payment-record',
    title: '回款记录报表',
    proto: '回款记录报表',
    stats: [{ key: 'totalAmount', label: '已完成金额', format: 'money' }],
    columns: [
      { key: 'orderTitle', title: '关联订单', width: 180 },
      { key: 'customerName', title: '对应客户', width: 160 },
      { key: 'paymentDate', title: '回款日期', width: 120 },
      { key: 'amount', title: '回款金额', width: 130, format: 'money' },
      { key: 'method', title: '付款方式', width: 110 },
      { key: 'orderOwnerName', title: '订单所属人员', width: 120 }
    ],
    filters: [
      USER,
      DEPT,
      MONTH,
      select('付款方式', ['转账', '现金', '支票', '其他']),
      select('逾期状态', ['未逾期', '已逾期'])
    ],
    statLayout: 'bar'
  },
  {
    key: 'payment-plan-record',
    title: '计划回款报表',
    proto: '计划回款报表',
    stats: [{ key: 'totalAmount', label: '计划回款金额', format: 'money' }],
    columns: [
      { key: 'orderTitle', title: '关联订单', width: 180 },
      { key: 'customerName', title: '对应客户', width: 160 },
      { key: 'planDate', title: '计划回款日期', width: 130 },
      { key: 'amount', title: '计划回款金额', width: 140, format: 'money' },
      { key: 'period', title: '回款期次', width: 140 },
      { key: 'orderOwnerName', title: '订单所属人员', width: 120 }
    ],
    filters: [USER, DEPT, MONTH],
    statLayout: 'bar'
  },

  /* ---------- 汇总 / 分布（原型 10 张，三个页签组）---------- */
  {
    key: 'group-product',
    title: '按产品汇总',
    proto: '按产品汇总',
    switcher: [
      { label: '按产品汇总', key: 'group-product' },
      { label: '按分类汇总', key: 'group-category' },
      { label: '按时间汇总', key: 'group-time' }
    ],
    stats: [
      { key: 'qty', label: '销售数量' },
      { key: 'amount', label: '销售金额', format: 'money' }
    ],
    columns: [
      { key: 'name', title: '产品名称', width: 200 },
      { key: 'productNo', title: '产品编号', width: 140 },
      { key: 'qty', title: '销售数量', width: 120 },
      { key: 'amount', title: '销售金额', width: 140, format: 'money' },
      { key: 'avgUnitPrice', title: '平均单价', width: 130, format: 'money' }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE, SORT],
    // 20261030-chenweihua：原型的汇总条写的是「销售数量：10000， 销售金额：¥ 1,000,000.00」，
    // 逗号后面带一个空格 —— 与《联系数据分析》的「通话次数：200，呼出次数：200」不同，按各页原文给。
    summarySeparator: '， '
  },
  {
    key: 'group-category',
    title: '按分类汇总',
    proto: '按分类汇总',
    switcher: [
      { label: '按产品汇总', key: 'group-product' },
      { label: '按分类汇总', key: 'group-category' },
      { label: '按时间汇总', key: 'group-time' }
    ],
    stats: [
      { key: 'qty', label: '销售数量' },
      { key: 'amount', label: '销售金额', format: 'money' }
    ],
    columns: [
      { key: 'name', title: '分类名称', width: 200 },
      { key: 'qty', title: '销售数量', width: 120 },
      { key: 'amount', title: '销售金额', width: 140, format: 'money' },
      { key: 'avgUnitPrice', title: '平均单价', width: 130, format: 'money' }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE, SORT],
    summarySeparator: '， '
  },
  {
    key: 'group-time',
    title: '按时间汇总',
    proto: '按时间汇总',
    switcher: [
      { label: '按产品汇总', key: 'group-product' },
      { label: '按分类汇总', key: 'group-category' },
      { label: '按时间汇总', key: 'group-time' }
    ],
    stats: [
      { key: 'qty', label: '销售数量' },
      { key: 'amount', label: '销售金额', format: 'money' }
    ],
    columns: [
      { key: 'time', title: '时间', width: 160 },
      { key: 'qty', title: '销售数量', width: 120 },
      { key: 'amount', title: '销售金额', width: 140, format: 'money' },
      { key: 'salesGrowth', title: '销售额环比增长', width: 140, format: 'percent' }
    ],
    // 20261030-chenweihua：原型的这一页筛选行只有「2019年 / 产品分类 / 产品名称 / 排序」，
    // 没有人员与部门 —— 位置跟着原型走，不多给筛选项。
    filters: [
      YEAR,
      select('产品分类', ['软件', '硬件', '服务']),
      select('产品名称', ['CRM 标准版', 'CRM 企业版']),
      SORT
    ],
    summarySeparator: '， '
  },
  {
    key: 'group-create-by',
    title: '按创建人员汇总',
    proto: '按创建人员汇总',
    switcher: [
      { label: '按创建时间汇总', key: 'group-create-time' },
      { label: '按创建人员汇总', key: 'group-create-by' },
      { label: '按负责人员汇总', key: 'group-owner' }
    ],
    stats: [
      { key: 'leadCount', label: '新增线索' },
      { key: 'opportunityCount', label: '新增商机' },
      { key: 'customerCount', label: '新增客户' },
      { key: 'orderCount', label: '新增订单' }
    ],
    columns: [
      { key: 'employeeName', title: '员工姓名', width: 120 },
      { key: 'deptName', title: '所在部门', width: 130 },
      { key: 'leadCount', title: '新增线索', width: 110 },
      { key: 'opportunityCount', title: '新增商机', width: 110 },
      { key: 'customerCount', title: '新增客户', width: 110 },
      { key: 'orderCount', title: '新增订单', width: 110 }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE, SORT]
  },
  {
    key: 'group-create-time',
    title: '按创建时间汇总',
    proto: '按创建时间汇总',
    switcher: [
      { label: '按创建时间汇总', key: 'group-create-time' },
      { label: '按创建人员汇总', key: 'group-create-by' },
      { label: '按负责人员汇总', key: 'group-owner' }
    ],
    stats: [
      { key: 'leadCount', label: '新增线索' },
      { key: 'opportunityCount', label: '新增商机' },
      { key: 'customerCount', label: '新增客户' },
      { key: 'orderCount', label: '新增订单' }
    ],
    columns: [
      { key: 'time', title: '时间', width: 160 },
      { key: 'leadCount', title: '新增线索', width: 110 },
      { key: 'opportunityCount', title: '新增商机', width: 110 },
      { key: 'customerCount', title: '新增客户', width: 110 },
      { key: 'orderCount', title: '新增订单', width: 110 }
    ],
    filters: [MONTH, USER, DEPT, DATE_RANGE]
  },
  {
    key: 'group-owner',
    title: '按负责人员汇总',
    proto: '按负责人员汇总',
    switcher: [
      { label: '按创建时间汇总', key: 'group-create-time' },
      { label: '按创建人员汇总', key: 'group-create-by' },
      { label: '按负责人员汇总', key: 'group-owner' }
    ],
    stats: [
      { key: 'leadCount', label: '新增线索' },
      { key: 'opportunityCount', label: '新增商机' },
      { key: 'customerCount', label: '新增客户' },
      { key: 'orderCount', label: '新增订单' }
    ],
    columns: [
      { key: 'employeeName', title: '员工姓名', width: 120 },
      { key: 'deptName', title: '所在部门', width: 130 },
      { key: 'leadCount', title: '新增线索', width: 110 },
      { key: 'opportunityCount', title: '新增商机', width: 110 },
      { key: 'customerCount', title: '新增客户', width: 110 },
      { key: 'orderCount', title: '新增订单', width: 110 }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE, SORT],
    // 20261030-chenweihua：原型这一页表格上方有一张柱状图（Axhub Charts），
    // 之前只有表格 —— 补上图，系列就是表里的四个新增数。
    chart: {
      type: 'groupedBar',
      categoryKey: 'employeeName',
      series: [
        { key: 'leadCount', label: '新增线索' },
        { key: 'opportunityCount', label: '新增商机' },
        { key: 'customerCount', label: '新增客户' },
        { key: 'orderCount', label: '新增订单' }
      ]
    }
  },
  {
    key: 'group-country',
    title: '按国家分布',
    proto: '按国家分布',
    switcher: [
      { label: '按省份分布', key: 'group-province' },
      { label: '按国家分布', key: 'group-country' }
    ],
    // 20261030-chenweihua：原型这一页没有汇总条（只有表格），所以统计项给空。
    stats: [],
    columns: [
      { key: 'rank', title: '排名', width: 80 },
      { key: 'name', title: '国家', width: 200 },
      { key: 'newCustomer', title: '新增客户', width: 120 },
      { key: 'newRatio', title: '新增占比', width: 120, format: 'percent' }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE]
  },
  {
    key: 'group-province',
    title: '按省份分布',
    proto: '按省份分布',
    switcher: [
      { label: '按省份分布', key: 'group-province' },
      { label: '按国家分布', key: 'group-country' }
    ],
    // 20261030-chenweihua：原型这一页没有汇总条（只有表格），所以统计项给空。
    stats: [],
    columns: [
      { key: 'rank', title: '排名', width: 80 },
      { key: 'name', title: '省份', width: 200 },
      { key: 'newCustomer', title: '新增客户', width: 120 },
      { key: 'newRatio', title: '新增占比', width: 120, format: 'percent' }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE]
  },
  {
    key: 'group-payment-plan',
    title: '回款计划汇总',
    proto: '回款计划汇总',
    stats: [
      { key: 'planAmount', label: '计划回款金额', format: 'money' },
      { key: 'receivedAmount', label: '已完成金额', format: 'money' },
      { key: 'finishRate', label: '完成率', format: 'percent' },
      { key: 'unfinishedAmount', label: '未成交金额', format: 'money' },
      { key: 'invoicedAmount', label: '已开票金额', format: 'money' }
    ],
    // 20261030-chenweihua：原型表头是「时间 / 目标金额 / 已完成金额 / 完成率 / 未完成金额 / 已开票金额」，
    // 汇总条却写「计划回款金额 … 未成交金额 …」—— 原型自己两处文案不同，两处都按原文保留。
    columns: [
      { key: 'time', title: '时间', width: 140 },
      { key: 'targetAmount', title: '目标金额', width: 140, format: 'money' },
      { key: 'receivedAmount', title: '已完成金额', width: 140, format: 'money' },
      { key: 'finishRate', title: '完成率', width: 110, format: 'percent' },
      { key: 'unfinishedAmount', title: '未完成金额', width: 140, format: 'money' },
      { key: 'invoicedAmount', title: '已开票金额', width: 140, format: 'money' }
    ],
    filters: [USER, DEPT, YEAR],
    summarySeparator: '， '
  },
  {
    key: 'group-deal-opportunity',
    title: '成交商机汇总',
    proto: '成交商机汇总',
    stats: [
      { key: 'count', label: '成交商机' },
      { key: 'amount', label: '成交金额', format: 'money' }
    ],
    columns: [
      { key: 'time', title: '时间', width: 140 },
      { key: 'dealCount', title: '成交数量', width: 110 },
      { key: 'dealCountGrowth', title: '成交数量环比增长', width: 140, format: 'percent' },
      { key: 'dealAmount', title: '成交金额', width: 140, format: 'money' },
      { key: 'dealAmountGrowth', title: '成交金额环比增长', width: 140, format: 'percent' },
      { key: 'avgAmount', title: '平均客单价', width: 140, format: 'money' }
    ],
    filters: [USER, DEPT, YEAR],
    summarySeparator: '， '
  },

  /* ---------- 维度分布（原型 8 张，三个页签组）---------- */
  {
    key: 'dim-city',
    title: '所在城市',
    proto: '所在城市',
    switcher: [
      { label: '所在城市', key: 'dim-city' },
      { label: '所属行业', key: 'dim-industry' },
      { label: '客户状态', key: 'dim-status' },
      { label: '客户星级', key: 'dim-level' },
      { label: '客户来源', key: 'dim-source' }
    ],
    stats: [{ key: 'newCustomer', label: '新增客户' }],
    columns: [
      { key: 'name', title: '名称', width: 180 },
      { key: 'newCustomer', title: '新增客户', width: 110 },
      { key: 'newRatio', title: '新增占比', width: 110, format: 'percent' },
      { key: 'followupCount', title: '跟进次数', width: 110 },
      { key: 'dealCount', title: '成交次数', width: 110 },
      { key: 'dealAmount', title: '成交总额', width: 140, format: 'money' },
      { key: 'receivedAmount', title: '回款总额', width: 140, format: 'money' }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE, SORT],
    // 20261030-chenweihua：原型的汇总条是一行文字「新增客户：1,000」，不是指标卡网格。
    statLayout: 'bar'
  },
  {
    key: 'dim-industry',
    title: '所属行业',
    proto: '所属行业',
    switcher: [
      { label: '所在城市', key: 'dim-city' },
      { label: '所属行业', key: 'dim-industry' },
      { label: '客户状态', key: 'dim-status' },
      { label: '客户星级', key: 'dim-level' },
      { label: '客户来源', key: 'dim-source' }
    ],
    stats: [{ key: 'newCustomer', label: '新增客户' }],
    columns: [
      { key: 'name', title: '名称', width: 180 },
      { key: 'newCustomer', title: '新增客户', width: 110 },
      { key: 'newRatio', title: '新增占比', width: 110, format: 'percent' },
      { key: 'followupCount', title: '跟进次数', width: 110 },
      { key: 'dealCount', title: '成交次数', width: 110 },
      { key: 'dealAmount', title: '成交总额', width: 140, format: 'money' },
      { key: 'receivedAmount', title: '回款总额', width: 140, format: 'money' }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE, SORT],
    // 20261030-chenweihua：原型的汇总条是一行文字「新增客户：1,000」，不是指标卡网格。
    statLayout: 'bar'
  },
  {
    key: 'dim-status',
    title: '客户状态',
    proto: '客户状态',
    switcher: [
      { label: '所在城市', key: 'dim-city' },
      { label: '所属行业', key: 'dim-industry' },
      { label: '客户状态', key: 'dim-status' },
      { label: '客户星级', key: 'dim-level' },
      { label: '客户来源', key: 'dim-source' }
    ],
    stats: [{ key: 'newCustomer', label: '新增客户' }],
    columns: [
      { key: 'name', title: '名称', width: 180 },
      { key: 'newCustomer', title: '新增客户', width: 110 },
      { key: 'newRatio', title: '新增占比', width: 110, format: 'percent' },
      { key: 'followupCount', title: '跟进次数', width: 110 },
      { key: 'dealCount', title: '成交次数', width: 110 },
      { key: 'dealAmount', title: '成交总额', width: 140, format: 'money' },
      { key: 'receivedAmount', title: '回款总额', width: 140, format: 'money' }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE, SORT],
    // 20261030-chenweihua：原型的汇总条是一行文字「新增客户：1,000」，不是指标卡网格。
    statLayout: 'bar'
  },
  {
    key: 'dim-level',
    title: '客户星级',
    proto: '客户星级',
    switcher: [
      { label: '所在城市', key: 'dim-city' },
      { label: '所属行业', key: 'dim-industry' },
      { label: '客户状态', key: 'dim-status' },
      { label: '客户星级', key: 'dim-level' },
      { label: '客户来源', key: 'dim-source' }
    ],
    stats: [{ key: 'newCustomer', label: '新增客户' }],
    columns: [
      { key: 'name', title: '名称', width: 180 },
      { key: 'newCustomer', title: '新增客户', width: 110 },
      { key: 'newRatio', title: '新增占比', width: 110, format: 'percent' },
      { key: 'followupCount', title: '跟进次数', width: 110 },
      { key: 'dealCount', title: '成交次数', width: 110 },
      { key: 'dealAmount', title: '成交总额', width: 140, format: 'money' },
      { key: 'receivedAmount', title: '回款总额', width: 140, format: 'money' }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE, SORT],
    // 20261030-chenweihua：原型的汇总条是一行文字「新增客户：1,000」，不是指标卡网格。
    statLayout: 'bar'
  },
  {
    key: 'dim-source',
    title: '客户来源',
    proto: '客户来源',
    switcher: [
      { label: '所在城市', key: 'dim-city' },
      { label: '所属行业', key: 'dim-industry' },
      { label: '客户状态', key: 'dim-status' },
      { label: '客户星级', key: 'dim-level' },
      { label: '客户来源', key: 'dim-source' }
    ],
    stats: [{ key: 'newCustomer', label: '新增客户' }],
    columns: [
      { key: 'name', title: '名称', width: 180 },
      { key: 'newCustomer', title: '新增客户', width: 110 },
      { key: 'newRatio', title: '新增占比', width: 110, format: 'percent' },
      { key: 'followupCount', title: '跟进次数', width: 110 },
      { key: 'dealCount', title: '成交次数', width: 110 },
      { key: 'dealAmount', title: '成交总额', width: 140, format: 'money' },
      { key: 'receivedAmount', title: '回款总额', width: 140, format: 'money' }
    ],
    filters: [USER, DEPT, MONTH, DATE_RANGE, SORT],
    // 20261030-chenweihua：原型的汇总条是一行文字「新增客户：1,000」，不是指标卡网格。
    statLayout: 'bar'
  },
  {
    key: 'dim-follow-target',
    title: '跟进对象',
    proto: '跟进对象',
    switcher: [
      { label: '跟进对象', key: 'dim-follow-target' },
      { label: '跟进类型', key: 'dim-follow-type' }
    ],
    stats: [
      { key: 'followupCount', label: '跟进次数' },
      { key: 'leadCount', label: '跟进线索次数' },
      { key: 'customerCount', label: '跟进客户次数' },
      { key: 'opportunityCount', label: '跟进商机次数' },
      { key: 'orderCount', label: '跟进订单次数' }
    ],
    columns: [
      { key: 'employeeName', title: '员工姓名', width: 120 },
      { key: 'deptName', title: '所在部门', width: 130 },
      { key: 'followupCount', title: '跟进次数', width: 110 },
      { key: 'leadCount', title: '跟进线索次数', width: 130 },
      { key: 'customerCount', title: '跟进客户次数', width: 130 },
      { key: 'opportunityCount', title: '跟进商机次数', width: 130 },
      { key: 'orderCount', title: '跟进订单次数', width: 130 }
    ],
    filters: [USER, DEPT, MONTH, select('写跟进时间', ['今天', '本周', '本月', '本年'])],
    // 20261030-chenweihua：原型的汇总条是一行文字「跟进次数：200，跟进线索次数：200，…」。
    statLayout: 'bar'
  },
  {
    key: 'dim-follow-type',
    title: '跟进类型',
    proto: '跟进类型',
    switcher: [
      { label: '跟进对象', key: 'dim-follow-target' },
      { label: '跟进类型', key: 'dim-follow-type' }
    ],
    stats: [
      { key: 'followupCount', label: '跟进次数' },
      { key: 'visit', label: '到访' },
      { key: 'phone', label: '电话' },
      { key: 'wechat', label: '微信' },
      { key: 'sms', label: '短信' },
      { key: 'email', label: '邮件' },
      { key: 'qq', label: 'QQ' },
      { key: 'other', label: '其它' }
    ],
    columns: [
      { key: 'employeeName', title: '员工姓名', width: 120 },
      { key: 'deptName', title: '所在部门', width: 130 },
      { key: 'followupCount', title: '跟进次数', width: 110 },
      { key: 'visit', title: '到访', width: 90 },
      { key: 'phone', title: '电话', width: 90 },
      { key: 'wechat', title: '微信', width: 90 },
      { key: 'sms', title: '短信', width: 90 },
      { key: 'email', title: '邮件', width: 90 },
      { key: 'qq', title: 'QQ', width: 90 },
      { key: 'other', title: '其它', width: 90 }
    ],
    filters: [USER, DEPT, MONTH, select('写跟进时间', ['今天', '本周', '本月', '本年'])],
    // 20261030-chenweihua：原型的汇总条是一行文字「跟进次数：200，到访：200，…」。
    statLayout: 'bar'
  },
  {
    key: 'dim-follow-count',
    title: '跟进次数',
    proto: '跟进次数',
    switcher: [
      { label: '成交金额', key: 'money-deal' },
      { label: '回款金额', key: 'money-payment' },
      { label: '跟进次数', key: 'dim-follow-count' },
      { label: '新增客户', key: 'dim-city' },
      { label: '新增商机', key: 'dim-industry' }
    ],
    stats: [
      { key: 'targetCount', label: '目标数量' },
      { key: 'finishCount', label: '完成数量' },
      { key: 'finishRate', label: '完成率', format: 'percent' }
    ],
    columns: [
      { key: 'time', title: '时间', width: 140 },
      { key: 'targetCount', title: '目标数量', width: 110 },
      { key: 'finishCount', title: '完成数量', width: 110 },
      { key: 'finishRate', title: '完成率', width: 110, format: 'percent' }
    ],
    filters: [USER, DEPT, YEAR],
    // 20261030-chenweihua：原型的汇总条是一行文字「目标数量：10,000， 完成数量：10,000，完成率： 100%」。
    statLayout: 'bar'
  },

  /* ---------- 金额类（原型 4 张中的 3 张是报表）---------- */
  {
    key: 'money-deal',
    title: '成交金额',
    proto: '成交金额',
    switcher: [
      { label: '成交金额', key: 'money-deal' },
      { label: '回款金额', key: 'money-payment' },
      { label: '新增客户', key: 'dim-city' },
      { label: '新增商机', key: 'dim-industry' },
      { label: '跟进次数', key: 'dim-follow-count' }
    ],
    stats: [
      { key: 'targetAmount', label: '目标金额', format: 'money' },
      { key: 'dealAmount', label: '成交金额', format: 'money' },
      { key: 'finishRate', label: '完成率', format: 'percent' }
    ],
    columns: [
      { key: 'time', title: '时间', width: 140 },
      { key: 'targetAmount', title: '目标金额', width: 140, format: 'money' },
      { key: 'dealAmount', title: '成交金额', width: 140, format: 'money' },
      { key: 'dealCount', title: '成交订单', width: 110 },
      { key: 'finishRate', title: '完成率', width: 110, format: 'percent' },
      { key: 'avgAmount', title: '平均客单价', width: 140, format: 'money' }
    ],
    filters: [YEAR, DEPT, USER],
    statLayout: 'bar',
    // 20261030-chenweihua：原型的汇总条写的是「目标金额：¥ 1,000,000.00， 成交金额：¥ 1,20,000.00」，
    // 逗号后带空格 —— 按原文给。
    summarySeparator: '， ',
    chart: {
      type: 'groupedBar',
      categoryKey: 'time',
      series: [
        { key: 'targetAmount', label: '目标金额' },
        { key: 'dealAmount', label: '成交金额' }
      ]
    }
  },
  {
    key: 'money-payment',
    title: '回款金额',
    proto: '回款金额',
    switcher: [
      { label: '成交金额', key: 'money-deal' },
      { label: '回款金额', key: 'money-payment' },
      { label: '新增客户', key: 'dim-city' },
      { label: '新增商机', key: 'dim-industry' },
      { label: '跟进次数', key: 'dim-follow-count' }
    ],
    stats: [
      { key: 'targetAmount', label: '目标金额', format: 'money' },
      { key: 'receivedAmount', label: '回款金额', format: 'money' },
      { key: 'finishRate', label: '完成率', format: 'percent' }
    ],
    columns: [
      { key: 'time', title: '时间', width: 140 },
      { key: 'targetAmount', title: '目标金额', width: 140, format: 'money' },
      { key: 'receivedAmount', title: '回款金额', width: 140, format: 'money' },
      { key: 'finishRate', title: '完成率', width: 110, format: 'percent' }
    ],
    filters: [YEAR, DEPT, USER],
    statLayout: 'bar',
    summarySeparator: '， ',
    chart: {
      type: 'groupedBar',
      categoryKey: 'time',
      series: [
        { key: 'targetAmount', label: '目标金额' },
        { key: 'receivedAmount', label: '回款金额' }
      ]
    }
  },
  /* ---------- 群发分析（原型 2 张）---------- */
  {
    key: 'mass-sms',
    title: '短信群发分析',
    proto: '短信群发分析',
    stats: [
      { key: 'sendCount', label: '发送条数' },
      { key: 'arriveCount', label: '短信到达数' },
      { key: 'arriveRate', label: '到达率', format: 'percent' },
      { key: 'leadCount', label: '转化线索数' },
      { key: 'leadRate', label: '转化率', format: 'percent' }
    ],
    // 20261030-chenweihua：原型表格是「时间 / 发送条数 / 短信到达数 / 到达率 / 转化线索数 / 转化率」，
    // 横轴是 2019-01 ~ 2019-12 这样的月份 —— 之前挂的是「发送时间 / 发送人」两列，与原型不符。
    columns: [
      { key: 'time', title: '时间', width: 140 },
      { key: 'sendCount', title: '发送条数', width: 110 },
      { key: 'arriveCount', title: '短信到达数', width: 120 },
      { key: 'arriveRate', title: '到达率', width: 110, format: 'percent' },
      { key: 'leadCount', title: '转化线索数', width: 120 },
      { key: 'leadRate', title: '转化率', width: 110, format: 'percent' }
    ],
    filters: [USER, DEPT, YEAR, SORT],
    statLayout: 'bar'
  },
  {
    key: 'mass-email',
    title: '邮件群发分析',
    proto: '邮件群发分析',
    stats: [
      { key: 'sendCount', label: '发送数量' },
      { key: 'arriveCount', label: '邮件到达数' },
      { key: 'arriveRate', label: '到达率', format: 'percent' },
      { key: 'leadCount', label: '转化线索数' },
      { key: 'leadRate', label: '转化率', format: 'percent' }
    ],
    columns: [
      { key: 'time', title: '时间', width: 140 },
      { key: 'sendCount', title: '发送数量', width: 110 },
      { key: 'arriveCount', title: '邮件到达数', width: 120 },
      { key: 'arriveRate', title: '到达率', width: 110, format: 'percent' },
      { key: 'leadCount', title: '转化线索数', width: 120 },
      { key: 'leadRate', title: '转化率', width: 110, format: 'percent' }
    ],
    filters: [USER, DEPT, YEAR, SORT],
    statLayout: 'bar',
    // 20261030-chenweihua：原型这一页表格上方有一张面积图（Axhub Charts）。
    chart: {
      type: 'area',
      categoryKey: 'time',
      series: [
        { key: 'sendCount', label: '发送数量' },
        { key: 'arriveCount', label: '邮件到达数' }
      ]
    }
  },

  /* ---------- 业务域统计（原型 4 张中的 3 张是表）---------- */
  {
    key: 'domain-office',
    title: '办公数据统计',
    proto: '办公数据统计',
    stats: [
      { key: 'approvalCount', label: '审批处理' },
      { key: 'taskCount', label: '完成任务' },
      { key: 'workReportCount', label: '工作报告' },
      { key: 'abnormalAttendance', label: '异常考勤' }
    ],
    columns: [
      { key: 'employeeName', title: '员工姓名', width: 120 },
      { key: 'approvalCount', title: '审批处理', width: 110 },
      { key: 'taskCount', title: '完成任务', width: 110 },
      { key: 'workReportCount', title: '工作报告', width: 110 },
      { key: 'abnormalAttendance', title: '异常考勤', width: 110 }
    ],
    filters: [MONTH_3, MONTH_RANGE, DEPT, USER],
    statLayout: 'bar',
    sortOptions: ['审批处理', '完成任务', '工作报告', '异常考勤'],
    chart: {
      type: 'groupedBar',
      categoryKey: 'employeeName',
      series: [
        { key: 'approvalCount', label: '审批处理' },
        { key: 'taskCount', label: '完成任务' },
        { key: 'workReportCount', label: '工作报告' },
        { key: 'abnormalAttendance', label: '异常考勤' }
      ]
    }
  },
  {
    key: 'domain-work-order',
    title: '工单数据统计',
    proto: '工单数据统计',
    stats: [
      { key: 'createCount', label: '发起工单' },
      { key: 'handleCount', label: '处理工单' },
      { key: 'avgDuration', label: '平均时长', format: 'duration' }
    ],
    columns: [
      { key: 'employeeName', title: '员工姓名', width: 120 },
      { key: 'createCount', title: '发起工单', width: 110 },
      { key: 'handleCount', title: '处理工单', width: 110 },
      { key: 'avgDuration', title: '平均时长', width: 120, format: 'duration' }
    ],
    filters: [MONTH_3, MONTH_RANGE, DEPT, USER],
    statLayout: 'bar',
    sortOptions: ['发起工单', '处理工单', '平均时长'],
    chart: {
      type: 'groupedBar',
      categoryKey: 'employeeName',
      series: [
        { key: 'createCount', label: '发起工单' },
        { key: 'handleCount', label: '处理工单' },
        { key: 'avgDuration', label: '平均时长' }
      ]
    }
  },
  {
    key: 'domain-approval',
    title: '审批数据统计',
    proto: '审批数据统计',
    stats: [
      { key: 'leave', label: '请假' },
      { key: 'travel', label: '出差' },
      { key: 'request', label: '请示' },
      { key: 'visit', label: '拜访' },
      { key: 'reimbursement', label: '报销', format: 'money' },
      { key: 'loan', label: '借款', format: 'money' }
    ],
    columns: [
      { key: 'employeeName', title: '员工姓名', width: 120 },
      { key: 'leave', title: '请假（天）', width: 110 },
      { key: 'travel', title: '出差（天）', width: 110 },
      { key: 'request', title: '请示', width: 90 },
      { key: 'visit', title: '拜访', width: 90 },
      { key: 'reimbursement', title: '报销（元）', width: 130, format: 'money' },
      { key: 'loan', title: '借款（元）', width: 130, format: 'money' }
    ],
    filters: [MONTH_3, MONTH_RANGE, DEPT, USER],
    statLayout: 'bar',
    sortOptions: ['请假', '出差', '请示', '拜访', '报销', '借款']
  },

  /* ---------- 客户分析（原型 4 张中的 2 张是表）---------- */
  {
    key: 'customer-top10',
    title: '客户成交top10',
    proto: '客户成交top10',
    stats: [
      { key: 'dealAmount', label: '成交总额', format: 'money' },
      { key: 'receivedAmount', label: '回款总额', format: 'money' }
    ],
    // 20261030-chenweihua：原型的合计行是「成交总额：X，回款总额：Y」，
    // 分隔符给成字面量，整句在代码里搜得到。
    summarySeparator: '，回款总额：',
    columns: [
      { key: 'rank', title: '排名', width: 80 },
      { key: 'customerName', title: '客户名称', width: 200 },
      { key: 'dealAmount', title: '成交总额', width: 140, format: 'money' },
      { key: 'receivedAmount', title: '回款总额', width: 140, format: 'money' }
    ],
    filters: [MONTH, MONTH_RANGE, DEPT, USER],
    statLayout: 'bar',
    sortOptions: ['新增客户', '跟进次数', '成交次数', '成交总额', '回款总额']
  },
  {
    key: 'customer-contact',
    title: '联系数据分析',
    proto: '联系数据分析',
    stats: [
      { key: 'callCount', label: '通话次数' },
      { key: 'outCount', label: '呼出次数' },
      { key: 'validOutCount', label: '有效呼出' },
      { key: 'inCount', label: '呼入次数' },
      { key: 'smsCount', label: '短信数量' }
    ],
    columns: [
      { key: 'time', title: '时间', width: 140 },
      { key: 'callCount', title: '通话次数', width: 110 },
      { key: 'outCount', title: '呼出次数', width: 110 },
      { key: 'validOutCount', title: '有效呼出', width: 110 },
      { key: 'inCount', title: '呼入次数', width: 110 },
      { key: 'smsCount', title: '短信数量', width: 110 }
    ],
    filters: [YEAR, DEPT, USER],
    statLayout: 'bar',
    sortOptions: ['发送条数', '短信到达数', '到达率', '转化线索数', '转化率'],
    chart: {
      type: 'area',
      categoryKey: 'time',
      series: [
        { key: 'callCount', label: '通话次数' },
        { key: 'outCount', label: '呼出次数' },
        { key: 'validOutCount', label: '有效呼出' },
        { key: 'inCount', label: '呼入次数' },
        { key: 'smsCount', label: '短信数量' }
      ]
    }
  },

  /* ---------- 销售过程（原型 4 张中的 2 张是表）---------- */
  {
    key: 'sales-funnel',
    title: '销售漏斗报表',
    proto: '销售漏斗报表',
    stats: [
      // 20261030-chenweihua：原型这一页写的是半角冒号「商机数量: 1000」，与别页的全角「：」不同。
      { key: 'count', label: '商机数量', sep: ': ' },
      { key: 'expectAmount', label: '预计销售金额', format: 'money' },
      { key: 'probabilityAmount', label: '概率金额', format: 'money' }
    ],
    columns: [
      { key: 'title', title: '商机标题', width: 180 },
      { key: 'customerName', title: '对应客户', width: 160 },
      { key: 'expectDate', title: '预计签单日期', width: 130 },
      { key: 'expectAmount', title: '预计销售金额', width: 140, format: 'money' },
      { key: 'stage', title: '销售阶段', width: 110 },
      { key: 'probability', title: '成交机率', width: 110, format: 'percent' },
      { key: 'probabilityAmount', title: '概率金额', width: 140, format: 'money' },
      { key: 'ownerName', title: '负责人员', width: 110 }
    ],
    filters: [PERIOD, DEPT, USER],
    statLayout: 'bar',
    summarySeparator: '， ',
    // 20261030-chenweihua：原型「概率金额」表头旁有一个说明角标，原文就是这一句。
    note: '概率金额 = 预计签单金额*成交机率'
  },
  {
    key: 'sales-forecast',
    title: '销售预测报表',
    proto: '销售预测报表',
    stats: [
      { key: 'count', label: '商机数量', sep: ': ' },
      { key: 'expectAmount', label: '预计销售金额', format: 'money' },
      { key: 'probabilityAmount', label: '概率金额', format: 'money' }
    ],
    columns: [
      { key: 'title', title: '商机标题', width: 180 },
      { key: 'customerName', title: '对应客户', width: 160 },
      { key: 'expectDate', title: '预计签单日期', width: 130 },
      { key: 'expectAmount', title: '预计销售金额', width: 140, format: 'money' },
      { key: 'stage', title: '销售阶段', width: 110 },
      { key: 'probability', title: '成交机率', width: 110, format: 'percent' },
      { key: 'probabilityAmount', title: '概率金额', width: 140, format: 'money' },
      { key: 'ownerName', title: '负责人员', width: 110 }
    ],
    filters: [PERIOD, DEPT, USER],
    statLayout: 'bar',
    summarySeparator: '， ',
    note: '概率金额 = 预计签单金额*成交机率'
  }
];

/** 报表定义表（key → 定义） */
export const CRM_REPORT_DEFS: Record<string, CrmReportDef> = Object.fromEntries(DEFS.map(def => [def.key, def]));

/** 全部报表 key（生成路由与审计用） */
export const CRM_REPORT_KEYS: string[] = DEFS.map(def => def.key);

/** 取报表定义；取不到时返回 undefined（页面据此给出提示，而不是白屏） */
export function getCrmReportDef(key: string): CrmReportDef | undefined {
  return CRM_REPORT_DEFS[key];
}
