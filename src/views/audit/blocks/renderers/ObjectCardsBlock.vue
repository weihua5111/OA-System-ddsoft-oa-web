<script setup lang="ts">
// 20261227-chenweihua：W4 objectCards 块 —— 语义对象/专项卡片。
// 类型中文名来自 semantic/objects.ts（冻结契约）；点击卡片统一 emit ROUTE，由 workspace 执行跳转。
import { computed } from 'vue';
import type { AuditBlockAction, BlockEmitPayload, ObjectCardItem, ObjectCardsBlock } from '../types';
import { type BlockLocale, getBlockMessages } from '../i18n';
import { objectTypeName } from '../block-utils';

const props = withDefaults(
  defineProps<{
    block: ObjectCardsBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const emit = defineEmits<{
  (e: 'block-action', payload: BlockEmitPayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const items = computed<ObjectCardItem[]>(() => props.block.data?.items ?? []);

function openCard(item: ObjectCardItem): void {
  if (!props.interactive) return;
  const route = item.route || '';
  if (!route) return;
  const action: AuditBlockAction = {
    id: `object-card-${item.type}-${item.id}`,
    label: item.title || messages.value.block.cardOpen,
    kind: 'ROUTE',
    route
  };
  emit('block-action', { blockId: props.block.id, action });
}

function statusTone(status?: string): string {
  if (!status) return 'default';
  if (['CLOSED', 'EFFECTIVE', 'DONE', 'READY', 'APPROVED', 'EXECUTED', 'VERIFIED', 'ISSUED', 'ACTIVE'].includes(status)) {
    return 'success';
  }
  if (['EXCEPTION', 'REJECTED', 'MISSING', 'OVERDUE', 'FAILED'].includes(status)) return 'danger';
  if (['OPEN', 'PENDING', 'PARTIAL', 'IN_PROGRESS', 'ONGOING', 'REVIEWING', 'RECTIFYING'].includes(status)) {
    return 'warning';
  }
  return 'default';
}
</script>

<template>
  <div class="ab-block-body ab-object-cards-block">
    <ul v-if="items.length" class="ab-object-grid" role="list">
      <li v-for="item in items" :key="`${item.type}-${item.id}`">
        <button
          type="button"
          class="ab-object-card"
          :disabled="!interactive || !item.route"
          :aria-label="`${messages.block.cardOpen}：${item.title}`"
          :data-object-type="item.type"
          :data-object-id="item.id"
          @click="openCard(item)"
        >
          <span class="ab-object-card-head">
            <span class="ab-badge is-primary" :data-object-type="item.type">{{ objectTypeName(item.type, locale) }}</span>
            <span v-if="item.status" class="ab-badge" :class="`is-${statusTone(item.status)}`" :data-status="item.status">
              {{ item.status }}
            </span>
          </span>
          <span class="ab-object-title">{{ item.title }}</span>
          <span v-if="item.description" class="ab-object-desc">{{ item.description }}</span>
          <span v-if="item.metrics?.length" class="ab-metric-row">
            <span v-for="metric in item.metrics" :key="metric.label" class="ab-metric">
              <span class="ab-metric-label">{{ metric.label }}</span>
              <span class="ab-metric-value">{{ metric.value }}</span>
              <span v-if="metric.unit" class="ab-kpi-unit">{{ metric.unit }}</span>
            </span>
          </span>
          <span class="ab-object-foot">
            <span class="ab-source-chip" :title="item.id">{{ item.id }}</span>
            <span v-if="item.route" class="ab-btn ab-btn-sm" aria-hidden="true">{{ messages.block.viewDetail }}</span>
          </span>
        </button>
      </li>
    </ul>
    <div v-else class="ab-empty-inline" role="status">{{ messages.block.noData }}</div>
  </div>
</template>

<style scoped>
.ab-object-cards-block {
  min-width: 0;
}
.ab-object-card {
  width: 100%;
}
.ab-object-card:disabled {
  cursor: default;
  opacity: 1;
}
</style>
