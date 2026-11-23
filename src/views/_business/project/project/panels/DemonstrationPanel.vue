<script setup lang="ts">
/**
 * 演示面板组件
 * j前端参考: demonstration.vue
 *
 * 功能说明：
 * 1. 演示/展示内容面板
 * 2. 支持图表、统计数据等展示
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NSpin, useMessage } from 'naive-ui';
import { PlayOutline } from '@vicons/ionicons5';
import PanelContainer from '../components/PanelContainer.vue';

const message = useMessage();

const loading = ref(false);

/**
 * 开始演示
 */
function handleStartDemo() {
  message.info('演示功能开发中');
}

/**
 * 刷新
 */
function handleRefresh() {
  // 重新加载数据
}

onMounted(() => {
  // 加载演示数据
});
</script>

<template>
  <div class="demonstration-panel">
    <NCard :bordered="false" :body-style="{ padding: '16px' }" style="border-radius: 8px; min-height: 300px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">数据演示</span>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="demo-content">
          <div class="demo-placeholder">
            <NIcon :component="PlayOutline" :size="64" class="demo-icon" aria-hidden="true" />
            <div class="demo-text">点击开始演示</div>
            <NButton type="primary" @click="handleStartDemo">开始演示</NButton>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.demonstration-panel {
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

.demo-content {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}

.demo-placeholder {
  text-align: center;
}

.demo-icon {
  color: #d0d5dd;
  margin-bottom: 16px;
}

.demo-text {
  color: var(--text-3);
  font-size: 14px;
  margin-bottom: 16px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
