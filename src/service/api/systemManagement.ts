import { request } from '@/service/request';
import type { ApiResult } from '@/service/api/types';

/** 获取模块树 */
export function fetchGetModuleTree() {
  return request.get<ApiResult<any[]>>('/system/module/tree');
}

/** 获取系统配置列表 */
export function fetchGetSystemConfigList() {
  return request.get<ApiResult<any[]>>('/system/config/list');
}

/** 更新系统配置 */
export function fetchUpdateSystemConfig(data: any) {
  return request.put<ApiResult<void>>('/system/config/update', data);
}
