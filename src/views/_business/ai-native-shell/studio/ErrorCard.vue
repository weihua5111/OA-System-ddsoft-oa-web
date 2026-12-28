<script setup lang="ts">
/**
 * Studio 错误卡片（20261228 STUDIO-FE-07）：ErrorCard v2 白名单组件。
 * 错误码/消息/可重试提示/手工路径均来自投影数据与契约字段白名单；
 * 重试只派发契约 actions 白名单内的动作，回退只 emit 站内手工路径，不直调 REST。
 */
import { computed } from 'vue';
import { safeCell } from '../moduleEntry';

const props = withDefaults(
  defineProps<{
    fields?: string[];
    data?: Record<string, unknown> | null;
    actions?: string[];
    source?: string;
    fallbackRoute?: string;
    title?: string;
  }>(),
  { fields: () => [], data: null, actions: () => [], source: '', fallbackRoute: '', title: '错误卡' }
);

const emit = defineEmits<{
  fallback: [route: string];
  invoke: [action: string];
}>();

const allowed = computed(() => new Set(props.fields));

function pick(field: string): unknown {
  if (!allowed.value.has(field) || !props.data) return undefined;
  return props.data[field];
}

function text(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  return safeCell(raw);
}

const code = computed(() => text(pick('code')));
const message = computed(() => text(pick('message')));
const retryable = computed(() => {
  const raw = pick('retryable');
  return raw === true || raw === 'true' || raw === 'TRUE';
});
const retryAction = computed(() => {
  const action = text(pick('retryAction'));
  return action && props.actions.includes(action) ? action : '';
});
const manualPath = computed(() => text(pick('manualPath')) || props.fallbackRoute || '');

function triggerFallback(): void {
  if (manualPath.value) emit('fallback', manualPath.value);
}

function triggerRetry(): void {
  if (retryAction.value) emit('invoke', retryAction.value);
}
</script>

<template>
  <NCard size="small" class="sec-error" :data-source="source" role="alert">
    <template #header>
      <span class="sec-error-title">{{ title }}</span>
    </template>
    <div v-if="!fields.length" class="sec-error-empty" role="status">契约未声明 ErrorCard 字段。</div>
    <div v-else class="sec-error-body">
      <div v-if="code || message" class="sec-error-main">
        <strong v-if="code" class="sec-error-code" data-field="code">{{ code }}</strong>
        <span v-if="message" class="sec-error-message" data-field="message">{{ message }}</span>
      </div>
      <div v-else class="sec-error-empty" role="status">暂无错误信息。</div>
      <p v-if="retryable" class="sec-error-retry-hint" data-field="retryable">该错误可重试。</p>
      <div class="sec-error-manual">
        <span class="sec-error-manual-path" data-field="manualPath">手工路径：{{ manualPath || '—' }}</span>
        <div class="sec-error-actions">
          <NButton
            v-if="retryAction"
            size="tiny"
            type="primary"
            data-role="error-retry"
            :data-action="retryAction"
            @click="triggerRetry"
          >
            重试
          </NButton>
          <NButton
            v-if="manualPath"
            size="tiny"
            data-role="error-fallback"
            @click="triggerFallback"
          >
            手工处理
          </NButton>
        </div>
      </div>
    </div>
  </NCard>
</template>

<style scoped>
.sec-error-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--danger-text, #d03050);
}
.sec-error-empty {
  color: var(--text-2);
  font-size: 12px;
}
.sec-error-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--text-1);
}
.sec-error-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.sec-error-code {
  color: var(--danger-text, #d03050);
  font-size: 12.5px;
}
.sec-error-message {
  color: var(--text-1);
  word-break: break-word;
}
.sec-error-retry-hint {
  margin: 0;
  color: var(--text-2);
}
.sec-error-manual {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid var(--line-color);
}
.sec-error-manual-path {
  color: var(--text-2);
  word-break: break-all;
}
.sec-error-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
