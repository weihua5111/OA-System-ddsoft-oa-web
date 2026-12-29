<script setup lang="ts">
/**
 * 员工智能助手。20261221-chenweihua：左侧会话与智能体选择，右侧复用 AiChatPanel 流式对话；
 * 首次发送时后端创建会话并返回 conversationId，前端收到 meta 后刷新会话列表。
 */
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NCard, useMessage } from 'naive-ui';
import {
  deleteConversation,
  fetchChatAgents,
  fetchConversations,
  fetchMessages,
  sendFeedback,
  updateConversation
} from '@/service/api/ai';
import { fetchWorkAiModels } from '@/service/api/workai';
import type { AiChatAgent, AiConversation, AiMessage } from '@/types/api/ai';
import { errText } from '../shared';
import { AI_CHAT_SKILLS, AI_CHAT_TEMPLATES } from '../chat-options';
import type { AiChatModelOption } from '../chat-options';
import { collectAiPageContext, getAiPageAction, listAiPageActions, useAiPageBridge } from '../embed/pageBridge';
import { useApprovalActions } from '../composables/useApprovalActions';
import { useAiStream } from '../composables/useAiStream';
import type { StreamChatItem } from '../composables/useAiStream';
import AiChatPanel from '../components/AiChatPanel.vue';
import AssistantSidebar from './AssistantSidebar.vue';

/** 20261229-chenweihua：被 AI 工作台内嵌时隐藏页头，独立 /ai/assistant 路由保持原样 */
withDefaults(defineProps<{ hideHead?: boolean }>(), { hideHead: false });
defineOptions({ name: 'AiAssistantPage' });
const message = useMessage();
const route = useRoute();
const { items, streaming, send, stop, reset } = useAiStream();
const {
  busyId: approvalBusyId,
  canApprove,
  canReject,
  approve: approveApprovalAction,
  reject: rejectApprovalAction
} = useApprovalActions();

const agents = ref<AiChatAgent[]>([]);
const conversations = ref<AiConversation[]>([]);
/** 可用模型列表（由原智能工作台去重整合，空列表时走智能体默认绑定模型） */
const models = ref<AiChatModelOption[]>([]);
const selectedAgentId = ref('');
const activeConversationId = ref('');
const loadingMessages = ref(false);
const panelRef = ref<InstanceType<typeof AiChatPanel> | null>(null);

/** 20261230-chenweihua：页面助手返回的穿透操作待确认项，确认后才执行 */
interface PendingPageAction {
  code: string;
  name: string;
  description: string;
  args: Record<string, unknown>;
  confirmText: string;
}
const ACTION_RE = /\[\[PAGE_ACTION\]\]([\s\S]*?)\[\[\/PAGE_ACTION\]\]/g;
const pendingAction = ref<PendingPageAction | null>(null);

const activeAgent = computed(() => agents.value.find(a => a.id === selectedAgentId.value) || null);
const welcomeText = computed(
  () =>
    activeAgent.value?.welcome ||
    '你好，我是企业 AI 助手。选择智能体后可以直接提问，也可以让我帮你查制度、写材料、办流程。'
);
const suggestions = computed(() => activeAgent.value?.suggestions || []);

function toStreamItem(m: AiMessage): StreamChatItem {
  return {
    key: m.id,
    role: m.role === 'user' ? 'user' : 'assistant',
    content: m.content || '',
    reasoning: m.reasoning || '',
    tools: Array.isArray(m.toolCalls) ? m.toolCalls : [],
    citations: Array.isArray(m.citations) ? m.citations : [],
    approval: m.approvalId
      ? {
          id: m.approvalId,
          toolCode: '',
          toolName: '写操作审批',
          summary: '该回复触发了写操作，需审批后继续执行，请到「我的空间 - 我的审批」处理。',
          status: 'PENDING'
        }
      : null,
    status: 'done',
    error: '',
    messageId: m.id,
    runId: m.runId || undefined,
    feedback: m.feedback,
    feedbackReason: m.feedbackReason,
    promptTokens: m.promptTokens,
    completionTokens: m.completionTokens
  };
}

async function loadConversations(): Promise<void> {
  try {
    conversations.value = await fetchConversations();
  } catch (e) {
    message.error(errText(e));
  }
}

/** 加载可选模型：优先展示可用模型，key 拆出 providerKey/modelKey 供后端精确选模型 */
async function loadModels(): Promise<void> {
  try {
    const list = await fetchWorkAiModels();
    models.value = list
      .filter(m => m.available)
      .map(m => ({
        key: m.key,
        label: m.label || m.description || m.key,
        providerKey: m.providerKey,
        modelKey: m.key.split(':').slice(1).join(':')
      }));
  } catch {
    // 模型列表获取失败不影响智能体默认模型对话
    models.value = [];
  }
}

async function loadMessages(conversationId: string): Promise<void> {
  loadingMessages.value = true;
  try {
    const list = await fetchMessages(conversationId);
    items.value = list.map(toStreamItem);
    await nextTick();
  } catch (e) {
    message.error(errText(e));
  } finally {
    loadingMessages.value = false;
  }
}

async function onSelectConversation(conv: AiConversation): Promise<void> {
  if (streaming.value) {
    message.warning('请先停止当前生成');
    return;
  }
  activeConversationId.value = conv.id;
  if (conv.agentId && agents.value.some(a => a.id === conv.agentId)) {
    selectedAgentId.value = conv.agentId;
  }
  await loadMessages(conv.id);
}

function onNewConversation(): void {
  if (streaming.value) stop();
  activeConversationId.value = '';
  pendingAction.value = null;
  reset();
}

function onAgentChange(): void {
  if (streaming.value) {
    message.warning('请先停止当前生成');
    return;
  }
  activeConversationId.value = '';
  pendingAction.value = null;
  reset();
}

/** 20261230-chenweihua：在对话流中插入本地提示消息（动作确认结果/失败原因） */
function pushLocal(text: string): void {
  items.value.push({
    key: `local_${Date.now()}_${items.value.length}`,
    role: 'assistant',
    local: true,
    content: text,
    reasoning: '',
    tools: [],
    approval: null,
    status: 'done',
    error: ''
  });
}

/** 20261230-chenweihua：组装当前页面上下文，供内嵌/独立智能助手理解页面内容 */
function buildPageContext(): Record<string, unknown> {
  const routeMeta = route.meta as Record<string, unknown>;
  return {
    routePath: route.path,
    routeName: typeof route.name === 'string' ? route.name : '',
    title: typeof routeMeta.title === 'string' ? routeMeta.title : document.title,
    ...collectAiPageContext()
  };
}

/** 20261230-chenweihua：解析回复末尾的页面动作标记，剥离标记并生成待确认动作 */
function handleActionMarkers(item: StreamChatItem): void {
  if (item.status !== 'done' || !item.content.includes('[[PAGE_ACTION]]')) return;
  const matches = [...item.content.matchAll(ACTION_RE)];
  item.content = item.content.replace(ACTION_RE, '').trim();
  if (!matches.length) return;
  let parsed: unknown = null;
  try {
    parsed = JSON.parse((matches[0][1] || '').trim());
  } catch {
    pushLocal('⚠️ 助手返回的页面动作格式无效，已忽略');
    return;
  }
  const payload = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  const code = typeof payload?.action === 'string' ? payload.action : '';
  const argsRaw = payload?.args;
  const args = argsRaw && typeof argsRaw === 'object' ? (argsRaw as Record<string, unknown>) : {};
  if (!code) {
    pushLocal('⚠️ 助手返回的页面动作缺少 action 编码，已忽略');
    return;
  }
  const def = getAiPageAction(code);
  if (!def) {
    pushLocal(`当前页面不支持动作「${code}」，未执行。你可以直接告诉助手换一种方式。`);
    return;
  }
  pendingAction.value = {
    code: def.code,
    name: def.name,
    description: def.description,
    args,
    confirmText: def.confirmText || `确认执行「${def.name}」？`
  };
}

/** 20261230-chenweihua：确认执行页面动作，动作内再次校验权限与页面状态 */
async function confirmAction(): Promise<void> {
  const pending = pendingAction.value;
  if (!pending) return;
  pendingAction.value = null;
  const def = getAiPageAction(pending.code);
  if (!def) {
    pushLocal(`动作「${pending.name}」已失效或当前页面已更换，未执行`);
    return;
  }
  try {
    const result = await def.run(pending.args);
    pushLocal(`已执行「${def.name}」${result ? `：${String(result)}` : ''}`);
  } catch (e) {
    pushLocal(`执行「${def.name}」失败：${errText(e)}`);
  }
}

function cancelAction(): void {
  const pending = pendingAction.value;
  pendingAction.value = null;
  if (pending) pushLocal(`已取消「${pending.name}」`);
}

async function doSend(
  content: string,
  images: string[],
  extra: { skillLabel?: string; providerKey?: string; modelKey?: string } = {}
): Promise<void> {
  if (streaming.value) return;
  if (!selectedAgentId.value) {
    message.warning('请先在左侧选择智能体');
    return;
  }
  const text = content || (images.length ? '请查看我上传的图片并回答' : '');
  if (!text) return;
  pendingAction.value = null;
  const body: Record<string, unknown> = {
    agentId: selectedAgentId.value,
    content: text,
    // 20261230-chenweihua：携带当前页面上下文与已注册动作，使智能助手能理解页面并穿透操作
    pageContext: buildPageContext()
  };
  const pageActions = listAiPageActions();
  if (pageActions.length) body.pageActions = pageActions;
  if (activeConversationId.value) body.conversationId = activeConversationId.value;
  if (images.length) body.images = images;
  // 原智能工作台的技能与模型选择：合并到智能助手后随请求透传给后端
  if (extra.skillLabel) body.skillLabel = extra.skillLabel;
  if (extra.providerKey && extra.modelKey) {
    body.providerKey = extra.providerKey;
    body.modelKey = extra.modelKey;
  }
  await send('/workai/assistant/chat/stream', body, {
    appendUser: text,
    onMeta: meta => {
      if (meta.conversationId && meta.conversationId !== activeConversationId.value) {
        activeConversationId.value = meta.conversationId;
        loadConversations();
      }
    },
    onFinished: item => {
      if (!item) return;
      handleActionMarkers(item);
      if (item.status === 'done') loadConversations();
    }
  });
}

async function onSend(payload: {
  content: string;
  images: string[];
  skillLabel?: string;
  providerKey?: string;
  modelKey?: string;
}): Promise<void> {
  await doSend(payload.content, payload.images, {
    skillLabel: payload.skillLabel,
    providerKey: payload.providerKey,
    modelKey: payload.modelKey
  });
}

function onRegenerate(): void {
  if (streaming.value) return;
  const reversed = [...items.value].reverse();
  const lastUser = reversed.find(i => i.role === 'user');
  if (!lastUser || !lastUser.content) {
    message.info('暂无可重新生成的问题');
    return;
  }
  doSend(lastUser.content, []);
}

async function onFeedback(payload: {
  item: StreamChatItem;
  type: 'UP' | 'DOWN' | 'CLEAR';
  reason?: string;
}): Promise<void> {
  const { item, type, reason } = payload;
  if (!item.messageId) return;
  try {
    await sendFeedback(item.messageId, type, reason || '');
    item.feedback = type === 'CLEAR' ? null : type;
    if (type === 'CLEAR') {
      message.success('已取消评价');
    } else if (reason) {
      message.success('已记录差评原因');
    } else {
      message.success('感谢反馈');
    }
  } catch (e) {
    message.error(errText(e));
  }
}

async function onTogglePin(conv: AiConversation): Promise<void> {
  try {
    await updateConversation(conv.id, { pinned: !conv.pinned });
    await loadConversations();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onRenameConversation(payload: { conv: AiConversation; title: string }): Promise<void> {
  try {
    await updateConversation(payload.conv.id, { title: payload.title });
    message.success('对话已重命名');
    await loadConversations();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onRemoveConversation(conv: AiConversation): Promise<void> {
  try {
    await deleteConversation(conv.id);
    if (activeConversationId.value === conv.id) {
      activeConversationId.value = '';
      reset();
    }
    message.success('对话已删除');
    await loadConversations();
  } catch (e) {
    message.error(errText(e));
  }
}

function useSuggestion(text: string): void {
  panelRef.value?.fillInput(text);
}

async function onApprovalAction(payload: { item: StreamChatItem; action: 'APPROVE' | 'REJECT' }): Promise<void> {
  const approval = payload.item.approval;
  if (!approval) return;
  const allowed = payload.action === 'APPROVE' ? canApprove(approval) : canReject(approval);
  if (!allowed) {
    message.warning(
      payload.action === 'APPROVE'
        ? '当前账号无通过权限：普通写操作需要 ai:approval:approve，工作流确认需为指定审批人'
        : '当前账号无驳回权限：普通写操作需要 ai:approval:reject，工作流确认需为指定审批人'
    );
    return;
  }
  try {
    const receipt =
      payload.action === 'APPROVE'
        ? await approveApprovalAction(payload.item)
        : await rejectApprovalAction(payload.item);
    message.success(receipt);
  } catch (e) {
    message.error(errText(e));
  }
}

async function onAgentSelected(value: string): Promise<void> {
  if (selectedAgentId.value === value) return;
  selectedAgentId.value = value;
  onAgentChange();
}

useAiPageBridge({
  context: () => ({
    // 内嵌在 AI 工作台时标明所属页面，独立访问 /ai/assistant 时保持原页面名
    page: route.path === '/ai/dashboard' ? 'AI 工作台 · 智能对话' : '智能助手',
    agent: activeAgent.value?.name || '',
    conversationId: activeConversationId.value,
    conversationCount: conversations.value.length,
    messageCount: items.value.length,
    streaming: streaming.value
  }),
  actions: [
    {
      code: 'assistant.new_conversation',
      name: '新建对话',
      description: '清空当前会话并开始新对话，参数：{}',
      confirmText: '确认新建对话？当前未发送内容将保留在输入框外',
      run: () => {
        onNewConversation();
        return '已新建对话';
      }
    },
    {
      code: 'assistant.select_conversation',
      name: '切换历史会话',
      description: '按标题或 ID 打开一条历史会话，参数：{"id":"会话ID"} 或 {"title":"会话标题"}',
      confirmText: '确认切换到该历史会话？',
      run: async args => {
        if (streaming.value) throw new Error('请先停止当前生成再切换会话');
        const id = typeof args.id === 'string' ? args.id.trim() : '';
        const title = typeof args.title === 'string' ? args.title.trim() : '';
        const target = conversations.value.find(c => (id && c.id === id) || (title && c.title === title));
        if (!target) throw new Error('未找到该历史会话，请刷新会话列表');
        await onSelectConversation(target);
        return `已切换到会话「${target.title || target.id}」`;
      }
    },
    {
      code: 'assistant.refresh',
      name: '刷新会话列表',
      description: '重新加载历史会话列表，参数：{}',
      confirmText: '确认刷新会话列表？',
      run: async () => {
        await loadConversations();
        return `已刷新，共 ${conversations.value.length} 个会话`;
      }
    }
  ]
});

onMounted(async () => {
  try {
    const list = await fetchChatAgents();
    agents.value = list;
    if (list.length) selectedAgentId.value = list[0].id;
    const queryAgent = String(route.query.agentId || '');
    if (queryAgent && list.some(a => a.id === queryAgent)) {
      selectedAgentId.value = queryAgent;
    }
  } catch (e) {
    message.error(errText(e));
  }
  await loadModels();
  await loadConversations();
  const queryConv = String(route.query.conversationId || '');
  const target = conversations.value.find(c => c.id === queryConv);
  if (target) await onSelectConversation(target);
});
</script>

<template>
  <div class="assistant-page">
    <div v-if="!hideHead" class="assistant-head">
      <div>
        <h2 class="assistant-title">智能助手</h2>
        <p class="assistant-desc">选择已发布的智能体开始对话，支持流式回答、工具调用与写操作审批</p>
      </div>
      <span v-if="activeAgent" class="head-agent">当前：{{ activeAgent.name }}</span>
    </div>

    <NCard size="small" class="assistant-card" content-style="padding: 0; height: 100%;">
      <div class="assistant-body">
        <div class="side-wrap">
          <AssistantSidebar
            :agents="agents"
            :conversations="conversations"
            :active-conversation-id="activeConversationId"
            :selected-agent-id="selectedAgentId"
            :streaming="streaming"
            @select-agent="onAgentSelected"
            @select-conversation="onSelectConversation"
            @new-conversation="onNewConversation"
            @toggle-pin="onTogglePin"
            @rename-conversation="onRenameConversation"
            @remove-conversation="onRemoveConversation"
          />
        </div>

        <div class="chat-wrap">
          <div v-if="!items.length" class="chat-welcome">
            <div class="welcome-text">{{ welcomeText }}</div>
            <div v-if="suggestions.length" class="suggest-list">
              <NButton
                v-for="(sug, idx) in suggestions"
                :key="idx"
                size="small"
                secondary
                :disabled="!selectedAgentId"
                @click="useSuggestion(sug)"
              >
                {{ sug }}
              </NButton>
            </div>
          </div>
          <div v-if="loadingMessages" class="chat-loading">正在加载历史消息…</div>
          <!-- 20261230-chenweihua：页面动作需人工确认后才执行，执行结果回写为本地助手消息 -->
          <div v-if="pendingAction" class="page-action-card">
            <div class="pa-head">
              <span class="pa-title">页面动作确认</span>
              <span class="pa-badge">需确认</span>
            </div>
            <div class="pa-name">{{ pendingAction.name }}</div>
            <div class="pa-desc">{{ pendingAction.description }}</div>
            <pre v-if="Object.keys(pendingAction.args).length" class="pa-args">{{
              JSON.stringify(pendingAction.args, null, 2)
            }}</pre>
            <div class="pa-tip">{{ pendingAction.confirmText }}</div>
            <div class="pa-actions">
              <NButton size="tiny" @click="cancelAction">取消</NButton>
              <NButton size="tiny" type="primary" @click="confirmAction">确认执行</NButton>
            </div>
          </div>
          <div class="chat-panel-wrap">
            <AiChatPanel
              ref="panelRef"
              :items="items"
              :streaming="streaming"
              :disabled="!selectedAgentId"
              show-feedback
              allow-image
              allow-approval-action
              :skills="AI_CHAT_SKILLS"
              :templates="AI_CHAT_TEMPLATES"
              :models="models"
              :approval-busy-id="approvalBusyId"
              :empty-text="activeAgent ? `向「${activeAgent.name}」提问吧` : '请先在左侧选择智能体'"
              @send="onSend"
              @stop="stop"
              @feedback="onFeedback"
              @regenerate="onRegenerate"
              @approval-action="onApprovalAction"
            />
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.assistant-page {
  padding: 16px;
  height: calc(100vh - 96px);
  min-height: 520px;
  display: flex;
  flex-direction: column;
}
.assistant-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 10px;
}
.assistant-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}
.assistant-desc {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.6;
}
.head-agent {
  font-size: 12px;
  opacity: 0.65;
}
.assistant-card {
  flex: 1;
  min-height: 0;
}
.assistant-body {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  height: 100%;
  min-height: 0;
}
.side-wrap {
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
.chat-wrap {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.chat-welcome {
  padding: 12px 16px 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.welcome-text {
  font-size: 13px;
  line-height: 1.7;
  opacity: 0.85;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(64, 128, 255, 0.08);
}
.suggest-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chat-loading {
  padding: 8px 16px;
  font-size: 12px;
  opacity: 0.6;
}
.chat-panel-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
/* 20261230-chenweihua：页面动作确认卡片，紧凑展示动作名称、参数与确认提示 */
.page-action-card {
  flex: 0 0 auto;
  margin: 8px 16px 0;
  padding: 10px 12px;
  font-size: 12px;
  background: rgba(64, 128, 255, 0.06);
  border: 1px solid rgba(64, 128, 255, 0.22);
  border-radius: 8px;
}
.pa-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
}
.pa-title {
  font-weight: 600;
}
.pa-badge {
  padding: 1px 6px;
  font-size: 10px;
  color: rgb(var(--primary-color, 47 124 246));
  background: rgba(64, 128, 255, 0.12);
  border-radius: 999px;
}
.pa-name {
  font-size: 13px;
  font-weight: 600;
}
.pa-desc {
  margin-top: 2px;
  line-height: 1.6;
  opacity: 0.8;
}
.pa-args {
  max-height: 120px;
  padding: 6px 8px;
  margin: 6px 0 0;
  overflow: auto;
  font-size: 11px;
  background: rgba(0, 0, 0, 0.04);
  border-radius: 6px;
}
.pa-tip {
  margin-top: 6px;
  opacity: 0.7;
}
.pa-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  margin-top: 8px;
}
@media (max-width: 900px) {
  .assistant-body {
    grid-template-columns: 1fr;
  }
  .side-wrap {
    display: none;
  }
}
</style>
