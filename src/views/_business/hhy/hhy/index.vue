<script setup lang="ts">
import { markRaw, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NCard, NIcon } from 'naive-ui';

const router = useRouter();

const activeNav = ref('app');
const userInfo = reactive({
  name: '开发者',
  avatar: '',
  appCount: 5,
  favoriteCount: 12
});

const navMenu = ref([
  { key: 'app', label: '应用市场', icon: markRaw(AppsIcon) },
  { key: 'form', label: '表单市场', icon: markRaw(DocumentIcon) },
  { key: 'process', label: '流程市场', icon: markRaw(FlowIcon) }
]);

const handleNavChange = (key: string) => {
  activeNav.value = key;
  router.push(`/hhy/${key}`);
};
</script>

<template>
  <div class="hhy-container">
    <!-- 左侧导航 -->
    <div class="hhy-sidebar">
      <NCard class="sidebar-card">
        <!-- 用户信息 -->
        <div class="user-info">
          <NAvatar :src="userInfo.avatar" size="large" />
          <div class="user-text">
            <div class="user-name">{{ userInfo.name }}</div>
            <div class="user-stats">
              <span>应用 {{ userInfo.appCount }}</span>
              <span>|</span>
              <span>收藏 {{ userInfo.favoriteCount }}</span>
            </div>
          </div>
        </div>

        <!-- 导航菜单 -->
        <div class="nav-menu">
          <div
            v-for="item in navMenu"
            :key="item.key"
            class="nav-item"
            :class="[{ active: activeNav === item.key }]"
            role="button"
            tabindex="0"
            @click="handleNavChange(item.key)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon size="20" aria-hidden="true"><component :is="item.icon" /></NIcon>
            <span>{{ item.label }}</span>
          </div>
        </div>

        <!-- 设置入口 -->
        <div class="settings-link">
          <NIcon aria-hidden="true"><SettingsIcon /></NIcon>
          <span>开发者设置</span>
        </div>
      </NCard>
    </div>

    <!-- 右侧内容 -->
    <div class="hhy-content">
      <!-- 子模块内容 -->
      <RouterView />
    </div>
  </div>
</template>

<style scoped>
.hhy-container {
  display: flex;
  gap: 24px;
  padding: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.hhy-sidebar {
  width: 260px;
  flex-shrink: 0;
}

.sidebar-card {
  border-radius: 8px;
  position: sticky;
  top: 20px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 16px;
}

.user-name {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
}

.user-stats {
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  gap: 8px;
}

.nav-menu {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  color: var(--text-2);
}

.nav-item:hover {
  background: var(--hover-bg-color);
}

.nav-item.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.settings-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  margin-top: 16px;
  border-top: 1px solid var(--line-color);
  color: var(--text-3);
  cursor: pointer;
  transition: color 0.3s;
}

.settings-link:hover {
  color: var(--text-2);
}

.hhy-content {
  flex: 1;
  min-width: 0;
}
</style>
