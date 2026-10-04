<script setup lang="ts">
/**
 * 20260327-陈伟华-设计器入口容器
 * design 设计器在 soybean 中的挂载点
 * 使用 blank 布局，提供 .design-root 样式隔离容器
 * 内部路由使用 @elegant-router 自动加载 views/design/views/ 下的组件
 */
import '@/assets/styles/design-isolated.scss';
import { onBeforeUnmount, onMounted } from 'vue';
import { getSessionToken } from '@/utils/auth/tokenStore';

defineOptions({ name: 'DesignEntry' });

// 20260810-陈伟华-关键修复：soybean 集成模式下访问 /design/editor 时，
// design/App.vue 不会被挂载（只有 design-entry 这个 BlankLayout 容器被挂载），
// 导致 design store/modules/user 的 loginStatus 永远为 false，
// Editor 的 tryLoadDesignDataAfterLogin 直接 return，画板拉不到数据 → "尚无 currentTemplate"。
//
// 这里在 design-entry 层直接监听主应用登录态变化，主动同步到 design store：
// 1) 监听 storage 事件（主应用登录/登出写入 localStorage 后会触发）
// 2) 监听自定义事件 'design:auth-ready'（design/App.vue doLoginCheck 完成后会派发）
// 3) onMounted 时主动读取一次 access_token，立即同步，避免等事件

function syncDesignLoginStatus(): void {
  const token = getSessionToken();
  if (!token) return;
  try {
    // 动态 import 避免循环依赖 + 设计器独立运行时不会触发
    void Promise.all([
      import('@/views/design/store/modules/user'),
      import('@/views/design/store/modules/auth'),
      import('@/store/modules/auth').catch(() => null)
    ]).then(([userMod, authMod, mainAuthMod]) => {
      const userStore = userMod.useUserStore();
      const authStore = authMod.useAuthStore();
      if (!userStore.loginStatus) {
        userStore.setLoginStatus(true);
      }
      if (authStore && !authStore.isLoggedIn) {
        authStore.isLoggedIn = true;
        authStore.ssoVerified = true;
      }
      // 2026-09-14 chenweihua：同步主应用用户名，避免 Home 仍显示「登录/注册」
      if (!userStore.username && mainAuthMod?.useAuthStore) {
        const mainUser = mainAuthMod.useAuthStore()?.userInfo?.user as Record<string, any> | undefined;
        const name = mainUser
          ? String(
              mainUser.nickName ||
                mainUser.nickname ||
                mainUser.userName ||
                mainUser.username ||
                mainUser.realName ||
                mainUser.name ||
                ''
            )
          : '';
        if (name) userStore.username = name;
      }
    });
  } catch {
    /* ignore */
  }
}

onMounted(() => {
  // 进入 design-editor 立即同步一次（避免 Editor setup() 跑得太快，userStore.loginStatus 仍为 false）
  syncDesignLoginStatus();
  // 主应用登录态变化时同步过来
  window.addEventListener('storage', syncDesignLoginStatus);
  // design/App.vue doLoginCheck 完成后派发的事件
  window.addEventListener('design:auth-ready', syncDesignLoginStatus);
});

onBeforeUnmount(() => {
  window.removeEventListener('storage', syncDesignLoginStatus);
  window.removeEventListener('design:auth-ready', syncDesignLoginStatus);
});
</script>

<template>
  <div class="design-root h-full w-full">
    <RouterView />
  </div>
</template>
