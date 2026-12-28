/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W2 数据端口契约。
 * AuditRepository 可被 DemoAuditRepository（前端内存演示）与未来 HttpAuditRepository（后端）复用；
 * 所有方法返回普通 JSON 风格对象，不依赖 Vue / DOM。
 */
import type { AuditObjectType } from '../semantic/objects';
import type { TimelineItem } from '../blocks/types';

export type MaybePromise<T> = T | Promise<T>;

export type RiskLevelLite = 'HIGH' | 'MID' | 'LOW';
export type EvidenceStatusLite = 'READY' | 'PARTIAL' | 'MISSING';

export interface AuditRiskRecord {
  id: string;
  title: string;
  dimension: string;
  level: RiskLevelLite;
  inherentScore: number;
  residualScore: number;
  owner: string;
  orgId: string;
  status: 'OPEN' | 'ASSESSING' | 'MITIGATING' | 'CLOSED';
  description: string;
}

export interface AuditControlRecord {
  id: string;
  title: string;
  domain: string;
  executionMode: '人工' | '系统' | '混合';
  effectiveness: 'EFFECTIVE' | 'PARTIAL' | 'EXCEPTION' | 'NA';
  rcmMapping: string;
  owner: string;
  process: string;
}

export interface AuditProjectRecord {
  id: string;
  code: string;
  name: string;
  auditedOrg: string;
  leader: string;
  period: string;
  status: 'PLANNED' | 'ONGOING' | 'REPORTING' | 'RECTIFYING' | 'CLOSED' | 'SUSPENDED';
  progress: number;
  amountWan: number;
  riskLevel: RiskLevelLite;
  typeKey: string;
}

export interface AuditProcedureRecord {
  id: string;
  projectId: string;
  code: string;
  objective: string;
  steps: string;
  evidenceRequirement: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE' | 'EXCEPTION';
  executor: string;
}

export interface AuditFindingRecord {
  id: string;
  title: string;
  category: string;
  severity: RiskLevelLite;
  amountWan: number;
  status: 'OPEN' | 'RECTIFYING' | 'CLOSED';
  dueAt: string;
  owner: string;
  projectId: string;
  projectName: string;
  description: string;
  basis: string;
  source: 'CORE' | 'SPECIAL' | 'ECON';
}

export interface AuditEvidenceRecord {
  id: string;
  item: string;
  type: string;
  source: string;
  status: EvidenceStatusLite;
  projectId: string;
  findingId?: string;
  note?: string;
}

export interface AuditWorkpaperRecord {
  id: string;
  index: string;
  title: string;
  projectId: string;
  reviewStatus: 'DRAFT' | 'REVIEWING' | 'REVIEWED' | 'ARCHIVED';
  version: string;
  author: string;
  updatedAt: string;
}

export interface AuditRemediationRecord {
  id: string;
  findingId: string;
  findingTitle: string;
  owner: string;
  dueAt: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED' | 'CLOSED';
  measure: string;
  suggestion?: string;
  created: boolean;
  createdAt: string;
  idempotencyKey?: string;
  timeline: TimelineItem[];
}

export interface AuditObligationRecord {
  id: string;
  title: string;
  regulation: string;
  clause: string;
  scenario: string;
  ownerOrg: string;
  dueDate: string;
  status: 'EFFECTIVE' | 'PENDING_REVIEW' | 'EXPIRED';
}

export interface AuditRegulationRecord {
  id: string;
  title: string;
  code: string;
  issuer: string;
  effectiveness: 'EFFECTIVE' | 'DRAFT' | 'REPEALED';
  clause: string;
  scenario: string;
  keywords: string[];
}

export interface AuditOrgRecord {
  id: string;
  name: string;
  sector: string;
  level: string;
  leader: string;
  parent?: string;
}

export interface AuditTaskRecord {
  id: string;
  title: string;
  objectType: AuditObjectType;
  objectId: string;
  owner: string;
  status: 'OPEN' | 'DOING' | 'DONE' | 'OVERDUE';
  dueAt: string;
  priority: RiskLevelLite;
}

export interface AuditApprovalRecord {
  id: string;
  objectType: AuditObjectType;
  objectId: string;
  action: string;
  applicant: string;
  approver?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  submittedAt: string;
  decidedAt?: string;
  comment?: string;
}

/** 对象中心统一检索行 */
export interface AuditObjectRecord {
  type: AuditObjectType;
  id: string;
  title: string;
  status?: string;
  route?: string;
  subtitle?: string;
  metricKey?: string;
  metrics?: Array<{ label: string; value: string | number; unit?: string }>;
}

export interface AuditQuery {
  keyword?: string;
  type?: AuditObjectType;
  limit?: number;
  status?: string;
  severity?: string;
  unclosedOnly?: boolean;
  highRiskOnly?: boolean;
  domain?: string;
  projectId?: string;
  controlIds?: string[];
  findingIds?: string[];
  region?: string;
  /** 境外专项多区域过滤（W3 入参 regions；币种敞口表为全局口径，区域过滤作用于机构/合规明细） */
  regions?: string[];
  currency?: string;
  leaderName?: string;
  leaderId?: string;
  threshold?: number;
  projectIds?: string[];
  focus?: string[];
  title?: string;
}

export interface MetricValue {
  key: string;
  label: string;
  value: number | string;
  unit?: string;
  source: string;
  metricKey: string;
}

export interface LegacyCatalogItem {
  group: string;
  title: string;
  path: string;
  route: string;
  icon: string;
}

export interface LegacyCatalog {
  total: number;
  groups: string[];
  items: LegacyCatalogItem[];
}

export interface OverviewData {
  generatedAt: string;
  special: Record<string, number>;
  core: Record<string, number>;
}

export interface RemediationCreateInput {
  findingId: string;
  findingTitle?: string;
  owner?: string;
  dueAt?: string;
  measure?: string;
  suggestion?: string;
  /** E-04：申请人（审批执行器透传，缺省取当前 actor） */
  applicant?: string;
  /** E-04：审批人（审批执行器透传，缺省“当前审批人”） */
  approver?: string;
}

export interface RemediationWriteResult {
  record: AuditRemediationRecord;
  duplicated: boolean;
  timeline: TimelineItem[];
}

/** 数据端口：Demo 与未来 Http 适配器共同实现；方法均可同步或异步 */
export interface AuditRepository {
  overview(): MaybePromise<OverviewData>;
  searchObjects(query: AuditQuery): MaybePromise<AuditObjectRecord[]>;
  getObject(type: AuditObjectType, id: string): MaybePromise<AuditObjectRecord | null>;
  myTasks(): MaybePromise<AuditTaskRecord[]>;
  listApprovals(): MaybePromise<AuditApprovalRecord[]>;
  legacyCatalog(): MaybePromise<LegacyCatalog>;
  getMetric(key: string): MaybePromise<MetricValue | null>;

  listRisks(query?: AuditQuery): MaybePromise<AuditRiskRecord[]>;
  getRisk(id: string): MaybePromise<AuditRiskRecord | null>;
  riskAnalysis(): MaybePromise<{
    total: number;
    high: number;
    mid: number;
    low: number;
    byDimension: Array<{ dimension: string; count: number; high: number }>;
  }>;

  listControls(query?: AuditQuery): MaybePromise<AuditControlRecord[]>;
  getControl(id: string): MaybePromise<AuditControlRecord | null>;
  rcmSummary(): MaybePromise<{
    total: number;
    matrices: number;
    items: number;
    effective: number;
    partial: number;
    exception: number;
    na: number;
    coverage: number;
    byDomain: Array<{ domain: string; total: number; exception: number }>;
  }>;

  listProjects(query?: AuditQuery): MaybePromise<AuditProjectRecord[]>;
  getProject(id: string): MaybePromise<AuditProjectRecord | null>;
  projectOverview(id?: string): MaybePromise<Record<string, unknown>>;

  listProcedures(query?: AuditQuery): MaybePromise<AuditProcedureRecord[]>;
  procedureChecklist(projectId?: string): MaybePromise<AuditProcedureRecord[]>;

  listFindings(query?: AuditQuery): MaybePromise<AuditFindingRecord[]>;
  getFinding(id: string): MaybePromise<AuditFindingRecord | null>;

  evidenceChecklist(query?: AuditQuery): MaybePromise<{
    items: import('../blocks/types').EvidenceChecklistItem[];
    summary: Record<'READY' | 'PARTIAL' | 'MISSING', number>;
  }>;
  evidenceGap(query?: AuditQuery): MaybePromise<{ missing: AuditEvidenceRecord[]; partial: AuditEvidenceRecord[] }>;

  listWorkpapers(query?: AuditQuery): MaybePromise<AuditWorkpaperRecord[]>;

  listRemediations(query?: AuditQuery): MaybePromise<AuditRemediationRecord[]>;
  createRemediation(
    input: RemediationCreateInput,
    idempotencyKey: string,
    actor: { id: string; name: string }
  ): MaybePromise<RemediationWriteResult>;

  listObligations(query?: AuditQuery): MaybePromise<AuditObligationRecord[]>;
  searchRegulations(keyword?: string): MaybePromise<AuditRegulationRecord[]>;
  listOrgs(): MaybePromise<AuditOrgRecord[]>;

  specialTypes(): MaybePromise<
    Array<{
      key: string;
      code: string;
      name: string;
      category: string;
      categoryName: string;
      route: string;
      priority: string;
      tagline: string;
    }>
  >;
  specialOverview(): MaybePromise<Record<string, number>>;
  specialProjects(query?: AuditQuery): MaybePromise<Array<Record<string, unknown>>>;
  specialFindings(query?: AuditQuery): MaybePromise<Array<Record<string, unknown>>>;

  engOverrun(params: AuditQuery): MaybePromise<Record<string, unknown>>;
  econProfile(params: AuditQuery): MaybePromise<Record<string, unknown>>;
  itgc(params: AuditQuery): MaybePromise<Record<string, unknown>>;
  overseasExposure(params: AuditQuery): MaybePromise<Record<string, unknown>>;
  invPosteval(params: AuditQuery): MaybePromise<Record<string, unknown>>;
}
