<script setup lang="ts">
/**
 * IM AI 原生操作投影条。
 * 20261226-chenweihua：只消费后端已注册 Action 与自主智能体的投影结果；草稿通过 draft 事件回填输入框，
 * 本组件不持有发送消息的能力，也不内置指标或业务规则，失败/超时统一回落人工聊天。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NButton, NInput, NPopconfirm, NSelect } from 'naive-ui';
import {
  checkImAiSensitive,
  createImAiDraft,
  fetchImAiContext,
  fetchImAiGovernance,
  fetchImAiSummary,
  fetchImAiTodos,
  runImAiAgent
} from '@/service/api/im-ai-native';
import { useWecomIm } from '@/views/wecom/composables/useWecomIm';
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
import {
  type ImAiTakeoverLevel,
  addImAiReminder,
  clearImAiReminders,
  disableImAiL4,
  enableImAiL4,
  imAiReminders,
  imAiTakeover,
  isImAiL4Active,
  listImAiL4Sessions,
  removeImAiReminder
} from '../composables/useImAiTakeover';
import ImAiWorkspacePanel from './ImAiWorkspacePanel.vue';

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
  /** 20261227-chenweihua：L2/L3 接管下由人工确认后，把草稿交给父组件按常规发送流程发出 */
  (e: 'send-draft', text: string): void;
  /** 20261227-chenweihua：AI 工作台点击未读/未回复会话时通知父级切换会话 */
  (e: 'select-session', payload: { sessionId: string; type: string }): void;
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

/** 错误/失败提示文案（接管校验、草稿或智能体失败时展示） */
const errorMessage = ref('');

/** 20261227-chenweihua：AI 接管等级选项与风险提示（由本人启动并确认，可随时停止） */
const TAKEOVER_LEVELS = [
  { label: 'L1 辅助（摘要/草稿，不代办）', value: 'L1' },
  { label: 'L2 建议代办（提醒+确认发送）', value: 'L2' },
  { label: 'L3 受控托管（自动识别@我/待办）', value: 'L3' },
  { label: 'L4 全代理（自动回复发送，仅当前会话）', value: 'L4' }
];

const im = useWecomIm();

/** 20261228-chenweihua：当前会话是否已绑定 L4 全代理 */
const currentL4Active = computed(() => isImAiL4Active(props.sessionId, props.sessionType));
/** 当前会话实际生效的接管等级：L4 优先于全局 L1-L3 选择 */
const activeTakeoverLevel = computed<ImAiTakeoverLevel>(() => (currentL4Active.value ? 'L4' : imAiTakeover.level));
/** 当前会话是否处于接管中（L4 会话级；L1-L3 仍为全局开关） */
const takeoverActive = computed(() => currentL4Active.value || (imAiTakeover.enabled && imAiTakeover.level !== 'L4'));
/** 其他会话的 L4 接管数量，用于提示用户为何暂不能切换其他等级 */
const otherL4Count = computed(() => {
  const all = listImAiL4Sessions();
  return currentL4Active.value ? all.length - 1 : all.length;
});
/** 选择框在 L4 会话激活时固定展示 L4，避免全局等级变化掩盖当前会话实际状态 */
const takeoverLevelModel = computed<ImAiTakeoverLevel>({
  get: () => (currentL4Active.value ? 'L4' : imAiTakeover.level),
  set: value => {
    imAiTakeover.level = value;
  }
});

const takeoverRisk = computed(() => {
  const level = activeTakeoverLevel.value;
  if (level === 'L4') {
    return 'AI 将以本人身份全权代理当前单聊/群聊：自动生成并发送回复、识别并落库待办，仅接管当前会话，可随时停止';
  }
  if (level === 'L3') {
    return 'AI 将自动识别@我/待办并写入本机提醒，仍不会自动对外发送消息；请确认会话数据合规，可随时停止';
  }
  if (level === 'L2') {
    return 'AI 会将@我/待办记录为本机提醒，并允许你一键确认发送草稿；请勿在含敏感信息的会话滥用';
  }
  return 'AI 仅提供摘要与草稿回填，不执行发送与提醒写入';
});

/** 启动 AI 接管：只在用户确认风险提示后调用；L4 只绑定当前单聊/群聊 */
function startTakeover() {
  errorMessage.value = '';
  if (!props.sessionId) {
    errorMessage.value = '请先选择会话后再启动 AI 接管';
    return;
  }
  const level = takeoverLevelModel.value;
  if (level === 'L4') {
    // L4 与全局 L1-L3 不同时生效：启动全代理时关闭全局接管，只接管当前会话
    imAiTakeover.enabled = false;
    imAiTakeover.level = 'L4';
    enableImAiL4(props.sessionId, props.sessionType, sessionNameOf(props.sessionId));
    return;
  }
  if (listImAiL4Sessions().length) {
    errorMessage.value = '已有会话处于 L4 全代理，请先在该会话停止后再启用其他接管等级';
    return;
  }
  imAiTakeover.enabled = true;
}

/** 停止 AI 接管：L4 只解除当前会话，其他会话的 L4 继续生效；L1-L3 关闭全局开关 */
function stopTakeover() {
  cancelDelayedSend();
  if (currentL4Active.value) {
    disableImAiL4(props.sessionId, props.sessionType);
    return;
  }
  imAiTakeover.enabled = false;
}

/** 按会话 id 取名称（用于提醒展示），找不到时退回会话 id */
function sessionNameOf(sessionId: string): string {
  const list = im.chatList?.value || [];
  const found = list.find((item: any) => String(item.id) === String(sessionId));
  return found?.name || sessionId || '当前会话';
}

const busy = ref(false);
const activeAction = ref<ActionKind | null>(null);
/** 当前执行中的快捷指令 key，用于高亮对应指令按钮 */
const activePreset = ref<AgentPresetKey | ''>('');
const lines = ref<LineItem[]>([]);
const draftHint = ref('');
const agentRequest = ref('');
const draftNotice = ref('');
/** 当前待发送的 AI 草稿（仅草稿生成/智能体成功时写入，发送需 L2-L4 + 人工确认） */
const pendingDraft = ref('');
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
    pendingDraft.value = '';
    draftHint.value = '';
    agentRequest.value = '';
    // 切换会话时取消未完成的延迟发送，避免把草稿发到新会话
    cancelDelayedSend();
  }
);

/**
 * 20261227-chenweihua：L2-L4 接管下，监听会话列表里服务端下发的 @我 未读数，
 * 有人@我时自动记入本机提醒清单（同会话同文案去重），不自动发送任何消息。
 */
watch(
  () => (im.chatList?.value || []).map((chat: any) => `${chat.id}:${chat.mentionUnread || 0}`).join('|'),
  () => {
    if (!takeoverActive.value || activeTakeoverLevel.value === 'L1') return;
    (im.chatList?.value || []).forEach((chat: any) => {
      if (Number(chat.mentionUnread || 0) > 0) {
        const name = chat.name || String(chat.id);
        addImAiReminder(String(chat.id), name, `${name} 有人@我，请及时查看`);
      }
    });
  },
  { immediate: true }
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
  pendingDraft.value = text;
  draftNotice.value = res.needsReview ? '草稿已填入输入框，请确认后自行发送' : '草稿已填入输入框';
  lines.value = [{ label: '草稿', text }];
}

function showAgentResult(res: ImAiAgentRunResult): LineItem[] {
  const items: LineItem[] = [];
  const model = res.model || {};
  const label = res.degraded ? '智能体 · 降级' : res.modelLive ? '智能体 · 实时模型' : '智能体 · 转人工';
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
    pendingDraft.value = draftText;
    draftNotice.value = '智能体草稿已填入输入框，请确认后自行发送';
  } else if (res.handoff || res.degraded) {
    draftNotice.value = '智能体已转人工，传统聊天可继续办理';
  }
  // 20261227-chenweihua：L2-L4 接管下把智能体识别出的待办候选记入本机提醒，供后续跟进
  if (takeoverActive.value && activeTakeoverLevel.value !== 'L1' && Array.isArray(res.todos)) {
    const name = sessionNameOf(props.sessionId);
    res.todos.slice(0, 5).forEach(todo => {
      const text = typeof todo === 'string' ? todo : String((todo as any)?.text || '');
      addImAiReminder(props.sessionId, name, text);
    });
  }
}

/** 20261227-chenweihua：AI 工作台弹窗状态与默认页签 */
const workspaceVisible = ref(false);
const workspaceTab = ref<'unread' | 'todos' | 'recommend' | 'rules' | 'faq' | 'audit'>('unread');

/**
 * 20261227-chenweihua：AI 工作台采纳推荐/FAQ 答案后回填输入框。
 * 同步记为待发送草稿，L2/L3 下可由人工确认发送；任何情况下都不自动外发。
 */
function onWorkspaceDraft(text: string) {
  const content = text.trim();
  if (!content) return;
  emit('draft', content);
  pendingDraft.value = content;
  draftNotice.value = '已回填 AI 推荐回复，请确认后自行发送';
  lines.value = [{ label: 'AI 推荐', text: content }];
}

/** 20261227-chenweihua：延迟确认发送（5 秒可取消窗口），仅在 L2/L3 接管且已有草稿时使用 */
const delayedSendSeconds = ref(0);
let delayedSendTimer: number | null = null;

/** 打开 AI 工作台指定页签 */
function openWorkspace(tab: 'unread' | 'todos' | 'recommend' | 'rules' | 'faq' | 'audit') {
  workspaceTab.value = tab;
  workspaceVisible.value = true;
}

/** 停止延迟发送倒计时（取消/切会话/卸载时调用） */
function cancelDelayedSend() {
  if (delayedSendTimer !== null) {
    window.clearInterval(delayedSendTimer);
    delayedSendTimer = null;
  }
  delayedSendSeconds.value = 0;
}

/** 启动延迟发送：倒计时结束自动走 sendDraft（人工已点击触发，且可随时取消） */
function startDelayedSend() {
  if (!pendingDraft.value || !canRun.value) return;
  cancelDelayedSend();
  delayedSendSeconds.value = 5;
  delayedSendTimer = window.setInterval(() => {
    delayedSendSeconds.value -= 1;
    if (delayedSendSeconds.value <= 0) {
      cancelDelayedSend();
      sendDraft();
    }
  }, 1000);
}

/** 20261227-chenweihua：人工确认发送当前 AI 草稿（仅 L2/L3 接管下展示入口） */
function sendDraft() {
  cancelDelayedSend();
  const text = pendingDraft.value.trim();
  if (!text || !canRun.value) return;
  emit('send-draft', text);
  draftNotice.value = '草稿已提交发送';
  pendingDraft.value = '';
}

onBeforeUnmount(cancelDelayedSend);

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
  pendingDraft.value = '';
  cancelDelayedSend();
}

/**
 * 20261227-chenweihua：清空当前 AI 结果区与提示信息（不影响会话、治理状态与已回填输入框）。
 * 同时递增 requestSeq 使进行中的请求结果失效，避免清空后旧响应又把结果写回来。
 */
function clearResult() {
  cancelDelayedSend();
  requestSeq += 1;
  busy.value = false;
  activeAction.value = null;
  activePreset.value = '';
  errorMessage.value = '';
  lines.value = [];
  draftNotice.value = '';
  pendingDraft.value = '';
}
</script>

<template>
  <div class="im-ai-native-bar">
    <div v-if="!entryEnabled" class="ai-bar-notice">
      AI 入口已关闭（{{ governance?.stage || 'G0' }} 门控），传统聊天可继续办理
    </div>
    <!-- 20261228-chenweihua：右侧面板窄栏排版——按功能分区块，每块标题 + 等宽按钮网格 / 整行输入框，避免控件乱序换行 -->
    <template v-else>
      <!-- 区块一：AI 投影（摘要 / 待办 / 上下文 / 起草） -->
      <section class="ai-section">
        <div class="ai-section-head">
          <span class="ai-section-title">AI 投影</span>
          <span class="ai-stage-badge">{{ governance?.stage || 'G1' }}</span>
        </div>
        <div class="ai-btn-grid ai-btn-grid--three">
          <NButton size="small" quaternary :disabled="!canRun" @click="run('summary')">
            {{ activeAction === 'summary' ? '读取中…' : '会话摘要' }}
          </NButton>
          <NButton size="small" quaternary :disabled="!canRun" @click="run('todos')">
            {{ activeAction === 'todos' ? '读取中…' : '待办候选' }}
          </NButton>
          <NButton size="small" quaternary :disabled="!canRun" @click="run('context')">
            {{ activeAction === 'context' ? '读取中…' : '会话上下文' }}
          </NButton>
        </div>
        <div class="ai-field-row">
          <NInput
            v-model:value="draftHint"
            size="small"
            class="ai-draft-hint"
            placeholder="回复要点（可选）"
            :disabled="!canDraft"
            @keyup.enter="run('draft')"
          />
          <NButton size="small" tertiary type="primary" :disabled="!canDraft" @click="run('draft')">
            {{ activeAction === 'draft' ? '生成中…' : '生成草稿' }}
          </NButton>
        </div>
        <div v-if="errorMessage || lines.length" class="ai-inline-actions">
          <NButton size="tiny" quaternary @click="handoff">人工接手</NButton>
        </div>
      </section>

      <!-- 区块二：AI 接管——由本人选择等级并确认风险提示后启动，可随时停止；L4 只接管当前单聊/群聊 -->
      <section class="ai-section ai-takeover-row">
        <div class="ai-section-head">
          <span class="ai-section-title">AI 接管</span>
          <span v-if="takeoverActive" class="ai-takeover-badge">已启动 · {{ activeTakeoverLevel }}</span>
          <span v-else-if="otherL4Count > 0" class="ai-takeover-badge">L4 接管中 · {{ otherL4Count }}</span>
        </div>
        <div class="ai-field-row">
          <NSelect
            v-model:value="takeoverLevelModel"
            size="small"
            class="ai-takeover-level"
            :options="TAKEOVER_LEVELS"
            :consistent-menu-width="false"
            :disabled="takeoverActive"
          />
          <NPopconfirm v-if="!takeoverActive" @positive-click="startTakeover">
            <template #trigger>
              <NButton size="small" tertiary type="primary">启动接管</NButton>
            </template>
            风险提示：{{ takeoverRisk }}。确认由本人启动 AI 接管？
          </NPopconfirm>
          <NButton v-else size="small" tertiary type="error" @click="stopTakeover">停止接管</NButton>
        </div>
        <div v-if="takeoverActive" class="ai-bar-notice warn">风险提示：{{ takeoverRisk }}</div>
        <div v-else-if="otherL4Count > 0" class="ai-bar-notice">
          其他会话正在 L4 全代理；仅在该会话内停止后，才可切换其他接管等级
        </div>
      </section>

      <!-- 区块三：L2-L4 接管下的本机 AI 提醒（@我 / 智能体待办候选），可单条移除或全部清除 -->
      <section
        v-if="takeoverActive && activeTakeoverLevel !== 'L1' && imAiReminders.length"
        class="ai-section ai-reminder-row"
      >
        <div class="ai-section-head">
          <span class="ai-section-title">AI 提醒 · {{ imAiReminders.length }}</span>
          <NButton size="tiny" quaternary @click="clearImAiReminders">全部清除</NButton>
        </div>
        <div class="ai-reminder-list">
          <span v-for="item in imAiReminders.slice(0, 3)" :key="item.id" class="ai-reminder-item">
            <span class="ai-reminder-text" :title="`${item.sessionName}：${item.text}`">{{ item.text }}</span>
            <button type="button" class="ai-reminder-remove" title="移除提醒" @click="removeImAiReminder(item.id)">
              ×
            </button>
          </span>
        </div>
      </section>

      <!-- 区块四：自主智能体 -->
      <section class="ai-section agent-row">
        <div class="ai-section-head">
          <span class="ai-section-title">自主智能体</span>
        </div>
        <div class="ai-field-row">
          <NInput
            v-model:value="agentRequest"
            size="small"
            class="ai-agent-request"
            placeholder="告诉智能体要做什么"
            :disabled="!canRun"
            @keyup.enter="run('agent')"
          />
          <NButton size="small" tertiary type="primary" :disabled="!canRun" @click="run('agent')">
            {{ activeAction === 'agent' && !activePreset ? '规划中…' : '智能体办理' }}
          </NButton>
        </div>
      </section>

      <!-- 区块五：大模型快捷指令，点击即执行，覆盖总结/待办/多语气回复/翻译/风险/诉求等场景 -->
      <section class="ai-section ai-preset-row">
        <div class="ai-section-head">
          <span class="ai-section-title">快捷指令</span>
        </div>
        <div class="ai-btn-grid">
          <NButton
            v-for="preset in AGENT_PRESETS"
            :key="preset.key"
            size="small"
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
      </section>

      <!-- 区块六：AI 工作台入口（未读与我未回复 / 待办落库转日程 / 推荐回复 / 规则与摘要 / FAQ 管理 / 审计） -->
      <section class="ai-section ai-workspace-row">
        <div class="ai-section-head">
          <span class="ai-section-title">AI 工作台</span>
        </div>
        <div class="ai-btn-grid">
          <NButton size="small" tertiary type="primary" @click="openWorkspace('unread')">未读与我未回复</NButton>
          <NButton size="small" quaternary @click="openWorkspace('todos')">待办落库/转日程</NButton>
          <NButton size="small" quaternary @click="openWorkspace('recommend')">推荐回复</NButton>
          <NButton size="small" quaternary @click="openWorkspace('rules')">规则与摘要</NButton>
          <NButton size="small" quaternary @click="openWorkspace('faq')">FAQ 管理</NButton>
          <NButton size="small" quaternary @click="openWorkspace('audit')">AI 审计</NButton>
        </div>
      </section>

      <div v-if="errorMessage" class="ai-bar-notice warn">
        {{ errorMessage }}
        <NButton size="tiny" quaternary @click="handoff">携带上下文转人工</NButton>
      </div>
      <div v-else-if="draftNotice" class="ai-bar-notice">{{ draftNotice }}</div>

      <!-- AI 结果区 -->
      <section v-if="lines.length" class="ai-bar-result">
        <!-- 20261227-chenweihua：结果区右上角操作（蓝色清空；L2-L4 接管且存在草稿时显示确认发送/延迟发送） -->
        <div class="ai-bar-result-head">
          <template v-if="pendingDraft && takeoverActive && activeTakeoverLevel !== 'L1'">
            <!-- 20261227-chenweihua：延迟发送（5 秒可取消窗口），倒计时结束前可随时取消 -->
            <NButton
              v-if="delayedSendSeconds > 0"
              size="tiny"
              quaternary
              class="ai-result-send"
              @click="cancelDelayedSend"
            >
              取消延迟发送({{ delayedSendSeconds }}s)
            </NButton>
            <NButton v-else size="tiny" quaternary class="ai-result-send" :disabled="!canRun" @click="startDelayedSend">
              延迟5秒发送
            </NButton>
            <NPopconfirm @positive-click="sendDraft">
              <template #trigger>
                <NButton size="tiny" quaternary class="ai-result-send" :disabled="!canRun">发送草稿</NButton>
              </template>
              确认把草稿发送到当前会话？
            </NPopconfirm>
          </template>
          <NButton size="tiny" quaternary class="ai-result-clear" @click="clearResult">清空</NButton>
        </div>
        <div v-for="(line, index) in lines" :key="`${line.label}-${index}`" class="ai-bar-line">
          <span class="ai-bar-line-label">{{ line.label }}</span>
          <span class="ai-bar-line-text">{{ line.text }}</span>
        </div>
      </section>
    </template>
    <!-- 20261227-chenweihua：AI 工作台弹窗（内部数据按需加载，草稿回填走 onWorkspaceDraft，不自动发送） -->
    <ImAiWorkspacePanel
      v-model:show="workspaceVisible"
      :initial-tab="workspaceTab"
      :session-id="sessionId"
      :session-type="sessionType"
      :session-name="sessionNameOf(sessionId)"
      @draft="onWorkspaceDraft"
      @select-session="payload => emit('select-session', payload)"
    />
  </div>
</template>

<style scoped>
/* 20261228-chenweihua：右侧 AI 助理面板专用排版——竖向分块、统一间距与按钮栅格，适配 360px 窄栏 */
.im-ai-native-bar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 10px;
}
/* 每个功能区块独立成块，用虚线与上下区块分隔，视觉层次清晰 */
.ai-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ai-section + .ai-section {
  padding-top: 12px;
  border-top: 1px dashed var(--line-color);
}
.ai-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 20px;
}
.ai-section-title {
  font-size: 12px;
  font-weight: 600;
  line-height: 20px;
  color: var(--text-2);
}
/* 阶段徽标（G1 等），弱化展示不抢标题 */
.ai-stage-badge,
.ai-takeover-badge {
  flex-shrink: 0;
  font-size: 11px;
  line-height: 18px;
  padding: 0 7px;
  border-radius: 999px;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 10%);
}
/* 等宽按钮网格：默认两列，三个投影按钮用三列，保证按钮宽度一致不参差 */
.ai-btn-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.ai-btn-grid--three {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.ai-btn-grid :deep(.n-button) {
  width: 100%;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: var(--fill-2);
  font-size: 12px;
}
.ai-btn-grid :deep(.n-button:hover) {
  border-color: rgb(var(--primary-color) / 45%);
  color: rgb(var(--primary-color));
}
/* 主操作按钮（智能体/工作台/投影主入口）用主题蓝描边浅底区分层级 */
.ai-btn-grid :deep(.n-button.n-button--primary-type) {
  border-color: rgb(var(--primary-color) / 45%);
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 8%);
}
/* 当前正在执行的快捷指令高亮主题色 */
.ai-btn-grid :deep(.n-button.is-active) {
  border-color: rgb(var(--primary-color) / 45%);
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 10%);
}
/* 输入 + 操作按钮同一行，输入框自适应剩余宽度，按钮不压缩 */
.ai-field-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ai-field-row :deep(.n-input),
.ai-field-row :deep(.n-select) {
  flex: 1;
  min-width: 0;
  width: auto;
}
.ai-field-row :deep(.n-button) {
  flex-shrink: 0;
}
.ai-draft-hint,
.ai-agent-request,
.ai-takeover-level {
  width: auto;
  min-width: 0;
}
.ai-inline-actions {
  display: flex;
  justify-content: flex-end;
}
/* 本机 AI 提醒条目（单行省略，hover title 查看全文） */
.ai-reminder-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ai-reminder-item {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  max-width: 100%;
  padding: 2px 4px 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  color: var(--text-2);
  background: var(--fill-2);
}
.ai-reminder-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ai-reminder-remove {
  flex-shrink: 0;
  border: none;
  background: transparent;
  color: var(--text-3);
  font-size: 13px;
  line-height: 1;
  padding: 0 3px;
  cursor: pointer;
}
.ai-reminder-remove:hover {
  color: rgb(var(--primary-color));
}
.ai-bar-notice {
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-3);
  padding: 0 2px;
}
.ai-bar-notice.warn {
  color: #d46b08;
}
/* AI 结果区：卡片化展示，长文本允许换行，避免窄栏截断 */
.ai-bar-result {
  max-height: 240px;
  overflow-y: auto;
  padding: 8px 10px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  background: var(--fill-2);
}
/* 20261227-chenweihua：结果区头部操作固定在右上角 */
.ai-bar-result-head {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 6px;
}
.ai-result-clear,
.ai-result-send {
  color: rgb(var(--primary-color));
}
.ai-result-clear:hover,
.ai-result-send:hover {
  color: rgb(var(--primary-color));
}
.ai-bar-line {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-1);
}
.ai-bar-line + .ai-bar-line {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--line-color);
}
.ai-bar-line-label {
  font-size: 11px;
  color: var(--text-3);
}
.ai-bar-line-text {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
