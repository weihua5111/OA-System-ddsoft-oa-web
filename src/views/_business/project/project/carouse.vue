<script setup lang="ts">
/**
 * 轮播视图
 * j前端参考: carouse.vue
 * 
 * 功能说明：
 * 1. 轮播展示
 */
import { ref, onMounted } from 'vue';
import { NCard, NIcon, useMessage } from 'naive-ui';

import CarouselPanel from '../panels/CarouselPanel.vue';

const message = useMessage();

onMounted(() => {
  // 加载数据
});
</script>

<template>
  <div class="carouse-view">
    <NCard title="轮播图" :bordered="false" style="border-radius: 8px;">
      <CarouselPanel />
    </NCard>
  </div>
</template>

<style scoped>
.carouse-view {
  padding: 16px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
