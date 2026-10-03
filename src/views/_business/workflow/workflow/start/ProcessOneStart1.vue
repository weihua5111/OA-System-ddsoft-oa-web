<script setup lang="ts">
/**
 * 流程发起 - 时间轴样式（统一表格视图）
 * 之前是时间轴分组列表；现统一改为与其它 one-start* 页面相同的表格。
 * 表格实际定义在 components/ServiceMattersTable.vue。
 */
import { defineOptions } from 'vue';
import ServiceMattersTable from './components/ServiceMattersTable.vue';

defineOptions({ name: 'WorkflowProcessOneStart1' });
</script>

<template>
  <ServiceMattersTable mode="timeline" title="新建流程-时间轴" />
</template>
