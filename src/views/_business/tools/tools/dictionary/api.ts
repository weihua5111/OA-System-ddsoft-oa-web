import { request } from '@/service/request';
import { clearDictCache } from '@/utils/dict-cache';

/** 字典项接口 */
export interface DictionaryItem {
  /** 字典ID */
  id?: number;
  /** 键值 */
  value: string;
  /** 标签 */
  name: string;
  /** 类型 */
  type: string;
  /** 图片 */
  picture?: string;
  /** 描述 */
  description?: string;
  /** 排序 */
  sort: number;
  /** 创建时间 */
  createTime?: string;
}

/** 字典列表查询参数 */
export interface DictionarySearchParams {
  pageNum?: number;
  pageSize?: number;
  /** 键值/标签搜索关键字 */
  keyword?: string;
  /** 字典类型 */
  type?: string;
}

/** 获取字典列表 */
export function fetchDictionaryList(params?: DictionarySearchParams) {
  return request<{ list: DictionaryItem[]; total: number }>({
    url: '/system/dict/data/list',
    method: 'get',
    params
  });
}

/** 获取字典类型列表（去重后的类型） */
export function fetchDictionaryTypes() {
  return request<string[]>({
    url: '/system/dict/type/optionselect',
    method: 'get',
    transformResponse: (response: any) => {
      // 从字典类型列表中提取类型
      if (Array.isArray(response)) {
        return response.map((item: { dictType: string }) => item.dictType);
      }
      return [];
    }
  });
}

/** 根据类型获取字典列表 */
export function fetchDictionaryByType(dictType: string) {
  return request<DictionaryItem[]>({
    url: `/system/dict/data/type/${dictType}`,
    method: 'get'
  });
}

/** 新增字典项 */
export function fetchCreateDictionary(data: Partial<DictionaryItem>) {
  return request<number>({
    url: '/system/dict/data',
    method: 'post',
    data
  }).then(res => {
    clearDictCache();
    return res;
  });
}

/** 修改字典项 */
export function fetchUpdateDictionary(data: Partial<DictionaryItem>) {
  return request<boolean>({
    url: '/system/dict/data',
    method: 'put',
    data
  }).then(res => {
    clearDictCache();
    return res;
  });
}

/** 删除字典项 */
export function fetchDeleteDictionary(id: number) {
  return request<boolean>({
    url: `/system/dict/data/${id}`,
    method: 'delete'
  }).then(res => {
    clearDictCache();
    return res;
  });
}

/** 批量删除字典项 */
export function fetchBatchDeleteDictionary(ids: number[]) {
  return request<boolean>({
    url: `/system/dict/data/${ids.join(',')}`,
    method: 'delete'
  }).then(res => {
    clearDictCache();
    return res;
  });
}
