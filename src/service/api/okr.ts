/**
 * OKR 目标管理系统 - 前端唯一数据出口
 *
 * 20261010-chenweihua（关键取舍，与 collab-task 刻意不同）：
 * - collab-task 的 realCall() 会catch 全部异常静默回退 Mock，v3.1 §5.4 明确禁止 ——
 *   静默兜底会掩盖真实的鉴权/接口错误，联调时难以定位。OKR 宁可显式抛错，也不给假数据；
 * - 对接后端时**只改本文件**：USE_MOCK 置 false，并把对应 mockXxx() 换成 request()，
 *   页面 / types / utils / components / store 均零改动。
 */
import { request } from '@/service/request';
import * as mock from '@/views/okr/mock/service';
import type {
  AchievementDistribution,
  ApiResult,
  OkrBlocker,
  OkrChangeLog,
  OkrChangeLogInput,
  OkrCheckin,
  OkrCycle,
  OkrCycleCreateInput,
  OkrCycleUpdateInput,
  OkrDashboardSummary,
  OkrKeyResult,
  OkrKeyResultCreateInput,
  OkrKeyResultUpdateInput,
  OkrObjective,
  OkrObjectiveCreateInput,
  OkrObjectiveNode,
  OkrObjectiveUpdateInput,
  OkrOrgDrillNode,
  OkrQuery,
  OkrRadarData,
  OkrReview,
  OkrReviewCreateInput,
  OkrReviewUpdateInput,
  OkrScore,
  OkrScoreSheet,
  OkrTaskLink,
  OkrTeam,
  PageResult
} from '@/types/api/okr';

/**
 * 是否强制走 Mock。
 *
 * ⚠️ 临时妥协：本期纯 Mock 演示，为便于免登录查看效果，全模块路由加了 constant 白名单。
 *    对接后端时本常量改 false，且需移除 customRoutes 中的 constant: true。
 */
const USE_MOCK = true;

/**
 * 🔴 寻址参数：列表查询条件 + 可选的实体 ID。
 *
 * 20261010-chenweihua:在 OkrQuery 上并入可选 id，而不是把它塞进 OkrQuery ——
 * OkrQuery 是「列表筛选条件」的业务语义（周期/团队/状态/关键词），
 * 实体 ID 不属于筛选条件；用交叉类型表达超集，既让 write 接口能传 id，
 * 又不会让读接口的调用点误以为可以拿 id 当筛选条件用。
 */
type OkrPathParams = OkrQuery & { id?: string };

/**
 * 未来真实请求用的最小配置形状（避免为了一个类型去动@sa/axios 的全局声明）
 *
 * 20261010-chenweihua:params 用索引签名而不是 `Record<string, unknown>`——
 * OkrQuery 是 interface（没有隐式索引签名），整体赋给 Record<string, unknown> 会报 TS2322。
 * 🔴 data 是写接口的请求体形状：不能用 `AxiosError`/`AxiosRequestConfig` 之类的
 * 外部类型做形参 —— 本仓同时装了axios 1.13.2 与 1.18.1，两份 .d.ts 的同名类型
 * 来自不同包，用错版本会直接 TS2345。故这里只声明自己真正用到的三个字段。
 */
interface OkrRequestConfig {
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  params?: { [key: string]: unknown };
  /** 写接口的请求体 */
  data?: unknown;
}

/** Mock 直通（mock 层已返回 ApiResult，此处仅统一出口签名） */
function fromMock<T>(p: Promise<ApiResult<T>>): Promise<ApiResult<T>> {
  return p;
}

/**
 * transform 之后，返回值是否仍带 `code` 字段（即 R 外壳尚未被剥掉）。
 *
 * 20261010-chenweihua:这是判定「要不要重新包装」的唯一依据。
 * service/request/index.ts 的 transform 会剥掉普通 R<T> 与 RuoYi 分页的外壳，
 * 但 `data` 为 null、响应体带 rows、以及带 code 的其它响应会**原样**返回整个外壳。
 * 注意「无 code 字段」那种情况 transform 也会裸返回，但那时它已经**不是**外壳了，
 * 故这里只认 code 字段，不靠猜。
 */
function looksLikeEnvelope(value: unknown): value is ApiResult<unknown> {
  return typeof value === 'object' && value !== null && 'code' in value;
}

/**
 * 真实请求包装：显式抛错，不静默兜底（v3.1 §5.4）。
 *
 * 20261010-chenweihua:🔴 本函数原先把 request() 的data 直接当 ApiResult<T> 返回，是错的 ——
 * `request` 是 createFlatRequest，其 transform 已经把后端 R 外壳剥掉了：
 *   · 普通 R<T>          → 返回 T 本身（不再是 {code,msg,data}）
 *   · RuoYi 分页{total}  → 返回 {total,list}
 *   · data 为 null       → 返回整个 R 外壳（保留 code/msg）
 *   · 响应无 code 字段    → 裸返回整个响应体
 * 四种形态并存，若按固定形状解包，切真实接口后所有页面都会拿到 undefined（全线空白）。
 *
 * 故这里**按形态重新包装**成ApiResult<T>：让真实路径与 mock 路径的返回形状完全一致，
 * 13 个页面与 useOkrPage 零改动，也不用给后端定死分页/无返回体接口的出参形状。
 */
export async function fromReal<T>(config: OkrRequestConfig): Promise<ApiResult<T>> {
  const { data, error } = await request<unknown>(config);
  // 两条错误路径都要覆盖：HTTP/网络错误走 {error}，业务码失败(code∉{0,200})在
  // createFlatRequest 里被 re-throw（见 packages/axios/src/index.ts），
  // 因此上面的 await 已经把它抛出去了，这里只需处理 {error} 这一支。
  if (error) throw new Error(`[OKR] ${config.url} 请求失败：${error.message}`);

  // transform 少数分支会**原样**返回 R 外壳（带 code），需按外壳里的实际载荷还原：
  //   · 带 rows  → 列表接口的载荷在 rows 上（外壳没有 data，直接透传会让 res.data 为 undefined）
  //   · 只有 code/msg（data 为 null）→ 载荷就是 null，表示该接口无返回体
  if (looksLikeEnvelope(data)) {
    const envelope = data as ApiResult<unknown> & { rows?: unknown };
    return {
      code: envelope.code,
      message: envelope.message,
      data: ('rows' in envelope ? envelope.rows : envelope.data) as T
    };
  }
  return { code: 200, message: 'success', data: data as T };
}

/**
 * 统一出口：本期恒走 Mock；USE_MOCK=false 后自动切真实
 *
 * 20261010-chenweihua:method/params 收成单个 options 对象，一是别把 max-params 顶穿，
 * 二是调用处的真实意图（筛选条件）不该被位置参数拆散——`call('/okr/score/sheet', fn, { params: query })`
 * 里那个 'GET' 纯属占位，读者得数着位置才知道 query 传给了谁。
 *
 * 🔴 写接口扩展（20261010）：新增 body 形参，路径参数（id）仍走 params ——
 * 后端 `/okr/objective/{id}` 的 id 既能作路径段也能作 query，两种后端写法都能接。
 * body 独立于 params 是因为语义不同：params 是筛选/寻址条件（进 URL），
 * body 是待写入的实体（进请求体）；混在一起会让「哪些字段会出现在浏览器地址栏」
 * 这件安全相关的事失去判断依据。
 * OkrPathParams 只多一个可选 id，是 OkrQuery 的超集，不影响既有 23 个 fetch* 调用点。
 */
function call<T>(
  url: string,
  mockFn: () => Promise<ApiResult<T>>,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; params?: OkrPathParams; body?: unknown } = {}
): Promise<ApiResult<T>> {
  const { method = 'GET', params, body } = options;
  // 🔴 query 必须透传给真实请求。此前 call() 完全不接收查询参数，
  // 导致切真实接口后 cycleId/teamId/keyword 永远发不出去，页面只能看到全量数据。
  // 展开成索引签名再传：OkrQuery 是 interface，整体赋给 Record<string,unknown> 会报 TS2322
  return USE_MOCK ? fromMock(mockFn()) : fromReal<T>({ url, method, params: { ...params }, data: body });
}

/* ==================== 团队 / 周期 ==================== */

export function fetchTeams(): Promise<ApiResult<OkrTeam[]>> {
  return call('/okr/team/list', () => mock.fetchTeams());
}

export function fetchCycles(query?: OkrQuery): Promise<ApiResult<OkrCycle[]>> {
  return call('/okr/cycle/list', () => mock.fetchCycles(query), { params: query });
}

export function fetchCycleById(id: string): Promise<ApiResult<OkrCycle>> {
  return call(`/okr/cycle/${id}`, () => mock.fetchCycleById(id));
}

/* ==================== 目标 ==================== */

export function fetchObjectives(query?: OkrQuery): Promise<ApiResult<OkrObjective[]>> {
  return call('/okr/objective/list', () => mock.fetchObjectives(query), { params: query });
}

export function fetchObjectiveTree(query?: OkrQuery): Promise<ApiResult<OkrObjectiveNode[]>> {
  return call('/okr/objective/tree', () => mock.fetchObjectiveTree(query), { params: query });
}

export function fetchObjectiveById(id: string): Promise<ApiResult<OkrObjective>> {
  return call(`/okr/objective/${id}`, () => mock.fetchObjectiveById(id));
}

/* ==================== KR ==================== */

export function fetchKeyResults(query?: OkrQuery): Promise<ApiResult<OkrKeyResult[]>> {
  return call('/okr/key-result/list', () => mock.fetchKeyResults(query), { params: query });
}

export function fetchKeyResultsByObjective(objectiveId: string): Promise<ApiResult<OkrKeyResult[]>> {
  return call(`/okr/key-result/by-objective/${objectiveId}`, () => mock.fetchKeyResultsByObjective(objectiveId));
}

export function fetchKeyResultById(id: string): Promise<ApiResult<OkrKeyResult>> {
  return call(`/okr/key-result/${id}`, () => mock.fetchKeyResultById(id));
}

export function fetchKeyResultPage(query: OkrQuery): Promise<ApiResult<PageResult<OkrKeyResult>>> {
  return call('/okr/key-result/page', () => mock.fetchKeyResultPage(query), { params: query });
}

/* ==================== 打卡 ==================== */

export function fetchCheckins(query?: OkrQuery): Promise<ApiResult<OkrCheckin[]>> {
  return call('/okr/checkin/list', () => mock.fetchCheckins(query), { params: query });
}

export function fetchCheckinCalendar(cycleId: string): Promise<ApiResult<OkrCheckin[]>> {
  return call('/okr/checkin/calendar', () => mock.fetchCheckinCalendar(cycleId));
}

/* ==================== 阻塞 ==================== */

export function fetchBlockers(query?: OkrQuery): Promise<ApiResult<OkrBlocker[]>> {
  return call('/okr/blocker/list', () => mock.fetchBlockers(query), { params: query });
}

/* ==================== 评分 ==================== */

export function fetchScores(query?: OkrQuery): Promise<ApiResult<OkrScore[]>> {
  return call('/okr/score/list', () => mock.fetchScores(query), { params: query });
}

/**
 * 周期评分表（后端已 join 好 KR 标题/权重，前端不再自己拼对象）
 *
 * 🔴 cycleId 必须参与过滤：评分表是「某一个周期的评分清单」，混周期数据在业务上就是错的。
 * 缺省取当前执行中的周期；显式切到已归档周期时照样能取到该周期的历史定稿记录。
 * 返回容器带 cycleId/cycleName，页面据此告知用户在看哪个周期（不靠本地 store 反推）。
 */
export function fetchScoreSheet(query?: OkrQuery): Promise<ApiResult<OkrScoreSheet>> {
  return call('/okr/score/sheet', () => mock.fetchScoreSheet(query), { params: query });
}

/* ==================== 变更 / 复盘 ==================== */

export function fetchChangeLogs(query?: OkrQuery): Promise<ApiResult<OkrChangeLog[]>> {
  return call('/okr/change-log/list', () => mock.fetchChangeLogs(query), { params: query });
}

export function fetchReviews(query?: OkrQuery): Promise<ApiResult<OkrReview[]>> {
  return call('/okr/review/list', () => mock.fetchReviews(query), { params: query });
}

/* ==================== 任务关联（M11，只读） ==================== */

export function fetchTaskLinks(keyResultId: string): Promise<ApiResult<OkrTaskLink[]>> {
  return call('/okr/link/task-list', () => mock.fetchTaskLinks(keyResultId));
}

/** 全量任务关联（看板汇总用） */
export function fetchAllTaskLinks(): Promise<ApiResult<OkrTaskLink[]>> {
  return call('/okr/link/task-list', () => mock.fetchAllTaskLinks());
}

/* ==================== 统计（M8） ==================== */

export function fetchRadarData(query?: OkrQuery): Promise<ApiResult<OkrRadarData>> {
  return call('/okr/stat/radar', () => mock.fetchRadarData(query), { params: query });
}

export function fetchAchievementDistribution(query?: OkrQuery): Promise<ApiResult<AchievementDistribution[]>> {
  return call('/okr/stat/achievement', () => mock.fetchAchievementDistribution(query), { params: query });
}

export function fetchDashboardSummary(query?: OkrQuery): Promise<ApiResult<OkrDashboardSummary>> {
  return call('/okr/stat/summary', () => mock.fetchDashboardSummary(query), { params: query });
}

export function fetchOrgDrill(query?: OkrQuery): Promise<ApiResult<OkrOrgDrillNode>> {
  return call('/okr/stat/org-drill', () => mock.fetchOrgDrill(query), { params: query });
}

/* ==================== 写入（CRUD） ==================== */

/**
 * 🔴 写函数统一契约（20261010）
 *
 * - 与 fetch* 完全同构：都返回 ApiResult<T>，USE_MOCK 翻 false 即切真实接口，页面零改动；
 * - 路径参数（id）走 params 而非拼进 url 字符串：后端 `/okr/objective/{id}` 的 id 是雪花 ID，
 *   直接字符串插值会让调用点看不出这是个 URL 片段，且漏 encodeURIComponent 时会出问题；
 * - 删除类接口统一返回 ApiResult<null>：删除不需要载荷，但保持 ApiResult 外壳，
 *   页面才能用同一套「code 判成功」的写法，不必为删除单开一个分支。
 */

export function createObjective(input: OkrObjectiveCreateInput): Promise<ApiResult<OkrObjective>> {
  return call('/okr/objective', () => mock.createObjective(input), { method: 'POST', body: input });
}

export function updateObjective(id: string, input: OkrObjectiveUpdateInput): Promise<ApiResult<OkrObjective>> {
  return call(`/okr/objective/${id}`, () => mock.updateObjective(id, input), {
    method: 'PUT',
    params: { id },
    body: input
  });
}

export function removeObjective(id: string, reason?: string): Promise<ApiResult<null>> {
  return call(`/okr/objective/${id}`, () => mock.removeObjective(id, reason), {
    method: 'DELETE',
    params: { id },
    body: { reason }
  });
}

export function createKeyResult(input: OkrKeyResultCreateInput): Promise<ApiResult<OkrKeyResult>> {
  return call('/okr/key-result', () => mock.createKeyResult(input), { method: 'POST', body: input });
}

export function updateKeyResult(id: string, input: OkrKeyResultUpdateInput): Promise<ApiResult<OkrKeyResult>> {
  return call(`/okr/key-result/${id}`, () => mock.updateKeyResult(id, input), {
    method: 'PUT',
    params: { id },
    body: input
  });
}

export function removeKeyResult(id: string, reason?: string): Promise<ApiResult<null>> {
  return call(`/okr/key-result/${id}`, () => mock.removeKeyResult(id, reason), {
    method: 'DELETE',
    params: { id },
    body: { reason }
  });
}

export function createCycle(input: OkrCycleCreateInput): Promise<ApiResult<OkrCycle>> {
  return call('/okr/cycle', () => mock.createCycle(input), { method: 'POST', body: input });
}

export function updateCycle(id: string, input: OkrCycleUpdateInput): Promise<ApiResult<OkrCycle>> {
  return call(`/okr/cycle/${id}`, () => mock.updateCycle(id, input), {
    method: 'PUT',
    params: { id },
    body: input
  });
}

export function createReview(input: OkrReviewCreateInput): Promise<ApiResult<OkrReview>> {
  return call('/okr/review', () => mock.createReview(input), { method: 'POST', body: input });
}

export function updateReview(id: string, input: OkrReviewUpdateInput): Promise<ApiResult<OkrReview>> {
  return call(`/okr/review/${id}`, () => mock.updateReview(id, input), {
    method: 'PUT',
    params: { id },
    body: input
  });
}

/** 补记变更留痕（目标放弃、阻塞升级等非新建操作的留痕入口） */
export function createChangeLog(input: OkrChangeLogInput): Promise<ApiResult<OkrChangeLog>> {
  return call('/okr/change-log', () => mock.createChangeLog(input), { method: 'POST', body: input });
}

/**
 * 目标下 KR 权重合计（表单实时提示「合计应为 100%」用）
 *
 * 20261010-chenweihua:单独导出而不让页面自己算 —— 页面手上的 KR 列表是筛选后的
 * （可能只含当前周期），拿它算合计会漏掉其它周期的 KR，得出偏小的错误权重和。
 */
export function objectiveKeyResultWeight(objectiveId: string): number {
  return mock.objectiveKeyResultWeight(objectiveId);
}
