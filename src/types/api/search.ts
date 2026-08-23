/**
 * 全局搜索类型定义
 * FlowEngine 工具与配置模块
 * 生成时间: 2026-04-02
 */

/**
 * 搜索类型枚举
 */
export const SEARCH_TYPE = {
  ALL: 'all',
  WORKFLOW: 'workflow',
  DOCUMENT: 'document'
} as const;

export const SEARCH_TYPE_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'workflow', label: '工作流' },
  { value: 'document', label: '文档' }
] as const;

/**
 * 搜索参数
 */
export interface SearchParams {
  keyword: string;
  searchType?: string;
  userId?: string;
  pageNum?: number;
  pageSize?: number;
}

/**
 * 工作流搜索列表
 */
export interface WorkflowSearchItem {
  procId: string;
  procName: string;
  procKey: string;
  procCategory: string;
  status: string;
  createTime: string;
  updateTime: string;
}

/**
 * 文档搜索列表
 */
export interface DocumentSearchItem {
  id: number;
  title: string;
  content: string;
  docType: string;
  createBy: string;
  createTime: string;
  viewCount: number;
}

/**
 * 其他搜索列表
 */
export interface OtherSearchItem {
  module: string;
  title: string;
  summary: string;
  url: string;
}

/**
 * 搜索结果
 */
export interface SearchResult {
  keyword: string;
  searchType: string;
  totalCount: number;
  workflows: WorkflowSearchItem[];
  documents: DocumentSearchItem[];
  others: OtherSearchItem[];
  costTime: number;
}

/**
 * 搜索历史记录
 */
export interface SearchHistory {
  id: number;
  userId: string;
  keyword: string;
  searchType: string;
  sourceModule: string;
  resultCount: number;
  clickCount: number;
  createTime: string;
}

/**
 * 搜索收藏
 */
export interface SearchFavorite {
  id: number;
  userId: string;
  keyword: string;
  name: string;
  searchType: string;
  filterParams: string;
  remark: string;
  sortOrder: number;
  createTime: string;
  updateTime: string;
}

/**
 * 收藏搜索参数
 */
export interface FavoriteParams {
  userId: string;
  keyword: string;
  name?: string;
  searchType?: string;
  remark?: string;
}
