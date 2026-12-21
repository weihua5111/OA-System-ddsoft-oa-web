<script setup lang="ts">
// 20261220-chenweihua：资产详情占位区块（维修履历 / 盘点记录：数据源表尚未建）。
// 依赖：无。被依赖：ledger-detail.vue。
// 约束：不造假数据、不调不存在的接口，明确写出「数据源表尚未建（批次 2）」。
defineProps<{ title: string; desc: string }>();
</script>

<template>
  <div class="placeholder-panel">
    <NAlert type="info" :bordered="false" :title="`${title}：数据源表尚未建（批次 2）`">
      {{ desc }}
    </NAlert>
    <NEmpty :description="`${title}暂无数据源`" size="small" />
  </div>
</template>

<style scoped>
.placeholder-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0;
}
</style>
