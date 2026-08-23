/**
 * IM 联系人 API
 * @author chenweihua
 */
import { request } from '@/service/request';

/**
 * 获取机构树和联系人数据
 * 20260807-迁移到 V2：/admin/mmLayIMData/getDeptUserData 已下线，
 * 联系人/组织架构统一改用用户选择器接口 GET /admin/userselector/tree。
 * 常用/收藏联系人由 /admin/userselector/list?id=$often|$favorite 获取（见 store.getDeptUserDataAction）。
 */
export function getDeptUserData() {
  return request<any>({
    url: '/admin/userselector/tree',
    method: 'get',
  });
}

/**
 * 获取机构列表
 */
export function getDeptTree(params?: { parentId?: string | number }) {
  return request<any>({
    url: '/sys/dept/tree',
    method: 'get',
    params,
  });
}

/**
 * 获取用户列表
 */
export function getUserList(params?: any) {
  return request<any>({
    url: '/sys/user/list',
    method: 'get',
    params,
  });
}
