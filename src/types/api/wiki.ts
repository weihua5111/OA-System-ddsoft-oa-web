/**
 * 企业百科（/wiki）—— 类型定义（前端唯一类型权威）
 *
 * 20261127-chenweihua：与后端 `flowengine-wiki-*` 出参逐字段对齐
 * （SpaceVO / CategoryNodeVO / ArticleVO / ArticleDetailVO / VersionVO / PageResultVO）。
 *
 * 四条贯穿全文件的口径（与 `@/types/api/answer` 同源，改动前先读）：
 * 1. ID 恒为 `string`：后端开着 write-numbers-as-strings，19 位雪花 ID 过 `Number()` 会静默改末几位；
 * 2. 普通数值声明 `number`，由 `service/api/wiki.ts` 统一归一，避免字符串参与运算；
 * 3. `char(1)` 标记列保持 `'0' | '1'`（topFlag / essenceFlag），布尔语义字段（isLiked / canEdit）才是 boolean；
 * 4. 分页外壳是 `{ total, rows, pageNum, pageSize }`（rows 不是 list），日期一律 `yyyy-MM-dd HH:mm:ss`。
 */

/** `char(1)` 布尔标记列 */
export type BoolFlag = '0' | '1';

/** 文档状态：draft 草稿 / published 已发布 / archived 已归档 */
export type WikiArticleStatus = 'draft' | 'published' | 'archived';

/** 分页结果（对齐后端 PageResultVO） */
export interface WikiPageResult<T = unknown> {
  total: number;
  rows: T[];
  pageNum?: number;
  pageSize?: number;
}

/** 空间（后端 SpaceVO） */
export interface WikiSpaceVO {
  id: string;
  name: string;
  description: string;
  icon: string;
  sort: number;
  /** 0 正常 / 1 停用 */
  status: '0' | '1';
  articleCount: number;
}

/** 目录树节点（后端 CategoryNodeVO，children 后端保证非 null） */
export interface WikiCategoryNode {
  id: string;
  spaceId: string;
  parentId: string;
  name: string;
  sort: number;
  articleCount: number;
  children: WikiCategoryNode[];
}

/** 文档列表行（后端 ArticleVO） */
export interface WikiArticleVO {
  id: string;
  spaceId: string;
  spaceName: string | null;
  categoryId: string;
  categoryName: string | null;
  title: string;
  summary: string;
  tags: string[];
  status: WikiArticleStatus;
  topFlag: BoolFlag;
  essenceFlag: BoolFlag;
  version: number;
  readCount: number;
  likeCount: number;
  favoriteCount: number;
  authorId: string;
  authorName: string | null;
  /** yyyy-MM-dd HH:mm:ss */
  publishTime: string | null;
  /** yyyy-MM-dd HH:mm:ss */
  createTime: string;
  isLiked: boolean;
  isFavorited: boolean;
  /** 服务端算好的「可编辑」（作者或管理员），前端不再自行拼判断 */
  canEdit: boolean;
}

/** 文档详情（后端 ArticleDetailVO = 列表行 + content） */
export interface WikiArticleDetailVO extends WikiArticleVO {
  content: string;
}

/** 版本行（后端 VersionVO，不含正文） */
export interface WikiVersionVO {
  versionNo: number;
  title: string;
  summary: string;
  changeNote: string;
  editorId: string;
  editorName: string | null;
  createTime: string;
}

/** 文档列表查询（后端 ArticleQuery） */
export interface WikiArticleQuery {
  pageNum: number;
  pageSize: number;
  spaceId?: string;
  categoryId?: string;
  keyword?: string;
  order?: 'latest' | 'hot';
  /** 状态过滤：留空=已发布；查 draft/archived 需治理权限（后端校验） */
  status?: WikiArticleStatus;
  mine?: boolean;
}

/** 文档保存（后端 ArticleSaveCmd；spaceId 仅新建时生效） */
export interface WikiArticleSaveCmd {
  spaceId?: string;
  categoryId: string;
  title: string;
  summary?: string;
  content: string;
  tags?: string[];
  changeNote?: string;
}

/** 空间保存（后端 SpaceCmd） */
export interface WikiSpaceCmd {
  name: string;
  description?: string;
  icon?: string;
  sort?: number;
  status?: '0' | '1';
}

/** 目录保存（后端 CategoryCmd） */
export interface WikiCategoryCmd {
  spaceId?: string;
  parentId?: string;
  name: string;
  sort?: number;
}
