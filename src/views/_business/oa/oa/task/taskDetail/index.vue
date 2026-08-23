<script setup lang="ts">
/**
 * 任务详情页面
 * @author chenweihua
 * @description 任务详情独立页面路由
 */
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import TaskDetailModal from '../TaskDetailModal.vue';

const route = useRoute();
const router = useRouter();

const taskId = computed(() => route.params.id as string);
const showModal = computed({
  get: () => true,
  set: (val: boolean) => {
    if (!val) {
      router.back();
    }
  }
});

function handleRefresh() {
  // 刷新列表
}
</script>

<template>
  <div class="task-detail-page">
    <TaskDetailModal
      v-model:show="showModal"
      :task-id="taskId"
      @refresh="handleRefresh"
    />
  </div>
</template>

<style scoped>
.task-detail-page {
  height: 100%;
  background: #f5f5f5;
}
</style>
