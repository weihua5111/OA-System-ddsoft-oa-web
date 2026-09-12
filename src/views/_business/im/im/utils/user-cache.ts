/**
 * 用户信息缓存工具
 * 避免重复读取localStorage和JSON解析，提升性能
 */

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

  const directId = localStorage.getItem('USER_ID');
  if (directId) {
    cachedUserId = directId;
    return directId;
  }

  const user = getSsoUser();
  const uid = user?.userId ?? user?.id ?? user?.userid ?? user?.uid;
  if (uid !== undefined && uid !== null && uid !== '') {
    cachedUserId = String(uid);
    return cachedUserId;
  }

  return '';
}

/**
 * 获取当前用户名称（带缓存）
 */
export function getCurrentUserName(): string {
  if (cachedUserName !== null) return cachedUserName;

  const name = localStorage.getItem('USER_NAME');
  if (name) {
    cachedUserName = name;
    return name;
  }

  const user = getSsoUser();
  const userName = user?.name ?? user?.username ?? user?.realName ?? user?.nickName ?? '';
  cachedUserName = userName;
  return userName;
}

/**
 * 获取当前用户头像（带缓存）
 */
export function getCurrentUserPhoto(): string {
  if (cachedUserPhoto !== null) return cachedUserPhoto;

  const photo = localStorage.getItem('USER_PHOTO');
  if (photo) {
    cachedUserPhoto = photo;
    return photo;
  }

  const user = getSsoUser();
  const avatar = user?.avatar ?? user?.photo ?? user?.userAvatar ?? user?.userPhoto ?? '';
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
