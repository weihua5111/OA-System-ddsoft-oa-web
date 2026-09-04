<script setup lang="ts">
import { computed } from 'vue';
import { NAvatar, NDropdown, NBadge } from 'naive-ui';

import { useAuth } from '@/hooks/business/auth';
import { useAuthStore } from '@/store/modules/auth';
import { useAppStore } from '@/store/modules/app';

defineOptions({
  name: 'RightOperateArea'
});

interface Props {
  roleButton?: string;
}

const props = withDefaults(defineProps<Props>(), {
  roleButton: ''
});

const { hasAuth } = useAuth();
const authStore = useAuthStore();
const appStore = useAppStore();

const userInfo = computed(() => authStore.userInfo.user);

const isShowNotice = computed(() => props.roleButton.indexOf('2') !== -1);
const isShowMessage = computed(() => props.roleButton.indexOf('3') !== -1);

function handleUserCommand(command: string) {
  switch (command) {
    case 'profile':
      console.log('View profile');
      break;
    case 'settings':
      console.log('Open settings');
      break;
    case 'logout':
      authStore.logout();
      break;
  }
}

function getAvatarUrl(photo?: string): string {
  if (!photo) return '/image/touxiang.svg';
  if (photo.startsWith('http')) return photo;
  return `/api${photo}`;
}
</script>

<template>
  <div class="right-operate-area">
    <!-- Notice -->
    <NBadge v-if="isShowNotice" :value="0" :max="99" class="operate-item">
      <NButton quaternary circle @click="console.log('Notice clicked')">
        <template #icon>
          <n-icon aria-hidden="true"><i class="i-material-symbols:notifications-outline" /></n-icon>
        </template>
      </NButton>
    </NBadge>

    <!-- Message -->
    <NBadge v-if="isShowMessage" :value="0" :max="99" class="operate-item">
      <NButton quaternary circle @click="console.log('Message clicked')">
        <template #icon>
          <n-icon aria-hidden="true"><i class="i-material-symbols:chat-outline" /></n-icon>
        </template>
      </NButton>
    </NBadge>

    <!-- User -->
    <NDropdown
      :options="[
        { key: 'profile', label: '个人中心' },
        { key: 'settings', label: '系统设置' },
        { type: 'divider', key: 'd1' },
        { key: 'logout', label: '退出登录' }
      ]"
      @select="handleUserCommand"
    >
      <div class="user-info">
        <NAvatar
          :src="getAvatarUrl(userInfo.user?.avatar)"
          :fallback-src="'/image/touxiang.svg'"
          round
          :size="36"
        />
        <div v-if="!appStore.isMobile" class="user-detail">
          <span class="user-name">{{ userInfo.user?.username || 'Admin' }}</span>
          <span class="user-role">{{ userInfo.roles?.[0]?.roleName || '管理员' }}</span>
        </div>
      </div>
    </NDropdown>
  </div>
</template>

<style scoped lang="scss">
.right-operate-area {
  display: flex;
  align-items: center;
  gap: 8px;
}

.operate-item {
  cursor: pointer;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover {
    background-color: var(--n-color-hover);
  }
}

.user-detail {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.3;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.user-role {
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
