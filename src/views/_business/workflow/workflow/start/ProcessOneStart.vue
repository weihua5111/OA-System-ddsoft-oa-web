<script setup lang="ts">
/**
 * 办事服务台 - 入口页（统一表格视图）
 * 表格实际定义在 components/ServiceMattersTable.vue，本页只负责挂载组件。
 * 同一个组件也用于：
 *   - /workflow/workflow/one-start1
 *   - /workflow/workflow/one-start2
 *   - /workflow/workflow/one-start3
 *   - /workflow/workflow/one-start5
 */
import { defineOptions } from 'vue';
import ServiceMattersTable from './components/ServiceMattersTable.vue';

defineOptions({ name: 'WorkflowProcessOneStart' });
</script>

<template>
  <ServiceMattersTable />
</template>
