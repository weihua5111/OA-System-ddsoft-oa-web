<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约子系统统一页头：图标 + 标题 + 副标题 + 右侧操作/统计插槽。
 */
import RsvIcon from './RsvIcon.vue';

withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    icon?: string;
    eyebrow?: string;
  }>(),
  { subtitle: '', icon: 'grid', eyebrow: '' }
);
</script>

<template>
  <header class="rsv-head">
    <div class="rsv-head__main">
      <span class="rsv-head__ico" aria-hidden="true">
        <RsvIcon :name="icon" :size="22" />
      </span>
      <div class="rsv-head__text">
        <span v-if="eyebrow" class="rsv-head__eyebrow">{{ eyebrow }}</span>
        <h1 class="rsv-head__title">{{ title }}</h1>
        <p v-if="subtitle" class="rsv-head__sub">{{ subtitle }}</p>
      </div>
    </div>
    <div v-if="$slots.actions" class="rsv-head__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.rsv-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.rsv-head__main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.rsv-head__ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: calc(var(--pv-radius) + 2px);
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
/* 20261228-chenweihua：眉标、标题、副标题同一行展示，不再分三行 */
.rsv-head__text {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  min-width: 0;
}
.rsv-head__eyebrow {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--pv-primary);
  text-transform: uppercase;
}
.rsv-head__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  color: var(--pv-text);
}
.rsv-head__sub {
  margin: 0;
  font-size: 12.5px;
  color: var(--pv-muted);
}
.rsv-head__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
