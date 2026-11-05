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
  Confidence,
  OkrBlocker,
  OkrBlockerInput,
  OkrChangeLog,
  OkrChangeLogInput,
  OkrCheckin,
  OkrCheckinInput,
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
  OkrScoreFinalizeInput,
  OkrScoreSheet,
  OkrTaskLink,
  OkrTeam,
  PageResult
} from '@/types/api/okr';

/**
 * 是否强制走 Mock。
 *
 * 20261104-chenweihua:切真实接口。Mock 模式保留，调试时改回 true 即可。
 * 对接后端后路由已移除 constant: true，需正常登录才能访问 OKR 模块。
 */
const USE_MOCK = false;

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
 * 空结果占位：mock 层尚未实现的写入函数先用它兜底，
 * 切真实接口后自动走后端，mock 模式下返回空数据不报错。
 */
function emptyResult<T>(): Promise<ApiResult<T>> {
  return Promise.resolve({ code: 200, message: 'success', data: null as unknown as T });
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

// 20261104-chenweihua:TODO 后端无 TeamController，团队列表待补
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

// 20261104-chenweihua:前端 /okr/objective/list → 后端 /okr/goal/page（分页端点）
export function fetchObjectives(query?: OkrQuery): Promise<ApiResult<OkrObjective[]>> {
  return call('/okr/goal/page', () => mock.fetchObjectives(query), { params: query });
}

// 20261104-chenweihua:前端 /okr/objective/tree → 后端 /okr/goal/tree
export function fetchObjectiveTree(query?: OkrQuery): Promise<ApiResult<OkrObjectiveNode[]>> {
  return call('/okr/goal/tree', () => mock.fetchObjectiveTree(query), { params: query });
}

// 20261104-chenweihua:前端 /okr/objective/{id} → 后端 /okr/goal/{id}
export function fetchObjectiveById(id: string): Promise<ApiResult<OkrObjective>> {
  return call(`/okr/goal/${id}`, () => mock.fetchObjectiveById(id));
}

/* ==================== KR ==================== */

// 20261104-chenweihua:前端 /okr/key-result/list → 后端 /okr/keyResult/page（分页）
export function fetchKeyResults(query?: OkrQuery): Promise<ApiResult<OkrKeyResult[]>> {
  return call('/okr/keyResult/page', () => mock.fetchKeyResults(query), { params: query });
}

// 20261104-chenweihua:前端 /okr/key-result/by-objective/{id} → 后端 /okr/keyResult/list?objectiveId=
export function fetchKeyResultsByObjective(objectiveId: string): Promise<ApiResult<OkrKeyResult[]>> {
  return call('/okr/keyResult/list', () => mock.fetchKeyResultsByObjective(objectiveId), {
    params: { id: objectiveId, objectiveId } as OkrPathParams
  });
}

// 20261104-chenweihua:前端 /okr/key-result/{id} → 后端 /okr/keyResult/{id}
export function fetchKeyResultById(id: string): Promise<ApiResult<OkrKeyResult>> {
  return call(`/okr/keyResult/${id}`, () => mock.fetchKeyResultById(id));
}

export function fetchKeyResultPage(query: OkrQuery): Promise<ApiResult<PageResult<OkrKeyResult>>> {
  return call('/okr/keyResult/page', () => mock.fetchKeyResultPage(query), { params: query });
}

/* ==================== 打卡 ==================== */

// 20261104-chenweihua:前端 /okr/checkin/list → 后端 /okr/checkin/page
export function fetchCheckins(query?: OkrQuery): Promise<ApiResult<OkrCheckin[]>> {
  return call('/okr/checkin/page', () => mock.fetchCheckins(query), { params: query });
}

// 20261104-chenweihua:后端日历端点按 keyResultId 取单 KR，前端日历页按 cycleId 看全周期；
// 用 page 接口按 cycleId 筛选取列表，前端日历组件自行聚合渲染。
export function fetchCheckinCalendar(cycleId: string): Promise<ApiResult<OkrCheckin[]>> {
  return call('/okr/checkin/page', () => mock.fetchCheckinCalendar(cycleId), {
    params: { cycleId } as OkrPathParams
  });
}

/* ==================== 阻塞 ==================== */

// 20261104-chenweihua:前端 /okr/blocker/list → 后端 /okr/blocker/open（风险看板，按 cycleId+deptId）
export function fetchBlockers(query?: OkrQuery): Promise<ApiResult<OkrBlocker[]>> {
  return call('/okr/blocker/open', () => mock.fetchBlockers(query), { params: query });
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

// 20261104-chenweihua:前端 /okr/change-log/list → 后端 /okr/changelog/page
export function fetchChangeLogs(query?: OkrQuery): Promise<ApiResult<OkrChangeLog[]>> {
  return call('/okr/changelog/page', () => mock.fetchChangeLogs(query), { params: query });
}

// 20261104-chenweihua:后端 /okr/review/cycle/{cycleId} 用路径参数，从 query 取 cycleId 拼路径。
export function fetchReviews(query?: OkrQuery): Promise<ApiResult<OkrReview[]>> {
  const cycleId = query?.cycleId ?? '';
  return call(`/okr/review/cycle/${cycleId}`, () => mock.fetchReviews(query), { params: query });
}

/* ==================== 任务关联（M11，只读） ==================== */

// 20261104-chenweihua:前端 /okr/link/task-list → 后端 /okr/link/tasks/{keyResultId}
export function fetchTaskLinks(keyResultId: string): Promise<ApiResult<OkrTaskLink[]>> {
  return call(`/okr/link/tasks/${keyResultId}`, () => mock.fetchTaskLinks(keyResultId));
}

/** 全量任务关联（看板汇总用） */
// 20261104-chenweihua:后端 TaskLinkController /keyResults 端点返回所有有任务关联的 KR 概览。
export function fetchAllTaskLinks(): Promise<ApiResult<OkrTaskLink[]>> {
  return call('/okr/link/keyResults', () => mock.fetchAllTaskLinks());
}

/* ==================== 统计（M8） ==================== */

export function fetchRadarData(query?: OkrQuery): Promise<ApiResult<OkrRadarData>> {
  return call('/okr/stat/radar', () => mock.fetchRadarData(query), { params: query });
}

// 20261104-chenweihua:前端 /okr/stat/achievement → 后端 /okr/stat/distribution
export function fetchAchievementDistribution(query?: OkrQuery): Promise<ApiResult<AchievementDistribution[]>> {
  return call('/okr/stat/distribution', () => mock.fetchAchievementDistribution(query), { params: query });
}

// 20261104-chenweihua:后端 StatController 已补 /summary 汇总端点（objectiveCount/krCount/三档信心度计数/avgScore）
export function fetchDashboardSummary(query?: OkrQuery): Promise<ApiResult<OkrDashboardSummary>> {
  return call('/okr/stat/summary', () => mock.fetchDashboardSummary(query), { params: query });
}

// 20261104-chenweihua:后端 /okr/stat/alignmentTree 即组织对齐树，前端 org-drill 语义对齐此端点。
export function fetchOrgDrill(query?: OkrQuery): Promise<ApiResult<OkrOrgDrillNode>> {
  return call('/okr/stat/alignmentTree', () => mock.fetchOrgDrill(query), { params: query });
}

/* ==================== 写入（CRUD） ==================== */

/**
 * 🔴 写函数统一契约（20261010）
 *
 * - 与 fetch* 完全同构：都返回 ApiResult<T>，USE_MOCK 翻 false 即切真实接口，页面零改动；
 * - 20261104-chenweihua:后端写接口统一用 POST（create=POST /xxx，update=POST /xxx/update，remove=POST /xxx/{id}/remove），
 *   不再用 PUT/DELETE。后端 ObjectiveCmd 等命令对象自带 id 字段，故 update 走 body 而非路径参数。
 * - 删除类接口统一返回 ApiResult<null>：删除不需要载荷，但保持 ApiResult 外壳，
 *   页面才能用同一套「code 判成功」的写法，不必为删除单开一个分支。
 */

// 20261104-chenweihua:前端 POST /okr/objective → 后端 POST /okr/goal
export function createObjective(input: OkrObjectiveCreateInput): Promise<ApiResult<OkrObjective>> {
  return call('/okr/goal', () => mock.createObjective(input), { method: 'POST', body: input });
}

// 20261104-chenweihua:前端 PUT /okr/objective/{id} → 后端 POST /okr/goal/update（body 带 id）
export function updateObjective(id: string, input: OkrObjectiveUpdateInput): Promise<ApiResult<OkrObjective>> {
  return call('/okr/goal/update', () => mock.updateObjective(id, input), {
    method: 'POST',
    params: { id },
    body: { ...input, id }
  });
}

// 20261104-chenweihua:前端 DELETE /okr/objective/{id} → 后端 POST /okr/goal/{id}/remove
export function removeObjective(id: string, reason?: string): Promise<ApiResult<null>> {
  return call(`/okr/goal/${id}/remove`, () => mock.removeObjective(id, reason), {
    method: 'POST',
    params: { id },
    body: { reason }
  });
}

// 20261104-chenweihua:前端 POST /okr/key-result → 后端 POST /okr/keyResult
export function createKeyResult(input: OkrKeyResultCreateInput): Promise<ApiResult<OkrKeyResult>> {
  return call('/okr/keyResult', () => mock.createKeyResult(input), { method: 'POST', body: input });
}

// 20261104-chenweihua:前端 PUT /okr/key-result/{id} → 后端 POST /okr/keyResult/update
export function updateKeyResult(id: string, input: OkrKeyResultUpdateInput): Promise<ApiResult<OkrKeyResult>> {
  return call('/okr/keyResult/update', () => mock.updateKeyResult(id, input), {
    method: 'POST',
    params: { id },
    body: { ...input, id }
  });
}

// 20261104-chenweihua:前端 DELETE /okr/key-result/{id} → 后端 POST /okr/keyResult/{id}/remove
export function removeKeyResult(id: string, reason?: string): Promise<ApiResult<null>> {
  return call(`/okr/keyResult/${id}/remove`, () => mock.removeKeyResult(id, reason), {
    method: 'POST',
    params: { id },
    body: { reason }
  });
}

export function createCycle(input: OkrCycleCreateInput): Promise<ApiResult<OkrCycle>> {
  return call('/okr/cycle', () => mock.createCycle(input), { method: 'POST', body: input });
}

// 20261104-chenweihua:前端 PUT /okr/cycle/{id} → 后端 POST /okr/cycle/update
export function updateCycle(id: string, input: OkrCycleUpdateInput): Promise<ApiResult<OkrCycle>> {
  return call('/okr/cycle/update', () => mock.updateCycle(id, input), {
    method: 'POST',
    params: { id },
    body: { ...input, id }
  });
}

// 20261104-chenweihua:前端 POST /okr/review → 后端 POST /okr/review/draft（草稿保存）
export function createReview(input: OkrReviewCreateInput): Promise<ApiResult<OkrReview>> {
  return call('/okr/review/draft', () => mock.createReview(input), { method: 'POST', body: input });
}

// 20261104-chenweihua:后端复盘更新走 POST /okr/review/draft（草稿保存），body 带 id。
export function updateReview(id: string, input: OkrReviewUpdateInput): Promise<ApiResult<OkrReview>> {
  return call('/okr/review/draft', () => mock.updateReview(id, input), {
    method: 'POST',
    params: { id },
    body: { ...input, id }
  });
}

// 20261104-chenweihua:后端 ChangeLogController 已补 POST / 手动补记留痕端点（业务自动写入 + 前端手动补记两条路径并存）
export function createChangeLog(input: OkrChangeLogInput): Promise<ApiResult<OkrChangeLog>> {
  return call('/okr/changelog', () => mock.createChangeLog(input), { method: 'POST', body: input });
}

/* ==================== 打卡写入（20261104-chenweihua） ==================== */

// 20261104-chenweihua:新建打卡记录。
export function createCheckin(input: OkrCheckinInput): Promise<ApiResult<OkrCheckin>> {
  return call('/okr/checkin', () => emptyResult<OkrCheckin>(), { method: 'POST', body: input });
}

// 20261104-chenweihua:更新打卡数值与信心度。
export function updateCheckinValue(
  id: string,
  currentValue: number,
  confidence: Confidence
): Promise<ApiResult<OkrCheckin>> {
  return call(`/okr/checkin/${id}/value`, () => emptyResult<OkrCheckin>(), {
    method: 'POST',
    params: { id },
    body: { currentValue, confidence }
  });
}

// 20261104-chenweihua:更新打卡描述文字。
export function updateCheckinNarrative(id: string, progressNote: string): Promise<ApiResult<OkrCheckin>> {
  return call(`/okr/checkin/${id}/narrative`, () => emptyResult<OkrCheckin>(), {
    method: 'POST',
    params: { id },
    body: { progressNote }
  });
}

// 20261104-chenweihua:删除打卡记录。
export function removeCheckin(id: string): Promise<ApiResult<null>> {
  return call(`/okr/checkin/${id}/remove`, () => emptyResult<null>(), {
    method: 'POST',
    params: { id }
  });
}

/* ==================== 阻塞项写入（20261104-chenweihua） ==================== */

// 20261104-chenweihua:新建阻塞项。
export function createBlocker(input: OkrBlockerInput): Promise<ApiResult<OkrBlocker>> {
  return call('/okr/blocker', () => emptyResult<OkrBlocker>(), { method: 'POST', body: input });
}

// 20261104-chenweihua:解决阻塞项。
export function resolveBlocker(id: string): Promise<ApiResult<OkrBlocker>> {
  return call(`/okr/blocker/${id}/resolve`, () => emptyResult<OkrBlocker>(), {
    method: 'POST',
    params: { id }
  });
}

// 20261104-chenweihua:关闭阻塞项。
export function closeBlocker(id: string): Promise<ApiResult<OkrBlocker>> {
  return call(`/okr/blocker/${id}/close`, () => emptyResult<OkrBlocker>(), {
    method: 'POST',
    params: { id }
  });
}

// 20261104-chenweihua:删除阻塞项。
export function removeBlocker(id: string): Promise<ApiResult<null>> {
  return call(`/okr/blocker/${id}/remove`, () => emptyResult<null>(), {
    method: 'POST',
    params: { id }
  });
}

/* ==================== 评分写入（20261104-chenweihua） ==================== */

// 20261104-chenweihua:保存 KR 评分。
export function saveScore(
  keyResultId: string,
  input: { score: number; confidence: Confidence }
): Promise<ApiResult<OkrScore>> {
  return call(`/okr/score/save/${keyResultId}`, () => emptyResult<OkrScore>(), {
    method: 'POST',
    params: { keyResultId },
    body: input
  });
}

// 20261104-chenweihua:定稿评分。
export function finalizeScore(id: string, input: OkrScoreFinalizeInput): Promise<ApiResult<OkrScore>> {
  return call(`/okr/score/${id}/finalize`, () => emptyResult<OkrScore>(), {
    method: 'POST',
    params: { id },
    body: input
  });
}

// 20261104-chenweihua:锁定评分（不可再改）。
export function lockScore(id: string): Promise<ApiResult<null>> {
  return call(`/okr/score/${id}/lock`, () => emptyResult<null>(), {
    method: 'POST',
    params: { id }
  });
}

/* ==================== 复盘操作（20261104-chenweihua） ==================== */

// 20261104-chenweihua:提交复盘（正式发布）。
export function submitReview(id: string): Promise<ApiResult<OkrReview>> {
  return call('/okr/review/submit', () => emptyResult<OkrReview>(), {
    method: 'POST',
    params: { id },
    body: { id }
  });
}

// 20261104-chenweihua:分享复盘。
export function shareReview(id: string): Promise<ApiResult<null>> {
  return call(`/okr/review/${id}/share`, () => emptyResult<null>(), {
    method: 'POST',
    params: { id }
  });
}

// 20261104-chenweihua:删除复盘。
export function removeReview(id: string): Promise<ApiResult<null>> {
  return call(`/okr/review/${id}/remove`, () => emptyResult<null>(), {
    method: 'POST',
    params: { id }
  });
}

/* ==================== 周期删除（20261104-chenweihua） ==================== */

// 20261104-chenweihua:删除周期。
export function removeCycle(id: string): Promise<ApiResult<null>> {
  return call(`/okr/cycle/${id}/remove`, () => emptyResult<null>(), {
    method: 'POST',
    params: { id }
  });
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
