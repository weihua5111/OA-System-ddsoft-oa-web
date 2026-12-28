<script setup lang="ts">
/**
 * 视口切换（1440 / 768 / 390）：影响并排对比右侧生成页预览的画布宽度。
 * 20261228-chenweihua STUDIO-FE-09
 */
const props = defineProps<{
  modelValue: number;
  options: number[];
  disabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: number): void;
}>();

function labelOf(width: number): string {
  if (width >= 1280) return '桌面';
  if (width >= 700) return '平板';
  return '手机';
}
</script>

<template>
  <div class="vp-switch" role="group" aria-label="预览视口宽度" data-role="viewport-switch">
    <span class="vp-switch__label">视口</span>
    <button
      v-for="option in props.options"
      :key="option"
      type="button"
      class="vp-switch__btn"
      :class="{ 'is-active': props.modelValue === option }"
      :disabled="props.disabled"
      :aria-pressed="props.modelValue === option"
      :aria-label="`切换到 ${option} 像素视口（${labelOf(option)}）`"
      :data-role="`viewport-option-${option}`"
      @click="emit('update:modelValue', option)"
    >
      {{ option }} · {{ labelOf(option) }}
    </button>
  </div>
</template>

<style scoped>
.vp-switch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.vp-switch__label {
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
}
.vp-switch__btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 11px;
  cursor: pointer;
}
.vp-switch__btn.is-active {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
  font-weight: 600;
}
.vp-switch__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
