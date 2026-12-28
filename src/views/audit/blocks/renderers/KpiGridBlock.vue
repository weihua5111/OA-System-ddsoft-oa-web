<script setup lang="ts">
// 20261227-chenweihua：W4 kpiGrid 块 —— 核心指标卡片网格。
// 数字原样插值（null 显示 —），来源引用始终可见（小字 + title 口径）；不自行重算指标。
import { computed, ref } from 'vue';
import type { AuditBlockAction, BlockEmitPayload, KpiGridBlock, KpiGridItem } from '../types';
import { type BlockLocale, getBlockMessages } from '../i18n';
import { formatKpiTitle, formatKpiValue, sourceRefCaliber, sourceRefText } from '../block-utils';
import { preserveFocusAfterAction } from '../focus-utils';

const props = withDefaults(
  defineProps<{
    block: KpiGridBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const emit = defineEmits<{
  (e: 'block-action', payload: BlockEmitPayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const rootRef = ref<HTMLElement | null>(null);
const items = computed<KpiGridItem[]>(() => props.block.data?.items ?? []);

function toneClass(tone?: KpiGridItem['tone']): string {
  return tone ? `ab-tone-${tone}` : 'ab-tone-default';
}

async function openSource(item: KpiGridItem, event: MouseEvent): Promise<void> {
  const route = item.sourceRef?.route;
  if (!route || !props.interactive) return;
  const trigger = event.currentTarget as HTMLElement | null;
  const action: AuditBlockAction = {
    id: `kpi-source-${item.key}`,
    label: messages.value.block.drill,
    kind: 'ROUTE',
    route
  };
  emit('block-action', { blockId: props.block.id, action });
  await preserveFocusAfterAction(trigger, rootRef.value);
}
</script>

<template>
  <div ref="rootRef" class="ab-block-body ab-kpi-grid-block">
    <div v-if="items.length" class="ab-kpi-grid" role="list" :aria-label="block.title || messages.block.source">
      <article
        v-for="item in items"
        :key="item.key"
        class="ab-kpi-card"
        :class="toneClass(item.tone)"
        role="listitem"
        :data-kpi-key="item.key"
      >
        <div class="ab-kpi-label">{{ item.label }}</div>
        <div class="ab-kpi-value-row">
          <span class="ab-kpi-value" :title="formatKpiTitle(item.value, locale)">{{ formatKpiValue(item.value) }}</span>
          <span v-if="item.unit" class="ab-kpi-unit">{{ item.unit }}</span>
        </div>
        <div v-if="item.hint" class="ab-kpi-hint">{{ item.hint }}</div>
        <div
          class="ab-kpi-source"
          :title="item.sourceRef ? sourceRefCaliber(item.sourceRef, locale) : messages.block.sourceMissing"
        >
          <p class="ab-kpi-source-text">
            {{ messages.block.source }}：{{ item.sourceRef ? sourceRefText(item.sourceRef, locale) : messages.block.sourceMissing }}
          </p>
          <button
            v-if="item.sourceRef?.route && interactive"
            type="button"
            class="ab-btn ab-btn-sm ab-kpi-source-btn"
            :aria-label="`${messages.block.drill}：${item.label}`"
            @click="openSource(item, $event)"
          >
            {{ messages.block.drill }}
          </button>
        </div>
      </article>
    </div>
    <div v-else class="ab-empty-inline" role="status">{{ messages.block.noData }}</div>
  </div>
</template>

<style scoped>
.ab-kpi-grid-block {
  min-width: 0;
}
</style>
