<script setup lang="ts">
/**
 * 轮播图应用视图
 * j前端参考: carouseApp.vue
 * 
 * 功能说明：
 * 1. 应用轮播视图
 */
import { ref, onMounted } from 'vue';
import { NCard, NGrid, NGi, NIcon, useMessage } from 'naive-ui';

import PanelContainer from './components/PanelContainer.vue';
import CarouselAppPanel from '../panels/CarouselAppPanel.vue';

const message = useMessage();

onMounted(() => {
  // 加载数据
});
</script>

<template>
  <div class="carouse-app-view">
    <NCard title="应用中心" :bordered="false" style="border-radius: 8px;">
      <CarouselAppPanel />
    </NCard>
  </div>
</template>

<style scoped>
.carouse-app-view {
  padding: 16px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
