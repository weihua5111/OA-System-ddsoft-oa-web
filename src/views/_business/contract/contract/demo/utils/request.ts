import type { ApiResult, PageQuery, PageResult } from '../types';

/** 模拟网络延迟 */
const delay = (ms = 220): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms);
  });

/** 构造成功响应 */
export function ok<T>(data: T, message = 'success'): ApiResult<T> {
  return { code: 0, message, data };
}

/** 构造失败响应 */
export function fail<T = null>(message = '请求失败', code = 500): ApiResult<T> {
  return { code, message, data: null as T };
}

/**
 * 模拟分页（兼容前端传 page/pageSize，也兼容空参拿全量）
 */
export function pageSlice<T>(list: T[], query: PageQuery): PageResult<T> {
  const page = Math.max(Number(query.page) || 1, 1);
  const pageSize = Math.max(Number(query.pageSize) || 10, 1);
  const start = (page - 1) * pageSize;
  return {
    list: list.slice(start, start + pageSize),
    total: list.length,
    page,
    pageSize
  };
}

/** 统一模拟请求包装：延迟 + 返回 data（支持同步与异步工厂） */
export async function request<T>(factory: () => T | Promise<T>, ms?: number): Promise<T> {
  await delay(ms);
  return factory();
}

/** 通用字符串匹配（编号/名称/相对方等） */
export function fuzzyMatch<T>(list: T[], keyword: string | undefined, getter: (item: T) => string): T[] {
  if (!keyword?.trim()) return list;
  const kw = keyword.trim().toLowerCase();
  return list.filter(item => getter(item).toLowerCase().includes(kw));
}
