<script setup lang="ts">
// 20261227-chenweihua：W4 nextActions 块 —— 下一步建议。
// ASK → emit ask；ROUTE / CAPABILITY → emit block-action（CAPABILITY 带 capabilityId/params）。
// requiresApproval 仅作标记，真正审批由 workspace/runtime 走 approvalCard 流程。
import { computed, ref } from 'vue';
import type { AuditBlockAction, BlockEmitPayload, NextActionItem, NextActionsBlock } from '../types';
import type { AskPayload } from '../contracts';
import { type BlockLocale, getBlockMessages } from '../i18n';
import { preserveFocusAfterAction } from '../focus-utils';

const props = withDefaults(
  defineProps<{
    block: NextActionsBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const emit = defineEmits<{
  (e: 'block-action', payload: BlockEmitPayload): void;
  (e: 'ask', payload: AskPayload): void;
}>();

const messages = computed(() => getBlockMessages(props.locale));
const rootRef = ref<HTMLElement | null>(null);
const items = computed<NextActionItem[]>(() => props.block.data?.items ?? []);

/** B.2.3：ASK 必须有非空 prompt；ROUTE/CAPABILITY 必须带目标，缺目标的畸形动作不允许 emit。 */
function actionEnabled(item: NextActionItem): boolean {
  if (item.kind === 'ASK') return Boolean((item.prompt || item.label || '').trim());
  if (item.kind === 'ROUTE') return Boolean(item.route);
  return Boolean(item.capabilityId);
}

async function onClick(item: NextActionItem, index: number, event: MouseEvent): Promise<void> {
  if (!props.interactive || !actionEnabled(item)) return;
  const trigger = event.currentTarget as HTMLElement | null;
  if (item.kind === 'ASK') {
    emit('ask', { prompt: item.prompt || item.label, blockId: props.block.id });
    // 父级可能把焦点移到追问输入框（块外），helper 不会抢夺；若焦点丢失则恢复按钮。
    await preserveFocusAfterAction(trigger, rootRef.value);
    return;
  }
  const action: AuditBlockAction = {
    id: `${props.block.id}-next-${index}-${item.kind.toLowerCase()}`,
    label: item.label,
    kind: item.kind,
    capabilityId: item.capabilityId,
    route: item.route,
    requiresApproval: item.requiresApproval,
    params: item.params,
    prompt: item.prompt
  };
  emit('block-action', {
    blockId: props.block.id,
    action,
    prompt: item.prompt,
    params: item.params
  });
  await preserveFocusAfterAction(trigger, rootRef.value);
}

function kindLabel(kind: NextActionItem['kind']): string {
  if (kind === 'ASK') return messages.value.common.ask;
  if (kind === 'ROUTE') return messages.value.common.route;
  return messages.value.common.capability;
}
</script>

<template>
  <div ref="rootRef" class="ab-block-body ab-next-actions-block">
    <ul v-if="items.length" class="ab-next-list">
      <li v-for="(item, index) in items" :key="`${item.label}-${index}`" class="ab-next-item">
        <button
          type="button"
          class="ab-next-btn"
          :disabled="!interactive || !actionEnabled(item)"
          :aria-label="`${item.label}（${kindLabel(item.kind)}）`"
          :data-action-kind="item.kind"
          :data-action-enabled="actionEnabled(item)"
          @click="onClick(item, index, $event)"
        >
          <span class="ab-next-label">{{ item.label }}</span>
        </button>
        <span class="ab-next-meta">
          <span class="ab-badge is-default" :data-kind="item.kind">{{ kindLabel(item.kind) }}</span>
          <span v-if="item.requiresApproval" class="ab-approval-required" :data-requires-approval="true">
            {{ messages.common.requiresApproval }}
          </span>
          <code v-if="item.capabilityId" class="ab-idem-key">{{ item.capabilityId }}</code>
          <code v-else-if="item.route" class="ab-idem-key">{{ item.route }}</code>
        </span>
      </li>
    </ul>
    <div v-else class="ab-empty-inline" role="status">{{ messages.block.noData }}</div>
  </div>
</template>

<style scoped>
.ab-next-actions-block {
  min-width: 0;
}
</style>
