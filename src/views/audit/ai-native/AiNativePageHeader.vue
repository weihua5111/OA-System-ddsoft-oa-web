<script setup lang="ts">
/**
 * 20261228 任务 D：AI 原生路由页头部（标题 / AI 原生徽标 / 分组域标签 / 返回工作台）。
 * 纯展示组件，数据全部来自 A 交付的 RoutePageDescriptor。
 */
import { computed } from 'vue';
import WsIcon from '../workspace/WsIcon.vue';
import type { RoutePageDescriptor } from './route-pages';
import { PAGE_COPY, type AiPageLocale } from './page-shell';

const props = defineProps<{
  descriptor: RoutePageDescriptor;
  locale: AiPageLocale;
  displayTitle: string;
}>();

const emit = defineEmits<{
  (e: 'back'): void;
}>();

const copy = computed(() => PAGE_COPY[props.locale]);
const domainLabel = computed(
  () => copy.value.domainLabels[props.descriptor.domain] ?? props.descriptor.domain
);
const showCategory = computed(() => Boolean(props.descriptor.category));
const showGroup = computed(() => Boolean(props.descriptor.group));
</script>

<template>
  <header class="anp-header">
    <div class="anp-header__main">
      <div class="anp-header__title-row">
        <h1 class="anp-header__title" data-testid="ai-native-page-title">
          {{ displayTitle }}
        </h1>
        <span class="anp-badge" data-testid="ai-native-page-badge">
          <WsIcon name="sparkles" :size="13" />
          {{ copy.aiNativeBadge }}
        </span>
      </div>
      <div class="anp-header__meta">
        <span v-if="showCategory" class="anp-tag anp-tag--primary">{{ descriptor.category }}</span>
        <span v-if="showGroup" class="anp-tag">{{ descriptor.group }}</span>
        <span class="anp-tag anp-tag--domain">
          {{ copy.domainLabel }}：{{ domainLabel }}
        </span>
        <code class="anp-header__path" :title="descriptor.fullPath">{{ descriptor.fullPath }}</code>
      </div>
    </div>
    <button
      type="button"
      class="anp-header__back"
      data-testid="ai-native-page-back-workspace"
      @click="emit('back')"
    >
      <WsIcon name="chevron-left" :size="14" />
      <span>{{ copy.backWorkspace }}</span>
    </button>
  </header>
</template>

<style scoped>
.anp-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 12px;
  background: var(--pv-surface, #fff);
  box-sizing: border-box;
}
.anp-header__main {
  flex: 1 1 auto;
  min-width: 0;
}
.anp-header__title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.anp-header__title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.4;
  color: var(--pv-text, #0f172a);
  word-break: break-word;
}
.anp-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  color: var(--pv-primary, #2563eb);
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 10%, var(--pv-surface, #fff));
  border: 1px solid color-mix(in srgb, var(--pv-primary, #2563eb) 22%, var(--pv-border, #e3e8f0));
}
.anp-header__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
  min-width: 0;
}
.anp-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--pv-text-secondary, #64748b);
  background: var(--pv-fill, #f1f5f9);
  border: 1px solid var(--pv-border-soft, #e3e8f0);
  white-space: nowrap;
}
.anp-tag--primary {
  color: var(--pv-primary, #2563eb);
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 8%, var(--pv-surface, #fff));
  border-color: color-mix(in srgb, var(--pv-primary, #2563eb) 20%, var(--pv-border, #e3e8f0));
}
.anp-tag--domain {
  color: var(--pv-text-secondary, #475569);
}
.anp-header__path {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-text-secondary, #94a3b8);
}
.anp-header__back {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--pv-border, #cbd5e1);
  background: var(--pv-surface, #fff);
  color: var(--pv-text-secondary, #475569);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.anp-header__back:hover {
  border-color: var(--pv-primary, #2563eb);
  color: var(--pv-primary, #2563eb);
}
@media (max-width: 767px) {
  .anp-header {
    flex-direction: column;
    padding: 12px 16px;
  }
  .anp-header__back {
    align-self: flex-start;
  }
}
html.dark .anp-header__title {
  color: var(--pv-text, #e2e8f0);
}
</style>
