<script setup lang="ts">
/**
 * IM AI 原生操作投影条。
 * 20261226-chenweihua：只消费后端已注册 Action 与自主智能体的投影结果；草稿通过 draft 事件回填输入框，
 * 本组件不持有发送消息的能力，也不内置指标或业务规则，失败/超时统一回落人工聊天。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NInput } from 'naive-ui';
import {
  checkImAiSensitive,
  createImAiDraft,
  fetchImAiContext,
  fetchImAiGovernance,
  fetchImAiSummary,
  fetchImAiTodos,
  runImAiAgent
} from '@/service/api/im-ai-native';
import type {
  ImAiAgentRunResult,
  ImAiContextResult,
  ImAiConversationQuery,
  ImAiDraftResult,
  ImAiGovernanceResult,
  ImAiHandoffPayload,
  ImAiSensitiveResult,
  ImAiSummaryResult,
  ImAiTodoResult
} from '@/types/api/im-ai-native';

type ActionKind = 'summary' | 'todos' | 'context' | 'draft' | 'agent';

interface LineItem {
  label: string;
  text: string;
}

const props = withDefaults(
  defineProps<{
    sessionId: string;
    sessionType?: string;
    disabled?: boolean;
  }>(),
  { sessionType: 'friend', disabled: false }
);

const emit = defineEmits<{
  (e: 'draft', text: string): void;
  (e: 'handoff', payload: ImAiHandoffPayload): void;
}>();

const TIMEOUT_MS = 8000;
const AGENT_TIMEOUT_MS = 45000;

/**
 * 20261227-chenweihua：智能体快捷指令。
 * 统一走已接入大模型的 /im/ai-native/agent/run，仅在前端预设提示词，
 * 不新增后端接口；结果仍遵循「草稿不自动发送、低置信转人工」约束。
 */
const AGENT_PRESETS = [
  { key: 'reply', label: '总结并起草回复', prompt: '总结当前会话并起草一条人工确认用回复' },
  { key: 'todos', label: '提炼待办', prompt: '提取当前会话中的待办事项、负责人和截止时间，列出待确认候选' },
  { key: 'polish', label: '多种语气回复', prompt: '给出三种不同语气的回复草稿：正式、简洁、委婉，供人工选择' },
  { key: 'translate', label: '翻译成英文', prompt: '将最近关键消息翻译成英文，并用中文给出简要摘要' },
  { key: 'risk', label: '风险与承诺检查', prompt: '分析当前会话中的风险、敏感表述和潜在承诺，给出提醒与建议' },
  { key: 'issues', label: '梳理问题诉求', prompt: '梳理对方提出的问题与诉求，逐条列出并给出回应建议' }
] as const;
type AgentPresetKey = (typeof AGENT_PRESETS)[number]['key'];

const busy = ref(false);
const activeAction = ref<ActionKind | null>(null);
/** 当前执行中的快捷指令 key，用于高亮对应指令按钮 */
const activePreset = ref<AgentPresetKey | ''>('');
const errorMessage = ref('');
const lines = ref<LineItem[]>([]);
const draftHint = ref('');
const agentRequest = ref('');
const draftNotice = ref('');
const governance = ref<ImAiGovernanceResult | null>(null);
let requestSeq = 0;

const entryEnabled = computed(() => governance.value?.enabled !== false);
const canRun = computed(() => Boolean(props.sessionId) && !props.disabled && !busy.value && entryEnabled.value);
const canDraft = computed(
  () => canRun.value && (governance.value?.allowedActions ?? ['im.reply.draft']).includes('im.reply.draft')
);

async function loadGovernance() {
  try {
    governance.value = await withTimeout(fetchImAiGovernance());
  } catch {
    errorMessage.value = 'AI 入口暂不可用，请使用传统聊天';
  }
}

onMounted(loadGovernance);

watch(
  () => [props.sessionId, props.sessionType],
  () => {
    requestSeq += 1;
    busy.value = false;
    activeAction.value = null;
    activePreset.value = '';
    errorMessage.value = '';
    lines.value = [];
    draftNotice.value = '';
    draftHint.value = '';
    agentRequest.value = '';
  }
);

function withTimeout<T>(promise: Promise<T>, timeout = TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error('AI 投影响应超时')), timeout);
    promise.then(
      value => {
        window.clearTimeout(timer);
        resolve(value);
      },
      err => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function queryParams(): ImAiConversationQuery {
  return {
    sessionId: props.sessionId,
    sessionType: props.sessionType === 'group' ? 'group' : 'friend',
    limit: 20
  };
}

function newRequestKey(): string {
  const cryptoObj = window.crypto as Crypto | undefined;
  return typeof cryptoObj?.randomUUID === 'function'
    ? cryptoObj.randomUUID()
    : `im-draft-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function showError(err: unknown) {
  const message = err instanceof Error ? err.message : 'AI 投影暂不可用';
  errorMessage.value = `${message}，请直接手动聊天或稍后重试`;
}

function showSummary(res: ImAiSummaryResult) {
  const items: LineItem[] = [{ label: '消息', text: `${res.messageCount} 条 / ${res.participantCount} 人` }];
  if (res.firstAt && res.lastAt) {
    items.push({ label: '区间', text: `${res.firstAt} ~ ${res.lastAt}` });
  }
  res.highlights.forEach((h, idx) => {
    items.push({ label: `摘要 ${idx + 1}`, text: h.content || '' });
  });
  lines.value = items;
}

function showTodos(res: ImAiTodoResult) {
  lines.value = res.items.length
    ? res.items.map(item => ({
        label: item.needsConfirmation ? '低置信·待确认' : '候选',
        text: item.text
      }))
    : [{ label: '候选', text: '当前会话没有识别到待办候选' }];
}

function showContext(res: ImAiContextResult) {
  lines.value = [
    { label: '来源', text: res.source },
    { label: '参与人', text: res.participants.join('、') || '无' },
    ...res.messages.slice(-3).map(msg => ({
      label: String(msg.sendTime || msg.timestamp || '消息'),
      text: String(msg.content || '')
    }))
  ];
}

async function applyDraft(res: ImAiDraftResult) {
  // 20261226-chenweihua：后端声明 autoSend=true 时拒绝回填，守住「草稿不自动发送」的边界。
  if (res.autoSend !== false) {
    throw new Error('草稿响应违反不自动发送约束');
  }
  const text = (res.draftText || '').trim();
  if (!text) {
    lines.value = [{ label: '草稿', text: '没有可回填的草稿内容，请手动输入' }];
    return;
  }
  emit('draft', text);
  draftNotice.value = res.needsReview ? '草稿已填入输入框，请确认后自行发送' : '草稿已填入输入框';
  lines.value = [{ label: '草稿', text }];
}

function showAgentResult(res: ImAiAgentRunResult): LineItem[] {
  const items: LineItem[] = [];
  const model = res.model || {};
  const label = res.modelLive ? '智能体 · 实时模型' : '智能体 · 降级';
  items.push({
    label,
    text: `${String(model.model || 'unknown')} · 工具调用 ${res.toolCalls} 次 · 置信度 ${res.confidence}`
  });
  if (res.summary) items.push({ label: '智能体摘要', text: res.summary });
  if (Array.isArray(res.todos)) {
    res.todos.slice(0, 5).forEach((todo, idx) => {
      items.push({
        label: `待办候选 ${idx + 1}`,
        text: typeof todo === 'string' ? todo : String((todo as any)?.text || '')
      });
    });
  }
  res.trace.slice(0, 4).forEach(step => {
    items.push({ label: `规划 ${step.step} · ${step.tool}`, text: step.thought || '已选择工具' });
  });
  if (res.handoff || res.degraded || res.lowConfidence) {
    items.push({ label: '转人工', text: res.handoffReason || res.modelError || '低置信度，请人工确认' });
  }
  return items;
}

async function runAgent() {
  const res = await withTimeout(
    runImAiAgent({
      sessionId: props.sessionId,
      sessionType: props.sessionType === 'group' ? 'group' : 'friend',
      userRequest: agentRequest.value.trim() || '总结当前会话并起草一条人工确认用回复',
      requestKey: newRequestKey(),
      limit: 20
    }),
    AGENT_TIMEOUT_MS
  );
  // 20261226-chenweihua：自治智能体同样受「不自动发送」约束，降级或转人工时不回填草稿。
  if (res.autoSend !== false) {
    throw new Error('智能体响应违反不自动发送约束');
  }
  lines.value = showAgentResult(res);
  const draftText = res.draftText?.trim();
  if (!res.degraded && !res.handoff && draftText) {
    // 20261227-chenweihua：大模型生成的草稿同时在结果区展示并回填输入框，避免只弹一行提示看不到内容
    lines.value = [...lines.value, { label: '草稿', text: draftText }];
    emit('draft', draftText);
    draftNotice.value = '智能体草稿已填入输入框，请确认后自行发送';
  } else if (res.handoff || res.degraded) {
    draftNotice.value = '智能体已转人工，传统聊天可继续办理';
  }
}

/** 20261227-chenweihua：一键执行快捷指令——把预设提示词写入输入框并交给大模型智能体规划 */
function runAgentPreset(preset: (typeof AGENT_PRESETS)[number]) {
  if (!canRun.value) return;
  agentRequest.value = preset.prompt;
  run('agent', preset.key);
}

async function run(action: ActionKind, presetKey: AgentPresetKey | '' = '') {
  if (!canRun.value) return;
  requestSeq += 1;
  const seq = requestSeq;
  busy.value = true;
  activeAction.value = action;
  activePreset.value = action === 'agent' ? presetKey : '';
  errorMessage.value = '';
  draftNotice.value = '';
  try {
    if (action === 'summary') {
      showSummary(await withTimeout(fetchImAiSummary(queryParams())));
    } else if (action === 'todos') {
      showTodos(await withTimeout(fetchImAiTodos(queryParams())));
    } else if (action === 'context') {
      showContext(await withTimeout(fetchImAiContext(queryParams())));
    } else if (action === 'agent') {
      await runAgent();
    } else {
      const hint = draftHint.value.trim();
      if (hint) {
        const check: ImAiSensitiveResult = await withTimeout(checkImAiSensitive(hint));
        if (check.blocked) {
          lines.value = [{ label: '拦截', text: `草稿要点未通过检查：${check.reasons.join('、')}` }];
          return;
        }
      }
      await applyDraft(
        await withTimeout(
          createImAiDraft({
            sessionId: props.sessionId,
            content: hint || undefined,
            requestKey: newRequestKey()
          })
        )
      );
    }
  } catch (err) {
    if (seq === requestSeq) {
      lines.value = [];
      showError(err);
    }
  } finally {
    if (seq === requestSeq) {
      busy.value = false;
      activeAction.value = null;
      activePreset.value = '';
    }
  }
}

function handoff() {
  // 20261226-chenweihua：转人工携带会话、已填要点、规则结果与 traceId，由父组件回填原输入框继续办理。
  emit('handoff', {
    sessionId: props.sessionId,
    sessionType: props.sessionType || 'friend',
    action: activeAction.value || 'manual',
    traceId: governance.value?.traceId,
    context: [...lines.value]
  });
  errorMessage.value = '';
  lines.value = [];
  draftNotice.value = '';
}

/**
 * 20261227-chenweihua：清空当前 AI 结果区与提示信息（不影响会话、治理状态与已回填输入框）。
 * 同时递增 requestSeq 使进行中的请求结果失效，避免清空后旧响应又把结果写回来。
 */
function clearResult() {
  requestSeq += 1;
  busy.value = false;
  activeAction.value = null;
  activePreset.value = '';
  errorMessage.value = '';
  lines.value = [];
  draftNotice.value = '';
}
</script>

<template>
  <div class="im-ai-native-bar">
    <div v-if="!entryEnabled" class="ai-bar-notice">
      AI 入口已关闭（{{ governance?.stage || 'G0' }} 门控），传统聊天可继续办理
    </div>
    <div v-else class="ai-bar-row">
      <span class="ai-bar-label">AI 投影 · {{ governance?.stage || 'G1' }}</span>
      <NButton size="tiny" quaternary :disabled="!canRun" @click="run('summary')">
        {{ activeAction === 'summary' ? '读取中…' : '会话摘要' }}
      </NButton>
      <NButton size="tiny" quaternary :disabled="!canRun" @click="run('todos')">
        {{ activeAction === 'todos' ? '读取中…' : '待办候选' }}
      </NButton>
      <NButton size="tiny" quaternary :disabled="!canRun" @click="run('context')">
        {{ activeAction === 'context' ? '读取中…' : '会话上下文' }}
      </NButton>
      <NInput
        v-model:value="draftHint"
        size="tiny"
        class="ai-draft-hint"
        placeholder="回复要点（可选）"
        :disabled="!canDraft"
        @keyup.enter="run('draft')"
      />
      <NButton size="tiny" tertiary :disabled="!canDraft" @click="run('draft')">
        {{ activeAction === 'draft' ? '生成中…' : '生成草稿' }}
      </NButton>
      <NButton v-if="errorMessage || lines.length" size="tiny" quaternary @click="handoff">人工接手</NButton>
      <!-- 20261227-chenweihua：清除结果区/提示信息，方便重新生成 -->
      <NButton v-if="errorMessage || lines.length || draftNotice" size="tiny" quaternary @click="clearResult">
        清空
      </NButton>
    </div>
    <div v-if="entryEnabled" class="ai-bar-row agent-row">
      <span class="ai-bar-label">自主智能体</span>
      <NInput
        v-model:value="agentRequest"
        size="tiny"
        class="ai-agent-request"
        placeholder="告诉智能体要做什么（如：总结并起草回复）"
        :disabled="!canRun"
        @keyup.enter="run('agent')"
      />
      <NButton size="tiny" tertiary type="primary" :disabled="!canRun" @click="run('agent')">
        {{ activeAction === 'agent' && !activePreset ? '智能体规划中…' : '智能体办理' }}
      </NButton>
    </div>
    <!-- 20261227-chenweihua：大模型快捷指令，点击即执行，覆盖总结/待办/多语气回复/翻译/风险/诉求等场景 -->
    <div v-if="entryEnabled" class="ai-bar-row ai-preset-row">
      <span class="ai-bar-label">快捷指令</span>
      <NButton
        v-for="preset in AGENT_PRESETS"
        :key="preset.key"
        size="tiny"
        quaternary
        class="ai-preset-btn"
        :class="{ 'is-active': activePreset === preset.key }"
        :disabled="!canRun"
        :title="preset.prompt"
        @click="runAgentPreset(preset)"
      >
        {{ activePreset === preset.key ? '处理中…' : preset.label }}
      </NButton>
    </div>
    <div v-if="errorMessage" class="ai-bar-notice warn">
      {{ errorMessage }}
      <NButton size="tiny" quaternary @click="handoff">携带上下文转人工</NButton>
    </div>
    <div v-else-if="draftNotice" class="ai-bar-notice">{{ draftNotice }}</div>
    <div v-if="lines.length" class="ai-bar-result">
      <div v-for="(line, index) in lines" :key="`${line.label}-${index}`" class="ai-bar-line">
        <span class="ai-bar-line-label">{{ line.label }}</span>
        <span class="ai-bar-line-text">{{ line.text }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.im-ai-native-bar {
  flex-shrink: 0;
  border-top: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  padding: 6px 10px;
}
.ai-bar-row {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
/* 20261227-chenweihua：行与行之间增加间距并用虚线分隔，避免多行 AI 功能挤在一起 */
.ai-bar-row + .ai-bar-row {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--line-color);
}
.ai-bar-label {
  font-size: 12px;
  color: var(--text-3);
  margin-right: 2px;
}
.ai-draft-hint {
  width: 160px;
  min-width: 100px;
  flex: 0 1 160px;
}
.ai-agent-request {
  width: 260px;
  min-width: 140px;
  flex: 0 1 260px;
}
/* 当前正在执行的快捷指令高亮主题色 */
.ai-preset-btn.is-active {
  color: rgb(var(--primary-color));
  background: var(--fill-2);
}
.ai-bar-notice {
  font-size: 11px;
  color: var(--text-3);
  padding: 4px 2px 0;
}
.ai-bar-notice.warn {
  color: #d46b08;
}
.ai-bar-result {
  max-height: 120px;
  overflow-y: auto;
  margin-top: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  background: var(--fill-2);
}
.ai-bar-line {
  display: flex;
  gap: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-1);
}
.ai-bar-line-label {
  flex-shrink: 0;
  color: var(--text-3);
}
.ai-bar-line-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
