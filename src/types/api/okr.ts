/**
 * OKR 目标管理系统 - 类型定义（前端唯一类型权威）
 *
 * 20261106-chenweihua：本文件与后端 `flowengine-okr-*` 的实际出参**逐字段对齐**，
 * 不再是前端自造的一套词汇。对齐依据（全部来自代码，非文档转述）：
 * - 实体：`flowengine-okr-domain/.../entity/FeOkr*.java` 的字段名；
 * - 视图记录：`ScoreApplicationService.CycleScoreRow`、`CheckinApplicationService.CalendarCell`、
 *   `MidTermInterventionService.{InterventionItem,Decision}`、`StatApplicationService.{RadarData,…}`、
 *   `TaskLinkApplicationService.{LinkSuggestion,LinkProfile}`、`OkrChainApplicationService.OkrChainView`、
 *   `TeamApplicationService.TeamOption`；
 * - 枚举：`flowengine-okr-domain/.../enums/*Enum.java` 的 **code（全小写）**。
 *
 * 🔴 三条贯穿全文件的口径，改动前先读：
 * 1. **ID 恒为 `string`**。`flowengine-server` 开着 `write-numbers-as-strings`，所有数字
 *    （含 19 位雪花 ID）下发即为 JSON 字符串；ID 一旦 `Number()` 会静默改写末几位。
 * 2. **普通数值声明为 `number`，由 `service/api/okr.ts` 统一归一**。
 *    不归一的话 `weight` 参与运算会变成字符串拼接（`'40' + 1 === '401'`），是最难查的一类假数据。
 * 3. **`char(1)` 标记列保持 `'0' | '1'`，不映射成 boolean**（`isCurrent`/`escalated`/
 *    `lockedFlag`/`isShared`/`blockerFlag`/`milestoneFlag`/`isPublic`）。
 *    后端 `@RequestParam boolean shared` 那种**入参**才是真 boolean，别和出参混为一谈。
 */

/* ==================== 通用响应外壳 ==================== */

/** 服务层统一返回形状（后端 `R` 的 `msg` 已在服务层归一为 `message`） */
export interface ApiResult<T = unknown> {
  code: number;
  message: string;
  data: T;
}

/** 分页结果（对齐后端 `PageResultVO`：`rows` 而非 `list`） */
export interface PageResult<T = unknown> {
  total: number;
  rows: T[];
  pageNum: number;
  pageSize: number;
}

/** `char(1)` 布尔标记列的取值 */
export type BoolFlag = '0' | '1';

/* ==================== 枚举（取值 = 后端 enum.code，全小写） ==================== */

/** 周期状态：后端 `CycleStatusEnum`，状态机**单向逐级** draft→active→scoring→archived */
export type CycleStatus = 'draft' | 'active' | 'scoring' | 'archived';

export const CYCLE_STATUS_LABEL: Record<CycleStatus, string> = {
  draft: '草稿',
  active: '进行中',
  scoring: '评分中',
  archived: '已归档'
};

export const CYCLE_STATUS_COLOR: Record<CycleStatus, string> = {
  draft: '#94A3B8',
  active: '#3B82F6',
  scoring: '#F59E0B',
  archived: '#64748B'
};

/** 状态流转顺序，与后端 `canTransition`（ordinal + 1）同一口径，只允许沿此序前进一步 */
export const CYCLE_STATUS_FLOW: CycleStatus[] = ['draft', 'active', 'scoring', 'archived'];

/** 目标 / KR 状态：后端 `ObjectiveStatusEnum`。🔴 无「暂停」态，KR 与目标共用同一取值域 */
export type ObjectiveStatus = 'draft' | 'active' | 'completed' | 'abandoned';

export const OBJECTIVE_STATUS_LABEL: Record<ObjectiveStatus, string> = {
  draft: '草稿',
  active: '进行中',
  completed: '已完成',
  abandoned: '已放弃'
};

export const OBJECTIVE_STATUS_COLOR: Record<ObjectiveStatus, string> = {
  draft: '#94A3B8',
  active: '#3B82F6',
  completed: '#10B981',
  abandoned: '#EF4444'
};

/** 终态（后端 `ObjectiveStatusEnum.isTerminal()`），终态不可再流转 */
export const OBJECTIVE_TERMINAL_STATUS: ObjectiveStatus[] = ['completed', 'abandoned'];

/** KR 类型：后端 `KrTypeEnum`。目标侧同用该取值域（`fe_okr_objective.objective_type`） */
export type KrType = 'committed' | 'aspirational';

export const KR_TYPE_LABEL: Record<KrType, string> = {
  committed: '承诺型',
  aspirational: '挑战型'
};

/**
 * 目标可见性档位：后端 `ObjectiveVisibilityEnum`（20261110，需求 8）。
 *
 * 中文与后端 enum 的 `label` 逐字一致。两点口径值得在前端也记住：
 * 1. `private` / `specified` 是**收窄档**（能盖掉部门与协作人的既有放行），
 *    其余四档是**叠加档**（只放大、不屏蔽上级经理的管辖）；
 * 2. `is_public` 不是独立开关，而是由档位反推的唯一例外 —— 只有 `public_wall` 上公开墙，
 *    所以表单里**不再单独提供「对外公开」开关**，否则同一件事在界面上有两个互相矛盾的真源。
 */
export type ObjectiveVisibility = 'private' | 'specified' | 'dept' | 'dept_sub' | 'company' | 'public_wall';

export const OBJECTIVE_VISIBILITY_LABEL: Record<ObjectiveVisibility, string> = {
  private: '仅自己可见',
  specified: '指定成员可见',
  dept: '仅本部门可见',
  dept_sub: '本部门及下级可见',
  company: '全公司可见',
  public_wall: '全公司可见并上公开墙'
};

/**
 * 展示顺序：由窄到宽，与后端 enum 的声明顺序一致。
 * 单选控件按这个顺序排，用户从上往下就是「越往下看得越广」，不需要再读文案才知道强弱。
 */
export const OBJECTIVE_VISIBILITY_ORDER: ObjectiveVisibility[] = [
  'private',
  'specified',
  'dept',
  'dept_sub',
  'company',
  'public_wall'
];

/** 默认档：与后端 `ObjectiveVisibilityEnum.DEFAULT`（DEPT_SUB）和建表列 DEFAULT 同一口径 */
export const OBJECTIVE_VISIBILITY_DEFAULT: ObjectiveVisibility = 'dept_sub';

/**
 * 指标类型：后端 `KrMetricTypeEnum`。
 * 🔴 只有这 4 档 —— 前端曾经的「金额 / 时长」后端没有对应枚举，
 * 单位（¥、天、小时）由 `unit varchar(32)` 承载，与指标类型是两个维度，不要靠类型枚举硬凑。
 */
export type MetricType = 'numeric' | 'percent' | 'milestone' | 'boolean';

export const METRIC_TYPE_LABEL: Record<MetricType, string> = {
  numeric: '数值',
  percent: '百分比',
  milestone: '里程碑',
  boolean: '是否'
};

/**
 * 指标方向：后端 `KrDirectionEnum`。
 * 🔴 increase/decrease 决定达成度分母的正负，标反会算出负进度；
 * maintain（保持区间）不参与进退计算。
 *
 * 中文与后端枚举 `label` 逐字一致（正向 / 逆向 / 保持）——同一个 code
 * 在前端界面和后端字典里出现两种说法，排查时无法判断哪个是配置口径。
 */
export type KrDirection = 'increase' | 'decrease' | 'maintain';

export const KR_DIRECTION_LABEL: Record<KrDirection, string> = {
  increase: '正向',
  decrease: '逆向',
  maintain: '保持'
};

/**
 * 信心度：后端 `ConfidenceEnum`，**3 档**。
 *
 * 20261106-chenweihua：前端原先把「owner 自报信心（4 档）」与「系统风险信号（3 档）」建成两个枚举，
 * 后端只有一个 `confidence` 列（打卡写入、健康检查读取）。既然对齐真实契约就只保留这 3 档：
 * 多出来的 HIGH/MEDIUM/LOW 无处落库，留着等于界面上能选、存下去变成别的值。
 */
export type Confidence = 'on_track' | 'at_risk' | 'off_track';

/**
 * 打卡粒度（后端 `CheckinGranularityEnum`）。
 *
 * 20261110-chenweihua：一张 KR 同周只允许一条周卡、同一天只允许一条日卡，
 * 两者互不冲突 —— 日卡是「今天的检查/记录」，周卡是「本周的汇报」，口径不重复。
 */
export type CheckinGranularity = 'week' | 'day';

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  on_track: '正常',
  at_risk: '有风险',
  off_track: '已偏航'
};

export const CONFIDENCE_COLOR: Record<Confidence, string> = {
  on_track: '#3B82F6',
  at_risk: '#F59E0B',
  off_track: '#EF4444'
};

/**
 * 健康检查：后端 `HealthCheckEnum`，中期干预扫描用它标注 KR 危险程度。
 * 与 `Confidence`（人自报）不同维度：这是系统按进度差算出来的。
 */
export type HealthCheck = 'healthy' | 'attention' | 'critical';

export const HEALTH_CHECK_LABEL: Record<HealthCheck, string> = {
  healthy: '健康',
  attention: '需关注',
  critical: '危险'
};

export const HEALTH_CHECK_COLOR: Record<HealthCheck, string> = {
  healthy: '#10B981',
  attention: '#F59E0B',
  critical: '#EF4444'
};

/**
 * 评分档位：后端 `ScoreLevelEnum`。
 * 🔴 后端没有「超越」档，达标即最高档（excellent）。
 */
export type ScoreLevel = 'excellent' | 'good' | 'poor';

export const SCORE_LEVEL_LABEL: Record<ScoreLevel, string> = {
  excellent: '达标',
  good: '基本达标',
  poor: '未达标'
};

export const SCORE_LEVEL_COLOR: Record<ScoreLevel, string> = {
  excellent: '#10B981',
  good: '#3B82F6',
  poor: '#EF4444'
};

/** 阻塞状态：后端 `BlockerStatusEnum`，4 态。「已升级」不是状态，见 `OkrBlocker.escalated` */
export type BlockerStatus = 'open' | 'resolving' | 'resolved' | 'closed';

export const BLOCKER_STATUS_LABEL: Record<BlockerStatus, string> = {
  open: '未解决',
  resolving: '处理中',
  resolved: '已解决',
  closed: '已关闭'
};

export const BLOCKER_STATUS_COLOR: Record<BlockerStatus, string> = {
  open: '#F59E0B',
  resolving: '#3B82F6',
  resolved: '#10B981',
  closed: '#94A3B8'
};

/**
 * 阻塞严重程度：后端 `BlockerApplicationService.SEVERITIES` 的白名单，非枚举类。
 *
 * 🔴 只列后端认的四个值。`blocker_type` 没有对应白名单（DDL 仅 `DEFAULT 'other'`，
 * 契约 Q14 也未拍板词表），故前端不造分类下拉，登记时不传该列由后端默认。
 */
export type BlockerSeverity = 'low' | 'medium' | 'high' | 'critical';

export const BLOCKER_SEVERITY_LABEL: Record<BlockerSeverity, string> = {
  low: '低',
  medium: '中',
  high: '高',
  critical: '紧急'
};

export const BLOCKER_SEVERITY_COLOR: Record<BlockerSeverity, string> = {
  low: '#94A3B8',
  medium: '#F59E0B',
  high: '#EF4444',
  critical: '#B91C1C'
};

/** 干预决策类型：后端 `InterventionTypeEnum`，封闭三选一，无「继续观察」 */
export type InterventionType = 'adjust_target' | 'adjust_resource' | 'abandon';

export const INTERVENTION_TYPE_LABEL: Record<InterventionType, string> = {
  adjust_target: '调整目标',
  adjust_resource: '调整资源',
  abandon: '放弃'
};

/** 变更动作：后端 `ChangeActionEnum`。中文描述在 `changeReason`，`action` 只用于筛选与配色 */
export type ChangeAction = 'create' | 'update' | 'delete' | 'abandon' | 'status_change' | 'lock' | 'link' | 'unlink';

export const CHANGE_ACTION_LABEL: Record<ChangeAction, string> = {
  create: '新建',
  update: '修改',
  delete: '删除',
  abandon: '放弃',
  status_change: '状态变更',
  lock: '锁定',
  link: '挂载',
  unlink: '解绑'
};

/** 变更对象类型：后端留痕 `target_type` 白名单 */
export type ChangeTargetType = 'cycle' | 'objective' | 'key_result' | 'score' | 'blocker';

export const CHANGE_TARGET_LABEL: Record<ChangeTargetType, string> = {
  cycle: '周期',
  objective: '目标',
  key_result: '关键结果',
  score: '评分',
  blocker: '阻塞项'
};

/** 任务关联类型：后端 `fe_okr_task_link.link_type` */
export type TaskLinkType = 'support' | 'milestone';

export const TASK_LINK_TYPE_LABEL: Record<TaskLinkType, string> = {
  support: '支撑',
  milestone: '里程碑'
};

/**
 * 通用关联的目标类型：后端 `fe_okr_relation.target_type` 的取值域。
 *
 * 20261110-chenweihua：码值逐条抄自 `RelationApplicationService` 的类型白名单，
 * 是**下划线口径**（`key_result`、`flow_instance`），而前端选择器组件用的是驼峰口径
 * （`keyResult`、`flowInstance`）。两套词汇的转换只允许发生在
 * `@/views/okr/utils/relateTarget` 那一对函数里，别处不许再各写一份映射 ——
 * 少一档或拼错一处在后端只是「该关联类型不支持」，页面不会报错，属于静默失败。
 */
export type OkrRelationTargetCode =
  'task' | 'project' | 'schedule' | 'flow_instance' | 'contract' | 'customer' | 'objective' | 'key_result';

/** 关联的源类型：后端只接受目标与 KR 作为源（`source_type` 白名单） */
export type OkrRelationSourceType = 'objective' | 'key_result';

/** 复盘状态：后端 `fe_okr_review.status` */
export type ReviewStatus = 'draft' | 'submitted';

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  draft: '草稿',
  submitted: '已提交'
};

/**
 * 汇报类型：后端 `ReportTypeEnum`。
 *
 * 20261110-chenweihua：`review` 这一档是**报告表里的复盘长文**，与 `fe_okr_review`
 * （四象限复盘、进学习库、参与评分）不是一回事。前端复盘一律走 `fe_okr_review`，
 * 本模块的汇报面板只做 day / week / month，避免同一目标下出现两个都能写「复盘」的入口。
 */
export type ReportType = 'day' | 'week' | 'month' | 'review';

export const REPORT_TYPE_LABEL: Record<ReportType, string> = {
  day: '日报',
  week: '周报',
  month: '月报',
  review: '复盘报告'
};

/** 汇报状态：后端 `ReportStatusEnum`，与复盘状态同取值但不共用类型（两张表的口径各自独立演进） */
export type ReportStatus = 'draft' | 'submitted';

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  draft: '草稿',
  submitted: '已提交'
};

/* ==================== 实体（字段名 = 后端实体字段名） ==================== */

/** OKR 周期（`FeOkrCycle`） */
export interface OkrCycle {
  id: string;
  cycleName: string;
  cycleCode: string | null;
  /** quarter / half_year / year，后端为自由文本列，无枚举约束 */
  cycleType: string | null;
  /** YYYY-MM-DD */
  startDate: string;
  endDate: string;
  weekCount: number;
  status: CycleStatus;
  /** 是否当前周期。全表至多一条 '1'，由 `POST /okr/cycle/{id}/current` 维护 */
  isCurrent: BoolFlag;
  deptId: string | null;
  remark: string | null;
  createTime: string;
  updateTime: string;
}

/** OKR 目标 O（`FeOkrObjective`） */
export interface OkrObjective {
  id: string;
  cycleId: string;
  /** 对齐树父目标；🔴 顶层为 '0'（后端 parent_id=0），不是 null/undefined */
  parentId: string;
  objectiveNo: string | null;
  title: string;
  description: string | null;
  /** 层级，由服务层按 parentId 推导，前端只读 */
  level: number;
  ownerId: string;
  /** 负责人姓名，后端 `@Translation` 回填，可能为空（用户中心查不到时） */
  ownerName: string | null;
  deptId: string | null;
  weight: number;
  /** 0-100，纯展示值，由 KR 加权算出，🔴 不接受前端写入 */
  progress: number;
  status: ObjectiveStatus;
  objectiveType: KrType | null;
  projectId: string | null;
  projectNo: string | null;
  isPublic: BoolFlag;
  /**
   * 可见性档位（20261110，需求 8）。
   * <p>
   * 数据库列 NOT NULL DEFAULT 'dept_sub'，正常行一定有值；声明为可选是因为
   * 超级表单实例的目标行来自另一条聚合接口，早期快照可能没带这一列。
   * 🔴 缺失时按默认档（本部门及下级可见）显示，与后端的「未声明走既有数据权限口径」同形。
   */
  visibility?: ObjectiveVisibility | null;
  /**
   * 协作人（= `specified` 档的指定成员）用户 id 列表，后端由 `fe_okr_objective_collaborator` 回填。
   * <p>
   * 🔴 只有 id、没有姓名：协作人表只存 user_id，`@Translation` 不支持 List 字段。
   * 因此重开编辑弹框时这一份名单只能显示人数，姓名在重新选择时由人员选择器带出。
   */
  collaboratorIds?: string[] | null;
  /** 附件 JSON 数组文本：[{"ossId":"..","name":"文件名","url":"访问路径"}]；null 表示没有附件 */
  attachJson: string | null;
  /**
   * 参与人 JSON 数组文本：[{"id":"..","name":".."}]；null 表示没有参与人。
   * 20261107-chenweihua：参与人可在该目标下新建 KR（后端按此名单做写权限判定）。
   */
  participantJson: string | null;
  /** 抄送人 JSON 数组文本：[{"id":"..","name":".."}]；仅接收通知，无写权限 */
  ccJson: string | null;
  abandonReason: string | null;
  sortOrder: number;
  createTime: string;
  updateTime: string;
  /**
   * 该目标下的 KR 数量（聚合值）。
   * <p>
   * 20261108-chenweihua：超级表单实例的「目标」tab 只拿到实例内的目标行，
   * 没有 KR 明细，KR 数与达成度由后端子查询聚合后随行返回。
   * 目标管理页自己算（前端有 KR 明细），这两个字段在那边不返回，故为可选。
   */
  krCount?: number;
  /** KR 达成度均值（0-100），null = 没有可评分的数据 */
  achievement?: number | null;
}

/** OKR 关键结果 KR（`FeOkrKeyResult`） */
export interface OkrKeyResult {
  id: string;
  objectiveId: string;
  cycleId: string;
  krNo: string | null;
  title: string;
  description: string | null;
  /**
   * 附件 JSON 数组文本：`[{"ossId":"..","name":"文件名","url":"访问路径"}]`；null 表示没有附件。
   * 20261110-chenweihua：四级附件（目标/KR/计划/任务），与 `fe_okr_objective.attach_json` 同构。
   */
  attachJson: string | null;
  metricType: MetricType | null;
  krType: KrType | null;
  direction: KrDirection | null;
  /** 展示单位（¥ / 天 / % / 次），与 metricType 是两个维度 */
  unit: string | null;
  startValue: number;
  targetValue: number;
  /** 🔴 只能由打卡写入（`KeyResultCmd` 刻意不含此字段），见 v3.1 §2 核心红线 */
  currentValue: number;
  ownerId: string;
  ownerName: string | null;
  deptId: string | null;
  weight: number;
  confidence: Confidence | null;
  /** 0-100，打卡后由服务层重算，前端只读 */
  progress: number;
  /** 引擎建议分 0-1（未评分为 null） */
  score: number | null;
  status: ObjectiveStatus;
  sortOrder: number;
  createTime: string;
  updateTime: string;
}

/** 每周打卡（`FeOkrCheckin`） */
export interface OkrCheckin {
  id: string;
  keyResultId: string;
  /**
   * 本次打卡对应的计划；20261110-chenweihua（计划层）：
   * 该 KR 下已有计划时后端强制要求填写（`CheckinApplicationService` 校验归属），
   * 存量无计划的老 KR 传 null 即可，不影响打卡。
   */
  planId: string | null;
  /** 本次打卡对应的支撑任务（可空；非空时必须属于 planId） */
  taskId: string | null;
  objectiveId: string;
  cycleId: string;
  /**
   * 周期内第几周（1 起）。
   *
   * 20261110-chenweihua（日打卡）：**日卡这里是 0 哨兵**，不是第 0 周。
   * 后端 `fe_okr_checkin.cycle_week` 是 NOT NULL 且日历/漏填提醒/最近信心度三处都按周取数，
   * 日卡没有周语义，落 0（合法周次经 validateWeek 恒 ≥1）以免污染这三处存量逻辑。
   */
  cycleWeek: number;
  /** 打卡粒度：week 周打卡 / day 日打卡；后端列有 DEFAULT 'week'，故恒有值 */
  granularity: CheckinGranularity;
  /** YYYY-MM-DD */
  checkinDate: string;
  currentValue: number;
  confidence: Confidence;
  progressDesc: string | null;
  /** 本次打卡是否同时登记了阻塞 */
  blockerFlag: BoolFlag;
  ownerId: string;
  ownerName: string | null;
  deptId: string | null;
  createTime: string;
}

/** 打卡日历单元格（`CheckinApplicationService.CalendarCell`，未打卡的周也占一格） */
export interface OkrCalendarCell {
  cycleWeek: number;
  checked: boolean;
  currentValue: number | null;
  confidence: Confidence | null;
  checkinDate: string | null;
}

/** 阻塞项（`FeOkrBlocker`） */
export interface OkrBlocker {
  id: string;
  keyResultId: string;
  objectiveId: string;
  cycleId: string;
  title: string;
  description: string | null;
  /** 后端无枚举约束，默认 'other' */
  blockerType: string | null;
  /** 后端无枚举约束，默认 'medium' */
  severity: string | null;
  status: BlockerStatus;
  /** 🔴 「已升级」是独立标记列，不与 status 混用 */
  escalated: BoolFlag;
  escalateTo: string | null;
  escalateTime: string | null;
  resolveDesc: string | null;
  ownerId: string;
  ownerName: string | null;
  deptId: string | null;
  dueDate: string | null;
  createTime: string;
  updateTime: string;
}

/** 评分记录（`FeOkrScore`） */
export interface OkrScore {
  id: string;
  cycleId: string;
  objectiveId: string;
  keyResultId: string;
  targetType: ChangeTargetType | null;
  ownerId: string;
  ownerName: string | null;
  deptId: string | null;
  /**
   * 🔴 引擎建议分 0-1；**可为 null**（`ScoringEngine.calcScore` 的 0 基线守卫：
   * 三值缺失或基线==目标时不出分，而不是给 0 分）。
   * 后端 `finalizeScore` 对无建议分的记录直接拒绝定稿，界面必须能表达「没分」，
   * 写成 `number` 就等于在 UI 上把「没做到」和「没填基线」压成同一个值。
   */
  suggestScore: number | null;
  /** 人工定稿分；未定稿为 null */
  finalScore: number | null;
  scoreLevel: ScoreLevel | null;
  /** 评分依据说明 */
  scoreBasis: string | null;
  /** 定稿理由（后端列名 adjust_reason，🔴 不叫 finalReason） */
  adjustReason: string | null;
  lockedFlag: BoolFlag;
  lockTime: string | null;
  scorerId: string | null;
  scoreTime: string | null;
  createTime: string;
  updateTime: string;
}

/**
 * 周期评分表行（`ScoreApplicationService.CycleScoreRow`，`GET /okr/score/sheet` 出参）。
 *
 * 全部是后端 join 好的**扁平标量**，页面不再自己拼对象 ——
 * naive-ui 表格遇到无 render 的对象列会 `String()` 成 `[object Object]`。
 * 🔴 后端**不返回** `weightedScore`（那是 Java 侧方法，不进 JSON），需要时前端按
 * `effectiveScore × weightShare` 现算。
 */
export interface OkrScoreSheetRow {
  keyResultId: string;
  objectiveId: string;
  title: string;
  ownerId: string;
  deptId: string;
  /** 绝对权重（库里 0-100），展示用 */
  weight: number;
  /** 引擎建议分 0-1；后端剔除「建议分与定稿分都没有」的行，仅在已定稿而建议分缺失时才为 null */
  suggestScore: number | null;
  finalScore: number | null;
  /** 生效分 = finalScore ?? suggestScore；后端保证非空（为空整行不进表） */
  effectiveScore: number;
  finalized: boolean;
  locked: boolean;
  scoreLevel: ScoreLevel | null;
  /** 归一化权重占比 0-1 */
  weightShare: number;
}

/** 变更留痕（`FeOkrChangeLog`） */
export interface OkrChangeLog {
  id: string;
  cycleId: string | null;
  targetType: ChangeTargetType;
  targetId: string;
  /** 动作类型 code（配色/筛选用它），中文描述看 changeReason */
  action: ChangeAction;
  /** 变更字段名；整对象变更时为 null */
  fieldName: string | null;
  /**
   * 🔴 jsonb 列，但 Java 侧声明为 `String` 且未挂 typeHandler：
   * MyBatis 走 `ResultSet.getString()` 拿到的是**jsonb 原文**，Jackson 再把它当普通字符串下发。
   * 因此这里收到的是 `"{\"progress\":30}"` 这种**带引号转义的 JSON 文本**，不是对象。
   * 展示时用 `views/okr/utils/changeLog` 的 `parseChangeValue()` 解析；解析失败就原样显示，不做兜底改写。
   */
  beforeValue: string | null;
  afterValue: string | null;
  changeReason: string | null;
  operatorId: string;
  operatorName: string | null;
  createTime: string;
}

/** 复盘（`FeOkrReview`） */
export interface OkrReview {
  id: string;
  cycleId: string;
  objectiveId: string | null;
  deptId: string | null;
  title: string;
  summary: string | null;
  /** 做得好（Keep） */
  goodPoints: string | null;
  /** 待改进（Improve） */
  badPoints: string | null;
  /** 经验沉淀（Learn） */
  learnings: string | null;
  /** 下一步动作 */
  nextActions: string | null;
  /** `owner_id` 可空（后端新建分支不自动填），为空时 ownerName 也翻译不出来 */
  ownerId: string | null;
  ownerName: string | null;
  status: ReviewStatus;
  /** 是否进学习库（'1' 才会被 `/review/library` 召回） */
  isShared: BoolFlag;
  createTime: string;
  updateTime: string;
}

/**
 * 汇报（`FeOkrReport`）：目标 / KR 的日报、周报、月报正文，按 KPTP 五段存。
 *
 * 20261110-chenweihua：与 `OkrCheckin` 是**两条独立记录链**，不要合并 ——
 * 打卡写指标数值并回写 KR 当前值、参与进度与风险计算；汇报只有叙述性正文，
 * 一个数都不写。所以同一周「打了卡」和「写了周报」可以同时存在，彼此不重复。
 *
 * `objectiveId` / `cycleId` 由后端从源对象继承（前端传了也不算），因此这里只读展示；
 * 审计列（`delFlag`/`tenantId`/`version`/`createBy`/`updateBy`）后端按登录态自填、
 * 前端不消费，与 `OkrRelation` 同一口径不声明，免得页面上出现一排没人读的 null。
 */
export interface OkrReport {
  id: string;
  /** 挂在哪：objective 目标 / key_result 关键结果 */
  sourceType: OkrRelationSourceType;
  sourceId: string;
  objectiveId: string;
  cycleId: string;
  reportType: ReportType;
  /**
   * 周期锚点 YYYY-MM-DD，由后端归一化后回传：
   * day 就是当天、week 是该周**周一**、month 是当月 1 号。
   */
  periodStart: string;
  /** Keep：本期完成了哪些 */
  keepText: string | null;
  /** Problem：遇到什么问题 */
  problemText: string | null;
  /** Try：准备尝试什么 */
  tryText: string | null;
  /** 本期未完成事项 */
  unfinishedText: string | null;
  /** Plan：下期任务 */
  planText: string | null;
  /** 作者主观信心度，可空且不参与风险趋势统计（打卡那个 confidence 才算数） */
  confidence: Confidence | null;
  status: ReportStatus;
  /** 汇报人昵称（后端 `@Translation` 现算，无对应表列） */
  reporterName: string | null;
  createTime: string;
  updateTime: string;
}

/** 上一周期复盘带过来的摘要（`ReviewApplicationService.LastCycleCarry`） */
export interface OkrLastCycleCarry {
  fromCycleId: string;
  reviewCount: number;
  summary: string | null;
}

/** KR ↔ 任务关联行（`FeOkrTaskLink`，只有关系，没有任务详情） */
export interface OkrTaskLink {
  id: string;
  keyResultId: string;
  objectiveId: string;
  cycleId: string;
  taskId: string;
  /** 20261110-chenweihua（计划层）：任务支撑的计划；null = 仅挂 KR 的历史关联 */
  planId: string | null;
  linkType: TaskLinkType | null;
  milestoneFlag: BoolFlag;
  sortOrder: number;
  /** transient 字段，不入库；仅在部分接口的内存对象上出现 */
  taskTitleSnapshot?: string | null;
  createTime: string;
}

/**
 * 通用关联行（`FeOkrRelation`）：目标 / KR 与八类业务对象之间的一条边。
 *
 * 20261110-chenweihua：与 `OkrTaskLink` 是**两张表、两种语义**，不要合并：
 * 任务关联带着 `linkType`/`milestoneFlag`/`sortOrder` 等 KR 拆解口径的业务列，
 * 链路视图、里程碑达成率、`/link/profile` 的统计全部读它；通用关联只需要「谁指向谁」。
 * 审计列（`delFlag`/`tenantId`/`version`/`updateBy`/`updateTime`）后端按登录态自填、
 * 前端不消费，故不声明，免得页面上出现一排没人读的 null。
 */
export interface OkrRelation {
  id: string;
  sourceType: OkrRelationSourceType;
  sourceId: string;
  targetType: OkrRelationTargetCode;
  targetId: string;
  createTime: string;
}

/**
 * 任务只读视图（`OkrTaskBriefDTO`，跨域网关，🔴 OKR 永不回写）。
 * `status` 是任务域 9 态 int，`progress` 是只读快照。
 */
export interface OkrTaskBrief {
  taskId: string;
  taskNo: string | null;
  title: string;
  status: number | null;
  statusLabel: string | null;
  priority: number | null;
  progress: number;
  ownerId: string | null;
  ownerName: string | null;
  /** 计划开始日（`collab_task.plan_start`）；20261110-chenweihua 为四级列表的时间列补齐 */
  startDate: string | null;
  dueDate: string | null;
  completeTime: string | null;
  finished: boolean;
  overdue: boolean;
}

/** 任务关联聚合信号（`TaskLinkApplicationService.LinkSuggestion`） */
export interface OkrLinkSuggestion {
  totalCount: number;
  finishedCount: number;
  overdueCount: number;
  /** 出现「任务全完成/里程碑全达成」信号，提示人去打卡，🔴 不代表 KR 已更新 */
  suggestUpdate: boolean;
  risk: boolean;
  message: string | null;
}

/** 任务关联画像（`TaskLinkApplicationService.LinkProfile`） */
export interface OkrLinkProfile {
  supportCount: number;
  milestoneCount: number;
  finishedCount: number;
  reachedMilestoneCount: number;
  overdueCount: number;
  overdueMilestoneCount: number;
  suggestUpdate: boolean;
  risk: boolean;
}

/** 项目只读视图（`OkrProjectBriefDTO`，🔴 只读，P3 决策） */
export interface OkrProjectBrief {
  projectId: string;
  projectNo: string | null;
  projectName: string | null;
  progress: number | null;
  status: string | null;
  statusLabel: string | null;
  managerId: string | null;
  startDate: string | null;
  endDate: string | null;
  budget: number | null;
}

/** 团队选项（`TeamApplicationService.TeamOption`，名称来自 sys_dept 真实部门名） */
export interface OkrTeam {
  id: string;
  name: string;
}

/* ==================== 中期干预 ==================== */

/** 强制干预清单项（`MidTermInterventionService.InterventionItem`） */
export interface OkrInterventionItem {
  keyResultId: string;
  keyResultTitle: string;
  ownerId: string;
  deptId: string;
  objectiveId: string;
  cycleWeek: number;
  expectedProgress: number;
  actualProgress: number;
  health: HealthCheck;
  reasons: string[];
}

/** 一次已落库的干预决策（`MidTermInterventionService.Decision`） */
export interface OkrInterventionDecision {
  keyResultId: string;
  type: InterventionType;
  reason: string;
  operatorId: string;
  operatorName: string | null;
  decideTime: string;
}

/* ==================== 统计 ==================== */

/** 看板汇总（`StatApplicationService.SummaryData`） */
export interface OkrSummary {
  objectiveCount: number;
  krCount: number;
  onTrackCount: number;
  atRiskCount: number;
  offTrackCount: number;
  /** KR 平均得分 0-1；🔴 该范围内一条评分都没有时后端返回 null，界面要显示 `--` 而不是 0 */
  avgScore: number | null;
}

/**
 * 跨周期趋势的一个点（`GET /okr/stat/trend`，后端 `StatApplicationService.cycleTrend`）。
 *
 * 20261110-chenweihua：比率字段全部是 0-1 的 `number | null`，与 `OkrSummary` / `OkrRadarData`
 * 同一口径 —— 后端逐周期复用 summary 与 radar 取数，所以同一个周期在这里和在单周期视角
 * 必然是同一个数。🔴 无数据是 null 不是 0：画成 0 会凭空出现「这个周期达成率归零」的深谷。
 * 周期状态也一并回传，让界面能把归档周期与进行中的周期在视觉上分开。
 */
export interface OkrCycleTrendRow {
  /** 19 位雪花 ID，全链路 string，不进数字归一名单 */
  cycleId: string;
  cycleName: string;
  /** 周期开始日 yyyy-MM-dd，x 轴刻度与 tooltip 标题都用它 */
  startDate: string;
  endDate: string;
  /** 归档周期也出点（后端不筛状态），否则趋势线会在换季处断一截 */
  status: CycleStatus;
  objectiveCount: number;
  krCount: number;
  avgScore: number | null;
  achievementRate: number | null;
  checkinRate: number | null;
  /** 未了结阻塞条数（resolved / closed 不计） */
  openBlockerCount: number;
}

/**
 * 目标逐周进度曲线的一个点（`GET /okr/stat/objectiveTrend`）。
 *
 * 只覆盖**已经过去的周次**：晚于今天的周后端直接不返回，界面也就不会画出一段
 * 「未来一定完成到某个数」的假上升。🔴 某周之前一条周卡都没有时 `progress` 是 null
 * （「没有事实」），不是 0（「做了但没进展」），连线要断开而不是贴地。
 */
export interface OkrWeeklyProgressRow {
  /** 周期内第几周（周一为一周首日），与打卡记录同一编号口径 */
  cycleWeek: number;
  weekStart: string;
  /** 截至该周的最后一次周卡读数加权出的进度 0-100 */
  progress: number | null;
  /** 截至该周累计的打卡条数，用于区分「没打卡」与「打了卡但读数没变」 */
  checkinCount: number;
}

/** 雷达维度 key（后端 `StatApplicationService` 固定这 5 个比率） */
export type RadarDimension = 'achievementRate' | 'progressRate' | 'healthyRate' | 'checkinRate' | 'blockerFreeRate';

export const RADAR_DIMENSION_LABEL: Record<RadarDimension, string> = {
  achievementRate: '达成率',
  progressRate: '进度率',
  healthyRate: '健康率',
  checkinRate: '打卡率',
  blockerFreeRate: '无阻塞率'
};

/** 雷达绘制顺序，与后端 dimensions map 的键集一致 */
export const RADAR_DIMENSIONS: RadarDimension[] = [
  'achievementRate',
  'progressRate',
  'healthyRate',
  'checkinRate',
  'blockerFreeRate'
];

/** 雷达数据（`StatApplicationService.RadarData`）。🔴 单团队一组值，无 target/actual 双系列 */
export interface OkrRadarData {
  /**
   * 5 维比率，取值 **0-1**（后端 `StatAggregator.ratio` / `weightedAverage` 都 clamp 到 0-1），
   * 展示成百分数要 ×100。无数据的维度后端给 null（刻意不是 0），渲染时必须区分两者。
   */
  dimensions: Partial<Record<RadarDimension, number>>;
  /** 参与统计的 KR 数（样本量，后端注释明确要求标注「基于 N 条」） */
  keyResultCount: number;
  openBlockerCount: number;
}

/** 质量数据（`StatApplicationService.QualityData`） */
export interface OkrQualityData {
  /** 信心度分布，键为 Confidence code */
  confidenceDistribution: Record<string, number>;
  openBlockerCount: number;
  keyResultCount: number;
}

/** 达成档位分布（`GET /okr/stat/distribution`，键为 ScoreLevel code） */
export type OkrDistribution = Record<string, number>;

/** 对齐树下钻节点（`StatApplicationService.AlignmentNode`，后端已装配 children） */
export interface OkrAlignmentNode {
  objectiveId: string;
  title: string;
  ownerId: string;
  deptId: string;
  level: number;
  weight: number;
  /** 目标自身的进度列（0-100）。后端是包装类型 `Integer`，直接来自 `fe_okr_objective.progress`，未填即为 null */
  progress: number | null;
  /**
   * 子树 KR 加权平均进度，0-1（后端除以 100 后夹到 0-1）。
   * 🔴 该目标下没有 KR、或 KR 的 progress 全空时为 null —— 不是 0，界面要显示 `--`。
   */
  avgProgress: number | null;
  keyResultCount: number;
  children: OkrAlignmentNode[];
}

/* ==================== 链路视图（KR → 任务 → 项目） ==================== */

/** `OkrChainApplicationService.KeyResultNode` */
export interface OkrChainKeyResult {
  keyResultId: string;
  objectiveId: string;
  title: string;
  ownerId: string;
  deptId: string;
  progress: number;
  currentValue: number;
  targetValue: number;
  weight: number;
}

/** `OkrChainApplicationService.TaskNode` */
export interface OkrChainTask {
  taskId: string;
  taskNo: string | null;
  title: string;
  status: number | null;
  statusLabel: string | null;
  progress: number;
  finished: boolean;
  overdue: boolean;
  linkType: TaskLinkType | null;
  milestone: boolean;
  ownerId: string | null;
}

/** `OkrChainApplicationService.OkrChainView` */
export interface OkrChainView {
  keyResult: OkrChainKeyResult;
  tasks: OkrChainTask[];
  project: OkrProjectBrief | null;
}

/* ==================== 查询入参 ==================== */

/**
 * 列表查询条件。
 *
 * 🔴 分页用后端字段名 `pageNum`（不是 `page`）；各接口只消费自己有的过滤项，
 * 多余的键后端忽略（`@RequestParam(required=false)`），故此处按并集声明。
 */
export interface OkrQuery {
  pageNum?: number;
  pageSize?: number;
  cycleId?: string;
  objectiveId?: string;
  keyResultId?: string;
  taskId?: string;
  ownerId?: string;
  /** 团队维度在后端即部门维度 */
  deptId?: string;
  targetType?: string;
  targetId?: string;
  action?: string;
  status?: string;
  keyword?: string;
  /** 复盘学习库召回条数 */
  limit?: number;
}

/* ==================== 写入入参（字段集 = 后端 Cmd / 实体可写列） ==================== */

/** `CycleCmd` */
export interface OkrCycleCmd {
  id?: string;
  cycleName: string;
  cycleCode?: string;
  cycleType?: string;
  startDate: string;
  endDate: string;
  deptId?: string;
  remark?: string;
}

/** `ObjectiveCmd`。🔴 无 status / level：状态由专用端点流转，层级由服务端按 parentId 推导 */
export interface OkrObjectiveCmd {
  id?: string;
  cycleId: string;
  /** 顶层传 '0' */
  parentId?: string;
  title: string;
  description?: string;
  ownerId: string;
  deptId?: string;
  weight?: number;
  objectiveType?: KrType;
  projectId?: string;
  projectNo?: string;
  isPublic?: BoolFlag;
  /**
   * 可见性档位（20261110，需求 8）。
   * <p>
   * null/undefined = 不改档位（后端沿用既有值，也不重算 is_public）；带值时后端按档位反推
   * `is_public`（只有 public_wall 是 '1'），所以**这一份 cmd 不需要再单独提交 isPublic**。
   * 🔴 只有负责人 / 创建人（或超管）能改，否则后端直接报错。
   */
  visibility?: ObjectiveVisibility;
  /**
   * 指定成员（= 协作人）的用户 id 全量名单。
   * <p>
   * 语义与 participantJson 一致：null = 不动既有名单，`[]` = 显式清空，带值 = 整份覆盖。
   * 只有 `visibility='specified'` 时后端才按这份名单放行，其余档位它不参与判定。
   */
  collaboratorIds?: string[];
  /** 附件 JSON 数组文本；编辑弹框总是提交完整数组，"[]" 表示清空 */
  attachJson?: string;
  /**
   * 参与人 JSON 数组文本；null/undefined = 不修改既有名单，"[]" = 显式清空。
   * 20261107-chenweihua：编辑弹框总是提交完整数组（含空数组），避免改标题时把参与人冲掉。
   */
  participantJson?: string;
  /** 抄送人 JSON 数组文本；语义同 participantJson */
  ccJson?: string;
  sortOrder?: number;
}

/** `KeyResultCmd`。🔴 无 currentValue/progress/score —— 打卡是唯一的进度写入口 */
export interface OkrKeyResultCmd {
  id?: string;
  objectiveId: string;
  title: string;
  description?: string;
  /**
   * 附件 JSON 数组文本。后端口径：**不传（undefined）= 不改**，**`'[]'` = 清空**，
   * 带值 = 整份覆盖。编辑弹框总是提交完整数组（附件区没动过就原样回传）。
   */
  attachJson?: string;
  metricType?: MetricType;
  krType?: KrType;
  direction?: KrDirection;
  unit?: string;
  startValue: number;
  targetValue: number;
  ownerId: string;
  deptId?: string;
  weight?: number;
  sortOrder?: number;
  /**
   * 计划与支撑任务；20261110-chenweihua（计划层）。
   *
   * 🔴 只在 `POST /okr/keyResult/createWithPlan` 上有意义，且**至少一条计划、
   * 每条计划至少一个任务**（后端同一事务校验，任一不满足整体回滚）；
   * 老的 `/okr/keyResult` 不读这个字段，目标内联建 KR 等既有流程行为不变。
   */
  plans?: OkrPlanCmd[];
}

/** 打卡入参：后端 Body 直接收 `FeOkrCheckin`，此处只列前端可填的列 */
export interface OkrCheckinInput {
  keyResultId: string;
  /** 20261110-chenweihua（计划层）：该 KR 已有计划时必填，且必须属于该 KR */
  planId?: string;
  /** 支撑任务；非空时后端校验它挂在同一个 planId 下 */
  taskId?: string;
  /** 周卡必填；日卡不用传，后端一律改写成 0 哨兵 */
  cycleWeek?: number;
  currentValue: number;
  confidence: Confidence;
  progressDesc?: string;
  blockerFlag?: BoolFlag;
  /** 不传按周卡处理（后端老口径），日打卡 tab 显式传 'day' */
  granularity?: CheckinGranularity;
  /** YYYY-MM-DD；日卡可补录往日，缺省后端取今天 */
  checkinDate?: string;
}

/** 阻塞登记入参：后端 Body 直接收 `FeOkrBlocker`（objectiveId/cycleId 由后端从 KR 继承，不传） */
export interface OkrBlockerInput {
  keyResultId: string;
  title: string;
  description?: string;
  blockerType?: string;
  /** 后端白名单 low/medium/high/critical；空值由后端默认 medium */
  severity?: BlockerSeverity;
  ownerId?: string;
  dueDate?: string;
}

/**
 * 阻塞面板的动作类型，与 `BlockerController` 的写入口一一对应。
 *
 * 🔴 `resolve` / `close` / `escalate` 三个动作必须带正文（说明或升级对象），
 * 其余三个只需 id —— 面板与页面之间用这一个联合类型对齐，不用字符串裸传。
 */
export type OkrBlockerAction = 'resolving' | 'resolve' | 'escalate' | 'withdraw' | 'close' | 'remove';

export interface OkrBlockerActionPayload {
  id: string;
  action: OkrBlockerAction;
  /** resolve/close 传说明，escalate 传升级对象 userId，其余为 undefined */
  value?: string;
}

/**
 * 复盘入参：后端 Body 直接收 `FeOkrReview`（对象整体透传，不是精简 Cmd）。
 *
 * 20261106-chenweihua 补齐 `ownerId` / `deptId`：`ReviewApplicationService.saveDraft`
 * 新建分支直接 insert 传进来的实体，**不会**自己填负责人；
 * 少传这两个字段落库就是 null，而 `ownerName` 由 `@Translation(mapper="ownerId")` 现算 ——
 * 于是列表上既没有署名也没有归属部门，学习库里的复盘不知道是谁写的。
 */
export interface OkrReviewInput {
  id?: string;
  cycleId: string;
  /** 关联目标；`objective_id` 可空，周期级复盘不挂在某个 O 上 */
  objectiveId?: string;
  deptId?: string;
  ownerId?: string;
  /** NOT NULL，草稿也必须有标题 */
  title: string;
  summary?: string;
  goodPoints?: string;
  badPoints?: string;
  learnings?: string;
  nextActions?: string;
}

/**
 * 汇报写入参：后端 `POST /okr/report` 的 body **直接收 `FeOkrReport` 实体**。
 *
 * 20261110-chenweihua：只有下面这些列由调用方提供 ——
 * `objectiveId` / `cycleId` 由服务层从源对象继承（防止一份报告自称属于另一条目标），
 * `status` 不传按草稿落，`periodStart` 在 day/week/month 三档必填（后端按类型再归一化成
 * 当天 / 该周周一 / 当月 1 号，所以周报随便填周几都落进同一周，改不动第二份）。
 * 改（`/update`）用的是同一个形状，但后端只取五段正文 + 信心度 + 周期锚点，
 * 归属对象与类型不可改，故入参不带 id（id 走路径参数）。
 */
export interface OkrReportInput {
  sourceType: OkrRelationSourceType;
  sourceId: string;
  reportType: ReportType;
  /** YYYY-MM-DD */
  periodStart: string;
  keepText?: string;
  problemText?: string;
  tryText?: string;
  unfinishedText?: string;
  planText?: string;
  confidence?: Confidence;
  status?: ReportStatus;
}

/** `ChangeLogCmd`（手动补记留痕；业务变更由后端自动写，前端一般不必调） */
export interface OkrChangeLogInput {
  targetType: ChangeTargetType;
  targetId: string;
  cycleId?: string;
  action: ChangeAction;
  fieldName?: string;
  beforeValue?: string;
  afterValue?: string;
  reason?: string;
}

/** 任务挂载入参：后端 Body 直接收 `FeOkrTaskLink` */
export interface OkrTaskLinkInput {
  keyResultId: string;
  taskId: string;
  /** 20261110-chenweihua（计划层）：挂到具体计划；不传则仅挂 KR */
  planId?: string;
  linkType?: TaskLinkType;
  milestoneFlag?: BoolFlag;
  sortOrder?: number;
}

/**
 * 通用关联写入参：后端 `POST /okr/relation` 的 body **直接收 `FeOkrRelation` 实体**，
 * 但只有这四列由调用方提供（id 由后端生成，审计列由登录态填充）。
 *
 * 🔴 四个字段都是必填：`RelationApplicationService.add` 逐条校验「源/目标类型与 id
 * 不能为空」，少传一个直接抛 `ServiceException`，中文提示由页面原样透出。
 */
export interface OkrRelationInput {
  sourceType: OkrRelationSourceType;
  sourceId: string;
  targetType: OkrRelationTargetCode;
  targetId: string;
}

/**
 * 由 KR 拆解出任务的后端 `OkrTaskCreateCmd`（跨域写：委托任务域创建）。
 *
 * 字段名与后端命令对象 1:1；`planStart/planEnd` 是 `LocalDateTime`，
 * 下发格式为 `yyyy-MM-dd HH:mm:ss`（后端自定义 formatter，不是 ISO 的 `T` 分隔）。
 */
export interface OkrTaskCreateCmd {
  title: string;
  description?: string;
  ownerId?: string;
  deptId?: string;
  planStart?: string;
  planEnd?: string;
  projectId?: string;
}

// ============================================================================
// 计划层（OkrPlan）—— 2026-11-10 作者：chenweihua
// ============================================================================
//
// 【为什么加这一层】原结构是 周期 → 目标 → KR → 任务，KR 下面直接挂任务，落地时缺
// 一个「怎么干」的中间层。现在补齐为五级：周期 → 目标 → KR → 计划 → 任务，
// 规则由后端在同一事务里校验：**新建 KR 至少 1 条计划、每条计划至少 1 个支撑任务**。
//
// 【为什么没有 plan_no / status 列】
// - 序号（`1.1.1.1`）是同级序号派生出来的展示值，落库就得在插入/删除/重排时维护，
//   一处算错整列错位；前端渲染时按索引现算，永远与界面一致。
// - 计划状态是任务状态的汇总（全部完成=已完成、有超期未完成=已超期…），
//   落库必然与任务不一致，所以只在读接口里由后端算好返回。
//
// 【任务从哪来】任务本体仍是协同任务 `collab_task`，OKR 零写入；
// `fe_okr_task_link` 新增可空列 `plan_id` 表示「这个任务支撑哪个计划」。
// 历史关联 plan_id 为 null：这类任务只在 KR 详情的「关联任务」里看，
// 🔴 不进 `/okr/plan/tree` —— 清单的「计划」列必须是真实计划，
// 造一个 planId=null 的伪计划会让编辑弹窗提交空主键、打卡校验也会误判。

/** 计划状态（由该计划下任务派生，后端无独立列） */
export type OkrPlanStatus = 'not_started' | 'in_progress' | 'completed' | 'overdue';

/**
 * 计划节点（后端 `PlanApplicationService.OkrPlanNode`，`GET /okr/plan/list/{krId}` 返回）。
 *
 * 🔴 主键字段名是 `planId` 而不是 `id`：后端的聚合视图统一按「层名 + Id」命名
 * （cycleId / objectiveId / krId / planId / taskId），整棵树一套口径；
 * 这里跟着它走，页面就不必再写一层字段改名。
 *
 * `objectiveId / cycleId / deptId` 不在视图里 —— 计划表虽有这三列（为免 join 的冗余），
 * 但按 krId 取的那份数据用不到，前端就不声明，免得页面上多出一排恒为 null 的字段。
 */
export interface OkrPlan {
  planId: string;
  /** 所属关键结果 */
  krId: string;
  title: string;
  description: string | null;
  /** 附件 JSON 数组文本：`[{"ossId":"..","name":"文件名","url":"访问路径"}]`；null 表示没有附件 */
  attachJson: string | null;
  /** `yyyy-MM-dd` */
  startDate: string | null;
  /** `yyyy-MM-dd` */
  endDate: string | null;
  ownerId: string | null;
  ownerName: string | null;
  /** 计划状态：由该计划下任务派生，只读 */
  status: OkrPlanStatus;
  sortOrder: number;
  /** 支撑任务：与 `/okr/plan/tree` 的叶子同形 */
  tasks: OkrPlanTreeTask[];
}

/** 计划新建/修改入参（`POST /okr/plan`、`/okr/plan/update`） */
export interface OkrPlanCmd {
  id?: string;
  krId: string;
  title: string;
  description?: string;
  /** 附件 JSON 数组文本；不传=不改，`'[]'`=清空，带值=整份覆盖（口径同 KR/目标） */
  attachJson?: string;
  /** `yyyy-MM-dd`；两者都有时后端校验 startDate <= endDate */
  startDate?: string;
  /** `yyyy-MM-dd` */
  endDate?: string;
  /** 缺省由后端取所属 KR 的负责人 */
  ownerId?: string;
  deptId?: string;
  sortOrder?: number;
  /**
   * 支撑任务（可空）。只在「随 KR 一起创建」时参与 `每条计划至少一个任务` 的校验：
   * 后端先建计划，再用这些字段批量建协同任务并回填 link.plan_id。
   */
  tasks?: OkrTaskCreateCmd[];
}

/**
 * 四级树形列表的叶子节点（任务）：`GET /okr/plan/tree` 一次返回整棵树。
 *
 * 后端按层各查一次（周期/目标/KR/计划/任务关联 + 一次任务快照），最坏 5 条 SQL，
 * 没有 N+1；日期一律是 `yyyy-MM-dd` 字符串，避免 LocalDateTime 的时区/格式歧义。
 */
export interface OkrPlanTreeTask {
  taskId: string;
  taskNo: string | null;
  title: string;
  status: string | null;
  statusLabel: string | null;
  /** 任务的计划开始日 `yyyy-MM-dd` */
  startDate: string | null;
  /** 任务的计划结束日 `yyyy-MM-dd`（plan_end 为空时后端回落 due_date） */
  endDate: string | null;
  ownerName: string | null;
  finished: boolean;
  overdue: boolean;
}

/** 计划节点（含其下任务） */
export interface OkrPlanTreePlan {
  planId: string;
  title: string;
  /** 计划窗口起止：列表里「开始时间/结束时间」两列与计划做合并单元格 */
  startDate: string | null;
  endDate: string | null;
  status: OkrPlanStatus;
  tasks: OkrPlanTreeTask[];
}

/** KR 节点（含其下计划） */
export interface OkrPlanTreeKr {
  krId: string;
  title: string;
  ownerName: string | null;
  progress: number | null;
  status: string | null;
  plans: OkrPlanTreePlan[];
}

/** 目标节点（含其下 KR） */
export interface OkrPlanTreeObjective {
  objectiveId: string;
  name: string;
  ownerName: string | null;
  startDate: string | null;
  endDate: string | null;
  krs: OkrPlanTreeKr[];
}

/** 周期节点（树根，含其下目标） */
export interface OkrPlanTreeCycle {
  cycleId: string;
  cycleName: string;
  /** 周期展示串，如 `2026-10-01~2026-12-31` */
  periodLabel: string | null;
  objectives: OkrPlanTreeObjective[];
}

/** 四级树形列表整棵树 */
export interface OkrPlanTreeView {
  cycles: OkrPlanTreeCycle[];
}

/** 打卡表单「支撑任务」下拉项（由计划树下的任务拍平而来） */
export interface OkrCheckinTaskOption {
  label: string;
  value: string;
}

/**
 * 打卡表单「支撑计划」下拉项。
 * 口径：`planOptions.length > 0` 即「该 KR 已拆计划，打卡必须带 planId」
 * （与后端 `CheckinApplicationService.assertPlanTaskMatched` 同一判据）。
 */
export interface OkrCheckinPlanOption extends OkrCheckinTaskOption {
  tasks: OkrCheckinTaskOption[];
}
