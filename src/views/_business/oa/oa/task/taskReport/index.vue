<script setup lang="ts">
/**
 * 任务汇报页面
 * @author chenweihua
 * @description 任务汇报独立页面路由
 */
import TaskReport from '../components/TaskReport.vue';
import { ref, computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();

const taskId = computed(() => route.query.taskId as string || '');
const showCreateModal = ref(false);

function handleCreate() {
  showCreateModal.value = true;
}

function handleRefresh() {
  // 刷新列表
}
</script>

<template>
  <div class="task-report-page">
    <TaskReport
      :task-id="taskId"
      @refresh="handleRefresh"
    />
  </div>
</template>

<style scoped>
.task-report-page {
  height: 100%;
  padding: 16px;
  background: #f5f5f5;
}
</style>
