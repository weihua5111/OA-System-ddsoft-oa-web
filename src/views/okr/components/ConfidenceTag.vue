<script setup lang="ts">
/**
 * OKR 信心度标签
 * 20261010-chenweihua:尾部固定挂「不参与评分」说明（v3.1 §M4）——
 * 业务方最常见的误解就是把信心度当扣分依据，文案必须每处可见。
 */
import { computed } from 'vue';
import { CONFIDENCE_NO_PENALTY_HINT, confidenceColor, confidenceLabel } from '@/views/okr/utils/confidence';

const props = withDefaults(
  defineProps<{
    /** 信心度枚举值 */
    confidence: string;
    /** 标签尺寸 */
    size?: 'tiny' | 'small' | 'medium';
    /** 是否显示「不参与评分」说明 */
    showHint?: boolean;
  }>(),
  { size: 'small', showHint: true }
);

const label = computed(() => confidenceLabel(props.confidence));
const color = computed(() => confidenceColor(props.confidence));
</script>

<template>
  <span class="okr-confidence-tag" :class="`okr-confidence-tag--${size}`">
    <i class="okr-confidence-tag__dot" :style="{ background: color }" />
    <span class="okr-confidence-tag__text" :style="{ color }">{{ label }}</span>
    <NPopover v-if="showHint" trigger="hover">
      <template #trigger>
        <span class="okr-confidence-tag__hint" aria-label="信心度说明">?</span>
      </template>
      {{ CONFIDENCE_NO_PENALTY_HINT }}
    </NPopover>
  </span>
</template>

<style scoped>
.okr-confidence-tag {
  display: inline-flex;
  align-items: center;
  gap: var(--okr-space-inline);
  background: var(--okr-surface-muted);
  border-radius: var(--okr-radius-badge);
  font-family: var(--okr-font-family);
  font-weight: 500;
}

.okr-confidence-tag--tiny {
  padding: 1px 6px;
  font-size: 11px;
}

.okr-confidence-tag--small {
  padding: 2px 8px;
  font-size: 12px;
  line-height: 18px;
}

.okr-confidence-tag--medium {
  padding: 4px 10px;
  font-size: 13px;
  line-height: 20px;
}

.okr-confidence-tag__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.okr-confidence-tag__hint {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1px solid var(--okr-border-strong);
  color: var(--okr-text-tertiary);
  font-size: 10px;
  cursor: help;
}
</style>
