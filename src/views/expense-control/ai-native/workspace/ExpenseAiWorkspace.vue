<script setup lang="ts">
// 20261229-chenweihua：费控 AI 原生工作台（/expense-control/workspace，主入口）。
// - 任务优先：对话输入 + 快捷任务 chips + 受控块画布 + 上下文面板 + Ctrl+K 命令面板；
// - 传统兜底：块内 fallbackRoute、AI 关闭面板、错误/超时/低置信度降级；
// - 数据只经 runtime → capabilities → adapter；会话内存态，幂等 key 持久化 localStorage。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { aiEnabled, demoMode, setAiEnabled } from '../../demo/mode';
import { createExpenseAgentRuntime } from '../agent/runtime';
import { DEMO_ENGINE_LABEL, demoPlannerProvider } from '../agent/providers/demo-provider';
import { MODEL_ENGINE_LABEL, modelPlannerProvider } from '../agent/providers/model-provider';
import type { AgentRun, PlannerProvider } from '../agent/types';
import ExpenseBlockRenderer from '../blocks/ExpenseBlockRenderer.vue';
import type { ExpenseBlockAction } from '../blocks/types';
import { listExpenseCapabilities } from '../capabilities/registry';
import { EXPENSE_LEGACY_LINKS, buildUiSchemaForRoute, parseExpensePageTask } from '../semantic';
import { type CommandItem, buildExpenseCommandItems, buildExpenseWorkspaceChips } from './commandItems';
import { expandBlock } from './draftExport';
import { createLocalIdempotencyStore } from './idempotency-storage';
import { computeStageSteps, isBusyStatus, isTerminalStatus, stageLabelOf } from './presenters';
import WorkspacePalette from './WorkspacePalette.vue';

interface DraftExportPayload {
  blockId: string;
  title: string;
  sections: Array<{ heading: string; points: string[] }>;
}

const route = useRoute();
const router = useRouter();
// 20261229-chenweihua：模式开关可在运行中切换，provider 必须按当前模式动态委派，
// 否则切到 Model 后徽标显示「未接入」但实际仍跑本地规则引擎（演示/真实口径失真）。
function activeProvider(): PlannerProvider {
  return demoMode.value ? demoPlannerProvider : modelPlannerProvider;
}
const provider: PlannerProvider = {
  get id(): string {
    return activeProvider().id;
  },
  get mode(): 'demo' | 'model' {
    return activeProvider().mode;
  },
  get engineLabel(): string {
    return activeProvider().engineLabel;
  },
  plan: input => activeProvider().plan(input)
};
const runtime = createExpenseAgentRuntime({ provider, idempotencyStore: createLocalIdempotencyStore() });
let unsubscribe: (() => void) | null = null;

const tick = ref(0);
const activeRunId = ref('');
const inputText = ref('');
const actionError = ref('');
const paletteOpen = ref(false);
const contextOpen = ref(true);

const capabilities = listExpenseCapabilities();
/** 上下文页：从传统页跳进来时由 from 参数带入，决定「本页解读/分析」到底分析哪一页。 */
const contextPage = ref('');
const commandItems = computed(() => buildExpenseCommandItems(contextPage.value));
const quickChips = computed(() => buildExpenseWorkspaceChips(contextPage.value));
const legacyLinks = EXPENSE_LEGACY_LINKS;
const engineBadge = computed(() => (demoMode.value ? DEMO_ENGINE_LABEL : MODEL_ENGINE_LABEL));
const uiSchema = computed(() => buildUiSchemaForRoute(route.path));
const contextMetrics = computed(() => uiSchema.value.metrics);

const recentRuns = ref<Array<{ id: string; title: string; status: string }>>([]);
function syncRuns(): void {
  recentRuns.value = [...runtime.getRuns()]
    .reverse()
    .map(run => ({ id: run.id, title: run.prompt.slice(0, 24) || '未命名任务', status: run.status }));
}

const activeRun = computed<AgentRun | null>(() => {
  const revision = tick.value;
  if (revision < 0 || !activeRunId.value) return null;
  const run = runtime.getRun(activeRunId.value);
  if (!run) return null;
  return {
    ...run,
    plan: [...run.plan],
    events: [...run.events],
    blocks: [...run.blocks],
    sourceRefs: [...run.sourceRefs],
    approvals: [...run.approvals]
  };
});

const activeStatus = computed(() => activeRun.value?.status || 'idle');
const isBusy = computed(() => isBusyStatus(activeStatus.value));
const canCancel = computed(() => Boolean(activeRun.value) && !isTerminalStatus(activeStatus.value));
const canRetry = computed(() => Boolean(activeRun.value) && ['failed', 'cancelled'].includes(activeStatus.value));
const activeBlocks = computed(() => activeRun.value?.blocks ?? []);
const stageLabel = computed(() => stageLabelOf(activeStatus.value));
const stageSteps = computed(() => computeStageSteps(activeStatus.value, (activeRun.value?.plan.length ?? 0) > 0));

function runPrompt(rawPrompt: string): void {
  const prompt = rawPrompt.trim();
  if (!prompt || !aiEnabled.value) return;
  actionError.value = '';
  if (isBusy.value) {
    actionError.value = '当前任务仍在执行，请等待完成或先取消后再发起新任务。';
    return;
  }
  inputText.value = '';
  paletteOpen.value = false;
  const pending = runtime.start(prompt, { prompt, routePath: contextPage.value || route.path });
  const created = runtime.getRuns().at(-1);
  if (created) activeRunId.value = created.id;
  tick.value += 1;
  syncRuns();
  pending
    .then(run => {
      if (run && !activeRunId.value) activeRunId.value = run.id;
      tick.value += 1;
      syncRuns();
    })
    .catch(error => {
      actionError.value = error instanceof Error ? error.message : String(error);
      tick.value += 1;
    });
}

function send(): void {
  if (inputText.value.trim()) runPrompt(inputText.value);
}

function onInputKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    send();
  }
}

function onSelectRun(id: string): void {
  activeRunId.value = id;
  actionError.value = '';
  tick.value += 1;
}

function onNewTask(): void {
  activeRunId.value = '';
  inputText.value = '';
  actionError.value = '';
  tick.value += 1;
}

async function onCancel(): Promise<void> {
  if (!activeRun.value) return;
  actionError.value = '';
  try {
    await runtime.cancel(activeRun.value.id);
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : String(error);
  }
  tick.value += 1;
  syncRuns();
}

async function onRetry(): Promise<void> {
  if (!activeRun.value) return;
  actionError.value = '';
  try {
    const next = await runtime.retry(activeRun.value.id);
    activeRunId.value = next.id;
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : String(error);
  }
  tick.value += 1;
  syncRuns();
}

async function onApprovalAction(payload: {
  blockId: string;
  proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel' | 'route';
  route?: string;
}): Promise<void> {
  if (!activeRun.value) return;
  const runId = activeRun.value.id;
  actionError.value = '';
  try {
    if (payload.proposalAction === 'confirm') await runtime.confirmProposal(runId);
    else if (payload.proposalAction === 'approve') await runtime.approveProposal(runId);
    else if (payload.proposalAction === 'reject') await runtime.rejectProposal(runId);
    else if (payload.proposalAction === 'cancel') await runtime.cancel(runId);
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : String(error);
  }
  tick.value += 1;
  syncRuns();
}

function goRoute(routePath?: string): void {
  if (!routePath?.startsWith('/') || routePath.startsWith('//')) return;
  router.push(routePath).catch(() => undefined);
}

function onBlockAction(payload: { blockId: string; action: ExpenseBlockAction }): void {
  const action = payload.action;
  if (action.kind === 'ROUTE') goRoute(action.route);
  else if (action.kind === 'CAPABILITY' && action.capabilityId) runPrompt(action.capabilityId);
  else if (action.kind === 'ASK' && action.prompt) runPrompt(action.prompt);
}

function onAsk(payload: { blockId: string; prompt: string }): void {
  runPrompt(payload.prompt);
}

function onChartClick(payload: { blockId: string; label: string; index: number }): void {
  const block = activeBlocks.value.find(item => item.id === payload.blockId);
  if (block) goRoute(block.fallbackRoute);
}

function onDraftExport(payload: DraftExportPayload): void {
  const text = expandBlock(payload.title, payload.sections);
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${payload.title.replace(/[\\/:*?"<>|]/g, '_') || 'expense-report'}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

function onCommand(item: CommandItem): void {
  paletteOpen.value = false;
  if (item.kind === 'ROUTE') goRoute(item.route);
  else if (item.prompt) runPrompt(item.prompt);
}

function toggleAi(): void {
  setAiEnabled(!aiEnabled.value);
}

function onWindowKeydown(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    paletteOpen.value = !paletteOpen.value;
    return;
  }
  if (event.key === 'Escape' && paletteOpen.value) paletteOpen.value = false;
}

watch(
  () => route.query.task,
  task => {
    if (typeof task === 'string' && task.trim()) runPrompt(task.trim());
  },
  { immediate: true }
);

// 20261229-chenweihua：上下文页优先取传统页跳转时带的 from，其次从【本页…】任务里回推；
// 缺省时留空（「本页」快捷任务退化为默认页，不猜来源页）。
watch(
  () => [route.query.from, route.query.task],
  ([from, task]) => {
    const fromPage = typeof from === 'string' ? from.trim() : '';
    if (fromPage) {
      contextPage.value = fromPage;
      return;
    }
    const parsed = typeof task === 'string' ? parseExpensePageTask(task) : null;
    contextPage.value = parsed ? `${parsed.path}${parsed.tab ? `?tab=${parsed.tab}` : ''}` : '';
  },
  { immediate: true }
);

onMounted(() => {
  unsubscribe = runtime.subscribe(() => {
    tick.value += 1;
    syncRuns();
  });
  window.addEventListener('keydown', onWindowKeydown);
  syncRuns();
});

onBeforeUnmount(() => {
  if (unsubscribe) unsubscribe();
  unsubscribe = null;
  window.removeEventListener('keydown', onWindowKeydown);
});
</script>

<template>
  <div class="ecw-root" :class="{ 'ctx-closed': !contextOpen }" data-testid="expense-ai-workspace">
    <header class="ecw-topbar">
      <div class="ecw-brand">
        <strong>费控管理 · AI 原生工作台</strong>
        <!-- 2026-12-29 chenweihua：演示模式顶部角标文案改为明确提示使用演示数据 -->
        <span class="ecw-badge" data-testid="expense-engine-badge">{{ demoMode ? '演示系统使用演示数据' : engineBadge }}</span>
      </div>
      <div class="ecw-top-actions">
        <button type="button" class="ecw-btn" data-testid="expense-command-trigger" @click="paletteOpen = true">
          命令面板 Ctrl+K
        </button>
        <button
          type="button"
          class="ecw-btn"
          data-testid="expense-ai-toggle"
          :aria-pressed="aiEnabled"
          @click="toggleAi"
        >
          AI 入口：{{ aiEnabled ? '开' : '关' }}
        </button>
        <button type="button" class="ecw-btn ecw-btn-quiet" @click="contextOpen = !contextOpen">
          {{ contextOpen ? '收起上下文' : '上下文' }}
        </button>
      </div>
    </header>

    <div class="ecw-body">
      <aside class="ecw-sidebar" aria-label="快捷任务与最近任务">
        <div class="ecw-panel-head">
          <strong>快捷任务</strong>
          <button type="button" class="ecw-link" @click="onNewTask">新任务</button>
        </div>
        <p class="ecw-hint">全部走已登记能力；写操作一律「提案 → 确认 → 审批 → 幂等执行一次 → 留痕」。</p>
        <div class="ecw-quick-list">
          <button
            v-for="task in quickChips"
            :key="task.id"
            type="button"
            class="ecw-quick"
            :data-quick-id="task.id"
            :disabled="!aiEnabled"
            @click="runPrompt(task.prompt || '')"
          >
            <span>{{ task.label }}</span>
            <small>{{ task.hint }}</small>
          </button>
        </div>
        <div class="ecw-panel-head ecw-panel-head-spaced"><strong>最近任务</strong></div>
        <ul class="ecw-runs">
          <li v-if="!recentRuns.length" class="ecw-empty">暂无任务记录</li>
          <li v-for="item in recentRuns" :key="item.id">
            <button type="button" class="ecw-run" @click="onSelectRun(item.id)">
              <span>{{ item.title }}</span>
              <small>{{ item.status }}</small>
            </button>
          </li>
        </ul>
      </aside>

      <main class="ecw-canvas">
        <div class="ecw-compose">
          <div class="ecw-compose-row">
            <input
              v-model="inputText"
              type="text"
              class="ecw-input"
              placeholder="输入业务问题，例如：销售部差旅费这个月还剩多少预算？ / 给销售部差旅费追加 5000 元预算"
              data-testid="expense-ai-input"
              :disabled="!aiEnabled"
              @keydown="onInputKeydown"
            />
            <button
              type="button"
              class="ecw-btn ecw-btn-primary"
              data-testid="expense-ai-send"
              :disabled="!aiEnabled || isBusy"
              @click="send"
            >
              发送
            </button>
          </div>
          <div class="ecw-chips" aria-label="快捷场景">
            <button
              v-for="task in quickChips"
              :key="`chip-${task.id}`"
              type="button"
              class="ecw-chip"
              :disabled="!aiEnabled || isBusy"
              @click="runPrompt(task.prompt || '')"
            >
              {{ task.label }}
            </button>
          </div>
          <div class="ecw-status" role="status" data-testid="expense-ai-status">
            <span>阶段：{{ stageLabel }}</span>
            <span v-for="stepItem in stageSteps" :key="stepItem.label" class="ecw-step" :class="`is-${stepItem.state}`">
              {{ stepItem.label }}
            </span>
            <button v-if="canCancel" type="button" class="ecw-link" data-testid="expense-ai-cancel" @click="onCancel">
              取消
            </button>
            <button v-if="canRetry" type="button" class="ecw-link" data-testid="expense-ai-retry" @click="onRetry">
              重试
            </button>
          </div>
          <p v-if="actionError" class="ecw-error" role="alert">{{ actionError }}</p>
          <div v-if="!aiEnabled" class="ecw-off" role="status" data-testid="expense-ai-off-panel">
            <p>AI 入口已关闭，传统视图可 100% 办理全部费控业务，不依赖工作台初始化。</p>
            <div class="ecw-off-links">
              <button
                v-for="link in legacyLinks"
                :key="`off-${link.key}`"
                type="button"
                class="ecw-link"
                @click="goRoute(link.route)"
              >
                {{ link.label }}
              </button>
            </div>
          </div>
        </div>

        <div v-if="!activeRun" class="ecw-welcome">
          <h2>用自然语言办理费控业务</h2>
          <p>
            试试左侧快捷任务：本页解读 / 本页分析 / 本页草稿 / 额度问答 / 超支预警分析 / 预算外分析 / 发起预算调整。
          </p>
          <p>所有数值与来源引用来自费控 semantic 指标口径；写操作必须人工确认并审批后才执行一次，并留下执行留痕。</p>
          <p>
            当前引擎：{{ engineBadge }}。Model 模式接入后端 SSE 前会明确提示
            MODEL_PROVIDER_NOT_READY，并可随时回到传统页面办理。
          </p>
        </div>

        <div v-else class="ecw-blocks" data-testid="expense-ai-blocks">
          <p class="ecw-prompt-line">任务：{{ activeRun.prompt }}</p>
          <p v-if="activeRun.summary" class="ecw-summary" role="status">{{ activeRun.summary }}</p>
          <p v-if="activeRun.error" class="ecw-error" role="alert">
            错误码：{{ activeRun.error.code }} · {{ activeRun.error.message }}
          </p>
          <ExpenseBlockRenderer
            v-for="block in activeBlocks"
            :key="block.id"
            :block="block"
            :busy="isBusy"
            @block-action="onBlockAction"
            @ask="onAsk"
            @approval-action="onApprovalAction"
            @draft-export="onDraftExport"
            @chart-click="onChartClick"
          />
        </div>
      </main>

      <aside v-if="contextOpen" class="ecw-context" aria-label="语义上下文">
        <div class="ecw-panel-head"><strong>语义上下文</strong></div>
        <section class="ecw-ctx-section">
          <h3>{{ uiSchema.title }}</h3>
          <p>
            UI Schema：
            <code>{{ uiSchema.uiSchemaId }}</code>
          </p>
          <p>
            当前路由：
            <code>{{ route.path }}</code>
          </p>
          <p>
            传统兜底：
            <code>{{ uiSchema.fallbackRoute }}</code>
          </p>
        </section>
        <section class="ecw-ctx-section">
          <h3>语义对象（{{ uiSchema.objects.length }}）</h3>
          <ul>
            <li v-for="obj in uiSchema.objects" :key="obj">
              <code>{{ obj }}</code>
            </li>
          </ul>
        </section>
        <section class="ecw-ctx-section">
          <h3>权威指标（{{ contextMetrics.length }}）</h3>
          <ul>
            <li v-for="metric in contextMetrics" :key="metric">
              <code>{{ metric }}</code>
            </li>
          </ul>
        </section>
        <section class="ecw-ctx-section">
          <h3>已登记能力（{{ capabilities.length }}）</h3>
          <ul>
            <li v-for="cap in capabilities" :key="cap.id">
              <code>{{ cap.id }}</code>
              <small>L{{ cap.riskLevel }} · {{ cap.kind }}{{ cap.requiresApproval ? ' · 需审批' : '' }}</small>
            </li>
          </ul>
        </section>
        <section class="ecw-ctx-section">
          <h3>人工兜底</h3>
          <button
            v-for="link in legacyLinks"
            :key="link.key"
            type="button"
            class="ecw-link"
            @click="goRoute(link.route)"
          >
            {{ link.label }}
          </button>
        </section>
      </aside>
    </div>

    <WorkspacePalette :show="paletteOpen" :items="commandItems" @close="paletteOpen = false" @select="onCommand" />
  </div>
</template>

<style src="./expense-workspace.css"></style>
