<script setup lang="ts">
/**
 * 完成历史页面
 * @author chenweihua
 * @description 完成历史独立页面路由
 */
import CompletionHistory from '../CompletionHistory.vue';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();

const taskId = computed(() => route.params.taskId as string);

function handleBack() {
  router.back();
}

function handleRefresh() {
  // 刷新列表
}
</script>

<template>
  <div class="task-history-page">
    <CompletionHistory
      :task-id="taskId"
      @refresh="handleRefresh"
    />
  </div>
</template>

<style scoped>
.task-history-page {
  height: 100%;
  padding: 16px;
  background: #f5f5f5;
}
</style>
