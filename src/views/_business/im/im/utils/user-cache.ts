/**
 * 用户信息缓存工具
 * 避免重复读取 auth store 和 JSON 解析，提升性能
 *
 * 身份取值顺序：auth store → sso_user 快照。
 * 原先还会在最前面插一层 `localStorage.getItem('USER_ID'/'USER_NAME'/'USER_PHOTO')`，
 * 但那三个键在 access token 迁出 localStorage 之后就没有任何写入方了，裸读恒为空串，
 * 属于改造期间留下的死分支，已移除 —— 否则「取不到身份」会被误当成「用户没有名字/头像」。
 */
import { useAuthStore } from '@/store/modules/auth';

/**
 * 取 auth store 里的当前用户；未登录或 store 尚未激活时返回 null，交由 sso_user 兜底
 */
function storeUser(): any {
  try {
    return useAuthStore()?.userInfo?.user || null;
  } catch {
    return null;
  }
}

let cachedSsoUser: any = null;
let ssoUserParsed = false;
let cachedUserId: string | null = null;
let cachedUserName: string | null = null;
let cachedUserPhoto: string | null = null;

/**
 * 获取缓存的SSO用户信息
 */
export function getSsoUser(): any {
  if (!ssoUserParsed) {
    const userStr = localStorage.getItem('sso_user');
    if (userStr) {
      try {
        cachedSsoUser = JSON.parse(userStr);
      } catch {
        cachedSsoUser = null;
      }
    }
    ssoUserParsed = true;
  }
  return cachedSsoUser;
}

/**
 * 获取当前用户ID（带缓存）
 */
export function getCurrentUserId(): string {
  if (cachedUserId !== null) return cachedUserId;

  const storeId = storeUser()?.userId;
  if (storeId !== undefined && storeId !== null && storeId !== '') {
    cachedUserId = String(storeId);
    return cachedUserId;
  }

  const user = getSsoUser();
  const uid = user?.userId ?? user?.id ?? user?.userid ?? user?.uid;
  if (uid !== undefined && uid !== null && uid !== '') {
    cachedUserId = String(uid);
    return cachedUserId;
  }

  cachedUserId = '';
  return cachedUserId;
}

/**
 * 获取当前用户名称（带缓存）
 */
export function getCurrentUserName(): string {
  if (cachedUserName !== null) return cachedUserName;

  const user = storeUser();
  const storeName = user?.name ?? user?.username ?? user?.realName ?? user?.nickName;
  if (storeName) {
    cachedUserName = String(storeName);
    return cachedUserName;
  }

  const ssoUser = getSsoUser();
  const userName = ssoUser?.name ?? ssoUser?.username ?? ssoUser?.realName ?? ssoUser?.nickName ?? '';
  cachedUserName = userName;
  return userName;
}

/**
 * 获取当前用户头像（带缓存）
 */
export function getCurrentUserPhoto(): string {
  if (cachedUserPhoto !== null) return cachedUserPhoto;

  const user = storeUser();
  const storePhoto = user?.avatar ?? user?.photo;
  if (storePhoto) {
    cachedUserPhoto = String(storePhoto);
    return cachedUserPhoto;
  }

  const ssoUser = getSsoUser();
  const avatar = ssoUser?.avatar ?? ssoUser?.photo ?? ssoUser?.userAvatar ?? ssoUser?.userPhoto ?? '';
  cachedUserPhoto = avatar;
  return avatar;
}

/**
 * 清除缓存（用户信息变更时调用）
 */
export function clearUserCache(): void {
  cachedSsoUser = null;
  ssoUserParsed = false;
  cachedUserId = null;
  cachedUserName = null;
  cachedUserPhoto = null;
}
