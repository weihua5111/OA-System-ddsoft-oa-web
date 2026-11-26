/**
 * FlowEngine 通讯录模块 API 服务
 * 企业级通讯录/人员管理 API 封装
 * @author chenweihua
 * @version 1.0.0
 */

import { request } from '@/service/request';
import { assertUploadableFormData } from '@/utils/upload-guard';
import { buildImUserQrContent } from '@/views/_business/im/im/utils/im-deeplink';
import type {
  DeptTreeNode,
  Position,
  PositionLevel,
  UserEditForm,
  UserExportParams,
  UserInfo,
  UserQueryParams
} from './types';

/** ========== 通讯录相关 ========== */

/**
 * 分页查询用户列表（通讯录）
 * @description 根据条件查询用户分页列表
 */
export function fetchUserPage(params: UserQueryParams) {
  return request<{ data: UserInfo[]; totalCount: number }>({
    url: '/api/user/findUserPage',
    method: 'get',
    params
  });
}

/**
 * 获取用户详情
 * @description 根据用户ID获取用户完整信息
 */
export function fetchUserDetail(params: { id: string }) {
  return request<UserInfo>({
    url: '/api/user/getUser',
    method: 'get',
    params
  });
}

/**
 * 保存用户信息
 * @description 新增或编辑用户信息
 */
export function fetchSaveUser(data: UserEditForm) {
  return request<void>({
    url: '/api/user/save',
    method: 'post',
    data
  });
}

/** ========== 组织架构相关 ========== */

/**
 * 获取部门选择树（按父部门懒加载）
 * @description 后端 GET /system/dept/lazyTree，parentId 省略时返回顶级部门
 * 20261001-chenweihua：通讯录各组件统一按 fetchDeptTree({ parentId }) 调用并取 res.data.children，
 *   故这里保持 {children} 结构，与调用方一致。
 */
export function fetchDeptTree(params?: { parentId?: string }) {
  return request<{ children: DeptTreeNode[] }>({
    url: '/system/dept/lazyTree',
    method: 'get',
    params
  });
}

/**
 * 获取公司下拉列表
 * @description 新增/编辑用户弹窗的「公司」选项
 */
export function fetchCompanyList(params?: { type?: number }) {
  return request<{ id: string; name: string }[]>({
    url: '/system/company/treeData',
    method: 'get',
    params
  });
}

/**
 * 获取角色列表
 * @description 新增/编辑用户弹窗的「角色」选项
 */
export function fetchRoleList() {
  return request<{ id: string; name: string }[]>({
    url: '/system/role/findList',
    method: 'get'
  });
}

/**
 * 上传单个文件（头像等）
 * @description 走统一的文件上传接口，返回可直接入库的相对地址
 * 20261001-chenweihua：调用方取 res.data.relativeUrl，故这里显式返回 relativeUrl 字段，
 *   不直接把后端原始结构抛给组件。
 */
export function fetchUploadFile(formData: FormData) {
  // 20261126-chenweihua：上传前拦截表单内所有可执行/脚本类文件
  assertUploadableFormData(formData);
  return request<{ relativeUrl: string; name: string; size: number }>({
    url: '/file/upload',
    method: 'post',
    data: formData
  });
}

/**
 * 分页查询通讯录用户
 * @description 通讯录主页面的用户列表
 */
export function fetchAddressBookUsers(params: {
  name?: string;
  officeId?: string;
  position?: string;
  pageNo?: number;
  pageSize?: number;
}) {
  return request<{ data: UserInfo[]; totalCount: number }>({
    url: '/system/user/addressBook/list',
    method: 'get',
    params
  });
}

/**
 * 懒加载部门树（仅加载子部门）
 * @description 按需加载指定部门的直属子部门
 * @param parentId 父部门ID，为空则返回一级部门
 */
export function fetchLazyDeptChildren(params: { parentId: string }) {
  return request<{ children: DeptTreeNode[]; users: UserInfo[] }>({
    url: '/api/office/lazyLoadChildren',
    method: 'get',
    params
  });
}

/** ========== 用户选择器相关 ========== */

/**
 * 获取用户选择器列表
 * @description 获取可选用户列表
 */
export function fetchUserSelectorList(params?: { name?: string; officeId?: string; pageSize?: number }) {
  return request<UserInfo[]>({
    url: '/api/userselector/list',
    method: 'get',
    params
  });
}

/**
 * 获取用户选择树
 * @description 获取带有部门结构的用户选择树
 */
export function fetchUserSelectorTree(params?: { name?: string }) {
  return request<DeptTreeNode[]>({
    url: '/api/userselector/tree',
    method: 'get',
    params
  });
}

/**
 * 获取收藏联系人
 * @description 获取用户收藏的联系人列表
 */
export function fetchUserFavcate(params?: { pageSize?: number }) {
  return request<UserInfo[]>({
    url: '/api/userselector/favcate',
    method: 'get',
    params
  });
}

/**
 * 设置常用用户
 * @description 设置用户的常用联系人分组
 */
export function fetchSetOftenUser(data: { groupId: string; userIds: string }) {
  return request<void>({
    url: '/api/userselector/setoftenuser',
    method: 'post',
    data
  });
}

/**
 * 保存收藏联系人
 * @description 添加或修改收藏联系人分组
 */
export function fetchSaveFavcate(data: { groupId?: string; title: string; userIds?: string }) {
  return request<void>({
    url: '/api/userselector/savefavcate',
    method: 'post',
    data
  });
}

/**
 * 设置用户收藏状态
 * @description 添加或取消用户收藏
 */
export function fetchSetFavUser(data: { adduserids?: string; deluserids?: string }) {
  return request<void>({
    url: '/api/userselector/setfavuser',
    method: 'post',
    data
  });
}

/** ========== 分组管理相关 ========== */

/**
 * 添加用户分组
 * @description 创建新的用户分组
 */
export function fetchAddGroup(data: { pid?: string; title: string; ordnum?: number }) {
  return request<void>({
    url: '/api/userselector/addgroup',
    method: 'post',
    data
  });
}

/**
 * 更新用户分组
 * @description 修改用户分组信息
 */
export function fetchUpdateGroup(data: { id: string; pid?: string; title?: string; ordnum?: number }) {
  return request<void>({
    url: '/api/userselector/updategroup',
    method: 'post',
    data
  });
}

/**
 * 删除用户分组
 * @description 删除指定的用户分组
 */
export function fetchDeleteGroup(params: { id: string }) {
  return request<void>({
    url: '/api/userselector/deletegroup',
    method: 'post',
    params
  });
}

/**
 * 设置分组用户
 * @description 添加或移除分组内的用户
 */
export function fetchSetGroupUser(data: { groupid: string; adduserids?: string; deluserids?: string }) {
  return request<void>({
    url: '/api/userselector/setgrpuser',
    method: 'post',
    data
  });
}

/** ========== 用户管理相关 ========== */

/**
 * 新增用户（人员管理）
 * @description 在人员管理模块新增用户
 */
export function fetchSaveUserNew(data: UserEditForm) {
  return request<void>({
    url: '/api/personnelManagement/save',
    method: 'post',
    data
  });
}

/**
 * 更新用户（人员管理）
 * @description 在人员管理模块更新用户信息
 */
export function fetchUpdateUser(data: UserEditForm) {
  return request<void>({
    url: '/api/personnelManagement/update',
    method: 'post',
    data
  });
}

/**
 * 删除用户
 * @description 删除指定用户
 */
export function fetchDeleteUser(params: { id: string }) {
  return request<void>({
    url: '/api/personnelManagement/delete',
    method: 'delete',
    params
  });
}

/**
 * 导出用户模板
 * @description 下载用户导入模板
 */
export function fetchUserTemplate() {
  return request<Blob>({
    url: '/api/user/import/template',
    method: 'get',
    responseType: 'blob'
  });
}

/**
 * 导出用户模板（别名）
 * @description 下载用户导入模板
 */
export function fetchImportTemplate() {
  return request<Blob>({
    url: '/api/user/import/template',
    method: 'get',
    responseType: 'blob'
  });
}

/**
 * 导入用户
 * @description 批量导入用户
 */
export function fetchImportUser(data: FormData) {
  return request<{ successCount: number; failCount: number; errors?: string[] }>({
    url: '/api/user/import',
    method: 'post',
    data
  });
}

/**
 * 导入用户（别名）
 * @description 批量导入用户
 */
export function fetchImportUsers(data: FormData) {
  // 20261126-chenweihua：上传前拦截表单内所有可执行/脚本类文件
  assertUploadableFormData(data);
  return request<{ successCount: number; failCount: number; errors?: string[]; message?: string }>({
    url: '/api/user/import',
    method: 'post',
    data
  });
}

/**
 * 导出用户数据
 * @description 导出用户信息到Excel
 */
export function fetchExportUsers(params?: UserExportParams) {
  return request<Blob>({
    url: '/api/personnelManagement/export',
    method: 'get',
    params,
    responseType: 'blob'
  });
}

/** ========== 二维码相关 ========== */

/**
 * 获取用户二维码
 * V2：Web 深链内容 → /tool/qrcode/generate
 */
export function fetchUserQrCode(params: { userId: string }) {
  const userId = String(params?.userId || '').trim();
  if (!userId) {
    return Promise.resolve({ data: null as any, error: new Error('missing userId') });
  }
  return request<{ dataUrl: string; base64: string }>({
    url: '/tool/qrcode/generate',
    method: 'get',
    params: {
      content: buildImUserQrContent(userId),
      width: 300,
      height: 300
    }
  });
}

/** ========== 通讯录配置相关 ========== */

/**
 * 获取通讯录配置
 * @description 获取当前用户的通讯录配置信息
 */
export function fetchAddressSetting() {
  return request<{
    defaultLevel: number;
    peopleList: string[];
  }>({
    url: '/api/userselector/v2/setting',
    method: 'get'
  });
}

/**
 * 设置通讯录默认权限
 * @description 配置通讯录的默认访问权限级别
 */
export function fetchSetAddressLevel(data: { defaultLevel: number }) {
  return request<void>({
    url: '/api/userselector/v2/setting',
    method: 'put',
    data
  });
}

/**
 * 设置通讯录指定人权限
 * @description 配置通讯录的指定人员访问权限
 */
export function fetchSetAddressPeople(data: { peopleIds: string }) {
  return request<void>({
    url: '/api/userselector/v2/people',
    method: 'post',
    data
  });
}

/** ========== 用户信息相关 ========== */

/**
 * 获取当前用户信息
 * @description 获取当前登录用户的基本信息
 */
export function fetchCurrentUserInfo() {
  return request<UserInfo>({
    url: '/api/sys/user/getUserInfo',
    method: 'get'
  });
}

/**
 * 获取用户上下级关系
 * @description 获取用户的上级和下级信息
 */
export function fetchUserLevel(params?: { userId?: string }) {
  return request<{
    leaderList: UserInfo[];
    subordinateList: UserInfo[];
  }>({
    url: '/api/sys/user/level/query',
    method: 'get',
    params
  });
}

/**
 * 保存用户上下级关系
 * @description 设置用户的上下级关系
 */
export function fetchSaveUserLevel(data: { userId: string; leaderIds?: string; subordinateIds?: string }) {
  return request<void>({
    url: '/api/sys/user/level/save',
    method: 'post',
    data
  });
}

/** ========== 字典相关 ========== */

/**
 * 获取岗位列表
 * @description 获取用户岗位字典
 */
export function fetchPositionList() {
  return request<Position[]>({
    url: '/api/application/getSubclassListValue',
    method: 'get',
    params: { value: 'sys_user_position' }
  });
}

/**
 * 获取岗位级别列表
 * @description 获取岗位级别字典
 */
export function fetchPositionLevelList() {
  return request<PositionLevel[]>({
    url: '/api/application/getSubclassListValue',
    method: 'get',
    params: { value: 'position_level' }
  });
}

/**
 * 获取用户类型列表
 * @description 获取用户类型字典
 */
export function fetchUserTypeList() {
  return request<{ value: string; name: string }[]>({
    url: '/api/application/getSubclassListValue',
    method: 'get',
    params: { value: 'sys_user_type' }
  });
}
