<!--
  20261227-chenweihua：从 AuditCopilot.vue 抽出的审计 Copilot 面板主体。
  - 独立抽屉场景（/audit 匿名演示）由 AuditCopilot.vue 套 NDrawer 渲染；
  - 已登录 /audit 页面走统一悬浮入口 → IM 浮层，「AI 助手」首项内嵌本面板，界面与直接打开审计 Copilot 一致。
-->
<script setup lang="ts">
// 20261225-chenweihua：全局 AuditCopilot 智能体抽屉（挂载于 audit-shell，/audit 全部页面可用）。
// 能力：当前页面上下文（路由/标题/列表首行推导对象）、会话新建/切换/删除、上下文快捷指令、
// 纯前端 setTimeout 分段流式消息 + 思考中状态、引用卡片跳转；写操作只引导到审批闭环，不在抽屉内改业务字段。
// 数据全部经 api/copilot-global-api.ts 壳函数（internal=demo/ext/copilot-global，http=/audit/v1/copilot/global/**）。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NEmpty, NInput, NPopconfirm, NSelect, NSpace, NTag, NTooltip } from 'naive-ui';
import { fetchChatAgents, issueEmbedToken } from '@/service/api/ai';
import { useAiStream } from '@/views/_business/ai/composables/useAiStream';
import type { StreamChatItem } from '@/views/_business/ai/composables/useAiStream';
import { useApprovalActions } from '@/views/_business/ai/composables/useApprovalActions';
import { collectAiPageContext, listAiPageActions } from '@/views/_business/ai/embed/pageBridge';
import { isModelUnconfigured } from '@/views/_business/ai/shared';
import { copilotGlobalApi } from '../../api/copilot-global-api';
import { AUDIT_NAV_ALL } from '../../nav';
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

const props = withDefaults(defineProps<{ active?: boolean; embedded?: boolean }>(), {
  active: false,
  embedded: false
});
const emit = defineEmits<{ (e: 'close'): void }>();

defineOptions({ name: 'AuditCopilotPanel' });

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
  return AUDIT_NAV_ALL.find(n => n.path === rel)?.title || (route.meta.title as string) || '内控审计';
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
  emit('close');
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
  emit('close');
}

// 20261227-chenweihua：改由 active 驱动初始化，既服务独立抽屉，也服务 IM 浮层内嵌（避免受 copilotUi.open 干扰）
watch(
  () => props.active,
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
  },
  { immediate: true }
);

onMounted(() => {
  if (props.active) window.setTimeout(readFirstRow, 500);
});

onBeforeUnmount(stopTimer);
</script>

<template>
  <div class="cp-wrap">
    <header class="cp-head">
      <div class="cp-head-title">
        <span class="cp-head-badge">AI</span>
        <div>
          <div class="cp-head-name">审计 Copilot</div>
          <div class="cp-head-sub">解读 · 建议 · 审批闭环 · 全程留痕</div>
        </div>
      </div>
      <div class="cp-head-right">
        <NTag size="small" :type="isBackend ? 'success' : 'info'" :bordered="false">
          {{ isBackend ? '后台真实库' : '演示态' }}
        </NTag>
        <!-- 20261227-chenweihua：内嵌 IM 浮层时无抽屉自带关闭按钮，这里补一个与截图一致的关闭入口 -->
        <button
          v-if="props.embedded"
          type="button"
          class="cp-close"
          title="关闭"
          aria-label="关闭审计 Copilot"
          @click="emit('close')"
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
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
      <!-- 20261227-chenweihua：上下文卡片加标题行，明确这是本次对话读取的页面信息 -->
      <div class="cp-ctx-title">
        <span class="cp-ctx-dot" />
        当前上下文
      </div>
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
              <p v-if="m.approval.errorMessage" class="cp-approval-error">失败原因：{{ m.approval.errorMessage }}</p>
              <p v-if="m.approval.rejectReason" class="cp-approval-error">驳回原因：{{ m.approval.rejectReason }}</p>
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

            <NButton v-if="m.action" size="tiny" type="primary" secondary class="cp-action" @click="onAction(m.action)">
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

    <div class="cp-commands-bar">
      <div class="cp-commands-label">快捷指令</div>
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
</template>

<style scoped>
/* 20261227-chenweihua：独立抽屉会 teleport 到 body，内嵌 IM 浮层也在全局浮层内，均拿不到 .audit-app 上的 --pv-* 变量，这里补齐本地主题变量 */
.cp-wrap {
  --pv-primary: rgb(var(--primary-color));
  --pv-primary-soft: rgb(var(--primary-color) / 0.12);
  --pv-primary-softer: rgb(var(--primary-color) / 0.07);
  --pv-warning: rgb(var(--warning-color));
  --pv-error: rgb(var(--error-color));
  --pv-info: rgb(var(--info-color));
  --pv-success: rgb(var(--success-color));
  --pv-surface: rgb(var(--container-bg-color));
  --pv-layout: rgb(var(--layout-bg-color));
  --pv-text: rgb(var(--base-text-color));
  --pv-text-2: rgb(var(--base-text-color) / 0.72);
  --pv-muted: rgb(var(--base-text-color) / 0.55);
  --pv-faint: rgb(var(--base-text-color) / 0.38);
  --pv-border: rgb(var(--base-text-color) / 0.12);
  --pv-border-soft: rgb(var(--base-text-color) / 0.08);
  --pv-fill: rgb(var(--base-text-color) / 0.045);
  --pv-radius: 6px;
  --pv-radius-sm: 4px;
  box-sizing: border-box;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  min-width: 0;
  height: 100%;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
  min-height: 0;
  padding: 14px 16px 12px;
  color: var(--pv-text);
  font-size: 13px;
}
.cp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 0 0 auto;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.cp-head-title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.cp-head-right {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
}
.cp-close {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  color: var(--pv-muted);
  cursor: pointer;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: 50%;
  transition:
    color 0.15s,
    background 0.15s;
}
.cp-close:hover {
  color: var(--pv-text);
  background: var(--pv-border-soft);
}
.cp-head-badge {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgb(var(--primary-color)), rgb(var(--primary-color) / 0.72));
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  box-shadow: 0 4px 10px rgb(var(--primary-color) / 0.28);
}
.cp-head-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.3;
}
.cp-head-sub {
  margin-top: 1px;
  font-size: 11px;
  color: var(--pv-muted);
}
.cp-sessions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  padding: 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  background: var(--pv-fill);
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
  border: 1px solid rgb(var(--primary-color) / 0.18);
  border-radius: 10px;
  background: linear-gradient(180deg, rgb(var(--primary-color) / 0.07), rgb(var(--primary-color) / 0.03));
}
.cp-ctx-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--pv-primary);
}
.cp-ctx-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pv-primary);
  box-shadow: 0 0 0 3px var(--pv-primary-soft);
}
.cp-ctx-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
}
.cp-ctx-label {
  flex: 0 0 58px;
  color: var(--pv-muted);
}
.cp-ctx-path {
  min-width: 0;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cp-ctx-value {
  min-width: 0;
  color: var(--pv-text);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cp-ctx-code {
  margin-right: 6px;
}
.cp-ctx-summary {
  margin: 2px 0 0;
  padding-left: 8px;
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
  gap: 14px;
  padding: 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  background: var(--pv-layout);
  scrollbar-width: thin;
  scrollbar-color: var(--pv-border) transparent;
}
.cp-empty {
  margin: auto;
}
.cp-msg {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}
.cp-msg.is-user {
  justify-content: flex-end;
}
/* AI 消息加头像标识，与用户消息一眼区分 */
.cp-msg.is-ai::before {
  content: 'AI';
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  margin-top: 2px;
  border-radius: 8px;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 12px;
  font-weight: 700;
}
.cp-bubble {
  min-width: 0;
  max-width: calc(100% - 32px);
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius) var(--pv-radius) var(--pv-radius) var(--pv-radius-sm);
  background: var(--pv-surface);
  box-shadow: 0 1px 2px rgb(var(--base-text-color) / 0.05);
}
.cp-msg.is-user .cp-bubble {
  max-width: 86%;
  border-color: transparent;
  border-radius: var(--pv-radius) var(--pv-radius) var(--pv-radius-sm) var(--pv-radius);
  background: var(--pv-primary);
  box-shadow: 0 3px 10px rgb(var(--primary-color) / 0.24);
}
.cp-msg.is-user .cp-text {
  color: #fff;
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
  gap: 6px;
  margin-top: 8px;
}
.cp-cite {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid var(--pv-border);
  border-radius: 8px;
  background: var(--pv-fill);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    transform 0.15s ease;
}
.cp-cite:hover {
  border-color: rgb(var(--primary-color) / 0.55);
  background: var(--pv-primary-softer);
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
  padding: 0 5px;
  border-radius: 4px;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 12px;
}
.cp-cite-desc {
  font-size: 11px;
  color: var(--pv-muted);
}
.cp-cite-go {
  margin-top: 2px;
  font-size: 11px;
  font-weight: 500;
  color: var(--pv-primary);
}
.cp-action {
  margin-top: 10px;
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
.cp-commands-bar {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cp-commands-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--pv-muted);
}
.cp-commands {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cp-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 11px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    background-color 0.15s ease,
    box-shadow 0.15s ease;
}
/* 用几何菱形替代字符集符号，避免功能图标依赖字体字形 */
.cp-chip::before {
  content: '';
  width: 6px;
  height: 6px;
  border: 1px solid var(--pv-primary);
  transform: rotate(45deg);
  opacity: 0.75;
}
.cp-chip:hover:not(:disabled) {
  border-color: rgb(var(--primary-color) / 0.5);
  color: var(--pv-primary);
  background: var(--pv-primary-softer);
  box-shadow: 0 2px 6px rgb(var(--primary-color) / 0.12);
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
  padding: 8px;
  border: 1px solid var(--pv-border);
  border-radius: 10px;
  background: var(--pv-surface);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.cp-input:focus-within {
  border-color: rgb(var(--primary-color) / 0.55);
  box-shadow: 0 0 0 3px rgb(var(--primary-color) / 0.1);
}
.cp-input :deep(.n-input) {
  flex: 1 1 auto;
  min-width: 0;
  background: transparent;
}
/* 输入框边框交给外层 composer 统一控制 */
.cp-input :deep(.n-input__border),
.cp-input :deep(.n-input__state-border) {
  display: none;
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
  color: var(--pv-text-2);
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
  border-radius: 8px;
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
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--pv-primary-softer);
  font-size: 12px;
  color: var(--pv-text-2);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
</style>
