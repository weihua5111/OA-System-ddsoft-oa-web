import { useAuthStore } from '@/store/modules/auth';

export function useAuth() {
  const authStore = useAuthStore();

  function hasAuth(codes: string | string[]) {
    if (!authStore.isLogin) {
      return false;
    }

    const { permissions, roles } = authStore.userInfo;

    // 超级管理员拥有所有权限：
    // - 权限集合本身含通配符 *:*:*；
    // - 或角色为系统超管 superadmin / 租户超管 admin（与 hasRole 的超管判定对齐）；
    // - 或静态路由模式下的超管角色。
    // 否则 admin 这类超管账号即使有 admin 角色，也会因 permissions 里没有 *:*:* 而被全部按钮门控挡住。
    if (
      permissions.includes('*:*:*') ||
      roles.includes('admin') ||
      roles.includes('superadmin') ||
      authStore.isStaticSuper
    ) {
      return true;
    }

    // 将单个权限转换为数组统一处理
    const codeList = Array.isArray(codes) ? codes : [codes];

    return codeList.some(code => permissions.includes(code));
  }

  function hasRole(roleCodes: string | string[]) {
    if (!authStore.isLogin) {
      return false;
    }

    const { roles } = authStore.userInfo;

    // 超级管理员拥有所有角色权限
    if (roles.includes('superadmin') || roles.includes('admin')) {
      return true;
    }

    // 将单个角色转换为数组统一处理
    const codeList = Array.isArray(roleCodes) ? roleCodes : [roleCodes];

    return codeList.some(code => roles.includes(code));
  }

  return {
    hasAuth,
    hasRole
  };
}
