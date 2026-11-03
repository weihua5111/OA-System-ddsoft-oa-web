/**
 * CRM 报表静态示例数据
 *
 * 20261029-chenweihua：为什么需要这份静态数据
 * ------------------------------------------------------------------
 * 报表取数端点（后端包 BP-01）还没交付，44 张报表页打开全是空表 ——
 * 页面结构（筛选行 / 统计条 / 表格 / 图表）都按原型做出来了，
 * 但用户看不到「表格有行、统计条有数、图表有形」的实际样子。
 * 用户指示：先做前端页面，数据用静态的。
 *
 * 20261029-chenweihua：这份数据的边界（别越界用）
 * ------------------------------------------------------------------
 * 1. 它是**示例数据**，不是业务数据 —— 页面上必须显眼标注，不能让人当成真实统计结果；
 * 2. 它只服务报表域；后端端点就绪后由 BP-01 整体替换，本文件届时删除；
 * 3. 值按**列语义**生成（金额列给金额、状态列给状态标签、姓名列给人名），
 *    不是随机串 —— 随机串会让页面看起来是坏的，而不是「像那么回事」；
 * 4. 同一张报表每次打开的数**必须一样**（种子由 reportKey + 行号决定），
 *    否则翻个页数据就变，用户会以为系统在乱出数；
 * 5. 行与行之间**要自洽**：比率列由本行的分子分母算出来，
 *    摘要由明细聚合出来 —— 不自洽的示例数据比空表更容易让人误判功能对错。
 */
import type { CrmReportSummaryItem } from '@/types/api/crms';
import type { CrmReportColumnDef, CrmReportDef, CrmReportStatDef } from '@/views/crms/stat/report/registry';

/** 报表行（与 CrmReportRow 同形） */
export type CrmSampleRow = Record<string, unknown>;

/** 示例行数：够翻两页（默认每页 10 条） */
const SAMPLE_ROW_COUNT = 12;

/** 示例数据基准时间：所有日期列围绕它往前推 */
const SAMPLE_BASE_DATE = new Date('2026-10-29T09:30:00');

/** 一天的毫秒数 */
const ONE_DAY_MS = 86400000;

/** 金额保留两位小数 */
const MONEY_SCALE = 2;

/* -------------------------------------------------------------------------- */
/* 候选词表                                                                    */
/* -------------------------------------------------------------------------- */

const COMPANIES = [
  '杭州云启科技有限公司',
  '上海智造网络股份公司',
  '深圳市远见信息技术有限公司',
  '北京中软数据服务有限公司',
  '成都市锦城商贸有限公司',
  '广州市南方物流集团',
  '南京市金陵智能装备公司',
  '苏州工业园区云图软件公司'
] as const;

const PROJECTS = [
  '云启 CRM 标准版采购项目',
  '数据中台一期建设',
  '智能客服系统升级',
  '供应链协同平台建设',
  '企业微信集成项目',
  'BI 报表定制开发',
  '客户运营中心扩容',
  '年度技术服务续约'
] as const;

const ORDER_TITLES = [
  '云启 CRM 标准版采购订单',
  '数据中台建设订单',
  '智能客服系统订单',
  'BI 报表定制订单',
  '年度技术服务续约订单',
  '移动端套件采购订单',
  '供应链协同平台订单',
  '客户运营中心扩容订单'
] as const;

const PERSONS = ['张伟', '李娜', '王芳', '刘强', '陈静', '杨洋', '赵磊', '周敏', '吴超', '徐丽'] as const;

const DEPTS = ['华东销售部', '华北销售部', '华南销售部', '西南销售部', '大客户部', '渠道合作部'] as const;

const CITIES = ['杭州', '上海', '深圳', '北京', '成都', '广州', '南京', '苏州'] as const;

const PROVINCES = ['浙江省', '上海市', '广东省', '北京市', '四川省', '江苏省'] as const;

const COUNTRIES = ['中国', '新加坡', '日本', '美国'] as const;

const INDUSTRIES = ['软件和信息技术服务业', '批发和零售业', '制造业', '金融业', '科学研究和技术服务业'] as const;

const PRODUCTS = ['CRM 标准版', 'CRM 企业版', '数据中台专业版', 'BI 报表模块', '移动端套件'] as const;

const CATEGORIES = ['软件', '硬件', '服务'] as const;

const CUSTOMER_STATUSES = ['潜在客户', '跟进中', '已成交', '已流失'] as const;

const LEAD_STATUSES = ['新线索', '跟进中', '已转客户', '无效'] as const;

const APPROVAL_STATUSES = ['未提交', '审批中', '已通过', '已驳回'] as const;

const STAGES = ['初步洽谈', '深入沟通', '报价', '成交商机', '丢单'] as const;

const SOURCES = ['电话营销', '网络搜索', '广告', '转介绍'] as const;

const PAY_METHODS = ['转账', '现金', '支票', '其他'] as const;

const INVOICE_TYPES = ['增值税专用发票', '增值税普通发票', '电子发票'] as const;

const GENDERS = ['男', '女'] as const;

const STAR_LEVELS = ['1 星', '2 星', '3 星', '4 星', '5 星'] as const;

const MONTH_LABELS = ['2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2026-05', '2026-04', '2026-03'] as const;

/**
 * 原型的月份轴（2019-01 ~ 2019-12）。
 *
 * 20261030-chenweihua：原型所有按月统计的报表，横轴与第一列都是这 12 个月
 * （《成交金额》《回款金额》《联系数据分析》《按创建时间汇总》《短信群发分析》…），
 * 示例数据按这个集合取，页面上出现的就是原型上那一组月份。
 */
const PROTO_MONTHS = [
  '2019-01',
  '2019-02',
  '2019-03',
  '2019-04',
  '2019-05',
  '2019-06',
  '2019-07',
  '2019-08',
  '2019-09',
  '2019-10',
  '2019-11',
  '2019-12'
] as const;

/** 原型基准年（proto 的年份下拉只写 2019 年） */
const PROTO_YEAR = 2019;

/**
 * 维度报表的取值集合（逐个抄自原型）。
 *
 * 20261030-chenweihua：这四个集合跟上面的通用词表（CITIES / INDUSTRIES / …）不是一回事 ——
 * 原型《所在城市》写的是「珠海 / 未归类」，《所属行业》写的是「办公文教 / 传媒广电」，
 * 通用词表里没有这些值，所以另开一份按原型抄，避免把原型上没有的词混进去。
 */
const DIM_CITIES = ['北京', '广州', '上海', '深圳', '天津', '武汉', '重庆', '杭州', '珠海', '苏州', '未归类'] as const;

const DIM_INDUSTRIES = [
  '家用电器',
  '交通运输',
  '商务服务',
  '家居用品',
  '电工电气',
  '数码产品',
  '通信产品',
  '办公文教',
  '运动休闲',
  '传媒广电',
  '未归类'
] as const;

const DIM_STATUSES = ['正在跟进', '正在试用', '准备购买', '准备付款', '已经购买', '暂时搁置'] as const;

const DIM_SOURCES = [
  '电话营销',
  '主动来电',
  '客户介绍',
  '朋友介绍',
  '独立开发',
  '网络搜索',
  '广告杂志',
  '展会促销',
  '其它途径'
] as const;

/** 原型《按国家分布》的国家取值（15 行里前 13 行给了名字） */
const GROUP_COUNTRIES = [
  '中国',
  '英国',
  '法国',
  '美国',
  '德国',
  '加拿大',
  '瑞典',
  '澳洲',
  '日本',
  '新加坡',
  '韩国',
  '芬兰',
  '瑞士'
] as const;

/** 原型《按省份分布》的省份取值 */
const GROUP_PROVINCES = [
  '北京',
  '广东省深圳市',
  '上海',
  '浙江',
  '江苏',
  '山东',
  '湖北',
  '福建',
  '四川',
  '天津',
  '河南',
  '陕西',
  '湖南',
  '重庆',
  '辽宁'
] as const;

/**
 * 少数报表的「名称」列语义不同（维度报表的名称是城市 / 行业 / 状态…），
 * 按 reportKey 覆盖。
 */
const NAME_POOL_BY_REPORT: Record<string, readonly string[]> = {
  'dim-city': DIM_CITIES,
  'dim-industry': DIM_INDUSTRIES,
  'dim-status': DIM_STATUSES,
  'dim-level': STAR_LEVELS,
  'dim-source': DIM_SOURCES,
  'group-country': GROUP_COUNTRIES,
  'group-province': GROUP_PROVINCES,
  'group-category': CATEGORIES,
  'group-product': PRODUCTS,
  'group-time': MONTH_LABELS,
  'group-create-time': MONTH_LABELS
};

/**
 * 每张报表的示例行数。
 *
 * 20261030-chenweihua：原型的汇总条上写的是「商机数量：200」「客户数量：200」「线索记录：200」，
 * 也就是说这几张记录报表的记录条数就是 200 —— 示例数据照这个条数生成，
 * 汇总条上的数才是原型上的那个数，而不是随手给一个 12。
 * 《客户成交top10》原型是 10 行，也照原型给。
 */
const SAMPLE_ROW_COUNT_BY_REPORT: Record<string, number> = {
  'lead-record': 200,
  'customer-record': 200,
  'opportunity-record': 200,
  'deal-opportunity': 200,
  'customer-top10': 10
};

/** 文本列的取词规则：按列标题的关键词选池子（顺序敏感，先具体后笼统） */
const TEXT_RULES: { pattern: RegExp; pool: readonly string[] }[] = [
  { pattern: /员工姓名|负责人员|创建人员|经手人员|发送人|所属人员|姓名/, pool: PERSONS },
  { pattern: /联系人/, pool: PERSONS },
  { pattern: /部门/, pool: DEPTS },
  { pattern: /所在城市|城市/, pool: CITIES },
  { pattern: /省份/, pool: PROVINCES },
  { pattern: /国家/, pool: COUNTRIES },
  { pattern: /行业/, pool: INDUSTRIES },
  { pattern: /产品/, pool: PRODUCTS },
  { pattern: /线索状态/, pool: LEAD_STATUSES },
  { pattern: /审批状态|执行状态/, pool: APPROVAL_STATUSES },
  { pattern: /阶段/, pool: STAGES },
  { pattern: /客户状态/, pool: CUSTOMER_STATUSES },
  { pattern: /星级|等级|级别/, pool: STAR_LEVELS },
  { pattern: /客户/, pool: COMPANIES },
  { pattern: /状态/, pool: CUSTOMER_STATUSES },
  { pattern: /来源/, pool: SOURCES },
  { pattern: /付款方式|方式/, pool: PAY_METHODS },
  { pattern: /分类/, pool: CATEGORIES },
  { pattern: /票据|发票类型/, pool: INVOICE_TYPES },
  { pattern: /性别/, pool: GENDERS },
  { pattern: /类型/, pool: CATEGORIES },
  { pattern: /订单标题|关联订单/, pool: ORDER_TITLES },
  { pattern: /标题/, pool: PROJECTS },
  { pattern: /名称/, pool: COMPANIES }
];

/** 计数列的标题关键词（这些列的标题里没有「数量 / 次数」，但值是数） */
const NUMBER_TITLE_PATTERN =
  /到访|电话|微信|短信|邮件|QQ|其它|请假|出差|请示|拜访|审批处理|完成任务|工作报告|异常考勤|发起工单|处理工单|新增线索|新增商机|新增客户|新增订单|跟进次数|线索记录|客户数量|商机数量|订单数量|销售数量|完成数量|目标数量|成交订单|转化线索数|发送条数|到达数|通话次数|呼出次数|有效呼出|呼入次数|短信数量/;

/** 金额列的标题关键词（标题里写的是「报销（元）」这种，不是「金额」） */
const MONEY_TITLE_PATTERN = /报销|借款/;

/**
 * 比率的算法。
 * key → 候选的「分子 / 分母」列对，取第一对两列都存在的。
 */
const RATE_FORMULAS: Record<string, [string, string][]> = {
  finishRate: [
    ['finishCount', 'targetCount'],
    ['dealAmount', 'targetAmount'],
    ['receivedAmount', 'targetAmount'],
    ['receivedAmount', 'planAmount']
  ],
  newRatio: [['newCustomer', 'newCustomer']],
  arriveRate: [['arriveCount', 'sendCount']],
  leadRate: [['leadCount', 'sendCount']]
};

/**
 * 派生列：值由本行的其它两列算出来。
 *
 * 20261030-chenweihua：原型的「平均单价 / 平均客单价」这类列不是独立取的数，
 * 而是「金额 ÷ 数量」—— 单独给一个随机数会让这一行自相矛盾（单价 × 数量 ≠ 金额）。
 */
const DERIVED_RATIO_COLUMNS: Record<string, [string, string]> = {
  avgUnitPrice: ['amount', 'qty'],
  avgAmount: ['dealAmount', 'dealCount']
};

/**
 * 环比列：值由本行与上一行算出来（原型「成交数量环比增长 / 成交金额环比增长 / 销售额环比增长」）。
 *
 * 20261030-chenweihua：key → 被比较的那一列。
 */
const GROWTH_SOURCE_COLUMNS: Record<string, string> = {
  dealCountGrowth: 'dealCount',
  dealAmountGrowth: 'dealAmount',
  salesGrowth: 'amount'
};

/* -------------------------------------------------------------------------- */
/* 伪随机                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * 字符串 → 稳定哈希（滚动哈希 + 取模）。
 *
 * 20261029-chenweihua：不用位运算 ——
 * 项目的 ESLint 禁 `no-bitwise`，而位运算在这里没有任何性能价值：
 * 这段只在页面打开时跑几十次。
 */
export function hash(text: string): number {
  const MODULUS = 1000000007;
  let result = 7;
  for (let index = 0; index < text.length; index += 1) {
    result = (result * 31 + text.charCodeAt(index)) % MODULUS;
  }
  return result;
}

/**
 * 线性同余伪随机数列。
 *
 * 20261029-chenweihua：为什么不用哈希直接当随机数
 * ------------------------------------------------------------------
 * 相邻两个字符串的哈希值只差 1（哈希是滚动算的），
 * 取模之后「相邻两行」拿到的偏移量也就只差 1 ——
 * 结果是 12 行的日期全挤在同一个月里，看着像坏了。
 * LCG 的相邻两次输出会跳很远，同一份种子永远给同一串数（刷新页面不变）。
 */
export function createRandom(seed: number): () => number {
  const MODULUS = 2147483647;
  const MULTIPLIER = 16807;
  let state = seed % MODULUS;
  if (state <= 0) state += MODULUS - 1;
  return () => {
    state = (state * MULTIPLIER) % MODULUS;
    return state;
  };
}

/** 从候选池里按随机数取一个 */
function pick(pool: readonly string[], draw: number): string {
  return pool[draw % pool.length];
}

/** 金额：万级、两位小数 */
function moneyValue(draw: number): number {
  const whole = 10000 + (draw % 190000);
  const cents = (draw % 100) / 100;
  return Number((whole + cents).toFixed(MONEY_SCALE));
}

/** 百分数：0~100（前端 formatCrmPercent 对 >1 的值按百分数处理） */
function percentValue(draw: number): number {
  return 10 + (draw % 85);
}

/** 时长：秒 */
function durationValue(draw: number): number {
  return 300 + (draw % 7000);
}

/** 计数 */
function numberValue(draw: number): number {
  return 1 + (draw % 60);
}

/** 行基准时间：按随机数在基准时间之前推 */
function rowDate(draw: number): Date {
  const offset = draw % 300;
  return new Date(SAMPLE_BASE_DATE.getTime() - offset * ONE_DAY_MS);
}

/** 日期 → 'yyyy-MM-dd HH:mm:ss' */
function formatDateTime(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  return `${day} ${time}`;
}

/** 日期 → 'yyyy-MM' */
function formatMonth(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** 日期 → 'yyyy-MM-dd' */
function formatDay(date: Date): string {
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/* -------------------------------------------------------------------------- */
/* 列值生成                                                                   */
/* -------------------------------------------------------------------------- */

/** 生成一列时的上下文 */
interface SampleContext {
  /** 报表定义 */
  def: CrmReportDef;
  /** 列定义 */
  column: CrmReportColumnDef;
  /** 行号（0 起） */
  rowIndex: number;
  /** 取下一个随机数（每列固定取一次，取数次数恒定 ⇒ 同一张报表每次结果一致） */
  next: () => number;
  /** 行基准时间 */
  date: Date;
}

/** 文本列取哪个词池 */
function textPool(ctx: SampleContext): readonly string[] {
  if (ctx.column.key === 'name') {
    return NAME_POOL_BY_REPORT[ctx.def.key] ?? COMPANIES;
  }
  const rule = TEXT_RULES.find(item => item.pattern.test(ctx.column.title));
  return rule ? rule.pool : COMPANIES;
}

/**
 * 时间列：按列标题区分「带时刻」「只到日」「只到月」。
 *
 * 20261030-chenweihua：「时间」列（key = time）是报表的月份轴，
 * 取原型的 2019-01 ~ 2019-12 这 12 个月 —— 原型每张按月统计的报表横轴都是这一组月份。
 * 其余日期列（创建时间 / 回款日期 / 开票日期…）仍是最近的一段时间，
 * 这样「按年 / 按期间」这类筛选在示例数据下也筛得到东西。
 */
function timeValue(ctx: SampleContext): string {
  const { column, date, rowIndex } = ctx;
  if (column.key === 'time') return PROTO_MONTHS[rowIndex % PROTO_MONTHS.length];
  if (/月/.test(column.title)) return formatMonth(date);
  if (/日/.test(column.title)) return formatDay(date);
  if (/日期/.test(column.title)) return formatDay(date);
  return formatDateTime(date);
}

/**
 * 生成一列的值。
 */
function columnValue(ctx: SampleContext): unknown {
  // 每列固定取一次随机数：取数次数与列的定义无关，
  // 这样给某张报表加一列不会把其它列的值全洗掉
  const draw = ctx.next();
  const { column, rowIndex } = ctx;
  if (column.format === 'money') return moneyValue(draw);
  if (column.format === 'percent') return percentValue(draw);
  if (column.format === 'duration') return durationValue(draw);
  if (column.format === 'number') return numberValue(draw);
  if (column.key === 'rank') return rowIndex + 1;
  // 20261030-chenweihua：原型《按产品汇总》的产品编号写的是 CP001 这种编号，不是产品名
  if (column.key === 'productNo') return `CP${String(rowIndex + 1).padStart(3, '0')}`;
  // 20261030-chenweihua：原型《计划回款报表》的回款期次写的是「第1期(共4期)」这种写法
  if (column.key === 'period') return `第${(rowIndex % 4) + 1}期(共4期)`;
  // 20261030-chenweihua：原型《成交订单报表_1》的签单日期写的是「2019年1月01日」
  if (column.key === 'signDate') return `${PROTO_YEAR}年${(rowIndex % 12) + 1}月${(rowIndex % 28) + 1}日`;
  if (/时间|日期/.test(column.title)) return timeValue(ctx);
  if (/率|占比/.test(column.title)) return percentValue(draw);
  if (MONEY_TITLE_PATTERN.test(column.title)) return moneyValue(draw);
  if (NUMBER_TITLE_PATTERN.test(column.title)) return numberValue(draw);
  if (/数量|次数|个数/.test(column.title)) return numberValue(draw);
  if (/金额|总额/.test(column.title)) return moneyValue(draw);
  return pick(textPool(ctx), draw);
}

/** 列求和 */
function sumColumn(rows: CrmSampleRow[], column: CrmReportColumnDef): number {
  const total = rows.reduce((acc, row) => {
    const value = Number(row[column.key]);
    return acc + (Number.isNaN(value) ? 0 : value);
  }, 0);
  return Number(total.toFixed(MONEY_SCALE));
}

/** 列平均 */
function averageColumn(rows: CrmSampleRow[], column: CrmReportColumnDef): number {
  if (!rows.length) return 0;
  return Number((sumColumn(rows, column) / rows.length).toFixed(MONEY_SCALE));
}

/**
 * 是不是数值列（没有 format 标注，但列里的值全是数 —— 例：汇总表的「新增线索」）。
 */
function isNumericColumn(rows: CrmSampleRow[], column: CrmReportColumnDef): boolean {
  if (!rows.length) return false;
  return rows.every(row => {
    const value = row[column.key];
    return typeof value === 'number' && !Number.isNaN(value);
  });
}

/** 按格式聚合一列 */
function aggregateColumn(rows: CrmSampleRow[], column: CrmReportColumnDef): number {
  if (column.format === 'percent') return averageColumn(rows, column);
  if (column.format === 'money' || column.format === 'duration') return sumColumn(rows, column);
  if (column.format === 'number') return sumColumn(rows, column);
  // 没有 format 标注的列：有可能是「新增线索」这种计数列（值是数），也可能是文本列
  return isNumericColumn(rows, column) ? sumColumn(rows, column) : rows.length;
}

/**
 * 计数型分子相对分母的取值区间（百分比）。
 *
 * 20261029-chenweihua：为什么不能简单「分子超了就截断成等于分母」——
 * 那样每一行都是「到达数 = 发送条数」，比原始数据更假。
 * 按固定比例生成才像真实统计：
 * 到达数通常是发送条数的六七成，转化线索数通常只有几个百分点。
 */
const COUNT_FACTOR_RANGE: Record<string, [number, number]> = {
  arriveCount: [60, 98],
  leadCount: [2, 15],
  // 20261030-chenweihua：完成数 ≤ 目标数是硬约束，上限压到 98 ——
  // 原上限 118 会算出 118% 的完成率，与原型「完成率： 100%」的量级也对不上。
  finishCount: [35, 98]
};

/** 默认区间 */
const DEFAULT_FACTOR_RANGE: [number, number] = [50, 95];

/**
 * 是不是计数列（列 key 以 Count 结尾）。
 *
 * 20261029-chenweihua：用来判断「分子能不能超过分母」——
 * 到达数 ≤ 发送条数、完成数 ≤ 目标数，是业务上恒成立的约束。
 */
function isCountKey(key: string): boolean {
  return key.endsWith('Count');
}

/**
 * 把比率列按本行的分子分母重算。
 *
 * 20261029-chenweihua：比率列不能是随机数 ——
 * 「完成率 92%」而同一行的「目标金额 / 成交金额」对不上，一眼就假。
 */
function fillRowRates(def: CrmReportDef, rows: CrmSampleRow[]): void {
  Object.keys(RATE_FORMULAS).forEach(statKey => {
    const formulas = RATE_FORMULAS[statKey];
    const hit = formulas.find(pair => pair.every(key => def.columns.some(column => column.key === key)));
    if (!hit) return;
    const [numeratorKey, denominatorKey] = hit;
    const numeratorColumn = def.columns.find(column => column.key === numeratorKey);
    const denominatorColumn = def.columns.find(column => column.key === denominatorKey);
    if (!numeratorColumn || !denominatorColumn) return;
    // 比率列不一定在表格里（有的报表只把它放在顶部摘要），
    // 所以「钳制分子」与「算比率列」要分开做：前者不依赖比率列是否存在
    const target = def.columns.find(column => column.key === statKey);
    // 分子分母同列时（新增占比）分母取该列合计
    const sharedDenominator = numeratorKey === denominatorKey ? sumColumn(rows, denominatorColumn) : null;
    rows.forEach(row => {
      const denominator = sharedDenominator ?? Number(row[denominatorKey] ?? 0);
      let numerator = Number(row[numeratorKey] ?? 0);
      // 计数型的分子按分母的固定比例重算 —— 到达数不可能大于发送条数，
      // 但直接截断成「等于分母」会让每行都变成 100%，比原始数据更假
      if (sharedDenominator === null && isCountKey(numeratorKey) && isCountKey(denominatorKey)) {
        const range = COUNT_FACTOR_RANGE[numeratorKey] ?? DEFAULT_FACTOR_RANGE;
        const span = range[1] - range[0];
        // 用分子自身的值做扰动，保证同一份数据每次刷新都一样
        const factor = range[0] + (numerator % (span + 1));
        numerator = Math.floor((denominator * factor) / 100);
        row[numeratorKey] = numerator;
      }
      if (!target) return;
      row[statKey] = denominator ? Number(((numerator / denominator) * 100).toFixed(MONEY_SCALE)) : 0;
    });
  });
}

/**
 * 把派生列按本行的分子分母重算。
 *
 * 20261030-chenweihua：「平均单价 / 平均客单价」这类列不能是随机数 ——
 * 单价 × 数量对不上金额，一眼就假，所以由本行的两列算出来。
 */
function fillDerivedRatios(def: CrmReportDef, rows: CrmSampleRow[]): void {
  Object.keys(DERIVED_RATIO_COLUMNS).forEach(columnKey => {
    if (!def.columns.some(column => column.key === columnKey)) return;
    const [numeratorKey, denominatorKey] = DERIVED_RATIO_COLUMNS[columnKey];
    rows.forEach(row => {
      const denominator = Number(row[denominatorKey] ?? 0);
      const numerator = Number(row[numeratorKey] ?? 0);
      row[columnKey] = denominator ? Number((numerator / denominator).toFixed(MONEY_SCALE)) : 0;
    });
  });
}

/**
 * 把环比列按本行与上一行重算。
 *
 * 20261030-chenweihua：环比是「相对上一行」—— 行按月份顺序生成，
 * 上一行就是上个月。第一行没有上一月，取不到环比值，留 null（页面显示「—」）。
 */
function fillGrowthRates(def: CrmReportDef, rows: CrmSampleRow[]): void {
  Object.keys(GROWTH_SOURCE_COLUMNS).forEach(columnKey => {
    if (!def.columns.some(column => column.key === columnKey)) return;
    const sourceKey = GROWTH_SOURCE_COLUMNS[columnKey];
    rows.forEach((row, index) => {
      if (index === 0) {
        row[columnKey] = null;
        return;
      }
      const previous = Number(rows[index - 1][sourceKey] ?? 0);
      const current = Number(row[sourceKey] ?? 0);
      row[columnKey] = previous ? Number((((current - previous) / previous) * 100).toFixed(MONEY_SCALE)) : 0;
    });
  });
}

/**
 * 生成一张报表的示例行。
 *
 * @param def 报表定义
 * @returns 示例行（每行含 id 列）
 */
export function buildSampleRows(def: CrmReportDef): CrmSampleRow[] {
  const namePool = def.columns.some(column => column.key === 'name') ? NAME_POOL_BY_REPORT[def.key] : undefined;
  // 分组 / 维度报表的「名称」是分组键，同一个名称不能出现两次 ⇒ 行数不超过词池长度；
  // 词池本身就是原型的取值集合时，词池多长就出多少行（原型上有的取值一个都不能少）
  const defaultCount = SAMPLE_ROW_COUNT_BY_REPORT[def.key] ?? SAMPLE_ROW_COUNT;
  const rowCount = namePool ? namePool.length : defaultCount;
  const rows: CrmSampleRow[] = [];
  for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
    const row: CrmSampleRow = { id: `${def.key}-${rowIndex + 1}` };
    const random = createRandom(hash(`${def.key}#${rowIndex}`));
    const date = rowDate(random());
    def.columns.forEach(column => {
      row[column.key] = columnValue({ def, column, rowIndex, next: random, date });
    });
    if (namePool) {
      row.name = namePool[rowIndex % namePool.length];
    }
    rows.push(row);
  }
  fillRowRates(def, rows);
  fillDerivedRatios(def, rows);
  fillGrowthRates(def, rows);
  return rows;
}

/* -------------------------------------------------------------------------- */
/* 摘要生成                                                                   */
/* -------------------------------------------------------------------------- */

/** 找与摘要项对应的列：先按 key，再按标题 */
function findColumn(def: CrmReportDef, stat: CrmReportStatDef): CrmReportColumnDef | undefined {
  const byKey = def.columns.find(column => column.key === stat.key);
  if (byKey) return byKey;
  return def.columns.find(column => column.title === stat.label);
}

/** 比率类摘要：按公式算出 */
function rateValue(stat: CrmReportStatDef, rows: CrmSampleRow[], def: CrmReportDef): number | null {
  const formulas = RATE_FORMULAS[stat.key];
  if (!formulas) return null;
  const hit = formulas.find(pair => pair.every(key => def.columns.some(column => column.key === key)));
  if (!hit) return null;
  const [numeratorKey, denominatorKey] = hit;
  const numeratorColumn = def.columns.find(column => column.key === numeratorKey);
  const denominatorColumn = def.columns.find(column => column.key === denominatorKey);
  if (!numeratorColumn || !denominatorColumn) return null;
  const numerator = sumColumn(rows, numeratorColumn);
  const denominator = numeratorKey === denominatorKey ? numerator : sumColumn(rows, denominatorColumn);
  if (!denominator) return 0;
  return Number(((numerator / denominator) * 100).toFixed(MONEY_SCALE));
}

/** 摘要项取值 */
function summaryValue(stat: CrmReportStatDef, rows: CrmSampleRow[], def: CrmReportDef): number {
  const rate = rateValue(stat, rows, def);
  if (rate !== null) return rate;
  const column = findColumn(def, stat);
  if (column) return aggregateColumn(rows, column);
  if (/率|占比/.test(stat.label)) return percentValue(hash(stat.key));
  if (/金额|总额/.test(stat.label)) {
    const moneyColumn = def.columns.find(item => item.format === 'money');
    // 这一张报表里没有金额列 ⇒ 给一个稳定的示例金额，而不是 0
    // 0 会被当成「统计出来是 0」，看不出是示例数据
    return moneyColumn ? sumColumn(rows, moneyColumn) : moneyValue(hash(stat.key));
  }
  if (/数量|次数|个数|记录|订单|单/.test(stat.label)) {
    const countColumn = def.columns.find(item => item.format === 'number');
    return countColumn ? sumColumn(rows, countColumn) : rows.length;
  }
  return rows.length;
}

/**
 * 生成一张报表的摘要（顶部统计条 / 汇总条）。
 *
 * @param def 报表定义
 * @param rows 示例行（摘要由行聚合而来，保证与表格口径一致）
 * @returns 摘要项
 */
export function buildSampleSummary(def: CrmReportDef, rows: CrmSampleRow[]): CrmReportSummaryItem[] {
  return def.stats.map(stat => ({
    label: stat.label,
    value: summaryValue(stat, rows, def)
  }));
}
