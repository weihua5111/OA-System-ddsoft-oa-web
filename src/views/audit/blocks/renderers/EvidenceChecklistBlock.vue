<script setup lang="ts">
// 20261227-chenweihua：W4 evidenceChecklist 块 —— 证据核验清单与 READY/PARTIAL/MISSING 汇总。
// data.summary 缺失时由当前 items 实时统计并明确注明（不伪造能力汇总口径）。
import { computed } from 'vue';
import type {
  AuditBlockAction,
  BlockEmitPayload,
  EvidenceCheckStatus,
  EvidenceChecklistBlock,
  EvidenceChecklistItem
} from '../types';
import { type BlockLocale, getBlockMessages } from '../i18n';
import { evidenceStatusMeta, sourceRefCaliber, sourceRefText } from '../block-utils';

const props = withDefaults(
  defineProps<{
    block: EvidenceChecklistBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const emit = defineEmits<{
  (e: 'block-action', payload: BlockEmitPayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const items = computed<EvidenceChecklistItem[]>(() => props.block.data?.items ?? []);

const statuses: EvidenceCheckStatus[] = ['READY', 'PARTIAL', 'MISSING'];

const counts = computed<Record<EvidenceCheckStatus, number>>(() => {
  const summary = props.block.data?.summary;
  if (summary && typeof summary === 'object') {
    return {
      READY: Number(summary.READY ?? 0) || 0,
      PARTIAL: Number(summary.PARTIAL ?? 0) || 0,
      MISSING: Number(summary.MISSING ?? 0) || 0
    };
  }
  const result: Record<EvidenceCheckStatus, number> = { READY: 0, PARTIAL: 0, MISSING: 0 };
  for (const item of items.value) {
    if (item.status in result) result[item.status] += 1;
  }
  return result;
});

const summaryAuto = computed(() => !props.block.data?.summary);
const totalCount = computed(() => items.value.length);
const readyPercent = computed(() =>
  totalCount.value > 0 ? Math.round((counts.value.READY / totalCount.value) * 100) : 0
);

function statusMeta(status: EvidenceCheckStatus): { label: string; tone: string } {
  return evidenceStatusMeta(status, props.locale);
}

function openObject(item: EvidenceChecklistItem): void {
  const route = item.objectRef?.route;
  if (!route || !props.interactive) return;
  const action: AuditBlockAction = {
    id: `evidence-object-${item.objectRef?.id || item.item}`,
    label: messages.value.block.drill,
    kind: 'ROUTE',
    route
  };
  emit('block-action', { blockId: props.block.id, action });
}
</script>

<template>
  <div class="ab-block-body ab-evidence-block">
    <div v-if="items.length" class="ab-evidence-summary">
      <span
        v-for="status in statuses"
        :key="status"
        class="ab-badge"
        :class="`is-${statusMeta(status).tone}`"
        :data-summary-status="status"
      >
        {{ statusMeta(status).label }}：{{ counts[status] }}
      </span>
      <span v-if="summaryAuto" class="ab-evidence-summary-note">{{ messages.block.summaryAuto }}</span>
      <span class="ab-evidence-summary-note" aria-hidden="true">
        {{ locale === 'zh-CN' ? '齐备率' : 'Ready rate' }} {{ readyPercent }}%
      </span>
    </div>

    <ul v-if="items.length" class="ab-evidence-list">
      <li
        v-for="(item, index) in items"
        :key="`${item.item}-${index}`"
        class="ab-evidence-item"
        :data-evidence-status="item.status"
      >
        <span class="ab-evidence-main">
          <span class="ab-evidence-name">{{ item.item }}</span>
          <span class="ab-evidence-source">
            {{ messages.block.source }}：{{ item.source }}
            <template v-if="item.objectRef">
              ｜<span :title="sourceRefCaliber(item.objectRef, locale)">{{ sourceRefText(item.objectRef, locale) }}</span>
            </template>
          </span>
        </span>
        <span class="ab-evidence-side">
          <span class="ab-badge" :class="`is-${statusMeta(item.status).tone}`" :data-status="item.status">
            {{ statusMeta(item.status).label }}
          </span>
          <button
            v-if="item.objectRef?.route && interactive"
            type="button"
            class="ab-btn ab-btn-sm"
            :aria-label="`${messages.block.drill}：${item.item}`"
            @click="openObject(item)"
          >
            {{ messages.block.drill }}
          </button>
        </span>
      </li>
    </ul>
    <div v-else class="ab-empty-inline" role="status">{{ messages.block.noData }}</div>
  </div>
</template>

<style scoped>
.ab-evidence-block {
  min-width: 0;
}
</style>
