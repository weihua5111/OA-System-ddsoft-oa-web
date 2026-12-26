<script setup lang="ts">
// 20261225-chenweihua：全局 AuditCopilot 智能体抽屉（挂载于 audit-shell，/audit 全部页面可用）。
// 能力：当前页面上下文（路由/标题/列表首行推导对象）、会话新建/切换/删除、上下文快捷指令、
// 纯前端 setTimeout 分段流式消息 + 思考中状态、引用卡片跳转；写操作只引导到审批闭环，不在抽屉内改业务字段。
// 数据全部经 api/copilot-global-api.ts 壳函数（internal=demo/ext/copilot-global，http=/audit/v1/copilot/global/**）。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  NTooltip
} from 'naive-ui';
import { fetchChatAgents, issueEmbedToken } from '@/service/api/ai';
import { useAiStream } from '@/views/_business/ai/composables/useAiStream';
import type { StreamChatItem } from '@/views/_business/ai/composables/useAiStream';
import { useApprovalActions } from '@/views/_business/ai/composables/useApprovalActions';
import { collectAiPageContext, listAiPageActions } from '@/views/_business/ai/embed/pageBridge';
import { isModelUnconfigured } from '@/views/_business/ai/shared';
import { copilotGlobalApi } from '../../api/copilot-global-api';
import { AUDIT_NAV } from '../../nav';
import {
  type Citation,
  type CopilotMessage,
  type CopilotSession,
  PAGE_CONTEXT_PRESETS,
  quickCommandsFor
} from '../../demo/ext/copilot-global';
import { backendReady, demoMode } from '../../demo/mode';
import { toastError } from '../../feedback';
import { buildAuditPageContext } from '../../ai/context';
import { copilotUi, requestCreateTask, requestOpenPanel } from './copilot-ui';

defineOptions({ name: 'AuditCopilot' });

const route = useRoute();
const router = useRouter();

const sessions = ref<CopilotSession[]>([]);
const currentId = ref('');
const input = ref('');
const sending = ref(false);
const thinking = ref(false);
const streamText = ref('');
const streamCitations = ref<Citation[]>([]);
const streamTaskId = ref('');
const streamAction = ref<CopilotMessage['action']>(undefined);
const scrollEl = ref<HTMLElement | null>(null);
let timer: ReturnType<typeof setInterval> | null = null;

// 20261226-chenweihua：后台真实库态由 workai 统一助手链路驱动（audit_copilot 智能体 + 审计 P0 工具），
// 演示态继续走内存会话与预设提示词，两态共享同一抽屉、快捷指令与上下文卡片。
const isBackend = computed(() => !demoMode.value);
const {
  items: backendItems,
  streaming: backendStreaming,
  send: sendBackendStream,
  reset: resetBackendStream
} = useAiStream();
const {
  busyId: approvalBusyId,
  canApprove,
  canReject,
  approve: approveApproval,
  reject: rejectApproval
} = useApprovalActions();
const backendAgentId = ref('');
const backendAgentName = ref('');
const backendConversationId = ref('');
const backendAgentsTried = ref(false);
const needModelConfig = ref(false);
const backendReceipts = ref<Record<string, string>>({});
let embedTokenCache = '';
let embedTokenExpireAt = 0;
const busy = computed(() => sending.value || backendStreaming.value);

const currentSession = computed(() => sessions.value.find(s => s.id === currentId.value) || null);
const messages = computed<CopilotMessage[]>(() => currentSession.value?.messages || []);

const routePath = computed(() => route.path || '');
const navTitle = computed(() => {
  const rel = routePath.value.replace(/^\/audit\//, '');
  return AUDIT_NAV.find(n => n.path === rel)?.title || (route.meta.title as string) || '内控审计';
});
const preset = computed(() => PAGE_CONTEXT_PRESETS[routePath.value]);
const firstRow = ref('');
const contextObject = computed(() => {
  if (preset.value) {
    return {
      objectType: preset.value.objectType,
      objectCode: preset.value.objectCode,
      objectName: preset.value.objectName,
      summary: preset.value.summary
    };
  }
  return {
    objectType: '当前列表/页面',
    objectCode: '',
    objectName: navTitle.value,
    summary: firstRow.value
      ? `由列表首行推导：${firstRow.value}`
      : '未检测到表格首行，可直接用自然语言描述对象；AI 不会在未审批情况下修改业务字段。'
  };
});
const commands = computed(() => quickCommandsFor(routePath.value));

const sessionOptions = computed(() => sessions.value.map(s => ({ label: s.title, value: s.id })));

function readFirstRow(): void {
  try {
    const row = document.querySelector('.audit-content .ap-body table tbody tr');
    if (!row) {
      firstRow.value = '';
      return;
    }
    const cells = Array.from(row.querySelectorAll('td'))
      .slice(0, 4)
      .map(td => (td.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    firstRow.value = cells.join(' / ').slice(0, 120);
  } catch {
    firstRow.value = '';
  }
}

watch(
  () => route.path,
  () => {
    firstRow.value = '';
    window.setTimeout(readFirstRow, 350);
  }
);

async function scrollBottom(): Promise<void> {
  await nextTick();
  const el = scrollEl.value;
  if (el) el.scrollTop = el.scrollHeight;
}

async function loadSessions(selectId?: string): Promise<void> {
  if (isBackend.value) return;
  try {
    const list = await copilotGlobalApi.session.list();
    sessions.value = list;
    if (selectId && list.some(s => s.id === selectId)) {
      currentId.value = selectId;
    } else if (!currentId.value || !list.some(s => s.id === currentId.value)) {
      currentId.value = list[0]?.id || '';
    }
  } catch (e) {
    toastError(e, '会话加载失败');
  }
}

async function newSession(): Promise<void> {
  if (isBackend.value) {
    backendConversationId.value = '';
    backendReceipts.value = {};
    needModelConfig.value = false;
    resetBackendStream();
    input.value = '';
    await scrollBottom();
    return;
  }
  try {
    const s = await copilotGlobalApi.session.create('新的审计对话');
    sessions.value = [s, ...sessions.value];
    currentId.value = s.id;
    input.value = '';
    await scrollBottom();
  } catch (e) {
    toastError(e);
  }
}

async function switchSession(id: string): Promise<void> {
  currentId.value = id;
  await scrollBottom();
}

async function removeSession(id: string): Promise<void> {
  try {
    await copilotGlobalApi.session.remove(id);
    sessions.value = sessions.value.filter(s => s.id !== id);
    if (currentId.value === id) {
      currentId.value = sessions.value[0]?.id || '';
      if (!currentId.value) await newSession();
    }
  } catch (e) {
    toastError(e);
  }
}

function stopTimer(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

async function finishStream(
  sid: string,
  reply: Awaited<ReturnType<typeof copilotGlobalApi.chat.reply>>
): Promise<void> {
  await copilotGlobalApi.session.append(sid, {
    role: 'assistant',
    kind: reply.citations?.length ? 'citation' : 'text',
    content: reply.content,
    citations: reply.citations || [],
    taskId: reply.taskId,
    action: reply.action
  });
  streamText.value = '';
  streamCitations.value = [];
  streamTaskId.value = '';
  streamAction.value = undefined;
  sending.value = false;
  await loadSessions(sid);
  await scrollBottom();
}

async function ensureEmbedToken(): Promise<string> {
  if (embedTokenCache && Date.now() < embedTokenExpireAt - 30_000) return embedTokenCache;
  const res = await issueEmbedToken();
  const rawExpire = Number(res.expiresAt || 0);
  const expiresInMs = (Number(res.expiresIn) || 3600) * 1000;
  if (rawExpire > 1_000_000_000_000) embedTokenExpireAt = rawExpire;
  else if (rawExpire > 1_000_000_000) embedTokenExpireAt = rawExpire * 1000;
  else embedTokenExpireAt = Date.now() + expiresInMs;
  embedTokenCache = res.token;
  return embedTokenCache;
}

async function ensureBackendAgent(): Promise<string> {
  if (backendAgentsTried.value) return backendAgentId.value;
  backendAgentsTried.value = true;
  try {
    const list = await fetchChatAgents();
    const found = list.find(a => a.code === 'audit_copilot') || list.find(a => a.code === 'enterprise-assistant');
    backendAgentId.value = found?.id || '';
    backendAgentName.value = found?.name || '';
  } catch {
    backendAgentId.value = '';
    backendAgentName.value = '';
  }
  return backendAgentId.value;
}

function buildBackendPageContext(): Record<string, unknown> {
  return {
    ...collectAiPageContext(),
    ...buildAuditPageContext({
      routePath: route.path,
      title: navTitle.value,
      demoMode: demoMode.value,
      backendReady: backendReady.value,
      extra: {
        objectType: contextObject.value.objectType,
        objectCode: contextObject.value.objectCode,
        objectName: contextObject.value.objectName,
        summary: contextObject.value.summary
      }
    })
  };
}

async function sendBackend(text: string): Promise<void> {
  input.value = '';
  needModelConfig.value = false;
  try {
    const embedToken = await ensureEmbedToken();
    const agentId = await ensureBackendAgent();
    const body: Record<string, unknown> = {
      content: text,
      pageContext: buildBackendPageContext(),
      pageActions: listAiPageActions()
    };
    if (agentId) body.agentId = agentId;
    if (backendConversationId.value) body.conversationId = backendConversationId.value;
    await sendBackendStream('/workai/assistant/chat/stream', body, {
      appendUser: text,
      embedToken,
      onMeta: meta => {
        if (meta.conversationId) backendConversationId.value = meta.conversationId;
      },
      onError: error => {
        if (isModelUnconfigured(error.code, error.message)) needModelConfig.value = true;
      }
    });
    await scrollBottom();
  } catch (e) {
    if (isModelUnconfigured('', String(e))) needModelConfig.value = true;
    toastError(e);
  }
}

async function onApprovalAction(item: StreamChatItem, action: 'APPROVE' | 'REJECT'): Promise<void> {
  const card = item.approval;
  if (!card) return;
  const allowed = action === 'APPROVE' ? canApprove(card) : canReject(card);
  if (!allowed) {
    backendReceipts.value = {
      ...backendReceipts.value,
      [item.key]:
        action === 'APPROVE'
          ? '当前账号无通过权限（普通写操作需要 ai:approval:approve，工作流确认需为指定审批人）'
          : '当前账号无驳回权限（普通写操作需要 ai:approval:reject，工作流确认需为指定审批人）'
    };
    return;
  }
  try {
    const receipt = action === 'APPROVE' ? await approveApproval(item) : await rejectApproval(item);
    backendReceipts.value = { ...backendReceipts.value, [item.key]: receipt };
  } catch (e) {
    backendReceipts.value = {
      ...backendReceipts.value,
      [item.key]: `审批操作失败：${(e as Error)?.message || String(e)}`
    };
  }
}

function goModelConfig(): void {
  copilotUi.open = false;
  router.push('/ai/model-config');
}

async function send(prompt?: string): Promise<void> {
  const text = (prompt ?? input.value).trim();
  if (!text || busy.value) return;
  if (isBackend.value) {
    await sendBackend(text);
    return;
  }
  if (!currentId.value) await newSession();
  const sid = currentId.value;
  if (!sid) return;
  input.value = '';
  try {
    await copilotGlobalApi.session.append(sid, { role: 'user', kind: 'text', content: text });
    await scrollBottom();
    sending.value = true;
    thinking.value = true;
    const reply = await copilotGlobalApi.chat.reply({
      path: routePath.value,
      title: navTitle.value,
      objectText: contextObject.value.objectName,
      text,
      sessionId: sid
    });
    thinking.value = false;
    streamCitations.value = reply.citations || [];
    streamTaskId.value = reply.taskId || '';
    streamAction.value = reply.action;
    streamText.value = '';
    const full = reply.content;
    let i = 0;
    stopTimer();
    timer = setInterval(() => {
      i += 3;
      streamText.value = full.slice(0, i);
      scrollBottom();
      if (i >= full.length) {
        stopTimer();
        finishStream(sid, reply);
      }
    }, 18);
  } catch (e) {
    thinking.value = false;
    sending.value = false;
    toastError(e);
  }
}

function onCommand(cmd: { kind: 'chat' | 'nav' | 'action'; path?: string; prompt: string }): void {
  if (cmd.kind === 'nav' && cmd.path) {
    router.push(cmd.path);
    return;
  }
  send(cmd.prompt);
}

function goCitation(c: Citation): void {
  if (c.path) router.push(c.path);
}

function onAction(action: NonNullable<CopilotMessage['action']>): void {
  if (action.intent === 'create-task') {
    requestCreateTask();
  } else {
    requestOpenPanel();
  }
  if (action.path) router.push(action.path);
  copilotUi.open = false;
}

watch(
  () => copilotUi.open,
  open => {
    if (open) {
      loadSessions();
      window.setTimeout(readFirstRow, 300);
      if (copilotUi.pendingPrompt) {
        const p = copilotUi.pendingPrompt;
        copilotUi.pendingPrompt = '';
        window.setTimeout(() => send(p), 350);
      }
    }
  }
);

onMounted(() => {
  loadSessions();
  window.setTimeout(readFirstRow, 500);
});

onBeforeUnmount(stopTimer);
</script>

<template>
  <!-- 20261226-chenweihua：不再自建右下浮钮，统一由全局 AiFloatingAssistant 按钮触发 openCopilot() -->
  <NDrawer v-model:show="copilotUi.open" :width="440" placement="right" :z-index="2000">
    <NDrawerContent closable :native-scrollbar="false" class="cp-drawer">
      <div class="cp-wrap">
        <header class="cp-head">
          <div class="cp-head-title">
            <span class="cp-head-badge">AI</span>
            <div>
              <div class="cp-head-name">审计 Copilot</div>
              <div class="cp-head-sub">解读 · 建议 · 审批闭环 · 全程留痕</div>
            </div>
          </div>
          <NTag size="small" :type="isBackend ? 'success' : 'info'" :bordered="false">
            {{ isBackend ? '后台真实库' : '演示态' }}
          </NTag>
        </header>

        <div v-if="!isBackend" class="cp-sessions">
          <NSelect
            :value="currentId"
            size="small"
            :options="sessionOptions"
            placeholder="选择会话"
            @update:value="switchSession"
          />
          <NTooltip trigger="hover" placement="bottom">
            <template #trigger>
              <NButton size="small" secondary circle @click="newSession">
                <template #icon>
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </template>
              </NButton>
            </template>
            新建会话
          </NTooltip>
          <NPopconfirm @positive-click="removeSession(currentId)">
            <template #trigger>
              <NButton size="small" secondary circle :disabled="!currentId">
                <template #icon>
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                  </svg>
                </template>
              </NButton>
            </template>
            确认删除当前会话？
          </NPopconfirm>
        </div>
        <div v-else class="cp-sessions">
          <span class="cp-backend-agent">智能体：{{ backendAgentName || '内控审计 Copilot' }}</span>
          <NButton size="small" secondary :disabled="busy" @click="newSession">新对话</NButton>
        </div>

        <section class="cp-context">
          <div class="cp-ctx-row">
            <span class="cp-ctx-label">当前页面</span>
            <span class="cp-ctx-path mono">{{ routePath }}</span>
          </div>
          <div class="cp-ctx-row">
            <span class="cp-ctx-label">页面标题</span>
            <span class="cp-ctx-value">{{ navTitle }}</span>
          </div>
          <div class="cp-ctx-row">
            <span class="cp-ctx-label">对象上下文</span>
            <span class="cp-ctx-value">
              <NTag v-if="contextObject.objectCode" size="tiny" :bordered="false" class="cp-ctx-code">
                {{ contextObject.objectCode }}
              </NTag>
              {{ contextObject.objectType }} · {{ contextObject.objectName }}
            </span>
          </div>
          <p class="cp-ctx-summary">{{ contextObject.summary }}</p>
        </section>

        <div ref="scrollEl" class="cp-msgs">
          <template v-if="isBackend">
            <div v-if="!backendItems.length" class="cp-empty">
              <NEmpty size="small" description="暂无会话消息，可从下方快捷指令开始；写操作会先生成审批" />
            </div>
            <div v-for="m in backendItems" :key="m.key" class="cp-msg" :class="m.role === 'user' ? 'is-user' : 'is-ai'">
              <div class="cp-bubble">
                <div v-if="m.tools && m.tools.length" class="cp-tools">
                  <NTag
                    v-for="t in m.tools"
                    :key="`${t.code}-${t.phase}`"
                    size="tiny"
                    :bordered="false"
                    :type="t.status === 'FAILED' ? 'error' : 'info'"
                  >
                    {{ t.name || t.code }}{{ t.status ? ` · ${t.status}` : '' }}
                  </NTag>
                </div>
                <p v-if="m.content" class="cp-text">{{ m.content }}</p>
                <p v-else-if="m.status === 'streaming' && m.role === 'assistant'" class="cp-text cp-typing">
                  正在结合审计页面与工具数据思考…
                </p>
                <p v-if="m.status === 'error' && m.error" class="cp-error">{{ m.error }}</p>
                <div v-if="m.approval" class="cp-approval">
                  <div class="cp-approval-head">
                    <span class="cp-approval-title">{{ m.approval.toolName || m.approval.toolCode }}</span>
                    <NTag
                      size="tiny"
                      :bordered="false"
                      :type="
                        m.approval.status === 'PENDING'
                          ? 'warning'
                          : m.approval.status === 'SUCCESS'
                            ? 'success'
                            : m.approval.status === 'FAILED'
                              ? 'error'
                              : 'default'
                      "
                    >
                      {{ m.approval.status }}
                    </NTag>
                  </div>
                  <p class="cp-approval-summary">{{ m.approval.summary }}</p>
                  <p v-if="m.approval.resultText" class="cp-approval-result">执行回执：{{ m.approval.resultText }}</p>
                  <p v-if="m.approval.errorMessage" class="cp-approval-error">
                    失败原因：{{ m.approval.errorMessage }}
                  </p>
                  <p v-if="m.approval.rejectReason" class="cp-approval-error">
                    驳回原因：{{ m.approval.rejectReason }}
                  </p>
                  <NSpace v-if="m.approval.status === 'PENDING'" size="small">
                    <NButton
                      size="tiny"
                      type="primary"
                      :loading="approvalBusyId === m.approval?.id"
                      @click="onApprovalAction(m, 'APPROVE')"
                    >
                      审批通过并执行
                    </NButton>
                    <NButton
                      size="tiny"
                      secondary
                      :disabled="approvalBusyId === m.approval?.id"
                      @click="onApprovalAction(m, 'REJECT')"
                    >
                      驳回
                    </NButton>
                  </NSpace>
                  <p v-if="backendReceipts[m.key]" class="cp-approval-result">{{ backendReceipts[m.key] }}</p>
                </div>
              </div>
            </div>
          </template>
          <template v-else>
            <div v-if="!messages.length && !streamText" class="cp-empty">
              <NEmpty size="small" description="暂无会话消息，可从下方快捷指令开始" />
            </div>

            <div v-for="m in messages" :key="m.id" class="cp-msg" :class="m.role === 'user' ? 'is-user' : 'is-ai'">
              <div class="cp-bubble">
                <p class="cp-text">{{ m.content }}</p>

                <div v-if="m.citations && m.citations.length" class="cp-cites">
                  <button
                    v-for="c in m.citations"
                    :key="`${m.id}-${c.path}-${c.code || c.title}`"
                    type="button"
                    class="cp-cite"
                    @click="goCitation(c)"
                  >
                    <span class="cp-cite-head">
                      <span class="cp-cite-title">{{ c.title }}</span>
                      <span v-if="c.code" class="cp-cite-code mono">{{ c.code }}</span>
                    </span>
                    <span v-if="c.desc" class="cp-cite-desc">{{ c.desc }}</span>
                    <span class="cp-cite-go">点击跳转 →</span>
                  </button>
                </div>

                <NButton
                  v-if="m.action"
                  size="tiny"
                  type="primary"
                  secondary
                  class="cp-action"
                  @click="onAction(m.action)"
                >
                  {{ m.action.label }}
                </NButton>
              </div>
            </div>

            <div v-if="thinking" class="cp-msg is-ai">
              <div class="cp-bubble cp-thinking">
                <span class="cp-dot" />
                <span class="cp-dot" />
                <span class="cp-dot" />
                <span class="cp-think-text">正在结合页面上下文思考…</span>
              </div>
            </div>

            <div v-if="streamText" class="cp-msg is-ai">
              <div class="cp-bubble">
                <p class="cp-text">
                  {{ streamText }}
                  <span class="cp-cursor" />
                </p>
                <div v-if="streamCitations.length" class="cp-cites">
                  <button
                    v-for="c in streamCitations"
                    :key="`stream-${c.path}-${c.code || c.title}`"
                    type="button"
                    class="cp-cite"
                    @click="goCitation(c)"
                  >
                    <span class="cp-cite-head">
                      <span class="cp-cite-title">{{ c.title }}</span>
                      <span v-if="c.code" class="cp-cite-code mono">{{ c.code }}</span>
                    </span>
                    <span v-if="c.desc" class="cp-cite-desc">{{ c.desc }}</span>
                    <span class="cp-cite-go">点击跳转 →</span>
                  </button>
                </div>
                <NButton
                  v-if="streamAction"
                  size="tiny"
                  type="primary"
                  secondary
                  class="cp-action"
                  @click="onAction(streamAction)"
                >
                  {{ streamAction.label }}
                </NButton>
              </div>
            </div>
          </template>
        </div>

        <div v-if="isBackend && needModelConfig" class="cp-model-tip">
          尚未接入可用的大模型，审计工具与审批链路已就绪。
          <NButton size="tiny" type="primary" secondary @click="goModelConfig">去配置模型</NButton>
        </div>

        <div class="cp-commands">
          <button
            v-for="cmd in commands"
            :key="cmd.key"
            type="button"
            class="cp-chip"
            :disabled="busy"
            @click="onCommand(cmd)"
          >
            {{ cmd.label }}
          </button>
        </div>

        <div class="cp-input">
          <NInput
            v-model:value="input"
            type="textarea"
            size="small"
            :autosize="{ minRows: 1, maxRows: 4 }"
            placeholder="输入审计问题；写操作将先声明 WRITE 并进入审批"
            @keydown.enter.exact.prevent="send()"
          />
          <NButton size="small" type="primary" :loading="busy" @click="send()">发送</NButton>
        </div>
        <p class="cp-foot">AI 输出为建议态，不直接修改业务字段；审批通过后由申请人身份执行一次并留痕。</p>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.cp-drawer :deep(.n-drawer-content) {
  padding: 12px;
}
.cp-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  min-height: 0;
}
.cp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 0 0 auto;
}
.cp-head-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.cp-head-badge {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 14px;
  font-weight: 700;
}
.cp-head-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.3;
}
.cp-head-sub {
  font-size: 11px;
  color: var(--pv-muted);
}
.cp-sessions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.cp-sessions :deep(.n-select) {
  flex: 1 1 auto;
  min-width: 0;
}
.cp-context {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-primary-softer);
}
.cp-ctx-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
}
.cp-ctx-label {
  flex: 0 0 56px;
  color: var(--pv-muted);
}
.cp-ctx-path {
  min-width: 0;
  overflow: hidden;
  color: var(--pv-primary);
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cp-ctx-value {
  min-width: 0;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cp-ctx-code {
  margin-right: 6px;
}
.cp-ctx-summary {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.cp-msgs {
  flex: 1 1 auto;
  min-height: 120px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 2px;
}
.cp-empty {
  margin: auto;
}
.cp-msg {
  display: flex;
  min-width: 0;
}
.cp-msg.is-user {
  justify-content: flex-end;
}
.cp-bubble {
  max-width: 92%;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--pv-border-soft);
  background: var(--pv-surface);
  min-width: 0;
}
.is-user .cp-bubble {
  background: var(--pv-primary-soft);
  border-color: rgb(var(--primary-color) / 0.2);
}
.cp-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text);
  white-space: pre-wrap;
  word-break: break-word;
}
.cp-cites {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}
.cp-cite {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease;
}
.cp-cite:hover {
  border-color: var(--pv-primary);
}
.cp-cite-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.cp-cite-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.cp-cite-code {
  font-size: 11px;
  color: var(--pv-primary);
}
.cp-cite-desc {
  font-size: 11px;
  color: var(--pv-muted);
}
.cp-cite-go {
  font-size: 11px;
  color: var(--pv-primary);
}
.cp-action {
  margin-top: 8px;
}
.cp-thinking {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.cp-think-text {
  font-size: 12px;
  color: var(--pv-muted);
}
.cp-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pv-primary);
  animation: cp-blink 1.2s infinite ease-in-out;
}
.cp-dot:nth-child(2) {
  animation-delay: 0.2s;
}
.cp-dot:nth-child(3) {
  animation-delay: 0.4s;
}
@keyframes cp-blink {
  0%,
  80%,
  100% {
    opacity: 0.25;
  }
  40% {
    opacity: 1;
  }
}
.cp-cursor {
  display: inline-block;
  width: 6px;
  height: 14px;
  margin-left: 2px;
  vertical-align: -2px;
  background: var(--pv-primary);
  animation: cp-blink 0.9s infinite;
}
.cp-commands {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.cp-chip {
  padding: 4px 10px;
  border: 1px solid var(--pv-border);
  border-radius: 14px;
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    background-color 0.15s ease;
}
.cp-chip:hover:not(:disabled) {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.cp-chip:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.cp-input {
  flex: 0 0 auto;
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.cp-input :deep(.n-input) {
  flex: 1 1 auto;
}
.cp-foot {
  flex: 0 0 auto;
  margin: 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--pv-faint);
}
.cp-backend-agent {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cp-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 6px;
}
.cp-typing {
  color: var(--pv-muted);
}
.cp-error {
  margin: 0;
  font-size: 12px;
  color: var(--pv-error);
}
.cp-approval {
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px solid var(--pv-border);
  border-radius: 6px;
  background: var(--pv-fill);
}
.cp-approval-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.cp-approval-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.cp-approval-summary {
  margin: 0 0 6px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-text-2);
  word-break: break-word;
}
.cp-approval-result {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-success);
  word-break: break-word;
}
.cp-approval-error {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--pv-error);
  word-break: break-word;
}
.cp-model-tip {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--pv-primary-softer);
  font-size: 12px;
  color: var(--pv-text-2);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
</style>
