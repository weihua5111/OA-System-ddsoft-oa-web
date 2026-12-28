<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约子系统统一空态：图标底圆 + 主副文案 + 可选操作区。
 */
import RsvIcon from './RsvIcon.vue';

withDefaults(
  defineProps<{
    icon?: string;
    title?: string;
    description?: string;
  }>(),
  { icon: 'info', title: '暂无数据', description: '' }
);
</script>

<template>
  <div class="rsv-empty">
    <span class="rsv-empty__ico" aria-hidden="true">
      <RsvIcon :name="icon" :size="24" />
    </span>
    <strong class="rsv-empty__title">{{ title }}</strong>
    <p v-if="description || $slots.description" class="rsv-empty__desc">
      <slot name="description">{{ description }}</slot>
    </p>
    <div v-if="$slots.default" class="rsv-empty__action">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.rsv-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 40px 16px;
  text-align: center;
}
.rsv-empty__ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.rsv-empty__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.rsv-empty__desc {
  margin: 0;
  max-width: 420px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.rsv-empty__action {
  margin-top: 6px;
}
</style>
