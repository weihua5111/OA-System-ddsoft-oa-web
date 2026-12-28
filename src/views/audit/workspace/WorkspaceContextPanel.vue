<script setup lang="ts">
/**
 * 20261227-W5：工作台右栏运行上下文（规范 §7.3）。
 * 展示 run.status / mode / plan steps / 全部 sourceRefs（可点击跳转）/
 * block 数量 / 审批状态与「确认+审批只执行一次·演示内存态」说明 / 导出反馈。
 * 桌面固定约 240px 可收起；平板与手机为右侧抽屉。
 */
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import type { AgentRun } from '../agent/types';
import type { AuditObjectRef } from '../semantic/objects';
import { useAuditI18n } from '../locales';
import type { WorkspaceExportRecord } from './types';
import WsIcon from './WsIcon.vue';

const props = defineProps<{
  run?: AgentRun | null;
  exports?: WorkspaceExportRecord[];
  mobileOpen?: boolean;
  /** runtime.mode（demo/model），优先于 run.meta.mode */
  mode?: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'close-drawer'): void;
}>();

const router = useRouter();
const { messages, locale } = useAuditI18n();

const statusText = computed(() => {
  const status = props.run?.status ?? 'idle';
  return messages.value.workspace.status[status] ?? status;
});

const planSteps = computed(() => props.run?.plan ?? []);
const sourceRefs = computed<AuditObjectRef[]>(() => props.run?.sourceRefs ?? []);
const blockCount = computed(() => props.run?.blocks?.length ?? 0);
const runMode = computed(() => props.mode ?? props.run?.meta?.mode ?? 'demo');
/** v1.1 §1.6：当前仅 Demo 验收；若 runtime 报告 model，必须显式标注未启用，不得伪造结果 */
const isModelMode = computed(() => runMode.value === 'model');
const modeLabel = computed(() =>
  isModelMode.value ? messages.value.workspace.modeModel : messages.value.workspace.modeDemo
);
const modeNote = computed(() =>
  isModelMode.value ? messages.value.workspace.modeModelUnavailable : messages.value.workspace.modeDemoFull
);

const approvalState = computed(() => {
  const records = props.run?.approvals ?? [];
  const latest = records.length ? records[records.length - 1] : undefined;
  // ActionProposal 无 status 字段；审批态只取 runtime 注入的最新审批记录 state
  return latest?.state ?? '';
});

const approvalStateText = computed(() => {
  const state = approvalState.value;
  if (!state) return '';
  return messages.value.workspace.context.approvalState[state] ?? state;
});

const hasApproval = computed(
  () =>
    Boolean(
      props.run?.pendingProposal ||
        (props.run?.approvals && props.run.approvals.length > 0) ||
        props.run?.blocks?.some(b => b.type === 'approvalCard')
    )
);

function openRef(ref: AuditObjectRef) {
  if (ref.route) {
    router.push(ref.route).catch(() => undefined);
  }
}

function formatTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString(locale.value === 'zh-CN' ? 'zh-CN' : 'en-US', { hour: '2-digit', minute: '2-digit' });
}
</script>

<template>
  <aside
    class="ws-context"
    :class="{ 'ws-context--open': mobileOpen }"
    data-testid="workspace-context-panel"
    aria-label="Run context"
  >
    <header class="ws-context__head">
      <h2>
        <WsIcon name="info" :size="15" />
        {{ messages.workspace.context.title }}
      </h2>
      <div class="ws-context__head-actions">
        <button
          type="button"
          class="ws-context__icon-btn ws-context__close-mobile"
          :aria-label="messages.workspace.context.collapse"
          data-testid="workspace-context-close-mobile"
          @click="emit('close-drawer')"
        >
          ×
        </button>
        <button
          type="button"
          class="ws-context__icon-btn"
          :aria-label="messages.workspace.context.collapse"
          :title="messages.workspace.context.collapse"
          data-testid="workspace-context-collapse"
          @click="emit('close')"
        >
          <!-- 20261228-chenweihua：图标与顶栏上下文开关一致（圆角外框 + 左侧分栏线） -->
          <svg
            class="ws-icon"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <path d="M9 4v16" />
          </svg>
        </button>
      </div>
    </header>

    <div class="ws-context__body">
      <section class="ws-ctx-section">
        <h3>{{ messages.workspace.context.runStatus }}</h3>
        <div class="ws-ctx-status" data-testid="workspace-context-status" :data-status="run?.status ?? 'idle'">
          <span class="ws-ctx-dot" :class="`ws-ctx-dot--${run?.status ?? 'idle'}`" />
          <span>{{ statusText }}</span>
        </div>
        <dl class="ws-ctx-meta">
          <div class="ws-ctx-meta__mode">
            <dt>{{ messages.workspace.context.runMode }}</dt>
            <dd>
              <span
                class="ws-mode-badge"
                :class="{ 'ws-mode-badge--warn': isModelMode }"
                data-testid="workspace-mode-badge"
                :data-mode="runMode"
              >
                {{ modeLabel }}
              </span>
            </dd>
            <p class="ws-mode-note" :class="{ 'ws-mode-note--warn': isModelMode }" data-testid="workspace-mode-note">
              {{ modeNote }}
            </p>
          </div>
          <div>
            <dt>{{ messages.workspace.context.blockCount }}</dt>
            <dd data-testid="workspace-context-block-count">{{ blockCount }}</dd>
          </div>
          <div v-if="run?.id">
            <dt>Run ID</dt>
            <dd class="ws-ctx-mono" :title="run.id">{{ run.id }}</dd>
          </div>
        </dl>
      </section>

      <section class="ws-ctx-section">
        <h3>{{ messages.workspace.context.planSteps }}</h3>
        <p v-if="planSteps.length === 0" class="ws-ctx-empty">{{ messages.workspace.context.planEmpty }}</p>
        <ol v-else class="ws-plan-list">
          <li v-for="(step, idx) in planSteps" :key="step.stepId || idx" class="ws-plan-item">
            <span class="ws-plan-index">{{ idx + 1 }}</span>
            <div class="ws-plan-text">
              <p class="ws-plan-title">{{ step.reason || step.capabilityId || `Step ${idx + 1}` }}</p>
              <p v-if="step.capabilityId" class="ws-plan-cap">{{ step.capabilityId }}</p>
            </div>
          </li>
        </ol>
      </section>

      <section class="ws-ctx-section">
        <h3>{{ messages.workspace.context.sourceRefs }}（{{ sourceRefs.length }}）</h3>
        <p v-if="sourceRefs.length === 0" class="ws-ctx-empty">{{ messages.workspace.context.sourcesEmpty }}</p>
        <ul v-else class="ws-ref-list" data-testid="workspace-source-refs">
          <li v-for="(ref, idx) in sourceRefs" :key="`${ref.type}-${ref.id}-${idx}`">
            <button
              v-if="ref.route"
              type="button"
              class="ws-ref-item ws-ref-item--link"
              :data-ref-type="ref.type"
              :data-ref-id="ref.id"
              :title="ref.route"
              @click="openRef(ref)"
            >
              <span class="ws-ref-type">{{ ref.type }}</span>
              <span class="ws-ref-title">{{ ref.title || ref.id }}</span>
              <span v-if="ref.metricKey" class="ws-ref-metric">{{ ref.metricKey }}</span>
              <WsIcon name="link" :size="12" />
            </button>
            <div v-else class="ws-ref-item" :data-ref-type="ref.type" :data-ref-id="ref.id">
              <span class="ws-ref-type">{{ ref.type }}</span>
              <span class="ws-ref-title">{{ ref.title || ref.id }}</span>
              <span v-if="ref.metricKey" class="ws-ref-metric">{{ ref.metricKey }}</span>
            </div>
          </li>
        </ul>
      </section>

      <section v-if="hasApproval" class="ws-ctx-section ws-ctx-approval">
        <h3>{{ messages.workspace.context.approval }}</h3>
        <div class="ws-approval-state" :data-approval-state="approvalState">
          {{ approvalStateText || approvalState || '—' }}
        </div>
        <p class="ws-approval-notice">
          <WsIcon name="shield" :size="13" />
          {{ messages.workspace.context.approvalNotice }}
        </p>
      </section>

      <section class="ws-ctx-section">
        <h3>{{ messages.workspace.context.exports }}（{{ exports?.length ?? 0 }}）</h3>
        <p v-if="!exports || exports.length === 0" class="ws-ctx-empty">{{ messages.workspace.context.noExports }}</p>
        <ul v-else class="ws-export-list" data-testid="workspace-export-list">
          <li v-for="record in exports" :key="record.id" class="ws-export-item">
            <div class="ws-export-head">
              <span class="ws-export-kind">{{ record.kind }}</span>
              <time>{{ formatTime(record.createdAt) }}</time>
            </div>
            <p class="ws-export-title">{{ record.title }}</p>
            <p v-if="record.detail" class="ws-export-detail">{{ record.detail }}</p>
          </li>
        </ul>
      </section>
    </div>
  </aside>
</template>

<style scoped>
.ws-context {
  display: flex;
  flex-direction: column;
  /* 20261228-chenweihua：面板宽度收敛 320 → 240px，减少对工作台主画布的挤压 */
  width: 240px;
  flex: 0 0 240px;
  min-height: 0;
  background: var(--pv-surface, #fff);
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 12px;
  overflow: hidden;
}
.ws-context__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid var(--pv-border, #eef2f7);
}
.ws-context__head h2 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  font-size: 13.5px;
  font-weight: 650;
  color: var(--pv-text, #1f2937);
}
.ws-context__head-actions {
  display: flex;
  gap: 4px;
}
/* 20261228-chenweihua：样式与中栏顶栏上下文开关（.ws-icon-btn.ws-context-toggle--open）保持一致 */
.ws-context__icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid color-mix(in srgb, var(--pv-primary, #2563eb) 35%, var(--pv-border, #e3e8f0));
  border-radius: 8px;
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 10%, var(--pv-surface, #fff));
  color: var(--pv-primary, #2563eb);
  cursor: pointer;
}
.ws-context__icon-btn:hover {
  border-color: var(--pv-primary, #2563eb);
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 16%, var(--pv-surface, #fff));
  color: var(--pv-primary, #2563eb);
}
.ws-context__close-mobile {
  display: none;
  font-size: 18px;
}
.ws-context__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px 18px;
}
.ws-ctx-section {
  margin-bottom: 16px;
}
.ws-ctx-section h3 {
  margin: 0 0 8px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--pv-text-secondary, #94a3b8);
  text-transform: uppercase;
}
.ws-ctx-status {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--pv-bg, #f8fafc);
  border: 1px solid var(--pv-border, #eef2f7);
  font-size: 12.5px;
  color: var(--pv-text, #1f2937);
}
.ws-ctx-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #94a3b8;
  flex: 0 0 auto;
}
.ws-ctx-dot--completed {
  background: #16a34a;
}
.ws-ctx-dot--failed {
  background: #dc2626;
}
.ws-ctx-dot--cancelled {
  background: #94a3b8;
}
.ws-ctx-dot--awaiting_confirm,
.ws-ctx-dot--awaiting_approval {
  background: #d97706;
}
.ws-ctx-dot--planning,
.ws-ctx-dot--calling,
.ws-ctx-dot--streaming,
.ws-ctx-dot--executing {
  background: var(--pv-primary, #2563eb);
  animation: ws-pulse 1.1s ease-in-out infinite;
}
@keyframes ws-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
.ws-ctx-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 10px 0 0;
}
.ws-ctx-meta > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}
.ws-ctx-meta dt {
  color: var(--pv-text-secondary, #94a3b8);
  flex: 0 0 auto;
}
.ws-ctx-meta dd {
  margin: 0;
  text-align: right;
  color: var(--pv-text, #334155);
  min-width: 0;
}
.ws-ctx-meta__mode {
  flex-wrap: wrap;
  row-gap: 4px;
}
.ws-mode-badge {
  display: inline-block;
  padding: 1px 9px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 1.7;
  background: rgba(16, 185, 129, 0.12);
  color: #047857;
  white-space: nowrap;
}
.ws-mode-badge--warn {
  background: rgba(245, 158, 11, 0.16);
  color: #b45309;
}
.ws-mode-note {
  flex: 1 1 100%;
  margin: 0;
  font-size: 11px;
  line-height: 1.55;
  text-align: left;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-mode-note--warn {
  color: #b45309;
}
.ws-ctx-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ws-ctx-empty {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-plan-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ws-plan-item {
  display: flex;
  gap: 9px;
}
.ws-plan-index {
  flex: 0 0 20px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 12%, var(--pv-surface, #fff));
  color: var(--pv-primary, #2563eb);
  font-size: 11px;
  font-weight: 700;
}
.ws-plan-text {
  min-width: 0;
}
.ws-plan-title {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--pv-text, #1f2937);
}
.ws-plan-desc {
  margin: 2px 0 0;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--pv-text-secondary, #64748b);
}
.ws-plan-cap {
  margin: 3px 0 0;
  font-size: 10.5px;
  color: var(--pv-text-secondary, #94a3b8);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  word-break: break-all;
}
.ws-ref-list,
.ws-export-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ws-ref-item {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 7px 9px;
  border: 1px solid var(--pv-border, #eef2f7);
  border-radius: 8px;
  background: var(--pv-bg, #f8fafc);
  font-size: 12px;
  color: var(--pv-text, #334155);
  text-align: left;
}
button.ws-ref-item--link {
  cursor: pointer;
}
button.ws-ref-item--link:hover {
  border-color: var(--pv-primary, #2563eb);
  color: var(--pv-primary, #2563eb);
}
.ws-ref-type {
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 12%, var(--pv-surface, #fff));
  color: var(--pv-primary, #2563eb);
  font-size: 10.5px;
  font-weight: 600;
}
.ws-ref-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ws-ref-metric {
  flex: 0 0 auto;
  font-size: 10.5px;
  color: var(--pv-text-secondary, #94a3b8);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.ws-ctx-approval {
  padding: 10px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--pv-warning, #d97706) 30%, var(--pv-border, #e3e8f0));
  background: color-mix(in srgb, var(--pv-warning, #d97706) 7%, var(--pv-surface, #fff));
}
.ws-approval-state {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--pv-surface, #fff);
  border: 1px solid var(--pv-border, #e3e8f0);
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-warning, #b45309);
}
.ws-approval-notice {
  display: flex;
  gap: 6px;
  margin: 8px 0 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--pv-text-secondary, #64748b);
}
.ws-approval-notice svg {
  flex: 0 0 auto;
  margin-top: 2px;
  color: var(--pv-warning, #d97706);
}
.ws-export-item {
  padding: 8px 10px;
  border: 1px solid var(--pv-border, #eef2f7);
  border-radius: 8px;
  background: var(--pv-bg, #f8fafc);
}
.ws-export-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10.5px;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-export-kind {
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--pv-hover, #e2e8f0);
  color: var(--pv-text-secondary, #475569);
  font-weight: 600;
}
.ws-export-title {
  margin: 5px 0 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text, #1f2937);
  word-break: break-word;
}
.ws-export-detail {
  margin: 3px 0 0;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--pv-text-secondary, #64748b);
  word-break: break-word;
}

/* 20261228-chenweihua：暗色主题下深色状态字（绿/琥珀）在暗底上对比度不足，改用亮色字 */
html.dark .ws-mode-badge {
  color: #34d399;
}
html.dark .ws-mode-badge--warn {
  color: #fbbf24;
}
html.dark .ws-mode-note--warn {
  color: #fbbf24;
}

/* 平板/手机：右栏抽屉 */
@media (max-width: 1199px) {
  .ws-context {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 1300;
    width: min(340px, 90vw);
    border-radius: 12px 0 0 12px;
    transform: translateX(105%);
    transition: transform 0.2s ease;
    box-shadow: -12px 0 32px rgba(15, 23, 42, 0.2);
  }
  .ws-context--open {
    transform: translateX(0);
  }
  .ws-context__close-mobile {
    display: inline-flex;
  }
}
</style>
