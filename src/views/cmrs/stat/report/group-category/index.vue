<script setup lang="ts">
/**
 * 报表页：group-category
 *
 * 20261027-chenweihua：所有报表页共用 `CrmReportPage` + `registry.ts` 定义表，
 * 这里只是一层薄壳（提供 report key），页面结构（筛选行 / 统计条 / 表格 / 分页）由定义表决定。
 */
import CrmReportPage from '@/views/cmrs/stat/report/CrmReportPage.vue';

defineOptions({ name: 'CrmStatReportGroupCategory' });
</script>

<template>
  <CrmReportPage report-key="group-category" />
</template>
