/**
 * 个人档案 API
 * 对接前端后端 D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 */

import { request } from '@/service/request';
import { assertUploadableFormData } from '@/utils/upload-guard';
import type {
  DictItem,
  UserArchiveVO,
  UserContactPerson,
  UserDegree,
  UserInfoForm,
  UserJobInfo,
  UserOtherInfo
} from '@/types/api/personal-files';

interface FileInfo {
  fileName?: string;
  filePath?: string;
  fileUrl?: string;
}

/**
 * ========== 员工档案综合 API ==========
 */

/** 获取用户档案详情（综合）
 * 前端后端 /system/user/profile/{userId}
 */
export function fetchUserArchive(userId: string | number) {
  return request<UserArchiveVO>({
    url: `/system/user/profile/${userId}`,
    method: 'get'
  });
}

/** 保存用户基本信息
 * 前端后端 /system/user/profile
 */
export function saveUserInfo(data: Partial<UserInfoForm>) {
  return request<void>({
    url: '/system/user/profile',
    method: 'put',
    data
  });
}

/** 上传用户头像
 * 前端后端 /system/user/avatar
 */
export function uploadAvatar(userId: string | number, formData: FormData) {
  // 20261126-chenweihua：上传前拦截表单内所有可执行/脚本类文件
  assertUploadableFormData(formData);
  return request<{ avatar: string }>({
    url: '/system/user/avatar',
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

/** 上传用户签字
 * 前端后端 /system/user/signature
 */
export function uploadSignature(userId: string | number, formData: FormData) {
  // 20261126-chenweihua：上传前拦截表单内所有可执行/脚本类文件
  assertUploadableFormData(formData);
  return request<{ signature: string }>({
    url: '/system/user/signature',
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

/**
 * ========== 学历信息 API ==========
 */

/** 保存学历信息
 * 前端后端 /system/user/education
 */
export function saveUserDegree(data: { userDegreeList: UserDegree[] }) {
  return request<void>({
    url: '/system/user/education',
    method: 'put',
    data
  });
}

/** 上传学历证书
 * 前端后端 /admin/file_upload
 */
export function uploadDegreeCertificate(userId: string | number, formData: FormData) {
  // 20261126-chenweihua：上传前拦截表单内所有可执行/脚本类文件
  assertUploadableFormData(formData);
  return request<FileInfo>({
    url: '/admin/file_upload',
    method: 'post',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' }
  });
}

/**
 * ========== 工作经历 API ==========
 */

/** 保存工作经历
 * 前端后端 /system/user/job
 */
export function saveUserWork(data: { userJobInfoList: UserJobInfo[] }) {
  return request<void>({
    url: '/system/user/job',
    method: 'put',
    data
  });
}

/**
 * ========== 家庭联系人API ==========
 */

/** 保存家庭联系人 *
 * 前端后端 /system/user/contact
 */
export function saveHomePerson(data: { userContactPersonList: UserContactPerson[] }) {
  return request<void>({
    url: '/system/user/contact',
    method: 'put',
    data
  });
}

/**
 * ========== 其他信息 API ==========
 */

/** 保存其他信息
 * 前端后端 /system/user/other
 */
export function saveOrderMessage(data: { userOtherInfoList: UserOtherInfo[] }) {
  return request<void>({
    url: '/system/user/other',
    method: 'put',
    data
  });
}

/**
 * ========== 字典数据 API ==========
 */

/** 获取字典数据
 * 前端后端 /system/dict/data/type/{dictType}
 */
export function fetchDictData(dictType: string) {
  return request<DictItem[]>({
    url: `/system/dict/data/type/${dictType}`,
    method: 'get'
  });
}

/** 获取学历选项 */
export function fetchEducationOptions() {
  return fetchDictData('sys_user_education');
}

/** 获取岗位选项 */
export function fetchPostOptions() {
  return fetchDictData('sys_user_position');
}

/** 获取岗位级别选项 */
export function fetchPostLevelOptions() {
  return fetchDictData('position_level');
}

/** 获取用户类型选项 */
export function fetchUserTypeOptions() {
  return fetchDictData('sys_user_type');
}

/**
 * ========== 二维码API ==========
 */

/** 获取用户二维码 *
 * 前端后端 /personnel/archive/{userId}/qrcode
 */
export function fetchUserQrCode(userId: string | number) {
  return request<Blob>({
    url: `/personnel/archive/${userId}/qrcode`,
    method: 'get',
    responseType: 'blob'
  });
}
