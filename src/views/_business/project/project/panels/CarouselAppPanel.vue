<script setup lang="ts">
/**
 * 轮播应用面板组件
 * j前端参考: CarouselAppPanel.vue
 *
 * 功能说明：
 * 1. 应用轮播展示
 */
import { onMounted, ref } from 'vue';
import { NCard, NGi, NGrid, NIcon, useMessage } from 'naive-ui';
import PanelContainer from '../components/PanelContainer.vue';

const message = useMessage();

const apps = ref([
  { id: '1', name: '审批', icon: 'i-ant-design:audit-outlined', color: '#0088fe' },
  { id: '2', name: '考勤', icon: 'i-ant-design:schedule-outlined', color: '#18a058' },
  { id: '3', name: '项目', icon: 'i-ant-design:project-outlined', color: '#f0a020' },
  { id: '4', name: '文档', icon: 'i-ant-design:file-text-outlined', color: '#7c3aed' }
]);

function handleClick(app: (typeof apps.value)[0]) {
  message.info(`打开应用: ${app.name}`);
}

function handleRefresh() {
  message.success('刷新成功');
}
</script>

<template>
  <div class="carousel-app-panel">
    <NCard :bordered="false" :body-style="{ padding: '16px' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">应用中心</span>
        </div>
      </template>

      <NGrid :cols="4" :x-gap="12" :y-gap="12">
        <NGi v-for="app in apps" :key="app.id">
          <div
            class="app-item"
            :style="{ '--app-color': app.color }"
            role="button"
            tabindex="0"
            @click="handleClick(app)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="app-icon">
              <i :class="app.icon" :style="{ color: app.color }"></i>
            </div>
            <div class="app-name">{{ app.name }}</div>
          </div>
        </NGi>
      </NGrid>
    </NCard>
  </div>
</template>

<style scoped>
.carousel-app-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 8px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.app-item:hover {
  background: var(--fill-3);
  transform: scale(1.05);
}

.app-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
}

.app-name {
  font-size: 12px;
  color: var(--text-1);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
