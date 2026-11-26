import { request } from '@/service/request';
import { assertUploadableFormData } from '@/utils/upload-guard';

/** 获取用户信息列表 */
export function fetchGetUserList(params?: Api.System.UserSearchParams) {
  return request<Api.System.UserList>({
    url: '/system/user/list',
    method: 'get',
    params,
    // 【2026-10-15 修复】按岗位筛选时 postIds 是数组，axios 默认序列化成 postIds[]=1，
    // Spring @ModelAttribute SysUserBo 的 Long[] postIds 不识别带方括号的参数名。
    // indexes: null 输出 postIds=1&postIds=2，Spring 能正确绑定（同文件 list/byIds 的既有修复）。
    paramsSerializer: {
      indexes: null
    }
  });
}
/** 获取部门用户信息列表 */
export function fetchGetDeptUserList(deptId: CommonType.IdType) {
  return request<Api.System.User[]>({
    url: `/system/user/list/dept/${deptId}`,
    method: 'get'
  });
}

/**
 * 根据用户ID列表批量查询用户信息。
 * 用途：编辑部门时，负责人/副负责人/部门文员可能是其他部门的用户，
 *      用 fetchGetDeptUserList(本部门ID) 查不到那些用户 → 前端回填显示 ID 而不是名字。
 *      这个接口按 ID 直接查询，不受部门限制。
 */
export function fetchGetUserListByIds(userIds: CommonType.IdType[]) {
  return request<Api.System.User[]>({
    url: '/system/user/list/byIds',
    method: 'get',
    params: { userIds },
    // 【2026-08-09 修复】axios 默认数组参数格式化为 userIds[]=1&userIds[]=2，
    //   Spring @RequestParam List<Long> userIds 不识别 userIds[] 这种带方括号的参数名，
    //   会报 "Required request parameter 'userIds' is not present"。
    //   indexes: null 让 axios 输出重复参数 userIds=1&userIds=2 格式，Spring 能正确解析。
    //   同步修复：保留字符串原始值，绝不让 axios 把 snowflake id 转 number 丢失精度。
    paramsSerializer: {
      indexes: null
    }
  });
}

/** 新增用户信息 */
export function fetchCreateUser(data: Api.System.UserOperateParams) {
  return request<boolean>({
    url: '/system/user',
    method: 'post',
    data
  });
}

/** 修改用户信息 */
export function fetchUpdateUser(data: Api.System.UserOperateParams) {
  return request<boolean>({
    url: '/system/user',
    method: 'put',
    data
  });
}

/** 获取用户选择框列表 */
export function fetchGetUserSelect() {
  return request<Api.System.User[]>({
    url: '/system/user/optionselect',
    method: 'get'
  });
}

/** 修改用户状态 */
export function fetchUpdateUserStatus(data: { userId: number; status: string }) {
  return request<boolean>({
    url: '/system/user/changeStatus',
    method: 'put',
    data
  });
}

/** 批量删除用户信息 */
export function fetchBatchDeleteUser(userIds: CommonType.IdType[]) {
  return request<boolean>({
    url: `/system/user/${userIds.join(',')}`,
    method: 'delete'
  });
}

/** 根据用户编号获取详细信息 */
export function fetchGetUserInfo(userId?: CommonType.IdType) {
  return request<Api.System.UserInfo>({
    url: `/system/user/${userId}`,
    method: 'get'
  });
}

/** 重置用户密码 */
export function fetchResetUserPassword(userId: CommonType.IdType, password: string) {
  return request<boolean>({
    url: '/system/user/resetPwd',
    method: 'put',
    headers: {
      // 20261113-chenweihua：isEncrypt 头已随接口加密链路退役移除（审计 E4）
      repeatSubmit: false
    },
    data: { userId, password }
  });
}

/** 根据用户编号获取授权角色 */
export function fetchGetAuthRole(userId: CommonType.IdType) {
  return request<Api.System.AuthRole>({
    url: `/system/user/authRole/${userId}`,
    method: 'get'
  });
}

/** 用户授权角色 */
export function fetchAuthUserRole(userId: CommonType.IdType, roleIds: CommonType.IdType[]) {
  return request<boolean>({
    url: '/system/user/authRole',
    method: 'put',
    data: { userId, roleIds }
  });
}

/** 个人资料可修改字段（对应后端 SysUserProfileBo；未传的字段后端保持原值，手机/邮箱/性别除外） */
export interface UserProfilePayload {
  nickName?: string;
  email?: string;
  phonenumber?: string;
  sex?: string;
  address?: string;
  wechat?: string;
}

/** 修改用户基本信息 */
export function fetchUpdateUserProfile(data: UserProfilePayload) {
  return request<boolean>({
    url: '/system/user/profile',
    method: 'put',
    data
  });
}

/**
 * 个人档案扩展信息（后端 sys_user_extension）
 * 个人中心「个人信息」只读写下列列；其余列（血型/紧急联系人等）由 HR 档案维护，
 * 保存接口按非 null 列更新，不会动它们。
 */
export interface MyProfileExtension {
  extensionId?: string | number;
  userId?: string | number;
  englishName?: string;
  nation?: string;
  nationality?: string;
  nativePlace?: string;
  idType?: string;
  idCard?: string;
  idExpiry?: string;
  /** 身份证地址：后端历史字段名是 homeAddress，实表列 id_card_address */
  homeAddress?: string;
  /** 出生日期（DATE，yyyy-MM-dd） */
  birthday?: string;
  maritalStatus?: string;
  political?: string;
  hukouType?: string;
  hukouAddress?: string;
  /** 首次参加工作日期（DATE，yyyy-MM-dd） */
  firstWorkDate?: string;
  socialSecurityNo?: string;
  housingFundNo?: string;
  /** 现住址：后端历史字段名 address，实表列 live_address */
  address?: string;
  /** QQ */
  qq?: string;
  /** 家庭住址（family_address；身份证地址见 homeAddress） */
  familyAddress?: string;
}

/** 获取当前登录用户的个人档案扩展信息 */
export function fetchGetMyProfileExtension() {
  return request<MyProfileExtension>({
    url: '/fe/system/user/extension/me',
    method: 'get'
  });
}

/**
 * 保存当前登录用户的个人档案扩展信息
 * - 只提交本次编辑的字段；日期清空时传 null + clearXxx 标记（后端 DATE 列不接受空字符串，
 *   且 MyBatis-Plus 默认忽略 null，需要标记位才能清空）
 * - userId 由后端从登录态覆盖，前端无需传
 */
export function fetchSaveMyProfileExtension(data: Record<string, string | null | boolean>) {
  return request<boolean>({
    url: '/fe/system/user/extension/me',
    method: 'put',
    data
  });
}

/** 修改密码参数（对应后端 SysUserPasswordBo） */
export interface UserPasswordPayload {
  oldPassword: string;
  newPassword: string;
}

/** 修改用户密码 */
export function fetchUpdateUserPassword(data: UserPasswordPayload) {
  return request<boolean>({
    url: '/system/user/profile/updatePwd',
    method: 'put',
    // 20261113-chenweihua：isEncrypt 头已随接口加密链路退役移除（审计 E4）
    data
  });
}

/** 修改用户头像 */
export function fetchUpdateUserAvatar(formData: FormData) {
  // 20261126-chenweihua：上传前拦截表单内所有可执行/脚本类文件
  assertUploadableFormData(formData);
  return request<boolean>({
    url: '/system/user/profile/avatar',
    method: 'post',
    data: formData
  });
}

// ========== 小助手设置 API（对齐j前端）==========

/**
 * 获取全部小助手设置
 * 对齐j前端 user.js 的 getImSettingAll 函数
 * 接口: GET /imAssistantSetting/getSettingAll
 * 用于开场白设置中的"生效小助手"多选功能
 */
export function getImSettingAll(params?: Record<string, unknown>) {
  return request<{
    code: number;
    msg?: string;
    data: Array<{
      imAssistantSettingId: string | number;
      name: string;
    }>;
  }>({
    url: '/imAssistantSetting/getSettingAll',
    method: 'get',
    params
  });
}

// ========== 用户常用语 API ==========

/**
 * 保存用户常用语
 */
export function saveUserCommonWords(data: { userId?: string | number; str: string }) {
  return request({
    url: '/system/user/saveCommonWords',
    method: 'post',
    data
  });
}

// ========== 用户语言和主题设置 API ==========

/**
 * 更新用户语言和主题设置
 */
export function fetchUpdateUserSettings(data: { locale?: string; themeSettings?: string }) {
  return request<boolean>({
    url: '/system/user/settings',
    method: 'put',
    data
  });
}
