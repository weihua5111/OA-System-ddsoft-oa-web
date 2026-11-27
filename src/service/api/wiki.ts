/**
 * 企业百科（/wiki）—— 前端唯一数据出口（真实接口）
 *
 * 20261127-chenweihua：对齐后端 `flowengine-wiki-*` 真实契约（WikiSpace/Category/Article 三个 Controller）。
 * 三条不可违背的规则（依据见 `@/types/api/wiki` 头部）：
 * 1. 路径/方法/参数名逐条来自后端 Controller，函数上方注释写的就是那行端点；
 * 2. 后端所有数字以字符串下发，由本层 normalize* 归一；ID 一律保持字符串（雪花精度）；
 * 3. 复用全站 `request`（createFlatRequest），返回 `{data,error}` 扁平结果——
 *    失败不抛异常、不造假数据，页面用 error 切错误态。
 */
import { request } from '@/service/request';
import type {
  BoolFlag,
  WikiArticleDetailVO,
  WikiArticleQuery,
  WikiArticleSaveCmd,
  WikiArticleStatus,
  WikiArticleVO,
  WikiCategoryCmd,
  WikiCategoryNode,
  WikiPageResult,
  WikiSpaceCmd,
  WikiSpaceVO,
  WikiVersionVO
} from '@/types/api/wiki';

/* 请求底座 */

/** createFlatRequest 的扁平返回形状（error 结构上是 Error） */
export type WikiApiResult<T> = { data: T; error: null } | { data: null; error: Error };

interface WikiRequestConfig {
  url: string;
  method: 'get' | 'post' | 'put' | 'delete';
  params?: Record<string, unknown>;
  data?: unknown;
}

async function call<T>(config: WikiRequestConfig, normalize: (raw: unknown) => T): Promise<WikiApiResult<T>> {
  const { data, error } = await request<unknown>(config);
  if (error) return { data: null, error };
  return { data: normalize(data), error: null };
}

/** 剔除空值：axios 会丢掉 undefined，但 '' 会拼成 `?spaceId=`，后端数字类型转换直接报错 */
function toParams(query?: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!query) return out;
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') out[key] = value;
  }
  return out;
}

/* 归一 */

const NUMERIC_TEXT = /^-?\d+(\.\d+)?$/;

function num(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && NUMERIC_TEXT.test(value)) return Number(value);
  return 0;
}

function str(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

function strOrNull(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value);
}

function asRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

function asArray(raw: unknown): unknown[] {
  return Array.isArray(raw) ? raw : [];
}

function flag(value: unknown): BoolFlag {
  return value === '1' ? '1' : '0';
}

export function normalizeWikiSpace(raw: unknown): WikiSpaceVO {
  const r = asRecord(raw);
  return {
    id: str(r.id),
    name: str(r.name),
    description: str(r.description),
    icon: str(r.icon),
    sort: num(r.sort),
    status: str(r.status) === '1' ? '1' : '0',
    articleCount: num(r.articleCount)
  };
}

/** 目录树递归归一：children 缺失按空数组，父级 articleCount 直接消费后端数值 */
export function normalizeWikiCategory(raw: unknown): WikiCategoryNode {
  const r = asRecord(raw);
  return {
    id: str(r.id),
    spaceId: str(r.spaceId),
    parentId: str(r.parentId),
    name: str(r.name),
    sort: num(r.sort),
    articleCount: num(r.articleCount),
    children: asArray(r.children).map(normalizeWikiCategory)
  };
}

export function normalizeWikiArticle(raw: unknown): WikiArticleVO {
  const r = asRecord(raw);
  return {
    id: str(r.id),
    spaceId: str(r.spaceId),
    spaceName: strOrNull(r.spaceName),
    categoryId: str(r.categoryId),
    categoryName: strOrNull(r.categoryName),
    title: str(r.title),
    summary: str(r.summary),
    tags: asArray(r.tags).map(str),
    status: str(r.status) as WikiArticleStatus,
    topFlag: flag(r.topFlag),
    essenceFlag: flag(r.essenceFlag),
    version: num(r.version),
    readCount: num(r.readCount),
    likeCount: num(r.likeCount),
    favoriteCount: num(r.favoriteCount),
    authorId: str(r.authorId),
    authorName: strOrNull(r.authorName),
    publishTime: strOrNull(r.publishTime),
    createTime: str(r.createTime),
    isLiked: r.isLiked === true,
    isFavorited: r.isFavorited === true,
    canEdit: r.canEdit === true
  };
}

function normalizeWikiArticleDetail(raw: unknown): WikiArticleDetailVO {
  const r = asRecord(raw);
  return { ...normalizeWikiArticle(raw), content: str(r.content) };
}

function normalizeWikiVersion(raw: unknown): WikiVersionVO {
  const r = asRecord(raw);
  return {
    versionNo: num(r.versionNo),
    title: str(r.title),
    summary: str(r.summary),
    changeNote: str(r.changeNote),
    editorId: str(r.editorId),
    editorName: strOrNull(r.editorName),
    createTime: str(r.createTime)
  };
}

function normalizePage<T>(raw: unknown, normalizeRow: (row: unknown) => T): WikiPageResult<T> {
  const r = asRecord(raw);
  return {
    total: num(r.total),
    rows: asArray(r.rows).map(normalizeRow),
    pageNum: num(r.pageNum),
    pageSize: num(r.pageSize)
  };
}

function normalizeVoid(): null {
  return null;
}

function normalizeId(raw: unknown): string {
  return str(raw);
}

/* 空间 WikiSpaceController（/wiki/space） */

/** `GET /wiki/space/list` → 启用中的空间（带已发布文档数） */
export function fetchWikiSpaceList(): Promise<WikiApiResult<WikiSpaceVO[]>> {
  return call({ url: '/wiki/space/list', method: 'get' }, raw => asArray(raw).map(normalizeWikiSpace));
}

/** `GET /wiki/space/admin/list` → 全量空间（含停用），需 wiki:category:edit */
export function fetchWikiAdminSpaceList(): Promise<WikiApiResult<WikiSpaceVO[]>> {
  return call({ url: '/wiki/space/admin/list', method: 'get' }, raw => asArray(raw).map(normalizeWikiSpace));
}

/** `GET /wiki/space/{id}` */
export function fetchWikiSpaceDetail(id: string): Promise<WikiApiResult<WikiSpaceVO>> {
  return call({ url: `/wiki/space/${id}`, method: 'get' }, normalizeWikiSpace);
}

/** `POST /wiki/space`（body=SpaceCmd）→ 新空间雪花 ID */
export function fetchCreateWikiSpace(data: WikiSpaceCmd): Promise<WikiApiResult<string>> {
  return call({ url: '/wiki/space', method: 'post', data }, normalizeId);
}

/** `PUT /wiki/space/{id}` */
export function fetchUpdateWikiSpace(id: string, data: WikiSpaceCmd): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/space/${id}`, method: 'put', data }, normalizeVoid);
}

/** `DELETE /wiki/space/{id}`（空间下有目录/文档时后端拒绝） */
export function fetchDeleteWikiSpace(id: string): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/space/${id}`, method: 'delete' }, normalizeVoid);
}

/* 目录 WikiCategoryController（/wiki/category） */

/** `GET /wiki/category/tree?spaceId=` */
export function fetchWikiCategoryTree(spaceId: string): Promise<WikiApiResult<WikiCategoryNode[]>> {
  return call({ url: '/wiki/category/tree', method: 'get', params: { spaceId } }, raw =>
    asArray(raw).map(normalizeWikiCategory)
  );
}

/** `POST /wiki/category`（body=CategoryCmd）→ 新目录雪花 ID */
export function fetchCreateWikiCategory(data: WikiCategoryCmd): Promise<WikiApiResult<string>> {
  return call({ url: '/wiki/category', method: 'post', data }, normalizeId);
}

/** `PUT /wiki/category/{id}`（改 parentId 即移动，后端做环路校验） */
export function fetchUpdateWikiCategory(id: string, data: WikiCategoryCmd): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/category/${id}`, method: 'put', data }, normalizeVoid);
}

/** `DELETE /wiki/category/{id}`（有子目录或文档时后端拒绝） */
export function fetchDeleteWikiCategory(id: string): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/category/${id}`, method: 'delete' }, normalizeVoid);
}

/* 文档 WikiArticleController（/wiki/article） */

/** `GET /wiki/article/page`（spaceId/categoryId/keyword/order/mine） */
export function fetchWikiArticlePage(query: WikiArticleQuery): Promise<WikiApiResult<WikiPageResult<WikiArticleVO>>> {
  return call({ url: '/wiki/article/page', method: 'get', params: toParams(query) }, raw =>
    normalizePage(raw, normalizeWikiArticle)
  );
}

/** `GET /wiki/article/mine` → 我的文档（含草稿/归档） */
export function fetchWikiMyArticles(pageNum = 1, pageSize = 10): Promise<WikiApiResult<WikiPageResult<WikiArticleVO>>> {
  return call({ url: '/wiki/article/mine', method: 'get', params: { pageNum, pageSize } }, raw =>
    normalizePage(raw, normalizeWikiArticle)
  );
}

/** `GET /wiki/article/favorites` → 我的收藏 */
export function fetchWikiMyFavorites(
  pageNum = 1,
  pageSize = 10
): Promise<WikiApiResult<WikiPageResult<WikiArticleVO>>> {
  return call({ url: '/wiki/article/favorites', method: 'get', params: { pageNum, pageSize } }, raw =>
    normalizePage(raw, normalizeWikiArticle)
  );
}

/** `GET /wiki/article/{id}` → 详情（默认自增阅读数；编辑页回填传 countRead=false） */
export function fetchWikiArticleDetail(id: string, countRead = true): Promise<WikiApiResult<WikiArticleDetailVO>> {
  return call({ url: `/wiki/article/${id}`, method: 'get', params: { countRead } }, normalizeWikiArticleDetail);
}

/** `GET /wiki/article/{id}/versions` → 版本列表（作者/管理员可见） */
export function fetchWikiArticleVersions(id: string): Promise<WikiApiResult<WikiVersionVO[]>> {
  return call({ url: `/wiki/article/${id}/versions`, method: 'get' }, raw => asArray(raw).map(normalizeWikiVersion));
}

/** `POST /wiki/article`（body=ArticleSaveCmd）→ 新文档雪花 ID（默认草稿） */
export function fetchCreateWikiArticle(data: WikiArticleSaveCmd): Promise<WikiApiResult<string>> {
  return call({ url: '/wiki/article', method: 'post', data }, normalizeId);
}

/** `PUT /wiki/article/{id}`（已发布文档编辑会 +1 版本） */
export function fetchUpdateWikiArticle(id: string, data: WikiArticleSaveCmd): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}`, method: 'put', data }, normalizeVoid);
}

/** `DELETE /wiki/article/{id}` */
export function fetchDeleteWikiArticle(id: string): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}`, method: 'delete' }, normalizeVoid);
}

/** `POST /wiki/article/{id}/publish`（草稿 → 已发布） */
export function fetchPublishWikiArticle(id: string): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}/publish`, method: 'post' }, normalizeVoid);
}

/** `POST /wiki/article/{id}/rollback/{versionNo}`（以历史版本内容生成新版本） */
export function fetchRollbackWikiArticle(id: string, versionNo: number): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}/rollback/${versionNo}`, method: 'post' }, normalizeVoid);
}

/** `POST /wiki/article/{id}/archive`（需 wiki:admin:edit） */
export function fetchArchiveWikiArticle(id: string): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}/archive`, method: 'post' }, normalizeVoid);
}

/** `POST /wiki/article/{id}/top?top=`（需 wiki:admin:edit） */
export function fetchTopWikiArticle(id: string, top: boolean): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}/top`, method: 'post', params: { top } }, normalizeVoid);
}

/** `POST /wiki/article/{id}/essence?essence=`（需 wiki:admin:edit） */
export function fetchEssenceWikiArticle(id: string, essence: boolean): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}/essence`, method: 'post', params: { essence } }, normalizeVoid);
}

/** `POST /wiki/article/{id}/like`（幂等） */
export function fetchLikeWikiArticle(id: string): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}/like`, method: 'post' }, normalizeVoid);
}

/** `DELETE /wiki/article/{id}/like` */
export function fetchUnlikeWikiArticle(id: string): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}/like`, method: 'delete' }, normalizeVoid);
}

/** `POST /wiki/article/{id}/favorite`（幂等） */
export function fetchFavoriteWikiArticle(id: string): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}/favorite`, method: 'post' }, normalizeVoid);
}

/** `DELETE /wiki/article/{id}/favorite` */
export function fetchUnfavoriteWikiArticle(id: string): Promise<WikiApiResult<null>> {
  return call({ url: `/wiki/article/${id}/favorite`, method: 'delete' }, normalizeVoid);
}
