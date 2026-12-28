<script setup lang="ts">
/**
 * 20261228-R4 D-WB-04：异步业务块渲染器加载中的骨架占位，避免高负载下数秒空白。
 * 仅做视觉占位，不承载业务数据；与 BlockLoadError 配套作为 defineAsyncComponent 的 loadingComponent。
 */
import { computed } from 'vue';
import { useAuditI18n } from '../locales';

defineProps<{ blockType?: string }>();
const { locale } = useAuditI18n();

const text = computed(() =>
  locale.value === 'en-US' ? 'Rendering block…' : '正在渲染块…'
);
</script>

<template>
  <div class="block-loading" role="status" aria-live="polite" data-testid="block-renderer-loading">
    <div class="block-loading__head">
      <span class="block-loading__spinner" aria-hidden="true" />
      <span class="block-loading__text">{{ text }}</span>
      <span v-if="blockType" class="block-loading__type">{{ blockType }}</span>
    </div>
    <div class="block-loading__skeleton" aria-hidden="true">
      <span class="block-loading__bar block-loading__bar--lg" />
      <span class="block-loading__bar" />
      <span class="block-loading__bar block-loading__bar--sm" />
    </div>
  </div>
</template>

<style scoped>
.block-loading {
  padding: 14px;
  border-radius: 10px;
  border: 1px solid var(--pv-border-soft, #e3e8f0);
  background: var(--pv-surface, #fff);
}
.block-loading__head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-muted, #94a3b8);
}
.block-loading__spinner {
  width: 13px;
  height: 13px;
  border-radius: 50%;
  border: 2px solid var(--pv-border, #dbe3ee);
  border-top-color: var(--pv-primary, #2563eb);
  animation: block-loading-spin 0.8s linear infinite;
}
.block-loading__type {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
  opacity: 0.8;
}
.block-loading__skeleton {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.block-loading__bar {
  height: 10px;
  border-radius: 6px;
  background: linear-gradient(90deg, var(--pv-fill, #eef2f7) 25%, var(--pv-border-soft, #e2e8f0) 37%, var(--pv-fill, #eef2f7) 63%);
  background-size: 400% 100%;
  animation: block-loading-shimmer 1.3s ease infinite;
}
.block-loading__bar--lg {
  width: 92%;
  height: 14px;
}
.block-loading__bar--sm {
  width: 58%;
}
@keyframes block-loading-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes block-loading-shimmer {
  0% {
    background-position: 100% 0;
  }
  100% {
    background-position: 0 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .block-loading__spinner,
  .block-loading__bar {
    animation: none;
  }
}
</style>
