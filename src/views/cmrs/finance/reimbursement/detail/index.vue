<script setup lang="ts">
/**
 * 报销单详情（结构级 1:1 对齐原型《报销单详情》的 6 个状态变体）
 *
 * 20261027-chenweihua：与回款单详情同一套骨架，实现在 {@link CrmFinanceDocDetailPage}，
 * 本页只把路由上的单据 id 传进去。
 */
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import CrmFinanceDocDetailPage from '@/views/cmrs/finance/components/CrmFinanceDocDetailPage.vue';

defineOptions({ name: 'CrmFinanceReimbursementDetail' });

const route = useRoute();

/** 单据 id：列表页用 query.id 带过来 */
const docId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});
</script>

<template>
  <CrmFinanceDocDetailPage doc-type="reimbursement" :doc-id="docId" />
</template>
