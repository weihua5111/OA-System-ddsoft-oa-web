<script setup lang="ts">
/**
 * 流程发起 - 应用样式（统一表格视图）
 * 之前是应用卡片样式；现统一改为与其它 one-start* 页面相同的表格。
 * 表格实际定义在 components/ServiceMattersTable.vue。
 */
import { defineOptions } from 'vue';
import ServiceMattersTable from './components/ServiceMattersTable.vue';

defineOptions({ name: 'WorkflowProcessOneStart5' });
</script>

<template>
  <ServiceMattersTable title="新建流程-应用样式" />
</template>
