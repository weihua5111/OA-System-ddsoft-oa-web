<!--
  20261227-chenweihua：从原全局 AI 悬浮窗中抽出的 AI 对话面板。
  全站只保留一个悬浮入口，点击打开 IM 消息浮层；IM 会话列表首位固定「AI 助手」，
  选中后在主区域渲染本组件，复用原有嵌入令牌、流式回答、页面动作确认与审批卡片能力。
  /audit 等接管型子系统仍由 floatingProvider 直接打开各自 Copilot，不走本面板。
-->
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NSelect, NSpace, useMessage } from 'naive-ui';
import { fetchChatAgents, issueEmbedToken } from '@/service/api/ai';
import type { AiChatAgent } from '@/types/api/ai';
import { useAiStream } from '@/views/_business/ai/composables/useAiStream';
import type { StreamChatItem } from '@/views/_business/ai/composables/useAiStream';
import AiChatPanel from '@/views/_business/ai/components/AiChatPanel.vue';
import { aiErrorText, errText, isModelUnconfigured } from '@/views/_business/ai/shared';
import { collectAiPageContext, getAiPageAction, listAiPageActions } from '@/views/_business/ai/embed/pageBridge';
import { useApprovalActions } from '@/views/_business/ai/composables/useApprovalActions';
import { findModuleConfigByRoute } from '@/views/_business/ai-native-shell/moduleRegistry';
import {
  GENERIC_AI_CAPABILITIES,
  getPageAssistantDefinitionByCode
} from '@/views/_business/ai-native-shell/pageAssistantRegistry';
import { requestOpenModuleAiEntry } from '@/views/_business/ai-native-shell/entryBridge';

const emit = defineEmits<{
  (e: 'close'): void;
  /** 20261230-chenweihua：页面助手选中态变更，供外层侧栏控制页面工具区显隐 */
  (e: 'update:pageAssistantActive', value: boolean): void;
}>();

/**
 * 20261229-chenweihua：embedded 用于把通用页面助手嵌入页面右侧 AI 侧栏——
 * 隐藏面板自带的品牌标题区（外层侧栏已有标题栏），仅保留智能体选择与新对话操作。
 */
const props = defineProps<{
  embedded?: boolean;
  /**
   * 20261229-chenweihua：发送前拦截回调（嵌入 AI 侧栏时由模块页传入）——
   * 返回 true 表示内容已被外部处理（如命中模块语义意图），不再发起通用对话流。
   */
  beforeSend?: (content: string) => boolean | Promise<boolean>;
  /** 20261229-chenweihua：嵌入侧栏时标题栏中间插槽的 DOM ID，用于传送智能体选择与新对话 */
  headerSlotId?: string;
  /** 20261230-chenweihua：当前页面助手名称（如「IM助手」），作为智能体下拉的首选项 */
  pageAssistantLabel?: string;
  /** 20261230-chenweihua：页面助手编码 page-{moduleId}，用于匹配 /ai/agent 已注册并发布的页面助手 */
  pageAssistantCode?: string;
  /** 20261230-chenweihua：是否选中当前页面助手，仅页面助手激活时外层展示页面工具 */
  pageAssistantActive?: boolean;
}>();

defineOptions({ name: 'AiAssistantPanel' });

interface PendingAction {
  code: string;
  name: string;
  description: string;
  args: Record<string, unknown>;
  confirmText: string;
}

const ACTION_RE = /\[\[PAGE_ACTION\]\]([\s\S]*?)\[\[\/PAGE_ACTION\]\]/g;

const message = useMessage();
const route = useRoute();
const router = useRouter();
const { items, streaming, send, stop, reset } = useAiStream();
const {
  busyId: approvalBusyId,
  canApprove,
  canReject,
  approve: approveApprovalAction,
  reject: rejectApprovalAction
} = useApprovalActions();

const agents = ref<AiChatAgent[]>([]);
const agentsTried = ref(false);
const agentId = ref('');
const conversationId = ref('');
const pendingAction = ref<PendingAction | null>(null);
// 20261225-chenweihua：未接入可用大模型时展示友好引导卡片，用户可直达模型配置页
const needModelConfig = ref(false);

let tokenCache = '';
let tokenExpireAt = 0;
let localSeq = 0;

// 20261229-chenweihua：当前路由属于已登记业务模块时，在悬浮球面板内提供模块 AI 工具入口；
// /wecom 页面自带右侧「AI助理」面板、未挂载全局模块侧栏，这里同步隐藏避免按钮失效
const moduleEntryConfig = computed(() => (route.path === '/wecom' ? null : findModuleConfigByRoute(route.path)));
// 20261230-chenweihua：页面助手为本地伪智能体选项，不参与后端智能体列表，选中时优先展示页面工具
const PAGE_ASSISTANT_ID = '__page_assistant__';
const pageAssistantEnabled = computed(() => props.embedded && Boolean(props.pageAssistantLabel));
const pageAssistantSelected = computed(() => pageAssistantEnabled.value && props.pageAssistantActive !== false);
// 20261230-chenweihua：匹配 /ai/agent 中已发布且编码一致的页面助手，后台维护的名称/欢迎语/快捷指令/工具在此生效
const pageAssistantAgent = computed(() =>
  props.pageAssistantCode ? agents.value.find(a => a.code === props.pageAssistantCode) || null : null
);
const pageAssistantDisplayName = computed(
  () => pageAssistantAgent.value?.name || props.pageAssistantLabel || '页面助手'
);
const agentOptions = computed(() => {
  const options = agents.value.map(a => ({ label: a.name, value: a.id }));
  if (pageAssistantEnabled.value && props.pageAssistantLabel) {
    options.unshift({ label: pageAssistantDisplayName.value, value: PAGE_ASSISTANT_ID });
  }
  return options;
});
const selectedAgentValue = computed(() =>
  pageAssistantSelected.value ? PAGE_ASSISTANT_ID : agentId.value
);
const currentAgent = computed(() => agents.value.find(a => a.id === agentId.value) || null);
// 20261230-chenweihua：页面助手选中时对话实际走已注册的页面助手智能体；未发布时降级走默认智能体
const activeAgentId = computed(() => {
  if (pageAssistantSelected.value) return pageAssistantAgent.value?.id || agentId.value;
  return agentId.value;
});
const emptyText = computed(() => {
  if (pageAssistantSelected.value) {
    if (pageAssistantAgent.value?.welcome) return pageAssistantAgent.value.welcome;
    if (pageAssistantAgent.value) return `你好，我是${pageAssistantAgent.value.name}`;
    return `你好，我是${pageAssistantDisplayName.value}，可以回答问题并协助操作当前页面`;
  }
  if (currentAgent.value?.welcome) return currentAgent.value.welcome;
  if (currentAgent.value) return `你好，我是${currentAgent.value.name}`;
  return '我可以回答问题，也可以通过确认卡片协助操作当前页面';
});
// 20261230-chenweihua：页面助手在智能体管理维护的快捷指令，在空会话时体现为可点击指令
const pageAssistantSuggestions = computed(() => {
  if (!pageAssistantSelected.value || !pageAssistantAgent.value) return [];
  return (pageAssistantAgent.value.suggestions || []).map(item => String(item || '').trim()).filter(Boolean);
});
const showPageSuggestions = computed(() => pageAssistantSuggestions.value.length > 0 && items.value.length === 0);
// 20261230-chenweihua：当前生效的智能体（页面助手选中时优先页面助手，否则普通智能体）
const activeAgent = computed(() => (pageAssistantSelected.value ? pageAssistantAgent.value : currentAgent.value));
// 20261230-chenweihua：当前智能体编码，用于查询页面定义中的页面特定能力
const activeAssistantCode = computed(() => {
  if (pageAssistantSelected.value) return props.pageAssistantCode || pageAssistantAgent.value?.code || '';
  return currentAgent.value?.code || '';
});
// 20261230-chenweihua：内置能力 = 通用能力（固定 6 项）+ 页面特定能力（页面助手按模块意图派生）
const activeCapabilityText = computed(() => {
  const code = activeAssistantCode.value;
  if (!code) return '';
  if (!pageAssistantSelected.value && !currentAgent.value) return '';
  const pageCapabilities = getPageAssistantDefinitionByCode(code)?.pageCapabilities || [];
  const genericCount = GENERIC_AI_CAPABILITIES.length;
  return pageCapabilities.length
    ? `通用 ${genericCount} 项 + 页面 ${pageCapabilities.length} 项`
    : `通用 ${genericCount} 项`;
});
// 20261230-chenweihua：接口返回当前智能体关联工具时展示能力与工具标签
const activeToolText = computed(() => {
  const codes = (activeAgent.value?.toolCodes || []).map(code => String(code || '').trim()).filter(Boolean);
  if (!codes.length) return '';
  if (codes.includes('*')) return '全部已启用工具';
  return codes.join('、');
});
// 20261230-chenweihua：绑定的工作流编排，体现「绑定后直接执行工作流」的对话模式
const activeWorkflowName = computed(() => {
  const agent = activeAgent.value;
  if (!agent) return '';
  if (agent.workflowName) return agent.workflowName;
  if (agent.workflowId) return `工作流 #${agent.workflowId}`;
  if (agent.mode === 'workflow') return '已绑定工作流';
  return '';
});
// 20261230-chenweihua：绑定的自动化任务名称，便于用户了解该智能体被哪些自动化任务复用
const activeAutomationNames = computed(() =>
  (activeAgent.value?.automations || []).map(item => String(item?.name || '').trim()).filter(Boolean)
);
const showAgentMeta = computed(
  () =>
    Boolean(
      activeCapabilityText.value ||
        activeToolText.value ||
        activeWorkflowName.value ||
        activeAutomationNames.value.length ||
        showPageSuggestions.value
    )
);

/** 首次挂载（即首次选中「AI 助手」会话）时加载可用智能体列表，失败时保留历史逻辑降级 */
async function initAgents(): Promise<void> {
  if (agentsTried.value) return;
  agentsTried.value = true;
  try {
    agents.value = await fetchChatAgents();
    if (!agentId.value && agents.value.length) agentId.value = agents.value[0].id;
  } catch (e) {
    agents.value = [];
    if (isModelUnconfigured('', errText(e))) needModelConfig.value = true;
  }
}
onMounted(initAgents);

watch(
  () => route.path,
  () => {
    pendingAction.value = null;
  }
);

function pushLocal(text: string): void {
  localSeq += 1;
  items.value.push({
    key: `local_${Date.now()}_${localSeq}`,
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

async function ensureEmbedToken(): Promise<string> {
  if (tokenCache && Date.now() < tokenExpireAt - 30_000) return tokenCache;
  const res = await issueEmbedToken();
  const rawExpire = Number(res.expiresAt || 0);
  const expiresInMs = (Number(res.expiresIn) || 3600) * 1000;
  if (rawExpire > 1_000_000_000_000) tokenExpireAt = rawExpire;
  else if (rawExpire > 1_000_000_000) tokenExpireAt = rawExpire * 1000;
  else tokenExpireAt = Date.now() + expiresInMs;
  tokenCache = res.token;
  return tokenCache;
}

function buildPageContext(): Record<string, unknown> {
  const routeMeta = route.meta as Record<string, unknown>;
  return {
    routePath: route.path,
    routeName: typeof route.name === 'string' ? route.name : '',
    title: typeof routeMeta.title === 'string' ? routeMeta.title : document.title,
    ...collectAiPageContext()
  };
}

/** 20261225-chenweihua：关闭 IM 浮层并跳转模型配置页，引导用户先接入大模型 */
function goModelConfig(): void {
  emit('close');
  router.push('/ai/model-config');
}

function onAgentChange(): void {
  if (streaming.value) stop();
  conversationId.value = '';
  pendingAction.value = null;
  reset();
}

/** 20261230-chenweihua：智能体下拉切换——选中页面助手时通知外层展示当前页面工具，选中普通智能体时隐藏 */
function onSelectChange(value: string | number | null): void {
  if (value === null || value === undefined) return;
  const next = String(value);
  if (next === PAGE_ASSISTANT_ID) {
    if (pageAssistantSelected.value) return;
    // 切回页面助手时恢复默认自动选择口径，避免沿用上一个智能体的上下文
    agentId.value = agents.value[0]?.id || '';
    emit('update:pageAssistantActive', true);
    onAgentChange();
    return;
  }
  agentId.value = next;
  if (pageAssistantSelected.value) emit('update:pageAssistantActive', false);
  onAgentChange();
}

/** 20261230-chenweihua：点击页面助手快捷指令，复用统一发送入口（先走意图匹配，再进入对话流） */
function onPageSuggestion(text: string): void {
  void onSend({ content: text, images: [] });
}

function handleActionMarkers(item: StreamChatItem): void {
  if (item.status !== 'done' || !item.content.includes('[[PAGE_ACTION]]')) return;
  const matches = [...item.content.matchAll(ACTION_RE)];
  item.content = item.content.replace(ACTION_RE, '').trim();
  if (!matches.length) return;
  const raw = (matches[0][1] || '').trim();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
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

async function onSend(payload: { content: string; images: string[] }): Promise<void> {
  if (streaming.value) return;
  pendingAction.value = null;
  const text = payload.content || (payload.images.length ? '请查看我上传的图片并回答' : '');
  if (!text.trim()) return;
  // 20261229-chenweihua：模块页唯一输入框优先匹配语义意图，命中后直接返回不进入对话
  if (props.beforeSend && (await props.beforeSend(text.trim()))) return;
  try {
    const embedToken = await ensureEmbedToken();
    const body: Record<string, unknown> = {
      content: text,
      pageContext: buildPageContext(),
      pageActions: listAiPageActions()
    };
    if (activeAgentId.value) body.agentId = activeAgentId.value;
    if (conversationId.value) body.conversationId = conversationId.value;
    if (payload.images.length) body.images = payload.images;
    await send('/workai/assistant/chat/stream', body, {
      appendUser: text,
      embedToken,
      onMeta: meta => {
        needModelConfig.value = false;
        if (meta.conversationId) conversationId.value = meta.conversationId;
      },
      onError: error => {
        if (isModelUnconfigured(error.code, error.message)) needModelConfig.value = true;
      },
      onFinished: item => handleActionMarkers(item)
    });
  } catch (e) {
    const raw = errText(e);
    if (isModelUnconfigured('', raw)) {
      needModelConfig.value = true;
      message.warning(aiErrorText('', raw));
    } else {
      message.error(aiErrorText('', raw));
    }
  }
}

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

async function onApprovalAction(payload: { item: StreamChatItem; action: 'APPROVE' | 'REJECT' }): Promise<void> {
  const approval = payload.item.approval;
  if (!approval) return;
  const allowed = payload.action === 'APPROVE' ? canApprove(approval) : canReject(approval);
  if (!allowed) {
    pushLocal(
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
    pushLocal(receipt);
  } catch (e) {
    pushLocal(`审批操作失败：${errText(e)}`);
  }
}
</script>

<template>
  <div
    class="ai-assistant-panel"
    :class="{ 'ai-assistant-panel--embedded': props.embedded }"
    role="dialog"
    aria-label="AI 助手"
  >
    <div class="floating-head" :class="{ 'floating-head--embedded': props.embedded }">
      <div v-if="!props.embedded" class="floating-brand">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M11 3.2 12.7 8l4.8 1.7-4.8 1.7L11 16.2 9.3 11.4 4.5 9.7 9.3 8 11 3.2Z" />
            <path d="m18.2 14.2.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3Z" opacity=".72" />
          </svg>
        </span>
        <div class="floating-heading">
          <div class="floating-title">
            AI 助手
            <span class="floating-tag">页面助手</span>
          </div>
          <div class="floating-sub">问答、检索与当前页面操作</div>
        </div>
      </div>
      <!-- 20261229-chenweihua：嵌入侧栏时把智能体选择与新对话传送到外层侧栏标题栏中间 -->
      <Teleport
        :to="props.headerSlotId ? `#${props.headerSlotId}` : 'body'"
        :disabled="!props.embedded || !props.headerSlotId"
      >
        <div class="floating-actions" :class="{ 'floating-actions--embedded': props.embedded }">
          <NSelect
            v-if="agentOptions.length"
            :value="selectedAgentValue"
            class="agent-select"
            :options="agentOptions"
            size="tiny"
            :bordered="false"
            placeholder="自动选择"
            :disabled="streaming"
            :consistent-menu-width="false"
            @update:value="onSelectChange"
          />
          <button
            v-if="moduleEntryConfig && !props.embedded"
            type="button"
            class="head-btn"
            :title="`${moduleEntryConfig.title} AI 工具`"
            @click="requestOpenModuleAiEntry"
          >
            AI 工具
          </button>
          <button type="button" class="head-btn" :disabled="streaming" @click="reset">新对话</button>
        </div>
      </Teleport>
    </div>
    <div class="floating-body">
      <div v-if="needModelConfig" class="model-config-tip" role="alert">
        <span class="mct-dot" aria-hidden="true" />
        <div class="mct-text">还没有接入可用的大模型，请先前往「模型配置」完成接入，再回来问我吧。</div>
        <button type="button" class="mct-btn" @click="goModelConfig">前往配置</button>
      </div>
      <div v-if="pendingAction" class="floating-action">
        <div class="fa-head">
          <span class="fa-title">页面动作确认</span>
          <span class="fa-badge">需确认</span>
        </div>
        <div class="fa-name">{{ pendingAction.name }}</div>
        <div class="fa-desc">{{ pendingAction.description }}</div>
        <pre v-if="Object.keys(pendingAction.args).length" class="fa-args">{{
          JSON.stringify(pendingAction.args, null, 2)
        }}</pre>
        <div class="fa-tip">{{ pendingAction.confirmText }}</div>
        <NSpace justify="end" size="small">
          <NButton size="tiny" @click="cancelAction">取消</NButton>
          <NButton size="tiny" type="primary" @click="confirmAction">确认执行</NButton>
        </NSpace>
      </div>
      <!-- 20261230-chenweihua：体现智能体管理 /ai/agent 中维护的内置能力、工作流/自动化绑定与快捷指令 -->
      <div v-if="showAgentMeta" class="floating-agent-meta">
        <div
          v-if="activeCapabilityText"
          class="floating-capabilities"
          :title="`内置能力：${activeCapabilityText}`"
        >
          内置能力：{{ activeCapabilityText }}
        </div>
        <div v-if="activeToolText" class="floating-capabilities" :title="`能力与工具：${activeToolText}`">
          能力与工具：{{ activeToolText }}
        </div>
        <div v-if="activeWorkflowName" class="floating-capabilities" :title="`工作流编排：${activeWorkflowName}`">
          工作流编排：{{ activeWorkflowName }}
        </div>
        <div
          v-if="activeAutomationNames.length"
          class="floating-capabilities"
          :title="`自动化任务：${activeAutomationNames.join('、')}`"
        >
          自动化任务：{{ activeAutomationNames.join('、') }}
        </div>
        <div v-if="showPageSuggestions" class="floating-suggestions">
          <button
            v-for="suggestion in pageAssistantSuggestions"
            :key="suggestion"
            type="button"
            class="floating-suggestion"
            :disabled="streaming"
            @click="onPageSuggestion(suggestion)"
          >
            {{ suggestion }}
          </button>
        </div>
      </div>
      <div class="floating-chat">
        <AiChatPanel
          :items="items"
          :streaming="streaming"
          :empty-text="emptyText"
          placeholder="输入问题，Enter 发送"
          allow-approval-action
          :approval-busy-id="approvalBusyId"
          @send="onSend"
          @stop="stop"
          @approval-action="onApprovalAction"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* 嵌入 IM 浮层主区域时撑满容器，不再使用固定宽高与悬浮阴影 */
.ai-assistant-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  color: rgb(var(--base-text-color, 31 41 55));
  background: rgb(var(--container-bg-color, 255 255 255));
}
/* 20261230-chenweihua：嵌入侧栏时对话面板高度跟随父容器，取消内部 320px 最小高度，避免底部输入框被挤出裁切 */
.ai-assistant-panel--embedded :deep(.ai-chat-panel) {
  min-height: 0;
}
.floating-head {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 14px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.025);
  border-bottom: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.08);
}
/* 20261229-chenweihua：嵌入 AI 侧栏时隐藏自身标题栏，智能体选择与新对话已传送到外层侧栏标题栏中间 */
.floating-head--embedded {
  display: none;
}
.floating-actions--embedded {
  min-width: 0;
}
/* 侧栏标题栏空间有限，智能体下拉可弹性收缩，避免挤压标题与操作按钮 */
.floating-actions--embedded .agent-select {
  flex: 0 1 116px;
  min-width: 68px;
}
.floating-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.brand-mark {
  display: grid;
  flex: 0 0 auto;
  place-items: center;
  width: 34px;
  height: 34px;
  color: rgb(var(--primary-color, 47 124 246));
  background: rgb(var(--primary-color, 47 124 246) / 0.12);
  border: 1px solid rgb(var(--primary-color, 47 124 246) / 0.16);
  border-radius: 10px;
}
.floating-heading {
  min-width: 0;
}
.floating-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;
}
.floating-tag {
  padding: 1px 6px;
  font-size: 10px;
  font-weight: 500;
  line-height: 1.5;
  color: rgb(var(--primary-color, 47 124 246));
  background: rgb(var(--primary-color, 47 124 246) / 0.1);
  border-radius: 999px;
}
.floating-sub {
  margin-top: 2px;
  overflow: hidden;
  font-size: 11px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.5);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.floating-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
}
.agent-select {
  width: 116px;
}
.head-btn {
  padding: 4px 7px;
  font-size: 12px;
  line-height: 1.4;
  color: rgb(var(--base-text-color, 31 41 55) / 0.66);
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
  transition:
    color 0.15s,
    background 0.15s;
}
.head-btn:hover:not(:disabled) {
  color: rgb(var(--base-text-color, 31 41 55));
  background: rgb(var(--base-text-color, 31 41 55) / 0.07);
}
.head-btn:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}
.floating-body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  background: rgb(var(--container-bg-color, 255 255 255));
}
/* 20261230-chenweihua：页面助手能力/快捷指令区，单行横向滚动避免挤压对话与输入框 */
.floating-agent-meta {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 4px;
  padding: 6px 10px 0;
}
.floating-capabilities {
  overflow: hidden;
  font-size: 11px;
  color: rgb(var(--base-text-color, 31 41 55) / 0.55);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.floating-suggestions {
  display: flex;
  gap: 6px;
  padding-bottom: 2px;
  overflow-x: auto;
  scrollbar-width: none;
}
.floating-suggestions::-webkit-scrollbar {
  display: none;
}
.floating-suggestion {
  flex: 0 0 auto;
  padding: 2px 8px;
  font-size: 11px;
  line-height: 1.5;
  color: rgb(var(--base-text-color, 31 41 55) / 0.72);
  white-space: nowrap;
  cursor: pointer;
  background: rgb(var(--base-text-color, 31 41 55) / 0.05);
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.1);
  border-radius: 999px;
  transition:
    color 0.15s,
    border-color 0.15s;
}
.floating-suggestion:hover:not(:disabled) {
  color: rgb(var(--primary-color, 47 124 246));
  border-color: rgb(var(--primary-color, 47 124 246) / 0.5);
}
.floating-suggestion:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}
.floating-chat {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.model-config-tip {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
  align-items: center;
  padding: 9px 10px;
  margin: 10px 12px 0;
  font-size: 12px;
  line-height: 1.5;
  color: rgb(var(--base-text-color, 31 41 55));
  background: rgb(var(--primary-color, 47 124 246) / 0.08);
  border: 1px solid rgb(var(--primary-color, 47 124 246) / 0.28);
  border-radius: 10px;
}
.mct-dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  background: rgb(var(--primary-color, 47 124 246));
  border-radius: 50%;
  box-shadow: 0 0 0 3px rgb(var(--primary-color, 47 124 246) / 0.16);
}
.mct-text {
  flex: 1;
  min-width: 0;
}
.mct-btn {
  flex: 0 0 auto;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  white-space: nowrap;
  cursor: pointer;
  background: linear-gradient(135deg, #2f7cf6, #6d5efc);
  border: 0;
  border-radius: 999px;
  transition:
    filter 0.15s ease,
    transform 0.15s ease;
}
.mct-btn:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}
.floating-action {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  gap: 6px;
  max-height: 46%;
  padding: 10px 12px;
  margin: 10px 12px 0;
  overflow-y: auto;
  font-size: 12px;
  background: rgb(var(--warning-color, 240 160 32) / 0.08);
  border: 1px solid rgb(var(--warning-color, 240 160 32) / 0.4);
  border-radius: 10px;
}
.fa-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.fa-title {
  font-weight: 600;
}
.fa-badge {
  padding: 1px 7px;
  font-size: 10px;
  color: rgb(var(--warning-color, 240 160 32));
  background: rgb(var(--warning-color, 240 160 32) / 0.14);
  border-radius: 999px;
}
.fa-name {
  font-size: 13px;
  font-weight: 600;
}
.fa-desc,
.fa-tip {
  line-height: 1.55;
  color: rgb(var(--base-text-color, 31 41 55) / 0.68);
}
.fa-args {
  max-height: 96px;
  padding: 6px 8px;
  margin: 0;
  overflow-y: auto;
  font-size: 11px;
  white-space: pre-wrap;
  word-break: break-all;
  background: rgb(var(--base-text-color, 31 41 55) / 0.06);
  border-radius: 6px;
}
.ai-assistant-panel :deep(.ai-chat-empty) {
  max-width: 280px;
  padding: 14px 16px;
  margin: auto;
  font-size: 13px;
  line-height: 1.7;
  color: rgb(var(--base-text-color, 31 41 55) / 0.52);
  text-align: center;
  opacity: 1;
}
.ai-assistant-panel :deep(.ai-composer) {
  padding: 10px 12px 12px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.015);
  border-top: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.08);
}
@media (max-width: 520px) {
  .floating-sub,
  .agent-select {
    display: none;
  }
  .floating-head {
    padding: 10px 12px;
  }
}
</style>
