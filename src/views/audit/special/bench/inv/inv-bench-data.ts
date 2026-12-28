/**
 * 20261227：AUDIT-TOP-TIER 3.0 L1「投资后评价」差异化标杆 —— 演示数据层。
 *
 * 边界与口径：
 * 1. 全部为前端演示内存态种子，新增 ID 统一使用 `invb-` 前缀，不修改既有 sp-inv-* / sf-inv-* 等演示 ID；
 * 2. 金额严格区分「项目涉及金额」（投资/资产账面口径）与「问题金额」（审计发现/减值口径），不混用；
 * 3. 现金流单位万元，t=0 为期初投资；IRR/NPV/回收期由 ./inv-finance.ts 确定性计算，本文件不写死计算结果；
 * 4. 专项名称、依据、程序、指标口径从 special-catalog 的 getSpecialType('special/inv') 读取，本文件只放标杆专属数据。
 */
import { type InvOpYear, deviationPct, irr, npv, paybackDynamic, paybackStatic } from './inv-finance';

export type InvRiskLevel = 'HIGH' | 'MID' | 'LOW';
export type InvProjectStatus = 'ONGOING' | 'REPORTING' | 'RECTIFYING' | 'CLOSED';
export type InvVerdict = 'ACHIEVED' | 'PARTIAL' | 'MISSED';

export const INV_RISK_MAP: Record<InvRiskLevel, string> = {
  HIGH: '高风险',
  MID: '中风险',
  LOW: '低风险'
};

export const INV_STATUS_MAP: Record<InvProjectStatus, string> = {
  ONGOING: '评价中',
  REPORTING: '报告阶段',
  RECTIFYING: '整改中',
  CLOSED: '已归档'
};

export interface InvProject {
  id: string;
  code: string;
  name: string;
  org: string;
  leader: string;
  /** 项目涉及金额（万元）：台账批复投资口径 */
  investWan: number;
  /** 竣工决算实际总投资（万元），无超概时与 investWan 相同 */
  actualInvestWan: number;
  /** 问题金额（万元）：审计发现问题口径，与项目涉及金额分列 */
  problemAmountWan: number;
  /** 行业基准收益率（%） */
  baseRate: number;
  postYear: number;
  status: InvProjectStatus;
  riskLevel: InvRiskLevel;
  summary: string;
  /** 可研现金流（万元，t0..tn） */
  cfsPlan: number[];
  /** 投后实际现金流（万元，t0..tn；P2 期初为决算总投资） */
  cfsActual: number[];
  /** 实际经营年收支（敏感性模型使用，净额与 cfsActual 经营年一致） */
  opActual: InvOpYear[];
}

export interface InvAssumption {
  id: string;
  projectId: string;
  name: string;
  unit: string;
  plan: number;
  actual: number;
  /** higher=越高越好；lower=越低越好 */
  direction: 'higher' | 'lower';
  /** 达成容差（偏差率绝对值 %），默认 5 */
  goodTol: number;
  /** 基本达成容差（%），默认 15 */
  warnTol: number;
  note: string;
}

export interface InvMilestone {
  id: string;
  projectId: string;
  name: string;
  phase: string;
  planDate: string;
  actualDate: string | null;
  owner: string;
  note: string;
}

export interface InvDutyItem {
  id: string;
  projectId: string;
  category: string;
  item: string;
  weight: number;
  score: number;
  evidence: string;
}

export interface InvImpairmentRule {
  code: string;
  name: string;
  logic: string;
  level: InvRiskLevel;
}

export interface InvImpairmentHit {
  id: string;
  projectId: string;
  ruleCode: string;
  ruleName: string;
  level: InvRiskLevel;
  /** 项目涉及金额（万元）：投资成本/资产账面口径 */
  exposureWan: number;
  /** 问题/减值金额（万元）：命中规则测算的损失或减值口径；无金额时为 0 */
  issueWan: number;
  title: string;
  evidence: string;
  suggestion: string;
  hitDate: string;
}

export interface InvCheckItem {
  id: string;
  /** 对应 catalog 程序编码 P-01…P-10 或标杆专属 INV-xx */
  code: string;
  title: string;
  procedure: string;
  source: string;
  required: boolean;
  /** 空串表示适用于全部项目 */
  projectId: string;
}

export interface InvCheckState {
  checked: boolean;
  executor: string;
  conclusion: string;
  at: string;
}

export interface InvEvidenceItem {
  id: string;
  item: string;
  status: 'READY' | 'MISSING';
  source: string;
  note: string;
}

export const INV_PROJECTS: InvProject[] = [
  {
    id: 'invb-p01',
    code: 'ZX-2026-101',
    name: '华南智能制造基地一期投资后评价',
    org: '华南制造板块（广州）',
    leader: '陈建国',
    investWan: 128000,
    actualInvestWan: 128000,
    problemAmountWan: 12800,
    baseRate: 8.0,
    postYear: 2026,
    status: 'ONGOING',
    riskLevel: 'HIGH',
    summary:
      '总投资 12.8 亿元智能制造产线，评价覆盖决策、建设、投产与达产全周期；核心问题为二期产线未批先建、投产与达产滞后。',
    cfsPlan: [-128000, 11700, 23400, 35100, 40900, 43300, 44400],
    cfsActual: [-128000, 11100, 19400, 27800, 33300, 37500, 40200],
    opActual: [
      { cfIndex: 1, revenue: 53182, cost: 42082, varCostRatio: 0.72 },
      { cfIndex: 2, revenue: 90233, cost: 70833, varCostRatio: 0.72 },
      { cfIndex: 3, revenue: 129302, cost: 101502, varCostRatio: 0.72 },
      { cfIndex: 4, revenue: 154884, cost: 121584, varCostRatio: 0.72 },
      { cfIndex: 5, revenue: 174419, cost: 136919, varCostRatio: 0.72 },
      { cfIndex: 6, revenue: 187442, cost: 147242, varCostRatio: 0.72 }
    ]
  },
  {
    id: 'invb-p02',
    code: 'ZX-2026-102',
    name: '西南水电配套材料项目后评价',
    org: '西南建材有限公司',
    leader: '李慧敏',
    investWan: 46200,
    actualInvestWan: 54800,
    problemAmountWan: 8600,
    baseRate: 7.5,
    postYear: 2026,
    status: 'REPORTING',
    riskLevel: 'MID',
    summary:
      '年产 60 万吨水电配套建材项目；竣工决算超批复概算 18.6%，其中 8,600 万元概算外设备采购未履行调整审批，达产滞后。',
    cfsPlan: [-46200, 5800, 9600, 12100, 13200, 13900, 14300],
    cfsActual: [-54800, 4700, 8700, 11300, 13100, 14500, 15600],
    opActual: [
      { cfIndex: 1, revenue: 38889, cost: 34189, varCostRatio: 0.78 },
      { cfIndex: 2, revenue: 66667, cost: 57967, varCostRatio: 0.78 },
      { cfIndex: 3, revenue: 91111, cost: 79811, varCostRatio: 0.78 },
      { cfIndex: 4, revenue: 108889, cost: 95789, varCostRatio: 0.78 },
      { cfIndex: 5, revenue: 122222, cost: 107722, varCostRatio: 0.78 },
      { cfIndex: 6, revenue: 131111, cost: 115511, varCostRatio: 0.78 }
    ]
  },
  {
    id: 'invb-p03',
    code: 'ZX-2026-103',
    name: '华东仓储物流园项目后评价',
    org: '华东物流事业部',
    leader: '王志强',
    investWan: 89500,
    actualInvestWan: 89500,
    problemAmountWan: 70600,
    baseRate: 8.0,
    postYear: 2025,
    status: 'RECTIFYING',
    riskLevel: 'HIGH',
    summary:
      '一期仓储园 28 万平方米；投产后出租率连续两年不足 55%，实际 IRR 3.2% 远低于可研 9.8%，且 2.4 亿元在建工程未及时转固。',
    cfsPlan: [-89500, 9300, 16200, 22100, 25500, 27400, 28400],
    cfsActual: [-89500, 8500, 12800, 16300, 19100, 21300, 23400],
    opActual: [
      { cfIndex: 1, revenue: 22000, cost: 13500, varCostRatio: 0.55 },
      { cfIndex: 2, revenue: 36000, cost: 23200, varCostRatio: 0.55 },
      { cfIndex: 3, revenue: 54400, cost: 38100, varCostRatio: 0.55 },
      { cfIndex: 4, revenue: 62000, cost: 42900, varCostRatio: 0.55 },
      { cfIndex: 5, revenue: 68000, cost: 46700, varCostRatio: 0.55 },
      { cfIndex: 6, revenue: 72000, cost: 48600, varCostRatio: 0.55 }
    ]
  },
  {
    id: 'invb-p04',
    code: 'ZX-2026-104',
    name: '参股新能源装备公司股权投资后评价',
    org: '集团投资部',
    leader: '赵晓岚',
    investWan: 32000,
    actualInvestWan: 32000,
    problemAmountWan: 32000,
    baseRate: 8.0,
    postYear: 2025,
    status: 'CLOSED',
    riskLevel: 'MID',
    summary:
      '持股 22% 的新能源装备企业；标的业绩承诺未达标、连续三年未分红，集团未委派董事且无股东履职记录，存在商誉及长投减值迹象。',
    cfsPlan: [-32000, 2400, 3200, 4000, 4800, 5600, 40000],
    cfsActual: [-32000, 0, 0, 0, 1200, 0, 23500],
    opActual: []
  }
];

export const INV_ASSUMPTIONS: InvAssumption[] = [
  // P1 智能制造基地
  {
    id: 'invb-as-01',
    projectId: 'invb-p01',
    name: '设计产能',
    unit: '万吨/年',
    plan: 15.0,
    actual: 13.2,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '二期产线未按可研节点投产，部分设备到货延迟'
  },
  {
    id: 'invb-as-02',
    projectId: 'invb-p01',
    name: '产能利用率',
    unit: '%',
    plan: 90,
    actual: 76.7,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '达产爬坡慢于可研假设，订单不足'
  },
  {
    id: 'invb-as-03',
    projectId: 'invb-p01',
    name: '产品平均单价',
    unit: '元/吨',
    plan: 11400,
    actual: 11244,
    direction: 'higher',
    goodTol: 3,
    warnTol: 8,
    note: '市场竞争加剧，价格小幅下行'
  },
  {
    id: 'invb-as-04',
    projectId: 'invb-p01',
    name: '单位生产成本',
    unit: '元/吨',
    plan: 8750,
    actual: 8826,
    direction: 'lower',
    goodTol: 3,
    warnTol: 8,
    note: '产能利用率不足导致单位固定成本摊薄不够'
  },
  {
    id: 'invb-as-05',
    projectId: 'invb-p01',
    name: '年销量',
    unit: '万吨',
    plan: 14.0,
    actual: 11.5,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '主要客户订单延后，销量偏差较大'
  },
  {
    id: 'invb-as-06',
    projectId: 'invb-p01',
    name: '营业收入（评价基准年）',
    unit: '万元',
    plan: 159600,
    actual: 129300,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '量价齐弱，收入完成可研约 81.0%'
  },
  {
    id: 'invb-as-07',
    projectId: 'invb-p01',
    name: '项目 IRR',
    unit: '%',
    plan: 11.8,
    actual: 7.2,
    direction: 'higher',
    goodTol: 5,
    warnTol: 20,
    note: '实际 IRR 低于 8.0% 基准收益率（现金流口径测算）'
  },
  {
    id: 'invb-as-08',
    projectId: 'invb-p01',
    name: '静态投资回收期',
    unit: '年',
    plan: 4.39,
    actual: 4.97,
    direction: 'lower',
    goodTol: 5,
    warnTol: 15,
    note: '回收周期延长约 0.58 年'
  },
  // P2 建材
  {
    id: 'invb-as-09',
    projectId: 'invb-p02',
    name: '设计产能',
    unit: '万吨/年',
    plan: 60,
    actual: 60,
    direction: 'higher',
    goodTol: 2,
    warnTol: 10,
    note: '产能建成，但达产率不足'
  },
  {
    id: 'invb-as-10',
    projectId: 'invb-p02',
    name: '产能利用率',
    unit: '%',
    plan: 70,
    actual: 55,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '区域基建需求放缓，达产滞后'
  },
  {
    id: 'invb-as-11',
    projectId: 'invb-p02',
    name: '产品平均单价',
    unit: '元/吨',
    plan: 2880,
    actual: 2750,
    direction: 'higher',
    goodTol: 3,
    warnTol: 8,
    note: '区域价格战，单价低于可研'
  },
  {
    id: 'invb-as-12',
    projectId: 'invb-p02',
    name: '单位生产成本',
    unit: '元/吨',
    plan: 2593,
    actual: 2505,
    direction: 'lower',
    goodTol: 3,
    warnTol: 8,
    note: '集采降本部分对冲价格下滑'
  },
  {
    id: 'invb-as-13',
    projectId: 'invb-p02',
    name: '年销量',
    unit: '万吨',
    plan: 42,
    actual: 33,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '销量完成可研约 78.6%'
  },
  {
    id: 'invb-as-14',
    projectId: 'invb-p02',
    name: '营业收入（评价基准年）',
    unit: '万元',
    plan: 121000,
    actual: 91100,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '量价均不及预期'
  },
  {
    id: 'invb-as-15',
    projectId: 'invb-p02',
    name: '竣工决算总投资',
    unit: '万元',
    plan: 46200,
    actual: 54800,
    direction: 'lower',
    goodTol: 5,
    warnTol: 10,
    note: '超批复概算 18.6%，含 8,600 万元概算外设备采购'
  },
  {
    id: 'invb-as-16',
    projectId: 'invb-p02',
    name: '项目 IRR',
    unit: '%',
    plan: 11.17,
    actual: 5.54,
    direction: 'higher',
    goodTol: 5,
    warnTol: 20,
    note: '超概与达产延迟叠加，低于 7.5% 基准'
  },
  {
    id: 'invb-as-17',
    projectId: 'invb-p02',
    name: '静态投资回收期',
    unit: '年',
    plan: 4.4,
    actual: 5.16,
    direction: 'lower',
    goodTol: 5,
    warnTol: 15,
    note: '回收周期延长约 0.76 年'
  },
  // P3 物流园
  {
    id: 'invb-as-18',
    projectId: 'invb-p03',
    name: '可出租面积',
    unit: '万㎡',
    plan: 28,
    actual: 28,
    direction: 'higher',
    goodTol: 2,
    warnTol: 10,
    note: '建成面积与可研一致'
  },
  {
    id: 'invb-as-19',
    projectId: 'invb-p03',
    name: '出租率',
    unit: '%',
    plan: 92,
    actual: 54,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '连续两年低于 55%，招商不及预期'
  },
  {
    id: 'invb-as-20',
    projectId: 'invb-p03',
    name: '平均租金',
    unit: '元/㎡/月',
    plan: 33,
    actual: 30,
    direction: 'higher',
    goodTol: 3,
    warnTol: 8,
    note: '以价换量，租金下调'
  },
  {
    id: 'invb-as-21',
    projectId: 'invb-p03',
    name: '营业收入（评价基准年）',
    unit: '万元',
    plan: 102000,
    actual: 54400,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '收入仅完成可研约 53.3%'
  },
  {
    id: 'invb-as-22',
    projectId: 'invb-p03',
    name: '项目 IRR',
    unit: '%',
    plan: 9.81,
    actual: 3.2,
    direction: 'higher',
    goodTol: 5,
    warnTol: 20,
    note: '实际 IRR 远低于可研与 8.0% 基准'
  },
  {
    id: 'invb-as-23',
    projectId: 'invb-p03',
    name: '静态投资回收期',
    unit: '年',
    plan: 4.6,
    actual: 5.49,
    direction: 'lower',
    goodTol: 5,
    warnTol: 15,
    note: '评价期内动态回收期无法收回'
  },
  {
    id: 'invb-as-24',
    projectId: 'invb-p03',
    name: '在建工程转固率',
    unit: '%',
    plan: 100,
    actual: 62,
    direction: 'higher',
    goodTol: 5,
    warnTol: 15,
    note: '投产 14 个月仍有 2.4 亿元未转固'
  },
  // P4 参股
  {
    id: 'invb-as-25',
    projectId: 'invb-p04',
    name: '持股比例',
    unit: '%',
    plan: 22,
    actual: 22,
    direction: 'higher',
    goodTol: 2,
    warnTol: 10,
    note: '股权比例未变'
  },
  {
    id: 'invb-as-26',
    projectId: 'invb-p04',
    name: '标的当年净利润（2024）',
    unit: '万元',
    plan: 9000,
    actual: 4100,
    direction: 'higher',
    goodTol: 5,
    warnTol: 20,
    note: '业绩承诺完成率 45.6%，2025 年进一步降至 2,600 万元'
  },
  {
    id: 'invb-as-27',
    projectId: 'invb-p04',
    name: '累计现金分红',
    unit: '万元',
    plan: 20000,
    actual: 1200,
    direction: 'higher',
    goodTol: 5,
    warnTol: 20,
    note: '连续三年未分红，仅 2024 年小额分红 1,200 万元'
  },
  {
    id: 'invb-as-28',
    projectId: 'invb-p04',
    name: '退出对价（评价期末）',
    unit: '万元',
    plan: 40000,
    actual: 23500,
    direction: 'higher',
    goodTol: 5,
    warnTol: 20,
    note: '退出估值下调，较可研低 41.3%'
  },
  {
    id: 'invb-as-29',
    projectId: 'invb-p04',
    name: '项目 IRR',
    unit: '%',
    plan: 13.43,
    actual: -4.29,
    direction: 'higher',
    goodTol: 5,
    warnTol: 20,
    note: '分红与退出双不及预期，IRR 为负'
  },
  {
    id: 'invb-as-30',
    projectId: 'invb-p04',
    name: '委派董事人数',
    unit: '名',
    plan: 1,
    actual: 0,
    direction: 'higher',
    goodTol: 2,
    warnTol: 10,
    note: '至今未委派董事，无股东会/董事会履职记录'
  },
  {
    id: 'invb-as-31',
    projectId: 'invb-p04',
    name: '累计分红次数',
    unit: '次',
    plan: 5,
    actual: 1,
    direction: 'higher',
    goodTol: 2,
    warnTol: 10,
    note: '可研假设每年分红，实际仅 1 次'
  }
];

export const INV_MILESTONES: InvMilestone[] = [
  {
    id: 'invb-ms-01',
    projectId: 'invb-p01',
    name: '资产交割',
    phase: '交割',
    planDate: '2023-06-18',
    actualDate: '2023-06-20',
    owner: '投资部 周明',
    note: '交割资料齐全，延迟 2 天'
  },
  {
    id: 'invb-ms-02',
    projectId: 'invb-p01',
    name: '工商变更登记',
    phase: '交割',
    planDate: '2023-07-05',
    actualDate: '2023-07-12',
    owner: '法务部 林岚',
    note: '延迟 7 天'
  },
  {
    id: 'invb-ms-03',
    projectId: 'invb-p01',
    name: '委派董事到位',
    phase: '治理',
    planDate: '2023-07-20',
    actualDate: '2023-08-02',
    owner: '投资部 周明',
    note: '延迟 13 天，董事任职文件后补'
  },
  {
    id: 'invb-ms-04',
    projectId: 'invb-p01',
    name: '项目投产',
    phase: '建设',
    planDate: '2025-03-31',
    actualDate: '2025-08-15',
    owner: '华南制造板块 黄工',
    note: '设备安装调试延迟 137 天'
  },
  {
    id: 'invb-ms-05',
    projectId: 'invb-p01',
    name: '达产（设计产能）',
    phase: '运营',
    planDate: '2026-03-31',
    actualDate: null,
    owner: '华南制造板块 黄工',
    note: '截至评价日未达产，已滞后约 9 个月'
  },
  {
    id: 'invb-ms-06',
    projectId: 'invb-p01',
    name: '首次现金分红',
    phase: '回报',
    planDate: '2026-12-31',
    actualDate: null,
    owner: '财务部 许静',
    note: '计划年末审议，尚待股东会决议'
  },
  {
    id: 'invb-ms-07',
    projectId: 'invb-p02',
    name: '资产交割',
    phase: '交割',
    planDate: '2023-11-10',
    actualDate: '2023-11-15',
    owner: '西南建材 吴海',
    note: '延迟 5 天'
  },
  {
    id: 'invb-ms-08',
    projectId: 'invb-p02',
    name: '工商变更登记',
    phase: '交割',
    planDate: '2023-11-30',
    actualDate: '2023-12-08',
    owner: '法务部 林岚',
    note: '延迟 8 天'
  },
  {
    id: 'invb-ms-09',
    projectId: 'invb-p02',
    name: '委派董事到位',
    phase: '治理',
    planDate: '2023-12-20',
    actualDate: '2024-01-10',
    owner: '西南建材 吴海',
    note: '延迟 21 天'
  },
  {
    id: 'invb-ms-10',
    projectId: 'invb-p02',
    name: '项目投产',
    phase: '建设',
    planDate: '2024-06-30',
    actualDate: '2024-12-18',
    owner: '西南建材 吴海',
    note: '工期延迟 171 天'
  },
  {
    id: 'invb-ms-11',
    projectId: 'invb-p02',
    name: '达产（设计产能）',
    phase: '运营',
    planDate: '2025-12-31',
    actualDate: '2026-09-30',
    owner: '西南建材 吴海',
    note: '达产延迟 273 天，产能利用率仅 55%'
  },
  {
    id: 'invb-ms-12',
    projectId: 'invb-p02',
    name: '首次现金分红',
    phase: '回报',
    planDate: '2026-06-30',
    actualDate: null,
    owner: '财务部 许静',
    note: '投产后未分红，已超计划时点'
  },
  {
    id: 'invb-ms-13',
    projectId: 'invb-p03',
    name: '资产交割',
    phase: '交割',
    planDate: '2023-05-18',
    actualDate: '2023-05-18',
    owner: '华东物流 郑凯',
    note: '按期交割'
  },
  {
    id: 'invb-ms-14',
    projectId: 'invb-p03',
    name: '工商变更登记',
    phase: '交割',
    planDate: '2023-06-05',
    actualDate: '2023-06-09',
    owner: '法务部 林岚',
    note: '延迟 4 天'
  },
  {
    id: 'invb-ms-15',
    projectId: 'invb-p03',
    name: '委派董事到位',
    phase: '治理',
    planDate: '2023-06-25',
    actualDate: '2023-07-05',
    owner: '华东物流 郑凯',
    note: '延迟 10 天'
  },
  {
    id: 'invb-ms-16',
    projectId: 'invb-p03',
    name: '项目投产',
    phase: '建设',
    planDate: '2024-09-30',
    actualDate: '2025-06-20',
    owner: '华东物流 郑凯',
    note: '竣工与招商同步滞后 263 天'
  },
  {
    id: 'invb-ms-17',
    projectId: 'invb-p03',
    name: '达产（出租率 92%）',
    phase: '运营',
    planDate: '2025-09-30',
    actualDate: null,
    owner: '华东物流 郑凯',
    note: '出租率仅 54%，达产目标未实现'
  },
  {
    id: 'invb-ms-18',
    projectId: 'invb-p03',
    name: '首次现金分红',
    phase: '回报',
    planDate: '2026-06-30',
    actualDate: null,
    owner: '财务部 许静',
    note: '连续亏损，无分红方案，已逾期'
  },
  {
    id: 'invb-ms-19',
    projectId: 'invb-p04',
    name: '股权交割',
    phase: '交割',
    planDate: '2023-03-15',
    actualDate: '2023-03-15',
    owner: '投资部 冯莉',
    note: '按期交割，投资款 32,000 万元'
  },
  {
    id: 'invb-ms-20',
    projectId: 'invb-p04',
    name: '工商变更登记',
    phase: '交割',
    planDate: '2023-03-31',
    actualDate: '2023-04-03',
    owner: '法务部 林岚',
    note: '延迟 3 天'
  },
  {
    id: 'invb-ms-21',
    projectId: 'invb-p04',
    name: '委派董事到位',
    phase: '治理',
    planDate: '2023-04-30',
    actualDate: null,
    owner: '投资部 冯莉',
    note: '至今未委派，股东治理缺位'
  },
  {
    id: 'invb-ms-22',
    projectId: 'invb-p04',
    name: '首次现金分红',
    phase: '回报',
    planDate: '2024-06-30',
    actualDate: null,
    owner: '投资部 冯莉',
    note: '连续三年未分红，仅 2024 年小额分红 1,200 万元'
  },
  {
    id: 'invb-ms-23',
    projectId: 'invb-p04',
    name: '股权退出（挂牌转让）',
    phase: '退出',
    planDate: '2026-12-31',
    actualDate: null,
    owner: '投资部 冯莉',
    note: '退出方案尚在论证，评估值较投资成本下降'
  }
];

export const INV_DUTIES: InvDutyItem[] = [
  {
    id: 'invb-du-01',
    projectId: 'invb-p01',
    category: '外派董事履职',
    item: '出席董事会、专门委员会并独立发表表决意见',
    weight: 30,
    score: 88,
    evidence: '2024—2026 年出席董事会 11/12 次；对二期先行开工议案未充分提示决策程序风险'
  },
  {
    id: 'invb-du-02',
    projectId: 'invb-p01',
    category: '重大事项报告',
    item: '重大投资、超概、工期滞后事项及时报告',
    weight: 30,
    score: 78,
    evidence: '季度经营报告 4 次；关键设备采购与投产滞后报告平均滞后约 15 天'
  },
  {
    id: 'invb-du-03',
    projectId: 'invb-p01',
    category: '投后制度执行',
    item: '投后管理台账、年度述职与风险排查执行',
    weight: 40,
    score: 82,
    evidence: '年度述职 1 次，投后台账基本完整，风险排查记录缺 2 个季度'
  },
  {
    id: 'invb-du-04',
    projectId: 'invb-p02',
    category: '外派高管履职',
    item: '经营目标、概算控制与达产计划执行',
    weight: 35,
    score: 72,
    evidence: '决算超概 18.6% 且未及时报批调整，达产延迟 273 天'
  },
  {
    id: 'invb-du-05',
    projectId: 'invb-p02',
    category: '重大事项报告',
    item: '概算外采购、重大合同变更报告',
    weight: 30,
    score: 66,
    evidence: '8,600 万元概算外设备采购未履行调整审批，报告缺失'
  },
  {
    id: 'invb-du-06',
    projectId: 'invb-p02',
    category: '投后制度执行',
    item: '投后检查、整改跟踪与档案管理',
    weight: 35,
    score: 70,
    evidence: '投后检查 2 次，整改台账与决算资料不完整'
  },
  {
    id: 'invb-du-07',
    projectId: 'invb-p03',
    category: '外派高管履职',
    item: '招商运营、出租率与现金流目标达成',
    weight: 35,
    score: 58,
    evidence: '出租率连续两年低于 55%，IRR 3.2%，经营目标严重未达'
  },
  {
    id: 'invb-du-08',
    projectId: 'invb-p03',
    category: '重大事项报告',
    item: '连续亏损、减值迹象与转固滞后报告',
    weight: 30,
    score: 47,
    evidence: '连续两年亏损及 2.4 亿元未转固事项未及时专项报告'
  },
  {
    id: 'invb-du-09',
    projectId: 'invb-p03',
    category: '投后制度执行',
    item: '投后风险预警、整改闭环与考核挂钩',
    weight: 35,
    score: 52,
    evidence: '预警规则未触发处置，整改措施推进缓慢，未与考核挂钩'
  },
  {
    id: 'invb-du-10',
    projectId: 'invb-p04',
    category: '外派董事履职',
    item: '董事/监事委派、股东会与董事会履职',
    weight: 35,
    score: 35,
    evidence: '至今未委派董事，无股东会决议、表决意见与述职记录'
  },
  {
    id: 'invb-du-11',
    projectId: 'invb-p04',
    category: '重大事项报告',
    item: '分红、业绩承诺与减值迹象报告',
    weight: 30,
    score: 40,
    evidence: '连续三年未分红、业绩承诺未达标均未专项报告'
  },
  {
    id: 'invb-du-12',
    projectId: 'invb-p04',
    category: '投后制度执行',
    item: '股权管理、产权登记与退出管理',
    weight: 35,
    score: 45,
    evidence: '股权管理台账缺失，无估值与退出方案论证记录'
  }
];

export const INV_IMPAIRMENT_RULES: InvImpairmentRule[] = [
  {
    code: 'IMP-01',
    name: '业绩承诺未达标预警',
    logic: '标的业绩承诺完成率 < 80%（连续两年低于 60% 升级），归集补偿义务与商誉减值线索',
    level: 'HIGH'
  },
  {
    code: 'IMP-02',
    name: '商誉 / 长期股权投资减值迹象',
    logic: '被投单位经营恶化、可收回金额低于账面价值，或商誉所在资产组业绩低于预测，触发减值测试',
    level: 'HIGH'
  },
  {
    code: 'IMP-03',
    name: '连续亏损预警',
    logic: '项目或标的连续两年净利润为负，或经营现金流持续为负，提示资产减值与持续经营风险',
    level: 'HIGH'
  },
  {
    code: 'IMP-04',
    name: '分红不达预期预警',
    logic: '连续 3 年无现金分红、分红低于可研 50% 或无分红决议，核查股东履职与资金占用',
    level: 'MID'
  },
  {
    code: 'IMP-05',
    name: '效益低于基准 / 达产滞后预警',
    logic: '实际 IRR 低于基准收益率，或达产滞后超过 180 天、产能利用率低于 60%',
    level: 'MID'
  }
];

export const INV_IMPAIRMENT_HITS: InvImpairmentHit[] = [
  {
    id: 'invb-imp-01',
    projectId: 'invb-p04',
    ruleCode: 'IMP-01',
    ruleName: '业绩承诺未达标预警',
    level: 'HIGH',
    exposureWan: 32000,
    issueWan: 0,
    title: '标的 2024 年净利润完成承诺 45.6%，2025 年完成率约 26.0%',
    evidence: '业绩承诺协议（2023—2025）、标的 2024/2025 年度审计报告、业绩完成情况专项说明',
    suggestion: '调取业绩承诺补偿条款，测算现金补偿/股份补偿金额并启动追索；复核商誉减值测试；将补偿回收纳入整改台账。',
    hitDate: '2026-03-28'
  },
  {
    id: 'invb-imp-02',
    projectId: 'invb-p04',
    ruleCode: 'IMP-02',
    ruleName: '商誉 / 长期股权投资减值迹象',
    level: 'HIGH',
    exposureWan: 32000,
    issueWan: 7500,
    title: '长投账面价值 32,000 万元，初步测算可收回金额约 24,500 万元，减值约 7,500 万元（含商誉 5,200 万元）',
    evidence: '长投明细账、商誉账面价值表、标的近期融资估值与可比交易、初步减值测试底稿',
    suggestion:
      '聘请具有证券资格评估机构出具减值测试报告，按准则计提长投及商誉减值并充分披露；核查减值计提期间是否适当。',
    hitDate: '2026-04-12'
  },
  {
    id: 'invb-imp-03',
    projectId: 'invb-p03',
    ruleCode: 'IMP-03',
    ruleName: '连续亏损预警',
    level: 'HIGH',
    exposureWan: 89500,
    issueWan: 8000,
    title: '物流园项目 2024—2025 年净利润分别为 -3,200 万元、-4,800 万元，累计亏损 8,000 万元',
    evidence: '项目利润表、管理报表、出租率与租金台账、现金流月报',
    suggestion:
      '复核亏损真实性与折旧政策，开展资产组减值测试；制定招商、租金与成本改善方案，评估资产重组或处置可行性。',
    hitDate: '2026-02-20'
  },
  {
    id: 'invb-imp-04',
    projectId: 'invb-p03',
    ruleCode: 'IMP-02',
    ruleName: '商誉 / 长期股权投资减值迹象',
    level: 'MID',
    exposureWan: 89500,
    issueWan: 12000,
    title: '仓储资产出租率持续低于 55%，初步测算固定资产减值约 12,000 万元',
    evidence: '固定资产卡片、租金评估报告、周边仓储空置率与成交租金数据、减值测试初稿',
    suggestion:
      '以预计未来现金流量现值与公允价值减处置费用孰低确定可收回金额，及时计提减值；同步核查 2.4 亿元在建工程转固。',
    hitDate: '2026-05-08'
  },
  {
    id: 'invb-imp-05',
    projectId: 'invb-p03',
    ruleCode: 'IMP-04',
    ruleName: '分红不达预期预警',
    level: 'MID',
    exposureWan: 89500,
    issueWan: 0,
    title: '投产后未实施现金分红，可研假设 2026 年首次分红',
    evidence: '股东会/董事会决议、利润分配方案、银行流水',
    suggestion: '核实未分红原因与资金用途，要求项目公司提交分红可行性与资金安排说明；纳入投后考核。',
    hitDate: '2026-07-01'
  },
  {
    id: 'invb-imp-06',
    projectId: 'invb-p04',
    ruleCode: 'IMP-04',
    ruleName: '分红不达预期预警',
    level: 'HIGH',
    exposureWan: 32000,
    issueWan: 0,
    title: '参股公司连续三年未现金分红，可研累计分红假设 20,000 万元，实际仅 1,200 万元',
    evidence: '历年分红决议、标的公司利润表与资金流水、股东沟通函件',
    suggestion:
      '依据公司法与投资协议行使分红权与知情权，核查是否存在利益输送或资金占用；必要时启动股权退出与司法救济。',
    hitDate: '2026-01-15'
  },
  {
    id: 'invb-imp-07',
    projectId: 'invb-p02',
    ruleCode: 'IMP-05',
    ruleName: '效益低于基准 / 达产滞后预警',
    level: 'MID',
    exposureWan: 54800,
    issueWan: 3000,
    title: '实际 IRR 5.54% 低于基准 7.5%，达产滞后 273 天，初步测算减值约 3,000 万元',
    evidence: '竣工决算报告、达产验收记录、产能与价格台账、现金流测算表',
    suggestion: '复核超概审批与减值迹象，限期完成概算调整与竣工决算；跟踪达产与回款，必要时计提减值。',
    hitDate: '2026-10-11'
  },
  {
    id: 'invb-imp-08',
    projectId: 'invb-p01',
    ruleCode: 'IMP-05',
    ruleName: '效益低于基准 / 达产滞后预警',
    level: 'MID',
    exposureWan: 128000,
    issueWan: 0,
    title: '实际 IRR 7.20% 低于基准 8.0%，达产滞后约 9 个月',
    evidence: '投产与达产计划、月度经营报表、可研对比表',
    suggestion: '开展达产专项督导与偏差归因，评估二期投资决策合规性，将达产达标纳入板块负责人考核。',
    hitDate: '2026-09-30'
  }
];

export const INV_CHECKLIST: InvCheckItem[] = [
  {
    id: 'invb-chk-01',
    code: 'P-01',
    title: '投资决策与“三重一大”合规性检查',
    procedure: '调取可研、立项、党委会/董事会决议、批复与授权台账，按决策链条逐环节比对时间、权限与表决记录。',
    source: '国资委令第34号、第37号',
    required: true,
    projectId: ''
  },
  {
    id: 'invb-chk-02',
    code: 'P-02',
    title: '可研目标与实际绩效偏差分析',
    procedure: '建立可研指标与投后实际对照矩阵，计算产能、收入、成本、IRR、NPV、回收期偏差并归因。',
    source: '《企业投资项目后评价管理办法》、经济评价方法与参数（第三版）',
    required: true,
    projectId: ''
  },
  {
    id: 'invb-chk-03',
    code: 'P-03',
    title: '投资概算与建设成本复核',
    procedure: '对比批复概算、调整概算、合同结算与竣工决算，核查概算外支出、价差预备费与建设单位管理费。',
    source: '国资委令第34号、第37号',
    required: true,
    projectId: ''
  },
  {
    id: 'invb-chk-04',
    code: 'P-04',
    title: '工期、竣工验收与资产转固检查',
    procedure: '核对开竣工报告、验收记录、竣工决算与转固凭证，检查未验先投和长期在建工程挂账。',
    source: '《企业投资项目核准和备案管理条例》、企业会计准则',
    required: true,
    projectId: ''
  },
  {
    id: 'invb-chk-05',
    code: 'P-05',
    title: '运营达产与财务效益评价',
    procedure: '分析产能利用率、产销率、毛利率、现金流与 EVA，复核达产期、爬坡期假设实现情况。',
    source: '后评价管理办法、经济评价方法与参数',
    required: true,
    projectId: ''
  },
  {
    id: 'invb-chk-06',
    code: 'P-06',
    title: '投资资金来源与支付合规核查',
    procedure: '核查资本金到位、融资结构、资金挪用、工程款支付比例、预付款与质保金扣留。',
    source: '企业资金管理与工程价款结算制度',
    required: true,
    projectId: ''
  },
  {
    id: 'invb-chk-07',
    code: 'P-07',
    title: '招投标与合同履约抽查',
    procedure: '检查招标方式、招标文件、评标报告、中标通知与合同一致性，延伸核查供应商关联关系。',
    source: '招标投标法及其实施条例、国资委令第32号',
    required: false,
    projectId: ''
  },
  {
    id: 'invb-chk-08',
    code: 'P-08',
    title: '后评价制度执行与成果运用检查',
    procedure: '核对后评价年度计划、覆盖率、报告质量、问题整改与投资考核挂钩情况。',
    source: '《企业投资项目后评价管理办法》',
    required: true,
    projectId: ''
  },
  {
    id: 'invb-chk-09',
    code: 'P-09',
    title: '股权投资分红与退出回收核查',
    procedure: '核查参股公司治理履职、分红决议、股权估值、退出方案、进场交易与回收资金。',
    source: '国资委令第32号、第34号',
    required: true,
    projectId: 'invb-p04'
  },
  {
    id: 'invb-chk-10',
    code: 'P-10',
    title: '问题整改与责任追究跟踪',
    procedure: '建立后评价问题清单，跟踪整改证据、追责处理、制度修订与典型案例通报。',
    source: '国资委令第37号',
    required: true,
    projectId: ''
  },
  {
    id: 'invb-chk-11',
    code: 'INV-01',
    title: '商誉与长期股权投资减值测试复核（标杆专属）',
    procedure:
      '复核业绩承诺完成率、减值迹象、可收回金额估计（未来现金流量现值/公允价值减处置费用）、商誉分摊与减值计提期间，检查披露完整性。',
    source: '企业会计准则第8号——资产减值、第2号——长期股权投资',
    required: true,
    projectId: ''
  },
  {
    id: 'invb-chk-12',
    code: 'INV-02',
    title: '投后里程碑与外派履职穿透核查（标杆专属）',
    procedure:
      '将交割、工商变更、委派董事、投产、达产、分红、退出里程碑与工商/会议/银行证据逐项核对，评价外派董事高管履职与重大事项报告及时性。',
    source: '国资委令第34号、公司章程与投后管理制度',
    required: true,
    projectId: ''
  }
];

export const INV_EVIDENCE: InvEvidenceItem[] = [
  {
    id: 'invb-ev-01',
    item: '可研报告、批复及投资决策会议纪要',
    status: 'READY',
    source: '投资管理部 / 董事会办公室',
    note: '4 个项目均已归档，P1 存在时间倒签疑点'
  },
  {
    id: 'invb-ev-02',
    item: '投后年度财务报表与审计报告',
    status: 'READY',
    source: '财务部 / 年审会计师',
    note: '2023—2025 年度报告齐全'
  },
  {
    id: 'invb-ev-03',
    item: '项目现金流量台账与银行流水',
    status: 'READY',
    source: '财务部资金处',
    note: '用于 IRR/NPV/回收期复算'
  },
  {
    id: 'invb-ev-04',
    item: '竣工验收、竣工决算与转固凭证',
    status: 'MISSING',
    source: '工程管理部 / 财务部',
    note: 'P3 投产 14 个月仍有 2.4 亿元在建工程未转固，需补充决算'
  },
  {
    id: 'invb-ev-05',
    item: '里程碑证明（交割/工商/投产/达产）',
    status: 'MISSING',
    source: '法务部 / 工程管理部',
    note: 'P1/P2/P3 达产证明缺失，P4 委派董事文件缺失'
  },
  {
    id: 'invb-ev-06',
    item: '外派董事/高管委派与履职记录',
    status: 'MISSING',
    source: '集团投资部 / 董事会办公室',
    note: 'P4 未委派董事，无履职记录；其余项目需补全会前材料'
  },
  {
    id: 'invb-ev-07',
    item: '分红决议与分红银行回单',
    status: 'MISSING',
    source: '财务部 / 投资部',
    note: 'P3、P4 无分红决议；P4 仅 1,200 万元小额分红凭证待补'
  },
  {
    id: 'invb-ev-08',
    item: '商誉/长投减值测试报告与评估报告',
    status: 'MISSING',
    source: '财务部 / 评估机构',
    note: 'P4 尚未取得正式评估报告，P3 固定资产减值测算稿需复核'
  },
  {
    id: 'invb-ev-09',
    item: '业绩承诺完成情况专项审核报告',
    status: 'READY',
    source: '年审会计师',
    note: 'P4 标的 2024—2025 年承诺完成率已专项审核'
  },
  {
    id: 'invb-ev-10',
    item: '整改台账、追责处理与制度修订证据',
    status: 'MISSING',
    source: '审计整改部 / 纪检监察',
    note: 'P3 整改措施与销号证据不完整，P1 责任认定尚未闭环'
  }
];

/** 假设判定：结合方向与容差返回达成状态与偏差率 */
export function judgeAssumption(a: InvAssumption): {
  verdict: InvVerdict;
  devPct: number | null;
  gapPct: number | null;
} {
  const devPct = deviationPct(a.plan, a.actual);
  if (devPct === null) return { verdict: 'PARTIAL', devPct: null, gapPct: null };
  // 不利偏差幅度：higher 时 actual<plan 为不利；lower 时 actual>plan 为不利
  const adverse = a.direction === 'higher' ? -devPct : devPct;
  const gapPct = adverse;
  let verdict: InvVerdict = 'ACHIEVED';
  if (adverse > a.warnTol) verdict = 'MISSED';
  else if (adverse > a.goodTol) verdict = 'PARTIAL';
  return { verdict, devPct, gapPct };
}

export const INV_VERDICT_MAP: Record<InvVerdict, { label: string; type: 'success' | 'warning' | 'error' }> = {
  ACHIEVED: { label: '达成', type: 'success' },
  PARTIAL: { label: '基本达成', type: 'warning' },
  MISSED: { label: '未达成', type: 'error' }
};

export interface InvProjectMetrics {
  planIrr: number | null;
  actualIrr: number | null;
  planNpv: number;
  actualNpv: number;
  planPbStatic: number | null;
  actualPbStatic: number | null;
  planPbDynamic: number | null;
  actualPbDynamic: number | null;
}

/** 单项目可研/实际效益指标（全部由现金流确定性计算） */
export function projectMetrics(p: InvProject): InvProjectMetrics {
  return {
    planIrr: irr(p.cfsPlan),
    actualIrr: irr(p.cfsActual),
    planNpv: npv(p.baseRate, p.cfsPlan),
    actualNpv: npv(p.baseRate, p.cfsActual),
    planPbStatic: paybackStatic(p.cfsPlan),
    actualPbStatic: paybackStatic(p.cfsActual),
    planPbDynamic: paybackDynamic(p.baseRate, p.cfsPlan),
    actualPbDynamic: paybackDynamic(p.baseRate, p.cfsActual)
  };
}

export type MilestoneState = 'DONE_ON_TIME' | 'DONE_LATE' | 'OVERDUE' | 'PENDING';

export interface MilestoneStatus {
  state: MilestoneState;
  /** 实际相对计划延迟天数（已完成）；逾期未完成时为逾期天数；否则 0 */
  lagDays: number;
  label: string;
}

function parseDay(s: string): number {
  return new Date(`${s}T00:00:00`).getTime();
}

/** 里程碑状态：按期/滞后完成、逾期未完成、待执行 */
export function milestoneStatus(m: InvMilestone, now: Date = new Date()): MilestoneStatus {
  const plan = parseDay(m.planDate);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (m.actualDate) {
    const lagDays = Math.round((parseDay(m.actualDate) - plan) / 86400000);
    if (lagDays <= 0) return { state: 'DONE_ON_TIME', lagDays: 0, label: '按期完成' };
    return { state: 'DONE_LATE', lagDays, label: `滞后 ${lagDays} 天` };
  }
  if (plan < today) {
    const overdue = Math.round((today - plan) / 86400000);
    return { state: 'OVERDUE', lagDays: overdue, label: `逾期 ${overdue} 天` };
  }
  return { state: 'PENDING', lagDays: 0, label: '待执行' };
}

/** 履职加权得分（权重合计 100） */
export function dutyWeightedScore(items: InvDutyItem[]): number {
  const weight = items.reduce((s, i) => s + i.weight, 0);
  if (!weight) return 0;
  return items.reduce((s, i) => s + i.score * i.weight, 0) / weight;
}
