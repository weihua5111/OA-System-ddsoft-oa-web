<script setup lang="ts">
/**
 * OKR 统一页头
 * 20261104-chenweihua:替代各页面手写的 <header> + h1 + desc 结构，
 * 右侧操作区走默认插槽，搜索框/新建按钮等操作组件由调用方自行排列。
 */
withDefaults(
  defineProps<{
    /** 页面标题 */
    title: string;
    /** 标题下方的说明文字 */
    description?: string;
  }>(),
  { description: '' }
);
</script>

<template>
  <header class="okr-page-header">
    <div class="okr-page-header__titles">
      <h1 class="okr-page-header__title">{{ title }}</h1>
      <p v-if="description" class="okr-page-header__desc">{{ description }}</p>
    </div>
    <div class="okr-page-header__extra">
      <slot />
    </div>
  </header>
</template>

<style scoped>
.okr-page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--okr-space-gap);
}

.okr-page-header__titles {
  min-width: 0;
}

.okr-page-header__title {
  margin: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
  font-family: var(--okr-font-family);
}

.okr-page-header__desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--okr-text-tertiary);
}

.okr-page-header__extra {
  flex-shrink: 0;
}

@media (max-width: 768px) {
  .okr-page-header {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
