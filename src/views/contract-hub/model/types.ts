/**
 * 合同中心领域模型
 *
 * 依赖：无（纯类型）
 * 被依赖：adapters、workbench、后续台账/详情/主数据页面
 * 约束：ContractVM 是前端唯一合同视图模型，页面不直接消费后端 DTO；
 *       后端 Number 会被 Jackson 序列化成字符串，金额/ID 在适配层转成 number。
 */

/** 合同主状态（状态主线，标记不占据主状态） */
export type ContractStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVING'
  | 'REJECTED'
  | 'APPROVED'
  | 'SIGNING'
  | 'EXECUTING'
  | 'SUSPENDED'
  | 'COMPLETED'
  | 'TERMINATED'
  | 'ARCHIVED'
  | 'VOID';

/** 不进入统计分母的终态/前置态 */
export type ExcludedStatus = 'DRAFT' | 'VOID';

/** 合同标记：与状态分离，进入风险/关注清单但不污染状态统计 */
export type ContractMark = 'changed' | 'overdue' | 'risky' | 'disputed' | 'blocked';

/** 合同类型 */
export type ContractType = 'PURCHASE' | 'SALES' | 'SERVICE' | 'LEASE' | 'ENGINEERING' | 'FRAMEWORK' | 'LABOR' | 'OTHER';

/** 组织层级（集团 → 板块 → 子公司 → 部门） */
export interface OrgNode {
  id: string;
  name: string;
  shortName: string;
  level: 'group' | 'sector' | 'company' | 'dept';
  parentId?: string;
}

/** 相对方（集团主数据，合同通过 ID 引用，不存自由文本甲乙方） */
export interface PartyVM {
  id: string;
  name: string;
  type: 'supplier' | 'customer' | 'both';
  level: 'strategic' | 'important' | 'normal' | 'watch';
  creditLevel: 'AAA' | 'AA' | 'A' | 'B' | 'C';
  blacklisted: boolean;
  contact?: string;
}

/** 合同视图模型 */
export interface ContractVM {
  id: string;
  contractNo: string;
  name: string;
  type: ContractType;
  status: ContractStatus;
  /** 签约主体（法人） */
  signEntity: string;
  /** 相对方 ID 列表（甲方/乙方/其他方通过 rel 角色区分） */
  partyIds: string[];
  /** 主相对方名称（冗余展示字段，由 partyIds 解析，不入库） */
  partyName: string;
  amount: number;
  receivedAmount: number;
  paidAmount: number;
  /** 履约进度 0-100 */
  progress: number;
  principalId: string;
  principalName: string;
  deptId: string;
  orgId: string;
  signDate: string;
  startDate: string;
  endDate: string;
  marks: ContractMark[];
  createdAt: string;
  updatedAt: string;
  version: number;
}

/** 合同查询条件（列表/看板/日历共用，可序列化进 URL） */
export interface ContractQuery {
  keyword?: string;
  status?: ContractStatus[];
  type?: ContractType[];
  orgId?: string;
  partyId?: string;
  principalId?: string;
  amountMin?: number;
  amountMax?: number;
  dateFrom?: string;
  dateTo?: string;
  marks?: ContractMark[];
  overdueOnly?: boolean;
}

/** 视图布局 */
export type ViewLayout = 'list' | 'board' | 'calendar';

/** 用户视图（查询的皮肤；切布局不丢查询） */
export interface ContractView {
  name: string;
  layout: ViewLayout;
  query: ContractQuery;
  groupBy?: 'status' | 'type' | 'org' | 'principal' | null;
  sort?: { field: string; dir: 'asc' | 'desc' }[];
  fields?: string[];
  density?: 'compact' | 'standard' | 'comfortable';
}

/** 工作台指标（副指标均可核对，禁止无来源增幅） */
export interface WorkbenchStats {
  total: number;
  executing: number;
  draft: number;
  pendingApproval: number;
  expiring30: number;
  overdue: number;
  riskCount: number;
  monthAmount: number;
  yearAmount: number;
  avgAmount: number;
}

/** 待办项（工作台右栏，必须可点进详情） */
export interface TodoItem {
  id: string;
  contractId: string;
  contractNo: string;
  contractName: string;
  category: 'approval' | 'payment' | 'expiry' | 'acceptance' | 'risk';
  title: string;
  dueDate: string;
  severity: 'high' | 'medium' | 'low';
}

/** 风险预警项 */
export interface RiskAlert {
  id: string;
  /** 仅单合同预警才有值；汇总预警为空 */
  contractId?: string;
  label: string;
  count: number;
  /** 占全部合同的百分比，用于风险条填充 */
  percent: number;
  severity: 'danger' | 'warning' | 'info';
}

/** 抓取值（按状态/类型/组织聚合，供筛选器显示命中数） */
export interface Facet {
  key: string;
  label: string;
  count: number;
}

/* ===== 详情分区与主数据的子对象 =====
 * 这些是"一份合同的完整档案"所需的结构。放在同一模型文件而非各页面内，
 * 是为了让演示数据与未来后端接口共用同一份契约，避免补数时各写一套字段。 */

/** 收付款计划节点 */
export interface PaymentPlan {
  id: string;
  seq: number;
  direction: 'receive' | 'pay';
  name: string;
  ratio: number;
  amount: number;
  dueDate: string;
  condition: string;
  status: 'pending' | 'partial' | 'done' | 'overdue';
  receivedAmount: number;
  paidAmount: number;
}

/** 收付款流水 */
export interface PaymentRecord {
  id: string;
  direction: 'receive' | 'pay';
  amount: number;
  date: string;
  method: string;
  reference: string;
}

/** 发票 */
export interface Invoice {
  id: string;
  direction: 'receive' | 'pay';
  code: string;
  no: string;
  type: string;
  amount: number;
  taxRate: number;
  date: string;
  verifyStatus: 'pending' | 'verified' | 'invalid';
}

/** 结算单 */
export interface Settlement {
  id: string;
  no: string;
  amount: number;
  date: string;
  status: 'draft' | 'confirming' | 'done';
  note: string;
}

/** 里程碑 */
export interface Milestone {
  id: string;
  name: string;
  weight: number;
  progress: number;
  planStart: string;
  planEnd: string;
  actualEnd: string;
  status: 'pending' | 'doing' | 'done' | 'delayed';
}

/** 交付物与验收 */
export interface Deliverable {
  id: string;
  name: string;
  milestoneId: string;
  submitDate: string;
  acceptance: 'pending' | 'accepted' | 'rejected';
  acceptanceDate: string;
  note: string;
}

/** 变更单（字段级 diff） */
export interface ChangeOrder {
  id: string;
  no: string;
  changeType: 'amount' | 'term' | 'party' | 'clause' | 'subject';
  field: string;
  before: string;
  after: string;
  amountDelta: number;
  reason: string;
  date: string;
  status: 'draft' | 'approved' | 'rejected';
}

/** 风险登记 */
export interface RiskRecord {
  id: string;
  title: string;
  category: string;
  level: 'high' | 'medium' | 'low';
  probability: number;
  impact: number;
  riskValue: number;
  owner: string;
  response: string;
  status: 'open' | 'tracking' | 'closed';
  foundDate: string;
}

/** 纠纷案件 */
export interface Dispute {
  id: string;
  caseNo: string;
  disputeType: string;
  amount: number;
  stage: 'notice' | 'negotiation' | 'arbitration' | 'litigation';
  opponent: string;
  lawyer: string;
  openDate: string;
  note: string;
}

/** 归档信息 */
export interface ArchiveInfo {
  archiveNo: string;
  method: 'electronic' | 'physical' | 'both';
  location: string;
  archiveDate: string;
  keeper: string;
  retention: string;
}

/** 借阅记录 */
export interface BorrowRecord {
  id: string;
  borrower: string;
  borrowDate: string;
  dueDate: string;
  returnDate: string;
  status: 'borrowed' | 'returned' | 'overdue';
}

/** 用印记录（线下签署配套，非电子签章） */
export interface StampUsage {
  id: string;
  sealName: string;
  useDate: string;
  copies: number;
  purpose: string;
  registrant: string;
}

/** 签署方登记（线下签署，非电子签） */
export interface Signatory {
  id: string;
  partyName: string;
  role: '甲方' | '乙方' | '丙方' | '丁方';
  signer: string;
  signDate: string;
  method: string;
}

/** 附件 */
export interface Attachment {
  id: string;
  name: string;
  category: string;
  size: string;
  uploader: string;
  uploadDate: string;
}

/** 操作动态与审计日志（同一时间轴，审计条目带字段 diff） */
export interface Activity {
  id: string;
  date: string;
  actor: string;
  action: string;
  detail: string;
  field?: string;
  before?: string;
  after?: string;
  /** 是否为敏感字段变更（进入审计页签） */
  audited?: boolean;
}

/** 合同相对方关系：甲乙方等角色指向集团主数据 */
export interface ContractPartyRel {
  partyId: string;
  role: '甲方' | '乙方' | '丙方' | '丁方';
}

/** 合同完整档案：主对象 + 全部子对象，详情 7 分区的唯一数据来源 */
export interface ContractDetail extends ContractVM {
  partyRels: ContractPartyRel[];
  paymentPlans: PaymentPlan[];
  payments: PaymentRecord[];
  invoices: Invoice[];
  settlements: Settlement[];
  milestones: Milestone[];
  deliverables: Deliverable[];
  changes: ChangeOrder[];
  risks: RiskRecord[];
  disputes: Dispute[];
  archive: ArchiveInfo | null;
  borrows: BorrowRecord[];
  stamps: StampUsage[];
  signatories: Signatory[];
  attachments: Attachment[];
  activities: Activity[];
  warrantyMonths: number;
}

/** 范本（集团主数据） */
export interface Template {
  id: string;
  name: string;
  category: string;
  version: string;
  usageCount: number;
  owner: string;
  updatedAt: string;
  status: 'active' | 'draft' | 'archived';
}

/** 条款（带风险等级） */
export interface Clause {
  id: string;
  title: string;
  category: string;
  riskLevel: 'high' | 'medium' | 'low';
  text: string;
}

/** 印章台账 */
export interface Seal {
  id: string;
  name: string;
  type: string;
  keeper: string;
  status: 'active' | 'sealed';
  usageCount: number;
}

/** 相对方资质证照 */
export interface Qualification {
  id: string;
  partyId: string;
  name: string;
  no: string;
  expireDate: string;
  status: 'valid' | 'expiring' | 'expired';
}

/** 相对方信用变动记录 */
export interface CreditRecord {
  id: string;
  partyId: string;
  from: string;
  to: string;
  date: string;
  reason: string;
}

/** 预警规则 */
export interface WarningRule {
  id: string;
  name: string;
  trigger: string;
  condition: string;
  action: string;
  enabled: boolean;
}
