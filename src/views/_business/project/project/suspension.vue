<script setup lang="ts">
/**
 * 悬浮菜单视图
 * j前端参考: suspension.vue
 *
 * 功能说明：
 * 1. 悬浮菜单组件
 */
import { onMounted, ref } from 'vue';
import { NButton, NGi, NGrid, NIcon, NPopover, useMessage } from 'naive-ui';
import { AddOutline, ConstructOutline, HomeOutline, PersonOutline, SettingsOutline } from '@vicons/ionicons5';

const message = useMessage();
const showMenu = ref(false);

const menuItems = [
  { id: '1', name: '首页', icon: HomeOutline, path: '/' },
  { id: '2', name: '项目', icon: ConstructOutline, path: '/project' },
  { id: '3', name: '个人', icon: PersonOutline, path: '/personal' },
  { id: '4', name: '设置', icon: SettingsOutline, path: '/settings' }
];

function handleMenuClick(item: (typeof menuItems)[0]) {
  message.info(`导航到: ${item.name}`);
  showMenu.value = false;
}
</script>

<template>
  <div class="suspension-view">
    <NPopover v-model:show="showMenu" trigger="click" placement="left">
      <template #trigger>
        <NButton type="primary" circle size="large" class="suspension-btn">
          <template #icon>
            <NIcon :component="AddOutline" :size="24" aria-hidden="true" />
          </template>
        </NButton>
      </template>

      <div class="suspension-menu">
        <div
          v-for="item in menuItems"
          :key="item.id"
          class="menu-item"
          role="button"
          tabindex="0"
          @click="handleMenuClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon :component="item.icon" :size="20" aria-hidden="true" />
          <span>{{ item.name }}</span>
        </div>
      </div>
    </NPopover>
  </div>
</template>

<style scoped>
.suspension-view {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 1000;
}

.suspension-btn {
  box-shadow: 0 4px 12px rgba(0, 136, 254, 0.4);
}

.suspension-menu {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
  min-width: 120px;
}

.menu-item:hover {
  background: var(--hover-bg-color);
}
</style>
