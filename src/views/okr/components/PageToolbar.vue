<script setup lang="ts">
/**
 * OKR 统一筛选条容器
 * 20261104-chenweihua:搜索框 / 下拉 / 按钮等筛选控件散落排列时间距不一致，
 * 用 flex + gap 统一收敛，调用方只需在默认插槽里放控件即可。
 */
</script>

<template>
  <div class="okr-page-toolbar">
    <slot />
  </div>
</template>

<style scoped>
.okr-page-toolbar {
  display: flex;
  align-items: center;
  gap: var(--okr-space-gap);
  flex-wrap: wrap;
}
</style>
