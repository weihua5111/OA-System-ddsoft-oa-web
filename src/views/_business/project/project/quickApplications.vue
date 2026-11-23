<script setup lang="ts">
/**
 * 快捷应用视图
 * j前端参考: quickApplications.vue
 *
 * 功能说明：
 * 1. 快捷应用图标列表
 * 2. 常用功能快速入口
 */
import { ref } from 'vue';
import { NButton, NCard, NGi, NGrid, NIcon, useMessage } from 'naive-ui';
import {
  CalendarOutline,
  CameraOutline,
  CloudUploadOutline,
  ColorPaletteOutline,
  ConstructOutline,
  DocumentTextOutline,
  PeopleOutline,
  SettingsOutline
} from '@vicons/ionicons5';

const message = useMessage();

interface QuickApp {
  id: string;
  name: string;
  icon: object;
  color: string;
  url: string;
}

const quickApps = ref<QuickApp[]>([
  { id: '1', name: '审批流程', icon: DocumentTextOutline, color: '#0088fe', url: '/workflow' },
  { id: '2', name: '日程管理', icon: CalendarOutline, color: '#18a058', url: '/calendar' },
  { id: '3', name: '项目管理', icon: ConstructOutline, color: '#f0a020', url: '/project' },
  { id: '4', name: '团队协作', icon: PeopleOutline, color: '#7c3aed', url: '/team' },
  { id: '5', name: '拍照签到', icon: CameraOutline, color: '#d03050', url: '/checkin/camera' },
  { id: '6', name: '灵感笔记', icon: ColorPaletteOutline, color: '#00c4ff', url: '/notes' },
  { id: '7', name: '云盘', icon: CloudUploadOutline, color: '#909399', url: '/drive' },
  { id: '8', name: '系统设置', icon: SettingsOutline, color: '#666', url: '/settings' }
]);

function handleClick(app: QuickApp) {
  message.info(`打开应用: ${app.name}`);
  window.open(app.url, '_blank');
}
</script>

<template>
  <div class="quick-applications-view">
    <NCard title="快捷应用" :bordered="false" style="border-radius: 8px">
      <NGrid :cols="4" :x-gap="16" :y-gap="16">
        <NGi v-for="app in quickApps" :key="app.id">
          <div
            class="quick-app-item"
            :style="{ '--app-color': app.color }"
            role="button"
            tabindex="0"
            @click="handleClick(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="app-icon">
              <NIcon :component="app.icon" :size="28" aria-hidden="true" />
            </div>
            <div class="app-name">{{ app.name }}</div>
          </div>
        </NGi>
      </NGrid>
    </NCard>
  </div>
</template>

<style scoped>
.quick-applications-view {
  padding: 16px;
}

.quick-app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 24px 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.quick-app-item:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  background: rgb(var(--container-bg-color));
}

.app-icon {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--app-color);
  border-radius: 16px;
  color: #fff;
}

.app-name {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
}
</style>
