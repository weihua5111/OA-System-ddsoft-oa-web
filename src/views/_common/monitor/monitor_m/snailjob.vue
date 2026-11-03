<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
defineOptions({ name: 'MonitorSnailjob' });

const SnailJobList = defineAsyncComponent(() => import('./snailjob/components/SnailJobList.vue'));
const SnailJobLog = defineAsyncComponent(() => import('./snailjob/components/SnailJobLog.vue'));
</script>

<template>
  <NTabs type="line">
    <NTabPane name="task" tab="任务管理">
      <SnailJobList />
    </NTabPane>
    <NTabPane name="log" tab="执行日志">
      <SnailJobLog />
    </NTabPane>
  </NTabs>
</template>
