<script setup lang="ts">
/**
 * 文件管理 AI 原生工作台（/filemanager/filemanager，20261228-chenweihua）。
 * - 默认入口：任务优先 + 语义驱动 + 已登记 Action 执行 + 受控块渲染；数据全部来自后端 /action/invoke。
 * - 传统兜底：顶栏低权重「传统视图（人工兜底）」、块内 fallbackRoute、AI 关闭面板，
 *   经典 /filemanager/filemanager/traditional 页面原样保留，不依赖工作台初始化成功。
 * - 会话仅 UI 内存态，不写业务事实、不写 localStorage。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { AgentRun } from '../agent/types';
import { createFilemanagerAgentRuntime } from '../agent/runtime';
import type { FileBlockAction } from '../blocks/types';
import FilemanagerBlockRenderer from '../blocks/FilemanagerBlockRenderer.vue';
import { listFileCapabilities } from '../capabilities/registry';
import {
  FILEMANAGER_CLASSIC_LINKS,
  FILEMANAGER_METRICS,
  FILEMANAGER_OBJECT_TYPES
} from '../semantic/objects';
import { type CommandItem, FILEMANAGER_QUICK_TASKS, buildFilemanagerCommandItems } from './commandItems';
import { computeStageSteps, stageLabelOf } from './presenters';
import WorkspacePalette from './WorkspacePalette.vue';

defineOptions({ name: 'FilemanagerAiWorkspace' });

const router = useRouter();
const runtime = createFilemanagerAgentRuntime();
let unsubscribe: (() => void) | null = null;
const tick = ref(0);
const activeRunId = ref('');
const inputText = ref('');
const actionError = ref('');
const aiEnabled = ref(true);
const paletteOpen = ref(false);
const contextOpen = ref(false);

const capabilities = listFileCapabilities();
const commandItems = buildFilemanagerCommandItems();
const metricKeys = Object.values(FILEMANAGER_METRICS);
const objectDef = FILEMANAGER_OBJECT_TYPES.FileRecord;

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

const TERMINAL = ['completed', 'failed', 'cancelled'];
const activeStatus = computed(() => activeRun.value?.status || 'idle');
const isBusy = computed(() => ['planning', 'calling', 'streaming', 'executing', 'awaiting_confirm'].includes(activeStatus.value));
const canCancel = computed(() => Boolean(activeRun.value) && !TERMINAL.includes(activeStatus.value));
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
  const pending = runtime.start(prompt);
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
  proposalAction: 'confirm' | 'approve' | 'reject' | 'cancel' | 'route';
  route?: string;
}): Promise<void> {
  if (!activeRun.value) return;
  actionError.value = '';
  const runId = activeRun.value.id;
  try {
    if (payload.proposalAction === 'approve') await runtime.approveProposal(runId);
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

function onBlockAction(payload: { blockId: string; action: FileBlockAction }): void {
  const action = payload.action;
  if (action.kind === 'ROUTE') goRoute(action.route);
  else if (action.kind === 'CAPABILITY' && action.capabilityId) runPrompt(action.capabilityId);
  else if (action.kind === 'ASK' && action.prompt) runPrompt(action.prompt);
}

function onAsk(payload: { blockId: string; prompt: string }): void {
  runPrompt(payload.prompt);
}

function onCommand(item: CommandItem): void {
  paletteOpen.value = false;
  if (item.kind === 'ROUTE') goRoute(item.route);
  else if (item.prompt) runPrompt(item.prompt);
}

function onWindowKeydown(event: KeyboardEvent): void {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    paletteOpen.value = !paletteOpen.value;
    return;
  }
  if (event.key === 'Escape' && paletteOpen.value) paletteOpen.value = false;
}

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
  <div class="fm-ai-root" :class="{ 'ctx-closed': !contextOpen }" data-testid="filemanager-ai-workspace">
    <header class="fm-ai-topbar">
      <div class="fm-ai-brand">
        <strong>文件管理 · AI 原生工作台</strong>
        <span class="fm-ai-badge">确定性规划器 · 真实 Action</span>
      </div>
      <div class="fm-ai-top-actions">
        <button type="button" class="fm-ai-btn" data-testid="filemanager-command-trigger" @click="paletteOpen = true">
          命令面板 Ctrl+K
        </button>
        <button
          type="button"
          class="fm-ai-btn fm-ai-btn-fallback"
          data-testid="filemanager-traditional-fallback"
          title="传统视图（人工兜底）"
          aria-label="传统视图（人工兜底）"
          @click="goRoute(FILEMANAGER_CLASSIC_LINKS[0].route)"
        >
          传统视图（人工兜底）
        </button>
        <button type="button" class="fm-ai-btn fm-ai-btn-quiet" @click="contextOpen = !contextOpen">
          {{ contextOpen ? '收起上下文' : '上下文' }}
        </button>
      </div>
    </header>

    <div class="fm-ai-body">
      <aside class="fm-ai-sidebar" aria-label="快捷任务与最近任务">
        <div class="fm-ai-panel-head">
          <strong>快捷任务</strong>
          <button type="button" class="fm-ai-link" @click="onNewTask">新任务</button>
        </div>
        <p class="fm-ai-hint">仅需少量参数即可执行；高风险写操作引导传统视图人工确认。</p>
        <div class="fm-ai-quick-list">
          <button
            v-for="task in FILEMANAGER_QUICK_TASKS"
            :key="task.id"
            type="button"
            class="fm-ai-quick"
            :data-quick-id="task.id"
            :disabled="!aiEnabled"
            @click="runPrompt(task.prompt || '')"
          >
            <span>{{ task.label }}</span>
            <small>{{ task.hint }}</small>
          </button>
        </div>
        <div class="fm-ai-panel-head fm-ai-panel-head-spaced">
          <strong>最近任务</strong>
        </div>
        <ul class="fm-ai-runs">
          <li v-if="!recentRuns.length" class="fm-ai-empty">暂无任务记录</li>
          <li v-for="item in recentRuns" :key="item.id">
            <button type="button" class="fm-ai-run" @click="onSelectRun(item.id)">
              <span>{{ item.title }}</span>
              <small>{{ item.status }}</small>
            </button>
          </li>
        </ul>
      </aside>

      <main class="fm-ai-canvas">
        <div class="fm-ai-compose">
          <div class="fm-ai-compose-row">
            <input
              v-model="inputText"
              type="text"
              class="fm-ai-input"
              placeholder="输入业务问题，例如：查询我的文件 / 新建文件夹 项目资料"
              data-testid="filemanager-ai-input"
              :disabled="!aiEnabled"
              @keydown="onInputKeydown"
            />
            <button
              type="button"
              class="fm-ai-btn fm-ai-btn-primary"
              data-testid="filemanager-ai-send"
              :disabled="!aiEnabled || isBusy"
              @click="send"
            >
              发送
            </button>
          </div>
          <div class="fm-ai-status" role="status" data-testid="filemanager-ai-status">
            <span>阶段：{{ stageLabel }}</span>
            <span v-for="step in stageSteps" :key="step.label" class="fm-ai-step" :class="`is-${step.state}`">
              {{ step.label }}
            </span>
            <button v-if="canCancel" type="button" class="fm-ai-link" @click="onCancel">取消</button>
            <button v-if="canRetry" type="button" class="fm-ai-link" @click="onRetry">重试</button>
          </div>
          <p v-if="actionError" class="fm-ai-error" role="alert">{{ actionError }}</p>
          <p v-if="!aiEnabled" class="fm-ai-off" role="status">
            AI 入口已关闭，传统视图可完整办理全部文件业务。
            <button type="button" class="fm-ai-link" @click="goRoute(FILEMANAGER_CLASSIC_LINKS[0].route)">
              打开传统视图
            </button>
          </p>
        </div>

        <div v-if="!activeRun" class="fm-ai-welcome">
          <h2>用自然语言操作文件</h2>
          <p>输入「查询我的文件」「查看文件详情 id=1」「新建文件夹 项目资料」等，或点击左侧快捷任务。</p>
          <p>所有业务数字与来源引用来自后端已登记 Action；上传、分享、权限与回收站请到传统视图办理。</p>
        </div>

        <div v-else class="fm-ai-blocks" data-testid="filemanager-ai-blocks">
          <p class="fm-ai-prompt-line">任务：{{ activeRun.prompt }}</p>
          <p v-if="activeRun.summary" class="fm-ai-summary" role="status">{{ activeRun.summary }}</p>
          <FilemanagerBlockRenderer
            v-for="block in activeBlocks"
            :key="block.id"
            :block="block"
            :busy="isBusy"
            @block-action="onBlockAction"
            @ask="onAsk"
            @approval-action="onApprovalAction"
          />
        </div>
      </main>

      <aside v-if="contextOpen" class="fm-ai-context" aria-label="语义上下文">
        <div class="fm-ai-panel-head"><strong>语义上下文</strong></div>
        <section class="fm-ai-ctx-section">
          <h3>登记对象</h3>
          <p>{{ objectDef.title }}（{{ objectDef.type }}）· 状态：{{ objectDef.statuses.join(' / ') }}</p>
        </section>
        <section class="fm-ai-ctx-section">
          <h3>权威指标</h3>
          <ul>
            <li v-for="key in metricKeys" :key="key"><code>{{ key }}</code></li>
          </ul>
        </section>
        <section class="fm-ai-ctx-section">
          <h3>已登记能力（{{ capabilities.length }}）</h3>
          <ul>
            <li v-for="cap in capabilities" :key="cap.id">
              <code>{{ cap.id }}</code>
              <small>L{{ cap.riskLevel }} · {{ cap.handoffOnly ? '人工办理' : cap.kind }}</small>
            </li>
          </ul>
        </section>
        <section class="fm-ai-ctx-section">
          <h3>人工兜底</h3>
          <button
            v-for="link in FILEMANAGER_CLASSIC_LINKS"
            :key="link.key"
            type="button"
            class="fm-ai-link"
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

<style src="./filemanager-workspace.css"></style>
