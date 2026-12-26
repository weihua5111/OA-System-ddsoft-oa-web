import { request } from '@/service/request';
import { clearDictCache } from '@/utils/dict-cache';
import type { DictType, DictTypeList, DictTypeOperateParams, DictTypeSearchParams } from './types';

/** 根据字典类型查询字典数据信息 */
export function fetchGetDictDataByType(dictType: string) {
  return request<Api.System.DictData[]>({
    url: `/system/dict/data/type/${dictType}`,
    method: 'get'
  });
}

/** 获取字典选择框列表 */
export function fetchGetDictTypeOption() {
  return request<DictType[]>({
    url: '/system/dict/type/optionselect',
    method: 'get'
  });
}

/** 获取字典类型列表 */
export function fetchGetDictTypeList(params?: DictTypeSearchParams) {
  return request<DictTypeList>({
    url: '/system/dict/type/list',
    method: 'get',
    params
  });
}

/** 新增字典类型 */
export function fetchCreateDictType(data: DictTypeOperateParams) {
  return request<boolean>({
    url: '/system/dict/type',
    method: 'post',
    data
  }).then(res => {
    clearDictCache();
    return res;
  });
}

/** 修改字典类型 */
export function fetchUpdateDictType(data: DictTypeOperateParams) {
  return request<boolean>({
    url: '/system/dict/type',
    method: 'put',
    data
  }).then(res => {
    clearDictCache();
    return res;
  });
}

/** 批量删除字典类型 */
export function fetchBatchDeleteDictType(dictIds: CommonType.IdType[]) {
  return request<boolean>({
    url: `/system/dict/type/${dictIds.join(',')}`,
    method: 'delete'
  }).then(res => {
    clearDictCache();
    return res;
  });
}
/** 刷新缓存 */
export function fetchRefreshCache() {
  return request<boolean>({
    url: `/system/dict/type/refreshCache`,
    method: 'delete'
  }).then(res => {
    clearDictCache();
    return res;
  });
}
