<script setup lang="ts">
/**
 * 工作流调试台：支持当前草稿/已发布版本、单步执行、暂停续跑、运行到底与步骤轨迹。20261223-chenweihua
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { NButton, NIcon, NInput, NRadioButton, NRadioGroup, useMessage } from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  CloseOutline,
  PlayOutline,
  PlaySkipForwardOutline,
  RefreshOutline,
  ShieldCheckmarkOutline
} from '@vicons/ionicons5';
import { testRunWorkflow } from '@/service/api/ai';
import type { AiWorkflowStep, AiWorkflowTestResult } from '@/types/api/ai';
import { errText } from '../../shared';
import DebugStepList from './DebugStepList.vue';
import DebugAdvancedPanel from './DebugAdvancedPanel.vue';

const props = defineProps<{
  show: boolean;
  workflowId: string | null;
  draftGraph: string;
  modelId: string | null;
  workflowName: string;
  nodeOptions: { label: string; value: string }[];
}>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  'steps-change': [steps: AiWorkflowStep[]];
}>();

interface BatchRow {
  input: string;
  status: string;
  output: string;
  error: string;
}

const message = useMessage();
const input = ref('你好，请介绍一下你能做什么');
const mode = ref<'draft' | 'published'>('draft');
const running = ref(false);
const steps = ref<AiWorkflowStep[]>([]);
const result = ref<AiWorkflowTestResult | null>(null);
const pausedState = ref<string | null>(null);
const nextNodeId = ref('');
const selectedSeq = ref<number | null>(null);
const variableOverrides = ref<Record<string, string>>({});
const pinnedOutputs = ref<Record<string, string>>({});
const batchText = ref('');
const batchResults = ref<BatchRow[]>([]);

const batchLines = computed(() =>
  batchText.value
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
);

function buildBody(text: string, singleStep: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    input: text || '测试输入',
    draft: mode.value === 'draft',
    singleStep
  };
  if (Object.keys(variableOverrides.value).length || Object.keys(pinnedOutputs.value).length) {
    body.debugOptions = {
      variableOverrides: variableOverrides.value,
      pinnedOutputs: pinnedOutputs.value
    };
  }
  if (mode.value === 'draft') {
    body.state = JSON.stringify({
      graphJson: props.draftGraph,
      modelId: props.modelId,
      input: text,
      vars: { input: text }
    });
  }
  return body;
}

const isPaused = computed(() => Boolean(pausedState.value));
const resultStatus = computed(() => {
  if (!result.value) return '';
  if (result.value.status === 'SUCCESS') return '执行成功';
  if (result.value.status === 'FAILED') return '执行失败';
  if (result.value.status === 'WAITING_APPROVAL') return '等待人工审批';
  if (result.value.status === 'PAUSED') return '单步已暂停';
  return result.value.status;
});

function reset(): void {
  steps.value = [];
  result.value = null;
  pausedState.value = null;
  nextNodeId.value = '';
  selectedSeq.value = null;
  batchResults.value = [];
  emit('steps-change', []);
}

function close(): void {
  if (running.value) return;
  emit('update:show', false);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.show) close();
}

watch(
  () => props.show,
  value => {
    if (value) {
      window.addEventListener('keydown', onKeydown);
    } else {
      window.removeEventListener('keydown', onKeydown);
    }
  }
);
watch(() => props.workflowId, reset);
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

async function run(singleStep: boolean, resume = false): Promise<void> {
  if (!props.workflowId) {
    message.warning('请先保存工作流再调试');
    return;
  }
  const text = input.value.trim();
  if (!resume && !text) {
    message.warning('请输入测试输入');
    return;
  }
  if (resume && !pausedState.value) return;
  running.value = true;
  try {
    const body = buildBody(text, singleStep);
    if (resume) {
      body.state = pausedState.value;
    } else if (steps.value.length) {
      reset();
    }
    const res = await testRunWorkflow(props.workflowId, body);
    result.value = res;
    const incoming = Array.isArray(res.steps) ? res.steps : [];
    const base = steps.value.length;
    steps.value = [...steps.value, ...incoming.map((step, index) => ({ ...step, seq: base + index + 1 }))];
    selectedSeq.value = steps.value.length ? steps.value[steps.value.length - 1].seq : null;
    emit('steps-change', steps.value);
    if (res.status === 'PAUSED' && res.state) {
      pausedState.value = res.state;
      nextNodeId.value = res.nextNodeId || '';
    } else {
      pausedState.value = null;
      nextNodeId.value = '';
    }
  } catch (error) {
    message.error(errText(error));
  } finally {
    running.value = false;
  }
}

async function runBatch(): Promise<void> {
  if (!props.workflowId) {
    message.warning('请先保存工作流再调试');
    return;
  }
  const lines = batchLines.value.slice(0, 20);
  if (!lines.length) {
    message.warning('请输入批量测试输入，每行一条');
    return;
  }
  running.value = true;
  batchResults.value = [];
  try {
    for (const line of lines) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const res = await testRunWorkflow(props.workflowId, buildBody(line, false));
        batchResults.value = [
          ...batchResults.value,
          {
            input: line,
            status: res.status,
            output: res.output || '',
            error: res.error || ''
          }
        ];
      } catch (error) {
        batchResults.value = [...batchResults.value, {
          input: line,
          status: 'FAILED',
          output: '',
          error: errText(error)
        }];
      }
    }
    message.success(`批量调试完成，共 ${lines.length} 条`);
  } finally {
    running.value = false;
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="show" class="wf-debug-mask" @click.self="close">
      <aside class="wf-debug-drawer" role="dialog" aria-label="工作流调试台">
        <header class="wf-debug-head">
          <div class="wf-debug-title">
            <span class="wf-debug-icon"><NIcon :size="17"><PlayOutline /></NIcon></span>
            <div>
              <strong>工作流调试台</strong>
              <span>{{ workflowName || '未命名工作流' }}</span>
            </div>
          </div>
          <div class="wf-debug-head-actions">
            <NButton size="tiny" quaternary :disabled="running || !steps.length" @click="reset">
              <template #icon><NIcon :size="13"><RefreshOutline /></NIcon></template>
              清空
            </NButton>
            <button type="button" class="wf-debug-close" title="关闭调试台" @click="close">
              <NIcon :size="17"><CloseOutline /></NIcon>
            </button>
          </div>
        </header>

        <div class="wf-debug-body">
          <section class="wf-debug-left">
            <div class="wf-debug-section">
              <label class="wf-label">运行版本</label>
              <NRadioGroup v-model:value="mode" size="small" :disabled="running || isPaused">
                <NRadioButton value="draft">当前草稿</NRadioButton>
                <NRadioButton value="published">已发布版本</NRadioButton>
              </NRadioGroup>
            </div>
            <div class="wf-debug-section wf-debug-input">
              <label class="wf-label">测试输入</label>
              <NInput
                v-model:value="input"
                type="textarea"
                placeholder="输入模拟的用户消息"
                :disabled="running || isPaused"
                :autosize="{ minRows: 4, maxRows: 9 }"
              />
            </div>
            <DebugAdvancedPanel
              v-model:variable-overrides="variableOverrides"
              v-model:pinned-outputs="pinnedOutputs"
              :disabled="running || isPaused"
              :node-options="nodeOptions"
            />
            <div class="wf-debug-section">
              <label class="wf-label">批量调试（每行一条，最多 20 条）</label>
              <NInput
                v-model:value="batchText"
                type="textarea"
                size="small"
                placeholder="每行输入一条测试消息"
                :disabled="running || isPaused"
                :autosize="{ minRows: 2, maxRows: 5 }"
              />
              <NButton
                size="tiny"
                secondary
                :loading="running"
                :disabled="running || isPaused || !batchLines.length"
                @click="runBatch"
              >
                批量运行 {{ batchLines.length ? `(${batchLines.length})` : '' }}
              </NButton>
              <div v-if="batchResults.length" class="wf-batch-list">
                <div
                  v-for="(row, index) in batchResults"
                  :key="index"
                  class="wf-batch-item"
                  :class="`is-${row.status.toLowerCase()}`"
                >
                  <strong>{{ row.status }} · {{ row.input }}</strong>
                  <span>{{ row.error || row.output || '无输出' }}</span>
                </div>
              </div>
            </div>
            <div class="wf-debug-actions">
              <template v-if="!isPaused">
                <NButton size="small" secondary :loading="running" :disabled="running" @click="run(true, false)">
                  <template #icon><NIcon :size="14"><PlaySkipForwardOutline /></NIcon></template>
                  单步执行
                </NButton>
                <NButton size="small" type="primary" :loading="running" :disabled="running" @click="run(false, false)">
                  <template #icon><NIcon :size="14"><PlayOutline /></NIcon></template>
                  运行到底
                </NButton>
              </template>
              <template v-else>
                <NButton size="small" secondary :loading="running" :disabled="running" @click="run(true, true)">
                  <template #icon><NIcon :size="14"><PlaySkipForwardOutline /></NIcon></template>
                  继续下一步
                </NButton>
                <NButton size="small" type="primary" :loading="running" :disabled="running" @click="run(false, true)">
                  <template #icon><NIcon :size="14"><PlayOutline /></NIcon></template>
                  继续运行到底
                </NButton>
              </template>
            </div>
            <div v-if="isPaused" class="wf-debug-paused">
              已暂停，下一个节点：<strong>{{ nextNodeId || '未知节点' }}</strong>
            </div>

            <div v-if="result" class="wf-debug-result" :class="`is-${result.status.toLowerCase()}`">
              <div class="wf-result-title">
                <NIcon :size="15">
                  <CheckmarkCircleOutline v-if="result.status === 'SUCCESS'" />
                  <ShieldCheckmarkOutline v-else-if="result.status === 'WAITING_APPROVAL'" />
                  <AlertCircleOutline v-else />
                </NIcon>
                <span>{{ resultStatus }}</span>
                <em v-if="result.promptTokens || result.completionTokens">
                  {{ result.promptTokens + result.completionTokens }} tokens
                </em>
              </div>
              <p v-if="result.status === 'WAITING_APPROVAL' && result.approvalId">
                审批单号 {{ result.approvalId }}，请到「审批中心」处理，通过后可继续在流程中使用。
              </p>
              <p v-else-if="result.error">{{ result.error }}</p>
              <p v-else-if="result.output">{{ result.output }}</p>
              <p v-else-if="result.status === 'PAUSED'">已执行一个节点，可点击「继续下一步」或「继续运行到底」。</p>
              <p v-else>流程执行完成，没有文本输出。</p>
            </div>
            <div v-else class="wf-debug-tip">
              草稿调试会直接使用当前画布内容，无需提前保存。单步执行可以逐个节点观察输入输出，方便定位问题。
            </div>
          </section>

          <section class="wf-debug-right">
            <div class="wf-debug-right-head">
              <strong>执行轨迹</strong>
              <span>{{ steps.length }} 个步骤</span>
            </div>
            <DebugStepList :steps="steps" :selected-seq="selectedSeq" @select="selectedSeq = $event" />
          </section>
        </div>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
.wf-debug-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgb(0 0 0 / 28%);
  display: flex;
  justify-content: flex-end;
}
.wf-debug-drawer {
  width: min(940px, 72vw);
  height: 100%;
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color));
  border-left: 1px solid rgb(var(--base-text-color) / 12%);
  box-shadow: -18px 0 48px rgb(0 0 0 / 18%);
}
.wf-debug-head {
  height: 54px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-bottom: 1px solid rgb(var(--base-text-color) / 12%);
}
.wf-debug-title { display: flex; align-items: center; gap: 9px; min-width: 0; }
.wf-debug-icon {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 11%);
}
.wf-debug-title div { display: flex; flex-direction: column; min-width: 0; }
.wf-debug-title strong { font-size: 14px; line-height: 18px; }
.wf-debug-title span { font-size: 11px; color: rgb(var(--base-text-color) / 52%); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wf-debug-head-actions { display: flex; align-items: center; gap: 6px; }
.wf-debug-close {
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: rgb(var(--base-text-color) / 62%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.wf-debug-close:hover { background: rgb(var(--base-text-color) / 7%); color: rgb(var(--base-text-color)); }
.wf-debug-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 38% 62%; }
.wf-debug-left {
  padding: 16px;
  border-right: 1px solid rgb(var(--base-text-color) / 12%);
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.wf-debug-section { display: flex; flex-direction: column; gap: 6px; }
.wf-label { font-size: 12px; font-weight: 500; color: rgb(var(--base-text-color) / 72%); }
.wf-debug-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.wf-debug-actions :deep(.n-button) { flex: 1; }
.wf-debug-paused {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgb(var(--warning-color) / 10%);
  color: rgb(var(--warning-color));
  font-size: 11px;
  line-height: 17px;
}
.wf-debug-result {
  padding: 11px 12px;
  border-radius: 10px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--base-text-color) / 2%);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.wf-debug-result.is-success { border-color: rgb(var(--success-color) / 35%); background: rgb(var(--success-color) / 6%); }
.wf-debug-result.is-failed { border-color: rgb(var(--error-color) / 35%); background: rgb(var(--error-color) / 6%); }
.wf-debug-result.is-waiting_approval { border-color: rgb(var(--warning-color) / 38%); background: rgb(var(--warning-color) / 8%); }
.wf-result-title { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; }
.wf-debug-result.is-success .wf-result-title { color: rgb(var(--success-color)); }
.wf-debug-result.is-failed .wf-result-title { color: rgb(var(--error-color)); }
.wf-debug-result.is-waiting_approval .wf-result-title { color: rgb(var(--warning-color)); }
.wf-result-title em { margin-left: auto; font-style: normal; font-weight: 400; font-size: 10px; color: rgb(var(--base-text-color) / 45%); }
.wf-debug-result p { margin: 0; font-size: 12px; line-height: 19px; white-space: pre-wrap; word-break: break-word; }
.wf-batch-list { display: flex; flex-direction: column; gap: 5px; max-height: 160px; overflow: auto; }
.wf-batch-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 8px;
  border-radius: 7px;
  border: 1px solid rgb(var(--base-text-color) / 10%);
  background: rgb(var(--base-text-color) / 2%);
  font-size: 10px;
  line-height: 15px;
}
.wf-batch-item strong { font-weight: 600; color: rgb(var(--base-text-color) / 72%); }
.wf-batch-item span { color: rgb(var(--base-text-color) / 55%); white-space: pre-wrap; word-break: break-word; }
.wf-batch-item.is-success { border-color: rgb(var(--success-color) / 30%); }
.wf-batch-item.is-failed { border-color: rgb(var(--error-color) / 30%); }
.wf-batch-item.is-waiting_approval { border-color: rgb(var(--warning-color) / 30%); }
.wf-debug-tip {
  padding: 12px;
  border-radius: 9px;
  border: 1px dashed rgb(var(--base-text-color) / 12%);
  font-size: 11px;
  line-height: 18px;
  color: rgb(var(--base-text-color) / 50%);
}
.wf-debug-right { min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.wf-debug-right-head {
  height: 42px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  border-bottom: 1px solid rgb(var(--base-text-color) / 8%);
}
.wf-debug-right-head strong { font-size: 12px; }
.wf-debug-right-head span { font-size: 11px; color: rgb(var(--base-text-color) / 45%); }
@media (max-width: 900px) {
  .wf-debug-drawer { width: 100vw; }
  .wf-debug-body { grid-template-columns: 1fr; grid-template-rows: auto minmax(260px, 1fr); overflow: auto; }
  .wf-debug-left { border-right: 0; border-bottom: 1px solid rgb(var(--base-text-color) / 12%); }
}
</style>