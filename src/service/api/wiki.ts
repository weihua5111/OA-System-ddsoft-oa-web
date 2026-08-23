// ============================================================
// 知识库子系统 API（对应后端 flowengine-wiki-api）
// ============================================================

import { request } from '@/service/request';

// ==================== 词条相关 ====================

// 词条列表参数
export interface WikiArticleListParams {
  pageNo?: number;
  pageSize?: number;
  keyword?: string;
  categoryId?: number;
  userId?: number;
  status?: string;
  orderBy?: string;
  sortDirection?: string;
}

// 词条数据模型
export interface WikiArticleItem {
  id: number;
  entryTitle: string;
  entryContent: string;
  categoryId?: number;
  categoryName?: string;
  tags?: string[];
  userId?: number;
  userName?: string;
  userPhoto?: string;
  version?: number;
  readCount?: number;
  likeCount?: number;
  favoriteCount?: number;
  status?: string;
  createTime?: string;
  updateTime?: string;
}

// 词条详情
export interface WikiArticleDetail extends WikiArticleItem {
  liked?: boolean;
  favorited?: boolean;
}

// 创建词条参数
export interface WikiArticleCreateParams {
  entryTitle: string;
  entryContent: string;
  categoryId?: number;
  tags?: string[];
}

// 更新词条参数
export interface WikiArticleUpdateParams extends WikiArticleCreateParams {
  id: number;
  changeContent?: string;
}

// ==================== 分类相关 ====================

// 分类数据模型
export interface WikiCategoryItem {
  id: number;
  categoryName: string;
  categoryCode?: string;
  icon?: string;
  parentId?: number;
  sort?: number;
  description?: string;
  entryCount?: number;
  status?: string;
  children?: WikiCategoryItem[];
}

// 创建分类参数
export interface WikiCategoryCreateParams {
  categoryName: string;
  categoryCode: string;
  icon?: string;
  parentId?: number;
  sort?: number;
  description?: string;
}

// 更新分类参数
export interface WikiCategoryUpdateParams {
  id: number;
  categoryName?: string;
  icon?: string;
  sort?: number;
  description?: string;
  status?: string;
}

// ==================== 版本相关 ====================

// 版本历史
export interface WikiVersionItem {
  id: number;
  version: number;
  changeContent?: string;
  userName?: string;
  createTime?: string;
}

// 版本详情
export interface WikiVersionDetail extends WikiVersionItem {
  beforeContent?: string;
  afterContent?: string;
}

// ==================== 贡献者相关 ====================

// 贡献者数据模型
export interface WikiContributor {
  userId: number;
  userName?: string;
  userPhoto?: string;
  entryCount?: number;
  editCount?: number;
  totalLikes?: number;
  totalFavorites?: number;
  contributionScore?: number;
  rank?: number;
}

// ==================== 用户收藏相关 ====================

// 收藏数据模型
export interface WikiFavoriteItem {
  id: number;
  articleId: number;
  articleTitle?: string;
  createTime?: string;
}

// ==================== API 函数 ====================

// 词条列表
export const fetchWikiEntryList = (params: WikiArticleListParams) => {
  return request.get<any>('/wiki/article/list', { params });
};

// 词条详情
export const fetchWikiEntryDetail = (id: number | string) => {
  return request.get<WikiArticleDetail>(`/wiki/article/${id}`);
};

// 创建词条
export const fetchWikiEntryCreate = (data: WikiArticleCreateParams) => {
  return request.post<{ id: number }>('/wiki/article', data);
};

// 更新词条
export const fetchWikiEntryUpdate = (id: number | string, data: WikiArticleUpdateParams) => {
  return request.put<void>(`/wiki/article`, data);
};

// 删除词条
export const fetchWikiEntryDelete = (id: number | string) => {
  return request.delete<void>(`/wiki/article/${id}`);
};

// 搜索词条
export const fetchWikiEntrySearch = (keyword: string, pageNo = 1, pageSize = 12) => {
  return request.get<any>('/wiki/article/search', {
    params: { keyword, pageNo, pageSize }
  });
};

// 热门词条
export const fetchWikiEntryHot = (limit = 10) => {
  return request.get<WikiArticleItem[]>('/wiki/article/hot', {
    params: { limit }
  });
};

// 最新词条
export const fetchWikiEntryLatest = (limit = 10) => {
  return request.get<WikiArticleItem[]>('/wiki/article/latest', {
    params: { limit }
  });
};

// 置顶词条
export const fetchWikiEntryTop = () => {
  return request.get<WikiArticleItem[]>('/wiki/article/top');
};

// 精华词条
export const fetchWikiEntryEssence = (limit = 10) => {
  return request.get<WikiArticleItem[]>('/wiki/article/essence', {
    params: { limit }
  });
};

// 词条点赞
export const fetchWikiEntryLike = (id: number | string) => {
  return request.post<void>(`/wiki/article/${id}/like`);
};

// 取消点赞
export const fetchWikiEntryUnlike = (id: number | string) => {
  return request.delete<void>(`/wiki/article/${id}/like`);
};

// 收藏词条
export const fetchWikiEntryFavorite = (id: number | string) => {
  return request.post<void>(`/wiki/article/${id}/favorite`);
};

// 取消收藏
export const fetchWikiEntryUnfavorite = (id: number | string) => {
  return request.delete<void>(`/wiki/article/${id}/favorite`);
};

// 版本历史
export const fetchWikiVersionList = (id: number | string) => {
  return request.get<WikiVersionItem[]>(`/wiki/article/${id}/version`);
};

// 版本详情
export const fetchWikiVersionDetail = (id: number | string, version: number) => {
  return request.get<WikiVersionDetail>(`/wiki/article/${id}/version/${version}`);
};

// 用户收藏列表
export const fetchWikiUserFavorites = (pageNo = 1, pageSize = 12) => {
  return request.get<{ list: WikiFavoriteItem[]; total: number }>('/wiki/article/user/favorites', {
    params: { pageNo, pageSize }
  });
};

// 用户词条列表
export const fetchWikiUserArticles = (pageNo = 1, pageSize = 12) => {
  return request.get<{ list: WikiArticleItem[]; total: number }>('/wiki/article/user/articles', {
    params: { pageNo, pageSize }
  });
};

// ==================== 分类 API ====================

// 分类列表
export const fetchWikiCategoryList = () => {
  return request.get<WikiCategoryItem[]>('/wiki/category/list');
};

// 分类树
export const fetchWikiCategoryTree = () => {
  return request.get<WikiCategoryItem[]>('/wiki/category/tree');
};

// 分类详情
export const fetchWikiCategoryDetail = (id: number | string) => {
  return request.get<WikiCategoryItem>(`/wiki/category/${id}`);
};

// 创建分类
export const fetchWikiCategoryCreate = (data: WikiCategoryCreateParams) => {
  return request.post<{ id: number }>('/wiki/category', data);
};

// 更新分类
export const fetchWikiCategoryUpdate = (data: WikiCategoryUpdateParams) => {
  return request.put<void>('/wiki/category', data);
};

// 删除分类
export const fetchWikiCategoryDelete = (id: number | string) => {
  return request.delete<void>(`/wiki/category/${id}`);
};

// 热门分类
export const fetchWikiCategoryHot = (limit = 10) => {
  return request.get<WikiCategoryItem[]>('/wiki/category/hot', {
    params: { limit }
  });
};

// ==================== 贡献者 API ====================

// 贡献者排行榜
export const fetchWikiContributors = (pageNo = 1, pageSize = 20) => {
  return request.get<WikiContributor[]>('/wiki/contributor/list', {
    params: { pageNo, pageSize }
  });
};

// 我的贡献
export const fetchWikiMyContribution = () => {
  return request.get<WikiContributor>('/wiki/contributor/me');
};

// 我的排名
export const fetchWikiMyRank = () => {
  return request.get<number>('/wiki/contributor/me/rank');
};

// 用户贡献
export const fetchWikiUserContribution = (userId: number | string) => {
  return request.get<WikiContributor>(`/wiki/contributor/${userId}`);
};
