<script setup lang="ts">
// 20261227-chenweihua：W4 未知块兜底 —— 未知 type MUST 走本组件，绝不崩溃、绝不 v-html。
// 仅以文本插值展示 id/title 与 data 字段名摘要；原始 block.type 只保留在 data-block-type 属性，可见文案统一为“未知内容块”；fallbackRoute 按钮 emit block-action。
import { computed } from 'vue';
import type { AuditBlockAction, BlockEmitPayload, UnknownAuditBlock } from '../types';
import { type BlockLocale, getBlockMessages } from '../i18n';
import { sourceRefText } from '../block-utils';

const props = withDefaults(
  defineProps<{
    block: UnknownAuditBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const emit = defineEmits<{
  (e: 'block-action', payload: BlockEmitPayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));

const safeType = computed(() => String(props.block?.type ?? 'unknown'));
const safeId = computed(() => String(props.block?.id ?? '—'));
const safeTitle = computed(() => (props.block?.title ? String(props.block.title) : '—'));
const fallbackRoute = computed(() => props.block?.fallbackRoute || '');
const notice = computed(
  () => props.block?.notice || (props.block?.dataReady === false ? messages.value.block.dataNotReady : '')
);
const sourceRefs = computed(() => props.block?.sourceRefs ?? []);
const dataKeys = computed(() => {
  const data = props.block?.data as unknown;
  if (data && typeof data === 'object') {
    try {
      return Object.keys(data as Record<string, unknown>).join(', ') || '—';
    } catch {
      return '—';
    }
  }
  return data === undefined || data === null ? '—' : String(typeof data);
});

function openFallback(): void {
  if (!fallbackRoute.value || !props.interactive) return;
  const action: AuditBlockAction = {
    id: `${safeId.value}-unknown-fallback`,
    label: messages.value.block.fallbackRoute,
    kind: 'ROUTE',
    route: fallbackRoute.value
  };
  emit('block-action', { blockId: safeId.value, action });
}
</script>

<template>
  <section
    class="ab-unknown"
    :data-block-type="safeType"
    :data-unknown-block-type="safeType"
    :data-block-id="safeId"
    role="status"
  >
    <div class="ab-unknown-head">
      <h3 class="ab-unknown-title">{{ messages.block.unsupportedTitle }}</h3>
      <span class="ab-type-tag" :data-block-type="safeType">{{ messages.block.unknownBlockName }}</span>
    </div>
    <p class="ab-unknown-hint">{{ messages.block.unsupportedHint }}</p>
    <div v-if="notice" class="ab-notice-banner is-warn" role="status" data-block-notice="true">
      <span class="ab-notice-icon" aria-hidden="true">!</span>
      <span>{{ notice }}</span>
    </div>
    <div v-if="sourceRefs.length" class="ab-sources">
      <span class="ab-sources-label">{{ messages.block.sourceRefs }}：</span>
      <span v-for="(ref, index) in sourceRefs" :key="`unknown-src-${index}-${ref.type}-${ref.id}`" class="ab-source-chip">
        {{ sourceRefText(ref, locale) }}
      </span>
    </div>
    <dl class="ab-unknown-meta">
      <dt>{{ messages.block.unknownType }}</dt>
      <dd>{{ messages.block.unknownBlockName }}</dd>
      <dt>{{ messages.block.blockId }}</dt>
      <dd>{{ safeId }}</dd>
      <dt>{{ messages.block.blockTitle }}</dt>
      <dd>{{ safeTitle }}</dd>
      <dt>{{ messages.block.dataKeys }}</dt>
      <dd>{{ dataKeys }}</dd>
    </dl>
    <div v-if="fallbackRoute" class="ab-head-actions">
      <button
        type="button"
        class="ab-btn ab-btn-primary"
        :disabled="!interactive"
        :aria-label="`${messages.block.fallbackRoute}：${fallbackRoute}`"
        @click="openFallback"
      >
        {{ messages.block.fallbackRoute }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.ab-unknown {
  min-width: 0;
}
</style>
