/**
 * 20260106-阚宇桐-路由守卫
 * 20260321-Claude-重构：只负责判断和放行，登录弹框由 App.vue 在 onMounted 中统一处理
 */

import { useAuthStore } from '@/views/design/store/modules/auth';

/**
 * 20260321-Claude-注册路由守卫
 * 策略：* 1. 有缓存？→ 直接放行，后端刷新验证 * 2. store 已验证过（页面内导航）→  直接用结果 * 3. 无缓存首次进入？→ 放行，App.vue onMounted 统一处理 SSO+自动登录，* 4. 用户主动访问受保护路由时 → 由，不阻塞，用 App.vue 处理弹框
 */
export function setupRouterGuards(router: any) {
  router.beforeEach(async (to: any, _from: any, next: any) => {
    const authStore = useAuthStore();

    // 第一优先：检查本地缓存（同步，1ms）
    // 缓存有效期1小时，视为有效登录状态，直接放行，不等待任何异步操作
    const cached = authStore.getCachedAuth();
    if (cached) {
      authStore.isLoggedIn = true;
      authStore.ssoVerified = true;
      authStore.userInfo = cached.userInfo;
      authStore.loginMethod = cached.loginMethod || null;

      const { useUserStore } = await import('@/views/design/store');
      const userStore = useUserStore();
      if (!userStore.loginStatus) {
        userStore.loginStatus = true;
        userStore.token = cached.userInfo?.token || cached.userInfo?.userId || '';
      }

      // 后端静默刷新验证，不阻塞路由
      authStore.verifySso();

      next();
      return;
    }

    // 第二优先：store 内存状态（页面内导航时）
    if (authStore.ssoVerified) {
      if (authStore.isLoggedIn) {
        next();
        return;
      }
      // 未登录，App.vue 会处理弹框，守卫直接放行
      next();
      return;
    }

    // 第三优先：无缓存首次进入 → 直接放行
    // App.vue onMounted 会并触发 SSO+自动登录，任意一个成功即为登录
    // 如果都失败，App.vue 显示登录弹框
    next();
  });
}
