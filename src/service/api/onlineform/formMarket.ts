/**
 * 20260730-陈伟华-表单市场模块 API - 对接 flowengine-onlineform 后端
 * 后端路径: /formMarket/*
 *
 * 完整字段说明：
 *   - 基础：id / formId / formName / description / introduce / coverImage / preview
 *   - 分类：formGroup / marketGroup / categoryId
 *   - 状态：marketStatus / reviewStatus / reviewComment / reviewBy / reviewTime
 *   - 市场属性：shelvesMarket / recommend / boutique / selected / useMost / justIn
 *   - 定价：price / isFree / pricingTime / canTry
 *   - 扩展：industry / type / formVersion
 *   - 统计：viewCount / useCount / score / favoriteCount / isFavorited
 *   - 审计：createBy / createTime / updateTime / tenantId
 */
import { request } from '@/service/request';

// ============================================================
// 类型定义
// ============================================================

/** 表单市场查询参数 */
export interface FormMarketQuery {
  /** 关键词 */
  keyword?: string;
  /** 市场分类（兼容旧字段） */
  category?: 'recommend' | 'boutique' | 'selected' | 'useMost' | 'justIn';
  /** 市场分类编码（新字段） */
  marketGroup?: string;
  /** 内部分类 ID */
  categoryId?: string;
  /** 价格类型：free 免费 / paid 付费 */
  priceType?: 'free' | 'paid';
  /** 最低价格 */
  priceMin?: number;
  /** 最高价格 */
  priceMax?: number;
  /** 行业 */
  industry?: string;
  /** 类型/标签 */
  type?: string;
  /** 推荐 0/1 */
  recommend?: '0' | '1';
  /** 精品 0/1 */
  boutique?: '0' | '1';
  /** 精选 0/1 */
  selected?: '0' | '1';
  /** 使用最多 0/1 */
  useMost?: '0' | '1';
  /** 最新上架 0/1 */
  justIn?: '0' | '1';
  /** 排序字段 */
  sortBy?: 'latest' | 'hot' | 'score' | 'useMost' | 'justIn';
  /** 排序方向 */
  sortDirection?: 'asc' | 'desc';
  /** 页码（兼容旧） */
  pageNo?: number;
  /** 页码（新） */
  pageNum?: number;
  /** 每页数量 */
  pageSize?: number;
}

/** 表单市场发布/同步参数 */
export interface FormMarketPublishParams {
  formId: string;
  formName?: string;
  description?: string;
  introduce?: string;
  coverImage?: string;
  preview?: string;
  formGroup?: string;
  marketGroup?: string;
  categoryId?: string;
  price?: number;
  pricingTime?: '0' | '1';
  canTry?: number;
  recommend?: '0' | '1';
  boutique?: '0' | '1';
  selected?: '0' | '1';
  useMost?: '0' | '1';
  justIn?: '0' | '1';
  shelvesMarket?: '0' | '1';
  industry?: string;
  type?: string;
  formVersion?: number;
  createBy?: string;
  tenantId?: string;
  deptId?: number;
}

/** 表单市场 VO */
export interface FormMarketVo {
  // 基础
  id: string;
  formId: string;
  formName: string;
  description: string;
  introduce: string;
  coverImage: string;
  preview: string;
  // 分类
  formGroup: string;
  marketGroup: string;
  categoryId: string;
  // 状态
  marketStatus: 'pending' | 'published' | 'unpublished' | string;
  reviewStatus: 'pending' | 'approved' | 'rejected' | string;
  reviewComment: string;
  reviewBy: string;
  reviewTime: string;
  // 市场属性
  shelvesMarket: '0' | '1';
  recommend: '0' | '1';
  boutique: '0' | '1';
  selected: '0' | '1';
  useMost: '0' | '1';
  justIn: '0' | '1';
  // 定价
  price: number;
  isFree: boolean;
  pricingTime: '0' | '1';
  canTry: number;
  // 扩展
  industry: string;
  type: string;
  formVersion: number;
  // 统计
  viewCount: number;
  useCount: number;
  score: number;
  favoriteCount: number;
  isFavorited: boolean;
  // 审计
  createBy: string;
  createTime: string;
  updateTime: string;
  tenantId: string;
}

/** 分页结果 */
export interface FormMarketPageResult {
  records: FormMarketVo[];
  total: number;
  pageNum: number;
  pageSize: number;
}

/** 分类 VO */
export interface FormCategoryVo {
  id: string;
  name: string;
  code: string;
  description: string;
  icon: string;
  sort: number;
  formCount: number;
}

// ============================================================
// 市场表单管理
// ============================================================

/** 获取市场表单列表（GET） */
export function fetchFormMarketList(params: FormMarketQuery) {
  return request<FormMarketPageResult>({
    url: '/formMarket/list',
    method: 'get',
    params
  });
}

/** 获取市场表单列表（POST，便于传复杂条件） */
export function fetchFormMarketListPost(query: FormMarketQuery) {
  return request<FormMarketPageResult>({
    url: '/formMarket/list',
    method: 'post',
    data: query
  });
}

/** 获取表单详情 */
export function fetchFormMarketDetail(id: string) {
  return request<FormMarketVo>({
    url: `/formMarket/${id}`,
    method: 'get'
  });
}

/** 手动发布表单到市场 */
export function publishFormToMarket(data: FormMarketPublishParams) {
  return request<string>({
    url: '/formMarket/publish',
    method: 'post',
    data
  });
}

/** 同步表单（设计器保存时调用） */
export function syncFormMarket(data: FormMarketPublishParams) {
  return request<string>({
    url: '/formMarket/sync',
    method: 'post',
    data
  });
}

/** 下架表单 */
export function unpublishFormFromMarket(id: string) {
  return request<void>({
    url: '/formMarket/unpublish',
    method: 'post',
    params: { id }
  });
}

// ============================================================
// 收藏管理
// ============================================================

/** 收藏表单 */
export function favoriteFormMarket(marketId: string) {
  return request<void>({
    url: '/formMarket/favorite',
    method: 'post',
    params: { marketId }
  });
}

/** 取消收藏 */
export function unfavoriteFormMarket(marketId: string) {
  return request<void>({
    url: '/formMarket/unfavorite',
    method: 'post',
    params: { marketId }
  });
}

/** 获取收藏列表 */
export function fetchFormMarketFavorites() {
  return request<FormMarketVo[]>({
    url: '/formMarket/favorites',
    method: 'get'
  });
}

/** 检查收藏状态 */
export function checkFormMarketFavorite(marketId: string) {
  return request<boolean>({
    url: '/formMarket/isFavorited',
    method: 'get',
    params: { marketId }
  });
}

// ============================================================
// 搜索
// ============================================================

/** 搜索表单 */
export function searchFormMarket(params: FormMarketQuery) {
  return request<FormMarketPageResult>({
    url: '/formMarket/search',
    method: 'get',
    params
  });
}

// ============================================================
// 使用表单
// ============================================================

/** 使用表单（创建副本） */
export function useFormFromMarket(marketId: string) {
  return request<string>({
    url: '/formMarket/use',
    method: 'post',
    params: { marketId }
  });
}

// ============================================================
// 分类
// ============================================================

/** 获取分类列表 */
export function fetchFormMarketCategories() {
  return request<FormCategoryVo[]>({
    url: '/formMarket/categories',
    method: 'get'
  });
}

// ============================================================
// 分类数量统计
// ============================================================

/** 市场属性分类统计项 */
export interface FormMarketCategoryCount {
  /** 分类编码: recommend / boutique / selected / useMost / justIn */
  code: string;
  /** 分类显示名称 */
  label: string;
  /** 该分类下的表单数量 */
  count: number;
}

/** 获取各市场属性分类下的表单数量统计 */
export function fetchFormMarketCategoryCounts() {
  return request<FormMarketCategoryCount[]>({
    url: '/formMarket/categoryCounts',
    method: 'get'
  });
}

// ============================================================
// 推荐 / 热门
// ============================================================

/** 推荐表单 */
export function fetchFormMarketRecommend(limit: number = 10) {
  return request<FormMarketVo[]>({
    url: '/formMarket/recommend',
    method: 'get',
    params: { limit }
  });
}

/** 热门表单 */
export function fetchFormMarketHot(limit: number = 10) {
  return request<FormMarketVo[]>({
    url: '/formMarket/hot',
    method: 'get',
    params: { limit }
  });
}
