<script setup lang="ts">
import { defineAsyncComponent } from 'vue';
defineOptions({ name: 'MonitorSnailjob' });

const SnailJobList = defineAsyncComponent(() => import('./components/SnailJobList.vue'));
const SnailJobLog = defineAsyncComponent(() => import('./components/SnailJobLog.vue'));
</script>

<template>
  <n-tabs type="line">
    <n-tab-pane name="task" tab="任务管理">
      <SnailJobList />
    </n-tab-pane>
    <n-tab-pane name="log" tab="执行日志">
      <SnailJobLog />
    </n-tab-pane>
  </n-tabs>
</template>
