import { request } from '@/service/request';
import type { TenantList, TenantOperateParams, TenantPackageSyncParams, TenantSearchParams } from './types';

/** 获取租户列表 */
export function fetchGetTenantList(params?: TenantSearchParams) {
  return request<TenantList>({
    url: '/system/tenant/list',
    method: 'get',
    params
  });
}

/** 新增租户 */
export function fetchCreateTenant(data: TenantOperateParams) {
  return request<boolean>({
    url: '/system/tenant',
    method: 'post',
    headers: {
      // 20261113-chenweihua：isEncrypt 头已随接口加密链路退役移除（审计 E4）
      repeatSubmit: false
    },
    data
  });
}

/** 修改租户 */
export function fetchUpdateTenant(data: TenantOperateParams) {
  return request<boolean>({
    url: '/system/tenant',
    method: 'put',
    data
  });
}

/** 批量删除租户 */
export function fetchBatchDeleteTenant(ids: CommonType.IdType[]) {
  return request<boolean>({
    url: `/system/tenant/${ids.join(',')}`,
    method: 'delete'
  });
}

/** 同步租户字典 */
export function fetchSyncTenantDict() {
  return request<boolean>({
    url: '/system/tenant/syncTenantDict',
    method: 'get'
  });
}

/** 同步租户套餐 */
export function fetchSyncTenantPackage(params: TenantPackageSyncParams) {
  return request<boolean>({
    url: '/system/tenant/syncTenantPackage',
    method: 'get',
    params
  });
}

/** 同步租户参数配置 */
export function fetchSyncTenantConfig() {
  return request<boolean>({
    url: '/system/tenant/syncTenantConfig',
    method: 'get'
  });
}

/** 动态切换租户 */
export function fetchChangeTenant(tenantId: CommonType.IdType) {
  return request<boolean>({
    url: `/system/tenant/dynamic/${tenantId}`,
    method: 'get'
  });
}

/** 清空租户 */
export function fetchClearTenant() {
  return request<boolean>({
    url: '/system/tenant/dynamic/clear',
    method: 'get'
  });
}
