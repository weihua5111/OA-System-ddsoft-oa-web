/** 合同状态 */
export type ContractStatus = 'draft' | 'pending' | 'active' | 'completed' | 'archived' | 'terminated' | 'void';

/** 合同类型 */
export type ContractType = 'sale' | 'purchase' | 'service' | 'lease' | 'framework' | 'nda' | 'labor' | 'other';

/** 收付方向 */
export type PayDirection = 'receive' | 'pay';

/** 计划/记录状态 */
export type PlanStatus = 'pending' | 'partial' | 'settled' | 'overdue';
export type RecordStatus = 'success' | 'failed' | 'voided';

/** 发票状态 */
export type InvoiceStatus = 'to_issue' | 'issued' | 'verified' | 'red_flush' | 'voided';

/** 任务状态 / 风险等级 / 风险状态 / 变更类型 / 借阅状态 */
export type TaskStatus = 'todo' | 'doing' | 'done' | 'overdue';
export type RiskLevel = 'low' | 'medium' | 'high';
export type RiskStatus = 'open' | 'processing' | 'closed';
export type ChangeType = 'amount' | 'term' | 'clause' | 'party' | 'other';
export type BorrowStatus = 'shelved' | 'borrowed' | 'overdue_return';

export interface Counterparty {
  id: string;
  name: string;
  shortName: string;
  type: 'customer' | 'supplier' | 'partner';
  creditLevel: 'A' | 'B' | 'C' | 'D';
  taxNo: string;
  legalPerson: string;
  contactName: string;
  contactPhone: string;
  address: string;
  bankName: string;
  bankAccount: string;
  cooperationCount: number;
  cooperationAmount: number;
  riskFlag: boolean;
  status: 'active' | 'frozen' | 'blacklist';
  remark?: string;
}

/** 合同相对方（合同内参与方） */
export interface ContractParty {
  id: string;
  contractId: string;
  role: 'A' | 'B' | 'C' | 'guarantee';
  counterpartyId: string;
  name: string;
  contactName: string;
  contactPhone: string;
}

export interface PaymentPlan {
  id: string;
  contractId: string;
  direction: PayDirection;
  batchNo: number;
  name: string;
  ratio: number;
  amount: number;
  planDate: string;
  condition: string;
  status: PlanStatus;
  paidAmount: number;
  settledAmount?: number;
}

export interface PaymentRecord {
  id: string;
  contractId: string;
  direction: PayDirection;
  planId?: string;
  amount: number;
  payDate: string;
  method: string;
  accountName: string;
  accountNo: string;
  payer: string;
  payee: string;
  status: RecordStatus;
  remark?: string;
}

export interface Invoice {
  id: string;
  contractId: string;
  direction: PayDirection;
  type: 'vat_special' | 'vat_normal' | 'electronic' | 'other';
  invoiceNo: string;
  amount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  issueDate: string;
  status: InvoiceStatus;
  planId?: string;
  buyer?: string;
  seller?: string;
  remark?: string;
}

export interface FulfillmentTask {
  id: string;
  contractId: string;
  title: string;
  type: 'milestone' | 'delivery' | 'acceptance' | 'maintenance' | 'other';
  assignee: string;
  dueDate: string;
  status: TaskStatus;
  priority: 'high' | 'medium' | 'low';
  progress: number;
  followupCount: number;
  description?: string;
}

export interface FollowupRecord {
  id: string;
  taskId: string;
  content: string;
  operator: string;
  time: string;
}

export interface ContractChange {
  id: string;
  contractId: string;
  type: ChangeType;
  reason: string;
  beforeValue: string;
  afterValue: string;
  applyBy: string;
  applyTime: string;
  effectiveTime: string;
  supplementNo: string;
  status: 'effective' | 'draft';
}

export interface ContractRisk {
  id: string;
  contractId: string;
  title: string;
  level: RiskLevel;
  category: 'legal' | 'finance' | 'performance' | 'compliance' | 'other';
  description: string;
  impact: string;
  suggestion: string;
  status: RiskStatus;
  owner: string;
  createdAt: string;
  closedAt?: string;
}

export interface ArchiveRecord {
  id: string;
  contractId: string;
  archived: boolean;
  archiveBox: string;
  archiveTime?: string;
  borrower?: string;
  borrowTime?: string;
  expectReturnTime?: string;
  returnTime?: string;
  status: BorrowStatus;
}

export interface ContractAttachment {
  id: string;
  contractId: string;
  name: string;
  type: 'scan' | 'electronic' | 'stamp' | 'invoice_image' | 'other';
  size: number;
  uploader: string;
  uploadTime: string;
  version: number;
}

export interface ContractLog {
  id: string;
  contractId: string;
  action: string;
  operator: string;
  operatorDept: string;
  time: string;
  detail: string;
}

export interface RelatedContract {
  id: string;
  relationType: 'sub' | 'parent' | 'supplement' | 'associated';
  contractNo: string;
  name: string;
  amount: number;
  status: ContractStatus;
}

/** 合同主表 */
export interface Contract {
  id: string;
  contractNo: string;
  name: string;
  type: ContractType;
  status: ContractStatus;
  amount: number;
  currency: string;
  partyA: string;
  partyB: string;
  signDate: string;
  effectiveDate: string;
  expiryDate: string;
  owner: string;
  ownerDept: string;
  mainContent: string;
  keyClauses: string[];
  settlementClause: string;
  source: 'template' | 'manual';
  paymentAmount: number;
  receivedAmount: number;
  invoicedAmount: number;
  riskLevel: RiskLevel;
  updatedAt: string;
  totalPlanAmount?: number;
  planCount?: number;
}

export interface ContractTemplate {
  id: string;
  name: string;
  category: string;
  riskLevel: RiskLevel;
  useCount: number;
  description: string;
  sections: { title: string; content: string }[];
  updatedAt: string;
}

/* ------------------------------------------------------------------ */
/* 条款库                                                              */
/* ------------------------------------------------------------------ */

/** 条款分类 */
export type ClauseCategory =
  | 'payment'
  | 'delivery'
  | 'liability'
  | 'confidentiality'
  | 'ip'
  | 'dispute'
  | 'force_majeure'
  | 'termination'
  | 'compliance';

/** 条款属性：标准（可直接用）/ 可选（需说明理由）/ 受限（必须走审批） */
export type ClauseType = 'standard' | 'optional' | 'restricted';
export type ClauseStatus = 'enabled' | 'disabled';
/** 条款偏离度：与标准表述一致 / 轻微偏离 / 重大偏离 */
export type DeviationLevel = 'none' | 'minor' | 'major';

export interface Clause {
  id: string;
  /** 条款编码，如 PAY-001 */
  code: string;
  title: string;
  category: ClauseCategory;
  type: ClauseType;
  riskLevel: RiskLevel;
  /** 标准表述全文 */
  content: string;
  /** 适用场景 */
  scenario: string;
  /** 备选表述（可选条款的替代文本） */
  variants: string[];
  /** 被合同引用次数 */
  usageCount: number;
  status: ClauseStatus;
  owner: string;
  updatedAt: string;
  /** 关联模板 id */
  templateIds: string[];
}

/** 合同引用的条款（含偏离判定，驱动文本风险扫描） */
export interface ContractClauseRef {
  id: string;
  contractId: string;
  clauseId: string;
  code: string;
  title: string;
  category: ClauseCategory;
  content: string;
  deviation: DeviationLevel;
  /** 偏离说明，如「付款周期由 30 天改为 90 天」 */
  note?: string;
}

/** 合同文本版本 */
export interface ContractVersionSection {
  title: string;
  text: string;
}

export interface ContractVersion {
  id: string;
  contractId: string;
  /** V1.0 / V2.0 */
  version: string;
  author: string;
  createdAt: string;
  /** 版本变更摘要 */
  summary: string;
  status: 'current' | 'history';
  sections: ContractVersionSection[];
}

/** 文本比对结果行 */
export interface DiffLine {
  type: 'same' | 'add' | 'del';
  text: string;
  /** 所属章节标题 */
  section?: string;
}

/* ------------------------------------------------------------------ */
/* 签署                                                                */
/* ------------------------------------------------------------------ */

export type SignatureStatus = 'pending' | 'sent' | 'signed' | 'rejected';
export type SignatureMethod = 'seal' | 'handwrite' | 'ca';

export interface Signature {
  id: string;
  contractId: string;
  partyName: string;
  partyRole: 'A' | 'B' | 'C';
  signer: string;
  method: SignatureMethod;
  /** 签署顺序，1 为最先 */
  order: number;
  status: SignatureStatus;
  sentAt?: string;
  signedAt?: string;
}

export interface StatCardData {
  key: string;
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  trend?: number;
  trendType?: 'up' | 'down' | 'flat';
  color?: string;
}

/** 分页请求/响应 */
export interface PageQuery {
  page: number;
  pageSize: number;
  [key: string]: unknown;
}

/** 合同列表筛选条件 */
export interface ContractQuery {
  keyword?: string;
  status?: ContractStatus;
  type?: ContractType;
  direction?: PayDirection;
  counterpartyId?: string;
  owner?: string;
  department?: string;
  riskLevel?: RiskLevel;
  amountRange?: [number, number];
  signDateRange?: [string, string];
  expiryDateRange?: [string, string];
  expiringSoon?: boolean;
  overdue?: boolean;
  sortKey?: string;
  sortOrder?: 'ascend' | 'descend';
}

export interface PageResult<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiResult<T> {
  code: number;
  message: string;
  data: T;
}

/** 表格列长度约束 */
export interface ColumnWidth {
  minWidth?: number;
  width?: number;
  resizable?: boolean;
}
