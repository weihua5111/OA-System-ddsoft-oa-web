/**
 * 用户中心 API（user-center 页面专用兼容层）
 * ------------------------------------------------------------------
 * 背景：原 src/service/api/user.ts 在历史清理中丢失，导致
 *   src/views/_builtin/user-center/index.vue 的导入无法解析。
 * 本文件按原调用方契约重建：
 *   - getUserInfo / updateUserInfo / updatePassword 复用现有后端接口；
 *   - 社交账号 / 在线设备 暂无对应后端接口，返回 Mock 空数据（演示友好）。
 */
import { fetchGetUserInfo } from './auth';
import { fetchUpdateUserPassword, fetchUpdateUserProfile } from './system/user';

/** 社交账号（结构与 user-center 模板绑定一致） */
export interface SocialAccount {
  id: string | number;
  platformName: string;
  bound: boolean;
  nickname: string;
  bindTime: string;
}

/** 在线设备（结构与 user-center 模板绑定一致） */
export interface OnlineDevice {
  id: string | number;
  deviceName: string;
  isCurrent: boolean;
}

/** 获取当前登录用户信息 */
export function getUserInfo() {
  return fetchGetUserInfo();
}

/** 更新用户资料 */
export function updateUserInfo(data: Record<string, unknown>) {
  return fetchUpdateUserProfile(data as Parameters<typeof fetchUpdateUserProfile>[0]);
}

/** 修改密码 */
export function updatePassword(data: { oldPassword: string; newPassword: string }) {
  return fetchUpdateUserPassword(data as Parameters<typeof fetchUpdateUserPassword>[0]);
}

/** 获取已绑定的社交账号（暂无后端接口，返回空列表） */
export async function getSocialAccounts(): Promise<SocialAccount[]> {
  return [];
}

/** 获取在线设备（暂无后端接口，返回当前设备占位） */
export async function getOnlineDevices(): Promise<OnlineDevice[]> {
  return [
    {
      id: 'current',
      deviceName: '当前设备（Web）',
      isCurrent: true
    }
  ];
}

/** 解绑社交账号（暂无后端接口，直接返回成功） */
export async function unbindSocialAccount(_id: string | number): Promise<boolean> {
  return true;
}

/** 踢出设备（暂无后端接口，直接返回成功） */
export async function logoutDevice(_id: string | number): Promise<boolean> {
  return true;
}
