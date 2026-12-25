<script setup lang="ts">
/**
 * 全局页面嵌入智能助手。20261221-chenweihua：登录后挂载于全站右下角，使用短期嵌入令牌调用
 * /workai/assistant/chat/stream，自动携带当前路由与业务页面上下文、可调用页面已注册动作；
 * 模型返回的动作标记经前端校验后展示确认卡片，用户确认才执行并追加回执，避免误操作页面。
 */
import { computed, onScopeDispose, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NSelect, NSpace, useMessage } from 'naive-ui';
import { fetchChatAgents, issueEmbedToken } from '@/service/api/ai';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import type { AiChatAgent } from '@/types/api/ai';
import { useAiStream } from '@/views/_business/ai/composables/useAiStream';
import type { StreamChatItem } from '@/views/_business/ai/composables/useAiStream';
import AiChatPanel from '@/views/_business/ai/components/AiChatPanel.vue';
import { aiErrorText, errText, isModelUnconfigured } from '@/views/_business/ai/shared';
import {
  collectAiPageContext,
  getAiPageAction,
  listAiPageActions,
  registerAiPageAction
} from '@/views/_business/ai/embed/pageBridge';
import { guardAiNavigate } from '@/views/_business/ai/embed/navigateGuard';
import { useApprovalActions } from '@/views/_business/ai/composables/useApprovalActions';

defineOptions({ name: 'AiFloatingAssistant' });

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
const authStore = useAuthStore();
const { hasAuth, hasRole } = useAuth();
const { items, streaming, send, stop, reset } = useAiStream();
const {
  busyId: approvalBusyId,
  canApprove,
  canReject,
  approve: approveApprovalAction,
  reject: rejectApprovalAction
} = useApprovalActions();

const visible = ref(false);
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

const hideOnAiPage = computed(() => route.path.startsWith('/ai/assistant'));
const agentOptions = computed(() => agents.value.map(a => ({ label: a.name, value: a.id })));
const currentAgent = computed(() => agents.value.find(a => a.id === agentId.value) || null);
const emptyText = computed(() => {
  if (currentAgent.value?.welcome) return currentAgent.value.welcome;
  if (currentAgent.value) return `你好，我是${currentAgent.value.name}`;
  return '我可以回答问题，也可以通过确认卡片协助操作当前页面';
});

const disposeNavigate = registerAiPageAction({
  code: 'navigate',
  name: '页面跳转',
  description: '跳转到系统内指定路由页面，参数：{"path":"/ai/agent"}（仅允许当前路由表存在且当前账号有权限的站内路径）',
  confirmText: '确认跳转到目标页面？',
  run: async args => {
    const path = typeof args.path === 'string' ? args.path.trim() : '';
    const result = guardAiNavigate(path, { router, hasAuth, hasRole });
    if (!result.ok) throw new Error(result.reason);
    await router.push(result.fullPath);
    return `已跳转到 ${result.path}`;
  }
});
onScopeDispose(disposeNavigate);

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

async function open(): Promise<void> {
  visible.value = true;
  if (!agentsTried.value) {
    agentsTried.value = true;
    try {
      agents.value = await fetchChatAgents();
      if (!agentId.value && agents.value.length) agentId.value = agents.value[0].id;
    } catch (e) {
      agents.value = [];
      if (isModelUnconfigured('', errText(e))) needModelConfig.value = true;
    }
  }
}

/** 20261225-chenweihua：关闭浮窗并跳转模型配置页，引导用户先接入大模型 */
function goModelConfig(): void {
  visible.value = false;
  router.push('/ai/model-config');
}

function onAgentChange(): void {
  if (streaming.value) stop();
  conversationId.value = '';
  pendingAction.value = null;
  reset();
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
  try {
    const embedToken = await ensureEmbedToken();
    const body: Record<string, unknown> = {
      content: text,
      pageContext: buildPageContext(),
      pageActions: listAiPageActions()
    };
    if (agentId.value) body.agentId = agentId.value;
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
  <div v-if="authStore.isLogin && !hideOnAiPage" class="floating-ai">
    <div v-if="visible" class="floating-panel" role="dialog" aria-label="AI 助手">
      <div class="floating-head">
        <div class="floating-brand">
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
        <div class="floating-actions">
          <NSelect
            v-if="agents.length"
            v-model:value="agentId"
            class="agent-select"
            :options="agentOptions"
            size="tiny"
            :bordered="false"
            placeholder="自动选择"
            :disabled="streaming"
            :consistent-menu-width="false"
            @update:value="onAgentChange"
          />
          <button type="button" class="head-btn" :disabled="streaming" @click="reset">新对话</button>
          <button type="button" class="head-btn" @click="visible = false">收起</button>
        </div>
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
    <button v-else type="button" class="floating-btn" title="打开 AI 助手" aria-label="打开 AI 助手" @click="open">
      <span class="floating-btn__halo" aria-hidden="true" />
      <span class="floating-btn__orbit" aria-hidden="true" />
      <span class="floating-btn__ring" aria-hidden="true" />
      <span class="floating-btn__pulse" aria-hidden="true" />
      <span class="floating-btn__core">
        <!-- 20261226-chenweihua：3D 液态玻璃球内核，虹彩星云流动 + 玻璃高光 + 星环卫星，替换整套线稿风格图标 -->
        <svg class="robot-icon" viewBox="0 0 48 48" width="44" height="44" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="aiOrbHalo" cx="0.5" cy="0.5" r="0.5">
              <stop stop-color="#6ff2ff" stop-opacity="0.55" />
              <stop offset="0.55" stop-color="#6a63ff" stop-opacity="0.22" />
              <stop offset="1" stop-color="#6a63ff" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="aiOrbBody" cx="0.34" cy="0.27" r="0.86">
              <stop stop-color="#ffffff" />
              <stop offset="0.16" stop-color="#c4fcff" />
              <stop offset="0.4" stop-color="#48d2ff" />
              <stop offset="0.67" stop-color="#2c66ff" />
              <stop offset="0.87" stop-color="#6527e6" />
              <stop offset="1" stop-color="#190a58" />
            </radialGradient>
            <radialGradient id="aiOrbNebulaA" cx="0.5" cy="0.5" r="0.5">
              <stop stop-color="#a7fbff" stop-opacity="0.95" />
              <stop offset="0.6" stop-color="#2e8cff" stop-opacity="0.55" />
              <stop offset="1" stop-color="#2e8cff" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="aiOrbNebulaB" cx="0.5" cy="0.5" r="0.5">
              <stop stop-color="#ff9cf5" stop-opacity="0.7" />
              <stop offset="0.62" stop-color="#7a4dff" stop-opacity="0.45" />
              <stop offset="1" stop-color="#7a4dff" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="aiOrbStroke" x1="5" y1="8" x2="43" y2="40" gradientUnits="userSpaceOnUse">
              <stop stop-color="#c8fdff" />
              <stop offset="0.5" stop-color="#4cc9ff" />
              <stop offset="1" stop-color="#b79cff" />
            </linearGradient>
            <radialGradient id="aiOrbRim" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0.72" stop-color="#ffffff" stop-opacity="0" />
              <stop offset="0.9" stop-color="#b9fbff" stop-opacity="0.45" />
              <stop offset="1" stop-color="#e7feff" stop-opacity="0.9" />
            </radialGradient>
            <clipPath id="aiOrbClip">
              <circle cx="24" cy="24" r="15" />
            </clipPath>
            <filter id="aiOrbBlur" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="1.8" />
            </filter>
          </defs>
          <!-- 外层呼吸光晕与旋转星环 -->
          <circle class="orb-halo" cx="24" cy="24" r="22" fill="url(#aiOrbHalo)" />
          <g class="orb-orbit-ring">
            <circle
              cx="24"
              cy="24"
              r="20.2"
              stroke="url(#aiOrbStroke)"
              stroke-opacity="0.4"
              stroke-width="0.9"
              stroke-dasharray="14 5 3 5"
            />
            <circle
              cx="24"
              cy="24"
              r="20.2"
              stroke="#d9fdff"
              stroke-width="1.2"
              stroke-linecap="round"
              stroke-dasharray="1.6 62"
            />
          </g>
          <!-- 玻璃球体与内部流动星云 -->
          <circle cx="24" cy="24" r="15" fill="url(#aiOrbBody)" />
          <g clip-path="url(#aiOrbClip)">
            <g class="orb-nebula">
              <ellipse
                cx="24"
                cy="24"
                rx="13"
                ry="4.8"
                fill="url(#aiOrbNebulaA)"
                transform="rotate(28 24 24)"
                filter="url(#aiOrbBlur)"
              />
              <ellipse
                cx="24"
                cy="24"
                rx="11"
                ry="3.6"
                fill="url(#aiOrbNebulaB)"
                transform="rotate(-34 24 24)"
                filter="url(#aiOrbBlur)"
              />
              <path
                d="M10 26c4.6-8.8 14.6-12 25-8.2"
                stroke="url(#aiOrbStroke)"
                stroke-opacity="0.62"
                stroke-width="1.3"
                stroke-linecap="round"
              />
              <path
                d="M12.5 32c5.2-6.4 13.2-8.4 22-5.4"
                stroke="#e6c8ff"
                stroke-opacity="0.35"
                stroke-width="1"
                stroke-linecap="round"
              />
            </g>
            <circle cx="24" cy="24" r="15" fill="url(#aiOrbRim)" />
          </g>
          <!-- 玻璃边缘、镜面高光与底部反光 -->
          <circle cx="24" cy="24" r="15" stroke="url(#aiOrbStroke)" stroke-opacity="0.85" stroke-width="1.1" />
          <path
            class="orb-gloss"
            d="M13.4 17.2c2.2-4.2 6.4-6.6 11.2-6.8"
            stroke="#ffffff"
            stroke-width="2"
            stroke-linecap="round"
            opacity="0.85"
          />
          <circle cx="17.2" cy="16.6" r="2.2" fill="#ffffff" opacity="0.28" />
          <path
            d="M33.6 30.8c-2 1.6-4.6 2.4-7.2 2.2"
            stroke="#d9c6ff"
            stroke-width="1.1"
            stroke-linecap="round"
            opacity="0.55"
          />
          <!-- 前景星环与卫星光点 -->
          <g class="orb-satellite">
            <path
              d="M6.6 30.4c3.8 5.4 10.2 8.6 17.4 8.6 6.8 0 12.8-2.8 16.6-7.4"
              stroke="url(#aiOrbStroke)"
              stroke-width="1"
              stroke-linecap="round"
              opacity="0.72"
            />
            <circle class="orb-sat" cx="40.6" cy="31.6" r="1.35" fill="#e8feff" />
            <circle class="orb-sat orb-sat--delay" cx="17.8" cy="15.8" r="0.9" fill="#c6f8ff" />
          </g>
        </svg>
      </span>
    </button>
  </div>
</template>

<style scoped>
.floating-ai {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 2000;
}
.floating-btn {
  position: relative;
  display: grid;
  place-items: center;
  width: 58px;
  height: 58px;
  padding: 0;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 50%;
}
/* 20261226-chenweihua：全息科技风悬浮按钮，包含外圈轨道星点、能量弧环、扫描光束、旋转激光边框与全息机器人 */
.floating-btn__halo {
  position: absolute;
  inset: -16px;
  pointer-events: none;
  background: radial-gradient(circle, rgba(0, 210, 255, 0.36) 0%, rgba(93, 86, 255, 0.2) 44%, transparent 70%);
  border-radius: 50%;
  filter: blur(4px);
  animation: ai-halo-breathe 3.4s ease-in-out infinite;
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
/* 外层虚线轨道：反向慢转，两端带发光星点 */
.floating-btn__orbit {
  position: absolute;
  inset: -9px;
  pointer-events: none;
  border: 1px dashed rgba(126, 240, 255, 0.34);
  border-radius: 50%;
  animation: ai-orbit-spin 10s linear infinite;
}
.floating-btn__orbit::before,
.floating-btn__orbit::after {
  position: absolute;
  width: 5px;
  height: 5px;
  content: '';
  border-radius: 50%;
}
.floating-btn__orbit::before {
  top: -3px;
  left: calc(50% - 2.5px);
  background: #93f8ff;
  box-shadow: 0 0 9px 2px rgba(0, 229, 255, 0.85);
}
.floating-btn__orbit::after {
  right: calc(50% - 2.5px);
  bottom: -3px;
  background: #b79cff;
  box-shadow: 0 0 9px 2px rgba(139, 108, 255, 0.85);
}
.floating-btn__ring {
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  background: conic-gradient(
    from 0deg,
    rgba(0, 229, 255, 0),
    #00e5ff 16%,
    #7b6bff 40%,
    #00f0ff 64%,
    #6d5efc 82%,
    rgba(0, 229, 255, 0)
  );
  /* 用径向遮罩挖空中心，只保留外圈发光弧段，避免整块色盘压住内核 */
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 5px), #000 calc(100% - 4px));
  filter: drop-shadow(0 0 8px rgba(0, 229, 255, 0.68));
  animation: ai-ring-spin 3.6s linear infinite;
}
.floating-btn__pulse {
  position: absolute;
  inset: -1px;
  pointer-events: none;
  border: 1px solid rgba(96, 226, 255, 0.55);
  border-radius: 50%;
  box-shadow: 0 0 10px rgba(0, 229, 255, 0.25);
  animation: ai-pulse 2.6s ease-out infinite;
}
.floating-btn__core {
  position: relative;
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  overflow: hidden;
  color: #eaf9ff;
  /* 20261226-chenweihua：内核背景改为流动极光球面，多层蓝紫光团缓慢位移，不再使用传统单色渐变球 */
  background:
    radial-gradient(circle at 28% 24%, rgba(165, 252, 255, 0.52) 0%, rgba(72, 188, 255, 0.18) 28%, transparent 50%),
    radial-gradient(circle at 78% 26%, rgba(84, 126, 255, 0.5) 0%, transparent 46%),
    radial-gradient(circle at 74% 80%, rgba(184, 126, 255, 0.56) 0%, rgba(90, 70, 230, 0.2) 34%, transparent 56%),
    radial-gradient(circle at 22% 78%, rgba(0, 216, 255, 0.42) 0%, transparent 44%),
    linear-gradient(145deg, #06143a 0%, #0d2a72 46%, #2b177f 100%);
  background-position: 20% 20%;
  background-size: 170% 170%;
  border: 1px solid rgba(159, 240, 255, 0.68);
  border-radius: 50%;
  box-shadow:
    0 0 0 1px rgba(6, 16, 46, 0.75),
    inset 0 0 22px rgba(96, 228, 255, 0.42),
    inset 0 -8px 16px rgba(104, 66, 255, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.36),
    0 10px 26px rgba(24, 96, 255, 0.52),
    0 0 30px rgba(0, 229, 255, 0.42);
  animation: ai-core-bg-flow 9s ease-in-out infinite;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}
.floating-btn__core::before {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: '';
  background: linear-gradient(115deg, transparent 20%, rgba(160, 244, 255, 0.32) 46%, transparent 68%);
  transform: translateX(-120%);
  transition: transform 0.55s ease;
}
/* 内核旋转激光弧边：遮罩只留 1px 细环，形成高速扫描光圈 */
.floating-btn__core::after {
  position: absolute;
  inset: 4px;
  pointer-events: none;
  content: '';
  background: conic-gradient(
    from 0deg,
    transparent 0 22%,
    rgba(126, 246, 255, 0.9) 32%,
    transparent 44% 62%,
    rgba(167, 139, 250, 0.85) 78%,
    transparent 92%
  );
  border-radius: 50%;
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px));
  mask: radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 1px));
  animation: ai-core-spin 4.2s linear infinite;
}
.floating-btn:hover .floating-btn__halo {
  opacity: 1;
  transform: scale(1.08);
}
.floating-btn:hover .floating-btn__orbit {
  animation-duration: 4.5s;
}
.floating-btn:hover .floating-btn__ring {
  animation-duration: 1.6s;
}
.floating-btn:hover .floating-btn__core {
  box-shadow:
    0 0 0 1px rgba(6, 16, 46, 0.75),
    inset 0 0 24px rgba(72, 214, 255, 0.48),
    inset 0 1px 0 rgba(255, 255, 255, 0.42),
    0 12px 30px rgba(24, 96, 255, 0.58),
    0 0 36px rgba(0, 229, 255, 0.55);
  transform: translateY(-3px) scale(1.04);
}
.floating-btn:hover .floating-btn__core::before {
  transform: translateX(120%);
}
.floating-btn:active .floating-btn__core {
  transform: translateY(-1px) scale(0.96);
}
.robot-icon {
  position: relative;
  z-index: 1;
  filter: drop-shadow(0 0 9px rgba(100, 232, 255, 0.8));
}
/* 20261226-chenweihua：3D 玻璃球内核动效，星云缓慢旋转、光晕呼吸、星环旋转与卫星闪烁 */
.orb-halo {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-orb-halo 3.4s ease-in-out infinite;
}
.orb-orbit-ring {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-core-spin 18s linear infinite;
}
.orb-nebula {
  transform-box: fill-box;
  transform-origin: center;
  animation: ai-orb-nebula 10s linear infinite;
}
.orb-gloss {
  animation: ai-orb-gloss 3.6s ease-in-out infinite;
}
.orb-sat {
  filter: drop-shadow(0 0 4px rgba(190, 251, 255, 0.95));
  animation: ai-orb-sat 2.6s ease-in-out infinite;
}
.orb-sat--delay {
  animation-delay: 1.3s;
}
@keyframes ai-halo-breathe {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.94);
  }
  50% {
    opacity: 1;
    transform: scale(1.04);
  }
}
@keyframes ai-orbit-spin {
  to {
    transform: rotate(-360deg);
  }
}
@keyframes ai-ring-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes ai-core-spin {
  to {
    transform: rotate(360deg);
  }
}
/* 20261226-chenweihua：通过背景位移让多层极光光团缓慢流动，形成全息能量球面质感 */
@keyframes ai-core-bg-flow {
  0%,
  100% {
    background-position: 20% 20%;
  }
  50% {
    background-position: 80% 80%;
  }
}
@keyframes ai-pulse {
  0% {
    opacity: 0.7;
    transform: scale(0.96);
  }
  70%,
  100% {
    opacity: 0;
    transform: scale(1.42);
  }
}
@keyframes ai-orb-halo {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.92);
  }
  50% {
    opacity: 0.95;
    transform: scale(1.06);
  }
}
@keyframes ai-orb-nebula {
  to {
    transform: rotate(360deg);
  }
}
@keyframes ai-orb-gloss {
  0%,
  100% {
    opacity: 0.7;
  }
  50% {
    opacity: 1;
  }
}
@keyframes ai-orb-sat {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .floating-btn__halo,
  .floating-btn__orbit,
  .floating-btn__ring,
  .floating-btn__pulse,
  .floating-btn__core::after,
  .orb-halo,
  .orb-orbit-ring,
  .orb-nebula,
  .orb-gloss,
  .orb-sat {
    animation: none;
  }
  .floating-btn__pulse {
    opacity: 0;
  }
  .floating-btn__core::before {
    display: none;
  }
  .floating-btn__core {
    animation: none;
    transition: none;
  }
}
.floating-panel {
  display: flex;
  flex-direction: column;
  width: 440px;
  height: 620px;
  max-height: calc(100vh - 48px);
  overflow: hidden;
  color: rgb(var(--base-text-color, 31 41 55));
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.12);
  border-radius: 14px;
  box-shadow:
    0 24px 60px rgba(15, 23, 42, 0.22),
    0 4px 14px rgba(15, 23, 42, 0.08);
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
.floating-ai :deep(.ai-chat-empty) {
  max-width: 280px;
  padding: 14px 16px;
  margin: auto;
  font-size: 13px;
  line-height: 1.7;
  color: rgb(var(--base-text-color, 31 41 55) / 0.52);
  text-align: center;
  opacity: 1;
}
.floating-ai :deep(.ai-composer) {
  padding: 10px 12px 12px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.015);
  border-top: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.08);
}
@media (max-width: 520px) {
  .floating-ai {
    right: 12px;
    bottom: 12px;
  }
  .floating-panel {
    width: calc(100vw - 24px);
    height: calc(100vh - 24px);
    max-height: calc(100vh - 24px);
  }
  .floating-sub,
  .agent-select {
    display: none;
  }
  .floating-head {
    padding: 10px 12px;
  }
}
</style>
