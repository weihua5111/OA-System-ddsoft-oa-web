<script setup lang="ts">
// 20261227-chenweihua：W4 notice 块 —— 信息/警告/错误提示 + 可选 actions（统一 emit block-action）。
import { computed } from 'vue';
import type { AuditBlockAction, BlockEmitPayload, NoticeBlock } from '../types';
import { type BlockLocale, getBlockMessages } from '../i18n';

const props = withDefaults(
  defineProps<{
    block: NoticeBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const emit = defineEmits<{
  (e: 'block-action', payload: BlockEmitPayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const level = computed(() => props.block.data?.level || 'info');
const text = computed(() => props.block.data?.text || props.block.notice || '');
const actions = computed<AuditBlockAction[]>(() => props.block.data?.actions ?? []);
const roleAttr = computed(() => (level.value === 'error' ? 'alert' : 'status'));

function onAction(action: AuditBlockAction): void {
  if (!props.interactive) return;
  emit('block-action', { blockId: props.block.id, action });
}
</script>

<template>
  <div class="ab-block-body ab-notice-block">
    <div class="ab-notice" :class="`is-${level}`" :role="roleAttr" :data-notice-level="level">
      <span class="ab-notice-icon" aria-hidden="true">
        <!-- info -->
        <svg v-if="level === 'info'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4M12 8h.01" />
        </svg>
        <!-- warn -->
        <svg v-else-if="level === 'warn'" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <path d="M12 9v4M12 17h.01" />
        </svg>
        <!-- error -->
        <svg v-else viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M15 9l-6 6M9 9l6 6" />
        </svg>
      </span>
      <div class="ab-notice-body">
        <p v-if="text" class="ab-notice-text">{{ text }}</p>
        <p v-else class="ab-notice-text ab-notice-text--empty">{{ messages.block.emptyNotice }}</p>
        <div v-if="actions.length" class="ab-notice-actions">
          <button
            v-for="action in actions"
            :key="action.id"
            type="button"
            class="ab-btn ab-btn-sm"
            :disabled="!interactive"
            :aria-label="action.label"
            @click="onAction(action)"
          >
            {{ action.label }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ab-notice-block {
  min-width: 0;
}
.ab-notice-text--empty {
  color: var(--pv-muted, #8a919f);
}
</style>
