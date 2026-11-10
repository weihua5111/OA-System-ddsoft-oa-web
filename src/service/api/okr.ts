/**
 * OKR 目标管理系统 —— 前端唯一数据出口（真实接口）
 *
 * 20261106-chenweihua：数据层整体重写，对齐**后端真实契约**。此前本文件挂在
 * `@/views/okr/mock/service` 上，页面看到的形状由 mock 自造，与后端从未对过账；
 * mock 层已删除，本文件是唯一出口。
 *
 * 三条不可违背的规则（依据见 `@/types/api/okr` 头部）：
 *
 * 1. **路径、方法、参数名逐条来自后端 Controller**，每个函数上方注释里写的就是那行端点；
 *    后端没有的端点不写，也不用「前端拼一个近似路径」来凑。
 * 2. **后端所有数字以字符串下发**（application.yml `write-numbers-as-strings: true`），
 *    由本层唯一的 `castNumeric` 归一；ID 一律保持字符串 ——
 *    19 位雪花 ID 过 `Number()` 会丢精度，那是数据错误，不是风格问题。
 * 3. **请求失败一律抛出**，不回退假数据。页面拿到异常就是异常。
 *
 * 出参归一：后端 `R` 的外壳字段是 `msg`，前端的 `ApiResult` 用 `message`，
 * 转换只发生在本层（`toApiResult`）。
 */
import { request } from '@/service/request';
import type {
  ApiResult,
  ChangeTargetType,
  Confidence,
  InterventionType,
  OkrAlignmentNode,
  OkrBlocker,
  OkrBlockerInput,
  OkrCalendarCell,
  OkrChainView,
  OkrChangeLog,
  OkrChangeLogInput,
  OkrCheckin,
  OkrCheckinInput,
  OkrCycle,
  OkrCycleCmd,
  OkrCycleTrendRow,
  OkrDistribution,
  OkrInterventionDecision,
  OkrInterventionItem,
  OkrKeyResult,
  OkrKeyResultCmd,
  OkrLastCycleCarry,
  OkrLinkProfile,
  OkrLinkSuggestion,
  OkrObjective,
  OkrObjectiveCmd,
  OkrPlan,
  OkrPlanCmd,
  OkrPlanTreeView,
  OkrProjectBrief,
  OkrQualityData,
  OkrQuery,
  OkrRadarData,
  OkrRelation,
  OkrRelationInput,
  OkrRelationSourceType,
  OkrReport,
  OkrReportInput,
  OkrReview,
  OkrReviewInput,
  OkrScore,
  OkrScoreSheetRow,
  OkrSummary,
  OkrTaskBrief,
  OkrTaskCreateCmd,
  OkrTaskLink,
  OkrTaskLinkInput,
  OkrTeam,
  OkrWeeklyProgressRow,
  PageResult
} from '@/types/api/okr';

/* ==================== 请求底座 ==================== */

type HttpMethod = 'GET' | 'POST';

interface OkrRequestConfig {
  url: string;
  method: HttpMethod;
  /** URL query：过滤条件以及后端 `@RequestParam` 那部分 */
  params?: Record<string, unknown>;
  /** 请求体：后端 `@RequestBody` 那部分 */
  data?: unknown;
}

/**
 * 后端 `write-numbers-as-strings` 打开后**所有**数值都以字符串下发，
 * 这里声明本模块语义上确实是数字、需要归一的字段名。
 *
 * 🔴 刻意不含任何 `*Id` / `*No` / `*Flag` / 文本列：ID 转 `Number` 会丢精度，
 * `char(1)` 标记列必须保持 `'0' | '1'`。
 *
 * `status` 在名单里，但只有任务域的 status 真是整数码；目标 / KR / 周期 / 阻塞 /
 * 复盘的 status 是枚举名（`active`、`open`、`draft`…），靠下面的形状判据原样穿过。
 */
const NUMERIC_FIELDS: ReadonlySet<string> = new Set([
  'total',
  'pageNum',
  'pageSize',
  'weekCount',
  'level',
  'avgProgress',
  'progress',
  'weight',
  'startValue',
  'targetValue',
  'currentValue',
  'score',
  'sortOrder',
  'cycleWeek',
  'suggestScore',
  'finalScore',
  'effectiveScore',
  'weightShare',
  'expectedProgress',
  'actualProgress',
  'avgScore',
  // 跨周期趋势与目标逐周进度曲线的比率/计数字段：后端下发的是数字文本，不过名单就停在字符串上
  'achievementRate',
  'checkinRate',
  'checkinCount',
  'priority',
  'budget',
  'status',
  'objectiveCount',
  'krCount',
  'keyResultCount',
  'openBlockerCount',
  'onTrackCount',
  'atRiskCount',
  'offTrackCount',
  'reviewCount',
  'totalCount',
  'finishedCount',
  'overdueCount',
  'supportCount',
  'milestoneCount',
  'reachedMilestoneCount',
  'overdueMilestoneCount'
]);

/** 纯数字字面量（含小数与负数）。后端 BigDecimal / Integer 下发的就是这种文本 */
const NUMERIC_TEXT = /^-?\d+(\.\d+)?$/;

/**
 * 递归把 `NUMERIC_FIELDS` 命中的字符串值转成 number。
 *
 * 双重判据（字段在名单内 **且** 值本身是数字字面量）意味着：名单里多写一个名字
 * 不会把字符串字段改坏，少写一个只会让该字段停在字符串上、由类型检查与页面暴露。
 *
 * @param keep 本次调用要豁免的字段名（如项目简报的 `status` 是字符串编码）
 */
function castNumeric(value: unknown, keep?: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) {
    return value.map(item => castNumeric(item, keep));
  }
  if (value === null || typeof value !== 'object') {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    const coercible = !keep?.has(key) && NUMERIC_FIELDS.has(key) && typeof item === 'string' && NUMERIC_TEXT.test(item);
    out[key] = coercible ? Number(item) : castNumeric(item, keep);
  }
  return out;
}

/** `Map<K, Number>` 出参：键本来就是字符串，值同样是数字字符串 */
function castNumberMap(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (typeof item === 'string' || typeof item === 'number') {
        const raw = String(item);
        if (NUMERIC_TEXT.test(raw)) out[key] = Number(raw);
      }
    }
  }
  return out;
}

/**
 * 只保留有值的查询参数。
 *
 * axios 会丢掉 `undefined`，但 `''` 会拼成 `?deptId=`；后端
 * `@RequestParam(required = false) Long deptId` 收到空串在类型转换期就报错，
 * 所以空串必须在出门前剔除 —— 这不是防御，是后端的真实约束。
 */
function toParams(query?: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!query) return out;
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') out[key] = value;
  }
  return out;
}

/**
 * 把 transform 之后的载荷还原成 `ApiResult<T>`。
 *
 * `service/request` 的 transform 对后端 `R` 有四种走向，本层只需区分两种：
 * - `R<PageResultVO>` → 已被剥成 `{total, rows, pageNum, pageSize}`；
 * - `R<List>` / `R<Long>` / `R<String>` / `R<Map>` → 已被剥成载荷本身；
 * - `R<Void>`（data 为 null，update / remove / decide 一类）→ transform **原样返回整个外壳**，
 *   外壳字段是 `code` / `msg` / `data`，这里把 `msg` 归一为 `message`。
 *
 * 🔴 业务码非 0 的失败在 `createFlatRequest` 里已被抛出，走不到这里；
 * 这里不做兜底，也不返回假数据。
 */
function toApiResult<T>(payload: unknown): ApiResult<T> {
  if (payload && typeof payload === 'object' && 'code' in payload && 'msg' in payload) {
    const envelope = payload as { code: number; msg?: string; rows?: unknown; data?: unknown };
    const data = ('rows' in envelope ? envelope.rows : envelope.data) as T;
    return { code: envelope.code, message: envelope.msg ?? '', data };
  }
  return { code: 200, message: 'success', data: payload as T };
}

async function call<T>(config: OkrRequestConfig, keep?: ReadonlySet<string>): Promise<ApiResult<T>> {
  const { data, error } = await request<unknown>(config);
  if (error) throw new Error(`[OKR] ${config.method} ${config.url} 请求失败：${error.message}`);
  return toApiResult<T>(castNumeric(data, keep));
}

function get<T>(url: string, params?: Record<string, unknown>, keep?: ReadonlySet<string>) {
  return call<T>({ url, method: 'GET', params }, keep);
}

function post<T>(url: string, options: { params?: Record<string, unknown>; data?: unknown } = {}) {
  return call<T>({ url, method: 'POST', params: options.params, data: options.data });
}

/**
 * 列表语义端点的统一取数。
 *
 * 后端对目标 / KR / 打卡 / 评分 / 留痕 / 复盘只给了分页端点，而页面的「列表」要一次拿全，
 * 故固定取一大页并把 `rows` 摊平，让页面按列表消费；真正的分页表格另有 `fetch*Page`。
 *
 * 🔴 20261106-chenweihua：`res.data` 有两种真实形态，只按其中一种取会静默返回空列表：
 * - `R<PageResultVO>` 被 transform 剥成 `{total, rows}` —— 在这里再取 `.rows`；
 * - MyBatis-Plus `TableDataInfo`（`{code, msg, rows, total}`）没有 `data` 字段，
 *   `toApiResult` 已经把 `rows` 摊进 `data`，这里拿到的**就是数组本身**。
 * 早期版本只写 `res.data.rows ?? []`，第二种形态下 `Array.rows === undefined`
 * ⇒ 页面永远显示「暂无数据」而接口 200，正是最难查的假成功，由
 * `apiEnvelope.spec.ts` 的 rows 摊平用例钉住。
 */
async function listAll<T>(
  query: OkrQuery | undefined,
  fetchPage: (q?: OkrQuery) => Promise<ApiResult<PageResult<T> | T[]>>
): Promise<ApiResult<T[]>> {
  const res = await fetchPage({ pageSize: 500, ...query });
  const payload = res.data;
  const rows = Array.isArray(payload) ? payload : payload?.rows;
  return { ...res, data: rows ?? [] };
}

/** 项目网关：`status` / `statusLabel` 是项目域自定义的字符串编码，不做数值归一 */
const KEEP_PROJECT_STRINGS: ReadonlySet<string> = new Set(['status']);

/* ==================== 团队（sys_dept 真实部门名） ==================== */

/** `GET /okr/team/list` → `List<TeamOption>` */
export function fetchTeams(): Promise<ApiResult<OkrTeam[]>> {
  return get<OkrTeam[]>('/okr/team/list');
}

/* ==================== 周期 CycleController ==================== */

/** `GET /okr/cycle/page`（pageNum, pageSize, status, keyword） */
export function fetchCyclePage(query?: OkrQuery): Promise<ApiResult<PageResult<OkrCycle>>> {
  return get<PageResult<OkrCycle>>('/okr/cycle/page', toParams(query));
}

/** `GET /okr/cycle/list` → 全量周期（下拉用，后端无入参） */
export function fetchCycles(): Promise<ApiResult<OkrCycle[]>> {
  return get<OkrCycle[]>('/okr/cycle/list');
}

/** `GET /okr/cycle/current` → `is_current='1'` 的那条；没有则后端返回 null */
export function fetchCurrentCycle(): Promise<ApiResult<OkrCycle | null>> {
  return get<OkrCycle | null>('/okr/cycle/current');
}

/** `GET /okr/cycle/{id}` */
export function fetchCycleById(id: string): Promise<ApiResult<OkrCycle>> {
  return get<OkrCycle>(`/okr/cycle/${id}`);
}

/** `POST /okr/cycle`（body=`CycleCmd`）→ 新建后的主键 */
export function createCycle(cmd: OkrCycleCmd): Promise<ApiResult<string>> {
  return post<string>('/okr/cycle', { data: cmd });
}

/** `POST /okr/cycle/update`（body=`CycleCmd`，`id` 必填） */
export function updateCycle(cmd: OkrCycleCmd): Promise<ApiResult<null>> {
  return post<null>('/okr/cycle/update', { data: cmd });
}

/**
 * `POST /okr/cycle/{id}/status?status=`
 *
 * 🔴 后端状态机**单向逐级**（draft→active→scoring→archived），跳步与回退直接报错；
 * `archived` 后整条周期只读，其它写接口一律拒绝。
 */
export function changeCycleStatus(id: string, status: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/cycle/${id}/status`, { params: { status } });
}

/** `POST /okr/cycle/{id}/current` —— 全表至多一条当前周期，后端负责把旧的置 '0' */
export function setCurrentCycle(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/cycle/${id}/current`);
}

/** `POST /okr/cycle/{id}/remove` */
export function removeCycle(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/cycle/${id}/remove`);
}

/* ==================== 目标 ObjectiveController（/okr/goal） ==================== */

/** `GET /okr/goal/page`（pageNum, pageSize, cycleId, ownerId, deptId, status, keyword） */
export function fetchObjectivePage(query?: OkrQuery): Promise<ApiResult<PageResult<OkrObjective>>> {
  return get<PageResult<OkrObjective>>('/okr/goal/page', toParams(query));
}

/** 目标列表：见 `listAll` 的说明 */
export function fetchObjectives(query?: OkrQuery): Promise<ApiResult<OkrObjective[]>> {
  return listAll(query, fetchObjectivePage);
}

/**
 * `GET /okr/goal/tree?cycleId=` → `List<FeOkrObjective>`
 *
 * 🔴 后端返回的是**平铺数组**，父子关系在 `parentId` 上（顶层为 `'0'`），
 * 树要前端按 parentId 组装 —— 这个端点没有 `children` 字段，别指望它。
 * 需要后端装配好的树请用 `fetchAlignmentTree`。
 */
export function fetchObjectiveTree(cycleId: string): Promise<ApiResult<OkrObjective[]>> {
  return get<OkrObjective[]>('/okr/goal/tree', { cycleId });
}

/** `GET /okr/goal/{id}` */
export function fetchObjectiveById(id: string): Promise<ApiResult<OkrObjective>> {
  return get<OkrObjective>(`/okr/goal/${id}`);
}

/** `GET /okr/goal/{id}/progress` → 0-100 整数（后端现算，不落库） */
export function fetchObjectiveProgress(id: string): Promise<ApiResult<number>> {
  return get<number>(`/okr/goal/${id}/progress`);
}

/** `GET /okr/goal/count-advice?cycleId=&ownerId=` → 目标数量建议文案 */
export function fetchObjectiveCountAdvice(cycleId: string, ownerId: string): Promise<ApiResult<string>> {
  return get<string>('/okr/goal/count-advice', { cycleId, ownerId });
}

/** `POST /okr/goal`（body=`ObjectiveCmd`）→ 新建主键 */
export function createObjective(cmd: OkrObjectiveCmd): Promise<ApiResult<string>> {
  return post<string>('/okr/goal', { data: cmd });
}

/**
 * `POST /okr/goal/update`（body=`ObjectiveCmd`，`id` 必填）
 *
 * 🔴 **整行覆盖**，不是 PATCH：后端 `update()` 是「查出 exist → 逐字段 set → 落库」，
 * cmd 里没带的字段会被 set 成 null。所以编辑表单必须回填全部可编辑字段再提交，
 * 只传改动过的字段等于把别的字段清空。
 *
 * 🔴 `parentId` / `cycleId` / `level` / `status` 不在 update 的覆盖范围内（改了也不生效）：
 * 换父走 `updateObjectiveParent`，状态走 `abandonObjective`，周期归属不允许变更。
 */
export function updateObjective(cmd: OkrObjectiveCmd): Promise<ApiResult<null>> {
  return post<null>('/okr/goal/update', { data: cmd });
}

/**
 * `POST /okr/goal/{id}/parent?parentId=` —— 修改对齐（换父目标）。
 *
 * 20261106-chenweihua：这是对齐树「解除对齐 / 改对齐」唯一的落库入口。
 * `parentId` 不传或传 `'0'` = 解除对齐（变顶层）。
 * 后端会连带重算整棵子树的 `level`、按新同级校验权重合计，并拦下跨周期与成环；
 * 这三条都会以业务异常返回，前端不要自己预校验成一套平行规则。
 */
export function updateObjectiveParent(id: string, parentId?: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/goal/${id}/parent`, { params: toParams({ parentId }) });
}

/** `POST /okr/goal/{id}/abandon?reason=` —— 原因必填，后端会写留痕 */
export function abandonObjective(id: string, reason: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/goal/${id}/abandon`, { params: { reason } });
}

/** `POST /okr/goal/{id}/remove` */
export function removeObjective(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/goal/${id}/remove`);
}

/* ==================== 关键结果 KeyResultController ==================== */

/** `GET /okr/keyResult/page`（pageNum, pageSize, cycleId, objectiveId, ownerId, status, keyword） */
export function fetchKeyResultPage(query?: OkrQuery): Promise<ApiResult<PageResult<OkrKeyResult>>> {
  return get<PageResult<OkrKeyResult>>('/okr/keyResult/page', toParams(query));
}

/** KR 列表：见 `listAll` 的说明 */
export function fetchKeyResults(query?: OkrQuery): Promise<ApiResult<OkrKeyResult[]>> {
  return listAll(query, fetchKeyResultPage);
}

/** `GET /okr/keyResult/list?objectiveId=` */
export function fetchKeyResultsByObjective(objectiveId: string): Promise<ApiResult<OkrKeyResult[]>> {
  return get<OkrKeyResult[]>('/okr/keyResult/list', { objectiveId });
}

/** `GET /okr/keyResult/{id}` */
export function fetchKeyResultById(id: string): Promise<ApiResult<OkrKeyResult>> {
  return get<OkrKeyResult>(`/okr/keyResult/${id}`);
}

/**
 * `POST /okr/keyResult/createWithPlan`（body=KR + `plans[]`，每个计划带 `tasks[]`）→ KR 主键。
 *
 * 20261110-chenweihua（计划层）：后端在**同一事务**里建 KR → 计划 → 协同任务 → 回填关联，
 * 并校验「至少一条计划、每条计划至少一个任务」，任一不满足整体回滚，
 * 因此前端不用自己串多个请求，也不会留下「KR 建了一半」的脏数据。
 * 老的 `createKeyResult` 不带计划，目标内联建 KR 等既有流程继续走它，行为不变。
 */
export function createKeyResultWithPlan(cmd: OkrKeyResultCmd): Promise<ApiResult<string>> {
  return post<string>('/okr/keyResult/createWithPlan', cmd);
}

/** `POST /okr/keyResult`（body=`KeyResultCmd`）→ 新建主键 */
export function createKeyResult(cmd: OkrKeyResultCmd): Promise<ApiResult<string>> {
  return post<string>('/okr/keyResult', { data: cmd });
}

/**
 * `POST /okr/keyResult/update`（body=`KeyResultCmd`，`id` 必填）
 *
 * 🔴 `KeyResultCmd` 里没有 `currentValue` / `progress` / `score` —— 后端刻意不让
 * 「改 KR」顺带改进度。推进度只有打卡一个入口（`createCheckin`）。
 */
export function updateKeyResult(cmd: OkrKeyResultCmd): Promise<ApiResult<null>> {
  return post<null>('/okr/keyResult/update', { data: cmd });
}

/** `POST /okr/keyResult/{id}/remove` */
export function removeKeyResult(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/keyResult/${id}/remove`);
}

/* ==================== 打卡 CheckinController ==================== */

/** `GET /okr/checkin/page`（pageNum, pageSize, cycleId, keyResultId, ownerId） */
export function fetchCheckinPage(query?: OkrQuery): Promise<ApiResult<PageResult<OkrCheckin>>> {
  return get<PageResult<OkrCheckin>>('/okr/checkin/page', toParams(query));
}

/** 打卡列表：见 `listAll` 的说明 */
export function fetchCheckins(query?: OkrQuery): Promise<ApiResult<OkrCheckin[]>> {
  return listAll(query, fetchCheckinPage);
}

/** `GET /okr/checkin/history/{keyResultId}` —— 单 KR 的全部打卡 */
export function fetchCheckinHistory(keyResultId: string): Promise<ApiResult<OkrCheckin[]>> {
  return get<OkrCheckin[]>(`/okr/checkin/history/${keyResultId}`);
}

/**
 * `GET /okr/checkin/calendar/{keyResultId}?weekFrom=&weekTo=`
 *
 * 后端按**周期周次**补齐空格（`checked=false` 的格子照样返回），
 * 前端直接按格渲染，不需要自己算哪几周没打卡。
 */
export function fetchCheckinCalendar(
  keyResultId: string,
  weekFrom?: number,
  weekTo?: number
): Promise<ApiResult<OkrCalendarCell[]>> {
  return get<OkrCalendarCell[]>(`/okr/checkin/calendar/${keyResultId}`, toParams({ weekFrom, weekTo }));
}

/** `GET /okr/checkin/confidence/{keyResultId}` → 最近一次打卡的信心度 code；没打过卡后端给 null */
export function fetchLatestConfidence(keyResultId: string): Promise<ApiResult<Confidence | null>> {
  return get<Confidence | null>(`/okr/checkin/confidence/${keyResultId}`);
}

/**
 * `POST /okr/checkin`（body=`FeOkrCheckin`）→ 打卡并**联动**重算 KR 进度。
 *
 * 🔴 这是唯一的进度写入口。objectiveId / cycleId / ownerId 由后端按 keyResultId
 * 反查补全，前端只填 keyResultId / cycleWeek / currentValue / confidence / progressDesc / blockerFlag。
 */
export function createCheckin(input: OkrCheckinInput): Promise<ApiResult<string>> {
  return post<string>('/okr/checkin', { data: input });
}

/** `POST /okr/checkin/{id}/value?currentValue=` —— 只改数值，不动信心度 */
export function updateCheckinValue(id: string, currentValue: number): Promise<ApiResult<null>> {
  return post<null>(`/okr/checkin/${id}/value`, { params: { currentValue } });
}

/** `POST /okr/checkin/{id}/narrative?confidence=&progressDesc=` —— 两项均可选 */
export function updateCheckinNarrative(
  id: string,
  confidence?: Confidence,
  progressDesc?: string
): Promise<ApiResult<null>> {
  return post<null>(`/okr/checkin/${id}/narrative`, { params: toParams({ confidence, progressDesc }) });
}

/** `POST /okr/checkin/{id}/remove` */
export function removeCheckin(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/checkin/${id}/remove`);
}

/* ==================== 阻塞 BlockerController ==================== */

/** `GET /okr/blocker/list/{keyResultId}` —— 含已解决 / 已关闭，KR 详情页用 */
export function fetchBlockersByKr(keyResultId: string): Promise<ApiResult<OkrBlocker[]>> {
  return get<OkrBlocker[]>(`/okr/blocker/list/${keyResultId}`);
}

/** `GET /okr/blocker/open?cycleId=&deptId=` —— 风险看板用，只回未闭环的 */
export function fetchOpenBlockers(cycleId: string, deptId?: string): Promise<ApiResult<OkrBlocker[]>> {
  return get<OkrBlocker[]>('/okr/blocker/open', toParams({ cycleId, deptId }));
}

/** `POST /okr/blocker`（body=`FeOkrBlocker`）→ 新建主键 */
export function createBlocker(input: OkrBlockerInput): Promise<ApiResult<string>> {
  return post<string>('/okr/blocker', { data: input });
}

/** `POST /okr/blocker/{id}/resolving` */
export function markBlockerResolving(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/blocker/${id}/resolving`);
}

/** `POST /okr/blocker/{id}/escalate?escalateTo=` —— 升级到人，`escalated` 置 '1' */
export function escalateBlocker(id: string, escalateTo: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/blocker/${id}/escalate`, { params: { escalateTo } });
}

/** `POST /okr/blocker/{id}/escalate/withdraw` */
export function withdrawBlockerEscalation(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/blocker/${id}/escalate/withdraw`);
}

/** `POST /okr/blocker/{id}/resolve?resolveDesc=` —— 解决说明必填 */
export function resolveBlocker(id: string, resolveDesc: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/blocker/${id}/resolve`, { params: { resolveDesc } });
}

/** `POST /okr/blocker/{id}/close?reason=` */
export function closeBlocker(id: string, reason: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/blocker/${id}/close`, { params: { reason } });
}

/** `POST /okr/blocker/{id}/remove` */
export function removeBlocker(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/blocker/${id}/remove`);
}

/* ==================== 评分 ScoreController ==================== */

/** `GET /okr/score/page`（pageNum, pageSize, cycleId, targetType, deptId） */
export function fetchScorePage(query?: OkrQuery): Promise<ApiResult<PageResult<OkrScore>>> {
  return get<PageResult<OkrScore>>('/okr/score/page', toParams(query));
}

/** 评分列表：见 `listAll` 的说明 */
export function fetchScores(query?: OkrQuery): Promise<ApiResult<OkrScore[]>> {
  return listAll(query, fetchScorePage);
}

/** `GET /okr/score/list?cycleId=` */
export function fetchScoresByCycle(cycleId: string): Promise<ApiResult<OkrScore[]>> {
  return get<OkrScore[]>('/okr/score/list', { cycleId });
}

/**
 * `GET /okr/score/sheet?cycleId=` → 后端 join 好的**扁平行**。
 *
 * 🔴 行里没有 `weightedScore`（那是 Java 侧方法，不进 JSON），需要时按
 * `effectiveScore × weightShare` 现算；`title / ownerId / deptId` 已在行上，
 * 前端不要再为了拿标题去反查 KR 列表。
 */
export function fetchScoreSheet(cycleId: string): Promise<ApiResult<OkrScoreSheetRow[]>> {
  return get<OkrScoreSheetRow[]>('/okr/score/sheet', { cycleId });
}

/** `GET /okr/score/objectiveSummary?cycleId=` → `Map<objectiveId, 加权得分>` */
export async function fetchObjectiveScoreSummary(cycleId: string): Promise<ApiResult<Record<string, number>>> {
  const res = await get<Record<string, unknown>>('/okr/score/objectiveSummary', { cycleId });
  return { ...res, data: castNumberMap(res.data) };
}

/** `GET /okr/score/keyResult/{keyResultId}` → 该 KR 已有评分；没有则后端返回 null */
export function fetchScoreByKr(keyResultId: string): Promise<ApiResult<OkrScore | null>> {
  return get<OkrScore | null>(`/okr/score/keyResult/${keyResultId}`);
}

/** `GET /okr/score/suggest/{keyResultId}` → 引擎**现算**的建议分（不落库） */
export function suggestScore(keyResultId: string): Promise<ApiResult<OkrScore>> {
  return get<OkrScore>(`/okr/score/suggest/${keyResultId}`);
}

/** `POST /okr/score/save/{keyResultId}` → 采纳建议分并落库，返回评分行主键 */
export function saveSuggestedScore(keyResultId: string): Promise<ApiResult<string>> {
  return post<string>(`/okr/score/save/${keyResultId}`);
}

/**
 * `POST /okr/score/{id}/finalize?finalScore=&adjustReason=`
 *
 * 后端 `finalScore` 为 `BigDecimal`，取值 0-1；`adjustReason` 选填，
 * 但人工分与建议分不一致时应当填 —— 留痕与复盘追溯靠它。
 */
export function finalizeScore(id: string, finalScore: number, adjustReason?: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/score/${id}/finalize`, { params: { finalScore, adjustReason } });
}

/** `POST /okr/score/{id}/lock` —— 锁定后不可再改 */
export function lockScore(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/score/${id}/lock`);
}

/* ==================== 留痕 ChangeLogController ==================== */

/** `GET /okr/changelog/page`（pageNum, pageSize, cycleId, targetType, targetId, action） */
export function fetchChangeLogPage(query?: OkrQuery): Promise<ApiResult<PageResult<OkrChangeLog>>> {
  return get<PageResult<OkrChangeLog>>('/okr/changelog/page', toParams(query));
}

/** 留痕列表：见 `listAll` 的说明 */
export function fetchChangeLogs(query?: OkrQuery): Promise<ApiResult<OkrChangeLog[]>> {
  return listAll(query, fetchChangeLogPage);
}

/** `GET /okr/changelog/history?targetType=&targetId=` */
export function fetchChangeLogHistory(
  targetType: ChangeTargetType,
  targetId: string
): Promise<ApiResult<OkrChangeLog[]>> {
  return get<OkrChangeLog[]>('/okr/changelog/history', { targetType, targetId });
}

/** `GET /okr/changelog/cycle/{cycleId}` */
export function fetchChangeLogsByCycle(cycleId: string): Promise<ApiResult<OkrChangeLog[]>> {
  return get<OkrChangeLog[]>(`/okr/changelog/cycle/${cycleId}`);
}

/** `POST /okr/changelog`（body=`ChangeLogCmd`）—— 人工补记；业务变更由后端自动写 */
export function createChangeLog(input: OkrChangeLogInput): Promise<ApiResult<OkrChangeLog>> {
  return post<OkrChangeLog>('/okr/changelog', { data: input });
}

/* ==================== 复盘 ReviewController ==================== */

/** `GET /okr/review/page`（pageNum, pageSize, cycleId, deptId, status） */
export function fetchReviewPage(query?: OkrQuery): Promise<ApiResult<PageResult<OkrReview>>> {
  return get<PageResult<OkrReview>>('/okr/review/page', toParams(query));
}

/** 复盘列表（按 `query.cycleId` 等过滤）：见 `listAll` 的说明 */
export function fetchReviews(query?: OkrQuery): Promise<ApiResult<OkrReview[]>> {
  return listAll(query, fetchReviewPage);
}

/** `GET /okr/review/library?limit=` —— 只召回 `is_shared='1'` 的已提交复盘 */
export function fetchReviewLibrary(limit = 20): Promise<ApiResult<OkrReview[]>> {
  return get<OkrReview[]>('/okr/review/library', { limit });
}

/** `GET /okr/review/library/search?keyword=&dimension=&limit=` */
export function searchReviewLibrary(keyword?: string, dimension?: string, limit = 20): Promise<ApiResult<OkrReview[]>> {
  return get<OkrReview[]>('/okr/review/library/search', toParams({ keyword, dimension, limit }));
}

/** `GET /okr/review/carry/{fromCycleId}` → 上一周期复盘摘要（新建周期时的「承接」提示） */
export function fetchLastCycleCarry(fromCycleId: string): Promise<ApiResult<OkrLastCycleCarry>> {
  return get<OkrLastCycleCarry>(`/okr/review/carry/${fromCycleId}`);
}

/** `GET /okr/review/cycle/{cycleId}` */
export function fetchReviewsByCycle(cycleId: string): Promise<ApiResult<OkrReview[]>> {
  return get<OkrReview[]>(`/okr/review/cycle/${cycleId}`);
}

/** `GET /okr/review/{id}` */
export function fetchReviewById(id: string): Promise<ApiResult<OkrReview>> {
  return get<OkrReview>(`/okr/review/${id}`);
}

/** `POST /okr/review/draft`（body=`FeOkrReview`）→ 主键；body 带 id 即更新草稿 */
export function saveReviewDraft(input: OkrReviewInput): Promise<ApiResult<string>> {
  return post<string>('/okr/review/draft', { data: input });
}

/** `POST /okr/review/submit`（body=`FeOkrReview`）→ 提交后状态转 `submitted` */
export function submitReview(input: OkrReviewInput): Promise<ApiResult<string>> {
  return post<string>('/okr/review/submit', { data: input });
}

/** `POST /okr/review/{id}/share?shared=` —— 是否进学习库；后端这个入参是真 boolean */
export function shareReview(id: string, shared = true): Promise<ApiResult<null>> {
  return post<null>(`/okr/review/${id}/share`, { params: { shared } });
}

/** `POST /okr/review/{id}/remove` */
export function removeReview(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/review/${id}/remove`);
}

/* ==================== 中期干预 InterventionController ==================== */

/** `GET /okr/intervention/scan?cycleId=&cycleWeek=` —— 落后于预期进度的 KR 清单 */
export function scanInterventions(cycleId: string, cycleWeek?: number): Promise<ApiResult<OkrInterventionItem[]>> {
  return get<OkrInterventionItem[]>('/okr/intervention/scan', toParams({ cycleId, cycleWeek }));
}

/** `GET /okr/intervention/decision/{keyResultId}` → 该 KR 最近一次决策；没有则 null */
export function fetchInterventionDecision(keyResultId: string): Promise<ApiResult<OkrInterventionDecision | null>> {
  return get<OkrInterventionDecision | null>(`/okr/intervention/decision/${keyResultId}`);
}

/** `GET /okr/intervention/decisions?cycleId=` */
export function fetchInterventionDecisions(cycleId: string): Promise<ApiResult<OkrInterventionDecision[]>> {
  return get<OkrInterventionDecision[]>('/okr/intervention/decisions', { cycleId });
}

/** `POST /okr/intervention/decide/{keyResultId}?type=&reason=` —— 两项均必填 */
export function decideIntervention(
  keyResultId: string,
  type: InterventionType,
  reason: string
): Promise<ApiResult<null>> {
  return post<null>(`/okr/intervention/decide/${keyResultId}`, { params: { type, reason } });
}

/* ==================== 任务关联 TaskLinkController（M11） ==================== */

/** `GET /okr/link/tasks/{keyResultId}` → 任务域只读视图，🔴 OKR 永不回写任务 */
export function fetchLinkedTasks(keyResultId: string): Promise<ApiResult<OkrTaskBrief[]>> {
  return get<OkrTaskBrief[]>(`/okr/link/tasks/${keyResultId}`);
}

/**
 * `GET /okr/link/signal/{keyResultId}` → `[关联任务总数, 已完成数]`
 *
 * 🔴 契约 §9.1 F15：后端 `countTaskSignal` 返回的是裸 `int[]`，**没有名字**且只有两项，
 * 第三个「逾期数」不在这个端点里（它在 `/link/suggestion` 与 `/link/profile` 的结构化出参里）。
 * 旧注释写成 `[关联数, 已完成数, 逾期数]`，按三位解构会把 `undefined` 当成逾期数。
 */
export function fetchTaskSignal(keyResultId: string): Promise<ApiResult<number[]>> {
  return get<number[]>(`/okr/link/signal/${keyResultId}`);
}

/** `GET /okr/link/suggestion/{keyResultId}` */
export function fetchLinkSuggestion(keyResultId: string): Promise<ApiResult<OkrLinkSuggestion>> {
  return get<OkrLinkSuggestion>(`/okr/link/suggestion/${keyResultId}`);
}

/** `GET /okr/link/profile/{keyResultId}` */
export function fetchLinkProfile(keyResultId: string): Promise<ApiResult<OkrLinkProfile>> {
  return get<OkrLinkProfile>(`/okr/link/profile/${keyResultId}`);
}

/** `GET /okr/link/keyResults?taskId=` */
export function fetchTaskLinksByTask(taskId: string): Promise<ApiResult<OkrTaskLink[]>> {
  return get<OkrTaskLink[]>('/okr/link/keyResults', { taskId });
}

/** `POST /okr/link`（body=`FeOkrTaskLink`）→ 关联行主键 */
export function linkTask(input: OkrTaskLinkInput): Promise<ApiResult<string>> {
  return post<string>('/okr/link', { data: input });
}

/** `POST /okr/link/batch?keyResultId=`（body=`List<Long> taskIds`） */
export function linkTaskBatch(keyResultId: string, taskIds: string[]): Promise<ApiResult<string[]>> {
  return post<string[]>('/okr/link/batch', { params: { keyResultId }, data: taskIds });
}

/** `POST /okr/link/unlink?keyResultId=&taskId=` —— 只删关联行，不删任务 */
export function unlinkTask(keyResultId: string, taskId: string): Promise<ApiResult<null>> {
  return post<null>('/okr/link/unlink', { params: { keyResultId, taskId } });
}

/**
 * `POST /okr/link/decompose?keyResultId=&planId=`（body=`List<OkrTaskCreateCmd>`）→ 新建任务主键。
 *
 * 20261110-chenweihua（计划层）：可选 `planId` 让任务直接建到某个计划下；
 * 不传仍是「只挂 KR」，与改动前行为一致。
 */
export function decomposeTasks(
  keyResultId: string,
  cmds: OkrTaskCreateCmd[],
  planId?: string
): Promise<ApiResult<string[]>> {
  return post<string[]>('/okr/link/decompose', { params: toParams({ keyResultId, planId }), data: cmds });
}

/** `POST /okr/link/linkChecked?keyResultId=&taskId=&taskCycleId=` —— 周期不一致时后端拒绝 */
export function linkTaskChecked(keyResultId: string, taskId: string, taskCycleId?: string): Promise<ApiResult<string>> {
  return post<string>('/okr/link/linkChecked', { params: toParams({ keyResultId, taskId, taskCycleId }) });
}

/* ==================== 通用关联 RelationController ==================== */

/**
 * `GET /okr/relation/list/{sourceType}/{sourceId}` → `List<FeOkrRelation>`
 *
 * 后端按 `source_type + source_id` 查本页的全部关联边（`del_flag='0'` 由后端过滤），
 * 没有分页、没有类型过滤：类型白名单在页面上按 `modules` 收敛即可，
 * 后端没有的过滤参数不要假装能传。
 */
export function fetchOkrRelations(
  sourceType: OkrRelationSourceType,
  sourceId: string
): Promise<ApiResult<OkrRelation[]>> {
  return get<OkrRelation[]>(`/okr/relation/list/${sourceType}/${sourceId}`);
}

/**
 * `POST /okr/relation`（body=`FeOkrRelation`）→ 关联行主键
 *
 * 🔴 后端逐条校验并可能抛 `ServiceException`：自关联、「该关联已存在，请勿重复添加」、
 * 源对象不存在、okr 目标成环。这些中文 msg 由调用方原样透出，不在前端预校验重复，
 * 否则前端一份规则、后端一份规则，两边迟早对不上。
 */
export function addOkrRelation(input: OkrRelationInput): Promise<ApiResult<string>> {
  return post<string>('/okr/relation', { data: input });
}

/**
 * `POST /okr/relation/batch`（body=`List<FeOkrRelation>`）→ 主键数组
 *
 * 选择器一次能勾多项，故写接口以批量为主：一条网络请求把 N 项落库，
 * 半路失败时后端整批回滚，不会出现「前 3 条存了第 4 条没存」的半截状态。
 */
export function addOkrRelations(inputs: OkrRelationInput[]): Promise<ApiResult<string[]>> {
  return post<string[]>('/okr/relation/batch', { data: inputs });
}

/** `POST /okr/relation/{id}/remove` —— 只删这条边，不动被关联的业务对象 */
export function removeOkrRelation(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/relation/${id}/remove`);
}

/* ==================== 汇报 ReportController ==================== */

/**
 * `GET /okr/report/list/{sourceType}/{sourceId}` → 某目标 / KR 下的汇报，按周期倒序。
 *
 * 20261110-chenweihua：后端这一支没有分页也没有 objectiveId 过滤（它按源对象取数，
 * 目标就传 objective、KR 就传 key_result），一次请求拿全量正文，页面不再二次拼装。
 */
export function fetchReportsBySource(
  sourceType: OkrRelationSourceType,
  sourceId: string
): Promise<ApiResult<OkrReport[]>> {
  return get<OkrReport[]>(`/okr/report/list/${sourceType}/${sourceId}`);
}

/**
 * `POST /okr/report`（body=`FeOkrReport`）→ 主键
 *
 * 🔴 同一对象同一周期只允许一份：后端预检 + 唯一索引双层拦，重复写返回
 * 「该对象在 {日期} 这个周期已有{日报/周报/月报}，请直接编辑那一份」，中文 msg 原样透出。
 * 归属目标与周期由后端从源对象继承，本层不传也不该传。
 */
export function createReport(input: OkrReportInput): Promise<ApiResult<string>> {
  return post<string>('/okr/report', { data: input });
}

/**
 * `POST /okr/report/{id}/update` —— 改正文与周期锚点。
 *
 * 🔴 五段正文是**整体覆盖**：这一段不传就是把这一段清空，所以调用方必须把当前
 * 表单的五段一起提交（编辑弹框初值来自列表行，天然齐全）。类型与归属对象不可改。
 */
export function updateReport(id: string, input: OkrReportInput): Promise<ApiResult<null>> {
  return post<null>(`/okr/report/${id}/update`, { data: input });
}

/** `POST /okr/report/{id}/submit` —— 草稿提交；已提交的重复提交后端报「无需重复提交」 */
export function submitReport(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/report/${id}/submit`);
}

/** `POST /okr/report/{id}/remove` —— 软删一份汇报 */
export function removeReport(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/report/${id}/remove`);
}

/* ==================== 统计 StatController ==================== */

/** `GET /okr/stat/radar?cycleId=&deptId=` → 5 维比率（0-1，无数据的维度为 null） */
export async function fetchRadarData(cycleId: string, deptId?: string): Promise<ApiResult<OkrRadarData>> {
  const res = await get<OkrRadarData>('/okr/stat/radar', toParams({ cycleId, deptId }));
  return { ...res, data: { ...res.data, dimensions: castNumberMap(res.data.dimensions) } };
}

/** `GET /okr/stat/distribution?cycleId=&deptId=` → `Map<scoreLevel, 数量>` */
export async function fetchDistribution(cycleId: string, deptId?: string): Promise<ApiResult<OkrDistribution>> {
  const res = await get<Record<string, unknown>>('/okr/stat/distribution', toParams({ cycleId, deptId }));
  return { ...res, data: castNumberMap(res.data) };
}

/** `GET /okr/stat/quality?cycleId=&deptId=` */
export async function fetchQualityData(cycleId: string, deptId?: string): Promise<ApiResult<OkrQualityData>> {
  const res = await get<OkrQualityData>('/okr/stat/quality', toParams({ cycleId, deptId }));
  return { ...res, data: { ...res.data, confidenceDistribution: castNumberMap(res.data.confidenceDistribution) } };
}

/** `GET /okr/stat/alignmentTree?cycleId=` → 后端已装配 `children` */
export function fetchAlignmentTree(cycleId: string): Promise<ApiResult<OkrAlignmentNode[]>> {
  return get<OkrAlignmentNode[]>('/okr/stat/alignmentTree', { cycleId });
}

/** `GET /okr/stat/summary?cycleId=&deptId=` */
export function fetchSummary(cycleId: string, deptId?: string): Promise<ApiResult<OkrSummary>> {
  return get<OkrSummary>('/okr/stat/summary', toParams({ cycleId, deptId }));
}

/**
 * `GET /okr/stat/trend?deptId=&limit=` → 按周期开始日期升序的跨周期趋势点
 *
 * 20261110-chenweihua：limit 是「取最近几个周期」，默认 8、后端上限 24。
 * 这里刻意不逐周期去调 summary/radar —— 后端已经在那两个方法之上做了这层编排，
 * 前端再循环一遍就是 N 次往返 + N 次权限解析，而且趋势图的口径会跟单周期页各走各的。
 */
export function fetchCycleTrend(limit?: number, deptId?: string): Promise<ApiResult<OkrCycleTrendRow[]>> {
  return get<OkrCycleTrendRow[]>('/okr/stat/trend', toParams({ deptId, limit }));
}

/**
 * `GET /okr/stat/objectiveTrend?objectiveId=` → 目标在其所属周期内的逐周进度曲线
 *
 * 🔴 未来周次后端直接不返回（不会给你一个 0），所以画出来就是「已经过去的每一周」，
 * 前端不要再自己补点到周期末尾，否则曲线尾部会凭空平一段。
 */
export function fetchObjectiveTrend(objectiveId: string): Promise<ApiResult<OkrWeeklyProgressRow[]>> {
  return get<OkrWeeklyProgressRow[]>('/okr/stat/objectiveTrend', toParams({ objectiveId }));
}

/** `GET /okr/stat/export?cycleId=&deptId=` → 后端拼好的导出行 */
export function exportStat(cycleId: string, deptId?: string): Promise<ApiResult<Record<string, unknown>[]>> {
  return get<Record<string, unknown>[]>('/okr/stat/export', toParams({ cycleId, deptId }));
}

/* ==================== 链路视图 ChainController ==================== */

/** `GET /okr/chain/keyResult/{keyResultId}` → KR → 任务 → 项目 单链 */
export function fetchChainByKr(keyResultId: string): Promise<ApiResult<OkrChainView>> {
  return get<OkrChainView>(`/okr/chain/keyResult/${keyResultId}`);
}

/** `GET /okr/chain/objective/{objectiveId}` → 该目标下每条 KR 的链 */
export function fetchChainByObjective(objectiveId: string): Promise<ApiResult<OkrChainView[]>> {
  return get<OkrChainView[]>(`/okr/chain/objective/${objectiveId}`);
}

/* ==================== 项目网关 ProjectGatewayController ==================== */

/** `GET /okr/project/selectable?keyword=&limit=` */
export function fetchSelectableProjects(keyword?: string, limit?: number): Promise<ApiResult<OkrProjectBrief[]>> {
  return get<OkrProjectBrief[]>('/okr/project/selectable', toParams({ keyword, limit }), KEEP_PROJECT_STRINGS);
}

/** `GET /okr/project/briefs?projectIds=` → `Map<projectId, 简报>` */
export async function fetchProjectBriefs(projectIds: string[]): Promise<ApiResult<Record<string, OkrProjectBrief>>> {
  const res = await get<Record<string, OkrProjectBrief>>(
    '/okr/project/briefs',
    { projectIds: projectIds.join(',') },
    KEEP_PROJECT_STRINGS
  );
  return { ...res, data: res.data ?? {} };
}

/* ==================== 计划 PlanController（20261110-chenweihua 新增） ==================== */

/**
 * `GET /okr/plan/tree?cycleId=&keyword=` → 周期 / 目标 / KR / 计划 / 任务 四级树。
 *
 * 后端按层各一条 SQL（最坏 5 条）+ 一次任务快照，前端不需要再逐层补拉；
 * `keyword` 命中目标名/KR名/计划名/任务名时保留其祖先链，未命中的兄弟节点被剔除。
 */
export function fetchPlanTree(cycleId?: string, keyword?: string): Promise<ApiResult<OkrPlanTreeView>> {
  return get<OkrPlanTreeView>('/okr/plan/tree', toParams({ cycleId, keyword }));
}

/** `GET /okr/plan/list/{krId}` → 该 KR 下的计划列表（按 sortOrder、id 升序） */
export function fetchPlansByKr(krId: string): Promise<ApiResult<OkrPlan[]>> {
  return get<OkrPlan[]>(`/okr/plan/list/${krId}`);
}

/** `POST /okr/plan`（body=`OkrPlanCmd`）→ 计划主键 */
export function createPlan(cmd: OkrPlanCmd): Promise<ApiResult<string>> {
  return post<string>('/okr/plan', cmd);
}

/** `POST /okr/plan/update`（body=`OkrPlanCmd`，`id` 必填） */
export function updatePlan(cmd: OkrPlanCmd): Promise<ApiResult<null>> {
  return post<null>('/okr/plan/update', cmd);
}

/**
 * `POST /okr/plan/{id}/remove` —— 计划下仍有支撑任务时后端直接拒绝（提示先处理任务），
 * 避免任务被静默孤儿化；所以这里不做「连带删除」的乐观假设。
 */
export function removePlan(id: string): Promise<ApiResult<null>> {
  return post<null>(`/okr/plan/${id}/remove`);
}
