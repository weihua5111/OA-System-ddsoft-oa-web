<script setup lang="ts">
/**
 * OKR 区块卡片（全模块统一样式基底）
 * 20261010-chenweihua:13 个页面都靠它保证圆角/边框/阴影一致，
 * 页面里就不必各写一遍样式，散落的硬编码 hex 也就无处藏身。
 */
withDefaults(
  defineProps<{
    /** 区块标题 */
    title?: string;
    /** 标题下方的副标题/ 说明 */
    subtitle?: string;
    /** 去除内边距（图表类需要贴边时用） */
    flush?: boolean;
    /** 是否显示加载骨架 */
    loading?: boolean;
  }>(),
  { title: '', subtitle: '', flush: false, loading: false }
);
</script>

<template>
  <section class="okr-section-card">
    <header v-if="title || $slots.extra" class="okr-section-card__header">
      <div class="okr-section-card__titles">
        <h3 class="okr-section-card__title">{{ title }}</h3>
        <p v-if="subtitle" class="okr-section-card__subtitle">{{ subtitle }}</p>
      </div>
      <div class="okr-section-card__extra">
        <slot name="extra" />
      </div>
    </header>
    <div class="okr-section-card__body" :class="{ 'okr-section-card__body--flush': flush }">
      <NSkeleton v-if="loading" :repeat="4" />
      <slot v-else />
    </div>
    <footer v-if="$slots.footer" class="okr-section-card__footer">
      <slot name="footer" />
    </footer>
  </section>
</template>

<style scoped>
.okr-section-card {
  background: var(--okr-surface);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
  box-shadow: var(--okr-shadow-card);
  transition: border-color 0.2s ease;
}

.okr-section-card:hover {
  border-color: var(--okr-border-strong);
}

.okr-section-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--okr-space-gap);
  padding: var(--okr-space-card) var(--okr-space-card) 0;
}

.okr-section-card__titles {
  min-width: 0;
}

.okr-section-card__title {
  margin: 0;
  font-size: var(--okr-font-section-title-size);
  line-height: var(--okr-font-section-title-line);
  font-weight: var(--okr-font-section-title-weight);
  color: var(--okr-text);
}

.okr-section-card__subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: var(--okr-text-tertiary);
}

.okr-section-card__extra {
  flex-shrink: 0;
}

.okr-section-card__body {
  padding: var(--okr-space-card);
}

.okr-section-card__body--flush {
  padding: 0;
}

.okr-section-card__footer {
  padding: 0 var(--okr-space-card) var(--okr-space-card);
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
