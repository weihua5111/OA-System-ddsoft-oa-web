<script setup lang="ts">
/**
 * OKR 演示模式提示条
 * 20261104-chenweihua:USE_MOCK=true 期间用户需要明确知道当前是假数据，
 * 否则对接后端后残留的演示数据会被误认为真实业务数据。自包含无 props，
 * 对接后端时只需在 service/api/okr.ts 把 USE_MOCK 翻 false 后，本组件可整体移除。
 */
</script>

<template>
  <div class="okr-demo-banner">
    <span class="okr-demo-banner__icon" aria-hidden="true">ⓘ</span>
    <span class="okr-demo-banner__text">当前为演示数据模式，接口对接后自动隐藏</span>
  </div>
</template>

<style scoped>
.okr-demo-banner {
  display: flex;
  align-items: center;
  gap: var(--okr-space-inline);
  padding: 8px var(--okr-space-gap);
  background: var(--okr-warning-subtle);
  border: 1px solid var(--okr-warning);
  border-radius: var(--okr-radius-control);
  font-size: 12px;
  color: var(--okr-text-secondary);
  font-family: var(--okr-font-family);
}

.okr-demo-banner__icon {
  color: var(--okr-warning);
  font-size: 14px;
  flex-shrink: 0;
}

.okr-demo-banner__text {
  line-height: 18px;
}
</style>
