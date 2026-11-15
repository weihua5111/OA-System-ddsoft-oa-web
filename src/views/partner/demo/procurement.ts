// 20261115-mavis：招标采购数据层（立项 → 方案 → 公告 → 报名 → 保证金 → 投标 → 开标 → 评标 → 定标公示 → 移交）。
// 依赖：vue、demo/store(pushToast)。被依赖：采购门户全部页面（内部作业台 + 对外网站）与采购驾驶舱指标。
// 约束：① 阈值常量（保证金 2%、履约保证金 10%、公示期 3 日、评标委员会 5 人单数且专家占比 2/3）只在本文件定义，
//       页面不得硬编码；② 状态推进只能走本文件导出的动作函数，页面不得直接改 status；
//       ③ 动作前置校验不通过一律抛错，不静默改状态；④ 种子由固定 seed 的伪随机生成，
//       保证每次刷新数据一致，且每个状态都有样本，便于评审。
// eslint 约束：禁 ++ / 嵌套三元 / 位运算；函数参数 ≤ 3；圈复杂度 ≤ 20；嵌套 ≤ 4。
import { reactive } from 'vue';
import { pushToast } from './store';

// ============================================================
// 类型
// ============================================================

/** 项目类型五分类（沿用参考站口径） */
export type ProjectCategory =
  'goods_operating' | 'service_operating' | 'goods_engineering' | 'service_engineering' | 'construction_engineering';

/** 采购方式 */
export type ProcureMethod =
  'public_tender' | 'invited_tender' | 'competitive_negotiation' | 'single_source' | 'inquiry';

/** 评标办法 */
export type EvalMethod = 'evaluated_lowest' | 'comprehensive' | 'lowest_price';

/** 项目状态：立项 → 方案 → 公告 → 报名 → 投标 → 开标 → 评标 → 定标 → 公示 → 归档（旁路：取消 / 流标） */
export type ProjectStatus =
  | 'draft'
  | 'planning'
  | 'published'
  | 'registering'
  | 'bidding'
  | 'opening'
  | 'evaluating'
  | 'awarding'
  | 'publicity'
  | 'awarded'
  | 'closed'
  | 'cancelled'
  | 'failed';

/** 公告类型（20261115-mavis：新增比价 / 竞价出售 / 询比价 / 出售中标四类信息型公告，对齐门户首页公告分类） */
export type NoticeType =
  | 'tender'
  | 'prequalification'
  | 'change'
  | 'clarification'
  | 'candidate'
  | 'result'
  | 'discard'
  | 'comparison'
  | 'sale'
  | 'inquiry'
  | 'sale_result';

/** 报名状态 */
export type RegistrationStatus = 'applied' | 'qualifying' | 'qualified' | 'rejected';

/** 保证金状态 */
export type DepositStatus = 'unpaid' | 'paid' | 'verified' | 'refunded' | 'forfeited';

/** 投标状态 */
export type BidStatus = 'draft' | 'encrypted' | 'submitted' | 'opened' | 'withdrawn' | 'rejected' | 'disqualified';

/** 评标状态 */
export type EvaluationStatus = 'committee_formed' | 'reviewing' | 'scored' | 'reported';

/** 定标与公示状态 */
export type AwardStatus = 'approving' | 'approved' | 'notified' | 'publicity' | 'objected' | 'archived';

/** 保证金缴纳方式 */
export type DepositMethod = 'cash' | 'transfer' | 'guarantee' | 'insurance';

export interface Milestone {
  key: string;
  label: string;
  at: string;
  done: boolean;
}

export interface TenderProject {
  id: string;
  code: string;
  name: string;
  category: ProjectCategory;
  method: ProcureMethod;
  /** 预算金额（万元） */
  budget: number;
  /** 招标估算价（万元），保证金上限以此为基数 */
  estimate: number;
  /** 最高限价（万元） */
  cap: number;
  status: ProjectStatus;
  orgId: string;
  orgName: string;
  planYear: number;
  owner: string;
  createdAt: string;
  description: string;
  milestones: Milestone[];
  lotIds: string[];
}

export interface TenderLot {
  id: string;
  projectId: string;
  lotNo: string;
  title: string;
  itemCount: number;
  /** 标段预算（万元） */
  budget: number;
  /** 最高限价（万元） */
  cap: number;
  evalMethod: EvalMethod;
  /** 评分权重（合计 1） */
  weights: { price: number; tech: number; commercial: number; delivery: number };
  registerDeadline: string;
  bidDeadline: string;
  status: ProjectStatus;
  winnerId?: string;
  awardAmount?: number;
}

export interface NoticeAttachment {
  name: string;
  size: string;
}

export interface TenderNotice {
  id: string;
  projectId: string;
  lotId?: string;
  type: NoticeType;
  title: string;
  body: string;
  publishAt: string;
  /** 公示截止（结果类公告用） */
  publicityUntil?: string;
  /** 报名截止（比价/出售/询比价等无标段公告自带；有标段的公告取标段 registerDeadline） */
  registerDeadline?: string;
  status: 'draft' | 'published' | 'archived';
  scope: 'public' | 'invited';
  attachments: NoticeAttachment[];
  /** 变更/澄清类公告关联的原公告 */
  relatedNoticeId?: string;
}

export interface Registration {
  id: string;
  projectId: string;
  lotId: string;
  supplierId: string;
  appliedAt: string;
  status: RegistrationStatus;
  channel: 'invited' | 'public';
  qualifyResult?: string;
  rejectReason?: string;
  documents: string[];
  depositId?: string;
}

export interface Deposit {
  id: string;
  registrationId: string;
  method: DepositMethod;
  /** 缴纳金额（万元） */
  amount: number;
  /** 相对估算价的比例（0-1），用于展示是否触顶 */
  capRatio: number;
  paidAt?: string;
  verifiedAt?: string;
  refundDueAt?: string;
  refundedAt?: string;
  /** 利息（万元） */
  interest: number;
  status: DepositStatus;
  forfeitReason?: string;
}

export interface BidClarification {
  round: number;
  question: string;
  answer?: string;
  at: string;
  deadline?: string;
}

export interface Bid {
  id: string;
  registrationId: string;
  projectId: string;
  lotId: string;
  supplierId: string;
  /** 技术标文件 */
  techFile: string;
  /** 商务标文件 */
  bizFile: string;
  encryptedAt?: string;
  submittedAt?: string;
  version: number;
  status: BidStatus;
  /** 投标报价（万元） */
  quoteAmount: number;
  clarifications: BidClarification[];
  rejectReason?: string;
}

export interface OpeningRecord {
  id: string;
  projectId: string;
  lotId: string;
  openedAt: string;
  host: string;
  records: { supplierName: string; quoteAmount: number; at: string }[];
  disqualified: { supplierName: string; reason: string }[];
}

export interface CommitteeMember {
  expertId: string;
  name: string;
  org: string;
  major: string;
  role: 'chair' | 'member';
  avoided: boolean;
  avoidReason?: string;
}

export interface EvalScore {
  expertId: string;
  bidId: string;
  price: number;
  tech: number;
  commercial: number;
  delivery: number;
  /** 按权重算出的总分 */
  total: number;
}

export interface ScoreDeviation {
  expertId: string;
  field: string;
  /** 相对均值的偏离度（0-1） */
  deviation: number;
  level: 'notice' | 'warn';
}

export interface Evaluation {
  id: string;
  projectId: string;
  lotId: string;
  method: EvalMethod;
  weights: { price: number; tech: number; commercial: number; delivery: number };
  committee: CommitteeMember[];
  scores: EvalScore[];
  deviations: ScoreDeviation[];
  report?: string;
  status: EvaluationStatus;
  /** 抽取批次与随机种子（留痕，可复现） */
  drawBatch?: string;
  drawSeed?: number;
}

export interface AwardObjection {
  at: string;
  reason: string;
  result?: string;
}

export interface Award {
  id: string;
  projectId: string;
  lotId: string;
  winnerId: string;
  supplierName: string;
  /** 中标金额（万元） */
  awardAmount: number;
  approvedBy: string;
  approvedAt: string;
  noticeId?: string;
  publicityStart?: string;
  publicityEnd?: string;
  status: AwardStatus;
  objections: AwardObjection[];
  /** 移交单：合同 / 订单草稿（只回传 id 与目标页面，不写既有模块数据） */
  handover?: { contractId?: string; orderId?: string; at: string };
}

export interface TenderSupplier {
  id: string;
  name: string;
  shortName: string;
  categories: ProjectCategory[];
  qualifications: { name: string; validTo: string }[];
  grade: 'A' | 'B' | 'C' | 'D';
  creditScore: number;
  blacklisted: boolean;
  contact: string;
  orgType: string;
}

export interface TenderExpert {
  id: string;
  name: string;
  org: string;
  major: string;
  title: string;
  status: 'active' | 'idle' | 'disabled';
  drawCount: number;
  /** 回避历史（与某供应商存在关联） */
  avoidHistory: { supplierId: string; reason: string }[];
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  result: 'success' | 'blocked';
  ip: string;
  traceId: string;
}

// ============================================================
// 字典
// ============================================================

export const projectCategoryLabel: Record<ProjectCategory, string> = {
  goods_operating: '经营货物',
  service_operating: '经营服务',
  goods_engineering: '工程货物',
  service_engineering: '工程服务',
  construction_engineering: '工程施工'
};

export const procureMethodLabel: Record<ProcureMethod, string> = {
  public_tender: '公开招标',
  invited_tender: '邀请招标',
  competitive_negotiation: '竞争性谈判',
  single_source: '单一来源',
  inquiry: '询比价'
};

export const evalMethodLabel: Record<EvalMethod, string> = {
  evaluated_lowest: '经评审的最低投标价法',
  comprehensive: '综合评分法',
  lowest_price: '最低价法'
};

export const projectStatusLabel: Record<ProjectStatus, string> = {
  draft: '草稿',
  planning: '立项待审',
  published: '已公告',
  registering: '报名中',
  bidding: '投标中',
  opening: '开标中',
  evaluating: '评标中',
  awarding: '待定标',
  publicity: '公示中',
  awarded: '已定标',
  closed: '已归档',
  cancelled: '已取消',
  failed: '已流标'
};

export const noticeTypeLabel: Record<NoticeType, string> = {
  tender: '招标公告',
  prequalification: '资格预审公告',
  change: '变更公告',
  clarification: '澄清公告',
  candidate: '中标候选人公示',
  result: '中标结果公告',
  discard: '废标公告',
  comparison: '比价公告',
  sale: '竞价出售公告',
  inquiry: '询比价公告',
  sale_result: '出售中标公告'
};

export const registrationStatusLabel: Record<RegistrationStatus, string> = {
  applied: '已报名',
  qualifying: '资格审核中',
  qualified: '资格合格',
  rejected: '资格不合格'
};

export const depositStatusLabel: Record<DepositStatus, string> = {
  unpaid: '未缴纳',
  paid: '已缴纳',
  verified: '已核验',
  refunded: '已退还',
  forfeited: '已没收'
};

export const depositMethodLabel: Record<DepositMethod, string> = {
  cash: '现金',
  transfer: '银行转账',
  guarantee: '银行保函',
  insurance: '保险保单'
};

export const bidStatusLabel: Record<BidStatus, string> = {
  draft: '编制中',
  encrypted: '已加密',
  submitted: '已递交',
  opened: '已开标',
  withdrawn: '已撤回',
  rejected: '逾期拒收',
  disqualified: '已废标'
};

export const evaluationStatusLabel: Record<EvaluationStatus, string> = {
  committee_formed: '委员会已组建',
  reviewing: '评审中',
  scored: '已打分',
  reported: '已出报告'
};

export const awardStatusLabel: Record<AwardStatus, string> = {
  approving: '待审批',
  approved: '已批准',
  notified: '已通知',
  publicity: '公示中',
  objected: '异议处理中',
  archived: '已归档'
};

export const auditResultLabel: Record<AuditEntry['result'], string> = {
  success: '成功',
  blocked: '已拦截'
};

// ============================================================
// 阈值常量（唯一来源）
// ============================================================

/** 投标保证金不得超过招标项目估算价的 2% */
export const DEPOSIT_CAP_RATIO = 0.02;
/** 履约保证金不得超过中标合同金额的 10% */
export const PERFORMANCE_BOND_RATIO = 0.1;
/** 中标候选人公示期不少于 3 日 */
export const PUBLICITY_MIN_DAYS = 3;
/** 评标委员会人数下限，且必须为单数 */
export const COMMITTEE_MIN_SIZE = 5;
/** 评标委员会中技术经济专家的最低占比 */
export const COMMITTEE_EXPERT_RATIO = 2 / 3;
/** 保证金退还时限（合同签订后 5 日） */
export const DEPOSIT_REFUND_DAYS = 5;

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'goods_operating',
  'service_operating',
  'goods_engineering',
  'service_engineering',
  'construction_engineering'
];

export const PROCURE_METHODS: ProcureMethod[] = [
  'public_tender',
  'invited_tender',
  'competitive_negotiation',
  'single_source',
  'inquiry'
];

export const EVAL_METHODS: EvalMethod[] = ['evaluated_lowest', 'comprehensive', 'lowest_price'];

// ============================================================
// 伪随机（固定 seed → 数据稳定；乘法型 LCG，避免位运算）
// ============================================================

function createRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function pick<T>(rnd: () => number, arr: T[]): T {
  const idx = Math.floor(rnd() * arr.length) % arr.length;
  return arr[idx];
}

function between(rnd: () => number, min: number, max: number): number {
  return Math.round(min + rnd() * (max - min));
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

const BASE = new Date('2026-11-15T09:00:00');

function day(offset: number, hour = 9): string {
  const d = new Date(BASE);
  d.setDate(d.getDate() + offset);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

// ============================================================
// 种子素材
// ============================================================

const ORGS = [
  { id: 'org01', name: '采购中心（一级）' },
  { id: 'org02', name: '华东区域公司' },
  { id: 'org03', name: '华南区域公司' },
  { id: 'org04', name: '装备制造事业部' },
  { id: 'org05', name: '工程服务事业部' },
  { id: 'org06', name: '物资供应分公司' }
];

const PROJECT_NAMES = [
  '年度备品备件集中采购',
  '厂区智能照明改造',
  '生产线自动化设备更新',
  '数据中心机房扩容',
  '厂区管网防腐工程',
  '年度原辅料框架招标',
  '厂区安全环保设施升级',
  '物流仓储设备采购',
  '办公终端集中采购',
  '能源计量器具采购',
  '备品备件紧急采购',
  '智能仓储系统建设',
  '厂区道路硬化施工',
  '公用工程蒸汽管网改造',
  '研发试验设备采购',
  '年度运维服务外包',
  '特种设备检验检测服务',
  '员工职业健康体检服务'
];

/** 18 个项目的状态排布：保证每个状态都有样本 */
const PROJECT_STATUS_PLAN: ProjectStatus[] = [
  'published',
  'registering',
  'bidding',
  'opening',
  'evaluating',
  'awarding',
  'publicity',
  'awarded',
  'closed',
  'draft',
  'planning',
  'failed',
  'cancelled',
  'published',
  'registering',
  'draft',
  'planning',
  'bidding'
];

const MILESTONE_PLAN = [
  { key: 'plan', label: '立项审批' },
  { key: 'notice', label: '发布公告' },
  { key: 'register', label: '报名截止' },
  { key: 'bid', label: '投标截止' },
  { key: 'open', label: '开标' },
  { key: 'evaluate', label: '评标' },
  { key: 'award', label: '定标' },
  { key: 'publicity', label: '公示结束' }
];

const SUPPLIER_NAMES = [
  '恒信机电设备有限公司',
  '中远工业物资有限公司',
  '华创智能装备有限公司',
  '东方工程材料有限公司',
  '天工精密制造有限公司',
  '博远能源设备有限公司',
  '瑞达物流服务有限公司',
  '金鼎检测技术有限公司',
  '联信工业控制有限公司',
  '海纳环保科技有限公司',
  '正方机电工程有限公司',
  '兴华劳保用品有限公司'
];

const EXPERT_NAMES = [
  '陈守拙',
  '林慕华',
  '赵文轩',
  '黄柏川',
  '周敬亭',
  '吴敬之',
  '郑允中',
  '孙怀远',
  '李慕安',
  '何宗翰',
  '马思齐',
  '高文远'
];

const MAJORS = ['机械制造', '电气工程', '材料科学', '自动化控制', '工程管理', '环境工程', '信息技术'];

const EXPERT_TITLES = ['高级工程师', '教授级高工', '工程师'];

const ITEM_WORDS = [
  '轴承组件',
  '伺服电机',
  '变频器',
  '液压站',
  'PLC 控制模块',
  '不锈钢管件',
  '环氧树脂涂料',
  '防爆灯具',
  '压力变送器',
  '电缆桥架'
];

const GRADES: TenderSupplier['grade'][] = ['A', 'B', 'C', 'D'];
const DEPOSIT_METHODS: DepositMethod[] = ['cash', 'transfer', 'guarantee', 'insurance'];
const ORG_TYPES = ['制造商', '贸易商', '服务商'];
const REJECT_REASONS = ['资质证书已过期待更新', '业绩不满足同类项目要求', '存在未闭环不良行为'];

function weightsOf(method: EvalMethod): TenderLot['weights'] {
  if (method === 'comprehensive') return { price: 0.4, tech: 0.35, commercial: 0.15, delivery: 0.1 };
  if (method === 'evaluated_lowest') return { price: 0.6, tech: 0.2, commercial: 0.1, delivery: 0.1 };
  return { price: 1, tech: 0, commercial: 0, delivery: 0 };
}

// ============================================================
// 种子构建（拆成小函数以控制圈复杂度与嵌套深度）
// ============================================================

interface SeedBundle {
  projects: TenderProject[];
  lots: TenderLot[];
  notices: TenderNotice[];
  registrations: Registration[];
  deposits: Deposit[];
  bids: Bid[];
  openings: OpeningRecord[];
  evaluations: Evaluation[];
  awards: Award[];
  suppliers: TenderSupplier[];
  experts: TenderExpert[];
  audits: AuditEntry[];
  authorizations: PartnerAuthorization[];
  stockReports: PartnerStockReport[];
  posImports: PartnerPosImport[];
  campaigns: PartnerCampaign[];
  rebateSettlements: PartnerRebateSettlement[];
  reconciliations: PartnerReconciliation[];
  dealRegs: PartnerDealReg[];
  commissions: PartnerCommission[];
  tickets: PartnerTicket[];
  trainings: PartnerTraining[];
}

// ============================================================
// 伙伴作业域（渠道商 / 生态伙伴工作台的只读投影来源）
//   这些集合服务于对外工作台：授权、库存、POS、促销、返利、对账、报备、分润、工单、培训。
//   只放工作台需要的字段，避免把伙伴主档整份复制过来（既有能力仍走既有页面）。
// ============================================================

export interface PartnerAuthorization {
  id: string;
  partnerId: string;
  no: string;
  region: string;
  status: string;
  validFrom: string;
  validTo: string;
}

export interface PartnerStockReport {
  id: string;
  partnerId: string;
  reportDate: string;
  skuCount: number;
  healthy: number;
  slowMoving: number;
}

export interface PartnerPosImport {
  id: string;
  partnerId: string;
  importDate: string;
  storeCount: number;
  amount: number;
}

export interface PartnerCampaign {
  id: string;
  partnerId: string;
  name: string;
  type: string;
  status: string;
  startAt: string;
  endAt: string;
}

export interface PartnerRebateSettlement {
  id: string;
  partnerId: string;
  period: string;
  amount: number;
  status: string;
}

export interface PartnerReconciliation {
  id: string;
  partnerId: string;
  period: string;
  amount: number;
  status: string;
}

export interface PartnerDealReg {
  id: string;
  partnerId: string;
  title: string;
  customer: string;
  createdAt: string;
  status: string;
  amount: number;
}

export interface PartnerCommission {
  id: string;
  partnerId: string;
  orderNo: string;
  amount: number;
  rate: number;
  status: string;
}

export interface PartnerTicket {
  id: string;
  partnerId: string;
  title: string;
  status: string;
  createdAt: string;
}

export interface PartnerTraining {
  id: string;
  partnerId: string;
  course: string;
  status: string;
  finishedAt: string;
}

function buildSuppliers(rnd: () => number): TenderSupplier[] {
  const list: TenderSupplier[] = [];
  for (let i = 1; i <= 40; i += 1) {
    const id = `p${String(i).padStart(3, '0')}`;
    const first = pick(rnd, PROJECT_CATEGORIES);
    const second = pick(rnd, PROJECT_CATEGORIES);
    const categories = first === second ? [first] : [first, second];
    list.push({
      id,
      name: SUPPLIER_NAMES[i - 1] ?? `供应商 ${id}`,
      shortName: `供${String(i).padStart(2, '0')}`,
      categories,
      qualifications: [
        { name: '营业执照', validTo: day(between(rnd, 60, 900)) },
        { name: '生产许可证', validTo: day(between(rnd, -20, 400)) }
      ],
      grade: pick(rnd, GRADES),
      creditScore: between(rnd, 55, 98),
      blacklisted: i % 17 === 0,
      contact: `联系人${i}`,
      orgType: pick(rnd, ORG_TYPES)
    });
  }
  return list;
}

function buildExperts(rnd: () => number, suppliers: TenderSupplier[]): TenderExpert[] {
  const list: TenderExpert[] = [];
  for (let i = 1; i <= 30; i += 1) {
    const id = `e${String(i).padStart(3, '0')}`;
    const hasConflict = i % 6 === 0;
    const avoidHistory = hasConflict
      ? [{ supplierId: suppliers[i % suppliers.length].id, reason: '与该供应商存在控股管理关系' }]
      : [];
    let status: TenderExpert['status'] = 'active';
    if (i % 13 === 0) status = 'disabled';
    else if (i % 5 === 0) status = 'idle';
    list.push({
      id,
      name: `${EXPERT_NAMES[i % EXPERT_NAMES.length]}${i > 12 ? `（${i}）` : ''}`,
      org: pick(rnd, ORGS).name,
      major: MAJORS[i % MAJORS.length],
      title: EXPERT_TITLES[i % EXPERT_TITLES.length],
      status,
      drawCount: 0,
      avoidHistory
    });
  }
  return list;
}

function buildMilestones(projectIndex: number, stage: number): Milestone[] {
  // 20261115-mavis：时间线锚定当前阶段（相邻阶段隔 4 天、当前阶段在 2 天前），
  // 让在办项目的「公告/报名/开标」节点与公告日期、截止窗口一致；失败/取消项目保留历史时间线。
  const legacy = stage < 0;
  return MILESTONE_PLAN.map((m, idx) => ({
    key: m.key,
    label: m.label,
    at: legacy ? day(projectIndex * 7 - 115 + idx * 9) : day((idx - stage) * 4 - 2),
    done: stage >= idx + 1
  }));
}

interface BuildLotCtx {
  rnd: () => number;
  project: TenderProject;
  lotIndex: number;
  lotCount: number;
  status: ProjectStatus;
}

function buildLot(ctx: BuildLotCtx): TenderLot {
  const { rnd, project, lotIndex, lotCount, status } = ctx;
  const id = `${project.id}-L${lotIndex + 1}`;
  const budget = round2(project.budget / lotCount);
  const method = pick(rnd, EVAL_METHODS);
  // 20261115-mavis：在办项目保留开放窗口 —— published/registering 可报名、bidding 可投标，
  // 其余阶段沿用历史截止，保证对外「报名 → 资格审查 → 保证金 → 递交」全链路可演示。
  const stage = stageIndex(status);
  let registerDeadline = day(-70);
  let bidDeadline = day(-55);
  if (stage === 2 || stage === 3) {
    registerDeadline = day(10);
    bidDeadline = day(24);
  } else if (stage === 4) {
    registerDeadline = day(-3);
    bidDeadline = day(10);
  }
  return {
    id,
    projectId: project.id,
    lotNo: `${project.code.slice(-2)}-${lotIndex + 1}`,
    title: `${ITEM_WORDS[(lotIndex + project.id.length) % ITEM_WORDS.length]}等 ${between(rnd, 3, 40)} 项`,
    itemCount: between(rnd, 3, 40),
    budget,
    cap: round2(budget * 1.02),
    evalMethod: method,
    weights: weightsOf(method),
    registerDeadline,
    bidDeadline,
    status
  };
}

function buildNoticesForLot(project: TenderProject, lot: TenderLot, projectIndex: number): TenderNotice[] {
  // 20261115-mavis：在办项目的公告用近期日期；未发布阶段的项目公告留草稿态，
  // 既不在对外站露出，也给内部「公告发布」动作留出可演示素材。
  const stage = stageIndex(project.status);
  const active = stage >= 2 && stage <= 4;
  const published = stage >= 2 || project.status === 'failed' || project.status === 'cancelled';
  const list: TenderNotice[] = [
    {
      id: `${lot.id}-n1`,
      projectId: project.id,
      lotId: lot.id,
      type: 'tender',
      title: `${project.name} ${lot.title} 招标公告`,
      body: `本项目已立项，标段预算 ${lot.budget} 万元，最高限价 ${lot.cap} 万元，现邀请合格供应商参与投标。`,
      publishAt: active ? day(-6) : day(-90),
      status: published ? 'published' : 'draft',
      scope: project.method === 'invited_tender' ? 'invited' : 'public',
      attachments: [
        { name: '招标文件.pdf', size: '1.8 MB' },
        { name: '技术需求书.docx', size: '420 KB' }
      ]
    }
  ];
  if (projectIndex % 3 === 0) {
    list.push({
      id: `${lot.id}-n2`,
      projectId: project.id,
      lotId: lot.id,
      type: 'change',
      title: `${project.name} 变更公告（延长报名期）`,
      body: '因需求调整，报名截止时间顺延 3 个工作日。',
      publishAt: active ? day(-2) : day(-82),
      status: published ? 'published' : 'draft',
      scope: 'public',
      attachments: [],
      relatedNoticeId: `${lot.id}-n1`
    });
  }
  if (projectIndex % 4 === 1) {
    list.push({
      id: `${lot.id}-n3`,
      projectId: project.id,
      lotId: lot.id,
      type: 'clarification',
      title: `${project.name} 澄清公告（技术参数答复）`,
      body: '针对潜在投标人提出的技术参数疑问，现统一澄清答复，澄清内容作为招标文件的组成部分。',
      publishAt: active ? day(-1) : day(-80),
      status: published ? 'published' : 'draft',
      scope: 'public',
      attachments: [{ name: '澄清答复函.pdf', size: '220 KB' }],
      relatedNoticeId: `${lot.id}-n1`
    });
  }
  return list;
}

function registrationStatusOf(stage: number, index: number): RegistrationStatus {
  if (stage < 4) {
    const early: RegistrationStatus[] = ['applied', 'qualifying', 'qualified'];
    return early[index % early.length];
  }
  const late: RegistrationStatus[] = ['qualified', 'qualified', 'qualified', 'rejected'];
  return late[index % late.length];
}

interface BuildRegistrationCtx {
  rnd: () => number;
  project: TenderProject;
  lot: TenderLot;
  supplier: TenderSupplier;
  index: number;
  stage: number;
}

function buildRegistration(ctx: BuildRegistrationCtx): Registration {
  const { rnd, project, lot, supplier, index, stage } = ctx;
  const status = registrationStatusOf(stage, index);
  const reg: Registration = {
    id: `${lot.id}-r${index + 1}`,
    projectId: project.id,
    lotId: lot.id,
    supplierId: supplier.id,
    appliedAt: stage >= 2 && stage <= 4 ? day(-between(rnd, 1, 8)) : day(-between(rnd, 72, 88)),
    status,
    channel: index === 0 ? 'invited' : 'public',
    documents: ['营业执照.pdf', '资质证书.pdf']
  };
  if (status === 'qualified') reg.qualifyResult = '资质齐全，符合品类准入要求';
  if (status === 'rejected') reg.rejectReason = pick(rnd, REJECT_REASONS);
  return reg;
}

function buildDeposit(rnd: () => number, reg: Registration, estimate: number): Deposit {
  const capAmount = round2(estimate * DEPOSIT_CAP_RATIO);
  const amount = round2(capAmount * (0.5 + rnd() * 0.5));
  const dep: Deposit = {
    id: `${reg.id}-d`,
    registrationId: reg.id,
    method: pick(rnd, DEPOSIT_METHODS),
    amount,
    capRatio: Number((amount / estimate).toFixed(4)),
    interest: 0,
    status: 'unpaid'
  };
  if (reg.status === 'qualified') {
    // 20261115-mavis：保证金节点由报名时间推导；近期报名不产生「已退还」（退还发生在定标后）。
    const appliedAt = new Date(reg.appliedAt).getTime();
    const recent = Date.now() - appliedAt < 30 * 86400000;
    const paidStatuses: DepositStatus[] = recent ? ['paid', 'verified'] : ['paid', 'verified', 'refunded'];
    dep.status = pick(rnd, paidStatuses);
    dep.paidAt = new Date(appliedAt + 86400000).toISOString();
    if (dep.status !== 'paid') dep.verifiedAt = new Date(appliedAt + 3 * 86400000).toISOString();
    if (dep.status === 'refunded') {
      dep.refundDueAt = day(-40);
      dep.refundedAt = day(-between(rnd, 38, 42));
      dep.interest = Number((dep.amount * 0.0005).toFixed(4));
    }
  }
  return dep;
}

interface BuildBidCtx {
  rnd: () => number;
  project: TenderProject;
  lot: TenderLot;
  reg: Registration;
  stage: number;
}

function buildBid(ctx: BuildBidCtx): Bid {
  const { rnd, project, lot, reg, stage } = ctx;
  let status: BidStatus = 'encrypted';
  if (stage >= 5) {
    status = 'opened';
  } else {
    status = pick(rnd, ['encrypted', 'submitted'] as BidStatus[]);
  }
  // 20261115-mavis：在办项目的投标时间贴近报名节点，历史项目沿用旧时间线。
  const recent = stage >= 2 && stage <= 4;
  const bid: Bid = {
    id: `${reg.id}-b`,
    registrationId: reg.id,
    projectId: project.id,
    lotId: lot.id,
    supplierId: reg.supplierId,
    techFile: '技术标文件_v1.pdf',
    bizFile: '商务标文件_v1.pdf',
    encryptedAt: recent ? day(-between(rnd, 1, 6)) : day(-between(rnd, 56, 66)),
    version: between(rnd, 1, 3),
    status,
    quoteAmount: round2(lot.cap * (0.82 + rnd() * 0.16)),
    clarifications: []
  };
  if (status !== 'encrypted') bid.submittedAt = recent ? day(-between(rnd, 1, 4)) : day(-between(rnd, 56, 60));
  return bid;
}

interface BuildOpeningCtx {
  project: TenderProject;
  lot: TenderLot;
  bids: Bid[];
  suppliers: TenderSupplier[];
}

function buildOpening(ctx: BuildOpeningCtx): OpeningRecord {
  const { project, lot, bids, suppliers } = ctx;
  // 20261115-mavis：开标中的项目开标就在昨天，其余阶段沿用历史开标时间。
  const openedAt = stageIndex(project.status) === 5 ? day(-1) : day(-54);
  const lotBids = bids.filter(b => b.lotId === lot.id);
  const records = lotBids.map(b => {
    const supplier = suppliers.find(s => s.id === b.supplierId);
    return {
      supplierName: supplier ? supplier.name : b.supplierId,
      quoteAmount: b.quoteAmount,
      at: openedAt
    };
  });
  const disqualified =
    lotBids.length > 3
      ? [{ supplierName: records[0] ? records[0].supplierName : '', reason: '未按要求提供加密保函' }]
      : [];
  return {
    id: `${lot.id}-o`,
    projectId: project.id,
    lotId: lot.id,
    openedAt,
    host: '开标人 A',
    records,
    disqualified
  };
}

function buildCommittee(experts: TenderExpert[], size: number, supplierIds: string[]): CommitteeMember[] {
  const committee: CommitteeMember[] = [];
  for (let i = 0; i < size; i += 1) {
    const expert = experts[i % experts.length];
    const conflict = expert.avoidHistory.find(h => supplierIds.includes(h.supplierId));
    committee.push({
      expertId: expert.id,
      name: expert.name,
      org: expert.org,
      major: expert.major,
      role: i === 0 ? 'chair' : 'member',
      avoided: Boolean(conflict),
      avoidReason: conflict ? conflict.reason : undefined
    });
  }
  return committee;
}

interface BuildScoresCtx {
  rnd: () => number;
  committee: CommitteeMember[];
  lotBids: Bid[];
  lot: TenderLot;
}

function buildScores(ctx: BuildScoresCtx): EvalScore[] {
  const { rnd, committee, lotBids, lot } = ctx;
  const scores: EvalScore[] = [];
  committee.forEach(member => {
    lotBids.forEach(b => {
      const price = between(rnd, 60, 100);
      const tech = between(rnd, 55, 98);
      const commercial = between(rnd, 60, 98);
      const delivery = between(rnd, 60, 96);
      const total = round2(
        price * lot.weights.price +
          tech * lot.weights.tech +
          commercial * lot.weights.commercial +
          delivery * lot.weights.delivery
      );
      scores.push({ expertId: member.expertId, bidId: b.id, price, tech, commercial, delivery, total });
    });
  });
  return scores;
}

function buildDeviations(scores: EvalScore[]): ScoreDeviation[] {
  const deviations: ScoreDeviation[] = [];
  if (scores.length < 5) return deviations;
  const avg = scores.reduce((s, x) => s + x.total, 0) / scores.length;
  scores.forEach(sc => {
    const deviation = avg ? Math.abs(sc.total - avg) / avg : 0;
    if (deviation > 0.08) {
      deviations.push({
        expertId: sc.expertId,
        field: 'total',
        deviation: Number(deviation.toFixed(3)),
        level: deviation > 0.15 ? 'warn' : 'notice'
      });
    }
  });
  return deviations;
}

interface BuildEvaluationCtx {
  rnd: () => number;
  project: TenderProject;
  lot: TenderLot;
  bids: Bid[];
  experts: TenderExpert[];
  /** 种子构建阶段 pdb 尚未初始化，供应商名必须从局部数组取，不能走 supplierName() */
  suppliers: TenderSupplier[];
  stage: number;
}

function buildEvaluation(ctx: BuildEvaluationCtx): Evaluation {
  const { rnd, project, lot, bids, experts, suppliers, stage } = ctx;
  const size = 5 + between(rnd, 0, 2) * 2;
  const lotBids = bids.filter(b => b.lotId === lot.id);
  const supplierIds = lotBids.map(b => b.supplierId);
  const committee = buildCommittee(experts, size, supplierIds);
  const scores = buildScores({ rnd, committee, lotBids, lot });
  const evaluation: Evaluation = {
    id: `${lot.id}-e`,
    projectId: project.id,
    lotId: lot.id,
    method: lot.evalMethod,
    weights: lot.weights,
    committee,
    scores,
    deviations: buildDeviations(scores),
    status: stage >= 7 ? 'reported' : 'scored',
    drawBatch: `DR-${project.code}-${lot.lotNo}`,
    drawSeed: 20261115 + project.id.length + lot.lotNo.length
  };
  if (evaluation.status === 'reported') {
    const best = [...scores].sort((a, b) => b.total - a.total)[0];
    const bestBid = best ? lotBids.find(b => b.id === best.bidId) : undefined;
    const bestSupplier = bestBid ? suppliers.find(s => s.id === bestBid.supplierId) : undefined;
    let bestName = '';
    if (bestSupplier) {
      bestName = bestSupplier.name;
    } else if (bestBid) {
      bestName = bestBid.supplierId;
    }
    evaluation.report = `本标段共 ${lotBids.length} 份有效投标文件，评标委员会 ${size} 人，推荐第 1 候选人：${bestName}，得分 ${
      best ? best.total : 0
    }。`;
  }
  return evaluation;
}

interface BuildAwardCtx {
  project: TenderProject;
  lot: TenderLot;
  bids: Bid[];
  suppliers: TenderSupplier[];
  stage: number;
}

function buildAward(ctx: BuildAwardCtx): Award | undefined {
  const { project, lot, bids, suppliers, stage } = ctx;
  const lotBids = bids.filter(b => b.lotId === lot.id);
  const winner = lotBids[0];
  if (!winner) return undefined;
  const supplier = suppliers.find(s => s.id === winner.supplierId);
  const objection = stage >= 9 && project.id.endsWith('8');
  let status: AwardStatus = 'publicity';
  if (stage >= 9) {
    status = objection ? 'objected' : 'archived';
  }
  // 20261115-mavis：公示中的定标用实时窗口（昨天起、PUBLICITY_MIN_DAYS 天），
  // 对外站「公示剩余天数」与异议受理才有可演示样本；已归档的沿用历史日期。
  const startOffset = status === 'publicity' ? -1 : -44;
  const objections: AwardObjection[] = [];
  if (objection) objections.push({ at: day(startOffset + 1), reason: '对评审结果有异议，申请复核。' });
  const award: Award = {
    id: `${lot.id}-a`,
    projectId: project.id,
    lotId: lot.id,
    winnerId: winner.supplierId,
    supplierName: supplier ? supplier.name : winner.supplierId,
    awardAmount: winner.quoteAmount,
    approvedBy: '审批人 L',
    approvedAt: day(startOffset - 1),
    publicityStart: day(startOffset),
    publicityEnd: day(startOffset + PUBLICITY_MIN_DAYS),
    status,
    objections
  };
  lot.winnerId = winner.supplierId;
  lot.awardAmount = winner.quoteAmount;
  return award;
}

function buildCandidateNotice(project: TenderProject, lot: TenderLot, award: Award): TenderNotice {
  return {
    id: `${lot.id}-n3`,
    projectId: project.id,
    lotId: lot.id,
    type: 'candidate',
    title: `${project.name} ${lot.title} 中标候选人公示`,
    body: `第一中标候选人：${award.supplierName}，投标报价 ${award.awardAmount} 万元，公示期 ${PUBLICITY_MIN_DAYS} 日。`,
    publishAt: award.publicityStart ?? day(-44),
    publicityUntil: award.publicityEnd ?? day(-44 + PUBLICITY_MIN_DAYS),
    status: 'published',
    scope: 'public',
    attachments: []
  };
}

interface BuildProjectCtx {
  rnd: () => number;
  projectIndex: number;
  suppliers: TenderSupplier[];
  experts: TenderExpert[];
  bundle: SeedBundle;
}

function buildProject(ctx: BuildProjectCtx): TenderProject {
  const { rnd, projectIndex, suppliers, experts, bundle } = ctx;
  const org = ORGS[projectIndex % ORGS.length];
  const budget = between(rnd, 120, 9800);
  const status = PROJECT_STATUS_PLAN[projectIndex];
  const stage = stageIndex(status);
  const project: TenderProject = {
    id: `pr${String(projectIndex + 1).padStart(3, '0')}`,
    code: `ZB2026${String(projectIndex + 1).padStart(4, '0')}`,
    name: `${PROJECT_NAMES[projectIndex % PROJECT_NAMES.length]}（${projectIndex + 1}）`,
    category: PROJECT_CATEGORIES[projectIndex % PROJECT_CATEGORIES.length],
    method: pick(rnd, PROCURE_METHODS),
    budget,
    estimate: round2(budget * 1.05),
    cap: round2(budget * 1.02),
    status,
    orgId: org.id,
    orgName: org.name,
    planYear: 2026,
    owner: `采购员 ${String.fromCharCode(65 + (projectIndex % 6))}`,
    createdAt: day(projectIndex * 7 - 120),
    description: `${org.name}立项项目，预算 ${budget} 万元。`,
    milestones: buildMilestones(projectIndex, stage),
    lotIds: []
  };

  const lotCount = between(rnd, 1, 4);
  for (let lotIndex = 0; lotIndex < lotCount; lotIndex += 1) {
    const lot = buildLot({ rnd, project, lotIndex, lotCount, status });
    bundle.lots.push(lot);
    project.lotIds.push(lot.id);
    bundle.notices.push(...buildNoticesForLot(project, lot, projectIndex));
    buildLotParticipants({ rnd, project, lot, suppliers, stage, bundle });
    if (stage >= 5) bundle.openings.push(buildOpening({ project, lot, bids: bundle.bids, suppliers }));
    if (stage >= 6) {
      bundle.evaluations.push(buildEvaluation({ rnd, project, lot, bids: bundle.bids, experts, suppliers, stage }));
    }
    if (stage >= 8) {
      const award = buildAward({ project, lot, bids: bundle.bids, suppliers, stage });
      if (award) {
        bundle.awards.push(award);
        bundle.notices.push(buildCandidateNotice(project, lot, award));
      }
    }
  }
  return project;
}

interface BuildParticipantsCtx {
  rnd: () => number;
  project: TenderProject;
  lot: TenderLot;
  suppliers: TenderSupplier[];
  stage: number;
  bundle: SeedBundle;
}

function buildLotParticipants(ctx: BuildParticipantsCtx): void {
  const { rnd, project, lot, suppliers, stage, bundle } = ctx;
  const regCount = between(rnd, 2, 6);
  for (let regIndex = 0; regIndex < regCount; regIndex += 1) {
    const supplier = suppliers[between(rnd, 0, suppliers.length - 1)];
    const reg = buildRegistration({ rnd, project, lot, supplier, index: regIndex, stage });
    const dep = buildDeposit(rnd, reg, project.estimate);
    reg.depositId = dep.id;
    bundle.registrations.push(reg);
    bundle.deposits.push(dep);
    if (reg.status === 'qualified') bundle.bids.push(buildBid({ rnd, project, lot, reg, stage }));
  }
}

function buildAudits(rnd: () => number, count: number): AuditEntry[] {
  const audits: AuditEntry[] = [];
  for (let i = 0; i < count; i += 1) {
    audits.push({
      id: `au${String(i + 1).padStart(4, '0')}`,
      at: day(-between(rnd, 0, 120), between(rnd, 8, 18)),
      actor: `采购员 ${String.fromCharCode(65 + (i % 6))}`,
      role: 'buyer',
      action: '流程留痕',
      target: `pr${String((i % 18) + 1).padStart(3, '0')}`,
      result: 'success',
      ip: `10.${between(rnd, 0, 255)}.${between(rnd, 0, 255)}.${between(rnd, 1, 254)}`,
      traceId: `tr-${String(i + 1).padStart(6, '0')}`
    });
  }
  return audits;
}

const OPS_SEED_COUNT = 24;

const AUTH_STATUS = ['生效中', '待审批', '已到期'];
const CAMPAIGN_TYPE = ['联合促销', '返利活动', '陈列补贴'];
const CAMPAIGN_STATUS = ['进行中', '待审批', '已结束'];
const DEAL_STATUS = ['报备中', '保护中', '已成交'];
const COMMISSION_STATUS = ['pending', 'settled'];
const TICKET_STATUS = ['open', 'closed'];
const TRAINING_STATUS = ['completed', 'pending'];
const SETTLE_STATUS = ['pending', 'settled'];

/** 伙伴作业域种子：渠道商与生态伙伴工作台要展示的授权/库存/POS/促销/返利/对账/报备/分润/工单/培训 */
function buildPartnerOps(
  rnd: () => number,
  suppliers: TenderSupplier[]
): Pick<
  SeedBundle,
  | 'authorizations'
  | 'stockReports'
  | 'posImports'
  | 'campaigns'
  | 'rebateSettlements'
  | 'reconciliations'
  | 'dealRegs'
  | 'commissions'
  | 'tickets'
  | 'trainings'
> {
  const partners = suppliers.slice(0, OPS_SEED_COUNT);
  const authorizations: PartnerAuthorization[] = [];
  const stockReports: PartnerStockReport[] = [];
  const posImports: PartnerPosImport[] = [];
  const campaigns: PartnerCampaign[] = [];
  const rebateSettlements: PartnerRebateSettlement[] = [];
  const reconciliations: PartnerReconciliation[] = [];
  const dealRegs: PartnerDealReg[] = [];
  const commissions: PartnerCommission[] = [];
  const tickets: PartnerTicket[] = [];
  const trainings: PartnerTraining[] = [];

  partners.forEach((partner, idx) => {
    const n = idx + 1;
    authorizations.push({
      id: `pa${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      no: `AUTH-2026-${String(n).padStart(4, '0')}`,
      region: ['华东', '华北', '华南', '西南'][idx % 4],
      status: AUTH_STATUS[idx % AUTH_STATUS.length],
      validFrom: '2026-01-01',
      validTo: '2026-12-31'
    });
    stockReports.push({
      id: `ps${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      reportDate: `2026-11-${String((idx % 28) + 1).padStart(2, '0')}`,
      skuCount: 40 + Math.floor(rnd() * 160),
      healthy: 60 + Math.floor(rnd() * 30),
      slowMoving: 5 + Math.floor(rnd() * 20)
    });
    posImports.push({
      id: `pp${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      importDate: `2026-11-${String((idx % 28) + 1).padStart(2, '0')}`,
      storeCount: 3 + Math.floor(rnd() * 25),
      amount: Math.round(rnd() * 800000 + 20000)
    });
    campaigns.push({
      id: `pc${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      name: `${partner.name} 季度联合促销`,
      type: CAMPAIGN_TYPE[idx % CAMPAIGN_TYPE.length],
      status: CAMPAIGN_STATUS[idx % CAMPAIGN_STATUS.length],
      startAt: '2026-10-01',
      endAt: '2026-12-31'
    });
    rebateSettlements.push({
      id: `pr${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      period: '2026-Q3',
      amount: Math.round(rnd() * 300000 + 5000),
      status: SETTLE_STATUS[idx % SETTLE_STATUS.length]
    });
    reconciliations.push({
      id: `pf${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      period: '2026-10',
      amount: Math.round(rnd() * 500000 + 10000),
      status: SETTLE_STATUS[(idx + 1) % SETTLE_STATUS.length]
    });
    dealRegs.push({
      id: `pd${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      title: `${partner.name} 报备商机`,
      customer: ['中建八局', '国网江苏', '宝武钢铁', '中石化炼化'][idx % 4],
      createdAt: `2026-11-${String((idx % 27) + 1).padStart(2, '0')}`,
      status: DEAL_STATUS[idx % DEAL_STATUS.length],
      amount: Math.round(rnd() * 900000 + 30000)
    });
    commissions.push({
      id: `pm${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      orderNo: `SO2026${String(n).padStart(4, '0')}`,
      amount: Math.round(rnd() * 200000 + 5000),
      rate: 1 + Math.floor(rnd() * 5),
      status: COMMISSION_STATUS[idx % COMMISSION_STATUS.length]
    });
    tickets.push({
      id: `pt${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      title: ['合同条款咨询', '订单交付异常', '发票开具', '授权范围变更'][idx % 4],
      status: TICKET_STATUS[idx % TICKET_STATUS.length],
      createdAt: `2026-11-${String((idx % 26) + 1).padStart(2, '0')}`
    });
    trainings.push({
      id: `pu${String(n).padStart(3, '0')}`,
      partnerId: partner.id,
      course: ['采购合规基础', '招标流程规范', '结算对账实操'][idx % 3],
      status: TRAINING_STATUS[idx % TRAINING_STATUS.length],
      finishedAt: idx % TRAINING_STATUS.length === 0 ? `2026-09-${String((idx % 27) + 1).padStart(2, '0')}` : ''
    });
  });

  return {
    authorizations,
    stockReports,
    posImports,
    campaigns,
    rebateSettlements,
    reconciliations,
    dealRegs,
    commissions,
    tickets,
    trainings
  };
}

/** 门户信息型公告（比价 / 竞价出售 / 询比价 / 出售中标 / 中标结果）。
 *  20261115-mavis：对齐参考门户首页的公告分类。全部挂靠在既有项目下（辅助材料比价、剩余物资出售等），
 *  不新增项目实体；无标段的公告自带 registerDeadline，供对外「报名截至时间」列展示。 */
function buildInfoNotices(bundle: SeedBundle): TenderNotice[] {
  const list: TenderNotice[] = [];
  const projects = bundle.projects;
  const projectAt = (i: number): TenderProject => projects[(i * 5 + 2) % projects.length];

  const comparisonSubjects = ['通用办公耗材', '劳保用品', 'IT 周边配件', '保洁用品', '打印耗材', '五金工具'];
  comparisonSubjects.forEach((subject, i) => {
    const project = projectAt(i);
    list.push({
      id: `info-cmp-${i + 1}`,
      projectId: project.id,
      type: 'comparison',
      title: `${subject}比价采购公告（${project.code} 辅助批次）`,
      body: '本批次采用比价方式采购，邀请不少于 3 家合格供应商一次性报出不可更改的价格，按符合采购需求、质量和服务相等且报价最低的原则确定成交供应商。',
      publishAt: day(-(i + 1)),
      registerDeadline: day(10 - i, 17),
      status: 'published',
      scope: 'public',
      attachments: [{ name: '比价采购文件.pdf', size: '860 KB' }]
    });
  });

  const saleSubjects = ['闲置办公家具', '退役 IT 设备', '剩余金属材料', '二手作业车辆', '闲置仓储货架'];
  saleSubjects.forEach((subject, i) => {
    const project = projectAt(i + 1);
    list.push({
      id: `info-sale-${i + 1}`,
      projectId: project.id,
      type: 'sale',
      title: `${subject}竞价出售公告（${project.code}）`,
      body: '该批物资按现状竞价出售，意向竞买人可预约现场看样，报名并缴纳竞买保证金后参与竞价，价高者得。',
      publishAt: day(-(i + 2)),
      registerDeadline: day(8 - i, 17),
      status: 'published',
      scope: 'public',
      attachments: [{ name: '出售清单与看样安排.pdf', size: '540 KB' }]
    });
  });

  const inquirySubjects = ['零星维修材料', '应急办公用品', '小型检测服务', '绿植租摆服务', '零星印刷服务'];
  inquirySubjects.forEach((subject, i) => {
    const project = projectAt(i + 2);
    list.push({
      id: `info-inq-${i + 1}`,
      projectId: project.id,
      type: 'inquiry',
      title: `${subject}询比价采购公告（${project.code}）`,
      body: '本批次采用询比价方式采购，向不少于 3 家供应商发出询价通知，按报价最低且满足需求的原则确定成交供应商。',
      publishAt: day(-(i + 3)),
      registerDeadline: day(7 - i, 17),
      status: 'published',
      scope: 'public',
      attachments: [{ name: '询价通知书.pdf', size: '380 KB' }]
    });
  });

  saleSubjects.slice(0, 4).forEach((subject, i) => {
    const project = projectAt(i + 3);
    const winner = bundle.suppliers[(i * 7 + 3) % bundle.suppliers.length];
    list.push({
      id: `info-sres-${i + 1}`,
      projectId: project.id,
      type: 'sale_result',
      title: `${subject}竞价出售成交结果公告（${project.code}）`,
      body: `本次竞价出售由 ${winner.name} 竞得，成交结果自本公告发布之日起生效，请竞得人按约定时限办理交割与结算手续。`,
      publishAt: day(-(i + 4)),
      status: 'published',
      scope: 'public',
      attachments: [{ name: '成交确认书.pdf', size: '260 KB' }]
    });
  });

  const settled = bundle.awards.filter(a => a.status === 'archived');
  const awardSource = (settled.length >= 4 ? settled : bundle.awards).slice(0, 4);
  awardSource.forEach((award, i) => {
    const project = projects.find(p => p.id === award.projectId);
    const lot = bundle.lots.find(l => l.id === award.lotId);
    if (!project || !lot) return;
    list.push({
      id: `info-res-${i + 1}`,
      projectId: project.id,
      lotId: lot.id,
      type: 'result',
      title: `${project.name} ${lot.title} 中标结果公告`,
      body: `公示期满无异议，确定 ${award.supplierName} 为中标人，中标金额 ${award.awardAmount} 万元，请按招标文件约定签订合同。`,
      publishAt: day(-(i + 2)),
      status: 'published',
      scope: 'public',
      attachments: [{ name: '中标通知书.pdf', size: '310 KB' }],
      relatedNoticeId: `${lot.id}-n1`
    });
  });

  return list;
}

function buildSeed(): SeedBundle {
  const rnd = createRng(20261115);
  const suppliers = buildSuppliers(rnd);
  const experts = buildExperts(rnd, suppliers);
  const bundle: SeedBundle = {
    projects: [],
    lots: [],
    notices: [],
    registrations: [],
    deposits: [],
    bids: [],
    openings: [],
    evaluations: [],
    awards: [],
    suppliers,
    experts,
    audits: [],
    ...buildPartnerOps(rnd, suppliers)
  };
  for (let i = 0; i < 18; i += 1) {
    bundle.projects.push(buildProject({ rnd, projectIndex: i, suppliers, experts, bundle }));
  }
  bundle.notices.push(...buildInfoNotices(bundle));
  bundle.audits = buildAudits(rnd, 120);
  return bundle;
}

const seed = buildSeed();

export const pdb = reactive({
  projects: seed.projects,
  lots: seed.lots,
  notices: seed.notices,
  registrations: seed.registrations,
  deposits: seed.deposits,
  bids: seed.bids,
  openings: seed.openings,
  evaluations: seed.evaluations,
  awards: seed.awards,
  suppliers: seed.suppliers,
  experts: seed.experts,
  audits: seed.audits,
  authorizations: seed.authorizations,
  stockReports: seed.stockReports,
  posImports: seed.posImports,
  campaigns: seed.campaigns,
  rebateSettlements: seed.rebateSettlements,
  reconciliations: seed.reconciliations,
  dealRegs: seed.dealRegs,
  commissions: seed.commissions,
  tickets: seed.tickets,
  trainings: seed.trainings
});

export function resetProcurement(): void {
  const fresh = buildSeed();
  Object.assign(pdb, fresh);
}

// ============================================================
// 查询工具
// ============================================================

let auditSeq = 120;

function audit(entry: {
  actor: string;
  role: string;
  action: string;
  target: string;
  result: AuditEntry['result'];
}): void {
  auditSeq += 1;
  pdb.audits.push({
    id: `au${String(auditSeq).padStart(4, '0')}`,
    at: new Date().toISOString(),
    actor: entry.actor,
    role: entry.role,
    action: entry.action,
    target: entry.target,
    result: entry.result,
    ip: '10.0.0.1',
    traceId: `tr-${String(auditSeq).padStart(6, '0')}`
  });
}

function fail(message: string, context: { actor: string; role: string; action: string; target: string }): never {
  audit({ ...context, result: 'blocked' });
  pushToast('error', message);
  throw new Error(message);
}

export function projectOf(id: string): TenderProject | undefined {
  return pdb.projects.find(p => p.id === id);
}

export function lotOf(id: string): TenderLot | undefined {
  return pdb.lots.find(l => l.id === id);
}

export function lotsOf(projectId: string): TenderLot[] {
  return pdb.lots.filter(l => l.projectId === projectId);
}

export function noticesOf(projectId: string): TenderNotice[] {
  return pdb.notices.filter(n => n.projectId === projectId);
}

export function registrationsOf(lotId: string): Registration[] {
  return pdb.registrations.filter(r => r.lotId === lotId);
}

export function bidsOf(lotId: string): Bid[] {
  return pdb.bids.filter(b => b.lotId === lotId);
}

export function depositOf(registrationId: string): Deposit | undefined {
  return pdb.deposits.find(d => d.registrationId === registrationId);
}

export function evaluationOf(lotId: string): Evaluation | undefined {
  return pdb.evaluations.find(e => e.lotId === lotId);
}

export function awardOf(lotId: string): Award | undefined {
  return pdb.awards.find(a => a.lotId === lotId);
}

export function supplierOf(id: string): TenderSupplier | undefined {
  return pdb.suppliers.find(s => s.id === id);
}

export function expertOf(id: string): TenderExpert | undefined {
  return pdb.experts.find(e => e.id === id);
}

export function supplierName(id: string): string {
  const supplier = supplierOf(id);
  return supplier ? supplier.name : id;
}

export function expertsOfEvaluation(id: string): CommitteeMember[] {
  const evaluation = evaluationOf(id);
  return evaluation ? evaluation.committee : [];
}

/** 项目当前阶段在主流程中的序号（用于时间轴与流转统计） */
export function stageIndex(status: ProjectStatus): number {
  const flow: ProjectStatus[] = [
    'draft',
    'planning',
    'published',
    'registering',
    'bidding',
    'opening',
    'evaluating',
    'awarding',
    'publicity',
    'awarded',
    'closed'
  ];
  return flow.indexOf(status);
}

/** 待办聚合：按角色给出最该被看见的未完成项数量 */
export function pendingActionsOf(role: string): number {
  if (role === 'buyer' || role === 'agent') {
    const notices = pdb.notices.filter(n => n.status === 'draft').length;
    const registrations = pdb.registrations.filter(r => r.status === 'applied' || r.status === 'qualifying').length;
    const evaluations = pdb.evaluations.filter(e => e.status === 'committee_formed' || e.status === 'reviewing').length;
    const awards = pdb.awards.filter(a => a.status === 'approving').length;
    return notices + registrations + evaluations + awards;
  }
  if (role === 'supervisor') {
    return pdb.awards.filter(a => a.status === 'objected').length + pdb.audits.length;
  }
  if (role === 'expert' || role === 'judge') {
    return pdb.evaluations.filter(e => e.status !== 'reported').length;
  }
  return 0;
}

// ============================================================
// 动作（带前置校验；校验失败抛错并提示，不静默改状态）
// ============================================================

export interface ActorOption {
  actor?: string;
}

/** 发布公告：草稿 → 已发布；候选公示类自动设置公示期 */
export function publishNotice(noticeId: string, option?: ActorOption): TenderNotice {
  const actor = option && option.actor ? option.actor : '采购员';
  const notice = pdb.notices.find(n => n.id === noticeId);
  if (!notice) fail('公告不存在', { actor, role: 'buyer', action: '发布公告', target: noticeId });
  if (notice.status !== 'draft') {
    fail('只有草稿状态的公告可以发布', { actor, role: 'buyer', action: '发布公告', target: noticeId });
  }
  notice.status = 'published';
  notice.publishAt = new Date().toISOString();
  if (notice.type === 'candidate') notice.publicityUntil = day(PUBLICITY_MIN_DAYS);
  audit({ actor, role: 'buyer', action: '发布公告', target: noticeId, result: 'success' });
  pushToast('success', '公告已发布');
  return notice;
}

/** 资格通过后补建投标草稿（与种子口径一致：合格报名必有投标记录），已有则不重复创建 */
function ensureBidDraft(reg: Registration): void {
  if (pdb.bids.some(b => b.registrationId === reg.id)) return;
  pdb.bids.push({
    id: `${reg.id}-b`,
    registrationId: reg.id,
    projectId: reg.projectId,
    lotId: reg.lotId,
    supplierId: reg.supplierId,
    techFile: '',
    bizFile: '',
    version: 0,
    status: 'draft',
    quoteAmount: 0,
    clarifications: []
  });
}

/** 对外报名：品类准入 + 黑名单 + 报名截止校验，成功后生成报名与保证金待缴记录 */
export function applyForLot(lotId: string, supplierId: string, option?: ActorOption): Registration {
  const actor = option && option.actor ? option.actor : '供应商';
  const ctx = { actor, role: 'supplier', action: '报名', target: lotId };
  const lot = lotOf(lotId);
  if (!lot) fail('标段不存在', ctx);
  const project = projectOf(lot.projectId);
  if (!project) fail('项目数据不完整', ctx);
  const supplier = supplierOf(supplierId);
  if (!supplier) fail('供应商不存在', ctx);
  if (supplier.blacklisted) fail('该供应商在风险黑名单内，不能报名', ctx);
  if (!supplier.categories.includes(project.category)) fail('不覆盖该项目的品类准入范围', ctx);
  if (new Date(lot.registerDeadline).getTime() < Date.now()) fail('已过报名截止时间，不能报名', ctx);
  if (pdb.registrations.some(r => r.lotId === lotId && r.supplierId === supplierId)) {
    fail('已报名该标段，请勿重复提交', ctx);
  }
  const seq = pdb.registrations.filter(r => r.lotId === lotId).length + 1;
  const reg: Registration = {
    id: `${lotId}-r${seq}`,
    projectId: project.id,
    lotId,
    supplierId,
    appliedAt: new Date().toISOString(),
    status: 'applied',
    channel: 'public',
    documents: ['营业执照.pdf', '资质证书.pdf']
  };
  const dep: Deposit = {
    id: `${reg.id}-d`,
    registrationId: reg.id,
    method: 'transfer',
    amount: 0,
    capRatio: 0,
    interest: 0,
    status: 'unpaid'
  };
  reg.depositId = dep.id;
  pdb.registrations.push(reg);
  pdb.deposits.push(dep);
  audit({ ...ctx, result: 'success' });
  pushToast('success', '报名已提交，等待资格审查');
  return reg;
}

export interface QualifyOption extends ActorOption {
  reason?: string;
}

/** 资格预审：不通过必须写明理由 */
export function qualifyRegistration(id: string, passed: boolean, option?: QualifyOption): Registration {
  const actor = option && option.actor ? option.actor : '采购员';
  const reason = option ? option.reason : undefined;
  const reg = pdb.registrations.find(r => r.id === id);
  if (!reg) fail('报名记录不存在', { actor, role: 'buyer', action: '资格审查', target: id });
  if (!passed && !reason) {
    fail('资格不通过必须写明理由', { actor, role: 'buyer', action: '资格审查', target: id });
  }
  if (passed) {
    reg.status = 'qualified';
    reg.qualifyResult = reason ?? '资质齐全，符合品类准入要求';
    reg.rejectReason = undefined;
    ensureBidDraft(reg);
  } else {
    reg.status = 'rejected';
    reg.rejectReason = reason;
    reg.qualifyResult = undefined;
  }
  audit({ actor, role: 'buyer', action: '资格审查', target: id, result: 'success' });
  pushToast('success', passed ? '资格审核通过' : '已标记为资格不合格');
  return reg;
}

export interface DepositInput {
  method: DepositMethod;
  /** 缴纳金额（万元） */
  amount: number;
  paidAt: string;
}

/** 保证金登记：金额不得超过项目估算价的 2% */
export function registerDeposit(registrationId: string, input: DepositInput, option?: ActorOption): Deposit {
  const actor = option && option.actor ? option.actor : '供应商';
  const reg = pdb.registrations.find(r => r.id === registrationId);
  if (!reg) fail('报名记录不存在', { actor, role: 'supplier', action: '缴纳保证金', target: registrationId });
  const project = projectOf(reg.projectId);
  if (!project) fail('项目数据不完整', { actor, role: 'supplier', action: '缴纳保证金', target: registrationId });
  const capAmount = project.estimate * DEPOSIT_CAP_RATIO;
  if (input.amount <= 0) {
    fail('保证金金额必须大于 0', { actor, role: 'supplier', action: '缴纳保证金', target: registrationId });
  }
  if (input.amount > capAmount + 0.0001) {
    fail(`保证金不得超过项目估算价的 ${DEPOSIT_CAP_RATIO * 100}%（上限 ${capAmount.toFixed(2)} 万元）`, {
      actor,
      role: 'supplier',
      action: '缴纳保证金',
      target: registrationId
    });
  }
  const dep = depositOf(registrationId);
  if (!dep) fail('该报名未生成保证金记录', { actor, role: 'supplier', action: '缴纳保证金', target: registrationId });
  dep.method = input.method;
  dep.amount = round2(input.amount);
  dep.capRatio = Number((dep.amount / project.estimate).toFixed(4));
  dep.paidAt = input.paidAt;
  dep.status = 'paid';
  audit({ actor, role: 'supplier', action: '缴纳保证金', target: registrationId, result: 'success' });
  pushToast('success', '保证金缴纳成功');
  return dep;
}

/** 保证金退还：计算利息并记录退还时间 */
export function refundDeposit(depositId: string, option?: ActorOption): Deposit {
  const actor = option && option.actor ? option.actor : '采购员';
  const dep = pdb.deposits.find(d => d.id === depositId);
  if (!dep) fail('保证金记录不存在', { actor, role: 'buyer', action: '退还保证金', target: depositId });
  if (dep.status === 'refunded') {
    fail('该保证金已退还', { actor, role: 'buyer', action: '退还保证金', target: depositId });
  }
  if (dep.status !== 'verified') {
    fail('只有已核验的保证金可以退还', { actor, role: 'buyer', action: '退还保证金', target: depositId });
  }
  dep.refundedAt = new Date().toISOString();
  dep.interest = Number((dep.amount * 0.0005).toFixed(4));
  dep.status = 'refunded';
  audit({ actor, role: 'buyer', action: '退还保证金', target: depositId, result: 'success' });
  pushToast('success', '保证金已退还');
  return dep;
}

export interface BidSubmitInput {
  techFile: string;
  bizFile: string;
  quoteAmount: number;
}

/** 投标递交：投标截止前才允许，截止后一律拒收 */
export function submitBid(bidId: string, input: BidSubmitInput, option?: ActorOption): Bid {
  const actor = option && option.actor ? option.actor : '供应商';
  const bid = pdb.bids.find(b => b.id === bidId);
  if (!bid) fail('投标记录不存在', { actor, role: 'supplier', action: '递交投标', target: bidId });
  const lot = lotOf(bid.lotId);
  if (!lot) fail('标段数据不完整', { actor, role: 'supplier', action: '递交投标', target: bidId });
  if (new Date(lot.bidDeadline).getTime() < Date.now()) {
    bid.status = 'rejected';
    bid.rejectReason = `已过投标截止时间（${lot.bidDeadline}），系统拒收`;
    audit({ actor, role: 'supplier', action: '递交投标', target: bidId, result: 'blocked' });
    pushToast('error', '已过投标截止时间，递交被拒收');
    throw new Error('已过投标截止时间');
  }
  if (bid.status === 'withdrawn' || bid.status === 'rejected') {
    fail('当前投标状态不允许递交', { actor, role: 'supplier', action: '递交投标', target: bidId });
  }
  bid.techFile = input.techFile;
  bid.bizFile = input.bizFile;
  bid.quoteAmount = round2(input.quoteAmount);
  bid.encryptedAt = new Date().toISOString();
  bid.submittedAt = new Date().toISOString();
  bid.version += 1;
  bid.status = 'submitted';
  audit({ actor, role: 'supplier', action: '递交投标', target: bidId, result: 'success' });
  pushToast('success', '投标文件已递交');
  return bid;
}

/** 撤回投标：仅截止前允许 */
export function withdrawBid(bidId: string, option?: ActorOption): Bid {
  const actor = option && option.actor ? option.actor : '供应商';
  const bid = pdb.bids.find(b => b.id === bidId);
  if (!bid) fail('投标记录不存在', { actor, role: 'supplier', action: '撤回投标', target: bidId });
  const lot = lotOf(bid.lotId);
  if (!lot) fail('标段数据不完整', { actor, role: 'supplier', action: '撤回投标', target: bidId });
  if (new Date(lot.bidDeadline).getTime() < Date.now()) {
    fail('已过投标截止时间，不能撤回', { actor, role: 'supplier', action: '撤回投标', target: bidId });
  }
  bid.status = 'withdrawn';
  audit({ actor, role: 'supplier', action: '撤回投标', target: bidId, result: 'success' });
  pushToast('success', '投标已撤回');
  return bid;
}

/** 开标：生成唱标记录并推进项目状态 */
export function openLot(lotId: string, option?: ActorOption): OpeningRecord {
  const actor = option && option.actor ? option.actor : '开标人';
  const lot = lotOf(lotId);
  if (!lot) fail('标段不存在', { actor, role: 'buyer', action: '开标', target: lotId });
  const existing = pdb.openings.find(o => o.lotId === lotId);
  if (existing) fail('该标段已开标', { actor, role: 'buyer', action: '开标', target: lotId });
  const lotBids = bidsOf(lotId).filter(b => b.status === 'submitted' || b.status === 'opened');
  const record: OpeningRecord = {
    id: `${lotId}-o`,
    projectId: lot.projectId,
    lotId,
    openedAt: new Date().toISOString(),
    host: actor,
    records: lotBids.map(b => ({
      supplierName: supplierName(b.supplierId),
      quoteAmount: b.quoteAmount,
      at: new Date().toISOString()
    })),
    disqualified: []
  };
  pdb.openings.push(record);
  lotBids.forEach(b => {
    b.status = 'opened';
  });
  lot.status = 'opening';
  const project = projectOf(lot.projectId);
  if (project) project.status = 'opening';
  audit({ actor, role: 'buyer', action: '开标', target: lotId, result: 'success' });
  pushToast('success', '开标完成，已生成唱标记录');
  return record;
}

export interface DrawOption extends ActorOption {
  seed?: number;
}

/** 评标委员会抽取：奇数且不少于 5 人，专业匹配 + 回避剔除 + 人数校验 */
export function drawExperts(lotId: string, count: number, option?: DrawOption): Evaluation {
  const actor = option && option.actor ? option.actor : '采购员';
  const seedValue = option && option.seed ? option.seed : 20261115;
  const lot = lotOf(lotId);
  if (!lot) fail('标段不存在', { actor, role: 'buyer', action: '抽取专家', target: lotId });
  if (count % 2 === 0) {
    fail('评标委员会人数必须为单数', { actor, role: 'buyer', action: '抽取专家', target: lotId });
  }
  if (count < COMMITTEE_MIN_SIZE) {
    fail(`评标委员会人数不得少于 ${COMMITTEE_MIN_SIZE} 人`, {
      actor,
      role: 'buyer',
      action: '抽取专家',
      target: lotId
    });
  }
  const evaluation = evaluationOf(lotId);
  if (!evaluation) {
    fail('该标段尚未创建评标记录', { actor, role: 'buyer', action: '抽取专家', target: lotId });
  }
  if (evaluation.committee.length > 0) {
    fail('该标段已组建评标委员会', { actor, role: 'buyer', action: '抽取专家', target: lotId });
  }
  const pool = pdb.experts.filter(e => e.status !== 'disabled');
  if (pool.length < count) {
    fail('专家库人数不足，无法抽取', { actor, role: 'buyer', action: '抽取专家', target: lotId });
  }

  const rnd = createRng(seedValue);
  const shuffled = [...pool].sort(() => rnd() - 0.5);
  const supplierIds = bidsOf(lotId).map(b => b.supplierId);
  // 命中回避规则的专家直接排除，不进入候选池（避免在循环里 continue）
  const candidates = shuffled.filter(expert => !expert.avoidHistory.some(h => supplierIds.includes(h.supplierId)));
  const avoidedCount = shuffled.length - candidates.length;
  const committee: CommitteeMember[] = [];
  const limit = Math.min(count, candidates.length);
  for (let i = 0; i < limit; i += 1) {
    const expert = candidates[i];
    committee.push({
      expertId: expert.id,
      name: expert.name,
      org: expert.org,
      major: expert.major,
      role: committee.length === 0 ? 'chair' : 'member',
      avoided: false
    });
    expert.drawCount += 1;
  }
  if (committee.length !== count) {
    fail(`按专业与回避规则仅能抽到 ${committee.length} 人，无法组成 ${count} 人委员会`, {
      actor,
      role: 'buyer',
      action: '抽取专家',
      target: lotId
    });
  }

  evaluation.committee = committee;
  evaluation.drawSeed = seedValue;
  evaluation.drawBatch = `DR-${lotId}-${seedValue}`;
  evaluation.status = 'committee_formed';
  lot.status = 'evaluating';
  const project = projectOf(lot.projectId);
  if (project) project.status = 'evaluating';
  audit({ actor, role: 'buyer', action: '抽取专家', target: lotId, result: 'success' });
  pushToast('success', `已抽取 ${count} 名专家${avoidedCount ? `，回避 ${avoidedCount} 人` : ''}`);
  return evaluation;
}

export interface ScoreInput {
  expertId: string;
  bidId: string;
  price: number;
  tech: number;
  commercial: number;
  delivery: number;
}

/** 专家打分：按评标办法权重算总分，并记录偏离度 */
export function submitScore(evaluationId: string, input: ScoreInput, option?: ActorOption): EvalScore {
  const actor = option && option.actor ? option.actor : '专家';
  const evaluation = pdb.evaluations.find(e => e.id === evaluationId);
  if (!evaluation) fail('评标记录不存在', { actor, role: 'expert', action: '评审打分', target: evaluationId });
  const member = evaluation.committee.find(c => c.expertId === input.expertId);
  if (!member) {
    fail('您不在本标段的评标委员会中', { actor, role: 'expert', action: '评审打分', target: evaluationId });
  }
  if (evaluation.status === 'reported') {
    fail('评标报告已出具，不能再打分', { actor, role: 'expert', action: '评审打分', target: evaluationId });
  }
  const total = round2(
    input.price * evaluation.weights.price +
      input.tech * evaluation.weights.tech +
      input.commercial * evaluation.weights.commercial +
      input.delivery * evaluation.weights.delivery
  );
  const score: EvalScore = { ...input, total };
  const existing = evaluation.scores.find(s => s.expertId === input.expertId && s.bidId === input.bidId);
  if (existing) Object.assign(existing, score);
  else evaluation.scores.push(score);

  evaluation.status = 'scored';
  const avg = evaluation.scores.reduce((s, x) => s + x.total, 0) / evaluation.scores.length;
  const deviation = avg ? Math.abs(total - avg) / avg : 0;
  const dev = evaluation.deviations.find(d => d.expertId === input.expertId);
  if (deviation > 0.08) {
    const level: ScoreDeviation['level'] = deviation > 0.15 ? 'warn' : 'notice';
    const value = Number(deviation.toFixed(3));
    if (dev) {
      dev.deviation = value;
      dev.level = level;
    } else {
      evaluation.deviations.push({ expertId: input.expertId, field: 'total', deviation: value, level });
    }
  }
  audit({ actor, role: 'expert', action: '评审打分', target: evaluationId, result: 'success' });
  pushToast('success', '评分已提交');
  return score;
}

/** 出具评标报告：所有评委完成打分后才允许 */
export function reportEvaluation(evaluationId: string, option?: ActorOption): Evaluation {
  const actor = option && option.actor ? option.actor : '评标委员会';
  const evaluation = pdb.evaluations.find(e => e.id === evaluationId);
  if (!evaluation) fail('评标记录不存在', { actor, role: 'buyer', action: '出具报告', target: evaluationId });
  const lot = lotOf(evaluation.lotId);
  if (!lot) fail('标段数据不完整', { actor, role: 'buyer', action: '出具报告', target: evaluationId });
  const lotBids = bidsOf(evaluation.lotId);
  const unfinished = evaluation.committee.some(member =>
    lotBids.some(b => !evaluation.scores.some(s => s.expertId === member.expertId && s.bidId === b.id))
  );
  if (unfinished) {
    fail('仍有评委未完成打分，不能出具报告', { actor, role: 'buyer', action: '出具报告', target: evaluationId });
  }
  const best = [...evaluation.scores].sort((a, b) => b.total - a.total)[0];
  const bestBid = best ? lotBids.find(b => b.id === best.bidId) : undefined;
  evaluation.report = `本标段共 ${lotBids.length} 份有效投标文件，评标委员会 ${evaluation.committee.length} 人，推荐第 1 候选人${
    bestBid ? `：${supplierName(bestBid.supplierId)}` : ''
  }，得分 ${best ? best.total : 0}。`;
  evaluation.status = 'reported';
  lot.status = 'awarding';
  const project = projectOf(evaluation.projectId);
  if (project) project.status = 'awarding';
  audit({ actor, role: 'buyer', action: '出具报告', target: evaluationId, result: 'success' });
  pushToast('success', '评标报告已出具');
  return evaluation;
}

export interface AwardInput {
  winnerId: string;
  /** 中标金额（万元） */
  amount: number;
}

/** 定标：必须已有评标报告 */
export function awardLot(lotId: string, input: AwardInput, option?: ActorOption): Award {
  const actor = option && option.actor ? option.actor : '审批人 L';
  const lot = lotOf(lotId);
  if (!lot) fail('标段不存在', { actor, role: 'buyer', action: '定标', target: lotId });
  const evaluation = evaluationOf(lotId);
  if (!evaluation || evaluation.status !== 'reported') {
    fail('评标报告未出具，不能定标', { actor, role: 'buyer', action: '定标', target: lotId });
  }
  if (input.amount <= 0) {
    fail('中标金额必须大于 0', { actor, role: 'buyer', action: '定标', target: lotId });
  }
  const award: Award = {
    id: `${lotId}-a`,
    projectId: lot.projectId,
    lotId,
    winnerId: input.winnerId,
    supplierName: supplierName(input.winnerId),
    awardAmount: round2(input.amount),
    approvedBy: actor,
    approvedAt: new Date().toISOString(),
    publicityStart: new Date().toISOString(),
    publicityEnd: day(PUBLICITY_MIN_DAYS),
    status: 'publicity',
    objections: []
  };
  const old = awardOf(lotId);
  if (old) Object.assign(old, award);
  else pdb.awards.push(award);

  lot.winnerId = input.winnerId;
  lot.awardAmount = award.awardAmount;
  lot.status = 'publicity';
  const project = projectOf(lot.projectId);
  if (project) project.status = 'publicity';
  audit({ actor, role: 'buyer', action: '定标', target: lotId, result: 'success' });
  pushToast('success', `已定标，公示期 ${PUBLICITY_MIN_DAYS} 日`);
  return award;
}

/** 异议受理 */
export function objectAward(awardId: string, reason: string, option?: ActorOption): Award {
  const actor = option && option.actor ? option.actor : '监督';
  const award = pdb.awards.find(a => a.id === awardId);
  if (!award) fail('定标记录不存在', { actor, role: 'supervisor', action: '异议受理', target: awardId });
  if (!reason) fail('异议必须写明理由', { actor, role: 'supervisor', action: '异议受理', target: awardId });
  award.objections.push({ at: new Date().toISOString(), reason });
  award.status = 'objected';
  audit({ actor, role: 'supervisor', action: '异议受理', target: awardId, result: 'success' });
  pushToast('success', '异议已受理');
  return award;
}

/** 公示期满归档 */
export function archivePublicity(awardId: string, option?: ActorOption): Award {
  const actor = option && option.actor ? option.actor : '采购员';
  const award = pdb.awards.find(a => a.id === awardId);
  if (!award) fail('定标记录不存在', { actor, role: 'buyer', action: '公示归档', target: awardId });
  if (award.status === 'objected') {
    fail('存在未处理的异议，不能归档', { actor, role: 'buyer', action: '公示归档', target: awardId });
  }
  award.status = 'archived';
  const lot = lotOf(award.lotId);
  if (lot) lot.status = 'awarded';
  const project = projectOf(award.projectId);
  if (project) project.status = 'awarded';
  audit({ actor, role: 'buyer', action: '公示归档', target: awardId, result: 'success' });
  pushToast('success', '公示已归档');
  return award;
}

/** 移交合同草稿（只回传 id 与目标页面，不写既有模块数据） */
export function handoverToContract(lotId: string, option?: ActorOption): Award {
  const actor = option && option.actor ? option.actor : '采购员';
  const award = pdb.awards.find(a => a.lotId === lotId);
  if (!award) fail('定标记录不存在', { actor, role: 'buyer', action: '移交合同', target: lotId });
  if (!award.handover) award.handover = { at: new Date().toISOString() };
  award.handover.contractId = `HT-${lotId}-01`;
  award.status = 'archived';
  audit({ actor, role: 'buyer', action: '移交合同', target: lotId, result: 'success' });
  pushToast('success', '已生成合同草稿，可跳转合同管理继续');
  return award;
}

/** 移交订单草稿 */
export function handoverToOrder(lotId: string, option?: ActorOption): Award {
  const actor = option && option.actor ? option.actor : '采购员';
  const award = pdb.awards.find(a => a.lotId === lotId);
  if (!award) fail('定标记录不存在', { actor, role: 'buyer', action: '移交订单', target: lotId });
  if (!award.handover) award.handover = { at: new Date().toISOString() };
  award.handover.orderId = `PO-${lotId}-01`;
  audit({ actor, role: 'buyer', action: '移交订单', target: lotId, result: 'success' });
  pushToast('success', '已生成订单草稿，可跳转采购订单履约继续');
  return award;
}
