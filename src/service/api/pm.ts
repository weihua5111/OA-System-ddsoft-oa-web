/**
 * PM 通用项目管理 —— 前端唯一数据出口（20261127-chenweihua）
 * 契约真源：docs/20261127-通用项目管理模块-05-接口设计文档.md
 * 全部走 src/service/request，不新建 axios 实例；不挂 mock 开关（后端报错原样冒出）。
 */
import { request as flatRequest } from '@/service/request';
import type {
  PmActivity,
  PmAttachment,
  PmBaseline,
  PmBudgetItem,
  PmCapability,
  PmCapacity,
  PmChange,
  PmComment,
  PmConfig,
  PmCostRecord,
  PmDocDir,
  PmDocument,
  PmEvmSummary,
  PmHealthDetail,
  PmImportReport,
  PmIssue,
  PmIteration,
  PmLeave,
  PmMember,
  PmMilestone,
  PmNotification,
  PmPageResult,
  PmProgram,
  PmProject,
  PmProjectType,
  PmRate,
  PmRecycle,
  PmRisk,
  PmRule,
  PmSearchResult,
  PmStage,
  PmStakeholder,
  PmTask,
  PmTaskDep,
  PmUserOption,
  PmWorkloadUser,
  PmWorklog
} from '@/types/api/pm';

type Q = Record<string, unknown>;

/**
 * 20261127-chenweihua：createFlatRequest resolve 的是 {data,error,response} 包装对象
 * （仅业务 code 非 0/200 才 re-throw）。直接当业务数据用会让所有字段变 undefined。
 * 与 crms.ts 同口径一次性解包：error 非空即抛，成功只返回内层 data。
 */
async function request<T = unknown>(config: Parameters<typeof flatRequest>[0]): Promise<T> {
  const res = await flatRequest(config);
  if (res.error) throw res.error;
  return res.data as T;
}

/* 组合 */

export const pmProgramApi = {
  page: (params?: Q) => request<PmPageResult<PmProgram>>({ url: '/pm/program/page', method: 'get', params }),
  tree: () => request<PmProgram[]>({ url: '/pm/program/tree', method: 'get' }),
  detail: (id: string) => request<PmProgram>({ url: `/pm/program/${id}`, method: 'get' }),
  overview: (id: string) => request<Q>({ url: `/pm/program/${id}/overview`, method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/program', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/program', method: 'put', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/program/${ids}`, method: 'delete' })
};

/* 类型模板 */

export const pmTypeApi = {
  list: (params?: Q) => request<PmProjectType[]>({ url: '/pm/type/list', method: 'get', params }),
  detail: (id: string) => request<PmProjectType>({ url: `/pm/type/${id}`, method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/type', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/type', method: 'put', data: body }),
  publish: (id: string) => request<number>({ url: `/pm/type/${id}/publish`, method: 'post' }),
  remove: (ids: string) => request<undefined>({ url: `/pm/type/${ids}`, method: 'delete' })
};

/* 项目 */

export const pmProjectApi = {
  page: (params?: Q) => request<PmPageResult<PmProject>>({ url: '/pm/project/page', method: 'get', params }),
  my: () => request<PmProject[]>({ url: '/pm/project/my', method: 'get' }),
  detail: (id: string) => request<PmProject>({ url: `/pm/project/${id}`, method: 'get' }),
  overview: (id: string) => request<Q>({ url: `/pm/project/${id}/overview`, method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/project', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/project', method: 'put', data: body }),
  submitReview: (id: string) => request<undefined>({ url: `/pm/project/${id}/submit-review`, method: 'post' }),
  review: (id: string, result: string, note?: string) =>
    request<undefined>({ url: `/pm/project/${id}/review`, method: 'post', data: { result, note } }),
  start: (id: string) => request<undefined>({ url: `/pm/project/${id}/start`, method: 'post' }),
  cancel: (id: string) => request<undefined>({ url: `/pm/project/${id}/cancel`, method: 'post' }),
  archive: (id: string) => request<undefined>({ url: `/pm/project/${id}/archive`, method: 'post' }),
  unarchive: (id: string) => request<undefined>({ url: `/pm/project/${id}/unarchive`, method: 'post' }),
  config: (id: string) => request<PmConfig>({ url: `/pm/project/${id}/config`, method: 'get' }),
  /** 能力协商：前端裁剪按钮的依据，非成员也返回（contentVisible=false） */
  capabilities: (id: string) => request<PmCapability>({ url: `/pm/project/${id}/capabilities`, method: 'get' }),
  updateConfig: (id: string, configJson: string) =>
    request<number>({ url: `/pm/project/${id}/config`, method: 'put', data: { configJson } }),
  remove: (ids: string) => request<undefined>({ url: `/pm/project/${ids}`, method: 'delete' })
};

/* 成员 / 干系人 */

export const pmMemberApi = {
  list: (projectId: string) => request<PmMember[]>({ url: '/pm/member/list', method: 'get', params: { projectId } }),
  add: (body: Q) => request<undefined>({ url: '/pm/member', method: 'post', data: body }),
  updateRole: (body: Q) => request<undefined>({ url: '/pm/member/role', method: 'put', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/member/${ids}`, method: 'delete' }),
  roles: (projectId: string) => request<Q[]>({ url: '/pm/member/roles', method: 'get', params: { projectId } })
};

export const pmStakeholderApi = {
  list: (projectId: string) =>
    request<PmStakeholder[]>({ url: '/pm/stakeholder/list', method: 'get', params: { projectId } }),
  create: (body: Q) => request<string>({ url: '/pm/stakeholder', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/stakeholder', method: 'put', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/stakeholder/${ids}`, method: 'delete' })
};

/* 阶段 / 里程碑 */

export const pmStageApi = {
  list: (projectId: string) => request<PmStage[]>({ url: '/pm/stage/list', method: 'get', params: { projectId } }),
  gate: (body: Q) => request<undefined>({ url: '/pm/stage/gate', method: 'put', data: body }),
  advance: (id: string) => request<undefined>({ url: `/pm/stage/${id}/advance`, method: 'post' }),
  update: (body: Q) => request<number>({ url: '/pm/stage', method: 'put', data: body })
};

export const pmMilestoneApi = {
  page: (params?: Q) => request<PmPageResult<PmMilestone>>({ url: '/pm/milestone/page', method: 'get', params }),
  detail: (id: string) => request<PmMilestone>({ url: `/pm/milestone/${id}`, method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/milestone', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/milestone', method: 'put', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/milestone/${ids}`, method: 'delete' }),
  accept: (id: string, result: string, note?: string) =>
    request<undefined>({ url: `/pm/milestone/${id}/accept`, method: 'post', data: { result, note } })
};

/* 任务 */

export const pmTaskApi = {
  page: (params?: Q) => request<PmPageResult<PmTask>>({ url: '/pm/task/page', method: 'get', params }),
  tree: (projectId: string, iterationId?: string) =>
    request<PmTask[]>({ url: '/pm/task/tree', method: 'get', params: { projectId, iterationId } }),
  detail: (id: string) => request<Q>({ url: `/pm/task/${id}`, method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/task', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/task', method: 'put', data: body }),
  transition: (id: string, status: string, comment?: string) =>
    request<undefined>({ url: `/pm/task/${id}/transition`, method: 'post', data: { status, comment } }),
  remove: (ids: string) => request<undefined>({ url: `/pm/task/${ids}`, method: 'delete' }),
  batch: (ids: string[], action: string, payload: Q) =>
    request<Q[]>({ url: '/pm/task/batch', method: 'post', data: { ids, action, payload } }),
  move: (id: string, body: Q) => request<undefined>({ url: `/pm/task/${id}/move`, method: 'put', data: body }),
  rank: (id: string, beforeId?: string | null, afterId?: string | null) =>
    request<string>({ url: `/pm/task/${id}/rank`, method: 'put', data: { beforeId, afterId } }),
  deps: (id: string) => request<PmTaskDep[]>({ url: `/pm/task/${id}/deps`, method: 'get' }),
  addDep: (body: Q) => request<string>({ url: '/pm/task/dep', method: 'post', data: body }),
  removeDep: (ids: string) => request<undefined>({ url: `/pm/task/dep/${ids}`, method: 'delete' }),
  gantt: (projectId: string, iterationId?: string) =>
    request<Q>({ url: '/pm/task/gantt', method: 'get', params: { projectId, iterationId } }),
  kanban: (projectId: string, iterationId?: string) =>
    request<Q>({ url: '/pm/task/kanban', method: 'get', params: { projectId, iterationId } }),
  calendar: (projectId: string, month?: string) =>
    request<PmTask[]>({ url: '/pm/task/calendar', method: 'get', params: { projectId, month } }),
  schedule: (projectId: string) => request<Q>({ url: '/pm/task/schedule', method: 'post', data: { projectId } }),
  activities: (id: string, params?: Q) =>
    request<PmPageResult<PmActivity>>({ url: `/pm/task/${id}/activities`, method: 'get', params }),
  /** 项目任务全量补同步到任务中心（历史数据一次性补齐，幂等；详情入口跳转前兜底调用） */
  syncProject: (projectId: string) => request<number>({ url: `/pm/task/sync-project/${projectId}`, method: 'post' })
};

/* 迭代 / 基线 */

export const pmIterationApi = {
  list: (projectId: string) =>
    request<PmIteration[]>({ url: '/pm/iteration/list', method: 'get', params: { projectId } }),
  create: (body: Q) => request<string>({ url: '/pm/iteration', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/iteration', method: 'put', data: body }),
  start: (id: string) => request<undefined>({ url: `/pm/iteration/${id}/start`, method: 'post' }),
  close: (id: string, body: Q) => request<undefined>({ url: `/pm/iteration/${id}/close`, method: 'post', data: body }),
  burndown: (id: string) => request<Q>({ url: `/pm/iteration/${id}/burndown`, method: 'get' }),
  velocity: (projectId: string) => request<Q>({ url: '/pm/iteration/velocity', method: 'get', params: { projectId } }),
  remove: (ids: string) => request<undefined>({ url: `/pm/iteration/${ids}`, method: 'delete' })
};

export const pmBaselineApi = {
  list: (projectId: string) =>
    request<PmBaseline[]>({ url: '/pm/baseline/list', method: 'get', params: { projectId } }),
  freeze: (body: Q) =>
    request<string>({
      url: '/pm/baseline/freeze',
      method: 'post',
      params: { projectId: body.projectId },
      data: { name: body.name, remark: body.remark }
    }),
  compare: (id: string) => request<Q[]>({ url: `/pm/baseline/${id}/compare`, method: 'get' }),
  reset: (body: Q) => request<string>({ url: '/pm/baseline/reset', method: 'post', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/baseline/${ids}`, method: 'delete' })
};

/* 工时 / 费率 */

export const pmWorklogApi = {
  page: (params?: Q) => request<PmPageResult<PmWorklog>>({ url: '/pm/worklog/page', method: 'get', params }),
  my: (params?: Q) => request<PmPageResult<PmWorklog>>({ url: '/pm/worklog/my', method: 'get', params }),
  create: (body: Q) => request<string>({ url: '/pm/worklog', method: 'post', data: body }),
  /** 20261127-chenweihua：记工时弹窗需透出原始 response 的软提示 msg（当日 >8h 负荷），
   * 单独保留 flat 出口（{data,error,response}）；其余调用方一律走 create（中心解包）。 */
  createFlat: (body: Q) => flatRequest({ url: '/pm/worklog', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/worklog', method: 'put', data: body }),
  submit: (ids: string[]) => request<undefined>({ url: '/pm/worklog/submit', method: 'post', data: { ids } }),
  approve: (ids: string[], approved: boolean, reason?: string) =>
    request<undefined>({ url: '/pm/worklog/approve', method: 'post', data: { ids, approved, reason } }),
  redFlush: (id: string) => request<string>({ url: `/pm/worklog/${id}/red-flush`, method: 'post' }),
  remove: (ids: string) => request<undefined>({ url: `/pm/worklog/${ids}`, method: 'delete' }),
  stats: (params?: Q) => request<Q>({ url: '/pm/worklog/stats', method: 'get', params })
};

export const pmRateApi = {
  list: () => request<PmRate[]>({ url: '/pm/rate/list', method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/rate', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/rate', method: 'put', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/rate/${ids}`, method: 'delete' })
};

/* 风险 / 问题 / 变更 */

export const pmRiskApi = {
  page: (params?: Q) => request<PmPageResult<PmRisk>>({ url: '/pm/risk/page', method: 'get', params }),
  /** 20261206-chenweihua：总览跨项目高分风险，后端按可见性过滤 */
  topRed: (limit = 5) => request<PmRisk[]>({ url: '/pm/risk/top-red', method: 'get', params: { limit } }),
  detail: (id: string) => request<PmRisk>({ url: `/pm/risk/${id}`, method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/risk', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/risk', method: 'put', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/risk/${ids}`, method: 'delete' }),
  toIssue: (id: string) => request<string>({ url: `/pm/risk/${id}/to-issue`, method: 'post' })
};

export const pmIssueApi = {
  page: (params?: Q) => request<PmPageResult<PmIssue>>({ url: '/pm/issue/page', method: 'get', params }),
  detail: (id: string) => request<PmIssue>({ url: `/pm/issue/${id}`, method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/issue', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/issue', method: 'put', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/issue/${ids}`, method: 'delete' }),
  escalate: (id: string) => request<undefined>({ url: `/pm/issue/${id}/escalate`, method: 'post' })
};

export const pmChangeApi = {
  page: (params?: Q) => request<PmPageResult<PmChange>>({ url: '/pm/change/page', method: 'get', params }),
  detail: (id: string) => request<PmChange>({ url: `/pm/change/${id}`, method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/change', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/change', method: 'put', data: body }),
  decide: (id: string, result: string, note?: string) =>
    request<undefined>({ url: `/pm/change/${id}/decide`, method: 'post', data: { result, note } }),
  remove: (ids: string) => request<undefined>({ url: `/pm/change/${ids}`, method: 'delete' })
};

/* 预算 / 费用 */

export const pmBudgetApi = {
  items: (projectId: string) =>
    request<PmBudgetItem[]>({ url: '/pm/budget/items', method: 'get', params: { projectId } }),
  createItem: (body: Q) => request<string>({ url: '/pm/budget/item', method: 'post', data: body }),
  updateItem: (body: Q) => request<number>({ url: '/pm/budget/item', method: 'put', data: body }),
  removeItem: (ids: string) => request<undefined>({ url: `/pm/budget/item/${ids}`, method: 'delete' }),
  summary: (projectId: string, eacMode?: string) =>
    request<PmEvmSummary>({ url: '/pm/budget/summary', method: 'get', params: { projectId, eacMode } }),
  evmTrend: (projectId: string, dateFrom?: string, dateTo?: string) =>
    request<{ date: string; pv: number | null; ev: number | null; ac: number | null }[]>({
      url: '/pm/budget/evm-trend',
      method: 'get',
      params: { projectId, dateFrom, dateTo }
    })
};

export const pmCostApi = {
  page: (params?: Q) => request<PmPageResult<PmCostRecord>>({ url: '/pm/cost/page', method: 'get', params }),
  create: (body: Q) => request<string>({ url: '/pm/cost', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/cost', method: 'put', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/cost/${ids}`, method: 'delete' })
};

/* 文档 / 评论 / 附件 / 活动 */

export const pmDocApi = {
  dirTree: (projectId: string) =>
    request<PmDocDir[]>({ url: '/pm/doc/dir-tree', method: 'get', params: { projectId } }),
  createDir: (body: Q) => request<string>({ url: '/pm/doc/dir', method: 'post', data: body }),
  updateDir: (body: Q) => request<number>({ url: '/pm/doc/dir', method: 'put', data: body }),
  removeDir: (ids: string) => request<undefined>({ url: `/pm/doc/dir/${ids}`, method: 'delete' }),
  page: (params?: Q) => request<PmPageResult<PmDocument>>({ url: '/pm/doc/page', method: 'get', params }),
  detail: (id: string) => request<Q>({ url: `/pm/doc/${id}`, method: 'get' }),
  create: (body: Q) => request<string>({ url: '/pm/doc', method: 'post', data: body }),
  newVersion: (id: string, body: Q) => request<number>({ url: `/pm/doc/${id}/version`, method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/doc', method: 'put', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/doc/${ids}`, method: 'delete' }),
  accept: (id: string, result: string) =>
    request<undefined>({ url: `/pm/doc/${id}/accept`, method: 'post', data: { status: result } })
};

export const pmCommentApi = {
  list: (targetType: string, targetId: string) =>
    request<PmComment[]>({ url: '/pm/comment/list', method: 'get', params: { targetType, targetId } }),
  create: (body: Q) => request<string>({ url: '/pm/comment', method: 'post', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/comment/${ids}`, method: 'delete' })
};

export const pmAttachmentApi = {
  list: (targetType: string, targetId: string) =>
    request<PmAttachment[]>({ url: '/pm/attachment/list', method: 'get', params: { targetType, targetId } }),
  create: (body: Q) => request<string>({ url: '/pm/attachment', method: 'post', data: body }),
  remove: (ids: string) => request<undefined>({ url: `/pm/attachment/${ids}`, method: 'delete' }),
  /** 20261130-chenweihua：磁盘化——附件字节经 PM 权限把关后从服务端读取，前端只能 blob 下载（a-href 不带鉴权） */
  download: (id: string) => request<Blob>({ url: `/pm/attachment/download/${id}`, method: 'get', responseType: 'blob' })
};

/**
 * 20261130-chenweihua：PM 附件统一下载（磁盘化）。
 * 后端业务异常（越权/无文件/不存在）仍以 HTTP 200 + JSON 返回，blob 下载需先识别 application/json 再提示，
 * 口径与项目列表导出 doExport 一致；真下载走临时 a 标签触发浏览器保存。
 */
export async function downloadPmAttachment(id: string, fileName?: string) {
  const blob = await pmAttachmentApi.download(id);
  if (!(blob instanceof Blob)) throw new Error('下载失败，请稍后重试');
  if (blob.type.includes('application/json')) {
    let msg = '下载失败，请稍后重试';
    try {
      msg = JSON.parse(await blob.text())?.msg || msg;
    } catch {
      /* 非 JSON 时保留兜底文案 */
    }
    throw new Error(msg);
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName || 'attachment';
  anchor.click();
  URL.revokeObjectURL(url);
}

export const pmActivityApi = {
  page: (params?: Q) => request<PmPageResult<PmActivity>>({ url: '/pm/activity/page', method: 'get', params })
};

/* 通知 / 规则 */

export const pmNotificationApi = {
  page: (params?: Q) => request<PmPageResult<PmNotification>>({ url: '/pm/notification/page', method: 'get', params }),
  unreadCount: () => request<number | string>({ url: '/pm/notification/unread-count', method: 'get' }),
  read: (id: string) => request<undefined>({ url: `/pm/notification/${id}/read`, method: 'post' }),
  readAll: () => request<undefined>({ url: '/pm/notification/read-all', method: 'post' })
};

export const pmRuleApi = {
  list: (projectId: string) => request<PmRule[]>({ url: '/pm/rule/list', method: 'get', params: { projectId } }),
  create: (body: Q) => request<string>({ url: '/pm/rule', method: 'post', data: body }),
  update: (body: Q) => request<number>({ url: '/pm/rule', method: 'put', data: body }),
  toggle: (id: string) => request<undefined>({ url: `/pm/rule/${id}/toggle`, method: 'post' }),
  remove: (ids: string) => request<undefined>({ url: `/pm/rule/${ids}`, method: 'delete' })
};

/* 报表 / 资源 */

export const pmReportApi = {
  projectDashboard: (projectId: string) =>
    request<Q>({ url: '/pm/report/project-dashboard', method: 'get', params: { projectId } }),
  portfolioDashboard: (programId?: string) =>
    request<Q>({ url: '/pm/report/portfolio-dashboard', method: 'get', params: { programId } }),
  cfd: (projectId: string, dateFrom?: string, dateTo?: string) =>
    request<Q[]>({ url: '/pm/report/cfd', method: 'get', params: { projectId, dateFrom, dateTo } }),
  cycleTime: (projectId: string) => request<Q>({ url: '/pm/report/cycle-time', method: 'get', params: { projectId } }),
  weekly: (projectId: string, weekStart?: string) =>
    request<Q>({ url: '/pm/report/weekly', method: 'get', params: { projectId, weekStart } }),
  healthDetail: (projectId: string) =>
    request<PmHealthDetail>({ url: '/pm/report/health-detail', method: 'get', params: { projectId } })
};

export const pmResourceApi = {
  workload: (params?: Q) => request<PmWorkloadUser[]>({ url: '/pm/resource/workload', method: 'get', params }),
  capacity: (userId: string) =>
    request<PmCapacity>({ url: '/pm/resource/capacity', method: 'get', params: { userId } }),
  updateCapacity: (body: Q) => request<undefined>({ url: '/pm/resource/capacity', method: 'put', data: body }),
  leave: (params?: Q) => request<PmLeave[]>({ url: '/pm/resource/leave', method: 'get', params }),
  createLeave: (body: Q) => request<string>({ url: '/pm/resource/leave', method: 'post', data: body }),
  removeLeave: (ids: string) => request<undefined>({ url: `/pm/resource/leave/${ids}`, method: 'delete' }),
  calendar: (year?: number) => request<Q[]>({ url: '/pm/resource/calendar', method: 'get', params: { year } }),
  levelPreview: (body: Q) => request<Q[]>({ url: '/pm/resource/level/preview', method: 'post', data: body }),
  levelApply: (shifts: Q[]) => request<Q>({ url: '/pm/resource/level/apply', method: 'post', data: { shifts } })
};

/* 导入导出 / 回收站 / 搜索 / 我的 / meta */

export const pmIoApi = {
  templateUrl: (kind: string) => `${import.meta.env.VITE_APP_BASE_API || '/dev-api'}/pm/io/template?kind=${kind}`,
  /** 20261127-chenweihua：模板带鉴权，a-href 不携带 Authorization，改 blob 下载 */
  downloadTemplate: (kind: string) =>
    request<Blob>({ url: '/pm/io/template', method: 'get', params: { kind }, responseType: 'blob' }),
  dryRun: (projectId: string, kind: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    form.append('projectId', projectId);
    return request<PmImportReport>({ url: '/pm/io/dry-run', method: 'post', data: form });
  },
  import: (projectId: string, kind: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    form.append('kind', kind);
    form.append('projectId', projectId);
    return request<Q>({ url: '/pm/io/import', method: 'post', data: form });
  },
  /** 20261127-chenweihua：后端 @RequestParam 取值，参数必须走 query 而非 JSON body */
  export: (body: Q) => request<Blob>({ url: '/pm/io/export', method: 'post', params: body, responseType: 'blob' })
};

export const pmRecycleApi = {
  page: (params?: Q) => request<PmPageResult<PmRecycle>>({ url: '/pm/recycle/page', method: 'get', params }),
  restore: (id: string) => request<undefined>({ url: `/pm/recycle/${id}/restore`, method: 'post' }),
  purge: (ids: string) => request<undefined>({ url: `/pm/recycle/${ids}`, method: 'delete' })
};

export interface PmSearchQuery {
  /** 类型 facet；为空表示全部。后端按 array 绑定，前端用逗号拼串 */
  types?: string[];
  pageNum?: number;
  pageSize?: number;
}

export const pmSearchApi = {
  search: (keyword: string, query?: PmSearchQuery) =>
    request<PmSearchResult>({
      url: '/pm/search',
      method: 'get',
      params: { keyword, types: query?.types?.length ? query.types.join(',') : undefined, ...query }
    })
};

export const pmMyApi = {
  tasks: (params?: Q) => request<PmPageResult<PmTask>>({ url: '/pm/my/tasks', method: 'get', params }),
  /** 20261206-chenweihua：总览今日关注专用，与 dashboard 数字同源 */
  dueTasks: (params?: Q) => request<PmPageResult<PmTask>>({ url: '/pm/my/due-tasks', method: 'get', params }),
  approvals: () => request<Q>({ url: '/pm/my/approvals', method: 'get' }),
  dashboard: () => request<Q>({ url: '/pm/my/dashboard', method: 'get' })
};

export const pmMetaApi = {
  users: (keyword?: string) => request<PmUserOption[]>({ url: '/pm/meta/users', method: 'get', params: { keyword } }),
  enums: () => request<Record<string, { value: string; label: string }[]>>({ url: '/pm/meta/enums', method: 'get' })
};

/* 保存视图/列配置：契约 05 未定义 view-config/tag 端点（缺口已报告），
   个人视图配置暂用 localStorage（stores/modules/pm.ts），不造死接口调用。 */

/**
 * 定时任务运维（20261128-chenweihua）：运行记录 + 人工重跑。
 * 权限 pm:job:manage（仅超级管理员），重跑会触发全量快照，前端需二次确认。
 */
export const pmJobApi = {
  runs: (days?: number) => request<Q[]>({ url: '/pm/admin/job/run', method: 'get', params: { days } }),
  rerun: (name: string, date?: string) =>
    request<number>({ url: `/pm/admin/job/${name}/rerun`, method: 'post', params: { date } })
};
