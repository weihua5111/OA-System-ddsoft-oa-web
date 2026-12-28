<script setup lang="ts">
// 20261227-chenweihua：W4 riskList 块 —— 风险识别列表（等级徽标 + 证据 + 建议 + 来源）。
import { computed } from 'vue';
import type { AuditBlockAction, BlockEmitPayload, RiskListBlock, RiskListItem } from '../types';
import { type BlockLocale, getBlockMessages } from '../i18n';
import { riskLevelMeta, sourceRefCaliber, sourceRefText } from '../block-utils';

const props = withDefaults(
  defineProps<{
    block: RiskListBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const emit = defineEmits<{
  (e: 'block-action', payload: BlockEmitPayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const items = computed<RiskListItem[]>(() => props.block.data?.items ?? []);

function levelMeta(level: RiskListItem['level']): { label: string; tone: string } {
  return riskLevelMeta(level, props.locale);
}

function openSource(item: RiskListItem): void {
  const route = item.sourceRef?.route;
  if (!route || !props.interactive) return;
  const action: AuditBlockAction = {
    id: `risk-source-${item.sourceRef?.id || item.title}`,
    label: messages.value.block.drill,
    kind: 'ROUTE',
    route
  };
  emit('block-action', { blockId: props.block.id, action });
}
</script>

<template>
  <div class="ab-block-body ab-risk-list-block">
    <ol v-if="items.length" class="ab-risk-list">
      <li
        v-for="(item, index) in items"
        :key="`${item.sourceRef?.id || index}-${index}`"
        class="ab-risk-item"
        :class="`is-${levelMeta(item.level).tone}`"
        :data-risk-level="item.level"
      >
        <div class="ab-risk-head">
          <span class="ab-badge" :class="`is-${levelMeta(item.level).tone}`" :data-level="item.level">
            {{ levelMeta(item.level).label }}
          </span>
          <span class="ab-risk-title">{{ item.title }}</span>
        </div>
        <p class="ab-risk-line">
          <span class="ab-line-label">{{ locale === 'zh-CN' ? '证据' : 'Evidence' }}：</span>{{ item.evidence }}
        </p>
        <p class="ab-risk-line">
          <span class="ab-line-label">{{ locale === 'zh-CN' ? '建议' : 'Suggestion' }}：</span>{{ item.suggestion }}
        </p>
        <div
          class="ab-kpi-source"
          :title="item.sourceRef ? sourceRefCaliber(item.sourceRef, locale) : messages.block.sourceMissing"
        >
          <span>
            {{ messages.block.source }}：{{ item.sourceRef ? sourceRefText(item.sourceRef, locale) : messages.block.sourceMissing }}
          </span>
          <button
            v-if="item.sourceRef?.route && interactive"
            type="button"
            class="ab-btn ab-btn-sm"
            :aria-label="`${messages.block.drill}：${item.title}`"
            @click="openSource(item)"
          >
            {{ messages.block.drill }}
          </button>
        </div>
      </li>
    </ol>
    <div v-else class="ab-empty-inline" role="status">{{ messages.block.noData }}</div>
  </div>
</template>

<style scoped>
.ab-risk-list-block {
  min-width: 0;
}
</style>
