/**
 * 20261225-chenweihua：内控审计子系统 V3.1（W32–W36）+ 指标×风险联动 + 穿透式监管 前端类型。
 * 约束：字段命名与规划 v3.1 API 契约对齐；数值字段一律 number，避免字符串参与求和；
 *      所有 KRI/亮灯/评级口径只在 demo/grc-store.ts 中计算，页面只展示不重算阈值。
 */
export type Light = 'GREEN' | 'YELLOW' | 'RED';
export type Severity = 'HIGH' | 'MID' | 'LOW';

/** 指标 × 风险 联动映射（W28 指标字典 ↔ W1 风险库 ↔ W1 控制库 ↔ W28-05 预警） */
export interface IndicatorRiskLink {
  id: string;
  indicatorCode: string;
  indicatorName: string;
  unit: string;
  period: string;
  value: number;
  /** 方向：HIGH_BAD 越高越差（如负债率），LOW_BAD 越低越差（如流动比率） */
  direction: 'HIGH_BAD' | 'LOW_BAD';
  /** 黄灯阈值与红灯阈值（按 direction 判定），口径来自 W28-03 规则库 */
  yellowAt: number;
  redAt: number;
  light: Light;
  linkedRiskCode: string;
  linkedRiskName: string;
  riskLevel: string;
  controlCode: string;
  controlName: string;
  orgName: string;
  owner: string;
  trend: number[];
  /** 指标反推的风险贡献分（0–100，规则计算，非模型生成） */
  riskScore: number;
  /** 预警单号；无预警为空 */
  warnTicketNo: string;
  /** 语义口径登记（spec/metric 契约号），页面只展示不解释 */
  metricContract: string;
}

/** 穿透式监管树节点 */
export interface PenetrationNode {
  id: string;
  name: string;
  level: '集团' | '板块' | '子公司' | '项目';
  orgName: string;
  riskScore: number;
  riskLevel: string;
  /** 穿透指标：资金/担保/股权/投资/采购/资产 六类穿透摘要 */
  metrics: Array<{ name: string; value: string; light: Light }>;
  issues: Array<{ id: string; title: string; severity: Severity; status: string; owner: string; due: string }>;
  children: PenetrationNode[];
}

/** 企业六维画像（R1 §1.1 / W32-01/02） */
export interface EnterpriseProfile {
  id: string;
  name: string;
  creditCode: string;
  legalPerson: string;
  regStatus: string;
  industry: string;
  regCapital: string;
  foundDate: string;
  address: string;
  intro: string;
  scope: string;
  shareholding: Array<{ holder: string; ratio: number }>;
  orgStructure: Array<{ dept: string; head: string; headcount: number }>;
  scorecard: Array<{
    year: string;
    revenue: number;
    profit: number;
    assetScale: number;
    tax: number;
    preserveRate: number;
  }>;
  overview: {
    totalAsset: number;
    totalLiability: number;
    revenue: number;
    cost: number;
    profit: number;
    netProfit: number;
    investTotal: number;
    investReturn: number;
    projects: Array<{ name: string; amount: number; region: string; industry: string }>;
  };
  checkup: { score: number; grade: string; red: number; yellow: number; green: number; concerns: string[] };
  leaders: Array<{ name: string; position: string; tags: Array<{ dim: string; tag: string; score: number }> }>;
  esg: { employment: string; tax: string; charity: string; safetyAccident: number; envPenalty: number; energy: string };
  kaleidoscope: Array<{ label: string; value: string }>;
}

/** 健康度阈值三参考（R1 p14 / EXT-03） */
export interface ThresholdRow {
  id: string;
  indicator: string;
  unit: string;
  latest: number;
  refs: Array<{ type: '监管要求' | '内部预算' | '外部对标'; value: number; source: string; effectiveFrom: string }>;
  volatilityPct: number;
  volatilityLimit: number;
  light: Light;
  note: string;
}

/** 外部风险情报事件（R1 p15 / W32-06） */
export interface IntelEvent {
  id: string;
  no: string;
  category: '监管处罚' | '法律诉讼' | '对外担保' | '债务违约' | '股权交易' | '公共危机';
  orgName: string;
  title: string;
  content: string;
  eventDate: string;
  amount: string;
  impactScore: number;
  severity: Severity;
  verifyStatus: 'PENDING' | 'VALID' | 'INVALID';
  aiSummary: string;
  aiConfidence: number;
  source: string;
  linkedRisk: string;
  /** 转预警后生成的预警单号（C06 维护态，无则为空） */
  warnTicketNo?: string;
}

/** 债务台账（R1 §1.3 / W33-01~05） */
export interface DebtItem {
  id: string;
  orgName: string;
  parentOrg: string;
  groupLevel: '集团' | '子集团' | '公司';
  debtClass: 'EXPLICIT' | 'IMPLICIT';
  category: string;
  counterparty: string;
  principal: number;
  rate: number;
  startDate: string;
  endDate: string;
  overdue: boolean;
  riskWeight: number;
  assetLiabilityRatio: number;
  penetration?: { target: string; ratio: number; warnLine: number; note: string };
}

/** 文档智能中心（R1 p27–33 / W33-07/08） */
export interface DocField {
  key: string;
  label: string;
  value: string;
  confidence: number;
  snippet: string;
  confirmed: boolean;
}
export interface DocReview {
  code: string;
  rule: string;
  level: 'MUST' | 'WARN';
  hit: boolean;
  snippet: string;
  suggestion: string;
  disposed: boolean;
}
export interface DocItem {
  id: string;
  name: string;
  docType: string;
  scene: string;
  classifiedType: string;
  classifyConfidence: number;
  status: 'PARSED' | 'CONFIRMED' | 'REJECTED';
  fields: DocField[];
  reviews: DocReview[];
}

/** 合作伙伴信用（R3 slide 20–24 / W34-01~05） */
export interface PartnerCredit {
  id: string;
  name: string;
  industry: string;
  orgScale: string;
  dims: Array<{ name: string; score: number; weight: number }>;
  totalScore: number;
  grade: string;
  validTo: string;
  limit: number;
  used: number;
  inTransit: number;
  exceeded: boolean;
  actionStatus: string;
  peers: Array<{ name: string; score: number; grade: string; similarity: number }>;
  contagion: { prob: number; migration: string; horizon: string; factors: string[] };
  reportSteps: Array<{ step: string; status: 'DONE' | 'DOING' | 'TODO' }>;
  reportType: '定期' | '触发式';
  reportPeriod: string;
}

/** 库存风险量化（R3 slide 25–30 / W34-06~08） */
export interface InventoryData {
  forecast: Array<{ month: string; p50: number; p90: number; riskIndex: number }>;
  mape: number;
  factors: Array<{
    id: string;
    name: string;
    stage: string;
    dim: '时间' | '用量' | '管理';
    value: number;
    contributionPct: number;
    sensitivity: number;
    targetMin: number;
    targetMax: number;
  }>;
  scenario: Array<{ name: string; baseline: number; shocked: number; deltaPct: number }>;
}

/** 战略—预算—投资（R3 slide 15、33–42 / W35） */
export interface EvaRun {
  period: string;
  p50: number;
  p90: number;
  range: string;
  iterations: number;
  costMs: number;
  factors: Array<{ name: string; weight: number; contributionPct: number; kri: string; threshold: string }>;
  thresholds: Array<{ name: string; value: number; unit: string; suggestion: string; approved: boolean }>;
}
export interface StrategyTarget {
  id: string;
  name: string;
  target: string;
  owner: string;
  limits: Array<{ node: string; kpi: string; limit: string; threshold: string; light: Light }>;
}
export interface InvestProject {
  id: string;
  name: string;
  stage: '决策期' | '建设期' | '运营期';
  totalInvest: number;
  npv: number;
  irr: number;
  riskLoss: number;
  adjustedValue: number;
  delayDays: number;
  progress: number;
  planProgress: number;
  riskLevel: string;
}
export interface BudgetRow {
  indicator: string;
  target: number;
  forecastP50: number;
  boundaryMin: number;
  boundaryMax: number;
  hit: '安全' | '临界' | '越界';
  evalScore: number;
  grade: string;
}

/** 平台运营（W36：报告中心 / 台账提示函 / 巡检 / 考核） */
export interface ReportRow {
  id: string;
  no: string;
  title: string;
  type: string;
  period: string;
  status: 'DRAFT' | 'REVIEW' | 'PUBLISHED';
  owner: string;
  authScope: string;
  schedule: string;
  updatedAt: string;
}
export interface LetterRow {
  id: string;
  no: string;
  targetOrg: string;
  subject: string;
  sourceType: string;
  deadline: string;
  status: 'DRAFT' | 'SENT' | 'SIGNED' | 'FEEDBACK' | 'CLOSED';
}
export interface PatrolTicket {
  id: string;
  no: string;
  ruleName: string;
  target: string;
  severity: Severity;
  status: 'OPEN' | 'ASSIGNED' | 'HANDLING' | 'VERIFIED' | 'CLOSED';
  autoClosed: boolean;
  suggestion: string;
  runAt: string;
}
export interface AppraiseRow {
  id: string;
  orgName: string;
  selfScore: number;
  superiorScore: number;
  finalScore: number;
  grade: string;
  status: 'SELF_REVIEWING' | 'SUPERIOR_REVIEWING' | 'REVIEWED' | 'PUBLISHED';
}

/** AI 解读面板输入（建议态，统一结构） */
export interface AiAdviceData {
  title: string;
  text: string;
  basis: string[];
  confidence: number;
  mode: string;
  /** 人工可执行的动作（只写入备注/草稿，不改变事实字段） */
  actionLabel?: string;
}
