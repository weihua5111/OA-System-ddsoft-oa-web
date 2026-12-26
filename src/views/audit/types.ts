/**
 * 20261225-chenweihua：内控审计子系统（GRC + 内控）W0/W1 前端类型定义。
 * 与后端 org.flowengine.audit 领域模型字段对齐（demo 数据与后台接口共用同一套形状）。
 */
export type RiskLevel = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type RiskStatus = 'DRAFT' | 'ASSESSED' | 'ACTIVE' | 'CLOSED' | 'CANCELLED';
export type RiskDimension = 'STRATEGY' | 'FINANCE' | 'OPERATION' | 'COMPLIANCE' | 'IT' | 'FRAUD' | 'INTEGRITY';
export type ControlStatus = 'ACTIVE' | 'INACTIVE' | 'INVALID';
export type Effectiveness = 'NONE' | 'EFFECTIVE' | 'PARTIAL' | 'INEFFECTIVE';
export type ControlType = 'PREVENT' | 'DETECT' | 'CORRECT';
export type ControlMode = 'MANUAL' | 'AUTO' | 'HYBRID';
export type RcmStatus = 'DRAFT' | 'REVIEWING' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED';
export type RiskStrategy = 'AVOID' | 'REDUCE' | 'TRANSFER' | 'ACCEPT';

export interface PageData<T> {
  rows: T[];
  total: number;
  pageNum: number;
  pageSize: number;
}

export interface NameValue {
  code: string;
  label: string;
  value: number;
}

export interface RiskCategory {
  id: string;
  code: string;
  name: string;
  dimension: RiskDimension;
  parentId: string;
  path: string;
  level: number;
  sort: number;
  status: 'ENABLE' | 'DISABLE';
  remark?: string | null;
}

export interface RiskCategoryNode extends RiskCategory {
  dimensionName?: string;
  riskCount: number;
  children: RiskCategoryNode[];
}

export interface Risk {
  id: string;
  orgName?: string;
  code: string;
  name: string;
  categoryId: string;
  categoryName?: string;
  dimension: RiskDimension;
  description?: string | null;
  cause?: string | null;
  consequence?: string | null;
  impactObject?: string | null;
  inherentLikelihood: number;
  inherentImpact: number;
  inherentScore: number;
  residualLikelihood: number;
  residualImpact: number;
  residualScore: number;
  riskLevel: RiskLevel;
  strategy?: RiskStrategy | string | null;
  status: RiskStatus;
  isKey: number;
  ownerName?: string | null;
  sourceType?: string | null;
  reviewCycle?: string | null;
  nextReviewAt?: string | null;
  lastAssessAt?: string | null;
}

export interface RiskAssessment {
  id: string;
  riskId: string;
  riskCode: string;
  riskName: string;
  assessPeriod: string;
  assessor?: string | null;
  assessorName?: string | null;
  likelihood: number;
  impact: number;
  inherentScore: number;
  residualLikelihood: number;
  residualImpact: number;
  residualScore: number;
  riskLevel: RiskLevel;
  conclusion?: string | null;
  suggestion?: string | null;
  assessedAt: string;
  snapshotJson?: string | null;
}

export interface Control {
  id: string;
  orgName?: string | null;
  code: string;
  name: string;
  objective?: string | null;
  description?: string | null;
  controlType: ControlType;
  controlMode: ControlMode;
  frequency: string;
  ownerName?: string | null;
  systemName?: string | null;
  isKey: number;
  designEffectiveness: Effectiveness;
  operatingEffectiveness: Effectiveness;
  status: ControlStatus;
  lastTestAt?: string | null;
  nextTestAt?: string | null;
  remark?: string | null;
}

export interface Rcm {
  id: string;
  orgId?: string | null;
  orgName?: string | null;
  rcmYear: number;
  name: string;
  status: RcmStatus;
  versionNo: number;
  itemCount: number;
  riskCount: number;
  publishedAt?: string | null;
  publishedBy?: string | null;
  remark?: string | null;
}

export interface RcmItem {
  id: string;
  rcmId: string;
  riskId: string;
  riskCode?: string;
  riskName?: string;
  controlId: string;
  controlCode?: string;
  controlName?: string;
  controlObjective?: string | null;
  controlActivity?: string | null;
  frequency?: string;
  keyControl?: number;
  testProcedure?: string | null;
  testMethod?: string | null;
  ownerDept?: string | null;
  ownerPost?: string | null;
  systemName?: string | null;
  walkthroughRequired?: number;
  sort?: number;
}

export interface RcmVersion {
  id: string;
  rcmId: string;
  versionNo: number;
  itemCount: number;
  snapshotJson?: string | null;
  publishedBy?: string | null;
  publishedAt?: string | null;
}

export interface RiskBrief {
  id: string;
  code: string;
  name: string;
  dimension?: string;
  riskLevel?: RiskLevel;
  isKey?: number;
  status?: string;
}

export interface RcmCoverage {
  rcmId: string;
  totalRisks: number;
  coveredRisks: number;
  keyRisks: number;
  keyCovered: number;
  coverageRate: number;
  keyCoverageRate: number;
  itemCount: number;
  duplicatedRisks: number;
  uncovered: RiskBrief[];
}

export interface HeatmapCell {
  likelihood: number;
  impact: number;
  cnt: number;
}

export interface AuditOperationLog {
  id: string;
  module: string;
  action: string;
  bizId?: string | null;
  bizCode?: string | null;
  summary?: string | null;
  operator?: string | null;
  operatorName?: string | null;
  createdAt: string;
}

export interface DashboardOverview {
  riskTotal: number;
  keyRiskTotal: number;
  criticalRiskCount: number;
  highRiskCount: number;
  activeRiskCount: number;
  draftRiskCount: number;
  assessCount: number;
  riskLevelDist: NameValue[];
  dimensionDist: NameValue[];
  riskStatusDist: NameValue[];
  heatmap: HeatmapCell[];
  topRisks: Risk[];
  controlTotal: number;
  keyControlTotal: number;
  controlTested: number;
  controlEffective: number;
  controlTestRate: number;
  controlEffectiveRate: number;
  controlModeDist: NameValue[];
  controlEffectivenessDist: NameValue[];
  rcmTotal: number;
  publishedRcmCount: number;
  latestRcmId?: string | null;
  latestRcmName?: string | null;
  latestRcmStatus?: string | null;
  latestRcmYear?: number | null;
  latestRcmVersion?: number | null;
  coverageRate: number;
  keyCoverageRate: number;
  rcmStatusDist: NameValue[];
  recentLogs: AuditOperationLog[];
}

export interface RiskQuery {
  keyword?: string;
  categoryId?: string;
  dimension?: string;
  riskLevel?: string;
  status?: string;
  isKey?: number | null;
  ownerName?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface ControlQuery {
  keyword?: string;
  controlType?: string;
  controlMode?: string;
  frequency?: string;
  status?: string;
  isKey?: number | null;
  ownerName?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface RcmQuery {
  keyword?: string;
  rcmYear?: number | null;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface RiskCategoryCmd {
  code?: string;
  name: string;
  dimension?: string;
  parentId?: string;
  sort?: number;
  remark?: string;
}

export interface RiskCmd {
  code?: string;
  name: string;
  categoryId: string;
  description?: string;
  cause?: string;
  consequence?: string;
  impactObject?: string;
  inherentLikelihood: number;
  inherentImpact: number;
  residualLikelihood: number;
  residualImpact: number;
  strategy?: string;
  isKey?: number;
  ownerName?: string;
  reviewCycle?: string;
  sourceType?: string;
}

export interface RiskAssessCmd {
  assessPeriod: string;
  likelihood: number;
  impact: number;
  residualLikelihood: number;
  residualImpact: number;
  conclusion?: string;
  suggestion?: string;
}

export interface ControlCmd {
  code?: string;
  name: string;
  objective?: string;
  description?: string;
  controlType: string;
  controlMode: string;
  frequency: string;
  ownerName?: string;
  orgName?: string;
  systemName?: string;
  isKey?: number;
  designEffectiveness?: string;
  operatingEffectiveness?: string;
  remark?: string;
}

export interface RcmCmd {
  rcmYear: number;
  name: string;
  orgId?: string;
  orgName?: string;
  remark?: string;
}

export interface RcmItemCmd {
  id?: string;
  rcmId: string;
  riskId: string;
  controlId: string;
  testProcedure?: string;
  testMethod?: string;
  ownerDept?: string;
  ownerPost?: string;
  walkthroughRequired?: number;
  sort?: number;
}

export interface RiskDetail {
  risk: Risk;
  assessments: RiskAssessment[];
}

export interface RcmDetail {
  rcm: Rcm;
  items: RcmItem[];
  coverage: RcmCoverage;
}