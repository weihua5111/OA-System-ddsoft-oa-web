/**
 * OKR 目标管理系统 - 类型定义（前端唯一类型权威）
 *
 * 设计约束（对齐 docs/OKR目标管理系统-方案-v3.1.md §3 数据模型）：
 * - 本文件为前端唯一类型权威，后端 DTO 字段须 1:1 映射；
 * - 枚举用「字面量联合 type + 同名 LABEL/COLOR 字典」，与 collab-task.ts 保持一致；
 * - 🔴 核心红线（v3.1 §2）：任务完成 ≠ KR 达成。
 *   KR.currentValue 仅由 CheckIn 打卡写入；任务/项目进度只读展示，永不回写 KR。
 * - ApiResult/PageResult 本文件内自包含，不依赖 project/index.ts（该文件有历史重复标识符缺陷）。
 */

/* ==================== 通用响应 ==================== */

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

/* ==================== 枚举（字面量联合） ==================== */

/**
 * 指标类型（KR 度量口径）
 * - NUMBER  数值型：直接比对 current / target
 * - PERCENT 百分比型：带 % 单位
 * - CURRENCY金额型：带 ¥ 单位
 * - DURATION时长型：单位为天/周，倒计时维度
 */
export type MetricType = 'NUMBER' | 'PERCENT' | 'CURRENCY' | 'DURATION';

export const METRIC_TYPE_LABEL: Record<MetricType, string> = {
  NUMBER: '数值',
  PERCENT: '百分比',
  CURRENCY: '金额',
  DURATION: '时长'
};

/** 指标单位后缀（展示时拼在数值后） */
export const METRIC_TYPE_UNIT: Record<MetricType, string> = {
  NUMBER: '',
  PERCENT: '%',
  CURRENCY: '¥',
  DURATION: '天'
};

/**
 * KR 类型（v3.1 §M3：目标性质区分）
 * - COMMITTED 承诺型：必须达成，未达成要解释并影响评分
 * - ASPIRATIONAL 挑战型：允许不达成，不惩罚
 */
export type KrType = 'COMMITTED' | 'ASPIRATIONAL';

export const KR_TYPE_LABEL: Record<KrType, string> = {
  COMMITTED: '承诺型',
  ASPIRATIONAL: '挑战型'
};

/**
 * 信心度（v3.1 §M4：每周打卡填写）
 * 🔴 关键设计：信心度「不惩罚」——它只用于风险识别与干预触发，不参与评分计算。
 */
export type Confidence = 'HIGH' | 'MEDIUM' | 'LOW' | 'AT_RISK';

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  HIGH: '信心高',
  MEDIUM: '信心中',
  LOW: '信心低',
  AT_RISK: '有风险'
};

/** 信心度主题色（低风险→蓝，高风险→红，与 StatusBadge 同一套色板） */
export const CONFIDENCE_COLOR: Record<Confidence, string> = {
  HIGH: '#3B82F6',
  MEDIUM: '#8B5CF6',
  LOW: '#F59E0B',
  AT_RISK: '#EF4444'
};

/**
 * 风险状态（🔴 与 Confidence 严格区分，架构设计 §4裁定）
 *
 * 为什么必须分开：Confidence 是「KR owner 每周打卡自报的信心度」（四档，v3.1 §M4），
 * RiskLevel 是「系统根据达成率/阻塞/逾期聚合出的风险信号」（三档，v3.1 §M5）。
 * 混用会断掉 v3.1 §2 联动规则第 3 条「KR 信心度 at-risk → 关联任务打风险提示」的语义链。
 * 二者的映射由 utils/score.ts 的 calcRiskLevel() 计算，不互相替代。
 */
export type RiskLevel = 'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK';

export const RISK_LEVEL_LABEL: Record<RiskLevel, string> = {
  ON_TRACK: '进展正常',
  AT_RISK: '存在风险',
  OFF_TRACK: '已偏离'
};

export const RISK_LEVEL_COLOR: Record<RiskLevel, string> = {
  ON_TRACK: '#3B82F6',
  AT_RISK: '#F59E0B',
  OFF_TRACK: '#EF4444'
};

/**
 * 达成度档位（v3.1 §M6：三档达成）
 * 评分引擎输出的达成区间，0 基线守卫在 score.ts 实现。
 */
export type Achievement = 'EXCEEDED' | 'ACHIEVED' | 'MISSED';

export const ACHIEVEMENT_LABEL: Record<Achievement, string> = {
  EXCEEDED: '超越',
  ACHIEVED: '达成',
  MISSED: '未达成'
};

/** 达成度主题色 */
export const ACHIEVEMENT_COLOR: Record<Achievement, string> = {
  EXCEEDED: '#10B981',
  ACHIEVED: '#3B82F6',
  MISSED: '#EF4444'
};

/** 目标层级（对齐树深度，v3.1 §3.1 parent_id/level） */
export type ObjectiveLevel = 'COMPANY' | 'DEPT' | 'TEAM' | 'INDIVIDUAL';

export const OBJECTIVE_LEVEL_LABEL: Record<ObjectiveLevel, string> = {
  COMPANY: '公司级',
  DEPT: '部门级',
  TEAM: '团队级',
  INDIVIDUAL: '个人级'
};

/**
 * 目标状态机（v3.1 §M2）
 * DRAFT 草稿 → ACTIVE 进行中 → DONE 已完成
 * 旁路：PAUSED 暂停 / ABANDONED 已放弃（放弃必填原因）
 */
export type ObjectiveStatus = 'DRAFT' | 'ACTIVE' | 'DONE' | 'PAUSED' | 'ABANDONED';

export const OBJECTIVE_STATUS_LABEL: Record<ObjectiveStatus, string> = {
  DRAFT: '草稿',
  ACTIVE: '进行中',
  DONE: '已完成',
  PAUSED: '已暂停',
  ABANDONED: '已放弃'
};

export const OBJECTIVE_STATUS_COLOR: Record<ObjectiveStatus, string> = {
  DRAFT: '#94A3B8',
  ACTIVE: '#3B82F6',
  DONE: '#10B981',
  PAUSED: '#F59E0B',
  ABANDONED: '#EF4444'
};

/**
 * 周期状态机（v3.1 §M1）
 * PLANNING 筹备中 → ACTIVE 进行中 → CLOSING 结算中 → ARCHIVED 已归档（归档只读）
 */
export type CycleStatus = 'PLANNING' | 'ACTIVE' | 'CLOSING' | 'ARCHIVED';

export const CYCLE_STATUS_LABEL: Record<CycleStatus, string> = {
  PLANNING: '筹备中',
  ACTIVE: '进行中',
  CLOSING: '结算中',
  ARCHIVED: '已归档'
};

export const CYCLE_STATUS_COLOR: Record<CycleStatus, string> = {
  PLANNING: '#94A3B8',
  ACTIVE: '#3B82F6',
  CLOSING: '#F59E0B',
  ARCHIVED: '#64748B'
};

/**
 * 关联类型（v3.1 §1.3：KR↔任务、O↔项目）
 * - TASK       关联协同任务（多对多，落 fe_okr_task_link）
 * - PROJECT    关联项目（写在 objective.project_id，一对多）
 */
export type LinkType = 'TASK' | 'PROJECT';

export const LINK_TYPE_LABEL: Record<LinkType, string> = {
  TASK: '关联任务',
  PROJECT: '关联项目'
};

/** 阻塞项状态（v3.1 §M4/M5） */
export type BlockerStatus = 'OPEN' | 'ESCALATED' | 'RESOLVED';

export const BLOCKER_STATUS_LABEL: Record<BlockerStatus, string> = {
  OPEN: '待解决',
  ESCALATED: '已升级',
  RESOLVED: '已解决'
};

export const BLOCKER_STATUS_COLOR: Record<BlockerStatus, string> = {
  OPEN: '#F59E0B',
  ESCALATED: '#EF4444',
  RESOLVED: '#10B981'
};

/** 中期干预决策（v3.1 §M5：第 6 周三选一强制决策） */
/**
 * 中期干预决策（v3.1 §M5：三选一强制决策）
 *
 * 20261010-chenweihua:此处偏离架构设计 §4 的 CONTINUE/ADJUST/ABANDON ——
 * PRD §3.10 明确要求「维持现状」选项禁用且不提供解释，
 * 而 CONTINUE 正是「维持现状」的另一种写法，留着它等于给无效复盘开后门。
 * 故按 PRD 落地为 ADJUST/ESCALATE/ABANDON 三档。
 */
export type InterventionAction = 'ADJUST' | 'ESCALATE' | 'ABANDON';

export const INTERVENTION_ACTION_LABEL: Record<InterventionAction, string> = {
  ADJUST: '调整目标',
  ESCALATE: '升级阻塞',
  ABANDON: '正式关闭'
};

/* ==================== 实体模型 ==================== */

/** 团队（演示数据含产品/技术/设计三个团队） */
export interface OkrTeam {
  id: string;
  name: string;
  /** 团队负责人姓名 */
  leaderName: string;
  /** 团队成员数 */
  memberCount: number;
}

/** OKR 周期（fe_okr_cycle） */
export interface OkrCycle {
  id: string;
  /** 周期名称，如「2026 Q3」 */
  name: string;
  /** 周期总周数，驱动打卡日历与中期干预（第 6 周）的周次推算 */
  weekCount: number;
  /** 当前已进行到第几周（1 起） */
  currentWeek: number;
  startDate: string;
  endDate: string;
  status: CycleStatus;
  /** 周期目标说明（渲染在周期卡片顶部） */
  description?: string;
  /** 最后更新时间；周期被编辑（改名/改期/流转状态）时刷新，复盘时用它判断数据新旧 */
  updateTime?: string;
}

/**
 * 关键结果维度（雷达图 6 维度，演示数据固定）
 * key 为英文标识（稳定 key，改文案不动数据），label 为中文展示名
 */
export interface OkrDimension {
  key: string;
  label: string;
  /** 维度说明，鼠标悬浮展示 */
  description?: string;
}

/** OKR 目标 O（fe_okr_objective） */
export interface OkrObjective {
  id: string;
  cycleId: string;
  /** 目标标题（一句话可衡量） */
  title: string;
  /** 目标描述/背景 */
  description?: string;
  /** 对齐树父目标 ID，根节点为 undefined */
  parentId?: string;
  /** 对齐树层级，根为 1，子级递增 */
  level: number;
  /** 组织层级类型 */
  objectiveLevel: ObjectiveLevel;
  /** 唯一负责人姓名（v3.1 §3.1：owner_id NOT NULL） */
  ownerName: string;
  /** 所属团队 ID */
  teamId: string;
  /** 权重（同一父节点下所有子目标权重之和须为 100） */
  weight: number;
  status: ObjectiveStatus;
  /** 🔴 项目关联：一对一写在目标上（v3.1 §1.3 采纳方案） */
  projectId?: string;
  projectNo?: string;
  projectName?: string;
  /** 归档/放弃原因（放弃时必填，v3.1 §M2） */
  abandonReason?: string;
  createTime: string;
  updateTime: string;
}

/** OKR 关键结果 KR（fe_okr_key_result） */
export interface OkrKeyResult {
  id: string;
  /** 所属目标 O 的 ID */
  objectiveId: string;
  /** 所属周期 ID（可由 objectiveId 推导，此处冗余便于按周期直接筛选统计） */
  cycleId: string;
  /** KR 标题（一句话可衡量） */
  title: string;
  /** 指标类型 */
  metricType: MetricType;
  /** KR 类型：承诺型 / 挑战型 */
  krType: KrType;
  /**
   * 指标方向（v3.1 §M3：先进指标与滞后指标）
   * - UP   越大越好，如「新增用户数」（start 0 → target 100）
   * - DOWN 越小越好，如「平均响应时间」（start 100 → target 30）
   */
  direction: 'UP' | 'DOWN';
  /** 期初基线值 */
  startValue: number;
  /** 目标值 */
  targetValue: number;
  /**
   * 🔴 当前值：仅由 CheckIn 打卡写入（v3.1 §2 核心红线）。
   * 任务/项目全部完成**不会**自动改这个字段，只会在 UI 上提示「请更新当前指标值」。
   */
  currentValue: number;
  /** 权重（同目标下所有 KR 权重之和建议为 100） */
  weight: number;
  /** 唯一负责人姓名 */
  ownerName: string;
  /** 所属团队 ID（冗余字段，便于按团队聚合统计） */
  teamId: string;
  /** 关联维度 key（对应 OkrDimension.key，雷达图归集用） */
  dimensionKey: string;
  status: ObjectiveStatus;
  createTime: string;
  updateTime: string;
}

/** 每周打卡记录（fe_okr_checkin） */
export interface OkrCheckin {
  id: string;
  keyResultId: string;
  /** 所属周期 ID */
  cycleId: string;
  /** 第几周打卡（1 起，对应 Cycle.weekCount） */
  week: number;
  /** 打卡时上报的指标当前值 */
  currentValue: number;
  /** 本周信心度（不参与评分，仅风险识别） */
  confidence: Confidence;
  /** 进展描述 */
  progressNote?: string;
  /** 🔴 基线必填（v3.1 §M4）：填报人姓名 */
  reporterName: string;
  createTime: string;
}

/** 阻塞项（fe_okr_blocker） */
export interface OkrBlocker {
  id: string;
  /** 阻塞挂在哪个 KR 上 */
  keyResultId: string;
  /** 阻塞描述 */
  description: string;
  /** 是否已升级（升级后进风险看板顶层） */
  escalated: boolean;
  status: BlockerStatus;
  /** 提出人姓名 */
  reporterName: string;
  /** 阻塞影响说明（升级时必填） */
  impact?: string;
  /** 解决记录 */
  resolveNote?: string;
  createTime: string;
  updateTime: string;
}

/**
 * 评分记录（fe_okr_score）
 * 🔴 两阶段定稿（v3.1 §M6）：评分引擎给 suggestScore，周期末人工确认写 finalScore。
 */
export interface OkrScore {
  id: string;
  keyResultId: string;
  /** 评分引擎建议分（0-1 连续值） */
  suggestScore: number;
  /** 人工定稿分（0-1；未定稿时为 null） */
  finalScore: number | null;
  /** 建议达成档位 */
  suggestAchievement: Achievement;
  /** 最终达成档位（定稿后写入） */
  finalAchievement: Achievement | null;
  /** 定稿理由（定稿时必填） */
  finalReason?: string;
  /** 定稿人姓名 */
  finalizerName?: string;
  /** 是否已锁定（锁定后禁止再改） */
  locked: boolean;
  createTime: string;
  updateTime: string;
}

/**
 * 周期评分表行（后端 `CycleScoreRow`，`GET /okr/score/sheet` 出参）
 *
 * 20261010-chenweihua:这张表是评分页的**唯一**数据源，形状严格对齐后端 record：
 * title / weight / suggestScore / finalScore / effectiveScore 全是**扁平标量**，不带嵌套对象。
 * 之前评分页自己把 OkrScore 和 OkrKeyResult join 起来渲染，join 产物（ScoreRow.kr）是对象，
 * naive-ui 表格遇到无 render 的对象列会直接 String() → 界面出现 `[object Object]`。
 * 改成消费后端扁平行后，「拿对象当字符串渲染」这条路径从根上不存在了。
 */
export interface OkrScoreSheetRow {
  keyResultId: string;
  objectiveId: string;
  /** KR 标题（后端已 join 好，前端不再自己拼） */
  title: string;
  /** 负责人 ID（雪花 ID，按字符串处理，🔴 禁止转 Number 会丢精度，见契约 §4.6） */
  ownerId: string;
  /** 部门 ID */
  deptId: string;
  /** KR 权重（百分数，如 40 表示 40%） */
  weight: number;
  suggestScore: number;
  /** 人工定稿分；未定稿为 null */
  finalScore: number | null;
  /** 🔴 生效分 = finalScore ?? suggestScore（契约 §4.6 明确语义），未定稿时用它而非留空 */
  effectiveScore: number;
  finalized: boolean;
  locked: boolean;
  /** 评分档位：excellent 达标 / good 基本达标 / poor 未达标 */
  scoreLevel: 'excellent' | 'good' | 'poor';
  /** 权重占比（0-1，同目标下归一化） */
  weightShare: number;
  /** 定稿理由（后端 adjust_reason）；未定稿为 null */
  adjustReason: string | null;
}

/**
 * 周期评分表响应容器（`GET /okr/score/sheet` 出参）
 *
 * 20261010-chenweihua:不直接返回 `OkrScoreSheetRow[]`，而是带上 cycleId / cycleName。
 * 评分表是「某一个周期的评分清单」，行数组本身无法自证是哪 个周期的数据 ——
 * 空数组时更无法判断「本周期没人评分」和「查错了周期」的区别。周期由数据层给出权威值，
 * 页面不必再拿本地 store 反推，避免筛选态与实际数据不同步时展示错的周期名。
 */
export interface OkrScoreSheet {
  /** 本次数据所属周期 ID */
  cycleId: string;
  /** 本次数据所属周期名称，直接用于页面标题 */
  cycleName: string;
  /** 该周期的评分行 */
  rows: OkrScoreSheetRow[];
}

/** 变更留痕（fe_okr_change_log，before/after 为 JSON 快照字符串） */
export interface OkrChangeLog {
  id: string;
  /** 变更对象类型 */
  targetType: 'CYCLE' | 'OBJECTIVE' | 'KEY_RESULT' | 'CHECKIN' | 'BLOCKER' | 'SCORE';
  /** 变更对象 ID */
  targetId: string;
  /** 变更动作描述，如「修改目标值」 */
  action: string;
  /** 变更前快照（JSON 字符串，🔴 不做深解析，仅展示与回溯） */
  beforeValue?: string;
  /** 变更后快照 */
  afterValue?: string;
  /** 变更原因（关键字段变更时必填，v3.1 §M7） */
  reason?: string;
  operatorName: string;
  createTime: string;
}

/** 复盘记录（fe_okr_review） */
export interface OkrReview {
  id: string;
  cycleId: string;
  /** 复盘关联目标 ID */
  objectiveId: string;
  /** 做得好（Keep） */
  keepContent?: string;
  /** 待改进（Improve） */
  improveContent?: string;
  /** 经验沉淀（Learn），跨周期可检索的学习库来源 */
  learnContent?: string;
  authorName: string;
  createTime: string;
  updateTime: string;
}

/**
 * 任务/项目关联（v3.1 §1.3 采纳方案 C：自建关联表，任务域零侵入）
 * 🔴 LINK_TYPE_TASK 时 dataSource 恒为 'TASK'；PROJECT 类型仅做只读展示，
 * 不写入本表（项目关联是一对多，直接写在 objective 上）。
 */
export interface OkrTaskLink {
  id: string;
  keyResultId: string;
  /** 关联对象 ID：任务为 collab_task.id（bigint 字符串化） */
  taskId: string;
  /** 任务编号（冗余，避免列表页 N+1 查询） */
  taskNo?: string;
  /** 任务标题快照 */
  taskTitle?: string;
  /**
   * 关联类型。v3.1 §M11 要求区分：
   * - SUPPORT支撑：任务完成后支撑 KR 推进
   * - MILESTONE里程碑：任务本身即里程碑（如「完成灰度发布」）
   */
  linkType: 'SUPPORT' | 'MILESTONE';
  /**
   * 任务进度（只读快照，来自任务域，OKR 永不回写）。
   * 用于「任务全完成但 KR 未更新」检测 —— 只出提示，不自动改分。
   */
  taskProgress: number;
  /** 任务是否逾期（只读，由任务域 dueDate + progress 推导） */
  taskOverdue: boolean;
  createTime: string;
}

/** 关联类型（任务关联的细分，区别于 LinkType 的数据源维度） */
export type TaskLinkKind = OkrTaskLink['linkType'];

/* ==================== 统计与看板视图模型 ==================== */

/**
 * 对齐树节点
 * 20261010-chenweihua:children 由 parentId 在 service 层现算，不在数据里另存一份，
 * 否则父子两处数据会漂移，对齐树与列表页就会显示不一致。
 */
export interface OkrObjectiveNode extends OkrObjective {
  children: OkrObjectiveNode[];
}

/** 雷达图单维度数据点 */
export interface RadarSeriesPoint {
  /** 维度 key */
  dimensionKey: string;
  /** 维度展示名 */
  label: string;
  /** 目标值（0-100 归一化前的原始分） */
  target: number;
  /** 实际达成值 */
  actual: number;
}

/** 雷达图单系列（一个团队一组） */
export interface RadarSeries {
  /** 系列名（团队名） */
  name: string;
  /** 团队 ID */
  teamId: string;
  /** 6 维度数据点 */
  points: RadarSeriesPoint[];
}

/** 雷达图整体返回 */
export interface OkrRadarData {
  /** 全部维度定义（顺序即雷达图绘制顺序） */
  dimensions: OkrDimension[];
  /** 各团队系列 */
  series: RadarSeries[];
}

/** 达成分布统计（用于 AchievementBar） */
export interface AchievementDistribution {
  achievement: Achievement;
  /** 命中数量 */
  count: number;
  /** 占总数百分比（0-100） */
  percent: number;
}

/** 总览看板聚合（StatCard 数据源） */
export interface OkrDashboardSummary {
  /** 目标总数 */
  objectiveTotal: number;
  /** KR 总数 */
  krTotal: number;
  /** 整体平均达成度（0-100） */
  avgAchievement: number;
  /** 平均信心度指数（0-1，HIGH=1 / MEDIUM=.7 / LOW=.4 / AT_RISK=.1） */
  avgConfidence: number;
  /** 待处理阻塞数 */
  blockerCount: number;
  /** 逾期任务关联数 */
  overdueLinkCount: number;
  /** 本周打卡完成率（0-100） */
  checkinRate: number;
}

/** 组织下钻节点（stat 页树形下钻） */
export interface OkrOrgDrillNode {
  id: string;
  label: string;
  /** 下级节点 */
  children: OkrOrgDrillNode[];
  /** 该节点汇总的平均达成度（0-100） */
  avgAchievement: number;
}

/* ==================== 入参 ==================== */

/** 列表查询入参 */
export interface OkrQuery {
  page?: number;
  pageSize?: number;
  /** 周期 ID */
  cycleId?: string;
  /** 团队 ID */
  teamId?: string;
  /** 状态枚举筛选 */
  status?: string;
  /** 关键词（标题模糊） */
  keyword?: string;
  /**
   * 实体 ID。
   *
   * 20261010-chenweihua:写接口的路径参数用得到它 —— 后端形如 `/okr/objective/{id}`
   * 的 id 既能作路径段，也能作 query（两种后端写法都能接），
   * 放进 OkrQuery 复用同一套 params 透传，不必为写操作另开一个配置类型。
   */
  id?: string;
}

/** 打卡提交入参 */
export interface OkrCheckinInput {
  keyResultId: string;
  week: number;
  currentValue: number;
  confidence: Confidence;
  progressNote?: string;
}

/** 阻塞提交入参 */
export interface OkrBlockerInput {
  keyResultId: string;
  description: string;
  escalated?: boolean;
  impact?: string;
}

/** 评分定稿入参 */
export interface OkrScoreFinalizeInput {
  scoreId: string;
  finalScore: number;
  finalAchievement: Achievement;
  finalReason: string;
}

/** 中期干预决策入参（v3.1 §M5：三选一强制） */
export interface OkrInterventionInput {
  objectiveId: string;
  action: InterventionAction;
  reason: string;
}

/* ==================== 写入入参（CRUD） ==================== */

/**
 * 🔴 业务标识与展示名成对（贯穿全部写入 DTO）
 *
 * 20261010-chenweihua:`ownerId` 是业务主键（后端 DDL 为 `owner_id bigint NOT NULL`，
 * 多人共责等于无人负责，故唯一）；`ownerName` 仅供前端展示 ——
 * 后端只存 ID，姓名要靠联表/用户服务回填。当前 Mock 阶段直接存姓名，
 * 接后端后由服务端按 ownerId 回填，前端表单仍需先收一个名字用于即时回显。
 */
export interface OkrOwnerInput {
  /** 唯一负责人 ID（雪花 ID，字符串处理，🔴 禁止转 Number 会丢精度） */
  ownerId: string;
  /** 唯一负责人姓名（展示用；接后端后由服务端按 ownerId 回填） */
  ownerName: string;
}

/**
 * 新建目标入参（`POST /okr/objective`）
 *
 * 🔴 字段集严格对齐 `OkrObjective`，只多不漏 ——
 * DTO 里出现实体没有的列会让 mock 写入的数据「查得到但渲染不出」，
 * 而实体里有、DTO 里缺的列则会让新建出来的目标缺字段（如 teamId 为 undefined）。
 * 故 startValue / targetValue / direction 不在此 DTO 内：
 * 那三个字段属于 KR 的度量口径（`OkrKeyResult`），目标本身不持有基线与目标值。
 */
export interface OkrObjectiveCreateInput extends OkrOwnerInput {
  /** 目标标题（一句话可衡量），必填，长度上限 500（对齐后端 varchar(500)） */
  title: string;
  /** 组织层级类型，必填 */
  objectiveLevel: ObjectiveLevel;
  /** 所属周期 ID，必填 */
  cycleId: string;
  /** 所属团队 ID，必填（后端对应 dept_id，对齐树按此聚合） */
  teamId: string;
  /**
   * 同级权重 0-100，必填。
   * 🔴 同一父节点下所有子目标权重之和须为 100（后端 DDL 注释：同级合计校验由服务层保证）。
   * 这里是单值区间校验，跨实体的合计校验由前端提交前聚合比对 + 后端服务层双重保证。
   */
  weight: number;
  /** 对齐树父目标 ID；根节点省略（后端以 parent_id=0 表示顶层） */
  parentId?: string;
  /** 目标描述/背景 */
  description?: string;
  /** 截止日期（YYYY-MM-DD） */
  dueDate?: string;
  /** 标签，用于跨周期检索 */
  tags?: string[];
  /** 🔴 项目关联：一对一写在目标上（v3.1 §1.3），新建时可选 */
  projectId?: string;
  /** 初始状态；缺省 DRAFT 草稿（对齐后端 status 默认 draft） */
  status?: ObjectiveStatus;
}

/**
 * 更新目标入参（`PUT /okr/objective/{id}`）
 *
 * 🔴 全部字段可选：更新是「局部覆盖」语义，只提交改动字段，
 * 否则表单里没加载到的字段会把库里的值清空。
 * 字段取值约束与 `OkrObjectiveCreateInput` 完全一致，此处不重复注释。
 * 🔴 关键字段（title/weight/targetValue）变更时 `reason` 必填（v3.1 §M7 可追溯要求）。
 */
export interface OkrObjectiveUpdateInput extends Partial<OkrObjectiveCreateInput> {
  /** 变更原因；关键字段变更时必填 */
  reason?: string;
}

/**
 * 新建 KR 入参（`POST /okr/key-result`）
 *
 * 🔴 targetValue 与 direction 的组合合法性（前后端必须一致，否则达成度算反）：
 * - direction='UP'   越大越好 → targetValue 必须 > startValue，否则达成度分母为负/为 0；
 * - direction='DOWN' 越小越好 → targetValue 必须 < startValue。
 * startValue === targetValue 会让进度永远为 0（分母为 0），业务上无意义，禁止提交。
 * 🔴 weight 之和：同一目标下所有 KR 权重合计应为 100（`OkrKeyResult.weight` 注释）。
 */
export interface OkrKeyResultCreateInput extends OkrOwnerInput {
  /** 所属目标 ID，必填 */
  objectiveId: string;
  /**
   * 所属周期 ID。
   * 可由 objectiveId 推导，但显式必填：与后端 `cycle_id bigint NOT NULL` 对齐，
   * 且列表页要按周期直接筛选统计，少了它就得每处都多一次 join。
   */
  cycleId: string;
  /** KR 标题（一句话可衡量），必填，长度上限 500 */
  title: string;
  /** 指标类型，必填（决定单位与格式化口径） */
  metricType: MetricType;
  /** KR 类型：承诺型/挑战型，必填 */
  krType: KrType;
  /** 指标方向，必填；与 targetValue 的组合约束见上方注释 */
  direction: 'UP' | 'DOWN';
  /** 期初基线值，必填（后端注释：评分分母来源，要求必填） */
  startValue: number;
  /** 目标值，必填；须与 direction 构成合法的进退关系 */
  targetValue: number;
  /** 权重 0-100，必填；同目标下合计应为 100 */
  weight: number;
  /** 所属团队 ID（后端 dept_id），必填 */
  teamId: string;
  /** 关联维度 key（对应 OkrDimension.key，雷达图归集用），必填 */
  dimensionKey: string;
  /** KR 描述 */
  description?: string;
  /** 初始状态；缺省 DRAFT */
  status?: ObjectiveStatus;
  /**
   * 🔴 currentValue 不在此 DTO 内 —— 它仅由打卡（CheckIn）写入，
   * 新建 KR 时由服务端置为 startValue。这是 v3.1 §2 的核心红线，接口层不得开这个口子。
   */
}

/** 更新 KR 入参（`PUT /okr/key-result/{id}`），局部覆盖语义，约束同 Create */
export interface OkrKeyResultUpdateInput extends Partial<OkrKeyResultCreateInput> {
  /** 变更原因；目标值/权重等关键字段变更时必填 */
  reason?: string;
}

/**
 * 新建周期入参（`POST /okr/cycle`）
 *
 * 🔴 同一时刻至多一个 ACTIVE 周期：周期是全模块的筛选基准，
 * 两个 ACTIVE 会让「当前周期」失去唯一性（`mock/service.ts` 的 resolveCycleId 只能取首个）。
 * status 缺省给 PLANNING 而非 ACTIVE，把「是否立即启用」交给用户显式选择。
 */
export interface OkrCycleCreateInput {
  /** 周期名称，如「2026 Q3」，必填 */
  name: string;
  /** 周期总周数，必填，整数且 > 0（驱动打卡日历与第 6 周中期干预的周次推算） */
  weekCount: number;
  /** 开始日期（YYYY-MM-DD），必填 */
  startDate: string;
  /** 结束日期（YYYY-MM-DD），必填；须晚于 startDate */
  endDate: string;
  /** 周期状态；缺省 PLANNING 筹备中 */
  status?: CycleStatus;
  /** 当前周次；新建时缺省为 1（刚开始），后端字段 current_week 由服务端推进 */
  currentWeek?: number;
  /** 周期目标说明 */
  description?: string;
}

/** 更新周期入参（`PUT /okr/cycle/{id}`），局部覆盖语义 */
export interface OkrCycleUpdateInput extends Partial<OkrCycleCreateInput> {
  /** 变更原因；状态流转（尤其归档）时必填 */
  reason?: string;
}

/**
 * 新建复盘入参（`POST /okr/review`）
 *
 * 🔴 三段内容（Keep/Improve/Learn）业务上均可留空 —— 复盘允许只写其中一段，
 * 强制全填会把「记录碎片」这个真实行为堵死；但 cycleId / objectiveId / authorName 必填，
 * 否则复盘挂不到任何目标上，等于孤儿记录。
 */
export interface OkrReviewCreateInput {
  /** 所属周期 ID，必填 */
  cycleId: string;
  /** 复盘关联目标 ID，必填 */
  objectiveId: string;
  /** 做得好（Keep） */
  keepContent?: string;
  /** 待改进（Improve） */
  improveContent?: string;
  /** 经验沉淀（Learn），跨周期可检索的学习库来源 */
  learnContent?: string;
  /** 作者姓名，必填（与 OkrCheckin.reporterName 同一约定：前端要姓名，后端只有 ID） */
  authorName: string;
}

/**
 * 更新复盘入参（`PUT /okr/review/{id}`），局部覆盖语义
 *
 * 🔴 之所以逐字段展开而不直接写 `Partial<OkrReviewCreateInput>`：
 * 空接口会被 @typescript-eslint/no-empty-object-type 判为error，
 * 且逐字段展开能让「复盘哪些字段可改」在IDE 里有提示，不依赖读者去翻被继承的类型。
 */
export interface OkrReviewUpdateInput {
  /** 所属周期 ID */
  cycleId?: string;
  /** 复盘关联目标 ID */
  objectiveId?: string;
  /** 做得好（Keep） */
  keepContent?: string;
  /** 待改进（Improve） */
  improveContent?: string;
  /** 经验沉淀（Learn） */
  learnContent?: string;
  /** 作者姓名 */
  authorName?: string;
}

/**
 * 变更留痕写入入参（`POST /okr/change-log`）
 *
 * 🔴 任何新建/修改操作都必须写一条（v3.1 §M7 单一真相源、可追溯）。
 * action 文案会被 `change/index.vue` 的 actionColor() 按关键词着色，
 * 故新增文案须命中既有关键词：创建/登记 → 绿，目标值/权重 → 橙，
 * 状态/暂停/完成 → 紫，关闭/放弃 → 红。
 */
export interface OkrChangeLogInput {
  /** 变更对象类型 */
  targetType: OkrChangeLog['targetType'];
  /** 变更对象 ID */
  targetId: string;
  /** 变更动作描述，如「创建目标」；须命中 actionColor 的关键词规则，否则回落为中性色 */
  action: string;
  /** 变更前快照（JSON 字符串，🔴 不做深解析，仅展示与回溯） */
  beforeValue?: string;
  /** 变更后快照（JSON 字符串） */
  afterValue?: string;
  /** 变更原因；关键字段变更时必填 */
  reason?: string;
  /** 操作人姓名 */
  operatorName: string;
}

/** 删除入参（路径参数已在 URL 上，此处仅承载可选的删除原因） */
export interface OkrRemoveInput {
  /** 删除原因，写入变更留痕 */
  reason?: string;
  /** 操作人姓名，写入变更留痕 */
  operatorName?: string;
}
