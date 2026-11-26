/**
 * 问答系统（/answer）—— 前端唯一数据出口（真实接口）
 *
 * 20261126-chenweihua：对齐后端 `flowengine-answer-*` 真实契约（37 端点，私有 8085 验证通过）。
 * 三条不可违背的规则（依据见 `@/types/api/answer` 头部）：
 *
 * 1. **路径、方法、参数名逐条来自后端 Controller**，每个函数上方注释里写的就是那行端点；
 *    积分两方法例外——保留旧 URL `/fe/community/points/*`（admin PointsController 真实后端）。
 * 2. **后端所有数字以字符串下发**（write-numbers-as-strings），由本层 normalize* 归一；
 *    ID 一律保持字符串 —— 19 位雪花 ID 过 `Number()` 会丢精度，那是数据错误，不是风格问题。
 * 3. **请求形态与 `service/api/community/answer.ts` 同形**：复用全站 `request`
 *    （createFlatRequest），返回 `{data,error}` 扁平结果，失败不抛异常、不回退假数据；
 *    不新建 axios 实例。
 *
 * 🔴 `GET /answer/question/my?type=answer` 返回 AnswerVO 行（含 questionTitle），
 * 与 question/collect 的 QuestionVO 异构 —— 拆成 fetchMyQuestions / fetchMyAnswers 两个方法。
 */
import { request } from '@/service/request';
import type {
  AnswerPublishCmd,
  AnswerVO,
  AttachmentVO,
  BoolFlag,
  BountyStatus,
  CategoryCmd,
  CategoryVO,
  CommentPublishCmd,
  CommentTargetType,
  CommentVO,
  InviteVO,
  PageResult,
  PointsAccountVO,
  PointsRecordPage,
  PointsRecordVO,
  QuestionBriefVO,
  QuestionDetailVO,
  QuestionListQuery,
  QuestionPublishCmd,
  QuestionStatus,
  QuestionUpdateCmd,
  QuestionVO,
  TagVO
} from '@/types/api/answer';

/* ==================== 请求底座 ==================== */

/** createFlatRequest 的扁平返回形状（error 为 AxiosError，结构上是 Error） */
export type AnswerApiResult<T> = { data: T; error: null } | { data: null; error: Error };

interface AnswerRequestConfig {
  url: string;
  method: 'get' | 'post' | 'put' | 'delete';
  /** URL query：后端 `@RequestParam` 那部分 */
  params?: Record<string, unknown>;
  /** 请求体：后端 `@RequestBody` 那部分 */
  data?: unknown;
}

/**
 * 统一取数：请求失败原样透传 error（不抛、不造假数据）；成功则过归一函数。
 * R<Void> 端点 transform 后拿到的是整个外壳 {code,msg,data:null}，normalize 传 () => null 即可。
 */
async function call<T>(config: AnswerRequestConfig, normalize: (raw: unknown) => T): Promise<AnswerApiResult<T>> {
  const { data, error } = await request<unknown>(config);
  if (error) return { data: null, error };
  return { data: normalize(data), error: null };
}

/**
 * 只保留有值的查询参数。axios 会丢掉 undefined，但 '' 会拼成 `?categoryId=`；
 * 后端 `@RequestParam(required=false)` 收到空串在类型转换期就报错，出门前必须剔除。
 */
function toParams(query?: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!query) return out;
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') out[key] = value;
  }
  return out;
}

/* ==================== 归一（字符串数字→number；ID 恒 string） ==================== */

/** 纯数字字面量（含负数）。后端 Integer/Long 下发的就是这种文本 */
const NUMERIC_TEXT = /^-?\d+(\.\d+)?$/;

/** 数值归一：字符串数字→number；缺失/非数字文本落 0，不产出 NaN */
function num(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && NUMERIC_TEXT.test(value)) return Number(value);
  return 0;
}

/** 文本归一：缺失落空串（🔴 不做 Number 化，ID/日期/枚举全靠它保持原样） */
function str(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

/** 可空文本：null/undefined 保持 null（acceptedAnswerId 等「没有」语义不能压成 ''） */
function strOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

function asArray(raw: unknown): unknown[] {
  return Array.isArray(raw) ? raw : [];
}

function normalizeAttachment(raw: unknown): AttachmentVO {
  const r = asRecord(raw);
  return { id: str(r.id), fileName: str(r.fileName), fileHref: str(r.fileHref) };
}

/** QuestionVO 归一：计数字段 Number()，ID/char(1)/日期/枚举保持 string */
export function normalizeQuestion(raw: unknown): QuestionVO {
  const r = asRecord(raw);
  return {
    id: str(r.id),
    title: str(r.title),
    categoryId: strOrNull(r.categoryId),
    categoryName: strOrNull(r.categoryName),
    authorId: str(r.authorId),
    authorName: strOrNull(r.authorName),
    status: str(r.status) as QuestionStatus,
    viewCount: num(r.viewCount),
    answerCount: num(r.answerCount),
    likeCount: num(r.likeCount),
    collectCount: num(r.collectCount),
    bountyPoints: num(r.bountyPoints),
    bountyStatus: strOrNull(r.bountyStatus) as BountyStatus | null,
    bountyDeadline: strOrNull(r.bountyDeadline),
    acceptedAnswerId: strOrNull(r.acceptedAnswerId),
    isTop: (r.isTop === '1' ? '1' : '0') as BoolFlag,
    tags: asArray(r.tags).map(str),
    isLiked: r.isLiked === true,
    isCollected: r.isCollected === true,
    createTime: str(r.createTime)
  };
}

function normalizeQuestionDetail(raw: unknown): QuestionDetailVO {
  const r = asRecord(raw);
  return {
    ...normalizeQuestion(raw),
    content: str(r.content),
    attachments: asArray(r.attachments).map(normalizeAttachment)
  };
}

function normalizeQuestionBrief(raw: unknown): QuestionBriefVO {
  const r = asRecord(raw);
  return {
    id: str(r.id),
    title: str(r.title),
    status: str(r.status) as QuestionStatus,
    answerCount: num(r.answerCount)
  };
}

/** AnswerVO 归一（/my?type=answer 的行含 questionTitle，其余场景为 null） */
export function normalizeAnswer(raw: unknown): AnswerVO {
  const r = asRecord(raw);
  return {
    id: str(r.id),
    questionId: str(r.questionId),
    questionTitle: strOrNull(r.questionTitle),
    content: str(r.content),
    authorId: str(r.authorId),
    authorName: strOrNull(r.authorName),
    likeCount: num(r.likeCount),
    isAccepted: r.isAccepted === true,
    isLiked: r.isLiked === true,
    attachments: asArray(r.attachments).map(normalizeAttachment),
    createTime: str(r.createTime)
  };
}

function normalizeComment(raw: unknown): CommentVO {
  const r = asRecord(raw);
  return {
    id: str(r.id),
    targetType: str(r.targetType) as CommentTargetType,
    targetId: str(r.targetId),
    content: str(r.content),
    authorId: str(r.authorId),
    authorName: strOrNull(r.authorName),
    replyToId: strOrNull(r.replyToId),
    replyToName: strOrNull(r.replyToName),
    createTime: str(r.createTime)
  };
}

function normalizeInvite(raw: unknown): InviteVO {
  const r = asRecord(raw);
  return {
    id: str(r.id),
    questionId: str(r.questionId),
    questionTitle: strOrNull(r.questionTitle),
    inviterName: strOrNull(r.inviterName),
    status: str(r.status),
    createTime: str(r.createTime)
  };
}

function normalizeCategory(raw: unknown): CategoryVO {
  const r = asRecord(raw);
  return { id: str(r.id), name: str(r.name), sort: num(r.sort), status: str(r.status) };
}

function normalizeTag(raw: unknown): TagVO {
  const r = asRecord(raw);
  return { id: str(r.id), name: str(r.name), useCount: num(r.useCount) };
}

function normalizePointsAccount(raw: unknown): PointsAccountVO {
  const r = asRecord(raw);
  return {
    totalPoints: num(r.totalPoints),
    frozenPoints: num(r.frozenPoints),
    availablePoints: num(r.availablePoints)
  };
}

function normalizePointsRecord(raw: unknown): PointsRecordVO {
  const r = asRecord(raw);
  return {
    id: str(r.id),
    userId: str(r.userId),
    bizType: str(r.bizType),
    bizTypeName: strOrNull(r.bizTypeName),
    refId: strOrNull(r.refId),
    delta: num(r.delta),
    beforePoints: num(r.beforePoints),
    afterPoints: num(r.afterPoints),
    remark: strOrNull(r.remark),
    createTime: str(r.createTime)
  };
}

/** PageResultVO 外壳归一：total/pageNum/pageSize 字符串→number，rows 逐行过行归一 */
export function normalizePage<T>(raw: unknown, normalizeRow: (row: unknown) => T): PageResult<T> {
  const r = asRecord(raw);
  return {
    total: num(r.total),
    rows: asArray(r.rows).map(normalizeRow),
    pageNum: num(r.pageNum),
    pageSize: num(r.pageSize)
  };
}

/** 旧积分端点的 IPage 外壳（records 而非 rows），单独归一，别与 PageResultVO 混用 */
function normalizePointsPage(raw: unknown): PointsRecordPage {
  const r = asRecord(raw);
  return {
    records: asArray(r.records).map(normalizePointsRecord),
    total: num(r.total),
    size: num(r.size),
    current: num(r.current),
    pages: num(r.pages)
  };
}

/** R<Void>：外壳无业务载荷，归一为 null */
function normalizeVoid(): null {
  return null;
}

/** R<String>：新增返回的雪花 ID，原样保持 string */
function normalizeId(raw: unknown): string {
  return str(raw);
}

/* ==================== 问题 QuestionController（/answer/question） ==================== */

/** `GET /answer/question/list`（pageNum, pageSize, tab, categoryId, tagId, keyword） */
export function fetchQuestionList(params: QuestionListQuery): Promise<AnswerApiResult<PageResult<QuestionVO>>> {
  return call({ url: '/answer/question/list', method: 'get', params: toParams(params) }, raw =>
    normalizePage(raw, normalizeQuestion)
  );
}

/** `GET /answer/question/{id}` → QuestionDetailVO（含 content/attachments，后端自增浏览数） */
export function fetchQuestionDetail(id: string): Promise<AnswerApiResult<QuestionDetailVO>> {
  return call({ url: `/answer/question/${id}`, method: 'get' }, normalizeQuestionDetail);
}

/** `GET /answer/question/similar?title=` → 前 5 条相似问题（发布页防重复提问） */
export function fetchSimilarQuestions(title: string): Promise<AnswerApiResult<QuestionBriefVO[]>> {
  return call({ url: '/answer/question/similar', method: 'get', params: toParams({ title }) }, raw =>
    asArray(raw).map(normalizeQuestionBrief)
  );
}

/** `POST /answer/question/publish`（body=QuestionPublishCmd）→ 新问题雪花 ID */
export function fetchPublishQuestion(data: QuestionPublishCmd): Promise<AnswerApiResult<string>> {
  return call({ url: '/answer/question/publish', method: 'post', data }, normalizeId);
}

/** `PUT /answer/question/{id}`（body=QuestionUpdateCmd，仅作者/管理员） */
export function fetchUpdateQuestion(id: string, data: QuestionUpdateCmd): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/question/${id}`, method: 'put', data }, normalizeVoid);
}

/** `DELETE /answer/question/{id}`（级联软删回答/评论/点赞/收藏/邀请） */
export function fetchDeleteQuestion(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/question/${id}`, method: 'delete' }, normalizeVoid);
}

/** `POST /answer/question/{id}/like`（幂等，点赞不计积分） */
export function fetchLikeQuestion(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/question/${id}/like`, method: 'post' }, normalizeVoid);
}

/** `DELETE /answer/question/{id}/like` */
export function fetchUnlikeQuestion(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/question/${id}/like`, method: 'delete' }, normalizeVoid);
}

/** `POST /answer/question/{id}/collect`（幂等） */
export function fetchCollectQuestion(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/question/${id}/collect`, method: 'post' }, normalizeVoid);
}

/** `DELETE /answer/question/{id}/collect` */
export function fetchUncollectQuestion(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/question/${id}/collect`, method: 'delete' }, normalizeVoid);
}

/** `POST /answer/question/{id}/close`（作者/管理员；active 悬赏自动退还） */
export function fetchCloseQuestion(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/question/${id}/close`, method: 'post' }, normalizeVoid);
}

/** `GET /answer/question/my?type=question|collect` → QuestionVO 行（我的提问/我的收藏） */
export function fetchMyQuestions(
  type: 'question' | 'collect',
  pageNum = 1,
  pageSize = 10
): Promise<AnswerApiResult<PageResult<QuestionVO>>> {
  return call({ url: '/answer/question/my', method: 'get', params: { type, pageNum, pageSize } }, raw =>
    normalizePage(raw, normalizeQuestion)
  );
}

/**
 * `GET /answer/question/my?type=answer` → 🔴 AnswerVO 行（含 questionTitle），
 * 与 fetchMyQuestions 的 QuestionVO 异构，故意分成两个方法，T17 分别渲染。
 */
export function fetchMyAnswers(pageNum = 1, pageSize = 10): Promise<AnswerApiResult<PageResult<AnswerVO>>> {
  return call({ url: '/answer/question/my', method: 'get', params: { type: 'answer', pageNum, pageSize } }, raw =>
    normalizePage(raw, normalizeAnswer)
  );
}

/* ==================== 回答 AnswerController（/answer/answer） ==================== */

/** `GET /answer/answer/question/{qid}`（采纳置顶排序由后端保证） */
export function fetchAnswerList(
  qid: string,
  pageNum = 1,
  pageSize = 10
): Promise<AnswerApiResult<PageResult<AnswerVO>>> {
  return call({ url: `/answer/answer/question/${qid}`, method: 'get', params: { pageNum, pageSize } }, raw =>
    normalizePage(raw, normalizeAnswer)
  );
}

/** `POST /answer/answer/publish`（body=AnswerPublishCmd）→ 新回答雪花 ID */
export function fetchPublishAnswer(data: AnswerPublishCmd): Promise<AnswerApiResult<string>> {
  return call({ url: '/answer/answer/publish', method: 'post', data }, normalizeId);
}

/** `PUT /answer/answer/{id}`（body 复用 AnswerPublishCmd，仅作者） */
export function fetchUpdateAnswer(id: string, data: AnswerPublishCmd): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/answer/${id}`, method: 'put', data }, normalizeVoid);
}

/** `DELETE /answer/answer/{id}`（被采纳回答被删时问题回 open，悬赏已结算不追回——后端边界） */
export function fetchDeleteAnswer(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/answer/${id}`, method: 'delete' }, normalizeVoid);
}

/** `POST /answer/answer/{id}/like`（幂等） */
export function fetchLikeAnswer(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/answer/${id}/like`, method: 'post' }, normalizeVoid);
}

/** `DELETE /answer/answer/{id}/like` */
export function fetchUnlikeAnswer(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/answer/${id}/like`, method: 'delete' }, normalizeVoid);
}

/** `POST /answer/answer/question/{qid}/accept/{aid}`（仅提问者；更换采纳由后端做积分扣回/转移） */
export function fetchAcceptAnswer(qid: string, aid: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/answer/question/${qid}/accept/${aid}`, method: 'post' }, normalizeVoid);
}

/* ==================== 评论 CommentController（/answer/comment） ==================== */

/** `GET /answer/comment/list?targetType=&targetId=`（targetType: question/answer） */
// eslint-disable-next-line max-params -- 签名是 Task13 brief 的跨任务契约（T16 逐字调用），四参不可收拢
export function fetchCommentList(
  targetType: CommentTargetType,
  targetId: string,
  pageNum = 1,
  pageSize = 10
): Promise<AnswerApiResult<PageResult<CommentVO>>> {
  return call(
    { url: '/answer/comment/list', method: 'get', params: { targetType, targetId, pageNum, pageSize } },
    raw => normalizePage(raw, normalizeComment)
  );
}

/** `POST /answer/comment/publish`（body=CommentPublishCmd）→ 新评论雪花 ID */
export function fetchPublishComment(data: CommentPublishCmd): Promise<AnswerApiResult<string>> {
  return call({ url: '/answer/comment/publish', method: 'post', data }, normalizeId);
}

/** `DELETE /answer/comment/{id}`（作者或管理员） */
export function fetchDeleteComment(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/comment/${id}`, method: 'delete' }, normalizeVoid);
}

/* ==================== 邀请 InviteController（/answer/invite） ==================== */

/** `POST /answer/invite/question/{qid}`（body={userIds}，≤20 去重、幂等） */
export function fetchInvite(qid: string, userIds: string[]): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/invite/question/${qid}`, method: 'post', data: { userIds } }, normalizeVoid);
}

/** `GET /answer/invite/my` → 我收到的邀请 */
export function fetchMyInvites(pageNum = 1, pageSize = 10): Promise<AnswerApiResult<PageResult<InviteVO>>> {
  return call({ url: '/answer/invite/my', method: 'get', params: { pageNum, pageSize } }, raw =>
    normalizePage(raw, normalizeInvite)
  );
}

/* ==================== 悬赏 BountyController（/answer/bounty） ==================== */

/** `POST /answer/bounty/question/{qid}?points=&deadline=`（deadline 格式 yyyy-MM-dd HH:mm:ss，仅作者） */
export function fetchSetBounty(qid: string, points: number, deadline: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/bounty/question/${qid}`, method: 'post', params: { points, deadline } }, normalizeVoid);
}

/* ==================== 元数据 MetaController（/answer/meta） ==================== */

/** `GET /answer/meta/category/list` → 启用分类（提问页下拉） */
export function fetchCategoryList(): Promise<AnswerApiResult<CategoryVO[]>> {
  return call({ url: '/answer/meta/category/list', method: 'get' }, raw => asArray(raw).map(normalizeCategory));
}

/** `GET /answer/meta/tag/hot` → 热门标签前 20 */
export function fetchHotTags(): Promise<AnswerApiResult<TagVO[]>> {
  return call({ url: '/answer/meta/tag/hot', method: 'get' }, raw => asArray(raw).map(normalizeTag));
}

/* ==================== 管理端 AnswerAdminController（/answer/admin） ==================== */

/** `GET /answer/admin/category/list` → 全量分类（含停用） */
export function fetchAdminCategoryList(): Promise<AnswerApiResult<CategoryVO[]>> {
  return call({ url: '/answer/admin/category/list', method: 'get' }, raw => asArray(raw).map(normalizeCategory));
}

/** `POST /answer/admin/category`（body=CategoryCmd）→ 新分类雪花 ID */
export function fetchAdminCategorySave(data: CategoryCmd): Promise<AnswerApiResult<string>> {
  return call({ url: '/answer/admin/category', method: 'post', data }, normalizeId);
}

/** `PUT /answer/admin/category/{id}`（body=CategoryCmd） */
export function fetchAdminCategoryUpdate(id: string, data: CategoryCmd): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/admin/category/${id}`, method: 'put', data }, normalizeVoid);
}

/** `DELETE /answer/admin/category/{id}`（分类下有问题时后端拒绝删除） */
export function fetchAdminCategoryDelete(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/admin/category/${id}`, method: 'delete' }, normalizeVoid);
}

/** `GET /answer/admin/tag/page`（keyword, pageNum, pageSize） */
export function fetchAdminTagPage(params: {
  keyword?: string;
  pageNum: number;
  pageSize: number;
}): Promise<AnswerApiResult<PageResult<TagVO>>> {
  return call({ url: '/answer/admin/tag/page', method: 'get', params: toParams(params) }, raw =>
    normalizePage(raw, normalizeTag)
  );
}

/** `DELETE /answer/admin/tag/{id}`（软删；历史问题标签经后端过滤已删） */
export function fetchAdminTagDelete(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/admin/tag/${id}`, method: 'delete' }, normalizeVoid);
}

/** `GET /answer/admin/question/page`（与广场同参 + status 服务端真过滤，管理视角全量） */
export function fetchAdminQuestionPage(params: QuestionListQuery): Promise<AnswerApiResult<PageResult<QuestionVO>>> {
  return call({ url: '/answer/admin/question/page', method: 'get', params: toParams(params) }, raw =>
    normalizePage(raw, normalizeQuestion)
  );
}

/** `POST /answer/admin/question/{id}/top?isTop=`（🔴 入参是真 boolean，出参 isTop 才是 '0'|'1'） */
export function fetchAdminQuestionTop(id: string, isTop: boolean): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/admin/question/${id}/top`, method: 'post', params: { isTop } }, normalizeVoid);
}

/** `POST /answer/admin/question/{id}/close` */
export function fetchAdminQuestionClose(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/admin/question/${id}/close`, method: 'post' }, normalizeVoid);
}

/** `DELETE /answer/admin/question/{id}` */
export function fetchAdminQuestionDelete(id: string): Promise<AnswerApiResult<null>> {
  return call({ url: `/answer/admin/question/${id}`, method: 'delete' }, normalizeVoid);
}

/* ==================== 积分（保留旧 URL：admin PointsController） ==================== */

/** `GET /fe/community/points/account`（🔴 URL 照抄旧 community/answer.ts，真实后端在 admin） */
export function fetchPointsAccount(): Promise<AnswerApiResult<PointsAccountVO>> {
  return call({ url: '/fe/community/points/account', method: 'get' }, normalizePointsAccount);
}

/**
 * `GET /fe/community/points/records`（🔴 旧端点参数名是 pageNo 不是 pageNum；
 * 出参是 IPage 形状 records/total/size/current/pages，不是 answer 模块的 rows 口径）
 */
export function fetchPointsRecords(pageNum = 1, pageSize = 20): Promise<AnswerApiResult<PointsRecordPage>> {
  return call(
    { url: '/fe/community/points/records', method: 'get', params: { pageNo: pageNum, pageSize } },
    normalizePointsPage
  );
}
