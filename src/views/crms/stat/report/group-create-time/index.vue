<script setup lang="ts">
/**
 * 报表页：group-create-time
 *
 * 20261027-chenweihua：所有报表页共用 `CrmReportPage` + `registry.ts` 定义表，
 * 这里只是一层薄壳（提供 report key），页面结构（筛选行 / 统计条 / 表格 / 分页）由定义表决定。
 */
import CrmReportPage from '@/views/crms/stat/report/CrmReportPage.vue';

defineOptions({ name: 'CrmStatReportGroupCreateTime' });
</script>

<template>
  <CrmReportPage report-key="group-create-time" />
</template>
