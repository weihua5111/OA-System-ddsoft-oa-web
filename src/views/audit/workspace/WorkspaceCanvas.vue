<script setup lang="ts">
/**
 * 20261227-W5：工作台中栏（规范 §7.2/§7.3）。
 * 欢迎语 + 角色快捷任务 + 输入框；对话消息与块画布（AuditBlockRenderer 逐块追加）；
 * 运行阶段条（理解→计划→调用能力→生成结果）、取消、失败重试 + AI 页面出口；
 * approvalCard 事件转交 runtime 确认/审批/拒绝/取消；block-action 本地路由/追问/能力；
 * draft-export 记录到上下文；Enter 发送 / Shift+Enter 换行（兼容中文输入法组字）。
 */
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import type { AgentRun } from '../agent/types';
import type { AuditBlockLike, BlockEmitPayload } from '../blocks/types';
import { useAuditI18n } from '../locales';
import { toggleWsSidebar, wsSidebarCollapsed } from '../shell/sidebar-bus';
import { isRegisteredCapability, resolveRunStage } from './runtime-client';
import type { WorkspaceApprovalAction, WorkspaceBlockAction, WorkspaceExportRecord } from './types';
import type { WorkspaceQuickTask } from './roles';
import { openCommandPalette } from './command-bus';
import TraditionalViewSwitch from './TraditionalViewSwitch.vue';
import AuditCollapseToggle from './AuditCollapseToggle.vue';
import BlockLoadError from './BlockLoadError.vue';
import BlockLoading from './BlockLoading.vue';
import WsIcon from './WsIcon.vue';
import WorkspacePrimaryView from './WorkspacePrimaryView.vue';

type PrimaryViewKey = 'workspace' | 'tasks' | 'objects' | 'reports' | 'governance' | 'config';

const props = defineProps<{
  run: AgentRun | null;
  quickTasks: WorkspaceQuickTask[];
  welcome: string;
  welcomeHint: string;
  roleLabel: string;
  aiDisabled: boolean;
  initError: string | null;
  runtimeReady: boolean;
  /** 桌面端上下文面板是否展开（仅用于头部按钮态） */
  contextOpen: boolean;
  /** 20261228-R4：主侧栏 6 入口对应的受控视图（query.view），workspace 为默认欢迎态 */
  primaryView?: PrimaryViewKey;
  /** 对象中心二级 tab（query.type） */
  objectType?: string;
}>();

const emit = defineEmits<{
  (e: 'send', prompt: string): void;
  (e: 'cancel'): void;
  (e: 'retry'): void;
  (e: 'approval-action', action: WorkspaceApprovalAction): void;
  (e: 'block-action', action: WorkspaceBlockAction): void;
  (e: 'draft-export', record: WorkspaceExportRecord): void;
  (e: 'open-traditional'): void;
  (e: 'toggle-sessions'): void;
  (e: 'toggle-context'): void;
  (e: 'retry-init'): void;
}>();

const router = useRouter();
const { messages, locale } = useAuditI18n();
// 20261228-chenweihua：任务栏收起/展开按钮（嵌入中栏 header，位于 h1 左侧）
const sidebarCollapseLabel = computed(() => (locale.value === 'en-US' ? 'Workspace tasks' : '工作台任务栏'));

/** W4 块渲染器：经 blocks barrel 异步加载 + 失败兜底，避免缺模块白屏 */
const AuditBlockRenderer = defineAsyncComponent({
  loader: () => import('../blocks').then(mod => mod.AuditBlockRenderer),
  delay: 120,
  timeout: 20000,
  loadingComponent: BlockLoading,
  errorComponent: BlockLoadError
});

const draft = ref('');
const textareaRef = ref<HTMLTextAreaElement | null>(null);
const scrollRef = ref<HTMLElement | null>(null);
const exportTip = ref('');
let exportTipTimer: ReturnType<typeof setTimeout> | null = null;
/** B.2 动作校验失败提示（未注册能力 / 不存在路由），仅 UI 反馈，不产生执行 */
const actionTip = ref('');
let actionTipTimer: ReturnType<typeof setTimeout> | null = null;

function showActionTip(text: string) {
  actionTip.value = text;
  if (actionTipTimer) clearTimeout(actionTipTimer);
  actionTipTimer = setTimeout(() => {
    actionTip.value = '';
  }, 3600);
}

const status = computed(() => props.run?.status ?? 'idle');
const activeStatuses = ['planning', 'calling', 'streaming', 'executing'];
const isRunning = computed(() => activeStatuses.includes(status.value));
const isFailed = computed(() => status.value === 'failed' || Boolean(props.initError));
const showWelcome = computed(() => !props.run);
/** R4：非 workspace 主入口时渲染 AI 原生受控视图，隐藏通用快捷卡网格避免重复 */
const controlledView = computed<Exclude<PrimaryViewKey, 'workspace'> | null>(() =>
  props.primaryView && props.primaryView !== 'workspace' ? props.primaryView : null
);
const blocks = computed<AuditBlockLike[]>(() => props.run?.blocks ?? []);
const stageIndex = computed(() => resolveRunStage(props.run));

const stages = computed(() => [
  messages.value.workspace.stageUnderstand,
  messages.value.workspace.stagePlan,
  messages.value.workspace.stageCall,
  messages.value.workspace.stageGenerate
]);

const statusText = computed(() => {
  if (props.initError) return messages.value.workspace.error.initTitle;
  return messages.value.workspace.status[status.value] ?? status.value;
});

const errorMessage = computed(() => {
  if (props.run?.error?.message) return props.run.error.message;
  return props.initError ?? '';
});

const fallbackRoute = computed(() => {
  const errorRoute = (props.run?.error as { fallbackRoute?: string } | undefined)?.fallbackRoute;
  if (errorRoute) return errorRoute;
  const blockWithRoute = [...(props.run?.blocks ?? [])].reverse().find(b => Boolean(b.fallbackRoute));
  return blockWithRoute?.fallbackRoute ?? '';
});

/**
 * v1.1 B.3：S5 拒绝/取消/超时零执行。
 * 兼容两种 runtime 表现：status=cancelled，或 completed 但 summary 注明未执行/已拒绝，
 * 以及最后一条审批记录为 rejected/cancelled；此时不得展示“成功执行”。
 */
const writeNotExecuted = computed(() => {
  const run = props.run;
  if (!run) return false;
  if (run.status === 'cancelled') return true;
  const records = run.approvals ?? [];
  const latest = records.length ? records[records.length - 1] : undefined;
  if (latest && (latest.state === 'rejected' || latest.state === 'cancelled')) return true;
  if (run.status === 'completed' && /未执行|已拒绝|拒绝|取消|rejected|cancelled/i.test(run.summary ?? '')) {
    return true;
  }
  return false;
});

const composerPlaceholder = computed(() =>
  props.run && !isRunning.value
    ? messages.value.workspace.followupPlaceholder
    : messages.value.workspace.inputPlaceholder
);

function autoResize() {
  const el = textareaRef.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
}

function submitDraft() {
  const prompt = draft.value.trim();
  if (!prompt || isRunning.value || !props.runtimeReady) return;
  emit('send', prompt);
  draft.value = '';
  nextTick(autoResize);
}

function onTextareaKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    submitDraft();
  }
}

function onQuickTask(task: WorkspaceQuickTask) {
  if (!props.runtimeReady) return;
  emit('send', task.prompt);
}

function scrollToBottom() {
  nextTick(() => {
    const el = scrollRef.value;
    if (el) el.scrollTop = el.scrollHeight;
  });
}

watch(
  () => [blocks.value.length, status.value, props.run?.id],
  () => scrollToBottom(),
  { flush: 'post' }
);

function blockApprovalState(block: AuditBlockLike): string {
  const dataState = (block.data as Record<string, unknown> | undefined)?.state;
  if (typeof dataState === 'string') return dataState;
  const records = props.run?.approvals ?? [];
  const latest = records.length ? records[records.length - 1] : undefined;
  // ActionProposal 无 status 字段；审批态只取块自身 data.state 与 runtime 注入的最新审批记录
  return latest?.state ?? '';
}

function onApprovalAction(payload: WorkspaceApprovalAction) {
  emit('approval-action', payload);
}

type WsBlockAction = NonNullable<BlockEmitPayload['action']>;

function resolveAskPrompt(payload: BlockEmitPayload, action: WsBlockAction): string | undefined {
  const paramsPrompt = typeof action.params?.prompt === 'string' ? action.params.prompt : undefined;
  return action.prompt ?? payload.prompt ?? paramsPrompt;
}

/**
 * v1.1 B.2：ROUTE 动作必须命中真实路由（audit_not_found 兜底不计为真实页面）。
 * 外部平台路径（如 /workflow/approval）由 router.resolve 正常匹配，同样放行。
 */
function isRealRoute(route: string): boolean {
  try {
    const resolved = router.resolve(route);
    if (!resolved.matched.length) return false;
    const last = resolved.matched[resolved.matched.length - 1];
    return last?.name !== 'audit_not_found';
  } catch {
    return false;
  }
}

async function submitCapabilityAction(action: WsBlockAction): Promise<void> {
  const paramsCap = typeof action.params?.capabilityId === 'string' ? action.params.capabilityId : '';
  const capId = action.capabilityId ?? paramsCap;
  const label = action.label ?? capId;
  // B.2：CAPABILITY 只能指向已注册能力，未注册 fail-closed，不伪造执行
  if (!capId || !(await isRegisteredCapability(capId))) {
    showActionTip(messages.value.workspace.capabilityUnregistered.replace('{id}', capId || '-'));
    return;
  }
  emit('send', `请使用审计能力 ${capId}（${label}）执行对应任务，并给出结果与来源引用。`);
}

function onBlockAction(payload: BlockEmitPayload) {
  // W4 冻结契约：payload.action 是 AuditBlockAction 对象（非字符串）
  const action = payload.action;
  const kind = action?.kind ?? '';

  if (kind === 'ROUTE' && action?.route) {
    if (!isRealRoute(action.route)) {
      showActionTip(messages.value.workspace.routeMissing.replace('{route}', action.route));
      return;
    }
    router.push(action.route).catch(() => undefined);
    emit('block-action', { action: kind, route: action.route, row: payload.row });
    return;
  }
  if (kind === 'ASK') {
    const askPrompt = action ? resolveAskPrompt(payload, action) : payload.prompt;
    if (askPrompt) {
      emit('send', askPrompt);
    } else {
      emit('block-action', { action: kind, row: payload.row, payload });
    }
    return;
  }
  if (kind === 'CAPABILITY' && action) {
    submitCapabilityAction(action);
    return;
  }
  emit('block-action', {
    action: kind,
    route: action?.route,
    prompt: action?.prompt ?? payload.prompt,
    capabilityId: action?.capabilityId,
    row: payload.row,
    payload
  });
}

function onAsk(payload: { prompt?: string; blockId?: string }) {
  if (payload?.prompt) emit('send', payload.prompt);
}

function onDraftExport(payload: unknown) {
  // W4 DraftExportPayload：{ blockId, format, title, sections }（块内已完成安全下载/打印）
  const raw = (payload ?? {}) as {
    blockId?: string;
    format?: string;
    title?: string;
    sections?: unknown[];
  };
  const sectionCount = Array.isArray(raw.sections) ? raw.sections.length : 0;
  const record: WorkspaceExportRecord = {
    id: `export-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    runId: props.run?.id,
    blockId: raw.blockId,
    kind: raw.format ? String(raw.format).toUpperCase() : 'DRAFT',
    title: raw.title || messages.value.workspace.block.exportRecorded,
    detail: sectionCount ? `${sectionCount} sections` : undefined,
    createdAt: new Date().toISOString()
  };
  emit('draft-export', record);
  exportTip.value = messages.value.workspace.block.exportRecorded;
  if (exportTipTimer) clearTimeout(exportTipTimer);
  exportTipTimer = setTimeout(() => {
    exportTip.value = '';
  }, 2600);
}

function openFallbackRoute() {
  if (fallbackRoute.value) router.push(fallbackRoute.value).catch(() => undefined);
  else emit('open-traditional');
}
</script>

<template>
  <section class="ws-canvas" data-testid="workspace-canvas">
    <header class="ws-canvas__header">
      <div class="ws-canvas__heading">
        <!-- 20261228-chenweihua：任务栏收起/展开按钮置于 h1 左侧，与顶栏同一行，不单独占列（仅手机 <768px 抽屉模式隐藏） -->
        <AuditCollapseToggle
          inline
          class="ws-collapse-toggle"
          :collapsed="wsSidebarCollapsed"
          :label="sidebarCollapseLabel"
          @toggle="toggleWsSidebar"
        />
        <button
          type="button"
          class="ws-icon-btn ws-mobile-only"
          data-testid="workspace-open-sessions"
          :aria-label="messages.workspace.drawer.openSessions"
          @click="emit('toggle-sessions')"
        >
          <WsIcon name="panel-left" :size="17" />
        </button>
        <div class="ws-canvas__titles">
          <h1>{{ messages.workspace.title }}</h1>
          <p class="ws-canvas__subtitle">
            <span
              class="ws-demo-badge"
              data-testid="workspace-demo-badge"
              :title="messages.workspace.modeDemoFull"
            >{{ messages.workspace.modeDemo }}</span>
            <span class="ws-canvas__subtitle-text">{{ messages.workspace.subtitle }}</span>
          </p>
        </div>
      </div>
      <div class="ws-canvas__actions">
        <!-- 常驻运行状态钩子（无 run 时显示 idle，保证 E2E/red-team 稳定定位） -->
        <span
          class="ws-header-status"
          data-testid="workspace-status"
          :data-status="status"
          :class="{ 'ws-header-status--active': isRunning, 'ws-header-status--failed': isFailed }"
        >
          <span class="ws-header-status__dot" aria-hidden="true" />
          {{ statusText }}
        </span>
        <button
          type="button"
          class="ws-command-trigger"
          data-testid="workspace-command-trigger"
          :aria-label="messages.workspace.command.trigger"
          @click="openCommandPalette"
        >
          <WsIcon name="command" :size="14" />
          <span class="ws-command-trigger__label">{{ messages.sidebar.commandTrigger }}</span>
          <kbd>Ctrl K</kbd>
        </button>
        <TraditionalViewSwitch mode="switch" />
        <!-- 20261228-chenweihua：桌面端上下文面板开关；面板展开时不显示（避免与面板内收起按钮重复），仅收起后显示 -->
        <button
          v-show="!contextOpen"
          type="button"
          class="ws-icon-btn ws-context-toggle"
          data-testid="workspace-context-toggle"
          :aria-label="messages.workspace.context.expand"
          :title="messages.workspace.context.expand"
          :aria-expanded="false"
          @click="emit('toggle-context')"
        >
          <!-- 20261228-chenweihua：图标与侧栏收起按钮保持一致（圆角外框 + 左侧分栏线） -->
          <svg
            class="ws-icon"
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <path d="M9 4v16" />
          </svg>
        </button>
        <button
          type="button"
          class="ws-icon-btn ws-mobile-only"
          data-testid="workspace-open-context"
          :aria-label="messages.workspace.drawer.openContext"
          @click="emit('toggle-context')"
        >
          <WsIcon name="panel-right" :size="17" />
        </button>
      </div>
    </header>

    <div ref="scrollRef" class="ws-canvas__scroll" data-testid="workspace-blocks">
      <!-- 首屏欢迎 + 角色快捷任务 -->
      <div v-if="showWelcome" class="ws-welcome" data-testid="workspace-welcome">
        <!-- A-NAV-004：受控视图激活时不再堆叠通用 Hero，首屏直接呈现受控视图 -->
        <div v-if="!controlledView" class="ws-welcome__hero">
          <div class="ws-welcome__avatar" aria-hidden="true">
            <WsIcon name="sparkles" :size="26" />
          </div>
          <div>
            <h2>{{ welcome }}</h2>
            <p>{{ welcomeHint }}</p>
            <p class="ws-welcome__role">
              <WsIcon name="shield" :size="13" />
              {{ messages.workspace.roleQuickHint.replace('{role}', roleLabel) }}
            </p>
          </div>
        </div>

        <!-- A-NAV-002：AI 关闭 / 运行时故障横幅前置到快捷卡与受控视图之前，保证首屏可见 -->
        <div v-if="aiDisabled" class="ws-welcome__ai-off" data-testid="workspace-ai-disabled">
          <TraditionalViewSwitch mode="ai-disabled" />
        </div>

        <div v-if="initError" class="ws-welcome__fallback" data-testid="workspace-runtime-fallback">
          <TraditionalViewSwitch mode="fallback" retryable @retry="emit('retry-init')" />
        </div>

        <!-- 20261228-R4：5 个主入口的 AI 原生受控视图（任务/对象/报告/治理/配置） -->
        <WorkspacePrimaryView
          v-if="controlledView"
          :view="controlledView"
          :object-type="objectType"
          @run-prompt="emit('send', $event)"
        />

        <div v-else class="ws-quick">
          <h3>{{ messages.workspace.quickTasks }}</h3>
          <div class="ws-quick__grid">
            <button
              v-for="task in quickTasks"
              :key="task.id"
              type="button"
              class="ws-quick-card"
              data-testid="workspace-quick-task"
              :data-quick-id="task.testId"
              :disabled="!runtimeReady"
              @click="onQuickTask(task)"
            >
              <span class="ws-quick-card__icon"><WsIcon name="sparkles" :size="16" /></span>
              <span class="ws-quick-card__label">{{ task.label[locale] }}</span>
              <!-- EN 模式下中文 planner prompt 不作为 UI 文案展示，回退能力 ID -->
              <span class="ws-quick-card__prompt" :class="{ 'ws-quick-card__prompt--mono': locale === 'en-US' }">
                {{ locale === 'en-US' ? task.capabilityId || task.prompt : task.prompt }}
              </span>
            </button>
          </div>
        </div>
      </div>

      <!-- 运行对话与块画布 -->
      <div v-else class="ws-run" data-testid="workspace-run">
        <div class="ws-user-bubble" data-testid="workspace-user-prompt">
          <span class="ws-user-bubble__label">{{ messages.workspace.title }}</span>
          <p>{{ run?.prompt }}</p>
        </div>

        <!-- 运行阶段条 + 状态 + 取消 -->
        <div
          class="ws-run-status"
          :data-status="status"
          :class="{ 'ws-run-status--active': isRunning }"
        >
          <ol class="ws-steps">
            <li
              v-for="(step, idx) in stages"
              :key="step"
              class="ws-step"
              :class="{
                'ws-step--done': stageIndex > idx || status === 'completed',
                'ws-step--active': stageIndex === idx && isRunning
              }"
            >
              <span class="ws-step__dot">
                <WsIcon v-if="stageIndex > idx || status === 'completed'" name="check" :size="11" />
                <template v-else>{{ idx + 1 }}</template>
              </span>
              <span class="ws-step__label">{{ step }}</span>
              <span v-if="idx < stages.length - 1" class="ws-step__line" />
            </li>
          </ol>
          <div class="ws-run-status__side">
            <span class="ws-run-status__text" data-testid="workspace-status-text">{{ statusText }}</span>
            <button
              v-if="isRunning"
              type="button"
              class="ws-cancel-btn"
              data-testid="workspace-cancel"
              @click="emit('cancel')"
            >
              <WsIcon name="stop" :size="13" />
              {{ messages.workspace.cancel }}
            </button>
          </div>
        </div>

        <!-- 块画布：外层包装保证 data-block-type / data-block-id 钩子（testid 挂在常驻滚动容器） -->
        <div class="ws-blocks">
          <div
            v-for="block in blocks"
            :key="block.id"
            class="ws-block-item"
            :data-block-type="block.type"
            :data-block-id="block.id"
          >
            <AuditBlockRenderer
              :block="block"
              :locale="locale"
              :approval-state="blockApprovalState(block)"
              :interactive="true"
              @approval-action="onApprovalAction"
              @block-action="onBlockAction"
              @draft-export="onDraftExport"
              @ask="onAsk"
            />
          </div>
          <p v-if="blocks.length === 0 && !isFailed" class="ws-blocks__pending">
            <span class="ws-typing-dot" />{{ messages.workspace.status.planning }}
          </p>
        </div>

        <!-- 失败态：error.message + 重试 + AI 页面出口 -->
        <div v-if="isFailed" class="ws-error" role="alert" data-testid="workspace-error">
          <div class="ws-error__head">
            <WsIcon name="warning" :size="17" />
            <strong>{{ messages.workspace.status.failed }}</strong>
          </div>
          <p v-if="errorMessage" class="ws-error__message" data-testid="workspace-error-message">{{ errorMessage }}</p>
          <div class="ws-error__actions">
            <button type="button" class="ws-error__retry" data-testid="workspace-retry" @click="emit('retry')">
              <WsIcon name="refresh" :size="14" />
              {{ messages.workspace.retry }}
            </button>
            <button type="button" class="ws-error__traditional" data-testid="workspace-error-traditional" @click="openFallbackRoute">
              <WsIcon name="menu" :size="14" />
              {{ fallbackRoute ? messages.workspace.block.openRoute : messages.workspace.traditional.openTraditional }}
            </button>
          </div>
        </div>

        <!-- 取消/拒绝后的终态提示：明确写操作零执行（v1.1 B.3） -->
        <p v-if="status === 'cancelled'" class="ws-terminal-note" data-testid="workspace-cancelled-note">
          {{ messages.workspace.status.cancelled }}
        </p>
        <div
          v-if="writeNotExecuted"
          class="ws-write-not-executed"
          role="status"
          data-testid="workspace-write-not-executed"
        >
          <WsIcon name="info" :size="15" />
          <span>{{ messages.workspace.writeNotExecuted }}</span>
        </div>
        <p v-else-if="status === 'completed'" class="ws-terminal-note ws-terminal-note--ok" data-testid="workspace-completed-note">
          <WsIcon name="check" :size="13" />{{ messages.workspace.status.completed }}
        </p>
      </div>
    </div>

    <!-- 导出反馈 toast -->
    <Transition name="ws-tip">
      <div v-if="exportTip" class="ws-export-tip" role="status" data-testid="workspace-export-tip">
        <WsIcon name="check" :size="14" />{{ exportTip }}
      </div>
    </Transition>

    <!-- B.2 动作校验失败提示（未注册能力 / 不存在路由） -->
    <Transition name="ws-tip">
      <div v-if="actionTip" class="ws-export-tip ws-export-tip--warn" role="alert" data-testid="workspace-action-tip">
        <WsIcon name="warning" :size="14" />{{ actionTip }}
      </div>
    </Transition>

    <!-- 输入区 -->
    <footer class="ws-composer" data-testid="workspace-composer">
      <div v-if="initError" class="ws-composer__init-error">
        <span>{{ initError }}</span>
        <button type="button" data-testid="workspace-init-retry" @click="emit('retry-init')">
          <WsIcon name="refresh" :size="13" />{{ messages.workspace.error.retry }}
        </button>
      </div>
      <div class="ws-composer__box" :class="{ 'ws-composer__box--disabled': !runtimeReady }">
        <textarea
          ref="textareaRef"
          v-model="draft"
          class="ws-composer__input"
          data-testid="workspace-input"
          rows="1"
          :placeholder="composerPlaceholder"
          :aria-label="composerPlaceholder"
          :disabled="!runtimeReady"
          @input="autoResize"
          @keydown="onTextareaKeydown"
        />
        <button
          type="button"
          class="ws-composer__send"
          data-testid="workspace-send"
          :disabled="!draft.trim() || isRunning || !runtimeReady"
          :aria-label="messages.workspace.send"
          @click="submitDraft"
        >
          <WsIcon name="send" :size="16" />
        </button>
      </div>
      <p class="ws-composer__hint">
        <span>{{ messages.workspace.runningHint }}</span>
        <span class="ws-composer__kbd">Enter ↵ · Shift+Enter</span>
      </p>
    </footer>
  </section>
</template>

<style scoped>
.ws-canvas {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  background: var(--pv-surface, #fff);
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 12px;
  overflow: hidden;
}
.ws-canvas__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--pv-border, #eef2f7);
}
.ws-canvas__heading {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
}
/* 20261228-chenweihua：标题区改为单行：h1 + Demo 徽标 + 副标题文案同一行展示，空间不足时才省略副标题尾部 */
.ws-canvas__titles {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}
.ws-canvas__titles h1 {
  flex: 0 0 auto;
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  color: var(--pv-text, #0f172a);
  /* R4：窄中栏下中文标题不得逐字竖排，保持单行 */
  white-space: nowrap;
}
.ws-canvas__subtitle {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-size: 11.5px;
  line-height: 1.4;
  color: var(--pv-text-secondary, #94a3b8);
  white-space: nowrap;
}
.ws-canvas__subtitle-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ws-demo-badge {
  flex: 0 0 auto;
  padding: 1px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 10%, var(--pv-surface, #fff));
  color: var(--pv-primary, #2563eb);
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
}
.ws-canvas__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
}
.ws-header-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 220px;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--pv-border, #e3e8f0);
  background: var(--pv-surface, #fff);
  color: var(--pv-text-secondary, #64748b);
  font-size: 12px;
  line-height: 1.6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ws-header-status__dot {
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #94a3b8;
}
.ws-header-status--active .ws-header-status__dot {
  background: #2563eb;
  animation: ws-pulse 1.1s ease-in-out infinite;
}
.ws-header-status--failed .ws-header-status__dot {
  background: #dc2626;
}
@keyframes ws-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
.ws-icon-btn {
  display: none;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 8px;
  background: var(--pv-surface, #fff);
  color: var(--pv-text-secondary, #475569);
  cursor: pointer;
}
/* 20261228-chenweihua：上下文面板开关（仅面板收起时显示）；默认态显示边框，整体尺寸收敛（图标尺寸不变） */
.ws-icon-btn.ws-context-toggle {
  display: inline-flex;
  width: 28px;
  height: 28px;
  border: 1px solid var(--pv-border, #cfd9e6);
}
.ws-command-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 8px;
  background: var(--pv-bg, #f8fafc);
  color: var(--pv-text-secondary, #64748b);
  font-size: 12.5px;
  cursor: pointer;
}
.ws-command-trigger:hover {
  border-color: var(--pv-primary, #2563eb);
  color: var(--pv-primary, #2563eb);
}
.ws-command-trigger kbd {
  padding: 1px 6px;
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 5px;
  background: var(--pv-surface, #fff);
  font-size: 10.5px;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-canvas__scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 20px;
  background:
    radial-gradient(1200px 300px at 80% -10%, color-mix(in srgb, var(--pv-primary, #2563eb) 6%, transparent), transparent),
    var(--pv-surface, #fff);
}

/* 欢迎区 */
.ws-welcome {
  max-width: 860px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 12px 0 24px;
}
.ws-welcome__hero {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}
.ws-welcome__avatar {
  flex: 0 0 48px;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: linear-gradient(135deg, var(--pv-primary, #2563eb), #7c3aed);
  box-shadow: 0 10px 24px color-mix(in srgb, var(--pv-primary, #2563eb) 30%, transparent);
  /* 20261228-chenweihua：欢迎头像轻浮动，仅动画 transform 走合成层，不触发布局重排 */
  animation: ws-avatar-float 3.6s ease-in-out infinite;
}
.ws-welcome__avatar .ws-icon {
  /* 20261228-chenweihua：星芒图标做缓慢呼吸缩放与轻转，与本体的上下浮动形成错峰节奏 */
  animation: ws-avatar-sparkle 2.8s ease-in-out infinite;
  transform-origin: center;
}
@keyframes ws-avatar-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-4px);
  }
}
@keyframes ws-avatar-sparkle {
  0%,
  100% {
    transform: scale(1) rotate(0deg);
    opacity: 0.92;
  }
  50% {
    transform: scale(1.12) rotate(8deg);
    opacity: 1;
  }
}
/* 20261228-chenweihua：尊重系统减少动态效果偏好，关闭头像动效 */
@media (prefers-reduced-motion: reduce) {
  .ws-welcome__avatar,
  .ws-welcome__avatar .ws-icon {
    animation: none;
  }
}
.ws-welcome__hero h2 {
  margin: 2px 0 8px;
  font-size: 19px;
  line-height: 1.5;
  color: var(--pv-text, #0f172a);
}
.ws-welcome__hero p {
  margin: 0 0 6px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text-secondary, #64748b);
}
.ws-welcome__role {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px !important;
  color: var(--pv-primary, #2563eb) !important;
}
.ws-quick h3 {
  margin: 0 0 10px;
  font-size: 12.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--pv-text-secondary, #64748b);
}
.ws-quick__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.ws-quick-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 13px 14px;
  border: 1px solid var(--pv-border, #e3e8f0);
  border-radius: 12px;
  background: var(--pv-surface, #fff);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}
.ws-quick-card:hover:not(:disabled) {
  border-color: var(--pv-primary, #2563eb);
  transform: translateY(-1px);
  box-shadow: 0 10px 24px rgba(37, 99, 235, 0.1);
}
.ws-quick-card:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.ws-quick-card__icon {
  color: var(--pv-primary, #2563eb);
}
.ws-quick-card__label {
  font-size: 13.5px;
  font-weight: 650;
  color: var(--pv-text, #1f2937);
}
.ws-quick-card__prompt {
  font-size: 12px;
  line-height: 1.55;
  color: var(--pv-text-secondary, #94a3b8);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ws-welcome__ai-off,
.ws-welcome__fallback {
  max-width: 560px;
}

/* 运行区 */
.ws-run {
  max-width: 920px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.ws-user-bubble {
  align-self: flex-end;
  max-width: 82%;
  padding: 10px 14px;
  border-radius: 14px 14px 4px 14px;
  background: color-mix(in srgb, var(--pv-primary, #2563eb) 10%, var(--pv-surface, #fff));
  border: 1px solid color-mix(in srgb, var(--pv-primary, #2563eb) 22%, var(--pv-border, #e3e8f0));
}
.ws-user-bubble__label {
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--pv-primary, #2563eb);
}
.ws-user-bubble p {
  margin: 4px 0 0;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--pv-text, #1f2937);
  white-space: pre-wrap;
  word-break: break-word;
}
.ws-run-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border: 1px solid var(--pv-border, #eef2f7);
  border-radius: 11px;
  background: var(--pv-bg, #f8fafc);
}
.ws-run-status--active {
  border-color: color-mix(in srgb, var(--pv-primary, #2563eb) 30%, var(--pv-border, #e3e8f0));
}
.ws-steps {
  display: flex;
  align-items: center;
  gap: 4px;
  list-style: none;
  margin: 0;
  padding: 0;
  flex-wrap: wrap;
}
.ws-step {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-step__dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--pv-surface, #fff);
  border: 1px solid var(--pv-border, #cbd5e1);
  font-size: 10.5px;
  font-weight: 700;
}
.ws-step--active .ws-step__dot {
  border-color: var(--pv-primary, #2563eb);
  color: var(--pv-primary, #2563eb);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--pv-primary, #2563eb) 15%, transparent);
}
.ws-step--done {
  color: #16a34a;
}
.ws-step--done .ws-step__dot {
  background: #16a34a;
  border-color: #16a34a;
  color: #fff;
}
.ws-step__line {
  width: 22px;
  height: 1px;
  background: var(--pv-border, #cbd5e1);
  margin: 0 4px;
}
.ws-run-status__side {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.ws-run-status__text {
  font-size: 12px;
  color: var(--pv-text-secondary, #64748b);
}
.ws-cancel-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid color-mix(in srgb, #dc2626 40%, var(--pv-border, #e3e8f0));
  background: var(--pv-surface, #fff);
  color: #dc2626;
  font-size: 12px;
  cursor: pointer;
}
.ws-cancel-btn:hover {
  background: color-mix(in srgb, #dc2626 7%, var(--pv-surface, #fff));
}
.ws-blocks {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ws-block-item {
  min-width: 0;
}
.ws-blocks__pending {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 4px 0;
  font-size: 12.5px;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-typing-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--pv-primary, #2563eb);
  animation: ws-blink 1s infinite;
}
@keyframes ws-blink {
  50% {
    opacity: 0.25;
  }
}
.ws-error {
  padding: 13px 14px;
  border-radius: 11px;
  border: 1px solid color-mix(in srgb, #dc2626 35%, var(--pv-border, #e3e8f0));
  background: color-mix(in srgb, #dc2626 6%, var(--pv-surface, #fff));
}
.ws-error__head {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #dc2626;
  font-size: 13.5px;
}
.ws-error__message {
  margin: 8px 0 12px;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--pv-text, #334155);
  word-break: break-word;
}
.ws-error__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ws-error__retry,
.ws-error__traditional {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 12.5px;
  cursor: pointer;
}
.ws-error__retry {
  border: 1px solid #dc2626;
  background: #dc2626;
  color: #fff;
}
.ws-error__traditional {
  border: 1px solid var(--pv-border, #e3e8f0);
  background: var(--pv-surface, #fff);
  color: var(--pv-text, #334155);
}
.ws-terminal-note {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 12px;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-terminal-note--ok {
  color: #16a34a;
}
.ws-write-not-executed {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 10px 0 0;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid rgba(245, 158, 11, 0.35);
  background: rgba(245, 158, 11, 0.1);
  color: #b45309;
  font-size: 12.5px;
  line-height: 1.6;
}
.ws-write-not-executed .ws-icon {
  flex: 0 0 auto;
  margin-top: 2px;
}

/* 输入区 */
.ws-composer {
  flex: 0 0 auto;
  padding: 10px 16px 12px;
  border-top: 1px solid var(--pv-border, #eef2f7);
  background: var(--pv-surface, #fff);
}
.ws-composer__init-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: color-mix(in srgb, #d97706 9%, var(--pv-surface, #fff));
  border: 1px solid color-mix(in srgb, #d97706 30%, var(--pv-border, #e3e8f0));
  font-size: 12px;
  color: var(--pv-text, #92400e);
}
.ws-composer__init-error button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  color: var(--pv-primary, #2563eb);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.ws-composer__box {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 8px 8px 8px 14px;
  border: 1px solid var(--pv-border, #cbd5e1);
  border-radius: 14px;
  background: var(--pv-bg, #f8fafc);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.ws-composer__box:focus-within {
  border-color: var(--pv-primary, #2563eb);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--pv-primary, #2563eb) 13%, transparent);
}
.ws-composer__box--disabled {
  opacity: 0.6;
}
.ws-composer__input {
  flex: 1;
  min-width: 0;
  max-height: 160px;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--pv-text, #1f2937);
  font-family: inherit;
  padding: 4px 0;
}
.ws-composer__send {
  flex: 0 0 34px;
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 10px;
  background: var(--pv-primary, #2563eb);
  color: #fff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.ws-composer__send:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.ws-composer__hint {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 6px 4px 0;
  font-size: 11px;
  color: var(--pv-text-secondary, #94a3b8);
}
.ws-composer__kbd {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.ws-export-tip {
  position: absolute;
  left: 50%;
  bottom: 96px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 14px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.9);
  color: #fff;
  font-size: 12.5px;
  z-index: 20;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.28);
}
.ws-export-tip--warn {
  background: rgba(180, 83, 9, 0.95);
}
.ws-canvas {
  position: relative;
}
.ws-tip-enter-active,
.ws-tip-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.ws-tip-enter-from,
.ws-tip-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(6px);
}

/* 20261228-chenweihua：暗色主题下状态文字改用亮色，避免深色字压在暗底上看不清 */
html.dark .ws-cancel-btn,
html.dark .ws-error__head {
  color: #f87171;
}
html.dark .ws-step--done,
html.dark .ws-terminal-note--ok {
  color: #4ade80;
}
html.dark .ws-write-not-executed {
  color: #fbbf24;
}

/* R4：1366 等宽屏笔记本下四栏（审计侧栏+会话栏+中栏+上下文）拥挤，
   中栏头部收敛图标按钮；副标题文案不再隐藏，改为单行内自适应省略，标题区整体保持一行 */
@media (max-width: 1440px) {
  .ws-canvas__header {
    gap: 8px;
    padding: 9px 12px;
  }
  .ws-command-trigger__label,
  .ws-command-trigger kbd {
    display: none;
  }
  .ws-command-trigger {
    padding: 0 8px;
  }
  .ws-header-status {
    max-width: 120px;
  }
}
@media (max-width: 1199px) {
  /* 移动端上下文为抽屉，由「打开上下文」按钮控制，隐藏桌面开关避免重复 */
  .ws-icon-btn.ws-context-toggle {
    display: none;
  }
  .ws-icon-btn[data-testid='workspace-open-context'] {
    display: inline-flex;
  }
}
@media (max-width: 767px) {
  /* 20261228-chenweihua：任务栏抽屉仅用于手机；平板/桌面保持内联收起/展开按钮 */
  .ws-canvas__heading :deep(.ws-collapse-toggle) {
    display: none;
  }
  .ws-icon-btn[data-testid='workspace-open-sessions'] {
    display: inline-flex;
  }
  .ws-canvas__header {
    padding: 8px 10px;
  }
  /* 极窄屏隐藏状态胶囊与切换文字（DOM 与 testid 保留，仅视觉收敛） */
  .ws-header-status {
    display: none;
  }
  .ws-canvas__actions {
    gap: 6px;
  }
  .ws-canvas__actions .tv-switch {
    width: 32px;
    min-width: 32px;
    padding: 0;
    justify-content: center;
  }
  /* span 位于子组件 TraditionalViewSwitch 内，scoped 样式需 :deep 穿透 */
  .ws-canvas__actions :deep(.tv-switch span) {
    display: none;
  }
  .ws-canvas__actions {
    flex-shrink: 0;
  }
  .ws-canvas__scroll {
    padding: 14px 12px;
  }
  .ws-quick__grid {
    grid-template-columns: 1fr;
  }
  .ws-welcome__hero {
    flex-direction: column;
  }
  .ws-composer {
    padding: 8px 10px 10px;
  }
  .ws-composer__hint span:first-child {
    display: none;
  }
  .ws-user-bubble {
    max-width: 92%;
  }
}
</style>
