/**
 * 流程审批数据管理 API
 */
import { request } from '@/service/request';
// 20260723-新增：从前端 authStore 拿当前登录用户 ID，
// 作为 task 页相关接口的 userId 参数。
// 之前不传 userId 导致后端 PostgreSQL 下走 "WHERE user_id = NULL" 永远返回空集，
// 「待我审批 / 我的申请 / 已办 / 全部」Tab 全部显示 0 条。
import { useAuthStore } from '@/store/modules/auth';

/** 流程审批数据查询参数 */
export interface FlowApprovalQuery {
  dataId?: string;
  formId?: string;
  instanceId?: string;
  definitionId?: string;
  stepId?: string;
  approvalUserId?: string;
  approvalStatus?: number;
  approvalEnd?: number;
  urgency?: string;
  keyword?: string;
  startDate?: string;
  endDate?: string;
  pageNum?: number;
  pageSize?: number;
}

/**
 * 流程审批数据
 * 同时包含 camelCase（标准）和 lowercase（兼容旧端页面）两种字段名，
 * 后端 TaskVO 返回 camelCase，前端 adaptTaskToApproval 复制到 lowercase 别名。
 */
export interface FlowApprovalData {
  // 主键
  id: string;
  dataId: string;
  taskId?: string;
  instanceId?: string;
  /** 20261127-chenweihua：后端 TaskVO 原始字段名（「我抄送的」Tab 直接用原始行，没有 dataId/instanceId 别名） */
  instId?: string;
  procId?: string;
  stepId?: string;

  // 表单
  formId: string;
  formName?: string;
  frmVer?: string;

  // 业务
  definitionId?: string;
  definitionName?: string;
  title?: string;
  businessTitle?: string;
  businessKey?: string;
  sn?: string;

  // 用户
  applicantUserId?: string | number;
  applicantDeptName?: string;
  applicantLoginName?: string;
  starter?: string;
  starterName?: string;
  approvalUserId?: string;
  approvalUserName?: string;
  userId?: string;
  userName?: string;
  deptId?: string;
  deptName?: string;

  // 当前办理人
  currentHandler?: string;
  /**
   * 20261112-chenweihua：办理人「姓名」，后端 enrichTaskDisplay 由 deal_user 批量解析后回填。
   * currentHandler / curhandler 是引擎原始口径（形如 sys_user:1，多人逗号分隔），
   * 前端要靠它和当前用户 ID 比对判断「是否本人待办」，所以姓名必须另开一个字段。
   */
  currentHandlerName?: string;

  // 步骤
  stepName?: string;
  currentStepName?: string;

  // 紧急程度
  urgency?: string;
  urgencyText?: string;

  // 状态
  approvalStatus?: number;
  approvalStatusText?: string;
  approvalEnd?: number;
  status?: number;
  deleteStatus?: number;
  holdUpStatus?: number;
  timeOutStatus?: number;

  // 时间
  createTime?: string;
  ccTime?: string;
  readTime?: string;
  updateTime?: string;
  /**
   * 20261204-chenweihua：抄送来源的行才有值。
   * ccId = fe_wf_inst_cc.id，前端打开一行抄送后要靠它回写已读；
   * ccToUserId = 接收人ID，用来确认这条抄送确实是抄给我的（避免把我抄送的误标已读）。
   */
  ccId?: number | string;
  ccToUserId?: string;

  // 摘要
  abstractInFo?: string;
  consumeTime?: string;

  // 操作标记
  isru?: boolean;
  isEnd?: number;
  takeBack?: number;
  timingSubmitValue?: string | null;
  /**
   * 20261127-chenweihua（收回规则变更）：本行所属实例当前登录用户能否收回。
   * 后端 enrichTaskDisplay 按「实际下推人 + 下一步骤未读 + 流程未结束」批量计算，
   * 按实例判断、与 Tab 无关；只有 true 才渲染【收回】按钮，不能收回的一律不显示。
   */
  canWithdraw?: boolean;

  // 按钮权限
  withdrawable?: boolean;
  canUrge?: boolean;
  linkageButton?: any[] | null;
  appConventionButton?: any[] | null;
  appConfigurationButton?: any[] | null;

  // 审批意见
  opinion?: string;
  approvalResult?: string;
  approvalResultText?: string;
  formDataJson?: string;

  // lowercase 兼容旧端页面（通过 adaptTaskToApproval 从 camelCase 复制）
  taskid?: string;
  instid?: string;
  procid?: string;
  stepid?: string;
  formid?: string;
  frmver?: string;
  curhandler?: string;
  curstep?: string;
  startdate?: string;
}

/** 保存审批参数 */
export interface SaveApprovalParams {
  dataId?: string;
  formId: string;
  instanceId?: string;
  definitionId?: string;
  stepId?: string;
  stepName?: string;
  opinion?: string;
  approvalResult?: string;
  nextStepId?: string;
  nextStepName?: string;
  targetUserId?: string;
  targetUserIds?: string[];
  variables?: Record<string, any>;
  formData?: Record<string, any>;
}

/** 意见修改记录 */
export interface OpinionRecord {
  id: string;
  flowDataId?: string;
  opinionId?: string;
  oldContent?: string;
  newContent?: string;
  updateUserId?: string;
  updateUserName?: string;
  updateTime?: string;
  reason?: string;
}

/** 催办记录 */
export interface UrgeRecord {
  id: string;
  dataId?: string;
  urgeUserId?: string;
  urgeUserName?: string;
  urgeTime?: string;
  urgeContent?: string;
  instId?: string;
}

/** 催办状态 */
export interface UrgeStatus {
  canUrge: boolean;
  lastUrgeTime?: string;
  urgeCount?: number;
}

/** 任务数量统计 */
export interface TaskCountStat {
  totalNum: number;
  myApplyNum: number;
  myApprovalNum: number;
  ccNum: number;
  doneNum: number;
}

/** 标准化紧急程度 */
function normalizeUrgency(v: string | undefined): string {
  if (!v) return 'general';
  const s = String(v).trim();
  if (s === '一般' || s === 'general' || s === '普通') return 'general';
  if (s === '紧急' || s === 'urgent') return 'urgent';
  if (s === '加急' || s === 'very_urgent' || s === '非常紧急') return 'very_urgent';
  return 'general';
}

/**
 * 把后端 TaskVO 适配为前端 FlowApprovalData 形状
 * 同时复制 camelCase → lowercase 别名，兼容旧端页面直接访问 row.procid 等。
 */
function adaptTaskToApproval(t: any): FlowApprovalData {
  const userName = t.userName ?? t.approvalUserName ?? '';
  const procId = t.procId ?? '';
  const stepId = t.stepId ?? '';
  const instId = t.instId ?? '';
  const taskId = t.taskId ?? '';
  const formId = t.formId ?? '';
  const frmVer = t.frmVer ?? '';
  const startTime = t.startTime ?? t.createTime ?? '';

  const isru = t.isru ?? false;
  const takeBack = t.takeBack ?? 0;

  return {
    // 主键
    id: taskId || instId || '',
    dataId: taskId || instId || '',
    taskId,
    taskid: taskId,
    instanceId: instId,
    instid: instId,
    procId,
    procid: procId,
    stepId,
    stepid: stepId,
    // 表单
    formId,
    formid: formId,
    formName: t.formName ?? '',
    frmVer,
    frmver: frmVer,
    // 业务
    definitionId: t.procKey ?? procId,
    // 20261127-chenweihua：definitionName 只表示"流程定义名"（列表的流程名/业务类型列用），
    // 后端 processName 就是流程定义名，实例标题在 instName 里，两者不再混用
    definitionName: t.processName ?? t.instName ?? '',
    // 20261127-chenweihua：标题统一取实例标题（fe_wf_inst_info.name，与流程详情页同源）
    title: t.instName ?? t.processName ?? '',
    /**
     * 20261127-chenweihua：业务标题必须与详情页一致 —— 优先实例标题 instName
     * （详情页 profile.name 同一个字段，由「工作名称配置」的标题表达式求值写入），
     * 取不到才回落流程定义名，避免列表显示"请假申请"、详情却是"请假申请行政管理…"。
     */
    businessTitle: t.instName ?? t.name ?? t.processName ?? '',
    businessKey: t.sn ?? t.businessKey ?? '',
    sn: t.sn ?? '',
    /**
     * 20260723-补：业务类型 = workflow_model.category_id（写入了 inst_info.business_type），
     * enrichTasks 已 join 进 TaskVO.businessType 字段。
     */
    businessType: t.businessType ?? '',
    business_type: t.businessType ?? '',
    // 用户
    userName,
    applicantUserId: t.userId ?? t.starter ?? '',
    applicantDeptName: t.deptName ?? '',
    applicantLoginName: t.starter ?? t.userLoginName ?? '',
    starter: t.starter,
    starterName: t.starterName,
    approvalUserId: t.userId ?? '',
    approvalUserName: userName,
    userId: t.userId,
    deptId: t.deptId,
    deptName: t.deptName,
    // 当前办理人
    currentHandler: t.currentHandler ?? t.curhandler ?? '',
    curhandler: t.curhandler ?? t.currentHandler ?? '',
    currentHandlerName: t.currentHandlerName ?? '',
    // 步骤
    stepName: t.stepName ?? '',
    currentStepName: t.currentStepName ?? t.curstep ?? '',
    curstep: t.curstep ?? t.currentStepName ?? '',
    // 紧急程度
    urgency: normalizeUrgency(t.urgency),
    urgencyText: t.urgencyText,
    // 状态
    approvalStatus: t.dealStatus ?? 0,
    // 20261002-修复：approvalUserId / approvalUserName 在本对象里被写了两次（另一处见上方「用户」分组），
    //   esbuild 会报 Duplicate key 且后者静默覆盖前者。两处取值完全相同，故删除此处重复项。
    createTime: startTime,
    startdate: startTime,
    ccTime: t.ccTime ?? '',
    readTime: t.readTime ?? '',
    // 20261204-chenweihua：抄送记录ID / 接收人ID 原样透传（非抄送来源的行两者都为空）
    ccId: t.ccId ?? '',
    ccToUserId: t.ccToUserId ?? '',
    status: t.status ?? (t.dealStatus === 1 ? 3 : 2),
    deleteStatus: t.deleteStatus ?? 0,
    holdUpStatus: t.holdUpStatus ?? 0,
    timeOutStatus: t.timeOutStatus ?? 0,
    // 摘要
    abstractInFo: t.abstractInFo ?? '',
    // 操作标记
    isru,
    takeBack,
    timingSubmitValue: t.timingSubmitValue ?? null,
    // 20261127-chenweihua：收回资格原样取后端口径（true 才显示【收回】按钮）
    canWithdraw: t.canWithdraw === true,
    withdrawable: isru === true && (takeBack === 0 || takeBack === undefined),
    canUrge: String(t.userId) !== String(t.starter),
    // 按钮
    linkageButton: t.linkageButton ?? null,
    appConventionButton: t.appConventionButton ?? null,
    appConfigurationButton: t.appConfigurationButton ?? null,
    /**
     * 20260801-修复：isEnd 直接取后端字段，不再用 isru 反推。
     * 旧实现 isEnd: isru === false ? 1 : 0 会把所有"非运行中"流程都标成已结束（包括挂起/退回），
     * 与 detail.vue / FormBody.vue 的"status 3/9/99 才是已结束"约定不一致。
     * 后端在 TaskVO 里同时返回了 isEnd（0/1），这里如实取。
     */
    isEnd: typeof t.isEnd === 'number' ? t.isEnd : isru === false ? 1 : 0
  } as FlowApprovalData;
}

/**
 * 20260723-新增：从 authStore 取当前登录用户 ID（用于 task 页相关接口的 userId 参数）。
 * 取不到时返回 undefined，由后端兜底（SaToken/LoginHelper）。
 */
function getCurrentUserId(): string | undefined {
  try {
    const authStore = useAuthStore();
    const uid = authStore?.userInfo?.user?.userId;
    //  store 类型把 userId 声明为 number，但历史数据/后端可能下发空串，这里保留运行时比较
    if (uid === undefined || uid === null || (uid as unknown) === '') return undefined;
    return String(uid);
  } catch {
    return undefined;
  }
}

/**
 * 20260723-新增：构造 task 页接口的统一 query 参数，把 userId 带上。
 * 不传 userId 时后端 PostgreSQL 下走 "WHERE user_id = NULL" 永远返回空集，
 * 整个「待我审批 / 我的申请 / 已办 / 全部」Tab 全部显示 0 条。
 */
function buildTaskQuery(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const userId = getCurrentUserId();
  return {
    pageNum: 1,
    pageSize: 1000,
    ...(userId ? { userId } : {}),
    ...extra
  };
}

/**
 * 20261128-chenweihua：新增可选 pageSize。
 * buildTaskQuery 默认 pageSize=1000（审批页等要全量做前端分页，口径不动）；
 * 工作台首页的待办卡片只做概览——卡片高度固定、卡内滚动，实际可见 5~6 行，
 * 拉 1000 条既放大响应体又渲染上千个 DOM 节点，把主线程锁死、连带首屏其它请求排队。
 * 这类「只取预览」的调用方显式传 pageSize，其余调用方不传，行为与原来完全一致。
 */
export function fetchTodoList(keyword?: string, pageSize?: number) {
  return request<{ list: any[] }>({
    url: '/workflow/task/todo',
    method: 'get',
    // extra 在 buildTaskQuery 里最后展开，pageSize 传了即覆盖默认 1000
    params: buildTaskQuery({ keyword, ...(pageSize ? { pageSize } : {}) })
  }).then(res => (res.data?.list || []).map(adaptTaskToApproval));
}

/** 获取我已审批列表（pageSize 语义同 fetchTodoList） */
export function fetchDoneList(keyword?: string, pageSize?: number) {
  return request<{ list: any[] }>({
    url: '/workflow/task/done',
    method: 'get',
    params: buildTaskQuery({ keyword, ...(pageSize ? { pageSize } : {}) })
  }).then(res => (res.data?.list || []).map(adaptTaskToApproval));
}

/** 获取我的申请列表 */
export function fetchMyApplyList(keyword?: string) {
  return request<{ list: any[] }>({
    url: '/workflow/task/my-apply',
    method: 'get',
    params: buildTaskQuery({ keyword })
  }).then(res => (res.data?.list || []).map(adaptTaskToApproval));
}

/** 获取抄送我的列表（pageSize 语义同 fetchTodoList） */
export function fetchCCList(keyword?: string, pageSize?: number) {
  return request<{ list: any[] }>({
    url: '/workflow/task/copy',
    method: 'get',
    params: buildTaskQuery({ keyword, ...(pageSize ? { pageSize } : {}) })
  }).then(res => (res.data?.list || []).map(adaptTaskToApproval));
}

/**
 * 20261204-chenweihua：获取「我抄送给别人」的列表（cc_form_user_id = 我）。
 * 与 fetchCCList 走同一套适配：行 id / instanceId / readTime / ccId / ccToUserId 齐全，
 * 否则表格 row-key 为空、点「查看」拼不出详情地址。
 */
export function fetchSentCcList(keyword?: string) {
  return request<{ list: any[] }>({
    url: '/workflow/task/copy',
    method: 'get',
    params: buildTaskQuery({ keyword, type: 'sent' })
  }).then(res => (res.data?.list || []).map(adaptTaskToApproval));
}

/** 获取全部列表 */
export function fetchAllList(keyword?: string) {
  return request<{ list: any[] }>({
    url: '/workflow/task/all',
    method: 'get',
    params: buildTaskQuery({ keyword })
  }).then(res => (res.data?.list || []).map(adaptTaskToApproval));
}

/** 获取处理意见修改记录 */
export function fetchOpinionUpdateRecord(flowDataId: string) {
  return request<OpinionRecord[]>({
    url: '/tableFlowData/findOpinionUpdateRecord',
    method: 'get',
    params: { flowDataId }
  });
}

/** 获取催办记录 */
export function fetchUrgeRecords(dataId: string) {
  return request<UrgeRecord[]>({
    url: '/tableFlowData/urgeRecords',
    method: 'get',
    params: { dataId }
  });
}

/** 获取催办状态 */
export function fetchUrgeStatus(dataId: string) {
  return request<UrgeStatus>({
    url: '/tableFlowData/urgeStatus',
    method: 'get',
    params: { dataId }
  });
}

/**
 * 获取用户任务数量统计（formId 维度，20260804-改为调 /workflow/task/counts/formId）
 * <p>原先走 /workflow/task/count（实际命中 WorkflowTaskFrontendCompatController.miniCount，只返回 total），
 * 一直全 0。现在改为调新接口 /workflow/task/counts/formId，返回 6 路运行中实例数。
 */
export function fetchGetUserTaskNum(formId?: number, _type: number = 1) {
  return request<{
    todoCount: number;
    doneCount: number;
    myApplyCount: number;
    ccCount: number;
    myCcCount: number;
    // 20261204-新增：抄送未读数（阅读后立即减少），与 /counts 同口径
    ccUnreadCount: number;
    myCcUnreadCount: number;
    // 20260804-新增：每个 tab 对应的"运行中"实例数，用于 tab 右上角角标
    myApplyRunningCount: number;
    doneRunningCount: number;
    ccRunningCount: number;
    myCcRunningCount: number;
    allRunningCount: number;
    // 兼容旧字段
    totalNum: number;
  }>({
    url: '/workflow/task/counts/formId',
    method: 'get',
    params: { formId }
  });
}

/** 催办 */
export function fetchUrgent(params: { instId: string; stepId?: string }) {
  return request({
    url: '/workflow/task/urge',
    method: 'post',
    data: params
  });
}

/** 催办所有人 */
export function fetchUrgentAll(params: { instId: string; stepId?: string }) {
  return request({
    url: '/workflow/task/urge',
    method: 'post',
    data: params
  });
}

/** 获取审批详情 */
export function fetchApprovalDetail(taskId: string) {
  return request<FlowApprovalData>({
    url: `/workflow/task/${taskId}`,
    method: 'get'
  });
}

/** 保存审批意见 */
export function fetchSaveApproval(params: {
  dataId?: string;
  taskId: string;
  opinion?: string;
  approvalResult?: string;
  nextStepId?: string;
  targetUserId?: string;
  variables?: Record<string, any>;
}) {
  const resultMap: Record<string, number> = {
    pass: 1,
    reject: 2,
    transfer: 3,
    delegate: 4
  };
  return request({
    url: '/workflow/task/complete',
    method: 'post',
    data: {
      taskId: params.taskId,
      opinion: params.opinion,
      approvalResult: resultMap[params.approvalResult ?? ''] ?? 0,
      nextStepId: params.nextStepId,
      targetUserId: params.targetUserId,
      variables: params.variables
    }
  });
}

/** 获取用户操作权限 */
export function fetchUserOperationAuth(taskId: string) {
  return request<any>({
    url: `/workflow/task/${taskId}`,
    method: 'get'
  });
}

/** 获取待办数量 */
export function fetchTodoCount() {
  return request<{ count: number }>({
    url: '/workflow/task/todo/count',
    method: 'get'
  });
}
