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
    /**
     * 20261107-chenweihua：紧凑单行模式。
     * 总览看板右侧是两个筛选器 + 一个按钮，与左侧标题叠成两行会让首屏少掉一整块内容区高度；
     * 单行模式下标题、说明、操作区同一水平线排布。其余页面不传，保持原有上下结构。
     */
    inline?: boolean;
  }>(),
  { description: '', inline: false }
);
</script>

<template>
  <header class="okr-page-header" :class="{ 'okr-page-header--inline': inline }">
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

/* 单行模式：标题、说明、操作区同排；说明过长时省略，避免把筛选器挤出屏幕 */
.okr-page-header--inline {
  align-items: center;
}

.okr-page-header--inline .okr-page-header__titles {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: var(--okr-space-inline);
}

.okr-page-header--inline .okr-page-header__title {
  flex-shrink: 0;
}

.okr-page-header--inline .okr-page-header__desc {
  margin: 0;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 768px) {
  .okr-page-header {
    flex-direction: column;
    align-items: stretch;
  }

  /* 窄屏放不下「说明 + 筛选器」一行：说明换行展示，不截断信息 */
  .okr-page-header--inline .okr-page-header__titles {
    flex-wrap: wrap;
  }

  .okr-page-header--inline .okr-page-header__desc {
    white-space: normal;
  }
}
</style>
