/**
 * 20261225-chenweihua：内控审计 W1 后半（流程库 / 制度库 / 授权矩阵 / SoD）前端类型定义。
 * 与后端 org.flowengine.audit 领域模型及 w1-process-policy-sod.md 契约字段对齐；demo 内存库与后台接口共用同一套形状。
 */
import type { PageData } from '../types';

// ---------------- 流程 ----------------

export type ProcessStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
export type ProcessBusinessLine =
  'PURCHASE' | 'SALES' | 'TREASURY' | 'ASSET' | 'HR' | 'FINANCE' | 'IT' | 'COMPLIANCE' | 'OTHER';

export interface OrgProcess {
  id: string;
  orgId?: string;
  orgName?: string;
  code: string;
  name: string;
  businessLine: ProcessBusinessLine | string;
  flowChartFile?: string | null;
  flowChartUrl?: string | null;
  keyNodes?: string | null;
  inputDesc?: string | null;
  outputDesc?: string | null;
  involvedSystems?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  versionNo: number;
  status: ProcessStatus;
  remark?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  updatedBy?: string | null;
  updatedAt?: string | null;
  version?: number;
}

export interface ProcessNarrative {
  id: string;
  processId: string;
  seq: number;
  narrative: string;
  riskPoints?: string | null;
  controlPoints?: string | null;
  riskIds?: string | null;
  controlIds?: string | null;
  riskNames?: string | null;
  controlNames?: string | null;
}

export interface ProcessBrief {
  id: string;
  code: string;
  name: string;
}

export interface ProcessDetail {
  process: { id: string; code: string; name: string; status: ProcessStatus | string };
  narratives: ProcessNarrative[];
  policies: Array<{ id: string; code: string; name: string }>;
}

export interface ChainRiskControl {
  id: string;
  name: string;
}

export interface ChainNarrativeNode {
  narrative: { id: string; seq: number; riskIds?: string | null; controlIds?: string | null };
  risks: ChainRiskControl[];
  controls: ChainRiskControl[];
}

export interface ChainView {
  process: { id: string; name: string };
  narratives: ChainNarrativeNode[];
}

export interface ProcessQuery {
  keyword?: string;
  businessLine?: string;
  status?: string;
  ownerName?: string;
  pageNum: number;
  pageSize: number;
}

export interface ProcessCmd {
  code: string;
  name: string;
  businessLine: string;
  flowChartFile?: string | null;
  flowChartUrl?: string | null;
  keyNodes?: string | null;
  inputDesc?: string | null;
  outputDesc?: string | null;
  involvedSystems?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  status: ProcessStatus | string;
  remark?: string | null;
}

export interface NarrativeItemCmd {
  id: string | null;
  seq: number;
  narrative: string;
  riskPoints?: string | null;
  controlPoints?: string | null;
  riskIds?: string | null;
  controlIds?: string | null;
}

export interface NarrativeSaveCmd {
  narratives: NarrativeItemCmd[];
}

// ---------------- 制度 ----------------

export type PolicyStatus = 'DRAFT' | 'EFFECTIVE' | 'ABOLISHED' | 'EXPIRED';

export interface PolicyDoc {
  id: string;
  orgId?: string;
  orgName?: string;
  code: string;
  name: string;
  category: string;
  versionNo: number;
  versionLabel?: string;
  status: PolicyStatus | string;
  effectiveDate?: string | null;
  abolishDate?: string | null;
  expireDate?: string | null;
  clauses?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  remark?: string | null;
  version?: number;
}

export interface PolicyDetail {
  policy: { id: string; code: string; name: string; status: PolicyStatus | string };
  processes: ProcessBrief[];
}

export interface PolicyQuery {
  keyword?: string;
  category?: string;
  status?: string;
  ownerName?: string;
  pageNum: number;
  pageSize: number;
}

export interface PolicyCmd {
  code: string;
  name: string;
  category: string;
  versionNo: number;
  versionLabel?: string;
  status: PolicyStatus | string;
  effectiveDate?: string | null;
  abolishDate?: string | null;
  expireDate?: string | null;
  clauses?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  remark?: string | null;
  processIds?: string[];
}

// ---------------- 授权矩阵 ----------------

export type MatrixStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

export interface AuthorityMatrix {
  id: string;
  orgId?: string;
  orgName?: string;
  code: string;
  name: string;
  versionNo: number;
  effectiveDate?: string | null;
  approvalLevel?: string | null;
  status: MatrixStatus | string;
  ownerId?: string | null;
  ownerName?: string | null;
  remark?: string | null;
}

export interface AuthorityItem {
  id: string;
  matrixId: string;
  itemName: string;
  amountMin: number | null;
  amountMax: number | null;
  orgLevel: string;
  approvalPost: string;
  countersign: number;
  countersignPost?: string | null;
  approvalDays: number;
  sort: number;
  remark?: string | null;
}

export interface AuthorityMatrixDetail {
  matrix: AuthorityMatrix;
  items: AuthorityItem[];
}

export interface AuthorityQuery {
  keyword?: string;
  status?: string;
  pageNum: number;
  pageSize: number;
}

export interface AuthorityMatrixCmd {
  code: string;
  name: string;
  versionNo: number;
  effectiveDate?: string | null;
  approvalLevel?: string | null;
  status: MatrixStatus | string;
  ownerId?: string | null;
  ownerName?: string | null;
  remark?: string | null;
}

export interface AuthorityItemCmd {
  id: string | null;
  itemName: string;
  amountMin: number | null;
  amountMax: number | null;
  orgLevel: string;
  approvalPost: string;
  countersign: number;
  countersignPost?: string | null;
  approvalDays: number;
  sort: number;
  remark?: string | null;
}

// ---------------- SoD ----------------

export type SodRiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type SodRuleStatus = 'ENABLE' | 'DISABLE';
export type ConflictStatus = 'OPEN' | 'RESOLVED' | 'WAIVED' | 'IGNORED';
export type ConflictSource = 'SCAN' | 'MANUAL';

export interface SodRule {
  id: string;
  code: string;
  name: string;
  ruleType: 'ROLE_GROUP' | 'PRIV_PAIR' | string;
  description?: string | null;
  riskLevel: SodRiskLevel | string;
  allowWaive: number;
  status: SodRuleStatus | string;
}

export interface SodPair {
  id: string;
  ruleId: string;
  pairType: 'ROLE' | 'PRIV' | string;
  roleA?: string | null;
  roleB?: string | null;
  privA?: string | null;
  privB?: string | null;
  description?: string | null;
  sort: number;
}

export interface SodRuleDetail {
  rule: SodRule;
  pairs: SodPair[];
}

export interface SodPairCmd {
  id: string | null;
  pairType: string;
  roleA?: string | null;
  roleB?: string | null;
  privA?: string | null;
  privB?: string | null;
  description?: string | null;
  sort: number;
}

export interface SodRuleCmd {
  code: string;
  name: string;
  ruleType: string;
  description?: string | null;
  riskLevel: SodRiskLevel | string;
  allowWaive: number;
  status: SodRuleStatus | string;
  pairs: SodPairCmd[];
}

export interface SodRuleQuery {
  keyword?: string;
  status?: string;
  riskLevel?: string;
  pageNum: number;
  pageSize: number;
}

export interface SodConflict {
  id: string;
  ruleId: string;
  ruleCode?: string;
  ruleName?: string;
  scanLogId?: string | null;
  userId: string;
  userName: string;
  roleA: string;
  roleB: string;
  conflictDesc?: string | null;
  riskLevel: SodRiskLevel | string;
  status: ConflictStatus | string;
  source: ConflictSource | string;
  handleMeasure?: string | null;
  handler?: string | null;
  handledAt?: string | null;
  waiveReason?: string | null;
  waiveApprover?: string | null;
  waiveDeadline?: string | null;
  waivedAt?: string | null;
  remark?: string | null;
}

export interface ConflictDetail {
  conflict: SodConflict;
  rule: { id: string; code: string; name: string; allowWaive: number };
}

export interface SodScanLog {
  id: string;
  scanType: string;
  totalGrants: number;
  scannedRoles: number;
  conflictCount: number;
  newConflictCount: number;
  status: string;
  operator?: string | null;
  remark?: string | null;
  snapshotJson?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
}

export interface ScanResult {
  conflictCount: number;
  newConflictCount: number;
  log: SodScanLog;
}

export interface ConflictQuery {
  keyword?: string;
  status?: string;
  riskLevel?: string;
  ruleId?: string;
  pageNum: number;
  pageSize: number;
}

export interface ConflictHandleCmd {
  handleMeasure: string;
  handler: string;
}

export interface ConflictWaiveCmd {
  waiveReason: string;
  waiveApprover: string;
  waiveDeadline: string;
}

export type ProcessPage = PageData<OrgProcess>;
export type PolicyPage = PageData<PolicyDoc>;
export type AuthorityMatrixPage = PageData<AuthorityMatrix>;
export type SodRulePage = PageData<SodRule>;
export type ConflictPage = PageData<SodConflict>;
export type ScanLogPage = PageData<SodScanLog>;
