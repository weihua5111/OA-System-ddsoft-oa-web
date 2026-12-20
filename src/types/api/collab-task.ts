/**
 * 协同任务管理系统 - 类型定义
 *
 * 设计约束（见 docs/20260822-协同任务管理系统功能规划.md §13.3）：
 * - 本文件为前端唯一类型权威，后端 DTO 字段须 1:1 映射；
 * - 所有接口、字段与 §5 数据模型、§8.1 目录保持一致；
 * - 新增字段须前后端同步并说明。
 * 说明：ApiResult/PageResult 在本文件内自包含定义（不依赖 project/index.ts，
 * 该文件存在历史重复标识符缺陷，避免被其污染；结构完全兼容项目统一响应格式）。
 */

/** 通用 API 响应结果（与项目 @/types/api/project 结构一致） */
export interface ApiResult<T = unknown> {
  code: number | string;
  message: string;
  data: T;
}

/** 分页结果 */
export interface PageResult<T = unknown> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

/* 枚举与字典 */

/** 任务状态（§5 状态机：草稿→待开始→进行中→待提交→待验收→已完成，旁路：暂停/取消/结束） */
export type TaskStatus =
  | 'DRAFT' // 草稿
  | 'TODO' // 待开始
  | 'DOING' // 进行中
  | 'SUBMITTED' // 待提交
  | 'AUDITING' // 待验收
  | 'DONE' // 已完成
  | 'PAUSED' // 已暂停
  | 'CANCELLED' // 已取消
  | 'VOID'; // 已结束(作废)

/** 状态展示文案 */
export const TASK_STATUS_LABEL: Record<TaskStatus, string> = {
  DRAFT: '草稿',
  TODO: '待开始',
  DOING: '进行中',
  SUBMITTED: '待提交',
  AUDITING: '待验收',
  DONE: '已完成',
  PAUSED: '已暂停',
  CANCELLED: '已取消',
  VOID: '已结束'
};

/**
 * 默认状态机的合法目标态（与后端 OaTaskStatus.canTransition 对齐）。
 * 前端仅用于收窄入口、避免触发后端「非法状态流转」报错；最终以服务端状态机为准
 * （负责人可绕过；项目自定义状态机以 /oa/task/next-statuses 接口为准）。
 */
export const TASK_STATUS_NEXT: Record<TaskStatus, TaskStatus[]> = {
  DRAFT: ['TODO', 'CANCELLED', 'VOID'],
  TODO: ['DOING', 'CANCELLED', 'VOID'],
  DOING: ['SUBMITTED', 'PAUSED', 'CANCELLED', 'VOID'],
  SUBMITTED: ['AUDITING', 'DOING', 'VOID'],
  AUDITING: ['DONE', 'DOING', 'VOID'],
  DONE: ['DOING'],
  PAUSED: ['DOING', 'VOID'],
  CANCELLED: [],
  VOID: []
};

/** 状态主题色（用于 NTag / 甘特条着色，逾期红/预警黄/阻塞斜纹见各组件） */
export const TASK_STATUS_COLOR: Record<TaskStatus, string> = {
  DRAFT: '#909399',
  TODO: '#909399',
  DOING: '#2080f0',
  SUBMITTED: '#f0a020',
  AUDITING: '#d03050',
  DONE: '#18a058',
  PAUSED: '#909399',
  CANCELLED: '#999999',
  VOID: '#666666'
};

/** 优先级：1低 2中 3高 4紧急 */
export type Priority = 1 | 2 | 3 | 4;

export const PRIORITY_LABEL: Record<Priority, string> = {
  1: '低',
  2: '中',
  3: '高',
  4: '紧急'
};

export const PRIORITY_COLOR: Record<Priority, string> = {
  1: '#909399',
  2: '#2080f0',
  3: '#f0a020',
  4: '#d03050'
};

/** 依赖类型（§6.2.2：FS 完成-开始 / SS 开始-开始 / FF 完成-完成 / SF 开始-完成） */
export type DependencyType = 'FS' | 'SS' | 'FF' | 'SF';

export const DEPENDENCY_LABEL: Record<DependencyType, string> = {
  FS: '完成-开始',
  SS: '开始-开始',
  FF: '完成-完成',
  SF: '开始-完成'
};

/** 汇报类型（§6.4.4） */
export type ReportType = 'DAILY' | 'WEEKLY' | 'MILESTONE' | 'CUSTOM';

export const REPORT_TYPE_LABEL: Record<ReportType, string> = {
  DAILY: '日报',
  WEEKLY: '周报',
  MILESTONE: '阶段性汇报',
  CUSTOM: '自定义汇报'
};

/**
 * 检查事项周期（20261023-chenweihua，与后端 collab_task_checklist.check_cycle 取值一致）。
 * 说明：后端不跑定时器，到期与否由前端比较 nextCheckDate 与当天，到期后填写「检查结果」形成记录。
 */
export type CheckCycle = 'ONCE' | 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';

export const CHECK_CYCLE_LABEL: Record<CheckCycle, string> = {
  ONCE: '单次',
  DAILY: '每日',
  WEEKLY: '每周',
  BIWEEKLY: '每两周',
  MONTHLY: '每月'
};

/** 验收方式（§6.2.5） */
export type AcceptMethod = 'SINGLE' | 'COUNTERSIGN' | 'LEVEL';

export const ACCEPT_METHOD_LABEL: Record<AcceptMethod, string> = {
  SINGLE: '单人验收',
  COUNTERSIGN: '会签验收',
  LEVEL: '逐级验收'
};

/** 风险类型（§6.5.6） */
export type RiskType = 'OVERDUE' | 'LAGGING' | 'STALE' | 'BLOCKED';

export const RISK_TYPE_LABEL: Record<RiskType, string> = {
  OVERDUE: '逾期',
  LAGGING: '进度滞后',
  STALE: '长期未更新',
  BLOCKED: '阻塞'
};

/** 评论可见范围（§6.4.1 内部/外部） */
export type CommentScope = 'INTERNAL' | 'EXTERNAL';

/** 关联类型（§6.6.5④） */
export type RelationType = 'PREDECESSOR' | 'SUCCESSOR' | 'BLOCK' | 'REFERENCE' | 'SAME';

export const RELATION_LABEL: Record<RelationType, string> = {
  PREDECESSOR: '前置依赖',
  SUCCESSOR: '后置依赖',
  BLOCK: '阻塞关系',
  REFERENCE: '引用关系',
  SAME: '同类关联'
};

/* 基础实体 */

/** 用户（Mock 环境内置，后续对接系统用户接口） */
export interface UserInfo {
  id: string;
  name: string;
  avatar?: string;
  deptName?: string;
  /** 角色（§4 权限细化，F-P4-05；默认 MEMBER） */
  role?: Role;
}

/* 权限（§4 / F-P4-05） */

/** 用户角色 */
export type Role = 'SYSTEM' | 'LEADER' | 'MEMBER';

export const ROLE_LABEL: Record<Role, string> = {
  SYSTEM: '系统管理员',
  LEADER: '项目负责人',
  MEMBER: '普通成员'
};

/** 可被细化的功能权限位（按操作粒度） */
export type PermAction =
  | 'task:create'
  | 'task:update'
  | 'task:delete'
  | 'task:assign'
  | 'task:batch'
  | 'task:accept'
  | 'task:audit'
  | 'task:export'
  | 'task:share';

/** 数据权限范围：本人 / 本部门 / 全部 */
export type DataScope = 'SELF' | 'DEPT' | 'ALL';

/** 服务端权限作用域（GET /oa/task/perm/scope，TaskPermScopeVO 对齐） */
export interface TaskPermScope {
  userId: string;
  role: Role;
  dataScope: 'self' | 'dept' | 'deptAndChild' | 'custom' | 'all';
  visibleFields: string[];
  commentScope: 'self' | 'all';
}

/** 角色权限配置（单一事实源，详见 usePerms composable） */
export interface RolePerm {
  /** 功能权限：允许执行的动作集合 */
  actions: PermAction[];
  /** 数据权限范围 */
  dataScope: DataScope;
  /** 字段权限：成本/工时 是否对当前角色可见 */
  fields: { cost: boolean; worklog: boolean; project: boolean };
  /** 评论可见范围：是否可见/可发布外部评论 */
  externalComment: boolean;
  /** 文件权限：是否可见外部文件 */
  externalFile: boolean;
}

/** 角色 → 权限矩阵（§4；对接真实后端后替换为服务端下发） */
export const ROLE_PERM: Record<Role, RolePerm> = {
  SYSTEM: {
    actions: [
      'task:create',
      'task:update',
      'task:delete',
      'task:assign',
      'task:batch',
      'task:accept',
      'task:audit',
      'task:export',
      'task:share'
    ],
    dataScope: 'ALL',
    fields: { cost: true, worklog: true, project: true },
    externalComment: true,
    externalFile: true
  },
  LEADER: {
    actions: [
      'task:create',
      'task:update',
      'task:assign',
      'task:batch',
      'task:accept',
      'task:audit',
      'task:export',
      'task:share'
    ],
    dataScope: 'DEPT',
    fields: { cost: true, worklog: true, project: true },
    externalComment: true,
    externalFile: true
  },
  MEMBER: {
    actions: ['task:create', 'task:update', 'task:export'],
    dataScope: 'SELF',
    fields: { cost: false, worklog: true, project: false },
    externalComment: false,
    externalFile: false
  }
};

/**
 * 任务附件（collab_task_attachment 独立表，/oa/task/attachment）20261022-chenweihua
 * id 仅持久化后有；新建上传时由后端 upload 接口回填。
 */
export interface TaskAttachment {
  id?: string;
  fileName: string;
  fileUrl: string;
  fileSize?: number;
  fileType?: string;
}

/** 任务（字段与 §5 模型一致） */
export interface Task {
  id: string;
  code: string; // 任务编号
  title: string;
  description?: string; // 富文本/纯文本描述
  type: string; // 任务类型（开发/测试/文档/会议…）
  category?: string;
  priority: Priority;
  status: TaskStatus;
  /** 层级：0=一级任务，父任务层级+1，最多 5 层 */
  level: number;
  parentId?: string;
  rootId?: string;
  /** 负责人 */
  assigneeId?: string;
  assigneeName?: string;
  creatorId: string;
  creatorName?: string;
  /** 参与人 */
  participantIds: string[];
  /** 抄送人 */
  ccIds: string[];
  /** 监控人（本次仅预留字段，权限/选人 UI 以后定义）20261022-chenweihua */
  monitorIds?: string[];
  /** 相关 OKR 目标 ID（多选）20261022-chenweihua */
  goalIds?: string[];
  /** 相关项目 ID（多选，区别于 projectId 主归属）20261022-chenweihua */
  projectIds?: string[];
  /** 自定义字段值（P2-01，key=fieldKey） */
  customFields?: Record<string, unknown>;
  /** 所属任务集（P2-06） */
  setId?: string;
  /** 任务附件（独立表 collab_task_attachment）20261022-chenweihua */
  attachments?: TaskAttachment[];
  projectId?: string;
  projectName?: string;
  deptId?: string;
  planStart?: string;
  planEnd?: string;
  actualStart?: string;
  actualEnd?: string;
  /** 工期(天) */
  durationDays?: number;
  estHours?: number;
  actualHours?: number;
  /** 故事点（项目任务表单并入任务中心后保留的字段）20261206-chenweihua */
  storyPoints?: number;
  /** 权重（父任务进度加权依据） */
  weight?: number;
  /** 进度 0-100 */
  progress: number;
  riskLevel?: 'NONE' | 'LOW' | 'MID' | 'HIGH';
  /** 阻塞原因 */
  blockReason?: string;
  /** 验收标准 */
  acceptanceCriteria?: string[];
  /** 里程碑（菱形标记） */
  milestone?: boolean;
  /** 里程碑分级 1/2 */
  milestoneLevel?: 1 | 2;
  tags: string[];
  /** 20261130-chenweihua：外部任务同步来源（CRM=客户管理 / PM=项目管理；空=任务中心原生） */
  source?: 'CRM' | 'PM' | string;
  /** 来源系统任务原始 ID */
  sourceId?: string;
  /** 关联业务类型：customer/lead/opportunity/order/contract/project */
  bizType?: string;
  /** 关联业务 ID */
  bizId?: string;
  /** 关联业务名称（客户名/项目名） */
  bizName?: string;
  /** 来源系统原始状态文案 */
  sourceStatus?: string;
  /** 回跳来源任务地址 */
  sourceUrl?: string;
  version: number;
  /** 软删除（回收站） */
  deleted: 0 | 1;
  createTime: string;
  updateTime?: string;
}

/** 任务查询参数 */
export interface TaskQuery {
  keyword?: string;
  status?: TaskStatus | '';
  priority?: Priority | '';
  type?: string;
  assigneeId?: string;
  creatorId?: string;
  projectId?: string;
  parentId?: string;
  tag?: string;
  /** 20261130：任务与模块的关系——关联业务类型（customer/project/contract/...） */
  bizType?: string;
  /** 关联业务 ID（客户 ID / 项目 ID / 合同 ID） */
  bizId?: string;
  /** 来源模块：CRM / PM / COLLAB */
  source?: string;
  /** 仅看逾期 */
  overdueOnly?: boolean;
  /** 仅看阻塞 */
  blockedOnly?: boolean;
  /** 仅看风险 */
  riskOnly?: boolean;
  /** 时间范围 [start,end] */
  dateRange?: [string, string] | null;
  page?: number;
  pageSize?: number;
  /** 排序字段（服务端白名单：createTime/dueDate/planEnd/priority/progress/status） */
  orderBy?: string;
  /** 排序方向 */
  orderDir?: 'asc' | 'desc';
}

/** 任务创建/更新入参 */
export type TaskInput = Partial<Omit<Task, 'id' | 'code' | 'version' | 'deleted'>>;

/** 任务事项（检查项，§6.2.2；补强后支持独立负责人/截止时间/嵌套 3 级） */
export interface CheckItem {
  id: string;
  taskId: string;
  parentId?: string; // 子事项（最多 3 级）
  title: string;
  done: boolean;
  sort: number;
  assigneeId?: string;
  dueDate?: string;
  estHours?: number;
  actualHours?: number;
  /** 完成留痕 */
  doneBy?: string;
  doneTime?: string;
  /** 需验收确认的事项 */
  needAccept?: boolean;
  accepted?: boolean;
  /* 20261023-chenweihua：检查事项与子任务强关联 + 周期化检查（后端新增列） */
  /** 关联的直接子任务 id（后端强制必填，无子任务不允许新建检查事项） */
  subTaskId?: string;
  /** 关联子任务标题（后端 selectBatchIds 批量回填，无联表） */
  subTaskTitle?: string;
  /** 检查周期，缺省 ONCE（等同旧行为：勾一次即完成） */
  checkCycle?: CheckCycle;
  /** 下次检查日 yyyy-MM-dd；ONCE 项完成后由后端置空 */
  nextCheckDate?: string;
  /** 新建人 id（20261120：前端据此控制「编辑」按钮仅新建人可见；历史数据可能为空） */
  createBy?: string;
}

/** 检查事项新建入参（与后端 OaTaskCheckItemCreateDTO 7 分量对齐） */
export interface CheckItemInput {
  taskId: string;
  title: string;
  /** 必须为本任务的直接子任务，否则后端拒绝 */
  subTaskId?: string;
  checkCycle?: CheckCycle;
  nextCheckDate?: string;
  dueDate?: string;
  assigneeId?: string;
}

/**
 * 一次定时检查的结果记录（collab_task_check_record）。
 * 说明：同一检查事项按周期可产生多条记录，历史全保留。
 */
export interface CheckRecord {
  id: string;
  checkItemId: string;
  taskId: string;
  subTaskId?: string;
  /** 检查日 yyyy-MM-dd */
  checkDate: string;
  /** 检查结果说明 */
  result?: string;
  /** 本次是否完成 */
  finished: boolean;
  checkBy?: string;
  checkByName?: string;
  createTime?: string;
}

/** 定时检查填写结果入参（后端 OaTaskCheckRecordCreateDTO） */
export interface CheckRecordInput {
  checkItemId: string;
  /** 缺省今天 */
  checkDate?: string;
  result?: string;
  finished: boolean;
}

/** 任务依赖（甘特图用，§6.2.2 / §8.4） */
export interface Dependency {
  id: string;
  taskId: string; // 后继任务
  targetId: string; // 前驱任务
  type: DependencyType;
  /** 滞后天数 */
  lagDays: number;
}

/** 任务评论（§6.4.1 树形/话题/@） */
export interface TaskComment {
  id: string;
  taskId: string;
  parentId?: string;
  content: string;
  userId: string;
  userName: string;
  scope: CommentScope;
  createTime: string;
  likes: number;
  /** 被@用户 id（精准提及子任务/检查项/文件时存 {type, id}） */
  mentions?: { type: 'USER' | 'TASK' | 'ITEM' | 'FILE'; id: string }[];
}

/** 任务汇报（§6.4.4） */
export interface TaskReport {
  id: string;
  taskId: string;
  type: ReportType;
  title: string;
  content: string;
  submitterId: string;
  submitterName: string;
  submitTime: string;
  /** 批阅 */
  reviewed: boolean;
  reviewRemark?: string;
  reviewUserId?: string;
  likes: number;
  /* 20261023-chenweihua：参与人结构化完成情况汇报（后端 collab_task_report 新增列） */
  /** MEMBER=参与人汇报 OWNER=负责人（含结项）汇报 */
  reportCategory?: 'MEMBER' | 'OWNER';
  /** 本周/阶段完成的工作事项 */
  workItems?: string;
  /** 是否完成任务：NULL 未表态 / 0 未完成 / 1 已完成 */
  finished?: 0 | 1 | null;
  /** 未完成时的完成百分比 */
  finishProgress?: number | null;
  /** 实际投入工时（小时） */
  actualHours?: number | null;
  /** 遇到什么问题 */
  problems?: string;
  /** 如何解决 */
  solutions?: string;
  /** 需要什么支持 */
  supports?: string;
  /** 下一步工作 */
  nextPlan?: string;
  /** 归属工作日 yyyy-MM-dd */
  workDate?: string;
  /** 负责人评价结论：undefined/null 未评价，true 认可，false 不认可 */
  reviewApproved?: boolean | null;
  reviewerName?: string;
  reviewTime?: string;
}

/**
 * 参与人完成情况汇报入参（与后端 OaTaskReportCreateDTO 12 分量对齐）。
 * 说明：content 为富文本「说明」，其余为结构化项，后端逐列落库、不参与状态计算。
 */
export interface ReportInput {
  taskId: string;
  /** 汇报类型，缺省 DAILY */
  type?: ReportType;
  /** 富文本说明 */
  content: string;
  workItems?: string;
  finished?: 0 | 1;
  finishProgress?: number;
  actualHours?: number;
  problems?: string;
  solutions?: string;
  supports?: string;
  nextPlan?: string;
  workDate?: string;
}

/** 成员汇报统计（后端 /oa/task/report/stats/{taskId}，任务详情汇报面板头部用） */
export interface MemberReportStat {
  userId: string;
  userName: string;
  /** OWNER=负责人 PARTICIPANT=参与人 */
  role: 'OWNER' | 'PARTICIPANT';
  /** 汇报次数（是否有汇报记录 = reportCount > 0） */
  reportCount: number;
  lastReportTime?: string;
  finished?: 0 | 1 | null;
  finishProgress?: number | null;
  /** 是否超时（已过计划结束日且未完成） */
  overdue: boolean;
  /** 未被负责人评价的汇报条数（>0 时不允许结项） */
  unreviewedCount: number;
}

/** 结项汇报中对单条参与人汇报的评价 */
export interface ClosingReviewItem {
  reportId: string;
  approved: boolean;
  reviewComment: string;
}

/** 负责人结项汇报入参：汇报内容 + 逐条评价 + 标记完成合一步（后端 OaTaskClosingReportDTO） */
export interface ClosingReportInput {
  taskId: string;
  content: string;
  /** 1=任务完成（后端直写 status=DONE、progress=100） */
  finished: 0 | 1;
  finishProgress?: number;
  reviews: ClosingReviewItem[];
}

/** 操作日志（§6.5.5，不可删除） */
export interface TaskLog {
  id: string;
  taskId: string;
  action: string;
  operatorId: string;
  operatorName: string;
  createTime: string;
  /** 变更前后（diff 对比用） */
  before?: string;
  after?: string;
  /** 强制填写原因的场景（截止时间/负责人/优先级） */
  reason?: string;
}

/** 风险事件（§6.5.6） */
export interface RiskEvent {
  id: string;
  taskId: string;
  type: RiskType;
  message: string;
  level: 'WARN' | 'ERROR';
  createTime: string;
  handled: boolean;
  handleTime?: string;
}

/** 分享链接（§6.4.2） */
export interface ShareLink {
  id: string;
  taskId: string;
  token: string;
  password?: string;
  perm: 'VIEW' | 'COMMENT' | 'UPLOAD' | 'EDIT';
  expireAt?: string;
  watermark: boolean;
  createTime: string;
  revoked: boolean;
  accessLog: { who: string; when: string }[];
}

/** 通知项（§6.4.5） */
export interface NotifyItem {
  id: string;
  taskId?: string;
  title: string;
  content: string;
  level: 'STRONG' | 'NORMAL';
  read: boolean;
  createTime: string;
}

/** 工时填报（§6.2.4 / §6.6.5③） */
export interface Worklog {
  id: string;
  taskId: string;
  userId: string;
  userName: string;
  workDate: string;
  hours: number;
  note: string;
  status: 'DRAFT' | 'APPROVED' | 'REJECTED';
}

/** 成本明细（§6.6.5③） */
export interface CostItem {
  id: string;
  taskId: string;
  type: 'LABOR' | 'MATERIAL' | 'OUTSOURCE';
  name: string;
  estCost: number;
  actualCost: number;
}

/** 关联关系（§6.6.5④） */
export interface TaskRelation {
  id: string;
  taskId: string;
  /** 关联目标任务（外部单据关联时可为空） */
  targetId?: string;
  /**
   * 关联任务标题（后端 task 类型关联时直接回填）
   * 20261107-chenweihua：表单回填「相关任务」时，目标任务可能已不在可见任务候选里，
   * 用后端带回的标题兜底，避免下拉框只剩一串裸 ID。
   */
  targetTitle?: string;
  type: RelationType;
  /** 外部单据（审批单/采购单/缺陷单） */
  refType?: 'APPROVAL' | 'PURCHASE' | 'BUG' | 'OTHER';
  refNo?: string;
}

/** 甘特图节点（自研渲染内核消费，§6.3.1/6.3.7） */
export interface GanttNode extends Task {
  children?: GanttNode[];
  /** 节点自带的前置依赖（后端 GanttTaskVO.dependencies 带回，甘特图画线用） */
  dependencies?: Dependency[];
  /** CPM 计算：总浮动/自由浮动（天） */
  totalFloat?: number;
  freeFloat?: number;
  critical?: boolean;
}

/** 任务统计（§6.1.3 全局看板数据） */
export interface TaskStatistics {
  total: number;
  doing: number;
  done: number;
  overdue: number;
  doneRate: number;
  avgCycleDays: number;
  /** 按状态计数 */
  byStatus: Record<string, number>;
  /** 按类型计数 */
  byType: Record<string, number>;
  /** 近 N 天 新增 vs 完成 趋势 */
  trend: { date: string; created: number; done: number }[];
  /** 成员负载（热力图数据） */
  memberLoad: { userId: string; name: string; total: number; done: number; overdue: number; workload: number }[];
}

/** 验收单（§6.2.5 / §6.6.5⑤） */
export interface Acceptance {
  id: string;
  taskId: string;
  method: AcceptMethod;
  /** PENDING=待验收（后端 result 0，会签/逐级未落定） */
  result: 'PASS' | 'REJECT' | 'PENDING';
  /** 驳回原因 */
  rejectReason?: string;
  /** 验收项清单 */
  items: { name: string; passed: boolean; opinion?: string; attachment?: string }[];
  /** 多维评分：质量/时效/成本（0-100），综合分 */
  scores: { quality: number; timeliness: number; cost: number; total: number };
  comment?: string;
  acceptorId: string;
  acceptorName: string;
  acceptTime: string;
}

/** 进度填报记录（§6.2.4） */
export interface ProgressLog {
  id: string;
  taskId: string;
  progress: number;
  note: string;
  userId: string;
  userName: string;
  createTime: string;
}

/* M3 企业级深度（P2） */

/** 自定义字段定义（P2-01） */
export interface TaskFieldDef {
  id?: string;
  projectId?: string;
  fieldKey: string;
  fieldName: string;
  fieldType: 'text' | 'number' | 'date' | 'select' | 'member';
  required?: number;
  options?: string;
  sortOrder?: number;
  enabled?: number;
}

/** 状态工作流配置（P2-02） */
export interface TaskStatusConfig {
  id?: string;
  projectId?: string;
  statusCode: number;
  statusName: string;
  sortOrder?: number;
  transitions?: string;
  enabled?: number;
}

/** 标签字典（P2-05） */
export interface TaskTag {
  id?: string;
  name: string;
  color?: string;
  useCount?: number;
}

/** 任务集（P2-06） */
export interface TaskSet {
  id?: string;
  projectId: string;
  name: string;
  sortOrder?: number;
}

/** 保存的筛选视图（P3-08） */
export interface TaskSavedView {
  id?: string;
  name: string;
  query: string;
}

/** 任务模板（P2-03） */
export interface TaskTemplate {
  id?: string;
  name: string;
  description?: string;
  projectId?: string;
  createTime?: string;
}

/** 自动化规则（P2-12） */
export interface TaskAutomation {
  id?: string;
  name: string;
  projectId?: string;
  triggerType: 'status_change' | 'created' | 'due' | 'field_change';
  triggerConfig?: string;
  actionType: 'notify' | 'set_field' | 'assign' | 'create_subtask';
  actionConfig?: string;
  enabled?: number;
}

/** 收集表单（P2-15） */
export interface TaskForm {
  id?: string;
  name: string;
  token?: string;
  projectId?: string;
  fieldMapping?: string;
  enabled?: number;
}

/** 看板列定义（M4 共享 TaskBoard） */
export interface BoardColumn {
  key: string;
  title: string;
  color?: string;
  statuses: TaskStatus[];
}

/** 计划基线（P2-07） */
export interface TaskBaseline {
  id: string;
  name: string;
  projectId?: string;
  version: number;
  isCurrent: number;
  createTime?: string;
}

/** 基线快照明细项（P2-07） */
export interface TaskBaselineItem {
  taskId: string;
  taskNo?: string;
  title?: string;
  planStart?: string;
  planEnd?: string;
  progress?: number;
  status?: number;
}
