<script setup lang="ts">
/**
 * 视觉复刻进度（解析 → SIR 审阅 → 映射 → 视觉 diff 轮次 → 草稿）：阶段步、错误与重试、降级提示、
 * 取消/停止轮询。仅展示状态与派发事件，不伪造后端产物。
 * 20261228-chenweihua STUDIO-FE-09
 */
import type { VisualErrorInfo, VisualStageView } from '../../../core/ai/visionTypes';

const props = defineProps<{
  kind: 'image' | 'url';
  stages: VisualStageView[];
  busy: boolean;
  statusText: string;
  runId: string;
  error: VisualErrorInfo | null;
  degradedNotice: string;
  canCancel: boolean;
  cancelBusy: boolean;
  polling: boolean;
  canRetry: boolean;
}>();

const emit = defineEmits<{
  (e: 'retry'): void;
  (e: 'cancel'): void;
  (e: 'stopPolling'): void;
}>();

function stageStateText(state: VisualStageView['state']): string {
  if (state === 'done') return '完成';
  if (state === 'active') return '进行中';
  if (state === 'blocked') return '受限';
  if (state === 'failed') return '失败';
  return '等待';
}
</script>

<template>
  <section class="cp" data-role="clone-progress">
    <header class="cp__head">
      <strong>识别与生成进度</strong>
      <span v-if="props.runId" class="cp__meta" data-role="clone-run-id">runId {{ props.runId }}</span>
      <span v-if="props.busy" class="cp__badge is-active" role="status" aria-live="polite">处理中…</span>
    </header>

    <ol class="cp__steps" data-role="clone-stages">
      <li
        v-for="stage in props.stages"
        :key="stage.key"
        class="cp__step"
        :class="`is-${stage.state}`"
        :data-role="`clone-stage-${stage.key}`"
        :data-state="stage.state"
      >
        <span class="cp__dot" aria-hidden="true">{{ stageStateText(stage.state) }}</span>
        <span class="cp__stage-label">{{ stage.label }}</span>
        <span class="cp__stage-detail">{{ stage.detail }}</span>
      </li>
    </ol>

    <p v-if="props.statusText" class="cp__status" data-role="clone-status" role="status" aria-live="polite">
      {{ props.statusText }}
    </p>

    <p v-if="props.degradedNotice" class="cp__degraded" data-role="clone-degraded" role="status">
      {{ props.degradedNotice }}
    </p>

    <div v-if="props.error" class="cp__error" data-role="clone-error" role="alert">
      <div class="cp__error-head">
        <strong>生成失败</strong>
        <span class="cp__meta" data-role="clone-error-code">{{ props.error.code }}</span>
      </div>
      <p class="cp__error-msg">{{ props.error.userMessage }}</p>
      <p v-if="props.error.message" class="cp__meta">服务端信息：{{ props.error.message }}</p>
      <div class="cp__actions">
        <button
          type="button"
          class="cp__btn is-primary"
          :disabled="!props.canRetry || props.busy"
          data-role="clone-retry"
          :aria-label="props.error.retryable ? '重试生成' : '当前错误不可重试，请调整后重新提交'"
          @click="emit('retry')"
        >
          {{ props.error.retryable ? '重试' : '不可重试（请调整输入）' }}
        </button>
      </div>
    </div>

    <div v-if="props.busy || props.polling || props.canCancel" class="cp__actions">
      <button
        v-if="props.kind === 'url' && (props.canCancel || props.busy)"
        type="button"
        class="cp__btn"
        :disabled="!props.canCancel || props.cancelBusy"
        data-role="clone-cancel"
        aria-label="取消运行中的网址复刻任务"
        :title="
          props.canCancel
            ? '调用 POST /studio/ai/url/runs/{runId}/cancel'
            : '后端尚未返回 runId 或任务已结束，暂不可取消'
        "
        @click="emit('cancel')"
      >
        {{ props.cancelBusy ? '取消中…' : '取消运行' }}
      </button>
      <button
        v-if="props.polling"
        type="button"
        class="cp__btn"
        data-role="clone-stop-polling"
        aria-label="停止轮询运行详情"
        @click="emit('stopPolling')"
      >
        停止轮询
      </button>
      <span v-if="props.kind === 'image' && props.busy" class="cp__meta">
        图片复刻为同步管线，等待请求返回后可重试；后端未提供取消端点。
      </span>
    </div>
  </section>
</template>

<style scoped>
.cp {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
}
.cp__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.cp__meta {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
  word-break: break-word;
}
.cp__badge {
  border-radius: 999px;
  padding: 1px 8px;
  font-size: 11px;
  background: var(--studio-muted, #f1f5f9);
  color: var(--studio-fg-muted, #64748b);
}
.cp__badge.is-active {
  background: var(--studio-muted, #f1f5f9);
  color: rgb(var(--primary-color));
}
.cp__steps {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cp__step {
  display: grid;
  grid-template-columns: 52px 110px 1fr;
  gap: 6px;
  align-items: baseline;
  padding: 4px 6px;
  border-radius: 6px;
  background: var(--studio-muted, #f8fafc);
}
.cp__dot {
  border-radius: 4px;
  padding: 0 4px;
  font-size: 11px;
  text-align: center;
  background: var(--studio-surface, #fff);
  border: 1px solid var(--studio-border, #e2e8f0);
}
.cp__step.is-done .cp__dot {
  border-color: var(--studio-success, #16a34a);
  color: var(--studio-success, #166534);
}
.cp__step.is-active .cp__dot {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.cp__step.is-blocked .cp__dot {
  border-color: var(--studio-warning, #d97706);
  color: var(--studio-warning, #92400e);
}
.cp__step.is-failed .cp__dot {
  border-color: var(--studio-danger, #dc2626);
  color: var(--studio-danger, #991b1b);
}
.cp__stage-label {
  font-weight: 600;
}
.cp__stage-detail {
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
  word-break: break-word;
}
.cp__status {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
}
.cp__degraded {
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--studio-warning, #f59e0b);
  color: var(--studio-warning, #92400e);
  background: var(--studio-muted, #fffbeb);
}
.cp__error {
  border: 1px solid var(--studio-danger, #fecaca);
  border-radius: 8px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  background: var(--studio-muted, #fef2f2);
}
.cp__error-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  color: var(--studio-danger, #991b1b);
}
.cp__error-msg {
  margin: 0;
  color: var(--studio-danger, #7f1d1d);
  word-break: break-word;
}
.cp__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.cp__btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 12px;
  cursor: pointer;
}
.cp__btn.is-primary {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: var(--studio-on-primary, #fff);
}
.cp__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
