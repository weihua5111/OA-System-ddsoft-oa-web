/** 工作流定义类型 */
// 20261030-chenweihua-修正悬空导入：原 `import type { SysUser } from '@/hooksauffux/sys'`
// 的目标路径不存在（src 下没有 hooksauffux 目录，也没有任何 SysUser 声明），
// 该类型在全项目里只被下面 authObj 一处使用。因为 import type 在编译期被擦除、
// rollup 根本不会解析它，所以既不报 dev 也不报 build —— 但 authObj 的类型实际是
// error type，等于白写。用户信息在本项目已有全局环境类型 Api.System.UserInfo
// （typings/api/system.api.d.ts，declare namespace Api > namespace System），直接用它。

// 流程定义

/** 流程定义状态 */
export type ProcessStatus = 'draft' | 'published' | 'suspended' | 'deleted' | 'deployed';

/** 流程定义 */
export interface FlowDefinition {
  /** 流程定义ID */
  id: string;
  /** 流程key */
  key: string;
  /** 流程名称 */
  name: string;
  /** 流程版本 */
  version: number;
  /** 流程状态 */
  status: ProcessStatus;
  /** 流程分类ID */
  categoryId: string;
  /** 流程分类名称 */
  categoryName: string;
  /** 描述 */
  description?: string;
  /** 管理部门 */
  deptId?: string;
  /** 管理部门名称 */
  deptName?: string;
  /** 创建人 */
  creatorId?: string;
  /** 创建人姓名 */
  creatorName?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 外部使用: 0-否, 1-是（后端 fe_wf_model.external_use 是 int，此前误声明为 boolean） */
  externalUse?: number;
  /** 是否删除 */
  isDeleted?: boolean;
  /** 图标 */
  icon?: string;
  /** 颜色 */
  color?: string;
  /** 紧急程度默认值 */
  defaultUrgency?: string;
  /** 是否收藏 */
  collection?: boolean;
  /** 事项指南状态 */
  bootCreateStatus?: number;
  /** 事项指南文案 */
  bootCreateValue?: string;
  /** 传统创建状态 */
  traditionCreateStatus?: number;
  /** 传统创建文案 */
  traditionCreateValue?: string;
  /** 表单ID */
  formId?: string;
  /** 表单版本 */
  frmVer?: string;

  // 新建/编辑业务弹窗的业务表单字段
  // 与后端 org.flowengine.workflow.application.workflow.dto.ModelBusinessFields 一一对应。
  // 之前这些字段完全没声明，只靠 ProcessDefAddModal 里的 `submitData: any` 绕过类型检查，
  // 字段名写错或漏传都不会报错。补齐后，任何字段级改动都会被 vue-tsc 拦下。

  /** 业务名称（提交时用 modelName，后端 ModelCreateDTO 兼容 name 别名） */
  modelName?: string;
  /** 业务简介 */
  introduce?: string;
  /** 封面图（相对路径） */
  cover?: string;
  /** 预览图（相对路径，逗号分隔） */
  preview?: string;
  /** 图标（相对路径） */
  createImage?: string;
  /** 定价（元） */
  pricing?: number;
  /** 定价时间: '0'-永久, '1'-每年 */
  pricingTime?: string;
  /** 试用天数 */
  canTry?: number;
  /** 市场分类（字典 flow_market_classification） */
  marketGroup?: string;
  /** 行业（字典 flow_application_industry） */
  industry?: string;
  /** 标签（字典 flow_types） */
  type?: string;
  /** 上架市场: '0'-否, '1'-是 */
  shelvesMarket?: string;
  /** 小编推荐: '0'-否, '1'-是 */
  recommend?: string;
  /** 精品表单: '0'-否, '1'-是 */
  boutique?: string;
  /** 行业精选: '0'-否, '1'-是（前端表单内部叫 selected，提交时为 selectedMark） */
  selectedMark?: string;
  /** 使用最多: '0'-否, '1'-是 */
  useMost?: string;
  /** 最新上架: '0'-否, '1'-是 */
  justIn?: string;
  /** 管理部门（部门ID，逗号分隔多选） */
  dept?: string;
  /** 创建人ID */
  createBy?: string | number;
}

/**
 * 新建/编辑业务弹窗的提交载荷。
 *
 * 与后端 {@code ModelBusinessFields} 一一对应（后端是全量提交语义）。
 * 两个关键约束：
 * 1. 所有字段都必须出现在载荷里，不允许缺省；
 * 2. 可空字段必须显式传 {@code null}，不能传 undefined ——
 *    undefined 会被 JSON.stringify 直接丢掉这个 key，后端收到 null 后
 *    按「不更新」处理，用户清空定价/试用天数/分类标签后保存会保留旧值。
 */
export interface ModelBusinessFormPayload {
  /** 业务名称 */
  modelName: string;
  /**
   * 业务分类ID（对应 fe_wf_category.id）
   *
   * 类型是 `string | null` 而不是 `number | null`：该列存在 19 位雪花 ID
   * （如 2065033820499853313），超出 JS Number 安全上限 2^53。传 number 会被静默截断末位，
   * 后端按一个不存在的分类保存且不报错。后端 FlowModelDTO 上的 ToStringSerializer
   * 也是为此——回显时同样以字符串下发，前端不要做 Number() 转换。
   */
  categoryId: string | null;
  /** 业务描述（富文本） */
  description: string;
  /** 业务简介 */
  introduce: string;
  /** 封面图（相对路径） */
  cover: string;
  /** 预览图（相对路径，逗号分隔） */
  preview: string;
  /** 图标（相对路径） */
  createImage: string;
  /** 定价（元），为空表示免费 */
  pricing: number | null;
  /** 定价时间: '0'-永久, '1'-每年 */
  pricingTime: string;
  /** 试用天数，为空表示不限 */
  canTry: number | null;
  /** 外部使用: 0-否, 1-是 */
  externalUse: number;
  /** 市场分类 */
  marketGroup: string | null;
  /** 行业 */
  industry: string | null;
  /** 标签 */
  type: string | null;
  /** 上架市场: '0'-否, '1'-是 */
  shelvesMarket: string;
  /** 小编推荐: '0'-否, '1'-是 */
  recommend: string;
  /** 精品表单: '0'-否, '1'-是 */
  boutique: string;
  /** 行业精选: '0'-否, '1'-是 */
  selectedMark: string;
  /** 使用最多: '0'-否, '1'-是 */
  useMost: string;
  /** 最新上架: '0'-否, '1'-是 */
  justIn: string;
  /** 管理部门（部门ID，逗号分隔） */
  dept: string;
}

/** 流程定义查询参数 */
export interface FlowDefinitionQuery {
  /** 关键字 */
  keyword?: string;
  /** 分类ID */
  categoryId?: string;
  /** 状态 */
  status?: ProcessStatus;
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 流程定义列表响应 */
export interface FlowDefinitionListResp {
  list: FlowDefinition[];
  total: number;
  pageNum: number;
  pageSize: number;
}

// 流程分类

/** 流程分类 */
export interface FlowCategory {
  /** 分类ID */
  id: string | number;
  /** 业务分类ID（UUID） */
  categoryId?: string;
  /** 上级ID */
  parentId?: string | number;
  /** 分类编码 */
  code?: string;
  /** 分类名称 */
  name: string;
  /** 分类图标 */
  icon?: string;
  /** 排序号 */
  sort?: number;
  /** 备注 */
  remark?: string;
  /** 创建时间 */
  createTime?: string;
  /** 子分类 */
  children?: FlowCategory[];
  /** 是否展开 */
  expand?: boolean;
  /** 待办数量 */
  todoCount?: number;
  /** 已办数量 */
  doneCount?: number;
  /** 实例数量（对应j前端 instNum） */
  instNum?: number;
}

/** 流程分类查询参数 */
export interface FlowCategoryQuery {
  /** 分类名称 */
  name?: string;
  /** 上级ID */
  parentId?: string;
}

// 流程实例

/** 流程实例状态 */
export type FlowInstanceStatus = 'draft' | 'pending' | 'running' | 'completed' | 'cancelled' | 'terminated';

/** 紧急程度 */
export type UrgencyLevel = 'general' | 'urgent' | 'very_urgent';

/** 流程实例 */
export interface FlowInstance {
  /** 实例ID */
  id: string;
  /** 流程定义ID */
  definitionId: string;
  /** 流程定义key */
  definitionKey?: string;
  /** 流程名称 */
  definitionName?: string;
  /** 业务标题 */
  title: string;
  /** 业务编码/流水号 */
  businessKey?: string;
  /** 实例状态 */
  status: FlowInstanceStatus;
  /** 紧急程度 */
  urgency: UrgencyLevel;
  /** 发起人ID */
  starterId: string;
  /** 发起人姓名 */
  starterName?: string;
  /** 发起部门 */
  deptId?: string;
  /** 发起部门名称 */
  deptName?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 当前步骤ID */
  currentStepId?: string;
  /** 当前步骤名称 */
  currentStepName?: string;
  /** 当前处理人ID */
  currentHandlerId?: string;
  /** 当前处理人姓名 */
  currentHandlerName?: string;
  /** 表单ID */
  formId?: string;
  /** 表单版本 */
  formVersion?: string;
  /** 是否可撤回 */
  withdrawable?: boolean;
  /** 是否已撤回 */
  withdrawn?: boolean;
  /** 是否挂起 */
  suspended?: boolean;
  /** 是否删除 */
  deleted?: boolean;
}

/** 流程实例查询参数 */
export interface FlowInstanceQuery {
  /** 关键字 */
  keyword?: string;
  /** 流程定义ID */
  definitionId?: string;
  /** 分类ID */
  categoryId?: string;
  /** 状态 */
  status?: FlowInstanceStatus;
  /** 发起人 */
  starterId?: string;
  /** 紧急程度 */
  urgency?: UrgencyLevel;
  /** 开始日期 */
  startDateFrom?: string;
  /** 结束日期 */
  startDateTo?: string;
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
}

// 流程任务

/** 任务状态 */
export type TaskStatus = 'pending' | 'completed' | 'cancelled' | 'rejected' | 'withdrawn';

/** 任务类型 */
export type TaskType = 'todo' | 'done' | 'cc' | 'my_apply';

/** 流程任务 */
export interface FlowTask {
  /** 任务ID */
  id: string;
  /** 实例ID */
  instanceId: string;
  /** 流程定义ID */
  definitionId: string;
  /** 流程定义key */
  definitionKey?: string;
  /** 流程名称 */
  definitionName?: string;
  /**
   * 实例标题（fe_wf_inst_info.name，与流程详情页 profile.name 同源）
   *
   * 20261127-chenweihua：/workflow/task/* 返回的是 TaskVO，实例标题在 instName 里，
   * 没有 title 字段；列表要显示实例标题时优先取它，再退 processName / title。
   */
  instName?: string;
  /** 流程定义名（TaskVO.processName，只在实例标题缺失时兜底） */
  processName?: string;
  /** 业务标题 */
  title: string;
  /** 业务编码/流水号 */
  businessKey?: string;
  /** 步骤ID */
  stepId: string;
  /** 步骤名称 */
  stepName: string;
  /** 任务状态 */
  status: TaskStatus;
  /** 任务类型 */
  type?: TaskType;
  /** 紧急程度 */
  urgency: UrgencyLevel;
  /** 办理人ID */
  assigneeId?: string;
  /** 办理人姓名 */
  assigneeName?: string;
  /** 候选用户ID列表 */
  candidateUserIds?: string[];
  /** 候选用户名 */
  candidateUserNames?: string[];
  /** 创建时间 */
  createTime?: string;
  /** 签收时间 */
  claimTime?: string;
  /** 完成时间 */
  completeTime?: string;
  /** 到期时间 */
  dueDate?: string;
  /** 是否逾期 */
  overdue?: boolean;
  /** 审批意见 */
  opinion?: string;
  /** 审批结果 */
  approvalResult?: string;
  /** 表单ID */
  formId?: string;
  /** 表单版本 */
  formVersion?: string;
  /** 是否可撤回 */
  withdrawable?: boolean;
  /** 是否可催办 */
  urgeable?: boolean;
  /** 是否可转办 */
  delegatable?: boolean;
  /** 是否可驳回 */
  rejectable?: boolean;
  /** 是否可会签 */
  signable?: boolean;
}

/** 任务查询参数 */
export interface FlowTaskQuery {
  /** 关键字 */
  keyword?: string;
  /** 流程定义ID */
  definitionId?: string;
  /** 分类ID */
  categoryId?: string;
  /** 任务类型 */
  type?: TaskType;
  /** 紧急程度 */
  urgency?: UrgencyLevel;
  /** 开始日期 */
  startDateFrom?: string;
  /** 结束日期 */
  startDateTo?: string;
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 任务列表响应 */
export interface FlowTaskListResp {
  list: FlowTask[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 任务统计 */
export interface FlowTaskCount {
  /** 待办数量 */
  todoCount: number;
  /** 已办数量 */
  doneCount: number;
  /** 抄送数量 */
  ccCount: number;
  /** 我的申请数量 */
  myApplyCount: number;
  /** 抄送我的数量 */
  ccMeCount: number;
}

// 流程步骤

/**
 * 步骤状态。
 * 后端 profile.steps 的真实口径是 process/finish/wait（见 ProcessInstanceConfigService#toStepNode），
 * 旧类型里的 current/completed 等为历史残留，一并保留以兼容旧接口。
 */
export type StepStatus =
  | 'pending'
  | 'current'
  | 'completed'
  | 'skipped'
  | 'rejected'
  /** 进行中（当前所在步骤） */
  | 'process'
  /** 已办 */
  | 'finish'
  /** 未到达 */
  | 'wait';

/** 流程步骤 */
export interface FlowStep {
  /** 步骤ID */
  id: string;
  /** 实例ID */
  instanceId: string;
  /** 步骤定义ID */
  stepDefinitionId: string;
  /** 步骤名称 */
  name: string;
  /** 步骤索引 */
  index: number;
  /** 步骤状态 */
  status: StepStatus;
  /** 办理人ID */
  assigneeId?: string;
  /** 办理人姓名 */
  assigneeName?: string;
  /** 开始时间 */
  startTime?: string;
  /** 完成时间 */
  endTime?: string;
  /** 审批意见 */
  opinion?: string;
  /** 审批结果 */
  approvalResult?: string;
  /** 是否需要签名 */
  needSignature?: boolean;
  /** 是否需要盖章 */
  needStamp?: boolean;
  /** 印章URL */
  stampUrl?: string;
  /** 步骤图标列表（与旧前端 stepIconList 对齐） */
  stepIconList?: {
    iconType?: number | string;
    imgurl?: string;
    imgurl2?: string;
    imgurl3?: string;
  };
  /** 步骤办理时间 */
  dealTime?: string;
  /** 是否可点击 */
  clickFlag?: boolean;
  /** 步骤用户标记 */
  stepUserFlag?: boolean;
}

/** 步骤配置 */
export interface StepSetting {
  /** 步骤ID */
  stepId: string;
  /** 步骤名称 */
  stepName: string;
  /** 是否显示 */
  visible?: boolean;
  /** 是否可编辑 */
  editable?: boolean;
  /** 是否必填 */
  required?: boolean;
  /** 意见类型 */
  opinionType?: 'optional' | 'required' | 'hidden';
  /** 附件是否必填 */
  attachmentRequired?: boolean;
  /** 是否允许加签 */
  allowAddSign?: boolean;
  /** 是否允许减签 */
  allowRemoveSign?: boolean;
  /** 会签类型 */
  signType?: 'parallel' | 'sequential';
  /** 会签规则 */
  signRule?: 'all' | 'any' | 'percent';
  /** 会签规则值 */
  signRuleValue?: number;
}

// 流程意见

/** 意见类型 */
export type OpinionType = 'normal' | 'agree' | 'disagree' | 'sign' | 'cc';

/** 流程意见 */
export interface FlowOpinion {
  /** 意见ID */
  id: string;
  /** 实例ID */
  instanceId: string;
  /** 步骤ID */
  stepId: string;
  /** 步骤名称 */
  stepName?: string;
  /** 用户ID */
  userId: string;
  /** 用户名称 */
  userName: string;
  /** 用户头像 */
  userAvatar?: string;
  /** 意见内容 */
  content?: string;
  /** 意见类型 */
  type?: OpinionType;
  /** 审批结果 */
  result?: 'pass' | 'reject' | 'return' | 'transfer' | 'delegate' | 'cancel';
  /** 评分 */
  score?: number;
  /** 附件 */
  attachments?: FlowAttachment[];
  /** 创建时间 */
  createTime?: string;
}

/** 意见查询参数 */
export interface FlowOpinionQuery {
  /** 实例ID */
  instanceId: string;
  /** 步骤ID */
  stepId?: string;
}

// 流程附件

/** 流程附件 */
export interface FlowAttachment {
  /** 附件ID */
  id: string;
  /** 实例ID */
  instanceId: string;
  /** 步骤ID */
  stepId?: string;
  /** 文件名称 */
  fileName: string;
  /** 文件URL */
  fileUrl: string;
  /** 文件大小 */
  fileSize?: number;
  /** 文件类型 */
  fileType?: string;
  /** 上传用户ID */
  uploadUserId: string;
  /** 上传用户名称 */
  uploadUserName?: string;
  /** 创建时间 */
  createTime?: string;
}

// 流程概况（StepForm顶部数据）

/** 流程概况 */
export interface FlowProfile {
  /** 实例ID */
  instanceId: string;
  /** 流程定义ID */
  definitionId: string;
  /**
   * 流程模型ID（fe_wf_inst_info.modelid）。
   * 20261110-chenweihua：业务图取 BPMN XML 用它，比路由参数可靠。
   */
  modelId?: string;
  /** 流程名称 */
  definitionName?: string;
  /** 分类名称 */
  categoryName?: string;
  /**
   * 实例标题（fe_wf_inst_info.name，与流程详情页 profile.name 同源）
   *
   * 20261127-chenweihua：/workflow/instance/{id}/profile 返回的是 ProcessInstanceProfileVO，
   * 标题只在 name 字段里，没有 title / definitionName —— 打印页原先取这两个字段，标题一直空白。
   */
  name?: string;
  /** 业务标题 */
  title: string;
  /** 业务编码/流水号 */
  businessKey?: string;
  /** 紧急程度 */
  urgency: UrgencyLevel;
  /** 发起人ID */
  starterId: string;
  /** 发起人姓名 */
  starterName?: string;
  /** 发起人头像 */
  starterAvatar?: string;
  /** 发起部门 */
  deptName?: string;
  /** 开始时间 */
  startTime?: string;
  /** 实例状态 */
  status: FlowInstanceStatus;
  /** 挂起状态 */
  suspended?: boolean;
  /** 逾期状态 */
  overdue?: boolean;
  /** 可撤回 */
  withdrawable?: boolean;
  /** 步骤列表 */
  steps: FlowStep[];
  /** 表单配置 */
  formConfig?: FlowFormConfig;
  /** PC端步骤展示样式（1=纵向步骤条 / 3=左侧Tab） */
  pcStepShowStyle?: number | string;
  /**
   * PC端步骤展示位置
   * left=左侧 / right=右侧 / up=顶部 / down=底部
   */
  pcStepShowPosition?: 'left' | 'right' | 'up' | 'down' | 'top';
  /** 是否显示步骤条（默认 true） */
  showStepFlag?: boolean;
  /** 是否显示挂起功能（默认 true） */
  showHoldUpFlag?: boolean;
  /** 头部标题对齐：left/center/right */
  headPosition?: 'left' | 'center' | 'right';
  /** 内容区宽度（px），0 表示 100% */
  indexWith?: number;
  /** 头部宽度（px），0 表示 100% */
  headWith?: number;
  /** 头部卡片圆角 */
  originalAngle?: number;
  /** 上下间距 */
  upAndDownSpacing?: number;
  /** 流水号 */
  sn?: string;
  /** 发起人登录账号 */
  starter?: string;
  /** 发起时间 */
  startime?: string;
  /** 步骤功能按钮配置 */
  funList?: FunButton[];
  /** 关联表单（顶部右侧下拉切换） */
  moreForms?: MoreForm[];
  /** 头部字段列表（标题下方描述字段） */
  headFieldList?: HeadField[];
  /** 流程详情区是否已挂起 */
  holdUpStatus?: number;
  /** 挂起人姓名 */
  holdUpUserName?: string;
  /** 流程当前步骤ID */
  curStepId?: string;
  /** 流程当前步骤名称 */
  curStepName?: string;
  /** 当前任务ID */
  curTaskId?: string;
  /** 是否只读（前端展示用，后端不强制） */
  readOnly?: boolean;
  // 20260711-新增：与旧前端 StepFormDetails 完全对齐的受配置控制字段
  /** 公共附件是否可见 */
  showPublicAttFlag?: boolean;
  /** 相关数据是否可见 */
  showRelatedDataFlag?: boolean;
  /** 意见反馈是否可见 */
  showOpinionFlag?: boolean;
  /** 20261201-chenweihua：当前步骤是否配置拼接项；明确为 false 时前端跳过拼接请求 */
  hasSplicing?: boolean;
  /** 意见展示样式（1=步骤后，2=步骤前） */
  opinionStyle?: number | string;
  /** PC表单标题是否可见 */
  pcFormTitleShowFlag?: boolean;
  /** 表单区宽度（px） */
  formWith?: number;
  /** 顶部步骤条宽度（px） */
  flowWith?: number;
  /** 公共附件宽度（px） */
  publicFileWith?: number;
  /** 意见区宽度（px） */
  opinionWith?: number;
  /** 同意/不同意必选 */
  requiredOption?: number;
  /** 同意必填 */
  agreeRequired?: number;
  /** 不同意必填 */
  disagreeRequired?: number;
  /** 意见必填 */
  opinionRequired?: number;
  /** 快速意见按钮 */
  showQuick?: number;
  /** 同意按钮是否显示 */
  showAgree?: number;
  /** 撤回按钮是否显示 */
  showWithdrawFlag?: boolean;
  /** 显示评分（星评） */
  showEvaluate?: number;
  /** 是否发起人（前端用） */
  startFlag?: boolean;
  /**
   * 当前登录人是否为当前生效步骤的主办人/经办人。
   * 按钮是否显示由 funList 决定（已按本角色 do/done 裁剪），本字段只决定操作按钮能否点击。
   */
  currentStepHandler?: boolean;
  /** 当前登录人在本步骤命中的按钮配置角色，未命中为空 */
  currentStepRole?: string;
  /** 当前登录人在本步骤是否已办（true=取 done 配置，false=取 do 配置） */
  currentStepDone?: boolean;
  /** 当前用户登录名 */
  operName?: string;
  /** 发起人头像 */
  userPhoto?: string;
  /** 部门字段 */
  department?: string;
  /** 发起人 ID */
  userId?: string;
}

/** 顶部功能按钮（与旧前端 funList 对齐） */
export interface FunButton {
  /** 按钮 key：print/saveDraft/submit/addTempSignUser/procImage/instLog/sendBack/copyTo/holdUp/freeSubmit/instEnd/instInfo/entrust */
  key: string;
  /** 显示名 */
  label: string;
  /** 是否折叠进"更多"下拉 */
  foldFlag?: boolean;
  /**
   * 位置（'1'=上、'2'=下）。
   * 20261105-chenweihua：与流程定义设置页的按钮配置面板 ButtonConfigPanel 的口径对齐
   * （原注释「0=平铺、2=折叠」是详情页自己臆造的语义，
   * 与 ButtonConfigPanel 存下来的字符串 '1'/'2' 互不兼容）。
   * 是否折叠只看 foldFlag，本字段不参与可见性判定。
   */
  position?: string | number;
  /** 是否禁用 */
  disabled?: boolean;
}

/** 意见条目（受配置控制展示） */
export interface FlowOpinionItem {
  id?: string;
  username?: string;
  department?: string;
  /** 20261110-chenweihua：所属公司（部门树顶层名称，后端从 sys_dept 解析） */
  companyName?: string;
  /** 20261110-chenweihua：岗位/职位（后端从 sys_user_post + sys_post 解析） */
  postName?: string;
  photo?: string;
  content?: string;
  startime?: string;
  postime?: string;
  spendTime?: string;
  starNum?: number;
  starAlias?: string;
  starAliasColor?: string | number;
  approvalResult?: number; // 1=同意 2=不同意
  forceStatus?: number; // 1=会签强制提交
  opinionType?: number; // 1=正常 2=补交 3=已跳过补交
  autographPhoto?: string;
  attachments?: FlowAttachment[];
  links?: { id?: string; name?: string; href?: string }[];
}

/** 附件项（受配置控制） */
export interface FlowAttachmentItem {
  id: string;
  filename?: string;
  fileurl?: string;
  username?: string;
  uploadtime?: string;
  read?: boolean;
  edit?: boolean;
  download?: boolean;
  remove?: boolean;
}

/** 相关数据项 */
export interface FlowRelatedDataItem {
  id?: string;
  moduleName?: string;
  dataContent?: string;
  moduleId?: string;
}

/** 关联表单（moreForms 下拉） */
export interface MoreForm {
  /** 表单 ID */
  formId: string;
  /** 表单名称 */
  formName: string;
  /** 表单版本 */
  formVersion?: string | number;
  /** 其它扩展字段透传 */
  [key: string]: unknown;
}

/** 头部字段 */
export interface HeadField {
  /** 字段名称 */
  label: string;
  /** 字段值 */
  value: string;
  /** 字段类型 */
  type?: 'text' | 'date' | 'user' | 'dept' | 'image';
  /** 字段图标 */
  icon?: string;
}

/** 表单配置 */
export interface FlowFormConfig {
  /** 表单ID */
  formId: string;
  /** 表单名称 */
  formName: string;
  /** 表单版本 */
  formVersion?: string;
  /** 表单类型 */
  formType: 'custom' | 'system';
  /** 表单URL */
  formUrl?: string;
  /** 表单字段 */
  fields?: FormField[];
  /** Tab列表（单表单内分组 tab） */
  tabs?: FormTab[];
  /** 默认Tab */
  defaultTab?: string;
  /** Tab位置 */
  tabPosition?: 'left' | 'right' | 'top' | 'bottom';
  /**
   * 20260720-新增：多表单列表（同一流程关联多个表单）。
   * 与单表单字段兼容：formList 为空时回退到顶层 fields/tabs/formId。
   * 用于渲染关联表单 tabs（对齐旧前端 save-preview 的 moreData 行为）。
   */
  formList?: FlowFormTabItem[];
}

/**
 * 20260720-新增：多表单 tab 项（与旧前端 spliceStepFormList / moreForms 对齐）。
 */
export interface FlowFormTabItem {
  /** 表单 ID */
  formId: string;
  /** 表单名称 */
  formName: string;
  /** 表单版本 */
  formVersion?: string;
  /** 是否默认表单 */
  defaultForm?: boolean;
  /** 单表单 tab 列表 */
  tabs?: FormTab[];
  /** 表单字段 */
  fields?: FormField[];
}

/** 表单字段 */
export interface FormField {
  /** 字段ID */
  id: string;
  /** 字段名称 */
  name: string;
  /** 字段标签 */
  label: string;
  /** 字段类型 */
  type: string;
  /** 是否必填 */
  required?: boolean;
  /** 是否只读 */
  readonly?: boolean;
  /** 默认值 */
  defaultValue?: any;
  /** 验证规则 */
  rules?: any[];
  /** 宽度 */
  width?: number;
  /** 选项（select/radio/checkbox） */
  options?: SelectOption[];
  /** 数据源ID */
  dataSourceId?: string;
}

/** 下拉选项 */
export interface SelectOption {
  label: string;
  value: string | number;
  disabled?: boolean;
}

/** 表单Tab */
export interface FormTab {
  /** Tab ID */
  id: string;
  /** Tab名称 */
  name: string;
  /** Tab顺序 */
  order: number;
  /** Tab内字段 */
  fields: FormField[];
}

// 流程操作

/** 任务操作DTO */
export interface TaskActionDTO {
  /** 任务ID */
  taskId: string;
  /** 审批意见 */
  opinion?: string;
  /** 审批结果 */
  approvalResult?: 'pass' | 'reject' | 'return' | 'transfer' | 'delegate';
  /** 下一步骤ID */
  nextStepId?: string;
  /** 目标用户ID */
  targetUserId?: string;
  /** 目标用户ID列表（会签） */
  targetUserIds?: string[];
  /** 变量 */
  variables?: Record<string, any>;
  /** 表单数据 */
  formData?: Record<string, any>;
  /** 附件 */
  attachments?: FlowAttachment[];
}

/** 启动流程DTO */
export interface StartProcessDTO {
  /** 流程定义ID */
  definitionId: string;
  /** 业务标题 */
  title: string;
  /** 紧急程度 */
  urgency?: UrgencyLevel;
  /** 表单数据 */
  formData?: Record<string, any>;
  /** 变量 */
  variables?: Record<string, any>;
  /** 第一个处理人ID */
  firstAssigneeId?: string;
}

/** 撤回DTO */
export interface WithdrawDTO {
  /** 实例ID */
  instanceId: string;
  /** 撤回意见 */
  opinion?: string;
}

/** 驳回DTO */
export interface RejectDTO {
  /** 任务ID */
  taskId: string;
  /** 驳回意见 */
  opinion?: string;
  /** 目标步骤ID（驳回到指定步骤） */
  targetStepId?: string;
}

/** 委托DTO */
export interface DelegateDTO {
  /** 任务ID */
  taskId: string;
  /** 目标用户ID */
  targetUserId: string;
}

/** 转办DTO */
export interface TransferDTO {
  /** 任务ID */
  taskId: string;
  /** 目标用户ID */
  targetUserId: string;
}

/** 加签DTO */
export interface AddSignDTO {
  /** 实例ID */
  instanceId: string;
  /** 步骤ID */
  stepId: string;
  /** 目标用户ID */
  targetUserId: string;
  /** 会签类型 */
  signType?: 'parallel' | 'sequential';
}

/** 减签DTO */
export interface RemoveSignDTO {
  /** 任务ID */
  taskId: string;
  /** 目标用户ID */
  targetUserId: string;
  /** 减签意见 */
  opinion?: string;
}

/** 催办DTO */
export interface UrgeDTO {
  /** 实例ID */
  instanceId: string;
  /** 消息内容 */
  message?: string;
}

/** 抄送DTO */
export interface CCCopyDTO {
  /** 实例ID */
  instanceId: string;
  /** 抄送用户ID */
  targetUserId: string;
  /** 抄送原因 */
  reason?: string;
}

/** 挂起DTO */
export interface SuspendDTO {
  /** 实例ID */
  instanceId: string;
  /** 挂起原因 */
  reason?: string;
}

// 流程权限

/** 权限类型 */
export type AuthorityType = 'start' | 'view' | 'delete' | 'admin';

/** 流程权限 */
export interface FlowAuthority {
  /** 权限ID */
  id: string;
  /** 流程定义ID */
  definitionId: string;
  /** 权限类型 */
  type: AuthorityType;
  /** 授权类型 */
  authType: 'user' | 'dept' | 'role';
  /** 授权对象ID */
  authId?: string;
  /** 授权对象名称 */
  authName?: string;
  /** 授权值（部门时为ID列表） */
  authValue?: string;
  /** 授权对象 */
  authObj?: Api.System.UserInfo | { id: string; name: string };
  /** 创建时间 */
  createTime?: string;
}

/** 权限查询参数 */
export interface FlowAuthorityQuery {
  /** 流程定义ID */
  definitionId: string;
  /** 权限类型 */
  type?: AuthorityType;
}

// 流程台账

/** 台账列配置 */
export interface LedgerColumn {
  /** 列ID */
  id: string;
  /** 列名称 */
  name: string;
  /** 列字段 */
  field: string;
  /** 列类型 */
  type: 'text' | 'date' | 'number' | 'user' | 'status';
  /** 列宽度 */
  width?: number;
  /** 是否可排序 */
  sortable?: boolean;
  /** 是否可导出 */
  exportable?: boolean;
  /** 格式化 */
  formatter?: string;
}

/** 台账配置 */
export interface LedgerConfig {
  /** 配置ID */
  id: string;
  /** 流程定义ID */
  definitionId: string;
  /** 流程名称 */
  definitionName?: string;
  /** 台账名称 */
  name: string;
  /** 台账URL */
  url?: string;
  /** 列配置 */
  columns: LedgerColumn[];
  /** 查询条件 */
  queryFields?: FormField[];
  /** 创建时间 */
  createTime?: string;
}

/** 台账数据查询 */
export interface LedgerDataQuery {
  /** 台账URL */
  ledgerUrl: string;
  /** 查询参数 */
  searchParams?: Record<string, any>;
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
  /** 是否导出全部 */
  exportAll?: boolean;
}

/** 台账数据响应 */
export interface LedgerDataResp {
  list: Record<string, any>[];
  total: number;
  columns: LedgerColumn[];
  pageNum: number;
  pageSize: number;
}

// 流程统计

/** 流程统计 */
export interface FlowStatistics {
  /** 待办数量 */
  todoCount: number;
  /** 已办数量 */
  doneCount: number;
  /** 发起数量 */
  startCount: number;
  /** 完成数量 */
  completedCount: number;
  /** 按时完成率 */
  onTimeRate: number;
}

/** 分类统计 */
export interface CategoryStatistics {
  /** 分类ID */
  categoryId: string;
  /** 分类名称 */
  categoryName: string;
  /** 待办数量 */
  todoCount: number;
  /** 已办数量 */
  doneCount: number;
  /** 发起数量 */
  startCount: number;
}

/** 柱状图数据 */
export interface HistogramData {
  /** 日期 */
  date: string;
  /** 数值 */
  value: number;
}

/** 饼图数据 */
export interface PieChartData {
  /** 名称 */
  name: string;
  /** 数值 */
  value: number;
  /** 比例 */
  percent?: number;
}

// 流程图

/** 流程图节点 */
export interface FlowNode {
  id: string;
  name: string;
  type: 'start' | 'end' | 'task' | 'gateway' | 'subProcess';
  left?: number;
  top?: number;
  width?: number;
  height?: number;
}

/** 流程图连接 */
export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
  type?: 'normal' | 'conditional' | 'default';
}

// 流程时间线

/** 时间线项类型 */
export type TimelineItemType =
  | 'start'
  | 'submit'
  | 'approve'
  | 'reject'
  | 'withdraw'
  | 'delegate'
  | 'transfer'
  | 'add_sign'
  | 'remove_sign'
  | 'cc'
  | 'urge'
  | 'end'
  | 'suspend'
  | 'activate';

/** 时间线项状态 */
export type TimelineStatus = 'pending' | 'current' | 'completed' | 'rejected' | 'skipped';

/** 时间线项 */
export interface TimelineItem {
  /** 时间线ID */
  id: string;
  /** 实例ID */
  instanceId: string;
  /** 步骤ID */
  stepId?: string;
  /** 步骤名称 */
  stepName?: string;
  /** 节点名称 */
  nodeName?: string;
  /** 时间线类型 */
  type: TimelineItemType;
  /** 状态 */
  status: TimelineStatus;
  /** 操作人ID */
  operatorId?: string;
  /** 操作人姓名 */
  operatorName?: string;
  /** 操作人头像 */
  operatorAvatar?: string;
  /** 办理人ID */
  assigneeId?: string;
  /** 办理人姓名 */
  assigneeName?: string;
  /** 办理人头像 */
  assigneeAvatar?: string;
  /** 操作时间 */
  operateTime?: string;
  /** 意见 */
  opinion?: string;
  /** 审批结果 */
  result?: 'pass' | 'reject' | 'return' | 'transfer' | 'delegate' | 'cancel';
  /** 附件列表 */
  attachments?: FlowAttachment[];
  /** 印章列表 */
  stamps?: FlowStampUsage[];
  /** 用时（毫秒） */
  duration?: number;
  /** 是否逾期 */
  overdue?: boolean;
  /** 扩展字段 */
  extra?: Record<string, any>;
}

/** 时间线数据 */
export interface TimelineData {
  /** 实例ID */
  instanceId: string;
  /** 总耗时 */
  totalDuration?: number;
  /** 时间线列 */
  items: TimelineItem[];
}

// 流程印章

/** 印章类型 */
export type StampType = 'official' | 'financial' | 'contract' | 'personal';

/** 印章状态 */
export type StampStatus = 'active' | 'inactive' | 'expired';

/** 印章信息 */
export interface FlowStamp {
  /** 印章ID */
  id: string;
  /** 印章名称 */
  name: string;
  /** 印章类型 */
  type: StampType;
  /** 印章URL */
  url: string;
  /** 印章状态 */
  status: StampStatus;
  /** 所属用户ID */
  userId?: string;
  /** 所属用户名称 */
  userName?: string;
  /** 所属部门ID */
  deptId?: string;
  /** 所属部门名称 */
  deptName?: string;
  /** 有效期开始 */
  validFrom?: string;
  /** 有效期结束 */
  validTo?: string;
  /** 是否默认 */
  isDefault?: boolean;
  /** 创建时间 */
  createTime?: string;
}

/** 印章使用记录 */
export interface FlowStampUsage {
  /** 记录ID */
  id: string;
  /** 印章ID */
  stampId: string;
  /** 印章名称 */
  stampName?: string;
  /** 实例ID */
  instanceId: string;
  /** 步骤ID */
  stepId?: string;
  /** 使用人ID */
  userId: string;
  /** 使用人姓名 */
  userName?: string;
  /** 使用时间 */
  useTime: string;
  /** IP地址 */
  ipAddress?: string;
}

/** 印章使用请求 */
export interface FlowStampUseReq {
  /** 实例ID */
  instanceId: string;
  /** 步骤ID */
  stepId?: string;
  /** 印章ID */
  stampId: string;
  /** 位置X */
  positionX?: number;
  /** 位置Y */
  positionY?: number;
  /** 旋转角度 */
  rotation?: number;
  /** 缩放比例 */
  scale?: number;
}

/** 印章上传请求 */
export interface FlowStampUploadReq {
  /** 印章名称 */
  name: string;
  /** 印章类型 */
  type: StampType;
  /** 印章文件 */
  file: File;
  /** 有效期开始 */
  validFrom?: string;
  /** 有效期结束 */
  validTo?: string;
  /** 是否默认 */
  isDefault?: boolean;
}

// 外部使用

/** 外部使用申请 */
export interface ExternalApplyResp {
  /** 流程定义ID */
  definitionId: string;
  /** 流程名称 */
  definitionName: string;
  /** 表单URL */
  formUrl: string;
  /** 申请说明 */
  description?: string;
  /** 必填字段 */
  requiredFields?: string[];
}

/** 外部启动DTO */
export interface ExternalStartDTO {
  /** 流程定义ID */
  definitionId: string;
  /** 业务编码 */
  businessKey?: string;
  /** 业务标题 */
  title?: string;
  /** 表单数据 */
  formData?: Record<string, any>;
  /** 发起人ID */
  starterId?: string;
  /** 发起人姓名 */
  starterName?: string;
}

/** 外部查询响应 */
export interface ExternalQueryResp {
  /** 实例ID */
  instanceId: string;
  /** 流程定义ID */
  definitionId: string;
  /** 流程名称 */
  processName?: string;
  /** 业务标题 */
  title?: string;
  /** 业务编码/流水号 */
  businessKey?: string;
  /** 流水号（兼容字段） */
  sn?: string;
  /** 流程状态 */
  status: 'running' | 'pending' | 'completed' | 'cancelled' | 'terminated';
  /** 发起人ID */
  starterId?: string;
  /** 发起人姓名 */
  starterName?: string;
  /** 发起部门ID */
  deptId?: string;
  /** 发起部门名称 */
  deptName?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 当前步骤ID */
  currentStepId?: string;
  /** 当前步骤名称 */
  currentStepName?: string;
  /** 当前处理人ID */
  currentHandlerId?: string;
  /** 当前处理人姓名 */
  currentHandlerName?: string;
  /** 已完成步骤数 */
  completedSteps?: number;
  /** 总步骤数 */
  totalSteps?: number;
  /** 流程历史 */
  history?: ExternalStepInfo[];
  /** 备注说明 */
  remark?: string;
  /** 表单字段配置 */
  formFields?: FormField[];
  /** 表单内容 */
  formContent?: string;
  /** 步骤ID */
  stepId?: string;
  /** 任务ID */
  taskId?: string;
  /** 表单ID */
  formId?: string;
  /** 表单版本 */
  formVersion?: string;
  /** 访问令牌（用于临时访问） */
  token?: string;
}

/** 外部流程步骤信息 */
export interface ExternalStepInfo {
  /** 步骤ID */
  id: string;
  /** 步骤名称 */
  stepName: string;
  /** 步骤索引 */
  index?: number;
  /** 步骤状态 */
  status: 'pending' | 'current' | 'completed' | 'rejected' | 'skipped';
  /** 办理人ID */
  assigneeId?: string;
  /** 办理人姓名 */
  assigneeName?: string;
  /** 开始时间 */
  startTime?: string;
  /** 完成时间 */
  endTime?: string;
  /** 审批意见 */
  opinion?: string;
  /** 审批结果 */
  result?: 'pass' | 'reject' | 'returned' | 'cancelled' | 'agree' | 'disagree';
  /** 附件列表 */
  attachments?: FlowAttachment[];
  /** 印章列表 */
  stamps?: FlowStampUsage[];
  /** 是否逾期 */
  overdue?: boolean;
}

/** 外部申请提交响应 */
export interface ExternalSubmitResp {
  /** 实例ID */
  instId: string;
  /** 任务ID */
  taskId: string;
  /** 流水号 */
  sn?: string;
  /** 业务编码 */
  businessKey?: string;
  /** 访问令牌 */
  token?: string;
}

// 通用响应

/** 通用分页响应 */
export interface PageResp<T> {
  list: T[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 通用ID请求 */
export interface IdReq {
  id: string;
}

/** 通用删除请求 */
export interface DeleteReq {
  ids: string[];
}

// 关联数据

/** 关联数据类型 */
export type FlowRelatedDataType = 'document' | 'image' | 'link' | 'other';

/** 关联数据 */
export interface FlowRelatedData {
  /** 关联数据ID */
  id: string;
  /** 实例ID */
  instanceId?: string;
  /** 步骤ID */
  stepId?: string;
  /** 数据类型 */
  dataType: FlowRelatedDataType;
  /** 标题 */
  title: string;
  /** 编号 */
  no?: string;
  /** 内容描述 */
  content?: string;
  /** 链接地址 */
  url?: string;
  /** 创建时间 */
  createTime?: string;
}

// 步骤定义

/** 步骤定义类型 */
export type StepDefinitionType = 'normal' | 'sign' | 'parallelSign';

/** 办理人类型 */
export type AssigneeType = 'user' | 'dept' | 'role' | 'variable';

/** 会签规则 */
export type SignRule = 'all' | 'any' | 'percent';

/** 步骤定义 */
export interface StepDefinition {
  /** 步骤ID */
  id: string;
  /** 步骤名称 */
  name: string;
  /** 步骤类型 */
  type: StepDefinitionType;
  /** 办理人类型 */
  assigneeType: AssigneeType;
  /** 办理人ID */
  assigneeId?: string;
  /** 办理人姓名 */
  assigneeName?: string;
  /** 会签规则 */
  signRule?: SignRule;
  /** 会签规则值 */
  signRuleValue?: number;
  /** 意见必填 */
  opinionRequired?: boolean;
  /** 附件必填 */
  attachmentRequired?: boolean;
  /** 允许加签 */
  allowAddSign?: boolean;
  /** 允许减签 */
  allowRemoveSign?: boolean;
  /** 表单ID */
  formId?: string;
  /** 表单名称 */
  formName?: string;
  /** 排序号 */
  sort?: number;
  /** 创建时间 */
  createTime?: string;
}

/** 步骤定义查询参数 */
export interface StepDefinitionQuery {
  /** 流程定义ID */
  definitionId: string;
  /** 步骤名称 */
  name?: string;
}

// 快捷意见

/** 快捷意见 */
export interface QuickOpinion {
  /** 意见ID */
  id: string;
  /** 意见内容 */
  content: string;
  /** 意见类型 */
  type?: 'custom' | 'pass' | 'reject' | 'sign' | 'cc';
  /** 评分 */
  score?: number;
  /** 是否默认 */
  isDefault?: boolean;
  /** 排序号 */
  sort?: number;
  /** 创建时间 */
  createTime?: string;
}

// 工作名称表达式

/** 工作名称表达式变量 */
export interface WorkNameVariable {
  /** 变量名 */
  name: string;
  /** 变量描述 */
  label: string;
  /** 变量类型 */
  type: 'system' | 'form' | 'custom';
  /** 示例值 */
  example?: string;
}

/** 工作名称表达式模板 */
export interface WorkNameTemplate {
  /** 模板ID */
  id: string;
  /** 模板名称 */
  name: string;
  /** 模板表达式 */
  expression: string;
  /** 模板描述 */
  description: string;
}

/** 工作名称表达式配置 */
export interface WorkNameExpressionConfig {
  /** 流程定义ID */
  definitionId: string;
  /** 表达式 */
  expression: string;
  /** 是否启用 */
  enabled?: boolean;
  /** 创建时间 */
  createTime?: string;
}

// 流程监控相关类型

/** 流程实例日志 */
export interface FlowInstLog {
  /** 日志ID */
  id: string;
  /** 实例ID */
  instanceId: string;
  /** 操作人ID */
  userId: string;
  /** 操作人姓名 */
  userName: string;
  /** 操作类型 */
  actionType:
    | 'start'
    | 'submit'
    | 'approve'
    | 'reject'
    | 'withdraw'
    | 'transfer'
    | 'delegate'
    | 'cancel'
    | 'delete'
    | 'restore'
    | 'urge';
  /** 操作内容 */
  content: string;
  /** 操作时间 */
  createTime: string;
  /** IP地址 */
  ipAddress?: string;
}

/** 流程实例日志查询参数 */
export interface FlowInstLogQuery {
  /** 实例ID */
  instanceId?: string;
  /** 操作人 */
  userName?: string;
  /** 操作类型 */
  actionType?: string;
  /** 开始时间 */
  startDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 页码 */
  pageNum?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 流程统计查询参数 */
export interface FlowStatisticsQuery {
  /** 流程定义ID */
  definitionId?: string;
  /** 分类ID */
  categoryId?: string;
  /** 开始日期 */
  startDate?: string;
  /** 结束日期 */
  endDate?: string;
}

/** 流程定义发起数量统计 */
export interface DefinitionLaunchCount {
  /** 流程定义ID */
  definitionId: string;
  /** 流程名称 */
  definitionName: string;
  /** 发起数量 */
  launchCount: number;
  /** 完成数量 */
  completedCount: number;
  /** 进行中数量 */
  runningCount: number;
}

/** 操作日志类型 */
export type OperateLogType =
  'create' | 'update' | 'delete' | 'deploy' | 'start' | 'approve' | 'reject' | 'withdraw' | 'transfer' | 'delegate';

// 流程书签

/** 书签记录 */
export interface BookmarkRecord {
  /** 书签ID */
  id: string;
  /** 实例ID */
  instId: string;
  /** 用户ID */
  userId?: string;
  /** 书签名称 */
  bookmarkName: string;
  /** 书签URL */
  bookmarkUrl?: string;
  /** 创建时间 */
  createTime?: string;
  /** 流程ID */
  procId?: string;
  /** 流程名称 */
  procName?: string;
  /** 步骤ID */
  stepId?: string;
  /** 步骤名称 */
  stepName?: string;
  /** 表单ID */
  formId?: string;
  /** 表单版本 */
  frmver?: string;
  /** 任务ID */
  taskId?: string;
  /** 流水号 */
  sn?: string;
  /** 标题/名称 */
  name?: string;
  /** 发起人 */
  starter?: string;
}

/** 添加书签DTO */
export interface AddBookmarkDTO {
  /** 实例ID */
  instId: string;
  /** 书签名称 */
  bookmarkName: string;
  /** 流程ID */
  procId?: string;
  /** 步骤ID */
  stepId?: string;
}

// 流程抄送

/** 抄送任务查询参数 */
export interface CcTaskQuery {
  /** 任务类型: 3-我抄送的, 4-抄送我的 */
  type?: number;
  /** 工作名称 */
  name?: string;
  /** 流水号 */
  sn?: string;
  /** 开始日期 */
  fromdate?: string;
  /** 结束日期 */
  todate?: string;
  /** 发起人 */
  startUser?: string;
  /** 步骤ID */
  stepId?: string;
  /** 流程ID */
  procId?: string;
  /** 页码 */
  pageNo?: number;
  /** 每页条数 */
  pageSize?: number;
}

/** 抄送任务记录 */
export interface CcTaskRecord {
  /** 记录ID */
  id?: string;
  /** 实例ID */
  instId: string;
  /** 流程定义ID */
  procId: string;
  /** 标题 */
  name: string;
  /** 流水号 */
  sn: string;
  /** 发起人 */
  userName: string;
  /** 紧急程度 */
  urgency: string;
  /** 状态 */
  status: string;
  /** 抄送时间 */
  ccTime: string;
  /** 当前办理人 */
  curhandler: string;
  /** 抄送步骤 */
  curstep: string;
  /** 摘要信息 */
  abstractInFo?: string;
  /** 步骤ID */
  stepid?: string;
  /** 表单ID */
  formid?: string;
  /** 表单版本 */
  frmver?: string;
  /** 任务ID */
  taskid?: string;
  /** 删除状态 */
  deleteStatus?: string;
  /** 是否为我需要办理的任务 */
  isru?: boolean;
  /** 已读时间 */
  readTime?: string;
}

// 流程实例操作日志

/** 流程实例操作日志项 */
export interface OperateLogItem {
  /** 日期时间 */
  date: string;
  /** 日志内容 */
  content: string;
  /** 是否加粗（流程节点） */
  bold?: boolean;
  /** 状态（end表示结束节点） */
  status?: string;
  /** 操作人 */
  createBy?: string;
  /** 操作人姓名 */
  createName?: string;
  /** 日志类型 */
  logType?: string;
}

// 面板统计类型

/** 待办工作卡片数据 */
export interface TodoWorkCard {
  /** 当前数量 */
  current: number;
  /** 月增加 */
  monthAdd: number;
  /** 正常数量 */
  normal: number;
  /** 预警数量 */
  earlyWarning: number;
  /** 超时数量 */
  timeout: number;
  /** 进行中数量 */
  progress: number;
  /** 已完成数量 */
  done: number;
  /** 柱状图数据 */
  barData: BarChartItem[];
}

/** 在办工作卡片数据 */
export interface DoingWorkCard {
  /** 在办数量 */
  doing: number;
  /** 完结数量 */
  completed: number;
  /** 完结率 */
  completionRate: number;
  /** 本月进行中 */
  progress: number;
  /** 本月已完成 */
  done: number;
}

/** 待阅工作卡片数据 */
export interface ReadWorkCard {
  /** 当前数量 */
  current: number;
  /** 月增加 */
  monthAdd: number;
  /** 进行中数量 */
  progress: number;
  /** 已完成数量 */
  done: number;
  /** 柱状图数据 */
  barData: BarChartItem[];
}

/** 柱状图数据项 */
export interface BarChartItem {
  /** 日期/月份 */
  date: string;
  /** 数值 */
  value: number;
}

/** 饼图数据项 */
export interface PanelPieItem {
  /** 分类名称 */
  name: string;
  /** 数量 */
  value: number;
  /** 占比 */
  percent?: number;
}

/** 月度柱状图数据项 */
export interface PanelBarItem {
  /** 月份 */
  month: string;
  /** 我申请数量 */
  apply: number;
  /** 我办理数量 */
  handle: number;
}

/** 面板统计数据 */
export interface PanelStatistics {
  /** 待办工作 */
  todoWork: TodoWorkCard;
  /** 在办工作 */
  doingWork: DoingWorkCard;
  /** 待阅工作 */
  readWork: ReadWorkCard;
  /** 已办工作 */
  doneWork: {
    /** 当前数量 */
    current: number;
    /** 本月完成 */
    monthDone: number;
  };
}

// 流程发起相关类型

/** 启动流程响应 */
export interface StartProcessResp {
  /** 实例ID */
  instId: string;
  /** 名称 */
  name: string;
  /** 流水号 */
  sn?: string;
  /** 发起人 */
  starter: string;
  /** 发起人姓名 */
  starterName?: string;
  /** 流程定义ID */
  procId: string;
  /** 流程定义Key */
  procKey: string;
  /** 流程定义名称 */
  procName?: string;
  /** 状态 */
  status: number;
  /** 挂起状态 */
  holdUpStatus: number;
  /** 超时状态 */
  timeOutStatus: number;
  /** 紧急程度 */
  urgency: string;
  /** 业务Key */
  businessKey?: string;
  /** 业务类型 */
  businessType?: string;
  /** 开始时间 */
  startTime?: string;
  /** 结束时间 */
  endTime?: string;
  /** 创建时间 */
  createTime?: string;
}

/** 流程定义详情（扩展） */
export interface FlowDefinitionDetail {
  /** 流程定义ID */
  id: string;
  /** 流程key */
  key: string;
  /** 流程名称 */
  name: string;
  /** 流程版本 */
  version: number;
  /** 流程状态 */
  status: ProcessStatus;
  /** 流程分类ID */
  categoryId: string;
  /** 流程分类名称 */
  categoryName: string;
  /** 描述 */
  description?: string;
  /** 管理部门 */
  deptId?: string;
  /** 管理部门名称 */
  deptName?: string;
  /** 创建人 */
  creatorId?: string;
  /** 创建人姓名 */
  creatorName?: string;
  /** 创建时间 */
  createTime?: string;
  /** 更新时间 */
  updateTime?: string;
  /** 外部使用: 0-否, 1-是（后端 fe_wf_model.external_use 是 int，此前误声明为 boolean） */
  externalUse?: number;
  /** 是否删除 */
  isDeleted?: boolean;
  /** 图标 */
  icon?: string;
  /** 颜色 */
  color?: string;
  /** 紧急程度默认值 */
  defaultUrgency?: string;
  /** 表单ID */
  formId?: string;
  /** 表单版本 */
  frmVer?: string;
  /** 模型ID */
  modelId?: string;
  /** 步骤ID */
  stepId?: string;
}

// 20260723-表单物理业务表（fe_frm_*）相关类型

/** 保存表单数据请求 */
export interface SaveFormDataReq {
  instId: string;
  procId?: string;
  procKey?: string;
  taskId?: string;
  /** 20260724-新增：当前步骤定义 ID（BPMN userTask key，如 Activity_1ml6pmh） */
  currentStepId?: string;
  /** 20260724-新增：共享步骤 ID（流程设计器"表单管理"Tab 设置）。
   *  非空 → 当前步骤是"共享指针"，数据写到 (inst_id, shareStepId) 行（源步骤行）
   *  空/不传 → 当前步骤是"独立步骤"，数据写到 (inst_id, currentStepId) 行 */
  shareStepId?: string;
  /** 表单 key（fd_<id> 或 m_<hash>） */
  formKey?: string;
  formVersion?: number;
  /** 业务字段（前端字段名 → 值），会被包装为 f_<field> 写到物理业务表 */
  formData?: Record<string, any>;
  /** true=草稿, false=正式提交 */
  isDraft?: boolean;
  operator?: string;
}

/** 保存表单数据响应 — 见后端 R<Map>，request 自动剥包装 */
export interface SaveFormDataResp {
  tableName?: string;
  formKey?: string;
  formVersion?: number;
  instId?: string;
  isDraft?: boolean;
  success: boolean;
  error?: string;
  /** 20260724-新增：实际写入的 step_id（独立模式=currentStepId，共享模式=shareStepId） */
  effectiveStepId?: string;
  /** 20260724-新增：是否共享模式（true=共享到源步骤行，false=独立） */
  sharedMode?: boolean;
}

/** 加载表单数据响应 — 见后端 R<Map> */
export interface LoadFormDataResp {
  /** 原始业务字段，key 不带 f_ 前缀（前端字段名） */
  [fieldName: string]: any;
}

/** 物理表信息 */
export interface PhysicalTableInfo {
  id: number;
  formKey: string;
  formVersion: number;
  tableName: string;
  tableComment?: string;
  status: number;
  activated: number;
  recordCount: number;
  createdBy?: string;
  createdTime?: string;
  updatedTime?: string;
  /** 物理表实际是否存在（DDL 是否真建了表） */
  actuallyExists: boolean;
}

/** 物理表数据查询请求 */
export interface TableDataQueryReq {
  formKey: string;
  formVersion: number;
  limit?: number;
  /** 动态条件，如 {starter: 'zhang'} */
  filters?: Record<string, string>;
}

/** 物理表数据行（任意字段） */
export type TableDataRow = Record<string, any>;

/** 迁移状态 */
export interface MigrationStatus {
  totalPhysicalTables: number;
  migratedDrafts: number;
  migratedRuVars: number;
  migratedHiVars: number;
  failedCount: number;
  totalMigrationLogs: number;
  latestMigrationTime?: string;
}

/** 手动迁移响应 */
export interface MigrateResp {
  migratedDrafts: number;
  migratedVars: number;
}

/** 报表：物理表数据量统计 */
export interface PhysicalTableOverviewRow {
  formKey: string;
  formVersion: number;
  tableName: string;
  tableComment?: string;
  recordCount: number;
  activated: number;
  actuallyExists: boolean;
}

// 步骤设置批量保存 - 20261130-chenweihua：与后端 StepSettingSaveRequest 逐字段对齐。
// 字段省略（undefined）表示不修改，后端 COALESCE 保留数据库原值。

/** POST /workflow/step/setting/save 请求体 */
export interface StepSettingSaveRequest {
  modelId: string;
  /** 后端已无对应字段，Jackson 静默丢弃；保留仅为兼容现有调用方 */
  flowId?: string;
  /** 后端 20261102 起删除顶层 procId，静默丢弃 */
  procId?: string;
  procVersion: number;
  steps: StepSettingSaveStepPayload[];
  /** 仅用于生成 If-Match 请求头，后端不从 body 读取 */
  etag?: string;
}

/** 单步骤的扁平配置载荷；与后端 StepSettingSaveRequest.StepPayload 对齐 */
export interface StepSettingSaveStepPayload {
  /** 已存在配置主键，后端据此区分 update/insert；当前前端未下发 */
  id?: number;
  stepId: string;
  stepName?: string;

  // 意见框 / 评价
  opinionName?: string;
  opinionTip?: string;
  opinionStyle?: string;
  evaluateName?: string;
  feedbackCopywriting?: string;
  noticeTime?: number;

  // 基本选项（0/1）
  firstStep?: number;
  showQuick?: number;
  showAgree?: number;
  showEvaluate?: number;
  showFeedbackTime?: number;
  enableNotice?: number;
  showCustomLabel?: number;
  showProcessStepChart?: number;
  showPublicAtt?: number;
  showOpinionEdit?: number;
  backupOpinionAbled?: number;
  showRelatedData?: number;
  showAutographPhoto?: number;
  showStartTime?: number;
  showConsumeTime?: number;
  showEditDelOption?: number;
  opinionPosition?: number;
  userSelectInDetail?: number;
  requiredOption?: number;
  requiredOpinion?: number;
  agreeRequired?: number;
  disagreeRequired?: number;
  menuTypeId?: string;

  // PC 样式 / 可见性
  pcStepPosition?: string;
  pcStepStyle?: string;
  stepShow?: string;
  stepAttShow?: string;
  opinionShow?: string;
  showStepList?: string;
  showAttStepList?: string;
  showOpinionStepList?: string;

  // 限时设置
  limitTime?: number;
  limitTimeCalMode?: string;
  reminderTime?: number;
  reminderNumber?: number;
  reminderInterval?: number;
  nextStepUser?: number;
  allStepUser?: number;
  flowSponsor?: number;
  assignStepUser?: number;
  assignUser?: number;
  assignStepUserModel?: string;
  assignUserList?: string;
  weekDayExclude?: string;
  autoUserList?: string;
  timeoutFeedbackUserList?: string;
  noticeExpression?: string;
  timeoutNoticeExpression?: string;

  // 效率 / 附件权限 / 图标
  efficiencyConfig?: string;
  publicAttAuthority?: string;
  iconType?: number;
  iconImgurl?: string;
  iconImgurl2?: string;
  iconImgurl3?: string;

  // 各 Tab 配置（JSON 字符串）
  buttonConfig?: string;
  userConfig?: string;
  defaultForm?: string;
  defaultVersion?: string;
  formConfig?: string;
  automationConfig?: string;
  attachConfig?: string;
  collaborationConfig?: string;
  storageConfig?: string;
  dataOperationConfig?: string;
  ledgerConfig?: string;
  operationConfig?: string;
  kanbanConfig?: string;
  splicingConfig?: string;
  startEventConfig?: string;
}

/** POST /workflow/step/setting/save 响应体 */
export interface StepSettingSaveResponse {
  savedStepIds: string[];
  latestUpdatedAt: number;
  newEtag: string;
}

/**
 * 流程设计器扩展类型的真实定义位于 ./index（历史上与 API 函数同文件维护）。
 * 适配器与其他分区统一从 `@/service/api/workflow/types` 引用，这里做类型再导出，
 * 避免重复定义；`export type` 在编译期擦除，不产生运行时循环依赖。
 */
export type {
  ConditionExpression,
  DataOperationItem,
  FlowButtonConfig,
  FormFieldAttriLink,
  GuideConfigStep,
  SerialNumberConfig
} from './index';
