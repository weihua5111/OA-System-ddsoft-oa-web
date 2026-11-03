<script setup lang="ts">
/**
 * CRM 分析页筛选行外壳
 *
 * 20261027-chenweihua：客户属性分析 / 销售漏斗分析 / 销售预测分析 / 客户成交率分析 /
 * 业务综合统计 / 业务增长统计这六张原型的筛选行是同一个骨架 ——
 * 「若干个筛选位 + 查询 + 重置」，只有筛选位本身不同。
 * 把外壳抽出来，六张页面的按钮位置、间距、换行行为就完全一致；
 * 否则每张页各写一遍 flex 容器，改一次间距要改六处。
 */
interface Props {
  /** 查询中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), { loading: false });

const emit = defineEmits<{
  search: [];
  reset: [];
}>();
</script>

<template>
  <div class="crm-analysis-filter crm-filter-row">
    <slot />
    <NButton type="primary" :loading="props.loading" @click="emit('search')">查询</NButton>
    <NButton @click="emit('reset')">重置</NButton>
    <slot name="extra" />
  </div>
</template>

<style scoped>
.crm-analysis-filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
</style>
