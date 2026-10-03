<script setup lang="ts">
/**
 * 流程发起 - 圆形分类样式（统一表格视图）
 * 之前是圆形分类视觉；现统一改为与其它 one-start* 页面相同的表格。
 * 表格实际定义在 components/ServiceMattersTable.vue。
 */
import { defineOptions } from 'vue';
import ServiceMattersTable from './components/ServiceMattersTable.vue';

defineOptions({ name: 'WorkflowProcessOneStart2' });
</script>

<template>
  <ServiceMattersTable mode="circle" title="新建流程-圆形分类" />
</template>
