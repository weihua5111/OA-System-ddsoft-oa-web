<template>
  <div class="navbar">
    <div class="navbar-content">
      <!-- Logo区域 -->
      <div class="navbar-logo" @click="goHome" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <img src="@/assets/logo.png" alt="logo" class="logo-img" v-if="logo" />
        <div class="logo-text" v-else>
          <n-icon size="28" color="#667eea" aria-hidden="true"><Icon icon="ion:-briefcase-outline" aria-hidden="true" /></n-icon>
        </div>
        <span class="logo-title">{{ title }}</span>
      </div>

      <!-- 主导航 -->
      <div class="navbar-menu">
        <div
          v-for="item in menuItems"
          :key="item.key"
          :class="['menu-item', { active: currentMenu === item.key }]"
          @click="handleMenuClick(item)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <n-icon size="18" :color="currentMenu === item.key ? '#667eea' : '#666'" aria-hidden="true">
            <component :is="item.icon" />
          </n-icon>
          <span>{{ item.name }}</span>
        </div>
      </div>

      <!-- 右侧区域 -->
      <div class="navbar-right">
        <!-- 消息通知 -->
        <n-badge :value="messageCount" :max="99" :show="messageCount > 0">
          <n-button quaternary circle @click="goToMessages" :aria-label="$t('common.ariaLabel.notification')">
            <template #icon>
              <n-icon size="20" aria-hidden="true"><Icon icon="ion:-notifications-outline" aria-hidden="true" /></n-icon>
            </template>
          </n-button>
        </n-badge>

        <!-- 用户信息 -->
        <div class="user-info" v-if="isLoggedIn">
          <n-dropdown :options="userMenuOptions" @select="handleUserMenuSelect">
            <div class="user-trigger">
              <n-avatar :src="userAvatar" size="small" round>
                {{ userName ? userName.substring(0, 1) : 'U' }}
              </n-avatar>
              <span class="user-name">{{ userName || '用户' }}</span>
              <n-icon size="14" aria-hidden="true"><NIcon aria-hidden="true"><ChevronDownOutline /></NIcon></n-icon>
            </div>
          </n-dropdown>
        </div>
        <n-button type="primary" @click="goToLogin" v-else>
          登录 / 注册
        </n-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { NIcon, NButton, NAvatar, NBadge, NDropdown } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';



import {
  ChevronDownOutline
} from '@vicons/ionicons5';;;

const router = useRouter();
const route = useRoute();

// Props
interface Props {
  title?: string;
  logo?: string;
  messageCount?: number;
  userName?: string;
  userAvatar?: string;
  isLoggedIn?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: '招标信息平台',
  logo: '',
  messageCount: 0,
  userName: '',
  userAvatar: '',
  isLoggedIn: false
});

// Emits
const emit = defineEmits<{
  (e: 'menu-click', menu: MenuItem): void;
  (e: 'logout'): void;
  (e: 'go-messages'): void;
}>();

// 类型
interface MenuItem {
  key: string;
  name: string;
  icon: any;
  path?: string;
}

// 菜单项
const menuItems: MenuItem[] = [
  { key: 'home', name: '首页', icon: HomeOutline, path: '/market/tender' },
  { key: 'tender', name: '招标信息', icon: DocumentTextOutline, path: '/market/tender/list' },
  { key: 'notice', name: '公告通知', icon: NotificationsOutline, path: '/market/tender/notice' },
  { key: 'policy', name: '政策法规', icon: ShieldCheckmarkOutline, path: '/market/tender/info' },
  { key: 'help', name: '帮助中心', icon: HelpCircleOutline, path: '/market/tender/info' }
];

// 当前选中菜单
const currentMenu = computed(() => {
  const path = route.path;
  if (path.includes('/tender/list') || path.includes('/tender/detail')) return 'tender';
  if (path.includes('/notice')) return 'notice';
  if (path.includes('/info')) return 'policy';
  return 'home';
});

// 用户菜单选项
const userMenuOptions: NDropdownOption[] = [
  { label: '个人中心', key: 'profile' },
  { label: '我的招标', key: 'my-tenders' },
  { label: '我的收藏', key: 'favorites' },
  { type: 'divider', key: 'd1' },
  { label: '退出登录', key: 'logout' }
];

// 方法
const goHome = () => {
  router.push('/market/tender');
};

const handleMenuClick = (item: MenuItem) => {
  emit('menu-click', item);
  if (item.path) {
    router.push(item.path);
  }
};

const goToMessages = () => {
  emit('go-messages');
  router.push('/messages');
};

const goToLogin = () => {
  router.push('/login');
};

const handleUserMenuSelect = (key: string) => {
  switch (key) {
    case 'profile':
      router.push('/profile');
      break;
    case 'my-tenders':
      router.push('/market/tender/my');
      break;
    case 'favorites':
      router.push('/market/tender/favorites');
      break;
    case 'logout':
      emit('logout');
      break;
  }
};
</script>

<style scoped>
.navbar {
  position: sticky;
  top: 0;
  z-index: 1000;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.navbar-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 1440px;
  margin: 0 auto;
  padding: 0 24px;
  height: 64px;
}

.navbar-logo {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}

.logo-img {
  width: 36px;
  height: 36px;
  border-radius: 8px;
}

.logo-text {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 8px;
}

.logo-title {
  font-size: 18px;
  font-weight: 700;
  color: #333;
}

.navbar-menu {
  display: flex;
  align-items: center;
  gap: 8px;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  font-size: 15px;
  color: #666;
}

.menu-item:hover {
  background: var(--surface-bg-color);
  color: #667eea;
}

.menu-item.active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%);
  color: #667eea;
  font-weight: 500;
}

.navbar-right {
  display: flex;
  align-items: center;
  gap: 16px;
}

.user-info {
  cursor: pointer;
}

.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  border-radius: 8px;
  transition: background 0.3s;
}

.user-trigger:hover {
  background: var(--surface-bg-color);
}

.user-name {
  font-size: 14px;
  color: #333;
}
</style>
