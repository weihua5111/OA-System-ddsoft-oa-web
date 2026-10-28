<script setup lang="ts">
/**
 * 回款单详情（结构级 1:1 对齐原型《回款单详情》的 6 个状态变体）
 *
 * 20261027-chenweihua：详情页的骨架（基本信息 / 回款动态 / 审批信息 / 动作区）
 * 与退款单、报销单完全一致，所以实现在 {@link CrmFinanceDocDetailPage} 里，
 * 本页只负责把路由上的单据 id 传进去 —— 三个入口页各写一遍详情逻辑，
 * 早晚会有一页少一个字段。
 */
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import CrmFinanceDocDetailPage from '@/views/cmrs/finance/components/CrmFinanceDocDetailPage.vue';

defineOptions({ name: 'CrmFinancePaymentDetail' });

const route = useRoute();

/** 单据 id：列表页用 query.id 带过来 */
const docId = computed(() => {
  const raw = route.query.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' ? value : '';
});
</script>

<template>
  <CrmFinanceDocDetailPage doc-type="payment" :doc-id="docId" />
</template>
