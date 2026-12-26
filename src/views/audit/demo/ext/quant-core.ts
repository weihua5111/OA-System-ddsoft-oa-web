/**
 * 20261225-chenweihua：W29 量化风险核心演示内存库（reactive）。
 * 覆盖：风险偏好声明、风险偏好限额、风险传导链、情景与压力测试、蒙特卡洛模拟预设。
 * 演示态新增 / 处置 / 额度调整 / 节点参数编辑 / 新增情景 / 模拟运行均实时改写本内存库，resetQuantCoreDemo() 复位。
 * 口径对齐后端量化服务：限额使用率 = 已用 / 限额 × 100；传导影响沿链路按弹性与权重逐级衰减；
 * 蒙特卡洛结果必须披露迭代次数、置信水平与分位数口径。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';

// ---------------- 类型定义 ----------------

export type PrefStatus = 'APPROVED' | 'REVIEWING' | 'DRAFT';

export interface PrefStatement {
  id: string;
  code: string;
  version: string;
  title: string;
  statement: string;
  scope: string;
  approver: string;
  status: PrefStatus;
  approvedAt: string | null;
  updatedAt: string;
  note: string;
}

export type LimitStatus = 'NORMAL' | 'WATCH' | 'BREACH' | 'HANDLED';

export interface RiskLimit {
  id: string;
  code: string;
  category: string;
  indicator: string;
  limitValue: number;
  unit: string;
  usedValue: number;
  owner: string;
  org: string;
  status: LimitStatus;
  disposition: string;
  updatedAt: string;
}

export interface ChainNode {
  id: string;
  name: string;
  weight: number;
  elasticity: number;
  currentValue: number;
  level: number;
}

export interface ChainEdge {
  from: string;
  to: string;
  weight: number;
}

export interface ConductionChain {
  id: string;
  code: string;
  name: string;
  source: string;
  target: string;
  description: string;
  nodes: ChainNode[];
  edges: ChainEdge[];
  updatedAt: string;
}

export type ScenarioType = 'BASE' | 'ADVERSE' | 'EXTREME';

export interface ShockFactor {
  id: string;
  name: string;
  shockPct: number;
  impactIndicator: string;
  baselineValue: number;
  description: string;
}

export interface RiskScenario {
  id: string;
  code: string;
  name: string;
  type: ScenarioType;
  probability: number;
  description: string;
  owner: string;
  factors: ShockFactor[];
  updatedAt: string;
}

export type DistType = 'NORMAL' | 'TRIANG' | 'UNIFORM';

export interface SimPreset {
  id: string;
  name: string;
  distribution: DistType;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  iterations: number;
  confidence: number;
  description: string;
}

export interface SimInput {
  distribution: DistType;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  iterations: number;
  confidence: number;
  corrLabels: string[];
  corrMatrix: number[][];
}

export interface SimResult {
  mean: number;
  p5: number;
  p50: number;
  p95: number;
  varValue: number;
  cvarValue: number;
  iterations: number;
  confidence: number;
  elapsedMs: number;
  histogram: Array<{ bucket: string; count: number }>;
}

export interface ConductionResultRow {
  nodeId: string;
  name: string;
  impactPct: number;
  currentValue: number;
  predictedValue: number;
  p50: number;
  p90: number;
}

export interface ScenarioResultRow {
  factorId: string;
  factorName: string;
  indicator: string;
  shockPct: number;
  baselineValue: number;
  stressedValue: number;
  p50: number;
  p90: number;
}

// ---------------- 种子数据 ----------------

const prefSeed: PrefStatement[] = [
  {
    id: 'QNT-PREF-001',
    code: 'QNT-PREF-001',
    version: 'V2026.1',
    title: '集团整体风险偏好声明',
    statement:
      '集团在守住不发生重大流动性风险与重大信用风险底线的前提下，可承担适度市场风险以支持主业发展；年度可承受最大利润波动不超过上年经审计净利润的 15%。',
    scope: '集团整体',
    approver: '董事长 陈国栋',
    status: 'APPROVED',
    approvedAt: '2026-01-12 10:30',
    updatedAt: '2026-01-12 10:30',
    note: '经董事会风险管理委员会审议通过，年度风险偏好与限额按本声明分解下达。'
  },
  {
    id: 'QNT-PREF-002',
    code: 'QNT-PREF-002',
    version: 'V2026.1',
    title: '市场风险偏好声明',
    statement:
      '市场风险敞口以套期保值为主要管理手段，单边投机性持仓名义本金不得超过净资产的 8%；单一大宗商品敞口损失不超过年度风险预算的 20%。',
    scope: '市场风险',
    approver: '财务总监 林慧',
    status: 'APPROVED',
    approvedAt: '2026-01-12 10:35',
    updatedAt: '2026-01-12 10:35',
    note: '适用于大宗商品、汇率、利率等市场敞口的限额设定。'
  },
  {
    id: 'QNT-PREF-003',
    code: 'QNT-PREF-003',
    version: 'V2026.1',
    title: '信用风险偏好声明',
    statement:
      '交易对手授信以资信评级与抵质押覆盖为基础，单一客户授信余额不超过净资产的 5%；逾期 90 天以上应收款占比不得超过 3%。',
    scope: '信用风险',
    approver: '首席风控官 赵立群',
    status: 'APPROVED',
    approvedAt: '2026-01-12 10:40',
    updatedAt: '2026-01-12 10:40',
    note: '适用于应收款项、预付账款、对外担保与授信业务。'
  },
  {
    id: 'QNT-PREF-004',
    code: 'QNT-PREF-004',
    version: 'V2026.1',
    title: '流动性风险偏好声明',
    statement:
      '短期可变现资产须覆盖未来 90 天刚性支付的 1.2 倍；流动比率不低于 1.1，速动比率不低于 0.8；不得依赖短期债务支撑长期资本开支。',
    scope: '流动性风险',
    approver: '财务总监 林慧',
    status: 'APPROVED',
    approvedAt: '2026-01-12 10:45',
    updatedAt: '2026-01-12 10:45',
    note: '适用于资金计划、债务结构与融资安排。'
  },
  {
    id: 'QNT-PREF-005',
    code: 'QNT-PREF-005',
    version: 'V2025.2',
    title: '操作风险偏好声明',
    statement:
      '年度操作风险损失金额不超过营业收入的 0.5%；重大流程缺陷、权限越界与舞弊事件须在 5 个工作日内上报风险管理委员会。',
    scope: '操作风险',
    approver: '审计总监 周文斌',
    status: 'APPROVED',
    approvedAt: '2025-11-20 14:10',
    updatedAt: '2025-11-20 14:10',
    note: '与内控缺陷台账、SoD 冲突清单联动监测。'
  },
  {
    id: 'QNT-PREF-006',
    code: 'QNT-PREF-006',
    version: 'V2026.2',
    title: '利率风险偏好声明（修订稿）',
    statement:
      '浮动利率负债占比控制在有息负债的 40% 以内；利率上行 100BP 情景下，年度利息支出增加额不得超过净利润的 8%。',
    scope: '利率风险',
    approver: '财务总监 林慧',
    status: 'REVIEWING',
    approvedAt: null,
    updatedAt: '2026-12-18 09:20',
    note: '修订稿待风险管理委员会复核，暂按 V2026.1 口径执行。'
  },
  {
    id: 'QNT-PREF-007',
    code: 'QNT-PREF-007',
    version: 'V2026.2',
    title: '汇率风险偏好声明（草稿）',
    statement:
      '外币净敞口原则上通过远期结售汇与自然对冲覆盖 70% 以上；未对冲净敞口按币种分层设置限额，极端汇率波动情景下汇兑损失不超过净利润的 5%。',
    scope: '汇率风险',
    approver: '财务总监 林慧',
    status: 'DRAFT',
    approvedAt: null,
    updatedAt: '2026-12-20 16:05',
    note: '草稿，待结合出口订单结构补充情景测算后提交评审。'
  },
  {
    id: 'QNT-PREF-008',
    code: 'QNT-PREF-008',
    version: 'V2025.2',
    title: '战略与合规风险偏好声明',
    statement:
      '重大投资与并购须通过战略一致性、合规合规性与财务承受能力三重评估；不得进入与主业协同度低、监管政策不确定的高风险行业。',
    scope: '战略与合规风险',
    approver: '董事长 陈国栋',
    status: 'APPROVED',
    approvedAt: '2025-11-20 14:25',
    updatedAt: '2025-11-20 14:25',
    note: '与战略目标—预算—投资贯通校验联动。'
  }
];

const limitSeed: RiskLimit[] = [
  {
    id: 'QNT-LIM-001',
    code: 'QNT-LIM-001',
    category: '利率风险',
    indicator: '浮动利率有息负债占比',
    limitValue: 40,
    unit: '%',
    usedValue: 36.4,
    owner: '资金部 吴凯',
    org: '集团财务部',
    status: 'NORMAL',
    disposition: '',
    updatedAt: '2026-12-24 09:10'
  },
  {
    id: 'QNT-LIM-002',
    code: 'QNT-LIM-002',
    category: '利率风险',
    indicator: '利率上行 100BP 利息支出增量',
    limitValue: 8,
    unit: '%',
    usedValue: 7.6,
    owner: '资金部 吴凯',
    org: '集团财务部',
    status: 'WATCH',
    disposition: '',
    updatedAt: '2026-12-24 09:12'
  },
  {
    id: 'QNT-LIM-003',
    code: 'QNT-LIM-003',
    category: '汇率风险',
    indicator: '未对冲外币净敞口（折人民币）',
    limitValue: 12000,
    unit: '万元',
    usedValue: 11200,
    owner: '资金部 郑楠',
    org: '集团财务部',
    status: 'WATCH',
    disposition: '',
    updatedAt: '2026-12-24 09:15'
  },
  {
    id: 'QNT-LIM-004',
    code: 'QNT-LIM-004',
    category: '市场风险',
    indicator: '大宗商品单边持仓名义本金占净资产比',
    limitValue: 8,
    unit: '%',
    usedValue: 6.9,
    owner: '采购中心 许强',
    org: '采购与供应链',
    status: 'NORMAL',
    disposition: '',
    updatedAt: '2026-12-23 17:40'
  },
  {
    id: 'QNT-LIM-005',
    code: 'QNT-LIM-005',
    category: '市场风险',
    indicator: '单一大宗商品敞口损失占年度风险预算',
    limitValue: 20,
    unit: '%',
    usedValue: 12.3,
    owner: '采购中心 许强',
    org: '采购与供应链',
    status: 'NORMAL',
    disposition: '',
    updatedAt: '2026-12-23 17:42'
  },
  {
    id: 'QNT-LIM-006',
    code: 'QNT-LIM-006',
    category: '信用风险',
    indicator: '单一客户授信余额占净资产比',
    limitValue: 5,
    unit: '%',
    usedValue: 4.8,
    owner: '风控部 孙倩',
    org: '风险管理部',
    status: 'WATCH',
    disposition: '',
    updatedAt: '2026-12-24 10:05'
  },
  {
    id: 'QNT-LIM-007',
    code: 'QNT-LIM-007',
    category: '信用风险',
    indicator: '逾期 90 天以上应收款占比',
    limitValue: 3,
    unit: '%',
    usedValue: 3.42,
    owner: '风控部 孙倩',
    org: '风险管理部',
    status: 'BREACH',
    disposition: '',
    updatedAt: '2026-12-24 10:08'
  },
  {
    id: 'QNT-LIM-008',
    code: 'QNT-LIM-008',
    category: '流动性风险',
    indicator: '90 天刚性支付覆盖倍数',
    limitValue: 1.2,
    unit: '倍',
    usedValue: 1.14,
    owner: '资金部 吴凯',
    org: '集团财务部',
    status: 'WATCH',
    disposition: '',
    updatedAt: '2026-12-24 10:12'
  },
  {
    id: 'QNT-LIM-009',
    code: 'QNT-LIM-009',
    category: '流动性风险',
    indicator: '短期债务占有息负债比',
    limitValue: 35,
    unit: '%',
    usedValue: 38.6,
    owner: '资金部 郑楠',
    org: '集团财务部',
    status: 'BREACH',
    disposition: '',
    updatedAt: '2026-12-24 10:15'
  },
  {
    id: 'QNT-LIM-010',
    code: 'QNT-LIM-010',
    category: '操作风险',
    indicator: '年度操作风险损失占营业收入比',
    limitValue: 0.5,
    unit: '%',
    usedValue: 0.31,
    owner: '审计部 何静',
    org: '内部审计部',
    status: 'NORMAL',
    disposition: '',
    updatedAt: '2026-12-22 15:30'
  }
];

const chainSeed: ConductionChain[] = [
  {
    id: 'QNT-CHN-001',
    code: 'QNT-CHN-001',
    name: '利率上行 → 融资成本 → 利润 → EVA',
    source: '市场利率上行',
    target: '经济增加值（EVA）',
    description: '利率上行首先推高浮动利率负债的融资成本，压缩利润空间，最终传导至经济增加值。',
    nodes: [
      { id: 'N1', name: '市场利率', weight: 1, elasticity: 1.0, currentValue: 3.45, level: 1 },
      { id: 'N2', name: '融资成本', weight: 0.82, elasticity: 0.78, currentValue: 4.12, level: 2 },
      { id: 'N3', name: '净利润', weight: 0.66, elasticity: 0.64, currentValue: 8.6, level: 3 },
      { id: 'N4', name: 'EVA', weight: 0.54, elasticity: 0.58, currentValue: 5.2, level: 4 }
    ],
    edges: [
      { from: 'N1', to: 'N2', weight: 0.82 },
      { from: 'N2', to: 'N3', weight: 0.66 },
      { from: 'N3', to: 'N4', weight: 0.54 }
    ],
    updatedAt: '2026-12-23 11:20'
  },
  {
    id: 'QNT-CHN-002',
    code: 'QNT-CHN-002',
    name: '汇率波动 → 出口收入 → 毛利 → 现金流',
    source: '人民币汇率升值',
    target: '经营现金流',
    description: '本币升值压低出口报价折算收入，毛利收窄并影响回款节奏，最终传导至经营现金流。',
    nodes: [
      { id: 'N1', name: '汇率指数', weight: 1, elasticity: 1.0, currentValue: 102.6, level: 1 },
      { id: 'N2', name: '出口收入', weight: 0.78, elasticity: 0.72, currentValue: 12.4, level: 2 },
      { id: 'N3', name: '毛利率', weight: 0.62, elasticity: 0.55, currentValue: 18.7, level: 3 },
      { id: 'N4', name: '经营现金流', weight: 0.58, elasticity: 0.5, currentValue: 6.9, level: 4 }
    ],
    edges: [
      { from: 'N1', to: 'N2', weight: 0.78 },
      { from: 'N2', to: 'N3', weight: 0.62 },
      { from: 'N3', to: 'N4', weight: 0.58 }
    ],
    updatedAt: '2026-12-23 11:25'
  },
  {
    id: 'QNT-CHN-003',
    code: 'QNT-CHN-003',
    name: '大宗商品价格 → 采购成本 → 毛利率 → 净利',
    source: '原材料价格上涨',
    target: '净利润',
    description: '上游原材料涨价推高采购成本，压缩产品毛利率，最终传导至净利润水平。',
    nodes: [
      { id: 'N1', name: '原材料价格指数', weight: 1, elasticity: 1.0, currentValue: 118.3, level: 1 },
      { id: 'N2', name: '采购成本', weight: 0.85, elasticity: 0.8, currentValue: 31.5, level: 2 },
      { id: 'N3', name: '毛利率', weight: 0.6, elasticity: 0.57, currentValue: 17.9, level: 3 },
      { id: 'N4', name: '净利润', weight: 0.52, elasticity: 0.5, currentValue: 7.8, level: 4 }
    ],
    edges: [
      { from: 'N1', to: 'N2', weight: 0.85 },
      { from: 'N2', to: 'N3', weight: 0.6 },
      { from: 'N3', to: 'N4', weight: 0.52 }
    ],
    updatedAt: '2026-12-23 11:30'
  },
  {
    id: 'QNT-CHN-004',
    code: 'QNT-CHN-004',
    name: '信用收缩 → 融资可得性 → 资本开支 → 投资回报',
    source: '外部信用环境收缩',
    target: '项目投资回报',
    description: '信用收缩降低融资可得性，约束资本开支节奏，在建与拟建项目投资回报随进度变化。',
    nodes: [
      { id: 'N1', name: '信用利差', weight: 1, elasticity: 1.0, currentValue: 2.1, level: 1 },
      { id: 'N2', name: '融资可得性', weight: 0.75, elasticity: 0.68, currentValue: 0.82, level: 2 },
      { id: 'N3', name: '资本开支', weight: 0.6, elasticity: 0.55, currentValue: 9.4, level: 3 },
      { id: 'N4', name: '投资回报率', weight: 0.5, elasticity: 0.48, currentValue: 11.6, level: 4 }
    ],
    edges: [
      { from: 'N1', to: 'N2', weight: 0.75 },
      { from: 'N2', to: 'N3', weight: 0.6 },
      { from: 'N3', to: 'N4', weight: 0.5 }
    ],
    updatedAt: '2026-12-23 11:35'
  },
  {
    id: 'QNT-CHN-005',
    code: 'QNT-CHN-005',
    name: '应收违约 → 坏账损失 → 利润 → 权益质量',
    source: '客户违约率上升',
    target: '所有者权益质量',
    description: '客户违约推高逾期应收与坏账损失，侵蚀当期利润并影响权益质量指标。',
    nodes: [
      { id: 'N1', name: '违约客户数', weight: 1, elasticity: 1.0, currentValue: 12, level: 1 },
      { id: 'N2', name: '逾期应收', weight: 0.8, elasticity: 0.74, currentValue: 4.6, level: 2 },
      { id: 'N3', name: '坏账损失', weight: 0.62, elasticity: 0.58, currentValue: 0.86, level: 3 },
      { id: 'N4', name: '净利润', weight: 0.5, elasticity: 0.46, currentValue: 7.9, level: 4 }
    ],
    edges: [
      { from: 'N1', to: 'N2', weight: 0.8 },
      { from: 'N2', to: 'N3', weight: 0.62 },
      { from: 'N3', to: 'N4', weight: 0.5 }
    ],
    updatedAt: '2026-12-23 11:40'
  },
  {
    id: 'QNT-CHN-006',
    code: 'QNT-CHN-006',
    name: '需求下滑 → 存货积压 → 跌价准备 → 净资产',
    source: '终端需求走弱',
    target: '净资产收益率',
    description: '需求下滑导致存货积压，跌价准备增加，最终传导至净资产回报水平。',
    nodes: [
      { id: 'N1', name: '订单量', weight: 1, elasticity: 1.0, currentValue: 96.5, level: 1 },
      { id: 'N2', name: '存货余额', weight: 0.76, elasticity: 0.7, currentValue: 13.8, level: 2 },
      { id: 'N3', name: '跌价准备', weight: 0.58, elasticity: 0.52, currentValue: 1.2, level: 3 },
      { id: 'N4', name: '净资产收益率', weight: 0.48, elasticity: 0.44, currentValue: 9.8, level: 4 }
    ],
    edges: [
      { from: 'N1', to: 'N2', weight: 0.76 },
      { from: 'N2', to: 'N3', weight: 0.58 },
      { from: 'N3', to: 'N4', weight: 0.48 }
    ],
    updatedAt: '2026-12-23 11:45'
  },
  {
    id: 'QNT-CHN-007',
    code: 'QNT-CHN-007',
    name: '合规处罚 → 罚款支出 → 利润 → 声誉评级',
    source: '监管检查处罚',
    target: '外部声誉评级',
    description: '合规处罚形成罚款支出，直接冲减利润，并影响外部信用与声誉评级。',
    nodes: [
      { id: 'N1', name: '违规事项', weight: 1, elasticity: 1.0, currentValue: 3, level: 1 },
      { id: 'N2', name: '罚款支出', weight: 0.78, elasticity: 0.72, currentValue: 0.32, level: 2 },
      { id: 'N3', name: '营业外支出', weight: 0.6, elasticity: 0.55, currentValue: 0.51, level: 3 },
      { id: 'N4', name: '声誉评级', weight: 0.46, elasticity: 0.4, currentValue: 4.2, level: 4 }
    ],
    edges: [
      { from: 'N1', to: 'N2', weight: 0.78 },
      { from: 'N2', to: 'N3', weight: 0.6 },
      { from: 'N3', to: 'N4', weight: 0.46 }
    ],
    updatedAt: '2026-12-23 11:50'
  },
  {
    id: 'QNT-CHN-008',
    code: 'QNT-CHN-008',
    name: '技术迭代 → 产品竞争力 → 市场份额 → 毛利',
    source: '行业技术快速迭代',
    target: '产品毛利率',
    description: '技术迭代落后削弱产品竞争力，市场份额下滑并带动毛利空间收窄。',
    nodes: [
      { id: 'N1', name: '研发投入', weight: 1, elasticity: 1.0, currentValue: 4.7, level: 1 },
      { id: 'N2', name: '产品竞争力', weight: 0.74, elasticity: 0.68, currentValue: 7.3, level: 2 },
      { id: 'N3', name: '市场份额', weight: 0.58, elasticity: 0.52, currentValue: 11.2, level: 3 },
      { id: 'N4', name: '毛利率', weight: 0.46, elasticity: 0.42, currentValue: 17.5, level: 4 }
    ],
    edges: [
      { from: 'N1', to: 'N2', weight: 0.74 },
      { from: 'N2', to: 'N3', weight: 0.58 },
      { from: 'N3', to: 'N4', weight: 0.46 }
    ],
    updatedAt: '2026-12-23 11:55'
  }
];

const scenarioSeed: RiskScenario[] = [
  {
    id: 'QNT-SCN-001',
    code: 'QNT-SCN-001',
    name: '基准情景',
    type: 'BASE',
    probability: 55,
    description: '宏观经济与行业需求延续当前趋势，利率、汇率与原材料价格在年内区间内波动。',
    owner: '风控部 孙倩',
    factors: [
      {
        id: 'F1',
        name: 'LPR 小幅下行',
        shockPct: -0.25,
        impactIndicator: '利息支出',
        baselineValue: 4.12,
        description: '基准利率下行 25BP'
      },
      {
        id: 'F2',
        name: '汇率区间波动',
        shockPct: 1.2,
        impactIndicator: '出口收入',
        baselineValue: 12.4,
        description: '本币波动 ±1.2%'
      },
      {
        id: 'F3',
        name: '原材料价格平稳',
        shockPct: 1.5,
        impactIndicator: '采购成本',
        baselineValue: 31.5,
        description: '原材料价格温和上行'
      }
    ],
    updatedAt: '2026-12-20 10:00'
  },
  {
    id: 'QNT-SCN-002',
    code: 'QNT-SCN-002',
    name: '温和不利情景',
    type: 'ADVERSE',
    probability: 25,
    description: '需求走弱叠加成本上行，毛利率承压，回款周期拉长，流动性覆盖倍数下降。',
    owner: '风控部 孙倩',
    factors: [
      {
        id: 'F1',
        name: '销售回款放缓',
        shockPct: -6.8,
        impactIndicator: '经营现金流',
        baselineValue: 6.9,
        description: '应收周转天数增加 18 天'
      },
      {
        id: 'F2',
        name: '原材料价格上涨',
        shockPct: 8.4,
        impactIndicator: '采购成本',
        baselineValue: 31.5,
        description: '主要原材料环比上涨'
      },
      {
        id: 'F3',
        name: '融资利率上行',
        shockPct: 12.0,
        impactIndicator: '利息支出',
        baselineValue: 4.12,
        description: '融资成本抬升'
      }
    ],
    updatedAt: '2026-12-20 10:10'
  },
  {
    id: 'QNT-SCN-003',
    code: 'QNT-SCN-003',
    name: '衰退不利情景',
    type: 'ADVERSE',
    probability: 12,
    description: '下游需求明显收缩，存货跌价与应收减值增加，利润与现金流同步走弱。',
    owner: '财务部 林慧',
    factors: [
      {
        id: 'F1',
        name: '营业收入下滑',
        shockPct: -11.5,
        impactIndicator: '净利润',
        baselineValue: 8.6,
        description: '订单与单价双双下行'
      },
      {
        id: 'F2',
        name: '存货跌价',
        shockPct: 5.6,
        impactIndicator: '存货跌价准备',
        baselineValue: 1.2,
        description: '滞销库存减值增加'
      },
      {
        id: 'F3',
        name: '坏账增加',
        shockPct: 9.2,
        impactIndicator: '坏账准备',
        baselineValue: 0.86,
        description: '客户违约率上升'
      }
    ],
    updatedAt: '2026-12-20 10:20'
  },
  {
    id: 'QNT-SCN-004',
    code: 'QNT-SCN-004',
    name: '极端滞胀情景',
    type: 'EXTREME',
    probability: 4,
    description: '成本大幅上行而需求疲软，利润空间被双向挤压，属董事会风险偏好下的压力测试边界情景。',
    owner: '首席风控官 赵立群',
    factors: [
      {
        id: 'F1',
        name: '原材料价格暴涨',
        shockPct: 22.0,
        impactIndicator: '采购成本',
        baselineValue: 31.5,
        description: '关键原材料供应紧张'
      },
      {
        id: 'F2',
        name: '销售价格下行',
        shockPct: -9.6,
        impactIndicator: '毛利率',
        baselineValue: 17.9,
        description: '去库存压制售价'
      },
      {
        id: 'F3',
        name: '融资成本跳升',
        shockPct: 24.0,
        impactIndicator: '利息支出',
        baselineValue: 4.12,
        description: '信用利差显著走阔'
      }
    ],
    updatedAt: '2026-12-20 10:30'
  },
  {
    id: 'QNT-SCN-005',
    code: 'QNT-SCN-005',
    name: '利率冲击情景',
    type: 'EXTREME',
    probability: 2,
    description: '基准利率上行 100BP，浮动利率负债利息支出增加，校验利率风险限额承受能力。',
    owner: '资金部 吴凯',
    factors: [
      {
        id: 'F1',
        name: '基准利率上行 100BP',
        shockPct: 14.8,
        impactIndicator: '利息支出',
        baselineValue: 4.12,
        description: '浮动利率负债重定价'
      },
      {
        id: 'F2',
        name: '债务展期成本上升',
        shockPct: 11.3,
        impactIndicator: '融资成本',
        baselineValue: 4.12,
        description: '到期债务接续利率抬升'
      }
    ],
    updatedAt: '2026-12-20 10:40'
  },
  {
    id: 'QNT-SCN-006',
    code: 'QNT-SCN-006',
    name: '汇率冲击情景',
    type: 'ADVERSE',
    probability: 1,
    description: '本币快速升值 8%，未对冲出口订单汇兑损失扩大，校验汇率敞口限额。',
    owner: '资金部 郑楠',
    factors: [
      {
        id: 'F1',
        name: '本币升值 8%',
        shockPct: -8.0,
        impactIndicator: '出口收入',
        baselineValue: 12.4,
        description: '外币收入折算缩水'
      },
      {
        id: 'F2',
        name: '汇兑损失增加',
        shockPct: 6.4,
        impactIndicator: '财务费用',
        baselineValue: 0.58,
        description: '未对冲敞口结汇损失'
      }
    ],
    updatedAt: '2026-12-20 10:50'
  },
  {
    id: 'QNT-SCN-007',
    code: 'QNT-SCN-007',
    name: '信用紧缩情景',
    type: 'ADVERSE',
    probability: 1,
    description: '外部授信收紧，短期融资接续困难，资本开支被迫延后，投资进度后移。',
    owner: '财务部 林慧',
    factors: [
      {
        id: 'F1',
        name: '授信额度收缩',
        shockPct: -10.0,
        impactIndicator: '可用授信',
        baselineValue: 15.6,
        description: '银行压缩授信总额'
      },
      {
        id: 'F2',
        name: '资本开支延后',
        shockPct: -12.4,
        impactIndicator: '在建工程',
        baselineValue: 9.4,
        description: '项目节奏后移'
      }
    ],
    updatedAt: '2026-12-20 11:00'
  },
  {
    id: 'QNT-SCN-008',
    code: 'QNT-SCN-008',
    name: '流动性紧张情景',
    type: 'EXTREME',
    probability: 1,
    description: '回款延迟叠加短期债务集中到期，现金储备逼近覆盖下限，校验流动性安全垫。',
    owner: '资金部 吴凯',
    factors: [
      {
        id: 'F1',
        name: '回款延迟',
        shockPct: -14.0,
        impactIndicator: '经营现金流',
        baselineValue: 6.9,
        description: '回款周期大幅拉长'
      },
      {
        id: 'F2',
        name: '短期债务集中到期',
        shockPct: 18.0,
        impactIndicator: '短期偿债压力',
        baselineValue: 8.2,
        description: '90 天内到期债务增加'
      }
    ],
    updatedAt: '2026-12-20 11:10'
  }
];

const presetSeed: SimPreset[] = [
  {
    id: 'QNT-SIM-001',
    name: '净利润波动（正态）',
    distribution: 'NORMAL',
    mean: 8.6,
    stdDev: 1.9,
    min: 3.2,
    max: 14.0,
    iterations: 1000,
    confidence: 95,
    description: '以近三年季度净利润为基准，按正态分布模拟年度净利润波动区间。'
  },
  {
    id: 'QNT-SIM-002',
    name: '经营现金流（三角分布）',
    distribution: 'TRIANG',
    mean: 6.9,
    stdDev: 1.4,
    min: 2.4,
    max: 11.5,
    iterations: 800,
    confidence: 90,
    description: '悲观—最可能—乐观三点估计，三角分布刻画经营现金流取值。'
  },
  {
    id: 'QNT-SIM-003',
    name: '回款周期（均匀分布）',
    distribution: 'UNIFORM',
    mean: 46,
    stdDev: 9,
    min: 28,
    max: 64,
    iterations: 1000,
    confidence: 95,
    description: '应收周转天数在区间内均匀取值，模拟回款节奏分布。'
  },
  {
    id: 'QNT-SIM-004',
    name: '毛利率波动（正态）',
    distribution: 'NORMAL',
    mean: 17.9,
    stdDev: 2.2,
    min: 10.5,
    max: 25.0,
    iterations: 1000,
    confidence: 99,
    description: '毛利率围绕基准值正态波动，输出 99% 置信区间与尾部损失。'
  },
  {
    id: 'QNT-SIM-005',
    name: '采购成本（三角分布）',
    distribution: 'TRIANG',
    mean: 31.5,
    stdDev: 3.6,
    min: 24.0,
    max: 40.0,
    iterations: 600,
    confidence: 90,
    description: '原材料价格三点估计，三角分布模拟采购成本区间。'
  },
  {
    id: 'QNT-SIM-006',
    name: '汇兑损益（均匀分布）',
    distribution: 'UNIFORM',
    mean: 0.58,
    stdDev: 0.32,
    min: -0.4,
    max: 1.6,
    iterations: 1000,
    confidence: 95,
    description: '汇兑损益在正负区间内均匀取值，评估尾部汇兑损失。'
  },
  {
    id: 'QNT-SIM-007',
    name: '利息支出（正态）',
    distribution: 'NORMAL',
    mean: 4.12,
    stdDev: 0.68,
    min: 2.6,
    max: 6.2,
    iterations: 800,
    confidence: 90,
    description: '利息支出围绕基准值正态波动，评估利率上行情景下的财务费用区间。'
  },
  {
    id: 'QNT-SIM-008',
    name: '资本开支（三角分布）',
    distribution: 'TRIANG',
    mean: 9.4,
    stdDev: 1.8,
    min: 6.0,
    max: 13.5,
    iterations: 1000,
    confidence: 95,
    description: '资本开支按悲观—最可能—乐观三点估计，三角分布模拟投资强度区间。'
  }
];

// ---------------- 内存状态 ----------------

export const quantCoreState = reactive({
  preferences: [] as PrefStatement[],
  limits: [] as RiskLimit[],
  chains: [] as ConductionChain[],
  scenarios: [] as RiskScenario[],
  presets: [] as SimPreset[]
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm');
}

export function resetQuantCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  quantCoreState.preferences = clone(prefSeed);
  quantCoreState.limits = clone(limitSeed);
  quantCoreState.chains = clone(chainSeed);
  quantCoreState.scenarios = clone(scenarioSeed);
  quantCoreState.presets = clone(presetSeed);
}

resetQuantCoreDemo();

// ---------------- 工具 ----------------

function usageRate(limit: RiskLimit): number {
  if (limit.limitValue <= 0) return 0;
  return (limit.usedValue / limit.limitValue) * 100;
}

function recomputeStatus(limit: RiskLimit): void {
  if (limit.status === 'HANDLED') return;
  const rate = usageRate(limit);
  if (rate >= 100) limit.status = 'BREACH';
  else if (rate >= 80) limit.status = 'WATCH';
  else limit.status = 'NORMAL';
}

function findLimit(id: string): RiskLimit {
  const l = quantCoreState.limits.find(x => x.id === id);
  if (!l) throw new Error('AUD-QNT-404 限额记录不存在');
  return l;
}

// ---------------- 偏好声明 ----------------

export function preferenceList(): PrefStatement[] {
  return [...quantCoreState.preferences].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function preferenceGet(id: string): PrefStatement {
  const p = quantCoreState.preferences.find(x => x.id === id);
  if (!p) throw new Error('AUD-QNT-404 偏好声明不存在');
  return p;
}

// ---------------- 限额 ----------------

export interface LimitQuery {
  keyword?: string;
  category?: string;
  status?: string;
}

export function limitList(query?: LimitQuery): RiskLimit[] {
  const text = (query?.keyword || '').trim().toLowerCase();
  return quantCoreState.limits
    .filter(l => {
      if (query?.category && l.category !== query.category) return false;
      if (query?.status && l.status !== query.status) return false;
      if (text && !`${l.indicator}${l.code}${l.owner}${l.org}`.toLowerCase().includes(text)) return false;
      return true;
    })
    .sort((a, b) => usageRate(b) - usageRate(a));
}

export function limitUsage(l: RiskLimit): number {
  return usageRate(l);
}

export function limitDisposition(id: string, measure: string): void {
  const m = (measure || '').trim();
  if (!m) throw new Error('AUD-QNT-400 处置措施不能为空');
  const l = findLimit(id);
  l.disposition = m;
  l.status = 'HANDLED';
  l.updatedAt = now();
}

export function limitAdjust(id: string, newLimit: number): void {
  const v = Number(newLimit);
  if (!Number.isFinite(v) || v <= 0) throw new Error('AUD-QNT-400 限额值必须大于 0');
  const l = findLimit(id);
  l.limitValue = v;
  l.updatedAt = now();
  recomputeStatus(l);
}

// ---------------- 传导链 ----------------

export function chainList(): ConductionChain[] {
  return [...quantCoreState.chains];
}

export function chainGet(id: string): ConductionChain {
  const c = quantCoreState.chains.find(x => x.id === id);
  if (!c) throw new Error('AUD-QNT-404 传导链不存在');
  return c;
}

export function chainUpdateNode(
  chainId: string,
  nodeId: string,
  patch: { weight: number; elasticity: number; currentValue: number }
): void {
  const c = chainGet(chainId);
  const node = c.nodes.find(n => n.id === nodeId);
  if (!node) throw new Error('AUD-QNT-404 传导节点不存在');
  const w = Number(patch.weight);
  const e = Number(patch.elasticity);
  const v = Number(patch.currentValue);
  if (!Number.isFinite(w) || w < 0 || w > 1) throw new Error('AUD-QNT-400 节点权重须在 0–1 之间');
  if (!Number.isFinite(e) || e < 0 || e > 2) throw new Error('AUD-QNT-400 节点弹性须在 0–2 之间');
  if (!Number.isFinite(v)) throw new Error('AUD-QNT-400 当前值须为数字');
  node.weight = w;
  node.elasticity = e;
  node.currentValue = v;
  c.updatedAt = now();
}

export function chainCompute(chainId: string, shockPct: number): ConductionResultRow[] {
  const c = chainGet(chainId);
  const s = Number(shockPct);
  if (!Number.isFinite(s)) throw new Error('AUD-QNT-400 初始冲击幅度须为数字');
  const byLevel = [...c.nodes].sort((a, b) => a.level - b.level);
  const impacts = new Map<string, number>();
  byLevel.forEach(n => {
    const parentEdge = c.edges.find(e => e.to === n.id);
    if (!parentEdge) {
      impacts.set(n.id, s * n.elasticity);
    } else {
      const parentImpact = impacts.get(parentEdge.from) || 0;
      impacts.set(n.id, parentImpact * parentEdge.weight * n.elasticity);
    }
  });
  return byLevel.map(n => {
    const impact = impacts.get(n.id) || 0;
    const predicted = n.currentValue * (1 + impact / 100);
    const band = n.elasticity * Math.abs(impact) * 0.35;
    return {
      nodeId: n.id,
      name: n.name,
      impactPct: Math.round(impact * 100) / 100,
      currentValue: n.currentValue,
      predictedValue: Math.round(predicted * 100) / 100,
      p50: Math.round((predicted - band) * 100) / 100,
      p90: Math.round((predicted + band) * 100) / 100
    };
  });
}

// ---------------- 情景与压力测试 ----------------

export function scenarioList(): RiskScenario[] {
  return [...quantCoreState.scenarios];
}

export function scenarioGet(id: string): RiskScenario {
  const s = quantCoreState.scenarios.find(x => x.id === id);
  if (!s) throw new Error('AUD-QNT-404 情景不存在');
  return s;
}

export interface ScenarioCmd {
  name: string;
  type: ScenarioType;
  probability: number;
  description: string;
  owner: string;
  factors: Array<{
    name: string;
    shockPct: number;
    impactIndicator: string;
    baselineValue: number;
    description: string;
  }>;
}

let scenarioSeq = quantCoreState.scenarios.length;

export function scenarioCreate(cmd: ScenarioCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-QNT-400 情景名称不能为空');
  const p = Number(cmd.probability);
  if (!Number.isFinite(p) || p < 0 || p > 100) throw new Error('AUD-QNT-400 概率须在 0–100 之间');
  if (!['BASE', 'ADVERSE', 'EXTREME'].includes(cmd.type)) throw new Error('AUD-QNT-400 情景类型取值非法');
  if (!cmd.factors || !cmd.factors.length) throw new Error('AUD-QNT-400 至少配置一个冲击因子');
  scenarioSeq += 1;
  const id = `QNT-SCN-${String(scenarioSeq).padStart(3, '0')}`;
  const scenario: RiskScenario = {
    id,
    code: id,
    name,
    type: cmd.type,
    probability: p,
    description: (cmd.description || '').trim(),
    owner: (cmd.owner || '风控部').trim(),
    factors: cmd.factors.map((f, i) => ({
      id: `${id}-F${i + 1}`,
      name: (f.name || '').trim(),
      shockPct: Number(f.shockPct),
      impactIndicator: (f.impactIndicator || '').trim(),
      baselineValue: Number(f.baselineValue),
      description: (f.description || '').trim()
    })),
    updatedAt: now()
  };
  quantCoreState.scenarios.push(scenario);
  return id;
}

export function scenarioRun(id: string): ScenarioResultRow[] {
  const s = scenarioGet(id);
  return s.factors.map(f => {
    const stressed = f.baselineValue * (1 + f.shockPct / 100);
    const band = Math.abs(stressed - f.baselineValue) * 0.3;
    return {
      factorId: f.id,
      factorName: f.name,
      indicator: f.impactIndicator,
      shockPct: f.shockPct,
      baselineValue: f.baselineValue,
      stressedValue: Math.round(stressed * 100) / 100,
      p50: Math.round((stressed - band) * 100) / 100,
      p90: Math.round((stressed + band) * 100) / 100
    };
  });
}

// ---------------- 蒙特卡洛模拟 ----------------

export function presetList(): SimPreset[] {
  return [...quantCoreState.presets];
}

function sampleDistribution(input: SimInput, rand: () => number): number {
  if (input.distribution === 'NORMAL') {
    const u1 = Math.max(rand(), 1e-9);
    const u2 = Math.max(rand(), 1e-9);
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return input.mean + z * input.stdDev;
  }
  if (input.distribution === 'TRIANG') {
    const min = input.min;
    const max = input.max;
    const mode = Math.min(Math.max(input.mean, min), max);
    const u = rand();
    const fc = (mode - min) / (max - min || 1);
    return u < fc
      ? min + Math.sqrt(u * (max - min) * (mode - min))
      : max - Math.sqrt((1 - u) * (max - min) * (max - mode));
  }
  return input.min + rand() * (input.max - input.min);
}

function percentile(sorted: number[], pct: number): number {
  if (!sorted.length) return 0;
  const idx = (pct / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function simRun(input: SimInput): SimResult {
  const it = Math.round(Number(input.iterations));
  if (!Number.isFinite(it) || it < 100 || it > 1000) throw new Error('AUD-QNT-400 迭代次数须在 100–1000 之间');
  const conf = Number(input.confidence);
  if (![90, 95, 99].includes(conf)) throw new Error('AUD-QNT-400 置信水平须为 90 / 95 / 99');
  if (input.distribution === 'NORMAL' && (!(input.stdDev > 0) || !Number.isFinite(input.mean))) {
    throw new Error('AUD-QNT-400 正态分布须填写均值与标准差');
  }
  if (input.distribution !== 'NORMAL' && input.max <= input.min) {
    throw new Error('AUD-QNT-400 取值上限须大于下限');
  }
  const t0 = Date.now();
  const samples: number[] = [];
  for (let i = 0; i < it; i += 1) {
    samples.push(sampleDistribution(input, Math.random));
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const p5 = percentile(sorted, 5);
  const p50 = percentile(sorted, 50);
  const p95 = percentile(sorted, 95);
  const alpha = conf / 100;
  const varQuantile = percentile(sorted, (1 - alpha) * 100);
  const varValue = Math.max(0, -varQuantile);
  const tail = sorted.filter(v => v <= varQuantile);
  const cvarValue = tail.length ? Math.max(0, -(tail.reduce((a, b) => a + b, 0) / tail.length)) : varValue;
  // 直方图 12 桶
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const span = max - min || 1;
  const bucketCount = 12;
  const histogram: Array<{ bucket: string; count: number }> = [];
  for (let i = 0; i < bucketCount; i += 1) {
    const lo = min + (span * i) / bucketCount;
    const hi = min + (span * (i + 1)) / bucketCount;
    const count = sorted.filter(v => v >= lo && v < hi).length;
    histogram.push({ bucket: `${Math.round(lo * 100) / 100}~${Math.round(hi * 100) / 100}`, count });
  }
  const elapsedMs = Date.now() - t0;
  return {
    mean: Math.round(mean * 100) / 100,
    p5: Math.round(p5 * 100) / 100,
    p50: Math.round(p50 * 100) / 100,
    p95: Math.round(p95 * 100) / 100,
    varValue: Math.round(varValue * 100) / 100,
    cvarValue: Math.round(cvarValue * 100) / 100,
    iterations: it,
    confidence: conf,
    elapsedMs,
    histogram
  };
}
