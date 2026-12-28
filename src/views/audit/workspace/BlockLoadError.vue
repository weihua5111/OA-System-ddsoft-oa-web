<script setup lang="ts">
/**
 * 20261227-W5：W4 AuditBlockRenderer 尚未就绪/加载失败时的安全兜底。
 * 不白屏：提示块类型并提供 AI 页面出口；块数据仍在 run.blocks 中，集成后自动恢复。
 */
import { useRouter } from 'vue-router';
import { useAuditI18n } from '../locales';
import WsIcon from './WsIcon.vue';

defineProps<{ blockType?: string }>();
const router = useRouter();
const { messages } = useAuditI18n();

function openTraditional() {
  router.push('/audit/dashboard').catch(() => undefined);
}
</script>

<template>
  <div class="block-load-error" role="alert" data-testid="block-renderer-error">
    <WsIcon name="warning" :size="16" />
    <div class="block-load-error__body">
      <p class="block-load-error__title">{{ messages.workspace.block.unsupported }}</p>
      <p v-if="blockType" class="block-load-error__type">type: {{ blockType }}</p>
      <button type="button" class="block-load-error__btn" data-testid="block-fallback-route" @click="openTraditional">
        {{ messages.workspace.block.fallback }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.block-load-error {
  display: flex;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 10px;
  border: 1px dashed var(--pv-border, #cbd5e1);
  background: var(--pv-bg, #f8fafc);
  color: var(--pv-text-secondary, #64748b);
  font-size: 12.5px;
}
.block-load-error__title {
  margin: 0;
  color: var(--pv-text, #334155);
}
.block-load-error__type {
  margin: 4px 0 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.block-load-error__btn {
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 7px;
  background: var(--pv-surface, #fff);
  color: var(--pv-primary, #2563eb);
  font-size: 12px;
  cursor: pointer;
}
</style>
