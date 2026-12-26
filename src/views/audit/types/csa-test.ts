/**
 * 20261225-chenweihua：CSA 内控自评价 + 控制测试（FE-W01-07 / FE-W01-08）前端类型。
 * 与后端契约 w1-csa-test.md 的领域模型字段一一对应；演示态内存库与后台接口共用同一套形状。
 */
import type { PageData } from '../types'; // 20261226：原 './types' 解析到 types/types，修正为 audit/types.ts

// ---------------- 枚举 ----------------

export type CsaSchemeStatus = 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED' | 'CLOSED';
export type CsaTaskStatus = 'DRAFT' | 'SUBMITTED' | 'REVIEWED' | 'RETURNED';
export type CsaItemStatus = 'PENDING_DEFICIENCY' | 'CONVERTED' | 'CLOSED';
export type TestType = 'WALKTHROUGH' | 'DESIGN' | 'OPERATING' | 'ITGC';
export type TestConclusion = 'EFFECTIVE' | 'PARTIAL' | 'INEFFECTIVE' | 'NA';
export type SampleResult = 'PASS' | 'DEVIATION' | 'NA';
export type TestPlanStatus = 'DRAFT' | 'EXECUTING' | 'SUBMITTED' | 'REVIEWED';
export type CsaMethod = 'QUESTIONNAIRE' | 'WORKSHOP' | 'INTERVIEW' | 'SELF_ASSESSMENT';
export type CsaDimension = 'CE' | 'RA' | 'CA' | 'IC' | 'MO';
export type SamplingMethod = 'RANDOM' | 'STRATIFIED' | 'INSPECTION' | 'INQUIRY';

// ---------------- 实体 ----------------

export interface CsaScheme {
  id: string;
  orgId?: string | null;
  orgName?: string | null;
  code: string;
  name: string;
  assessYear: number;
  periodStart: string;
  periodEnd: string;
  scope: string;
  method: CsaMethod | string;
  scopeOrgs: string;
  scopeProcesses: string;
  workGroup: string;
  ownerId?: string | null;
  ownerName?: string | null;
  plannedStart: string;
  plannedEnd: string;
  status: CsaSchemeStatus | string;
  questionCount: number;
  taskCount: number;
  submittedCount: number;
  reviewedCount: number;
  remark?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  updatedBy?: string | null;
  updatedAt?: string | null;
  version?: number;
}

export interface CsaQuestion {
  id: string;
  schemeId: string;
  code: string;
  dimension: CsaDimension | string;
  title: string;
  description: string;
  weight: number;
  scoreStd: string;
  evidenceRequired: number;
  evidenceDesc: string | null;
  riskId?: string | null;
  controlId?: string | null;
  sort: number;
  status: string;
}

export interface CsaTask {
  id: string;
  schemeId: string;
  schemeCode: string;
  taskNo: string;
  respondentOrgId: string;
  respondentOrgName: string;
  processName: string;
  controlId?: string | null;
  controlCode?: string | null;
  controlName?: string | null;
  respondentId?: string | null;
  respondentName?: string | null;
  reviewerId?: string | null;
  reviewerName?: string | null;
  status: CsaTaskStatus | string;
  totalScore: number | null;
  questionCount: number;
  answeredCount: number;
  reviewComment?: string | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
}

export interface CsaResponse {
  id: string;
  schemeId: string;
  taskId: string;
  questionId: string;
  questionTitle: string;
  dimension: string;
  score: number | null;
  evidenceIds: string;
  comment: string;
  respondedAt: string | null;
}

export interface CsaItem {
  id: string;
  schemeId: string;
  taskId: string;
  responseId: string;
  questionId: string;
  questionTitle: string;
  itemType: string;
  score: number;
  status: CsaItemStatus | string;
  deficiencyId?: string | null;
  ownerId?: string | null;
  ownerName?: string | null;
  description: string;
}

export interface ControlTest {
  id: string;
  orgName?: string | null;
  code: string;
  controlId: string;
  controlCode?: string | null;
  controlName?: string | null;
  periodStart: string;
  periodEnd: string;
  testType: TestType | string;
  method: SamplingMethod | string;
  populationSize: number;
  sampleSize: number;
  confidenceLevel: string;
  seed: string;
  conclusion: TestConclusion | string;
  conclusionNote?: string | null;
  isKeyControl: number;
  deficiencyCandidate: number;
  deficiencyId?: string | null;
  testerId?: string | null;
  testerName?: string | null;
  reviewerId?: string | null;
  reviewerName?: string | null;
  status: TestPlanStatus | string;
  deviationCount: number;
  nextTestAt?: string | null;
  remark?: string | null;
}

export interface TestSample {
  id: string;
  testId: string;
  sampleNo: string;
  sampleDesc: string;
  evidenceId: string;
  result: SampleResult | string;
  exceptionNote: string | null;
  sampledAt?: string | null;
}

export interface TestStep {
  id: string;
  testId: string;
  stepNo: number;
  procedure: string;
  expectedResult: string;
  actualResult: string;
  result: SampleResult | string;
  remark?: string | null;
}

// ---------------- 查询 / 命令 ----------------

export interface CsaSchemeQuery {
  keyword?: string;
  status?: string;
  assessYear?: number | null;
  pageNum?: number;
  pageSize?: number;
}

export interface CsaTaskQuery {
  schemeId?: string;
  status?: string;
  respondentId?: string;
  respondentOrgName?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface ControlTestQuery {
  keyword?: string;
  controlId?: string;
  testType?: string;
  conclusion?: string;
  status?: string;
  isKeyControl?: number | null;
  pageNum?: number;
  pageSize?: number;
}

export interface CsaSchemeCmd {
  name: string;
  assessYear: number;
  periodStart: string;
  periodEnd: string;
  scope: string;
  method: CsaMethod | string;
  scopeOrgs: string;
  scopeProcesses: string;
  workGroup: string;
  ownerId?: string;
  ownerName?: string;
  plannedStart: string;
  plannedEnd: string;
  remark?: string;
}

export interface CsaQuestionCmd {
  id?: string | null;
  code: string;
  dimension: CsaDimension | string;
  title: string;
  description?: string;
  weight: number;
  scoreStd: string;
  evidenceRequired: number;
  evidenceDesc?: string | null;
  riskId?: string | null;
  controlId?: string | null;
  sort: number;
  status: string;
}

export interface CsaLaunchTarget {
  respondentOrgId: string;
  respondentOrgName: string;
  processName: string;
  controlId?: string | null;
  respondentId?: string | null;
  respondentName?: string | null;
  reviewerId?: string | null;
  reviewerName?: string | null;
}

export interface CsaLaunchCmd {
  targets: CsaLaunchTarget[];
}

export interface CsaResponseItem {
  questionId: string;
  score: number | null;
  evidenceIds: string;
  comment: string;
}

export interface CsaSubmitCmd {
  responses: CsaResponseItem[];
}

export interface CsaReviewCmd {
  approved: boolean;
  comment: string;
}

export interface ControlTestCmd {
  controlId: string;
  periodStart: string;
  periodEnd: string;
  testType: TestType | string;
  method: SamplingMethod | string;
  populationSize: number;
  sampleSize: number;
  confidenceLevel: string;
  seed?: string;
  testerId?: string;
  testerName?: string;
  remark?: string;
}

export interface SampleItem {
  sampleNo: string;
  sampleDesc: string;
  evidenceId: string;
  result: SampleResult | string;
  exceptionNote: string;
}

export interface StepItem {
  stepNo: number;
  procedure: string;
  expectedResult: string;
  actualResult: string;
  result: SampleResult | string;
}

export interface TestExecuteCmd {
  conclusion: TestConclusion | string;
  conclusionNote: string;
  deviationCount: number;
  samples: SampleItem[];
  steps: StepItem[];
}

export interface SampleExtractCmd {
  populationSize: number;
  method: SamplingMethod | string;
  sampleSize: number;
  seed: string;
  confidenceLevel: string;
  isKeyControl: number;
}

// ---------------- 详情 / 汇总 ----------------

export interface CsaSchemeDetail {
  scheme: CsaScheme;
  questions: CsaQuestion[];
  tasks: CsaTask[];
}

export interface ControlTestDetail {
  test: ControlTest;
  samples: TestSample[];
  steps: TestStep[];
}

export interface DimensionAvg {
  dimension: string;
  avgScore: number;
  count: number;
}

export interface OrgStat {
  orgName: string;
  totalTasks: number;
  submittedTasks: number;
  avgScore: number;
}

export interface CsaSummary {
  schemeId: string;
  totalTasks: number;
  submittedTasks: number;
  reviewedTasks: number;
  completionRate: number;
  reviewedRate: number;
  avgScore: number;
  lowScoreCount: number;
  dimensionAvgs: DimensionAvg[];
  byOrg: OrgStat[];
}

export interface SampleExtractResult {
  populationSize: number;
  sampleSize: number;
  method: SamplingMethod | string;
  seed: string;
  indices: number[];
  sampleNos: string[];
}

export type CsaSchemePage = PageData<CsaScheme>;
export type CsaTaskPage = PageData<CsaTask>;
export type ControlTestPage = PageData<ControlTest>;
