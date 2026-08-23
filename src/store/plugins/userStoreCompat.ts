/**
 * 20260429-陈伟华-【兼容性导出】useUserStore 兼容层
 *
 * 部分业务模块（如 projectManagement）期望 userStore.userInfo.id 格式
 * 而 useAuthStore 使用 userInfo.user.id 格式，通过此兼容层统一访问
 *
 * 【使用场景】
 * - projectManagement.vue: userStore.userInfo.id
 * - ModalProject.vue: userStore.userInfo
 * - Comment.vue: userStore.userInfo.id/photo/name
 * - community/detail.vue: userStore.userInfo.userId
 */

import { defineStore } from 'pinia';
import { computed } from 'vue';
import { useAuthStore } from '../modules/auth';

export const useUserStore = defineStore('userCompat', () => {
  const authStore = useAuthStore();

  /** token */
  const token = computed(() => authStore.token);

  /**
   * 兼容层 userInfo
   * 支持 userInfo.id、userInfo.userId、userInfo.name 等常见属性
   */
  const userInfo = computed(() => {
    const user = authStore.userInfo.user;
    if (!user) {
      return {
        id: undefined,
        userId: undefined,
        name: '',
        username: '',
        nickname: '',
        photo: '',
        avatar: '',
        roles: []
      };
    }

    return {
      // 兼容 id 和 userId 两种格式
      id: user.userId,
      userId: user.userId,
      // 兼容 name 和 nickname 两种格式
      name: user.name || user.nickname || '',
      username: user.username || '',
      nickname: user.nickname || user.name || '',
      // 头像
      photo: user.avatar || '',
      avatar: user.avatar || '',
      // 角色
      roles: authStore.userInfo.roles || []
    };
  });

  return {
    token,
    userInfo
  };
});
