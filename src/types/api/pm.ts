/**
 * PM 通用项目管理 —— DTO 类型（20261127-chenweihua）
 * 契约真源：docs/20261127-通用项目管理模块-05-接口设计文档.md
 * ID 一律 string（19 位雪花超 JS 安全整数）；日期 yyyy-MM-dd；时间 ISO。
 */

export interface PmPageResult<T> {
  total: number;
  rows: T[];
  code?: number;
  msg?: string;
}

export interface PmProgram {
  id: string;
  programCode?: string;
  name: string;
  parentId?: string | null;
  ownerId?: string | null;
  ownerName?: string;
  description?: string;
  status?: string;
  sortNo?: number;
  version?: number;
  createTime?: string;
  /** 20261127-chenweihua：树接口返回的项目数（含子组合），用于树节点展示 */
  projectCount?: number;
  children?: PmProgram[];
}

export interface PmProjectType {
  id: string;
  typeCode: string;
  name: string;
  icon?: string;
  description?: string;
  configJson?: string;
  version?: number;
  status?: string;
  isBuiltin?: string;
}

export interface PmProject {
  id: string;
  projectCode?: string;
  projectKey?: string;
  name: string;
  programId?: string | null;
  typeId?: string | null;
  typeCode?: string;
  templateVersion?: number;
  configJson?: string;
  status?: string;
  sponsorId?: string | null;
  sponsorName?: string;
  managerId?: string | null;
  managerName?: string;
  deptId?: string | null;
  visibility?: string;
  priority?: string;
  health?: string;
  healthManual?: string;
  healthReason?: string;
  description?: string;
  objectives?: string;
  scope?: string;
  businessCase?: string;
  plannedStart?: string | null;
  plannedEnd?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  forecastEnd?: string | null;
  progress?: number;
  budgetTotal?: number;
  currentStageId?: string | null;
  taskSeq?: number;
  reviewNote?: string;
  version?: number;
  createTime?: string;
}

export interface PmMember {
  id: string;
  projectId: string;
  userId: string;
  userName?: string;
  roleCode?: string;
  allocation?: number;
  joinedAt?: string;
}

export interface PmStakeholder {
  id: string;
  projectId: string;
  name: string;
  dept?: string;
  role?: string;
  influence?: number;
  interest?: number;
  strategy?: string;
  expectation?: string;
  userId?: string | null;
}

export interface PmStage {
  id: string;
  projectId: string;
  name: string;
  sortNo?: number;
  plannedStart?: string | null;
  plannedEnd?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  gateChecklistJson?: string;
  gateResult?: string | null;
  gateBy?: string;
  gateAt?: string;
  status?: string;
  version?: number;
}

export interface PmMilestone {
  id: string;
  projectId: string;
  name: string;
  plannedDate?: string | null;
  actualDate?: string | null;
  ownerId?: string | null;
  ownerName?: string;
  deliverable?: string;
  acceptorId?: string | null;
  acceptorName?: string;
  acceptanceStatus?: string;
  taskId?: string | null;
  description?: string;
  version?: number;
}

export interface PmTask {
  id: string;
  projectId: string;
  taskNo?: number;
  taskCode?: string;
  title: string;
  itemType?: string;
  parentId?: string | null;
  path?: string;
  level?: number;
  sortNo?: number;
  rank?: string;
  status?: string;
  statusCategory?: string;
  priority?: string;
  assigneeId?: string | null;
  assigneeName?: string;
  creatorId?: string | null;
  creatorName?: string;
  plannedStart?: string | null;
  plannedEnd?: string | null;
  baselineStart?: string | null;
  baselineEnd?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  estimatedHours?: number;
  remainingHours?: number;
  consumedHours?: number;
  storyPoints?: number;
  durationDays?: number;
  progress?: number;
  isMilestone?: string;
  iterationId?: string | null;
  constraintType?: string;
  constraintDate?: string | null;
  totalFloat?: number | null;
  securityRole?: string | null;
  extraJson?: string;
  tags?: string;
  changeFreeze?: string;
  externalId?: string;
  description?: string;
  version?: number;
  /**
   * 20261206-chenweihua：任务来源与关联业务。
   * PM = 项目任务本体；CRM = 通过「关联项目」绑定到本项目的 CRM 任务；空 = 任务中心原生任务。
   * CRM 任务在项目页只读（状态机与评论在 CRM 侧维护），详情回跳 CRM 详情页。
   */
  source?: string | null;
  sourceUrl?: string | null;
  bizType?: string | null;
  bizId?: string | null;
  bizName?: string | null;
  children?: PmTask[];
}

export interface PmTaskDep {
  id: string;
  projectId: string;
  predId: string;
  succId: string;
  depType?: string;
  lagDays?: number;
}

export interface PmIteration {
  id: string;
  projectId: string;
  name: string;
  goal?: string;
  startDate?: string | null;
  endDate?: string | null;
  capacityPoints?: number;
  capacityHours?: number;
  status?: string;
  version?: number;
}

export interface PmBaseline {
  id: string;
  projectId: string;
  versionNo: number;
  name?: string;
  changeId?: string | null;
  frozenId?: string;
  frozenName?: string;
  frozenAt?: string;
  remark?: string;
}

export interface PmBaselineItem {
  id: string;
  baselineId: string;
  projectId: string;
  objectType?: string;
  objectId: string;
  plannedStart?: string | null;
  plannedEnd?: string | null;
  durationDays?: number;
  estimatedHours?: number;
}

export interface PmWorklog {
  id: string;
  projectId: string;
  taskId: string;
  userId: string;
  userName?: string;
  workDate: string;
  hours: number;
  workType?: string;
  remark?: string;
  status?: string;
  approverId?: string | null;
  approverName?: string;
  approvedAt?: string | null;
  rejectReason?: string;
  redFlushOf?: string | null;
  version?: number;
}

export interface PmRate {
  id: string;
  userId?: string | null;
  userName?: string;
  roleCode?: string;
  rate: number;
  effectiveFrom?: string;
}

export interface PmRisk {
  id: string;
  projectId: string;
  riskCode?: string;
  description: string;
  category?: string;
  probability?: number;
  impact?: number;
  score?: number;
  level?: string;
  strategy?: string;
  ownerId?: string | null;
  ownerName?: string;
  triggerCondition?: string;
  responseTaskId?: string | null;
  status?: string;
  issueId?: string | null;
  version?: number;
}

export interface PmIssue {
  id: string;
  projectId: string;
  issueCode?: string;
  title: string;
  description?: string;
  issueType?: string;
  priority?: string;
  reporterId?: string | null;
  reporterName?: string;
  ownerId?: string | null;
  ownerName?: string;
  targetDate?: string | null;
  escalationPath?: string;
  status?: string;
  riskId?: string | null;
  version?: number;
}

export interface PmChange {
  id: string;
  projectId: string;
  changeCode?: string;
  title: string;
  source?: string;
  description?: string;
  reason?: string;
  impactScope?: string;
  impactDays?: number;
  impactCost?: number;
  impactResource?: string;
  impactRisk?: string;
  status?: string;
  decidedId?: string | null;
  decidedName?: string;
  decidedAt?: string | null;
  decisionNote?: string;
  implementTaskId?: string | null;
  baselineId?: string | null;
  version?: number;
}

export interface PmBudgetItem {
  id: string;
  projectId: string;
  subject?: string;
  stageId?: string | null;
  name?: string;
  plannedAmount?: number;
  committedAmount?: number;
  remark?: string;
  version?: number;
}

export interface PmCostRecord {
  id: string;
  projectId: string;
  costDate: string;
  subject?: string;
  amount: number;
  voucherOssId?: string | null;
  remark?: string;
  source?: string;
  sourceId?: string | null;
}

export interface PmDocDir {
  id: string;
  projectId: string;
  parentId?: string | null;
  name: string;
  sortNo?: number;
  readonlyRole?: string | null;
  children?: PmDocDir[];
}

export interface PmDocument {
  id: string;
  projectId: string;
  dirId?: string | null;
  name: string;
  currentVersion?: number;
  ossId?: string | null;
  fileName?: string;
  fileSize?: number;
  docType?: string;
  taskId?: string | null;
  milestoneId?: string | null;
  acceptanceStatus?: string;
  acceptorId?: string | null;
  uploaderId?: string | null;
  uploaderName?: string;
  version?: number;
}

export interface PmComment {
  id: string;
  projectId: string;
  targetType: string;
  targetId: string;
  content: string;
  mentions?: string;
  parentId?: string | null;
  creatorId?: string;
  creatorName?: string;
  createTime?: string;
}

export interface PmAttachment {
  id: string;
  projectId: string;
  targetType: string;
  targetId: string;
  /** 历史 OSS 主键（磁盘化后新数据为空，仅兼容旧记录） */
  ossId?: string | null;
  /** 统一上传入口落盘的相对路径，PM 附件下载真源 */
  fileHref?: string | null;
  fileName?: string;
  fileSize?: number;
  uploaderId?: string;
  uploaderName?: string;
  createTime?: string;
}

export interface PmActivity {
  id: string;
  projectId: string;
  targetType: string;
  targetId: string;
  action: string;
  fieldDiffs?: string | null;
  operatorId?: string;
  operatorName?: string;
  createTime?: string;
}

export interface PmNotification {
  id: string;
  userId: string;
  projectId?: string | null;
  eventType?: string;
  title?: string;
  content?: string;
  targetType?: string;
  targetId?: string | null;
  isRead?: string;
  createTime?: string;
}

export interface PmRule {
  id: string;
  projectId: string;
  name: string;
  triggerType?: string;
  triggerConfigJson?: string;
  conditionJson?: string;
  actionsJson?: string;
  enabled?: string;
  version?: number;
}

export interface PmRecycle {
  id: string;
  projectId: string;
  targetType: string;
  targetId: string;
  targetName?: string;
  cascadeJson?: string;
  deletedBy?: string;
  deletedName?: string;
  deletedAt?: string;
}

export interface PmViewConfig {
  id: string;
  projectId: string;
  userId: string;
  viewType: string;
  name?: string;
  scope?: string;
  configJson?: string;
}

export interface PmTag {
  id: string;
  projectId: string;
  name: string;
  color?: string;
}

export interface PmCapacity {
  id: string;
  userId: string;
  userName?: string;
  weeklyHours?: number;
}

export interface PmLeave {
  id: string;
  userId: string;
  leaveDate: string;
  hours?: number;
  reason?: string;
}

/** 项目配置模型（config_json 解析后） */
export interface PmConfig {
  itemTypes?: { key: string; name: string; maxLevel?: number }[];
  workflow?: Record<string, { statuses: PmStatusDef[]; transitions: PmTransitionDef[] }>;
  stages?: { name: string; checklist?: string[]; deliverables?: string[] }[];
  views?: { defaultView?: string; available?: string[] };
  roles?: { code: string; name: string; perms?: string[] }[];
  numbering?: { typeCode?: string };
  fields?: PmFieldDef[];
  riskThresholds?: { red?: number; yellow?: number };
  wip?: Record<string, number>;
}

export interface PmStatusDef {
  key: string;
  name: string;
  category: string;
  sort?: number;
}

export interface PmTransitionDef {
  from: string;
  to: string;
  roles?: string[];
  required?: string[];
}

export interface PmFieldDef {
  key: string;
  name: string;
  type: string;
  required?: boolean;
  options?: string[];
  itemType?: string;
}

export interface PmUserOption {
  userId: string;
  nickName: string;
  deptName?: string;
}

export interface PmSearchHit {
  type: string;
  id: string;
  title: string;
  /** 服务端已转义并用 <em> 包裹关键词；前端必须以 v-html 渲染且来源可信（见 PmSearchApplicationService.highlight） */
  titleHtml?: string;
  projectId?: string;
  subtitle?: string;
}

/**
 * 项目能力协商（20261128-chenweihua）
 * 后端 GET /pm/project/{id}/capabilities 的响应；前端据此裁剪按钮/列/菜单，
 * 避免「全按钮可见、点击 403」。perms 已展开通配符，非成员为空数组。
 */
export interface PmCapability {
  projectId: string;
  role: string | null;
  visibility: 'public' | 'private' | 'secret' | string;
  status: string;
  perms: string[];
  contentVisible: boolean;
  writable: boolean;
}

export interface PmSearchResult {
  total: number;
  pageNum: number;
  pageSize: number;
  facets: Record<string, number>;
  rows: PmSearchHit[];
}

export interface PmEvmSummary {
  bac?: number | null;
  pv?: number | null;
  ev?: number | null;
  ac?: number | null;
  spi?: number | null;
  cpi?: number | null;
  sv?: number | null;
  cv?: number | null;
  eac?: number | null;
  committed?: number;
  needCorrectiveAction?: boolean;
  /** 20261127-chenweihua：后端 summary 出参含纠偏建议文案（契约 Map 出参补录） */
  correctiveSuggestion?: string | null;
  items?: PmBudgetItem[];
  bySubject?: Record<string, number>;
}

export interface PmHealthDetail {
  health: string;
  dimensions?: { dim: string; level: string; reason?: string; metrics?: Record<string, unknown> }[];
}

export interface PmWorkloadDay {
  date: string;
  load: number;
  capacity: number;
  level: string;
}

export interface PmWorkloadUser {
  userId: string;
  userName?: string;
  days: PmWorkloadDay[];
  utilization?: number;
}

export interface PmImportError {
  row: number;
  field?: string;
  message: string;
}

export interface PmImportReport {
  total: number;
  errors: PmImportError[];
  validRows?: number;
}
