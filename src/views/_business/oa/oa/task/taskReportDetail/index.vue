<script setup lang="ts">
/**
 * 汇报详情页面
 * @author chenweihua
 * @description 汇报详情独立页面路由
 */
import ReportDetails from '../reportDetails.vue';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();

const taskId = computed(() => route.params.taskId as string);
const reportId = computed(() => route.params.reportId as string | undefined);

function handleBack() {
  router.back();
}

function handleRefresh() {
  // 刷新列表
}
</script>

<template>
  <div class="report-detail-page">
    <ReportDetails
      :task-id="taskId"
      :report-id="reportId"
      @back="handleBack"
      @refresh="handleRefresh"
    />
  </div>
</template>

<style scoped>
.report-detail-page {
  height: 100%;
  padding: 16px;
  background: #f5f5f5;
}
</style>
