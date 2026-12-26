<script setup lang="ts">
/**
 * 工作流测试运行弹窗。20261221-chenweihua：支持整稿运行与单步调试；
 * 单步时保存后端返回的 state 令牌，逐步续跑并累计展示每个节点的输入输出与耗时。
 */
import { ref, watch } from 'vue';
import { NButton, NInput, NModal, NSpace, NSwitch, NTag, useMessage } from 'naive-ui';
import { testRunWorkflow } from '@/service/api/ai';
import type { AiWorkflowStep, AiWorkflowTestResult } from '@/types/api/ai';
import { errText, statusLabel, statusTagType } from '../shared';

const props = defineProps<{ show: boolean; workflowId: string }>();
const emit = defineEmits<{ (e: 'update:show', value: boolean): void }>();

defineOptions({ name: 'AiWorkflowTestModal' });

const message = useMessage();
const input = ref('');
const lastInput = ref('');
const draft = ref(true);
const running = ref(false);
const result = ref<AiWorkflowTestResult | null>(null);
const stateToken = ref('');
const nextNodeId = ref('');
const steps = ref<AiWorkflowStep[]>([]);

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    input.value = '';
    lastInput.value = '';
    draft.value = true;
    result.value = null;
    stateToken.value = '';
    nextNodeId.value = '';
    steps.value = [];
  }
);

function isPaused(): boolean {
  return Boolean(stateToken.value);
}

function isTerminal(): boolean {
  const status = result.value?.status;
  return Boolean(status) && status !== 'PAUSED';
}

async function run(singleStep: boolean): Promise<void> {
  if (running.value) return;
  if (!props.workflowId) {
    message.warning('请先保存工作流');
    return;
  }
  const text = stateToken.value ? lastInput.value || input.value : input.value;
  if (!text.trim()) {
    message.warning('请输入测试输入');
    return;
  }
  running.value = true;
  try {
    const body: Record<string, unknown> = {
      input: text.trim(),
      draft: draft.value,
      singleStep
    };
    if (stateToken.value) body.state = stateToken.value;
    const res = await testRunWorkflow(props.workflowId, body);
    if (!stateToken.value) {
      lastInput.value = text.trim();
      steps.value = [];
    }
    result.value = res;
    if (Array.isArray(res.steps)) steps.value = [...steps.value, ...res.steps];
    if (res.status === 'PAUSED' && res.state) {
      stateToken.value = res.state;
      nextNodeId.value = res.nextNodeId || '';
    } else {
      stateToken.value = '';
      nextNodeId.value = '';
    }
  } catch (e) {
    message.error(errText(e));
  } finally {
    running.value = false;
  }
}

function stepText(value: string | null, max = 300): string {
  if (!value) return '-';
  return value.length > max ? `${value.slice(0, max)}…` : value;
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="测试运行"
    style="width: 780px"
    @update:show="value => emit('update:show', value)"
  >
    <div class="test-options">
      <span class="test-label">运行版本</span>
      <NSwitch v-model:value="draft" size="small" :disabled="isPaused()" />
      <span>{{ draft ? '草稿（当前编辑内容）' : '已发布版本' }}</span>
      <span v-if="isPaused()" class="test-paused">已暂停，下一节点：{{ nextNodeId || '-' }}</span>
    </div>
    <NInput
      v-model:value="input"
      type="textarea"
      :rows="3"
      :disabled="isPaused()"
      placeholder="输入测试问题，将作为 {{input}} 传入流程"
    />
    <div v-if="result" class="test-result">
      <NSpace align="center" wrap>
        <NTag :type="statusTagType(result.status)" round size="small">{{ statusLabel(result.status) }}</NTag>
        <span class="test-meta">Token：{{ result.promptTokens }} / {{ result.completionTokens }}</span>
        <span v-if="result.approvalId" class="test-meta">
          审批单：{{ result.approvalId }}（请到写操作审批 / 我的审批处理）
        </span>
      </NSpace>
      <pre v-if="result.output" class="test-pre">{{ result.output }}</pre>
      <pre v-if="result.error" class="test-pre is-error">{{ result.error }}</pre>
      <div v-if="steps.length" class="test-steps">
        <div class="test-steps-title">执行轨迹（{{ steps.length }} 步）</div>
        <div v-for="(s, idx) in steps" :key="idx" class="test-step">
          <div class="test-step-head">
            <span class="test-step-seq">{{ idx + 1 }}</span>
            <NTag size="tiny" round :bordered="false">{{ s.stepType }}</NTag>
            <span class="test-step-name">{{ s.name || '-' }}</span>
            <NTag size="tiny" :type="statusTagType(s.status)" round>{{ statusLabel(s.status) }}</NTag>
            <span class="test-step-dur">{{ s.durationMs }}ms</span>
          </div>
          <div class="test-step-body">
            <div v-if="s.input">
              <span class="test-step-key">入参</span>
              {{ stepText(s.input) }}
            </div>
            <div v-if="s.output">
              <span class="test-step-key">出参</span>
              {{ stepText(s.output) }}
            </div>
            <div v-if="s.error" class="test-step-error">{{ s.error }}</div>
          </div>
        </div>
      </div>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">关闭</NButton>
        <NButton v-if="!isTerminal()" type="primary" :loading="running" @click="run(true)">
          {{ isPaused() ? '下一步' : '单步执行' }}
        </NButton>
        <NButton v-if="!isTerminal()" type="success" :loading="running" @click="run(false)">
          {{ isPaused() ? '继续运行到底' : '运行到底' }}
        </NButton>
        <NButton v-else secondary :loading="running" @click="run(false)">重新运行</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.test-options {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-size: 13px;
  flex-wrap: wrap;
}
.test-label {
  font-weight: 500;
}
.test-paused {
  margin-left: auto;
  color: #f0a020;
  font-size: 12px;
}
.test-result {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.test-meta {
  font-size: 12px;
  opacity: 0.65;
}
.test-pre {
  margin: 0;
  padding: 10px;
  border-radius: 6px;
  background: rgba(128, 128, 128, 0.1);
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  line-height: 1.6;
  max-height: 200px;
  overflow-y: auto;
}
.test-pre.is-error {
  color: #d03050;
}
.test-steps {
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 8px;
  padding: 8px;
  max-height: 260px;
  overflow-y: auto;
}
.test-steps-title {
  font-size: 12px;
  font-weight: 600;
  margin-bottom: 6px;
  opacity: 0.75;
}
.test-step {
  padding: 6px 8px;
  border-radius: 6px;
  background: rgba(128, 128, 128, 0.06);
  margin-bottom: 6px;
}
.test-step-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
}
.test-step-seq {
  width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  border-radius: 50%;
  background: rgba(128, 128, 128, 0.2);
  font-size: 11px;
}
.test-step-name {
  font-weight: 500;
}
.test-step-dur {
  margin-left: auto;
  opacity: 0.5;
  font-size: 11px;
}
.test-step-body {
  margin-top: 4px;
  font-size: 11px;
  line-height: 1.55;
  opacity: 0.8;
  word-break: break-word;
}
.test-step-key {
  display: inline-block;
  margin-right: 6px;
  padding: 0 4px;
  border-radius: 3px;
  background: rgba(128, 128, 128, 0.16);
  font-size: 10px;
}
.test-step-error {
  color: #d03050;
}
</style>
