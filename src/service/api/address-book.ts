/**
 * 通讯录 API 接口封装
 * @performance 使用 shallowRef 优化大对象，useRequest 统一管理loading状态
 */
import { request } from '@/service/request';
import type { Api } from '@/types';

/** 通讯录用户信息 */
export interface AddressBookUser {
  id: number;
  userId?: number;
  userName?: string;
  nickName?: string;
  name?: string;
  phonenumber?: string;
  mobile?: string;
  email?: string;
  wechatId?: string;
  photo?: string;
  avatar?: string;
  deptId?: number;
  deptName?: string;
  officeName?: string;
  viceOfficeName?: string;
  post?: string;
  position?: string;
  positionName?: string;
  userRole?: string;
  roleName?: string;
  roleIdList?: number[];
  companyId?: number;
  companyName?: string;
  onTheJob?: string;
  status?: string;
  loginName?: string;
  sex?: string;
  loginFlag?: string;
  cardId?: string;
  birthday?: string;
  nativePlace?: string;
  currentAddress?: string;
  homeAddress?: string;
  maritalStatus?: string;
  political?: string;
  degree?: string;
  profession?: string;
  workerDate?: string;
  workerInfo?: string;
  joinDate?: string;
  joinType?: string;
  joinAddress?: string;
  isUserPartyMember?: string;
  electronicPhoto?: string;
  frontcardImage?: string;
  backcardImage?: string;
  autographPhoto?: string;
  sortNum?: number;
  no?: string;
  userType?: string;
  grade?: number;
  postLevel?: string;
  viceOffice?: string;
  viceOfficeName?: string;
  entryDate?: string;
  entryYear?: string;
  commonLanguage?: string;
  updateType?: string;
  newPassword?: string;
  updateLog?: string;
  createTime?: string;
  updateTime?: string;
  remark?: string;
  [key: string]: unknown;
}

/** 通讯录搜索参数 */
export interface AddressBookSearchParams {
  pageNum?: number;
  pageSize?: number;
  name?: string;
  userName?: string;
  nickName?: string;
  deptId?: number;
  officeId?: number;
  post?: string;
  position?: string;
  phonenumber?: string;
  mobile?: string;
  email?: string;
  onTheJob?: string;
}

/** 通讯录用户列表响应 */
export interface AddressBookListResponse {
  code: number;
  msg?: string;
  data?: AddressBookUser[];
  list?: AddressBookUser[];
  total?: number;
  totalCount?: number;
}

/** 通讯录用户详情响应 */
export interface AddressBookUserResponse {
  code: number;
  msg?: string;
  data?: AddressBookUser;
}

/** 获取通讯录用户列表（分页） */
export function fetchGetAddressBookList(params?: AddressBookSearchParams) {
  return request<AddressBookListResponse>({
    url: '/fe/home/contact/list',
    method: 'get',
    params
  });
}

/** 搜索通讯录 */
export function fetchSearchAddressBook(keyword: string) {
  return request<{ code: number; data?: AddressBookUser[] }>({
    url: '/fe/home/contact/search',
    method: 'get',
    params: { keyword }
  });
}

/** 获取通讯录用户详情 */
export function fetchGetAddressBookUser(userId: number | string) {
  return request<AddressBookUserResponse>({
    url: `/fe/home/contact/${userId}`,
    method: 'get'
  });
}

/** 新增通讯录用户 */
export function fetchCreateAddressBookUser(data: Partial<AddressBookUser>) {
  return request<{ code: number; msg?: string }>({
    url: '/fe/home/contact',
    method: 'post',
    data
  });
}

/** 更新通讯录用户 */
export function fetchUpdateAddressBookUser(data: Partial<AddressBookUser>) {
  return request<{ code: number; msg?: string }>({
    url: '/fe/home/contact',
    method: 'put',
    data
  });
}

/** 删除通讯录用户 */
export function fetchDeleteAddressBookUser(userId: number | string) {
  return request<{ code: number; msg?: string }>({
    url: `/fe/home/contact/${userId}`,
    method: 'delete'
  });
}

/** 批量删除通讯录用户 */
export function fetchBatchDeleteAddressBookUser(userIds: (number | string)[]) {
  return request<{ code: number; msg?: string }>({
    url: `/fe/home/contact/batch/${userIds.join(',')}`,
    method: 'delete'
  });
}

/** 导出通讯录 */
export function fetchExportAddressBook(params?: AddressBookSearchParams) {
  return request<Blob>({
    url: '/addressBook/export',
    method: 'get',
    params,
    responseType: 'blob'
  });
}

/** 获取用户岗位列表 */
export function fetchGetUserPositions() {
  return request<{ code: number; data?: Array<{ value: string; name: string }> }>({
    url: '/system/dict/data/type/sys_user_position',
    method: 'get'
  });
}

/** 获取用户角色列表 */
export function fetchGetUserRoles() {
  return request<{ code: number; data?: Array<{ id: number; name: string; roleKey?: string }> }>({
    url: '/system/role/list',
    method: 'get'
  });
}

/** 获取用户岗位级别列表 */
export function fetchGetPostLevels() {
  return request<{ code: number; data?: Array<{ value: string; name: string }> }>({
    url: '/system/dict/data/type/position_level',
    method: 'get'
  });
}

/** 获取用户类型列表 */
export function fetchGetUserTypes() {
  return request<{ code: number; data?: Array<{ value: string; name: string }> }>({
    url: '/system/dict/data/type/sys_user_type',
    method: 'get'
  });
}

/** 获取政治面貌列表 */
export function fetchGetPoliticalList() {
  return request<{ code: number; data?: Array<{ value: string; name: string }> }>({
    url: '/system/dict/data/type/political_outlook',
    method: 'get'
  });
}

/** 获取部门树列表（用于通讯录） */
export function fetchGetDeptTree(params?: { parentId?: number | null }) {
  // 如果 parentId 为 null 或 undefined，不传递该参数
  const requestParams = params?.parentId != null ? params : undefined;
  return request<Api.Common.CommonTreeRecord>({
    url: '/system/dept/lazyTree',
    method: 'get',
    params: requestParams
  });
}
