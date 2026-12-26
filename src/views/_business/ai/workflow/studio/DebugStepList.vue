<script setup lang="ts">
/**
 * 调试执行轨迹：按步骤展示状态、耗时、输入输出详情。20261223-chenweihua
 */
import { computed } from 'vue';
import { NIcon, NTag, useMessage } from 'naive-ui';
import { CopyOutline, TimeOutline } from '@vicons/ionicons5';
import type { AiWorkflowStep } from '@/types/api/ai';

const props = defineProps<{
  steps: AiWorkflowStep[];
  selectedSeq: number | null;
}>();
const emit = defineEmits<{ select: [seq: number] }>();
const message = useMessage();

const selected = computed(
  () => props.steps.find(step => step.seq === props.selectedSeq) || props.steps[props.steps.length - 1] || null
);

function statusType(status: string): 'success' | 'error' | 'warning' | 'info' {
  if (status === 'SUCCESS') return 'success';
  if (status === 'FAILED') return 'error';
  if (status === 'WAITING_APPROVAL' || status === 'PAUSED') return 'warning';
  return 'info';
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    SUCCESS: '成功',
    FAILED: '失败',
    WAITING_APPROVAL: '等待审批',
    PAUSED: '已暂停',
    RUNNING: '运行中'
  };
  return map[status] || status;
}

async function copyText(text: string | null): Promise<void> {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    message.success('已复制');
  } catch {
    message.warning('复制失败，请手动选择复制');
  }
}
</script>

<template>
  <div class="wf-trace">
    <div class="wf-trace-scroll">
      <div v-if="steps.length" class="wf-trace-timeline">
        <button
          v-for="step in steps"
          :key="`${step.seq}-${step.name}-${step.stepType}`"
          type="button"
          class="wf-step-item"
          :class="[`is-${statusType(step.status)}`, { 'is-active': selected?.seq === step.seq }]"
          @click="emit('select', step.seq)"
        >
          <span class="wf-step-seq">{{ step.seq }}</span>
          <div class="wf-step-main">
            <div class="wf-step-title">
              <strong>{{ step.name }}</strong>
              <em>{{ step.stepType }}</em>
            </div>
            <div class="wf-step-sub">
              <NTag size="tiny" :type="statusType(step.status)" :bordered="false">{{ statusLabel(step.status) }}</NTag>
              <span><NIcon :size="11"><TimeOutline /></NIcon>{{ step.durationMs }} ms</span>
            </div>
          </div>
        </button>
      </div>
      <div v-else class="wf-debug-empty">
        <div class="wf-debug-empty-title">等待运行</div>
        <p>设置左侧测试输入并点击「单步执行」或「运行到底」，这里会实时呈现每个节点的执行结果。</p>
      </div>
    </div>

    <div v-if="selected" class="wf-step-detail">
      <div class="wf-step-detail-head">
        <strong>步骤 #{{ selected.seq }} · {{ selected.name }}</strong>
        <div class="wf-step-detail-actions">
          <button v-if="selected.output" type="button" title="复制输出" @click="copyText(selected.output)">
            <NIcon :size="13"><CopyOutline /></NIcon>
          </button>
          <NTag size="tiny" :type="statusType(selected.status)" :bordered="false">{{ statusLabel(selected.status) }}</NTag>
        </div>
      </div>
      <div v-if="selected.input" class="wf-step-block">
        <label>输入</label>
        <pre>{{ selected.input }}</pre>
      </div>
      <div v-if="selected.output" class="wf-step-block">
        <label>输出</label>
        <pre>{{ selected.output }}</pre>
      </div>
      <div v-if="selected.error" class="wf-step-block is-error">
        <label>错误</label>
        <pre>{{ selected.error }}</pre>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wf-trace { height: 100%; display: flex; flex-direction: column; min-height: 0; }
.wf-trace-scroll { flex: 1; overflow: auto; padding: 10px; }
.wf-trace-timeline { display: flex; flex-direction: column; gap: 6px; }
.wf-step-item {
  width: 100%;
  display: flex;
  gap: 8px;
  padding: 7px 8px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  text-align: left;
  cursor: pointer;
  color: rgb(var(--base-text-color));
}
.wf-step-item:hover { background: rgb(var(--base-text-color) / 4%); }
.wf-step-item.is-active { border-color: rgb(var(--primary-color) / 38%); background: rgb(var(--primary-color) / 6%); }
.wf-step-seq {
  width: 22px;
  height: 22px;
  flex: none;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  background: rgb(var(--base-text-color) / 7%);
  color: rgb(var(--base-text-color) / 65%);
}
.wf-step-item.is-success .wf-step-seq { background: rgb(var(--success-color) / 13%); color: rgb(var(--success-color)); }
.wf-step-item.is-error .wf-step-seq { background: rgb(var(--error-color) / 13%); color: rgb(var(--error-color)); }
.wf-step-item.is-warning .wf-step-seq { background: rgb(var(--warning-color) / 15%); color: rgb(var(--warning-color)); }
.wf-step-main { flex: 1; min-width: 0; }
.wf-step-title { display: flex; align-items: center; gap: 6px; }
.wf-step-title strong { font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wf-step-title em {
  font-style: normal;
  font-size: 9px;
  padding: 0 4px;
  border-radius: 4px;
  background: rgb(var(--base-text-color) / 6%);
  color: rgb(var(--base-text-color) / 48%);
}
.wf-step-sub { display: flex; align-items: center; gap: 8px; margin-top: 3px; }
.wf-step-sub span { display: inline-flex; align-items: center; gap: 3px; font-size: 10px; color: rgb(var(--base-text-color) / 42%); }
.wf-debug-empty { padding: 46px 20px; text-align: center; color: rgb(var(--base-text-color) / 45%); }
.wf-debug-empty-title { font-size: 13px; font-weight: 600; margin-bottom: 6px; }
.wf-debug-empty p { margin: 0; font-size: 11px; line-height: 18px; }
.wf-step-detail {
  flex: none;
  max-height: 44%;
  overflow: auto;
  padding: 10px;
  border-top: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--base-text-color) / 2%);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.wf-step-detail-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.wf-step-detail-head strong { font-size: 12px; }
.wf-step-detail-actions { display: flex; align-items: center; gap: 6px; }
.wf-step-detail-actions button {
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: rgb(var(--base-text-color) / 55%);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.wf-step-detail-actions button:hover { background: rgb(var(--base-text-color) / 8%); color: rgb(var(--base-text-color)); }
.wf-step-block label { display: block; font-size: 10px; color: rgb(var(--base-text-color) / 45%); margin-bottom: 4px; }
.wf-step-block pre {
  margin: 0;
  max-height: 150px;
  overflow: auto;
  padding: 8px;
  border-radius: 7px;
  border: 1px solid rgb(var(--base-text-color) / 8%);
  background: rgb(var(--container-bg-color));
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10px;
  line-height: 16px;
  white-space: pre-wrap;
  word-break: break-word;
}
.wf-step-block.is-error pre { color: rgb(var(--error-color)); border-color: rgb(var(--error-color) / 30%); }
</style>