<script setup lang="ts">
/**
 * Studio 左栏 AI 助手：输入 → 流式生成 → 预览确认应用。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 */

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useActionExecutor } from '@/views/_business/ai-native-shell/useActionExecutor';
import { useDocumentStore, useSelectionStore } from '../../stores';
import { fetchAiModels, streamAiGenerate } from '../../core/ai/client';
import { studioRepository } from '../../repository';
import type {
  AiCopyCandidate,
  AiGenerationResult,
  AiProviderSummary,
  AiTaskType,
  AiUiGenerationMode
} from '../../core/ai/types';

defineOptions({ name: 'StudioAIAssistantPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const executor = useActionExecutor();
const { executing, pending } = executor;
const { selectedIds } = storeToRefs(selection);

/** 文案写入仅限文本承载节点；其余节点需转人工在属性面板修改 */
const COPY_NODE_TYPES = new Set(['text', 'sticky', 'button', 'input', 'textarea']);

const models = ref<AiProviderSummary[]>([]);
const providerId = ref('');
const taskType = ref<AiTaskType>('UI_GENERATION');
const uiMode = ref<AiUiGenerationMode>('PAGE');
const prompt = ref('');
const stage = ref('');
const deltaText = ref('');
const error = ref('');
const busy = ref(false);
const result = ref<AiGenerationResult | null>(null);
const draftId = ref('');
const appliedDraftId = ref('');
const selectedCopy = ref(0);

let abortFn: (() => void) | null = null;

const unavailable = computed(() => models.value.length === 0);
const canApplyUi = computed(() => result.value?.taskType === 'UI_GENERATION' && (result.value.nodes?.length ?? 0) > 0);
const canApplyCopy = computed(() => {
  if (result.value?.taskType !== 'COPYWRITING') return false;
  if ((result.value.copyCandidates?.length ?? 0) === 0) return false;
  return selectedIds.value.length === 1;
});

async function reloadModels() {
  try {
    models.value = await fetchAiModels();
    providerId.value = models.value.some(item => item.id === providerId.value)
      ? providerId.value
      : (models.value[0]?.id ?? '');
    if (models.value.length > 0) error.value = '';
  } catch (e) {
    error.value = e instanceof Error ? e.message : '无法加载 AI 模型';
    models.value = [];
    providerId.value = '';
  }
}

onMounted(() => {
  void reloadModels();
});

defineExpose({ reloadModels });

onBeforeUnmount(() => {
  abortFn?.();
  abortFn = null;
});

function buildPageContext(): string {
  const page = document.currentPage;
  if (!page) return '{}';
  const nodes = page.components.slice(0, 40).map(n => ({
    id: n.id,
    type: n.type,
    name: n.name,
    parentId: n.parentId,
    left: n.left,
    top: n.top,
    width: n.width,
    height: n.height
  }));
  return JSON.stringify({ pageId: page.id, pageName: page.name, nodeCount: page.components.length, nodes });
}

function buildSelectionContext(): string {
  const page = document.currentPage;
  if (!page || selectedIds.value.length === 0) return '{}';
  const set = new Set(selectedIds.value);
  const nodes = page.components
    .filter(n => set.has(n.id))
    .slice(0, 20)
    .map(n => ({
      id: n.id,
      type: n.type,
      name: n.name,
      text: typeof n.props?.text === 'string' ? n.props.text : undefined,
      label: typeof n.props?.label === 'string' ? n.props.label : undefined
    }));
  return JSON.stringify({ selectedIds: selectedIds.value, nodes });
}

async function onGenerate() {
  if (busy.value) return;
  const text = prompt.value.trim();
  if (!text) {
    error.value = '请先输入需求';
    return;
  }
  if (unavailable.value) {
    error.value = '当前没有可用 AI 模型，请先在系统中配置';
    return;
  }

  abortFn?.();
  busy.value = true;
  error.value = '';
  stage.value = 'preparing';
  deltaText.value = '';
  result.value = null;
  draftId.value = '';
  selectedCopy.value = 0;

  const stream = streamAiGenerate(
    {
      taskType: taskType.value,
      uiMode: taskType.value === 'UI_GENERATION' ? uiMode.value : undefined,
      pageId: taskType.value === 'UI_GENERATION' ? document.currentPage?.id : undefined,
      prompt: text,
      pageContext: buildPageContext(),
      selectionContext: buildSelectionContext(),
      providerId: providerId.value || undefined,
      maxOutputTokens: 4096
    },
    event => {
      if (event.type === 'stage') {
        stage.value = event.message || event.stage;
      } else if (event.type === 'delta') {
        deltaText.value += event.delta;
      } else if (event.type === 'draft') {
        draftId.value = event.draftId;
        stage.value = '草稿已生成，等待确认';
      } else if (event.type === 'result') {
        result.value = event.result;
        stage.value = '完成';
      } else if (event.type === 'error') {
        error.value = event.message;
      }
    }
  );
  abortFn = stream.abort;

  try {
    const finalResult = await stream.done;
    if (finalResult) result.value = finalResult;
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') {
      error.value = '已停止生成';
    } else {
      error.value = e instanceof Error ? e.message : '生成失败';
    }
  } finally {
    busy.value = false;
    abortFn = null;
  }
}

function onStop() {
  abortFn?.();
  abortFn = null;
  busy.value = false;
  stage.value = '已停止';
}

/** 以服务端权威页面回写画布，避免 Action 执行后本地 revision 与内容漂移 */
async function reloadPageFromServer(pageId: string) {
  const record = await studioRepository.getPage(pageId);
  document.revertPageFromRecord(pageId, record);
}

async function onApply() {
  if (!result.value || executing.value) return;
  error.value = '';
  if (result.value.taskType === 'UI_GENERATION') {
    const pageId = document.currentPage?.id;
    if (!pageId) {
      error.value = '当前没有可用页面，无法应用草稿';
      return;
    }
    if (!draftId.value) {
      error.value = '缺少草稿编号，无法经 Action 网关应用；请在经典编辑器中手工绘制';
      return;
    }
    const args: Record<string, unknown> = {
      draftId: draftId.value,
      versionLabel: 'AI 应用：人工确认'
    };
    const revision = document.pageRevisions[pageId];
    if (typeof revision === 'number') args.revision = revision;
    const outcome = await executor.execute('studio.ai.draft.apply', args);
    if (outcome?.status === 'PENDING_CONFIRMATION') {
      stage.value = '待人工确认后应用';
      return;
    }
    if (outcome?.status !== 'SUCCESS') {
      error.value = outcome?.message || '应用草稿失败';
      return;
    }
    appliedDraftId.value = draftId.value;
    await reloadPageFromServer(pageId);
    stage.value = `已应用到画布（调用单 ${outcome.invocationId ?? '-'}）`;
    draftId.value = '';
    result.value = null;
    deltaText.value = '';
    return;
  }
  await applyCopy(result.value.copyCandidates[selectedCopy.value]);
}

async function applyCopy(candidate: AiCopyCandidate | undefined) {
  if (!candidate) return;
  const page = document.currentPage;
  const id = selectedIds.value[0];
  if (!page || !id) {
    error.value = '请先选中一个可写文案的节点';
    return;
  }
  const node = page.components.find(item => item.id === id);
  if (!node || !COPY_NODE_TYPES.has(node.type)) {
    error.value = '当前选中节点不支持写入文案';
    return;
  }
  const key = node.type === 'button' ? 'label' : 'text';
  const updated = {
    ...node,
    props: { ...(node.props as Record<string, unknown>), [key]: candidate.text }
  };
  const revision = document.pageRevisions[page.id] ?? (await studioRepository.getPage(page.id)).revision;
  const outcome = await executor.execute('studio.page.patch', {
    pageId: page.id,
    revision,
    upserts: [updated],
    deletes: []
  });
  if (outcome?.status === 'PENDING_CONFIRMATION') {
    stage.value = '待人工确认后写入文案';
    return;
  }
  if (outcome?.status !== 'SUCCESS') {
    error.value = outcome?.message || '写入文案失败';
    return;
  }
  await reloadPageFromServer(page.id);
  stage.value = `文案已写入（调用单 ${outcome.invocationId ?? '-'}）`;
  result.value = null;
  deltaText.value = '';
}

async function onConfirmApprove() {
  error.value = '';
  const action = pending.value?.action;
  const appliedDraft = pending.value?.args.draftId;
  const outcome = await executor.approvePending();
  if (outcome?.status === 'SUCCESS' && action === 'studio.ai.draft.apply') {
    const pageId = document.currentPage?.id;
    if (appliedDraft !== undefined) appliedDraftId.value = String(appliedDraft);
    if (pageId) await reloadPageFromServer(pageId);
    draftId.value = '';
    result.value = null;
    deltaText.value = '';
  } else if (outcome?.status === 'SUCCESS' && action === 'studio.page.patch') {
    const pageId = document.currentPage?.id;
    if (pageId) await reloadPageFromServer(pageId);
    result.value = null;
    deltaText.value = '';
  }
  stage.value = outcome?.message || '';
}

async function onConfirmReject() {
  error.value = '';
  const outcome = await executor.rejectPending();
  stage.value = outcome?.message || '';
}

async function onRollback() {
  if (!appliedDraftId.value || executing.value) return;
  error.value = '';
  const outcome = await executor.execute('studio.ai.draft.rollback', { draftId: appliedDraftId.value });
  if (outcome?.status === 'PENDING_CONFIRMATION') {
    stage.value = '待人工确认后回退';
    return;
  }
  if (outcome?.status !== 'SUCCESS') {
    error.value = outcome?.message || '回退草稿失败';
    return;
  }
  const pageId = document.currentPage?.id;
  if (pageId) await reloadPageFromServer(pageId);
  stage.value = `已回退（调用单 ${outcome.invocationId ?? '-'}）`;
  appliedDraftId.value = '';
}

function onDiscard() {
  result.value = null;
  draftId.value = '';
  deltaText.value = '';
  stage.value = '';
  error.value = '';
}
</script>

<template>
  <div class="studio-ai">
    <p v-if="unavailable" class="studio-panel__empty">
      未配置可用 AI 模型。点击右上角齿轮新增 OpenAI 兼容 / Anthropic 配置，或通过环境变量启用默认模型。
    </p>

    <template v-else>
      <label class="studio-ai__field">
        <span>模型</span>
        <select v-model="providerId" class="studio-ai__control" :disabled="busy">
          <option v-for="m in models" :key="m.id" :value="m.id">{{ m.name }} · {{ m.model }}</option>
        </select>
      </label>

      <div class="studio-ai__row">
        <label class="studio-ai__field">
          <span>任务</span>
          <select v-model="taskType" class="studio-ai__control" :disabled="busy">
            <option value="UI_GENERATION">页面 / 布局</option>
            <option value="COPYWRITING">文案</option>
          </select>
        </label>
        <label v-if="taskType === 'UI_GENERATION'" class="studio-ai__field">
          <span>范围</span>
          <select v-model="uiMode" class="studio-ai__control" :disabled="busy">
            <option value="PAGE">完整页面</option>
            <option value="LAYOUT">局部布局</option>
          </select>
        </label>
      </div>

      <label class="studio-ai__field">
        <span>需求</span>
        <textarea
          v-model="prompt"
          class="studio-ai__textarea"
          rows="5"
          placeholder="例如：生成一个登录页，含标题、账号密码输入框和主按钮"
          :disabled="busy"
        />
      </label>

      <div class="studio-ai__actions">
        <button
          type="button"
          class="studio-ai__btn is-primary"
          :disabled="busy || executing || !prompt.trim()"
          @click="onGenerate"
        >
          {{ busy ? '生成中…' : '生成' }}
        </button>
        <button v-if="busy" type="button" class="studio-ai__btn" @click="onStop">停止</button>
        <button v-if="result" type="button" class="studio-ai__btn" @click="onDiscard">丢弃</button>
      </div>
    </template>

    <section v-if="pending" class="studio-ai__preview">
      <header class="studio-ai__preview-head">
        <strong>人工确认{{ pending.risk ? ` · ${pending.risk}` : '' }}</strong>
        <span class="studio-ai__meta">确认单 {{ pending.hitlId }}</span>
      </header>
      <p class="studio-ai__hint">{{ pending.confirmCard?.businessDefinition || pending.action }}</p>
      <div class="studio-ai__actions">
        <button type="button" class="studio-ai__btn is-primary" :disabled="executing" @click="onConfirmApprove">
          确认执行
        </button>
        <button type="button" class="studio-ai__btn" :disabled="executing" @click="onConfirmReject">拒绝</button>
      </div>
    </section>

    <div v-if="appliedDraftId && !pending" class="studio-ai__actions">
      <button type="button" class="studio-ai__btn" :disabled="executing" @click="onRollback">回退本次应用</button>
    </div>

    <p v-if="stage" class="studio-ai__stage">{{ stage }}</p>
    <p v-if="error" class="studio-ai__error">{{ error }}</p>

    <pre v-if="busy && deltaText" class="studio-ai__delta">{{ deltaText }}</pre>

    <section v-if="result?.taskType === 'UI_GENERATION'" class="studio-ai__preview">
      <header class="studio-ai__preview-head">
        <strong>预览节点 {{ result.nodes.length }}</strong>
        <button type="button" class="studio-ai__btn is-primary" :disabled="!canApplyUi || executing" @click="onApply">
          确认应用到画布
        </button>
      </header>
      <ul class="studio-ai__list">
        <li v-for="node in result.nodes.slice(0, 30)" :key="node.id">
          {{ node.type }} · {{ node.name }}
          <span class="studio-ai__meta">{{ Math.round(node.width) }}×{{ Math.round(node.height) }}</span>
        </li>
      </ul>
      <p v-if="result.nodes.length > 30" class="studio-ai__meta">仅展示前 30 个…</p>
    </section>

    <section v-else-if="result?.taskType === 'COPYWRITING'" class="studio-ai__preview">
      <header class="studio-ai__preview-head">
        <strong>文案候选</strong>
        <button type="button" class="studio-ai__btn is-primary" :disabled="!canApplyCopy || executing" @click="onApply">
          写入选中节点
        </button>
      </header>
      <p v-if="selectedIds.length !== 1" class="studio-ai__hint">请先选中一个文本类节点再写入。</p>
      <label v-for="(item, index) in result.copyCandidates" :key="index" class="studio-ai__copy">
        <input v-model="selectedCopy" type="radio" :value="index" />
        <div>
          <div>{{ item.text }}</div>
          <small v-if="item.rationale" class="studio-ai__meta">{{ item.rationale }}</small>
        </div>
      </label>
    </section>
  </div>
</template>

<style scoped>
.studio-ai {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 8px 10px 16px;
  min-height: 0;
}
.studio-ai__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--studio-fg-muted, #64748b);
}
.studio-ai__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.studio-ai__control,
.studio-ai__textarea {
  width: 100%;
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  padding: 6px 8px;
  font: inherit;
}
.studio-ai__textarea {
  resize: vertical;
  min-height: 96px;
}
.studio-ai__actions {
  display: flex;
  gap: 8px;
}
.studio-ai__btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  border-radius: 6px;
  padding: 6px 10px;
  font-size: 12px;
  cursor: pointer;
}
.studio-ai__btn.is-primary {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: #fff;
}
.studio-ai__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.studio-ai__stage,
.studio-ai__hint,
.studio-ai__meta {
  margin: 0;
  font-size: 12px;
  color: var(--studio-fg-muted, #64748b);
}
.studio-ai__error {
  margin: 0;
  font-size: 12px;
  color: #dc2626;
}
.studio-ai__delta {
  margin: 0;
  max-height: 160px;
  overflow: auto;
  font-size: 11px;
  white-space: pre-wrap;
  background: var(--studio-muted, #f8fafc);
  border-radius: 6px;
  padding: 8px;
}
.studio-ai__preview {
  border-top: 1px solid var(--studio-border, #e2e8f0);
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.studio-ai__preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.studio-ai__list {
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
}
.studio-ai__copy {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 8px;
  align-items: start;
  font-size: 12px;
}
</style>
