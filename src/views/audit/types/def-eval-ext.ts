/**
 * 20261225-chenweihua：W1 后半 缺陷认定 / 内控评价报告 / 外部审计协同 前端类型。
 * 与契约 docs/audit/contracts/w1-deficiency-eval-external.md 字段一一对应；演示内存库与后台接口共用同一套形状。
 */
import type { PageData } from '../types';

// ---------------- 枚举字典 ----------------

/** 缺陷等级 */
export type DefLevel = 'MAJOR' | 'IMPORTANT' | 'GENERAL';
/** 缺陷来源 */
export type DefSource = 'TEST' | 'CSA' | 'EXTERNAL' | 'MANUAL';
/** 缺陷状态 */
export type DefStatus = 'DRAFT' | 'CERTIFIED' | 'RECTIFYING' | 'CLOSED' | 'ESCALATED';
/** 缺陷审批状态 */
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
/** 整改措施状态 */
export type ActionStatus = 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'VERIFIED';
/** 报告状态 */
export type ReportStatus = 'DRAFT' | 'REVIEWING' | 'REVIEWED' | 'ISSUED' | 'REVISED';
/** 评价结论 */
export type EvalConclusion = 'VALID' | 'INVALID' | 'NA';
/** 外审授权状态 */
export type AccessStatus = 'ACTIVE' | 'EXPIRED' | 'REVOKED';
/** 外审发现状态 */
export type FindingStatus = 'OPEN' | 'RECTIFYING' | 'RESOLVED' | 'CLOSED';
/** 转台账状态 */
export type ToIssueStatus = 'NONE' | 'PENDING' | 'ISSUED';
/** 发现来源 */
export type FindingSourceType = 'EXTERNAL_AUDIT' | 'REGULATOR' | 'REVIEW';

// ---------------- 缺陷台账 ----------------

/** 缺陷主档（契约 1.1） */
export interface Deficiency {
  id: string;
  orgId?: string | null;
  orgName?: string | null;
  code: string;
  title: string;
  level: DefLevel | string;
  source: DefSource | string;
  sourceRefId?: string | null;
  sourceRefType?: string | null;
  controlId?: string | null;
  controlName?: string | null;
  riskId?: string | null;
  riskName?: string | null;
  period?: string | null;
  cause?: string | null;
  consequence?: string | null;
  basis?: string | null;
  impactAmount?: number | null;
  natureScore?: number | null;
  likelihoodScore?: number | null;
  gradeScore?: number | null;
  gradeEvidenceJson?: string | null;
  status: DefStatus | string;
  reviewStatus?: ReviewStatus | string;
  ownerId?: string | null;
  ownerName?: string | null;
  ownerDept?: string | null;
  deadline?: string | null;
  isOverdue: number;
  isEscalated: number;
  reportId?: string | null;
  certifiedAt?: string | null;
  certifiedBy?: string | null;
  closedAt?: string | null;
  remark?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  updatedBy?: string | null;
  updatedAt?: string | null;
  version?: number;
}

/** 缺陷查询参数（契约 1.1） */
export interface DeficiencyQuery {
  keyword?: string;
  level?: string;
  source?: string;
  status?: string;
  orgId?: string;
  ownerName?: string;
  overdue?: number;
  pageNum?: number;
  pageSize?: number;
}

/** 缺陷新增 / 修改请求体（契约 1.5 / 1.6） */
export interface DeficiencyCmd {
  code?: string;
  title: string;
  level?: string;
  source?: string;
  sourceRefId?: string;
  sourceRefType?: string;
  controlId?: string;
  controlName?: string;
  riskId?: string;
  riskName?: string;
  period?: string;
  cause?: string;
  consequence?: string;
  basis?: string;
  impactAmount?: number | null;
  natureScore?: number | null;
  likelihoodScore?: number | null;
  ownerId?: string;
  ownerName?: string;
  ownerDept?: string;
  reportId?: string;
  orgId?: string;
  orgName?: string;
  remark?: string;
}

/** 待转化缺陷候选（契约 1.2） */
export interface DeficiencyCandidate {
  source: string;
  sourceRefId: string;
  sourceRefType: string;
  title: string;
  controlId?: string | null;
  controlName?: string | null;
  riskName?: string | null;
  score: number;
  deficiencyId?: string | null;
}

/** 整改措施（契约 1.3） */
export interface DeficiencyAction {
  id: string;
  orgId?: string | null;
  deficiencyId: string;
  measure: string;
  ownerId?: string | null;
  ownerName?: string | null;
  ownerDept?: string | null;
  deadline?: string | null;
  status: ActionStatus | string;
  progress: number;
  evidence?: string | null;
  verifiedBy?: string | null;
  verifiedAt?: string | null;
  verifyConclusion?: string | null;
  verifyNote?: string | null;
  sort: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  version?: number;
}

/** 缺陷详情（契约 1.3：主档 + 措施） */
export interface DeficiencyDetail {
  deficiency: Deficiency;
  actions: DeficiencyAction[];
}

/** 三维定级计算器入参（契约 1.4） */
export interface DeficiencyGradeCmd {
  impactAmount: number;
  natureScore: number;
  likelihoodScore: number;
}

/** 三维定级计算器结果（契约 1.4） */
export interface DeficiencyGradeResult {
  impactAmount: number;
  amountBand: number;
  amountScore: number;
  nature: number;
  likelihood: number;
  totalScore: number;
  levelCode: string;
  levelLabel: string;
  ruleCode: string;
}

/** 认定审批请求体（契约 1.7） */
export interface DeficiencyCertifyCmd {
  approved: boolean;
  opinion: string;
}

/** 整改措施保存请求体（契约 1.8） */
export interface DeficiencyActionCmd {
  id?: string;
  deficiencyId: string;
  measure: string;
  ownerId?: string;
  ownerName?: string;
  ownerDept?: string;
  deadline?: string;
  progress?: number;
  evidence?: string;
  sort?: number;
}

/** 措施验证请求体（契约 1.9） */
export interface ActionVerifyCmd {
  conclusion: string;
  note: string;
}

// ---------------- 内控评价报告 ----------------

/** 评价报告主档（契约 2.1） */
export interface EvaluationReport {
  id: string;
  orgId?: string | null;
  orgName?: string | null;
  reportCode: string;
  reportName: string;
  evalYear: number;
  period?: string | null;
  scopeText?: string | null;
  conclusion: EvalConclusion | string;
  conclusionReason?: string | null;
  majorDeficiencyCount: number;
  totalDeficiencyCount: number;
  controlTestCount: number;
  csaItemCount: number;
  status: ReportStatus | string;
  reviewStage: number;
  reviewer?: string | null;
  versionNo: number;
  issuedAt?: string | null;
  issuedBy?: string | null;
  summaryJson?: string | null;
  remark?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  version?: number;
}

/** 报告章节（契约 2.2） */
export interface EvaluationSection {
  id: string;
  orgId?: string | null;
  reportId: string;
  sectionNo: number;
  title: string;
  content: string;
  dataBlockJson?: string | null;
  sort: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  version?: number;
}

/** 报告详情（契约 2.2：主档 + 章节） */
export interface EvaluationDetail {
  report: EvaluationReport;
  sections: EvaluationSection[];
}

/** 报告查询参数（契约 2.1） */
export interface EvaluationQuery {
  keyword?: string;
  evalYear?: number;
  status?: string;
  conclusion?: string;
  orgId?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 新建报告请求体（契约 2.4） */
export interface EvaluationCmd {
  reportName: string;
  evalYear: number;
  period?: string;
  scopeText?: string;
  orgId?: string;
  orgName?: string;
  remark?: string;
}

/** 章节保存请求体（契约 2.6） */
export interface EvaluationSectionCmd {
  id?: string;
  reportId: string;
  sectionNo?: number;
  title?: string;
  content?: string;
  dataBlockJson?: string;
  sort?: number;
}

/** 汇总对账结果（契约 2.3） */
export interface EvaluationReconcile {
  reportId: string;
  reportCode: string;
  report: {
    majorDeficiencyCount: number;
    totalDeficiencyCount: number;
    controlTestCount: number;
    csaItemCount: number;
  };
  actual: {
    majorDeficiencyCount: number;
    totalDeficiencyCount: number;
    controlTestCount: number;
    csaItemCount: number;
  };
  diff: { major: number; total: number; test: number; csa: number };
  consistent: boolean;
}

/** 复核请求体（契约 2.7） */
export interface ReviewCmd {
  stage: number;
  opinion: string;
}

// ---------------- 外部审计协同 ----------------

/** 外部账号授权（契约 3.1） */
export interface ExternalAccess {
  id: string;
  orgId?: string | null;
  applicantName: string;
  agencyName?: string | null;
  accountName?: string | null;
  purpose?: string | null;
  resourceScope?: string | null;
  scopeText?: string | null;
  readonly: number;
  downloadLimit?: number | null;
  watermarkText?: string | null;
  expiresAt: string | null;
  revokedAt?: string | null;
  lastAccessAt?: string | null;
  status: AccessStatus | string;
  remark?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  version?: number;
}

/** 授权查询参数（契约 3.1） */
export interface AccessQuery {
  keyword?: string;
  status?: string;
  orgId?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 授权新增 / 修改请求体（契约 3.4 / 3.5） */
export interface AccessCmd {
  applicantName: string;
  agencyName?: string;
  accountName?: string;
  purpose?: string;
  resourceScope?: string;
  scopeText?: string;
  readonly?: number;
  downloadLimit?: number;
  watermarkText?: string;
  expiresAt: string;
  remark?: string;
}

/** 授权有效性与范围校验入参（契约 3.3） */
export interface AccessCheckCmd {
  accessId: string;
  scope: string;
}

/** 授权校验结果（契约 3.3） */
export interface AccessCheckResult {
  accessId: string;
  accountName: string;
  active: boolean;
  scope: string;
  allowed: boolean;
}

/** 到期扫描回收结果（契约 3.7） */
export interface AccessExpireScanResult {
  recycled: number;
  expiredIds: string[];
}

/** PBC 需求（契约 3.8） */
export interface ExternalRequest {
  id: string;
  orgId?: string | null;
  requestCode: string;
  title: string;
  category?: string | null;
  period?: string | null;
  deadline?: string | null;
  status: string;
  requester?: string | null;
  provider?: string | null;
  uploadedAt?: string | null;
  receivedAt?: string | null;
  confirmedAt?: string | null;
  isOverdue: number;
  remark?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  version?: number;
}

/** 外审发现（契约 3.13） */
export interface ExternalFinding {
  id: string;
  orgId?: string | null;
  findingCode: string;
  title: string;
  sourceType: FindingSourceType | string;
  periodStart?: string | null;
  periodEnd?: string | null;
  amount?: number | null;
  amountType?: string | null;
  description?: string | null;
  ownerDept?: string | null;
  ownerName?: string | null;
  status: FindingStatus | string;
  toIssueStatus: ToIssueStatus | string;
  issueId?: string | null;
  closedAt?: string | null;
  remark?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  version?: number;
}

/** 发现查询参数（契约 3.13） */
export interface FindingQuery {
  keyword?: string;
  status?: string;
  sourceType?: string;
  toIssueStatus?: string;
  orgId?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 发现新增 / 修改请求体（契约 3.14 / 3.15） */
export interface FindingCmd {
  title: string;
  sourceType?: string;
  periodStart?: string;
  periodEnd?: string;
  amount?: number | null;
  amountType?: string;
  description?: string;
  ownerDept?: string;
  ownerName?: string;
  status?: string;
  remark?: string;
}

/** 发现状态流转请求体（契约 3.16） */
export interface FindingStatusCmd {
  status: string;
  note: string;
}

/** 认证记录（契约 3.18，只读） */
export interface Certification {
  id: string;
  orgId?: string | null;
  orgName?: string | null;
  certCode: string;
  certName: string;
  standard?: string | null;
  certNo?: string | null;
  certBody?: string | null;
  scopeText?: string | null;
  validFrom?: string | null;
  validTo?: string | null;
  issueDate?: string | null;
  status: string;
  remark?: string | null;
}

/** 认证-控制符合性映射（契约 3.19，只读） */
export interface CertControl {
  id: string;
  orgId?: string | null;
  certId: string;
  controlId: string;
  controlName: string;
  assessment: string;
  remark?: string | null;
  sort: number;
}

export type DeficiencyPage = PageData<Deficiency>;
export type EvaluationReportPage = PageData<EvaluationReport>;
export type AccessPage = PageData<ExternalAccess>;
export type RequestPage = PageData<ExternalRequest>;
export type FindingPage = PageData<ExternalFinding>;
