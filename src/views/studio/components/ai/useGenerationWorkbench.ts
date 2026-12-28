/**
 * AI 生成工作台状态与动作组合式（STUDIO-FE-04）。
 * 职责：表单/模式 → GenerationRequest；SSE v2 事件归约（计划/流式/校验/修复/差异/草稿/占用/诊断）；
 * 沙箱预览视图模型；应用/逐块应用/放弃/回滚/文案写入统一经 Action Mesh（useActionExecutor）；
 * 生成历史查询与重试；HITL 待确认元信息与回执展示。
 * 把写操作收敛到 /action/invoke（studio.ai.draft.apply / studio.ai.draft.rollback / studio.page.patch /
 * studio.ai.generation.cancel）；本文件不发 REST 写请求，不打印/不存储 token 与密钥。
 * 20261228-chenweihua STUDIO-FE-04
 * 20261228-chenweihua STUDIO-FE-06：回执补齐 eventsPublished / idempotentReplay / confirmCode / errorCode；
 * 生成取消改走 studio.ai.generation.cancel；拒绝/超时/低置信度转人工并提供传统编辑器手工路径。
 * 20261228-chenweihua STUDIO-FE-05：选区摘要改 buildSelectionSummary（≤20 节点 / JSON ≤2048 / truncated）；
 * draft 后按受影响节点 setPatchHighlight，apply/partial/rollback 成功后通知选区编辑结果并清高亮。
 */

import { computed, getCurrentInstance, onBeforeUnmount, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { type ActionReceipt, useActionExecutor } from '@/views/_business/ai-native-shell/useActionExecutor';
import { useDocumentStore, useSelectionStore, useUiStore } from '../../stores';
import { studioRepository } from '../../repository';
import type { StudioProjectType } from '../../repository/types';
import { fetchAiModels, streamAiGenerate } from '../../core/ai/client';
import type { AiCopyCandidate, AiProviderSummary } from '../../core/ai/types';
import {
  type GenerationDiagnostic,
  type GenerationDiffPayload,
  type GenerationDonePayload,
  type GenerationDraftPayload,
  type GenerationError,
  type GenerationEventName,
  type GenerationPlanPayload,
  type GenerationRequest,
  type GenerationRunView,
  type GenerationSirPayload,
  type GenerationTargetType,
  type GenerationUsage,
  type GenerationV2Event,
  type GenerationValidationIssue,
  type GenerationVisualDiffPayload,
  MAX_PROMPT_LENGTH,
  WORKBENCH_MAX_OUTPUT_TOKENS
} from '../../core/ai/generationTypes';
import {
  type GenerationStreamHandle,
  fetchGenerationRunDetail,
  fetchGenerationRuns,
  mapGenerationError,
  runFailureReason,
  runGenerationWithBudgetUpgrade
} from '../../core/ai/generationClient';
import { buildPreviewModel, readPreviewUpsertNodes } from '../../core/ai/previewModel';
import {
  type PendingSelectionEdit,
  clearPatchHighlight,
  notifySelectionEditOutcome,
  setPatchHighlight
} from '../../core/ai/selectionEditBridge';
import {
  SELECTION_SUMMARY_MAX_CHARS,
  buildSelectionSummary,
  normalizeSelectionNodeIds
} from '../../core/ai/selectionEditTypes';
import {
  COPYWRITING_NODE_TYPES,
  WORKBENCH_MODE_OPTIONS,
  type WorkbenchMode,
  modeFromIntent,
  modeToIntent,
  modeToTargetType
} from '../../core/ai/workbenchPresets';

export interface WorkbenchStageStep {
  key: GenerationEventName;
  label: string;
}

const STAGE_STEP_DEFS: WorkbenchStageStep[] = [
  { key: 'run_started', label: '提交生成' },
  { key: 'plan', label: '生成计划' },
  { key: 'delta', label: '流式生成' },
  { key: 'section', label: '页面区块' },
  { key: 'validation', label: '严格校验' },
  { key: 'repair', label: '自动修复' },
  { key: 'diff', label: '差异计算' },
  { key: 'draft', label: '草稿就绪' },
  { key: 'done', label: '完成' }
];

/** 20261228-chenweihua STUDIO-FE-06：视觉解析（SIR）低于该置信度时停止自动应用并转人工 */
export const SIR_LOW_CONFIDENCE_THRESHOLD = 0.6;

export interface PendingMeta {
  kind: 'apply' | 'rollback' | 'partial' | 'copy' | 'page-patch' | 'cancel';
  draftId: string;
  pageId: string;
  targetType: GenerationTargetType;
  selectedBlockIds: string[];
}

export interface ReceiptView {
  action: string;
  status: string;
  message: string;
  invocationId: string;
  hitlId: string;
  requestKey: string;
  idempotentReplay: boolean;
  eventsPublished: string[];
  confirmCode: string;
  confirmation: string;
  errorCode: string;
  risk: string;
}

export interface AppliedInfo {
  draftId: string;
  targetType: GenerationTargetType;
  pageId: string;
  projectId: string;
  targetPath: string;
  message: string;
}

export interface ProjectOption {
  id: string;
  name: string;
}

export interface PageOption {
  id: string;
  name: string;
  projectId: string;
}

export interface LocalPromptEntry {
  prompt: string;
  request: GenerationRequest;
}

/** 兼容读取幂等重放标记：ActionReceipt 顶层 / result / message 文案三处任一命中即视为重放 */
export function readIdempotentReplay(outcome: ActionReceipt | null | undefined): boolean {
  if (!outcome) return false;
  const record = outcome as unknown as Record<string, unknown>;
  if (record.idempotentReplay === true) return true;
  const result = record.result;
  if (result && typeof result === 'object' && !Array.isArray(result)) {
    if ((result as Record<string, unknown>).idempotentReplay === true) return true;
  }
  return typeof outcome.message === 'string' && outcome.message.includes('幂等重放');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function errorMessageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.trim()) return error.trim();
  return fallback;
}

export function useGenerationWorkbench() {
  const document = useDocumentStore();
  const selection = useSelectionStore();
  const ui = useUiStore();
  const executor = useActionExecutor();
  const { executing, pending } = executor;
  const { selectedIds } = storeToRefs(selection);
  const instance = getCurrentInstance();

  const projectId = computed(() => {
    const doc = (document as unknown as { doc?: { id?: string } | null }).doc;
    return doc?.id ?? '';
  });
  const workingPage = computed(() => document.currentPage);
  const existingPageNodes = computed<unknown[]>(() => workingPage.value?.components ?? []);

  // ==== 模型与表单 ====
  const models = ref<AiProviderSummary[]>([]);
  /** 20261228-chenweihua STUDIO 加载体验：模型列表拉取中（与「未配置可用 AI 模型」区分）。 */
  const modelsLoading = ref(false);
  const modelsError = ref('');
  const modelKey = ref('');
  const mode = ref<WorkbenchMode>('EDIT_PAGE');
  const prompt = ref('');
  const projectName = ref('');
  const projectType = ref<StudioProjectType>('proto');
  const templateId = ref('');
  const blockId = ref('');
  const sessionId = ref('');
  const sessionTurn = ref(0);
  const selectionEditNodeIds = ref<string[]>([]);

  const projectOptions = ref<ProjectOption[]>([]);
  const pageOptions = ref<PageOption[]>([]);
  const selectedProjectId = ref('');

  // ==== 运行态 ====
  const busy = ref(false);
  const plan = ref<GenerationPlanPayload | null>(null);
  const deltaText = ref('');
  const sectionNodes = ref<Record<string, unknown>[]>([]);
  const validations = ref<GenerationValidationIssue[]>([]);
  const validationOk = ref<boolean | null>(null);
  const repairs = ref<{ round: number; errors: GenerationValidationIssue[] }[]>([]);
  const diff = ref<GenerationDiffPayload | null>(null);
  const draft = ref<GenerationDraftPayload | null>(null);
  const runError = ref<GenerationError | null>(null);
  const doneInfo = ref<GenerationDonePayload | null>(null);
  const usage = ref<GenerationUsage | null>(null);
  const runId = ref('');
  const runStatus = ref('');
  const diagnostics = ref<GenerationDiagnostic[]>([]);
  const sir = ref<GenerationSirPayload | null>(null);
  const visualDiffs = ref<GenerationVisualDiffPayload[]>([]);
  const budgetNotice = ref('');
  const maxOutputTokens = ref(WORKBENCH_MAX_OUTPUT_TOKENS);
  const eventStages = ref<GenerationEventName[]>([]);
  const stageText = ref('');
  const errorText = ref('');

  // ==== 预览选择与应用态 ====
  const selectedPreviewPageKey = ref('');
  const selectedBlockIds = ref<string[]>([]);
  const appliedDraftId = ref('');
  const appliedInfo = ref<AppliedInfo | null>(null);
  const lastReceipt = ref<ReceiptView | null>(null);
  const pendingMeta = ref<PendingMeta | null>(null);

  // ==== 文案（保留 COPYWRITING，经 studio.page.patch 写入） ====
  const copyPrompt = ref('');
  const copyBusy = ref(false);
  const copyError = ref('');
  const copyCandidates = ref<AiCopyCandidate[]>([]);
  const selectedCopy = ref(0);
  let copyAbort: (() => void) | null = null;

  // ==== 历史 ====
  const historyRuns = ref<GenerationRunView[]>([]);
  const historyLoading = ref(false);
  const historyError = ref('');
  const historyNotice = ref('');
  const historyDetail = ref<GenerationRunView | null>(null);
  const historyDetailRunId = ref('');
  const historyDetailLoading = ref(false);

  /** 本会话内 runId → prompt+请求缓存（服务端 requestSummary 只存 promptDigest/promptLength，不存原文） */
  const localPromptCache = new Map<string, LocalPromptEntry>();
  let activeStream: GenerationStreamHandle | null = null;

  // ==== 计算属性 ====
  const unavailable = computed(() => models.value.length === 0);
  const modeHint = computed(() => WORKBENCH_MODE_OPTIONS.find(item => item.value === mode.value)?.hint ?? '');
  const stageSteps = computed(() =>
    STAGE_STEP_DEFS.map(step => ({
      key: step.key,
      label: step.label,
      reached: eventStages.value.includes(step.key)
    }))
  );
  const previewModel = computed(() =>
    buildPreviewModel({
      draft: draft.value,
      sectionNodes: sectionNodes.value,
      diff: diff.value,
      existingNodes: existingPageNodes.value,
      existingPageId: workingPage.value?.id ?? '',
      existingPageName: workingPage.value?.name ?? '',
      canvasWidth: 1440,
      canvasHeight: 900
    })
  );
  const activePreviewPage = computed(() => {
    const model = previewModel.value;
    return model.pages.find(page => page.key === selectedPreviewPageKey.value) ?? model.pages[0] ?? null;
  });
  const previewBlocks = computed(() => previewModel.value.blocks);
  const selectedBlocksCount = computed(() => selectedBlockIds.value.length);
  /** 20261228-chenweihua STUDIO-FE-06：SIR 置信度低于阈值 → 转人工，不允许自动应用 */
  const lowConfidence = computed(() => {
    const current = sir.value;
    if (!current) return false;
    return Number.isFinite(current.confidence) && current.confidence < SIR_LOW_CONFIDENCE_THRESHOLD;
  });
  const lowConfidenceNotice = computed(() => {
    if (!lowConfidence.value || !sir.value) return '';
    const percent = Math.round(sir.value.confidence * 100);
    return `视觉解析置信度 ${percent}% 低于阈值 ${Math.round(SIR_LOW_CONFIDENCE_THRESHOLD * 100)}%，已停止自动应用并转人工：请核对后前往传统编辑器（左栏「结构」页签）手动处理。`;
  });
  const canApplyDraft = computed(() => Boolean(draft.value) && !busy.value && !executing.value && !lowConfidence.value);
  const canApplyPartial = computed(
    () =>
      Boolean(draft.value) &&
      draft.value?.targetType === 'PAGE_PATCH' &&
      previewModel.value.partialSupported &&
      selectedBlockIds.value.length > 0 &&
      !executing.value &&
      !lowConfidence.value
  );
  const canRollback = computed(() => Boolean(appliedDraftId.value) && !pending.value);
  const canApplyCopy = computed(
    () => copyCandidates.value.length > 0 && selectedIds.value.length === 1 && !executing.value
  );
  const copyTargetHint = computed(() => {
    const ids = selectedIds.value;
    if (ids.length !== 1) return '请先选中一个文本类节点再写入。';
    const node = workingPage.value?.components?.find(item => item.id === ids[0]);
    if (!node) return '所选节点不在当前页面中。';
    if (!COPYWRITING_NODE_TYPES.has(node.type)) return '当前选中节点不支持写入文案（仅文本/便签/按钮/输入框/文本域）。';
    return `写入目标：${node.name || node.id}（${node.type}）`;
  });
  const runFailureReasonText = computed(() => {
    if (!runError.value) return '';
    return runError.value.userMessage;
  });
  const targetPath = computed(() => {
    const info = appliedInfo.value;
    if (!info) return '';
    if (info.targetPath) return info.targetPath;
    if (info.projectId) return `/studio/editor/${info.projectId}`;
    return '';
  });

  // ==== 基础工具 ====
  function readEventsList(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is string => typeof item === 'string');
  }

  function pushReceipt(action: string, args: Record<string, unknown>, outcome: ActionReceipt | null) {
    const record = (outcome ?? {}) as unknown as Record<string, unknown>;
    const requestKeyRaw = readText(record.requestKey) || readText(args.requestKey);
    const resultRecord = asRecord(record.result) ?? {};
    const events = readEventsList(record.eventsPublished);
    const resultEvents = readEventsList(resultRecord.eventsPublished);
    lastReceipt.value = outcome
      ? {
          action,
          status: String(outcome.status ?? ''),
          message: String(outcome.message ?? ''),
          invocationId:
            outcome.invocationId !== undefined && outcome.invocationId !== null ? String(outcome.invocationId) : '',
          hitlId: outcome.hitlId !== undefined && outcome.hitlId !== null ? String(outcome.hitlId) : '',
          requestKey: requestKeyRaw,
          idempotentReplay: readIdempotentReplay(outcome),
          eventsPublished: events.length > 0 ? events : resultEvents,
          confirmCode: readText(record.confirmCode),
          confirmation: readText(record.confirmation),
          errorCode: readText(record.errorCode),
          risk: readText(record.risk)
        }
      : null;
  }

  function markStage(name: GenerationEventName) {
    if (!eventStages.value.includes(name)) eventStages.value = [...eventStages.value, name];
  }

  function buildPageContext(): string {
    const page = workingPage.value;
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
    const page = workingPage.value;
    if (!page) return '{}';
    const sourceIds = selectionEditNodeIds.value.length > 0 ? selectionEditNodeIds.value : selectedIds.value;
    const ids = normalizeSelectionNodeIds(sourceIds);
    if (ids.length === 0) return '{}';
    const byId = new Map(page.components.map(node => [node.id, node]));
    const selectedNodes: unknown[] = [];
    for (const id of ids) {
      const node = byId.get(id);
      if (node) selectedNodes.push(node);
    }
    const summary = buildSelectionSummary(selectedNodes, page.components);
    let selected = ids.slice();
    let entries = summary.nodes.slice();
    let omittedNodes = summary.omittedNodes;
    let truncated = summary.truncated;
    const total = summary.count;
    const serialize = () =>
      JSON.stringify({
        selectedIds: selected,
        count: total,
        nodes: entries,
        truncated,
        omittedNodes
      });
    let serialized = serialize();
    while (serialized.length > SELECTION_SUMMARY_MAX_CHARS && entries.length > 0) {
      entries = entries.slice(0, -1);
      omittedNodes = total - entries.length;
      truncated = true;
      serialized = serialize();
    }
    while (serialized.length > SELECTION_SUMMARY_MAX_CHARS && selected.length > 1) {
      selected = selected.slice(0, -1);
      truncated = true;
      serialized = serialize();
    }
    return serialized;
  }

  /** 选区编辑请求接入：切 EDIT_PAGE、预填 hint、记录本次选区上下文（不写 selection store 与 sessionId） */
  function applySelectionEditRequest(request: PendingSelectionEdit): void {
    mode.value = 'EDIT_PAGE';
    if (request.hint) prompt.value = request.hint;
    selectionEditNodeIds.value = normalizeSelectionNodeIds(request.nodeIds);
  }

  /** 从草稿预览提取受影响节点：优先 changes[].nodeId，缺失时兜底 upserts[].id */
  function readDraftAffectedIds(payload: GenerationDraftPayload | null | undefined): string[] {
    const preview = asRecord(payload?.preview) ?? {};
    const ids: string[] = [];
    const changes = Array.isArray(preview.changes) ? preview.changes : [];
    for (const item of changes) {
      const record = asRecord(item);
      const id = readText(record?.nodeId);
      if (id) ids.push(id);
    }
    if (ids.length === 0) {
      const upserts = Array.isArray(preview.upserts) ? preview.upserts : [];
      for (const item of upserts) {
        const record = asRecord(item);
        const id = readText(record?.id);
        if (id) ids.push(id);
      }
    }
    return normalizeSelectionNodeIds(ids);
  }

  function applyDraftPayload(payload: GenerationDraftPayload): void {
    draft.value = payload;
    const affected = readDraftAffectedIds(payload);
    if (affected.length > 0) setPatchHighlight(affected, 'generation');
    else clearPatchHighlight();
  }

  async function resolveRevisionForPage(pageId: string): Promise<number | null> {
    if (!pageId) return null;
    const local = (document.pageRevisions as Record<string, number> | undefined)?.[pageId];
    if (typeof local === 'number' && Number.isFinite(local)) return local;
    try {
      const record = await studioRepository.getPage(pageId);
      return typeof record?.revision === 'number' && Number.isFinite(record.revision) ? record.revision : null;
    } catch {
      return null;
    }
  }

  /** 以服务端权威页面回写画布，避免 Action 执行后本地 revision 与内容漂移 */
  async function reloadPageFromServer(pageId: string) {
    if (!pageId) return;
    try {
      const record = await studioRepository.getPage(pageId);
      document.revertPageFromRecord(pageId, record);
    } catch (error) {
      errorText.value = errorMessageOf(error, '读取服务端页面失败，请刷新页面核对结果');
    }
  }

  async function refreshProjectOptions() {
    try {
      const result = await studioRepository.listProjects({ pageNum: 1, pageSize: 50 });
      const rows = Array.isArray(result?.rows) ? result.rows : [];
      projectOptions.value = rows
        .map(row => ({ id: readText(row.id), name: readText(row.projectName) || readText(row.id) }))
        .filter(item => item.id);
    } catch {
      // 项目列表仅用于「新建页面」目标选择：接口失败不阻断生成，保持当前打开项目为默认目标
      projectOptions.value = [];
    }
  }

  async function refreshPageOptions(targetProjectId: string) {
    const id = targetProjectId || projectId.value;
    if (!id) {
      pageOptions.value = [];
      return;
    }
    try {
      const rows = await studioRepository.listPages(id);
      pageOptions.value = (Array.isArray(rows) ? rows : [])
        .map(row => ({
          id: readText(row.id),
          name: readText(row.pageName) || readText(row.id),
          projectId: readText(row.projectId) || id
        }))
        .filter(item => item.id);
    } catch {
      pageOptions.value = [];
    }
  }

  async function reloadModels() {
    modelsLoading.value = true;
    modelsError.value = '';
    try {
      const list = await fetchAiModels();
      models.value = Array.isArray(list) ? list.filter(item => item && item.enabled !== false) : [];
      if (!models.value.some(item => item.id === modelKey.value)) {
        modelKey.value = models.value[0]?.id ?? '';
      }
      if (models.value.length > 0) errorText.value = '';
    } catch (error) {
      modelsError.value = errorMessageOf(error, '无法加载 AI 模型');
      errorText.value = modelsError.value;
      models.value = [];
      modelKey.value = '';
    } finally {
      modelsLoading.value = false;
    }
  }

  // ==== 请求构造 ====
  function baseRequestOptions(
    promptText: string
  ): Pick<GenerationRequest, 'prompt' | 'maxOutputTokens' | 'protocol' | 'modelKey'> {
    const options: Pick<GenerationRequest, 'prompt' | 'maxOutputTokens' | 'protocol' | 'modelKey'> = {
      prompt: promptText,
      maxOutputTokens: WORKBENCH_MAX_OUTPUT_TOKENS,
      protocol: 'v2'
    };
    if (modelKey.value) options.modelKey = modelKey.value;
    return options;
  }

  async function buildRequestFromForm(promptText: string): Promise<GenerationRequest | null> {
    const text = promptText.trim();
    if (!text) {
      errorText.value = '请先输入需求';
      return null;
    }
    if (text.length > MAX_PROMPT_LENGTH) {
      errorText.value = `需求描述过长（${text.length} 字符），最多 ${MAX_PROMPT_LENGTH} 字符`;
      return null;
    }
    const base = baseRequestOptions(text);
    if (mode.value === 'EDIT_PAGE') {
      const page = workingPage.value;
      if (!page) {
        errorText.value = '当前没有可用页面，请先打开页面，或切换到「新建页面 / 新建项目」';
        return null;
      }
      const revision = await resolveRevisionForPage(page.id);
      if (typeof revision !== 'number') {
        errorText.value = '无法获取当前页面 revision，请刷新后重试';
        return null;
      }
      const request: GenerationRequest = {
        ...base,
        intent: modeToIntent(mode.value),
        targetType: modeToTargetType(mode.value),
        pageId: page.id,
        baseRevision: revision,
        pageContext: buildPageContext(),
        selectionContext: buildSelectionContext()
      };
      if (projectId.value) request.projectId = projectId.value;
      if (sessionId.value) request.sessionId = sessionId.value;
      return request;
    }
    if (mode.value === 'CREATE_PAGE') {
      const targetProject = selectedProjectId.value || projectId.value;
      if (!targetProject) {
        errorText.value = '请选择目标项目（新建页面必须指定所属项目）';
        return null;
      }
      const request: GenerationRequest = {
        ...base,
        intent: modeToIntent(mode.value),
        targetType: modeToTargetType(mode.value),
        projectId: targetProject,
        pageContext: '{}',
        selectionContext: '{}'
      };
      if (templateId.value.trim()) request.templateId = templateId.value.trim();
      if (blockId.value.trim()) request.blockId = blockId.value.trim();
      if (sessionId.value) request.sessionId = sessionId.value;
      return request;
    }
    if (!projectName.value.trim()) {
      errorText.value = '请填写新项目名称';
      return null;
    }
    const request: GenerationRequest = {
      ...base,
      intent: modeToIntent(mode.value),
      targetType: modeToTargetType(mode.value),
      projectName: projectName.value.trim(),
      projectType: projectType.value,
      pageContext: '{}',
      selectionContext: '{}'
    };
    if (templateId.value.trim()) request.templateId = templateId.value.trim();
    if (blockId.value.trim()) request.blockId = blockId.value.trim();
    if (sessionId.value) request.sessionId = sessionId.value;
    return request;
  }

  // ==== 事件归约 ====
  function resetRunEventState() {
    plan.value = null;
    deltaText.value = '';
    sectionNodes.value = [];
    validations.value = [];
    validationOk.value = null;
    repairs.value = [];
    diff.value = null;
    draft.value = null;
    runError.value = null;
    doneInfo.value = null;
    usage.value = null;
    sir.value = null;
    visualDiffs.value = [];
    eventStages.value = [];
    runId.value = '';
    runStatus.value = '';
    selectedPreviewPageKey.value = '';
    selectedBlockIds.value = [];
    clearPatchHighlight();
  }

  function resetRunState() {
    resetRunEventState();
    diagnostics.value = [];
    budgetNotice.value = '';
    lastReceipt.value = null;
    pendingMeta.value = null;
  }

  function handleEvent(event: GenerationV2Event) {
    markStage(event.type);
    switch (event.type) {
      case 'run_started':
        runId.value = event.payload.runId;
        if (event.payload.sessionId) sessionId.value = event.payload.sessionId;
        runStatus.value = 'RUNNING';
        stageText.value = '生成已开始';
        break;
      case 'plan':
        plan.value = event.payload;
        stageText.value = '已生成计划';
        break;
      case 'delta':
        deltaText.value += event.payload.text;
        break;
      case 'sir':
        sir.value = event.payload;
        break;
      case 'section':
        sectionNodes.value = [...sectionNodes.value, ...event.payload.nodes];
        stageText.value = `已生成区块 ${event.payload.sectionIndex + 1}`;
        break;
      case 'visual_diff':
        visualDiffs.value = [...visualDiffs.value, event.payload];
        break;
      case 'validation':
        validations.value = event.payload.errors;
        validationOk.value = event.payload.ok;
        stageText.value = event.payload.ok ? '校验通过' : '校验发现问题，准备自动修复';
        break;
      case 'repair':
        repairs.value = [...repairs.value, { round: event.payload.round, errors: event.payload.errors }];
        stageText.value = `第 ${event.payload.round} 轮自动修复`;
        break;
      case 'diff':
        diff.value = event.payload;
        stageText.value = '差异已计算';
        break;
      case 'draft':
        applyDraftPayload(event.payload);
        stageText.value = '草稿已生成，等待人工确认';
        break;
      case 'error':
        runError.value = mapGenerationError(event.payload.code, event.payload.message, event.payload.retryable);
        stageText.value = '生成失败';
        break;
      case 'done':
        doneInfo.value = event.payload;
        usage.value = event.payload.usage;
        runStatus.value = event.payload.status;
        stageText.value =
          event.payload.status === 'SUCCEEDED'
            ? '生成完成'
            : event.payload.status === 'CANCELLED'
              ? '生成已取消'
              : '生成失败';
        break;
      default:
        break;
    }
  }

  function rememberPrompt(run: string, promptText: string, request: GenerationRequest) {
    if (!run) return;
    if (localPromptCache.size >= 50) {
      const first = localPromptCache.keys().next().value;
      if (first !== undefined) localPromptCache.delete(first);
    }
    localPromptCache.set(run, { prompt: promptText, request });
  }

  async function executeGeneration(request: GenerationRequest, sourcePrompt: string) {
    resetRunState();
    selectionEditNodeIds.value = [];
    errorText.value = '';
    stageText.value = '正在连接生成服务…';
    busy.value = true;
    maxOutputTokens.value = request.maxOutputTokens ?? WORKBENCH_MAX_OUTPUT_TOKENS;

    const stream = runGenerationWithBudgetUpgrade(request, {
      onEvent: handleEvent,
      onDiagnostic: diagnostic => {
        diagnostics.value = [...diagnostics.value, diagnostic];
      },
      onAttemptStart: (attempt, attemptRequest) => {
        maxOutputTokens.value = attemptRequest.maxOutputTokens ?? WORKBENCH_MAX_OUTPUT_TOKENS;
        if (attempt > 1) {
          // MODEL_TRUNCATED 自动升档重试：重置上一次尝试的事件态（保留已产生的升档诊断/提示）
          resetRunEventState();
          stageText.value = `输出预算已提升至 ${attemptRequest.maxOutputTokens}，正在重试…`;
        }
      },
      onBudgetUpgrade: (from, to) => {
        budgetNotice.value = `首次生成输出被截断（MODEL_TRUNCATED），输出预算已自动从 ${from} 提升到 ${to} 并重试 1 次。`;
      }
    });
    activeStream = stream;

    try {
      const outcome = await stream.done;
      diagnostics.value = outcome.diagnostics;
      runStatus.value = outcome.status;
      if (outcome.runId) runId.value = outcome.runId;
      if (outcome.usage) usage.value = outcome.usage;
      if (outcome.maxOutputTokens) maxOutputTokens.value = outcome.maxOutputTokens;
      if (outcome.sessionId) sessionId.value = outcome.sessionId;
      if (outcome.draft && !draft.value) applyDraftPayload(outcome.draft);
      if (outcome.status === 'SUCCEEDED') {
        sessionTurn.value += 1;
        stageText.value = '生成完成';
        if (outcome.runId)
          rememberPrompt(outcome.runId, sourcePrompt, { ...request, maxOutputTokens: outcome.maxOutputTokens });
      } else if (outcome.status === 'ABORTED' || outcome.status === 'CANCELLED') {
        stageText.value = '已停止生成';
        if (!runError.value) runError.value = outcome.error ?? mapGenerationError('CANCELLED', '已停止生成', true);
      } else {
        runError.value = outcome.error ?? mapGenerationError('GENERATION_FAILED', '', true);
        stageText.value = '生成失败';
      }
    } catch (error) {
      runStatus.value = 'FAILED';
      runError.value = mapGenerationError('NETWORK_ERROR', errorMessageOf(error, '生成请求失败'), true);
      stageText.value = '生成失败';
    } finally {
      busy.value = false;
      activeStream = null;
      void loadHistory();
    }
  }

  async function onGenerate() {
    if (busy.value) return;
    errorText.value = '';
    historyNotice.value = '';
    if (modelsLoading.value) {
      errorText.value = 'AI 模型仍在加载中，请稍候再试';
      return;
    }
    if (unavailable.value) {
      errorText.value = '当前没有可用 AI 模型，请先在系统中配置';
      return;
    }
    const text = prompt.value.trim();
    const request = await buildRequestFromForm(text);
    if (!request) return;
    await executeGeneration(request, text);
  }

  async function onStop() {
    const stream = activeStream;
    activeStream = null;
    stream?.abort();
    busy.value = false;
    stageText.value = '已停止生成';
    const currentRunId = runId.value;
    if (!currentRunId) return;
    if (executing.value) {
      stageText.value = '已停止本地生成；另一个动作执行中，未发起服务端取消';
      return;
    }
    pendingMeta.value = { kind: 'cancel', draftId: '', pageId: '', targetType: 'PAGE_PATCH', selectedBlockIds: [] };
    const args: Record<string, unknown> = { runId: currentRunId };
    const outcome = await executor.execute('studio.ai.generation.cancel', args);
    pushReceipt('studio.ai.generation.cancel', args, outcome);
    if (outcome?.status === 'PENDING_CONFIRMATION') {
      stageText.value = '已停止本地生成，服务端取消待人工确认';
      return;
    }
    pendingMeta.value = null;
    if (outcome?.status === 'SUCCESS') {
      const suffix =
        outcome.invocationId !== undefined && outcome.invocationId !== null ? `（调用单 ${outcome.invocationId}）` : '';
      const replaySuffix = readIdempotentReplay(outcome) ? '（幂等重放）' : '';
      stageText.value = `已停止生成：服务端运行已取消${suffix}${replaySuffix}`;
      return;
    }
    if (outcome?.status === 'REJECTED') {
      stageText.value = '已停止本地生成；服务端取消已拒绝，未产生业务写入';
      return;
    }
    errorText.value = outcome?.message || '服务端取消未完成，可前往传统编辑器手动处理';
    stageText.value = `已停止本地生成；服务端取消未完成：${outcome?.message || '未知原因'}`;
  }

  function onDiscard() {
    resetRunState();
    runError.value = null;
    stageText.value = '';
    errorText.value = '';
  }

  async function onRegenerate() {
    if (busy.value) return;
    await onGenerate();
  }

  function onNewSession() {
    if (busy.value) {
      activeStream?.abort();
      activeStream = null;
      busy.value = false;
    }
    sessionId.value = '';
    sessionTurn.value = 0;
    selectionEditNodeIds.value = [];
    appliedDraftId.value = '';
    appliedInfo.value = null;
    pendingMeta.value = null;
    onDiscard();
  }

  async function onRefreshPage() {
    const pageId = workingPage.value?.id;
    if (!pageId) {
      errorText.value = '当前没有可用页面';
      return;
    }
    await reloadPageFromServer(pageId);
    stageText.value = '已刷新当前页面与 revision';
  }

  // ==== 预览区块勾选 ====
  function toggleBlock(blockIdValue: string) {
    const id = blockIdValue.trim();
    if (!id) return;
    selectedBlockIds.value = selectedBlockIds.value.includes(id)
      ? selectedBlockIds.value.filter(item => item !== id)
      : [...selectedBlockIds.value, id];
  }

  function selectAllBlocks() {
    selectedBlockIds.value = previewBlocks.value.map(block => block.id);
  }

  function clearBlockSelection() {
    selectedBlockIds.value = [];
  }

  // ==== Action Mesh 应用/逐块/回滚/文案 ====
  function derivePendingMeta(action: string, args: Record<string, unknown>): PendingMeta {
    const pageId = readText(args.pageId) || readText(workingPage.value?.id);
    if (action === 'studio.ai.generation.cancel') {
      return {
        kind: 'cancel',
        draftId: '',
        pageId: '',
        targetType: 'PAGE_PATCH',
        selectedBlockIds: []
      };
    }
    if (action === 'studio.ai.draft.rollback') {
      return {
        kind: 'rollback',
        draftId: readText(args.draftId),
        pageId,
        targetType: 'PAGE_PATCH',
        selectedBlockIds: []
      };
    }
    if (action === 'studio.ai.draft.apply') {
      return {
        kind: 'apply',
        draftId: readText(args.draftId),
        pageId,
        targetType: draft.value?.targetType ?? 'PAGE_PATCH',
        selectedBlockIds: []
      };
    }
    return {
      kind: 'page-patch',
      draftId: '',
      pageId,
      targetType: 'PAGE_PATCH',
      selectedBlockIds: []
    };
  }

  function clearDraftAfterApply() {
    draft.value = null;
    diff.value = null;
    sectionNodes.value = [];
    deltaText.value = '';
    validations.value = [];
    repairs.value = [];
    selectedBlockIds.value = [];
    selectedPreviewPageKey.value = '';
  }

  async function completePendingAction(meta: PendingMeta, outcome: ActionReceipt | null) {
    const invokeSuffix =
      outcome?.invocationId !== undefined && outcome?.invocationId !== null ? `（调用单 ${outcome.invocationId}）` : '';
    const replaySuffix = readIdempotentReplay(outcome) ? '（幂等重放）' : '';
    const resultRecord = asRecord((outcome as unknown as Record<string, unknown> | null)?.result) ?? {};

    if (meta.kind === 'apply') {
      if (meta.targetType === 'PAGE_PATCH') {
        const pageId = meta.pageId || workingPage.value?.id || '';
        if (pageId) {
          await reloadPageFromServer(pageId);
          appliedDraftId.value = meta.draftId;
          appliedInfo.value = {
            draftId: meta.draftId,
            targetType: meta.targetType,
            pageId,
            projectId: projectId.value,
            targetPath: '',
            message: `已应用到当前页面${invokeSuffix}${replaySuffix}`
          };
        } else {
          appliedDraftId.value = meta.draftId;
          appliedInfo.value = {
            draftId: meta.draftId,
            targetType: meta.targetType,
            pageId: '',
            projectId: projectId.value,
            targetPath: '',
            message: `草稿已应用${invokeSuffix}${replaySuffix}`
          };
        }
        stageText.value = `已应用到画布${invokeSuffix}${replaySuffix}`;
      } else {
        const preview = asRecord(draft.value?.preview) ?? {};
        const targetProjectId =
          readText(resultRecord.projectId) ||
          readText(resultRecord.project) ||
          readText(preview.projectId) ||
          (meta.targetType === 'NEW_PAGE' ? selectedProjectId.value || projectId.value : '');
        const targetPageId = readText(resultRecord.pageId) || readText(preview.pageId);
        const generatedTargetPath = targetProjectId ? `/studio/editor/${targetProjectId}` : '';
        appliedDraftId.value = meta.draftId;
        appliedInfo.value = {
          draftId: meta.draftId,
          targetType: meta.targetType,
          pageId: targetPageId,
          projectId: targetProjectId,
          targetPath: generatedTargetPath,
          message: `${meta.targetType === 'NEW_PROJECT' ? '已创建新项目' : '已新建页面'}${invokeSuffix}${replaySuffix}`
        };
        await refreshProjectOptions();
        const refreshId = targetProjectId || selectedProjectId.value;
        if (refreshId) {
          selectedProjectId.value = refreshId;
          await refreshPageOptions(refreshId);
        }
        stageText.value = generatedTargetPath
          ? `${appliedInfo.value.message}，可在新页面中打开 ${generatedTargetPath}`
          : `${appliedInfo.value.message}；当前编辑器画布不会自动切换，请从项目列表打开目标`;
      }
      notifySelectionEditOutcome('applied', readDraftAffectedIds(draft.value));
      clearDraftAfterApply();
      pendingMeta.value = null;
      return;
    }

    if (meta.kind === 'partial') {
      if (meta.pageId) await reloadPageFromServer(meta.pageId);
      selectedBlockIds.value = [];
      notifySelectionEditOutcome('applied', meta.selectedBlockIds);
      stageText.value = `已应用所选区块 ${meta.selectedBlockIds.length} 个${invokeSuffix}${replaySuffix}（草稿保持未整体应用）`;
      pendingMeta.value = null;
      return;
    }

    if (meta.kind === 'rollback') {
      const pageId = meta.pageId || workingPage.value?.id || '';
      if (pageId) await reloadPageFromServer(pageId);
      if (!appliedDraftId.value || appliedDraftId.value === meta.draftId) {
        appliedDraftId.value = '';
        appliedInfo.value = null;
      }
      await refreshProjectOptions();
      if (selectedProjectId.value) await refreshPageOptions(selectedProjectId.value);
      notifySelectionEditOutcome('rolled-back');
      stageText.value = `已回退${invokeSuffix}${replaySuffix}`;
      pendingMeta.value = null;
      return;
    }

    if (meta.kind === 'copy') {
      if (meta.pageId) await reloadPageFromServer(meta.pageId);
      copyCandidates.value = [];
      selectedCopy.value = 0;
      stageText.value = `文案已写入${invokeSuffix}${replaySuffix}`;
      pendingMeta.value = null;
      return;
    }

    if (meta.kind === 'cancel') {
      stageText.value = `服务端生成运行已取消${invokeSuffix}${replaySuffix}`;
      pendingMeta.value = null;
      return;
    }

    // page-patch（未预置元信息的兜底）
    if (meta.pageId) await reloadPageFromServer(meta.pageId);
    if (copyCandidates.value.length > 0) {
      copyCandidates.value = [];
      selectedCopy.value = 0;
    }
    stageText.value = outcome?.message || `页面补丁已写入${invokeSuffix}${replaySuffix}`;
    pendingMeta.value = null;
  }

  async function handleActionOutcome(
    action: string,
    args: Record<string, unknown>,
    outcome: ActionReceipt | null,
    fallbackMessage: string,
    pendingStageText: string
  ) {
    pushReceipt(action, args, outcome);
    if (outcome?.status === 'PENDING_CONFIRMATION') {
      stageText.value = pendingStageText;
      return;
    }
    if (outcome?.status !== 'SUCCESS') {
      errorText.value = outcome?.message || fallbackMessage;
      stageText.value = outcome?.message || fallbackMessage;
      pendingMeta.value = null;
      return;
    }
    const meta = pendingMeta.value ?? derivePendingMeta(action, args);
    await completePendingAction(meta, outcome);
  }

  async function onApply() {
    if (executing.value || busy.value) return;
    errorText.value = '';
    if (lowConfidence.value) {
      errorText.value = lowConfidenceNotice.value || '视觉解析置信度偏低，已转人工：请前往传统编辑器手动处理';
      return;
    }
    const currentDraft = draft.value;
    if (!currentDraft) {
      errorText.value = '缺少草稿编号，无法经 Action 网关应用；请在经典编辑器中手工绘制';
      return;
    }
    const draftIdValue = String(currentDraft.draftId ?? '').trim();
    if (!draftIdValue) {
      errorText.value = '缺少草稿编号，无法经 Action 网关应用；请在经典编辑器中手工绘制';
      return;
    }
    const args: Record<string, unknown> = {
      draftId: draftIdValue,
      versionLabel: 'AI 应用：人工确认'
    };
    let pageId = '';
    if (currentDraft.targetType === 'PAGE_PATCH') {
      pageId = readText(currentDraft.preview?.pageId) || readText(workingPage.value?.id);
      if (!pageId) {
        errorText.value = '当前没有可用页面，无法应用草稿';
        return;
      }
      const revision = await resolveRevisionForPage(pageId);
      if (typeof revision === 'number') args.revision = revision;
    }
    pendingMeta.value = {
      kind: 'apply',
      draftId: draftIdValue,
      pageId,
      targetType: currentDraft.targetType,
      selectedBlockIds: []
    };
    const outcome = await executor.execute('studio.ai.draft.apply', args);
    await handleActionOutcome('studio.ai.draft.apply', args, outcome, '应用草稿失败', '待人工确认后应用');
  }

  async function onApplyPartial() {
    if (executing.value) return;
    errorText.value = '';
    if (lowConfidence.value) {
      errorText.value = lowConfidenceNotice.value || '视觉解析置信度偏低，已转人工：请前往传统编辑器手动处理';
      return;
    }
    const currentDraft = draft.value;
    if (!currentDraft) {
      errorText.value = '尚未收到草稿，无法逐块应用';
      return;
    }
    if (currentDraft.targetType !== 'PAGE_PATCH') {
      errorText.value =
        previewModel.value.partialReason ||
        '新建目标（NEW_PAGE / NEW_PROJECT）不支持逐块应用：请先整体确认应用草稿创建项目/页面，再在页面上按节点 Patch。';
      return;
    }
    const pageId = readText(currentDraft.preview?.pageId) || readText(workingPage.value?.id);
    if (!pageId) {
      errorText.value = '当前没有可用页面，无法逐块应用';
      return;
    }
    if (selectedBlockIds.value.length === 0) {
      errorText.value = '请先勾选要应用的区块';
      return;
    }
    const allNodes = readPreviewUpsertNodes(currentDraft.preview);
    const picked = allNodes.filter(node => selectedBlockIds.value.includes(readText(node.id)));
    if (picked.length === 0) {
      errorText.value = '所选区块在草稿预览中不存在，请重新勾选';
      return;
    }
    const revision = await resolveRevisionForPage(pageId);
    if (typeof revision !== 'number') {
      errorText.value = '无法获取当前页面 revision，请刷新后重试';
      return;
    }
    const args: Record<string, unknown> = { pageId, revision, upserts: picked, deletes: [] };
    pendingMeta.value = {
      kind: 'partial',
      draftId: String(currentDraft.draftId ?? ''),
      pageId,
      targetType: 'PAGE_PATCH',
      selectedBlockIds: picked.map(node => readText(node.id))
    };
    const outcome = await executor.execute('studio.page.patch', args);
    await handleActionOutcome('studio.page.patch', args, outcome, '应用所选区块失败', '待人工确认后应用所选区块');
  }

  async function onRollback(targetDraftId?: string) {
    const id = readText(targetDraftId ?? appliedDraftId.value);
    if (!id || executing.value) return;
    errorText.value = '';
    const pageId = readText(workingPage.value?.id);
    pendingMeta.value = { kind: 'rollback', draftId: id, pageId, targetType: 'PAGE_PATCH', selectedBlockIds: [] };
    const args: Record<string, unknown> = { draftId: id };
    const outcome = await executor.execute('studio.ai.draft.rollback', args);
    await handleActionOutcome('studio.ai.draft.rollback', args, outcome, '回退草稿失败', '待人工确认后回退');
  }

  async function onConfirmApprove() {
    errorText.value = '';
    const item = pending.value;
    if (!item) return;
    const action = String(item.action ?? '');
    const args = (item.args ?? {}) as Record<string, unknown>;
    const meta = pendingMeta.value ?? derivePendingMeta(action, args);
    const outcome = await executor.approvePending();
    pushReceipt(action, args, outcome);
    if (outcome?.status === 'SUCCESS') {
      await completePendingAction(meta, outcome);
      return;
    }
    pendingMeta.value = null;
    if (outcome?.status === 'PENDING_REVIEW') {
      stageText.value = outcome.message || '已登记一级确认，等待其他审批人完成二级复核';
      return;
    }
    errorText.value = outcome?.message || '确认执行失败';
  }

  async function onConfirmReject() {
    errorText.value = '';
    const item = pending.value;
    const action = String(item?.action ?? '');
    const args = (item?.args ?? {}) as Record<string, unknown>;
    const outcome = await executor.rejectPending();
    pushReceipt(action, args, outcome);
    pendingMeta.value = null;
    stageText.value = outcome?.message || '已拒绝动作，未产生业务写入';
  }

  // ==== 文案（COPYWRITING 保留，写入经 studio.page.patch） ====
  async function onGenerateCopy() {
    if (copyBusy.value) return;
    const text = copyPrompt.value.trim();
    if (!text) {
      copyError.value = '请先输入文案需求';
      return;
    }
    if (modelsLoading.value) {
      copyError.value = 'AI 模型仍在加载中，请稍候再试';
      return;
    }
    if (unavailable.value) {
      copyError.value = '当前没有可用 AI 模型，请先在系统中配置';
      return;
    }
    copyAbort?.();
    copyBusy.value = true;
    copyError.value = '';
    copyCandidates.value = [];
    selectedCopy.value = 0;
    const stream = streamAiGenerate(
      {
        taskType: 'COPYWRITING',
        prompt: text,
        pageContext: buildPageContext(),
        selectionContext: buildSelectionContext(),
        providerId: modelKey.value || undefined,
        maxOutputTokens: WORKBENCH_MAX_OUTPUT_TOKENS
      },
      event => {
        if (event.type === 'error') copyError.value = event.message || '文案生成失败';
      }
    );
    copyAbort = stream.abort;
    try {
      const result = await stream.done;
      if (result?.copyCandidates?.length) {
        copyCandidates.value = result.copyCandidates;
      } else if (!copyError.value) {
        copyError.value = '未返回文案候选';
      }
    } catch (error) {
      if ((error as { name?: string } | null)?.name === 'AbortError') {
        copyError.value = '已停止生成';
      } else {
        copyError.value = errorMessageOf(error, '文案生成失败');
      }
    } finally {
      copyBusy.value = false;
      copyAbort = null;
    }
  }

  function onStopCopy() {
    copyAbort?.();
    copyAbort = null;
    copyBusy.value = false;
    copyError.value = '';
  }

  function onDiscardCopy() {
    onStopCopy();
    copyCandidates.value = [];
    selectedCopy.value = 0;
    copyPrompt.value = '';
    copyError.value = '';
  }

  async function onApplyCopy() {
    if (executing.value) return;
    errorText.value = '';
    const candidate = copyCandidates.value[selectedCopy.value];
    if (!candidate) {
      copyError.value = '请先生成并选择一条文案候选';
      return;
    }
    const page = workingPage.value;
    const id = selectedIds.value[0];
    if (!page || !id || selectedIds.value.length !== 1) {
      copyError.value = '请先选中一个可写文案的节点';
      return;
    }
    const node = page.components.find(item => item.id === id);
    if (!node || !COPYWRITING_NODE_TYPES.has(node.type)) {
      copyError.value = '当前选中节点不支持写入文案';
      return;
    }
    copyError.value = '';
    const key = node.type === 'button' ? 'label' : 'text';
    const updated = {
      ...node,
      props: { ...(node.props as Record<string, unknown>), [key]: candidate.text }
    };
    const revision = await resolveRevisionForPage(page.id);
    if (typeof revision !== 'number') {
      copyError.value = '无法获取当前页面 revision，请刷新后重试';
      return;
    }
    pendingMeta.value = {
      kind: 'copy',
      draftId: '',
      pageId: page.id,
      targetType: 'PAGE_PATCH',
      selectedBlockIds: []
    };
    const args: Record<string, unknown> = {
      pageId: page.id,
      revision,
      upserts: [updated],
      deletes: []
    };
    const outcome = await executor.execute('studio.page.patch', args);
    pushReceipt('studio.page.patch', args, outcome);
    if (outcome?.status === 'PENDING_CONFIRMATION') {
      stageText.value = '待人工确认后写入文案';
      return;
    }
    if (outcome?.status !== 'SUCCESS') {
      pendingMeta.value = null;
      copyError.value = outcome?.message || '写入文案失败';
      return;
    }
    const meta = pendingMeta.value ?? derivePendingMeta('studio.page.patch', args);
    await completePendingAction(meta, outcome);
  }

  // ==== 历史 ====
  async function loadHistory() {
    historyLoading.value = true;
    historyError.value = '';
    try {
      historyRuns.value = await fetchGenerationRuns({ limit: 20 });
    } catch (error) {
      historyRuns.value = [];
      historyError.value = errorMessageOf(error, '无法加载生成历史');
    } finally {
      historyLoading.value = false;
    }
  }

  async function onHistoryDetail(targetRunId: string) {
    const id = readText(targetRunId);
    if (!id) return;
    if (historyDetailRunId.value === id && historyDetail.value) {
      historyDetail.value = null;
      historyDetailRunId.value = '';
      return;
    }
    historyDetailRunId.value = id;
    historyDetailLoading.value = true;
    historyError.value = '';
    try {
      historyDetail.value = await fetchGenerationRunDetail(id);
    } catch (error) {
      historyDetail.value = null;
      historyError.value = errorMessageOf(error, '无法加载生成详情');
    } finally {
      historyDetailLoading.value = false;
    }
  }

  async function buildRetryRequest(source: GenerationRequest, promptText: string): Promise<GenerationRequest | null> {
    const sourceMode = modeFromIntent(source.intent ?? '') ?? mode.value;
    const { sessionId: _omitSession, ...rest } = source;
    const request: GenerationRequest = {
      ...rest,
      prompt: promptText,
      maxOutputTokens: WORKBENCH_MAX_OUTPUT_TOKENS,
      protocol: 'v2'
    };
    if (modelKey.value) request.modelKey = modelKey.value;
    if (sessionId.value) request.sessionId = sessionId.value;
    if (sourceMode === 'EDIT_PAGE') {
      const pageId = readText(source.pageId) || readText(workingPage.value?.id);
      if (!pageId) {
        errorText.value = '当前没有可用页面，无法重试编辑当前页任务';
        return null;
      }
      const revision = await resolveRevisionForPage(pageId);
      if (typeof revision !== 'number') {
        errorText.value = '无法获取当前页面 revision，请刷新后重试';
        return null;
      }
      request.pageId = pageId;
      request.baseRevision = revision;
      request.targetType = 'PAGE_PATCH';
      request.intent = 'EDIT_PAGE';
      if (workingPage.value?.id === pageId) {
        request.pageContext = buildPageContext();
        request.selectionContext = buildSelectionContext();
      }
    } else if (sourceMode === 'CREATE_PAGE') {
      request.projectId = selectedProjectId.value || readText(source.projectId) || projectId.value;
      if (!request.projectId) {
        errorText.value = '请选择目标项目后重试新建页面';
        return null;
      }
      request.targetType = 'NEW_PAGE';
      request.intent = 'CREATE_PAGE';
    } else {
      request.targetType = 'NEW_PROJECT';
      request.intent = 'CREATE_PROJECT';
      if (!readText(request.projectName)) {
        errorText.value = '请填写新项目名称后重试';
        return null;
      }
    }
    return request;
  }

  async function onHistoryRetry(run: GenerationRunView) {
    if (busy.value) return;
    errorText.value = '';
    historyNotice.value = '';
    const summary = asRecord(run.requestSummary) ?? {};
    const intent = readText(run.intent) || readText(summary.intent);
    const restoredMode = modeFromIntent(intent);
    if (restoredMode) mode.value = restoredMode;
    if (readText(summary.projectId)) selectedProjectId.value = readText(summary.projectId);
    const summaryModelKey = readText(summary.modelKey);
    if (summaryModelKey && models.value.some(item => item.id === summaryModelKey)) modelKey.value = summaryModelKey;

    const cached = localPromptCache.get(run.runId);
    if (!cached) {
      prompt.value = '';
      stageText.value = '';
      historyNotice.value =
        '服务端生成记录仅保存提示词摘要（promptDigest / promptLength），不保存提示词原文；已恢复模式与项目参数，请重新填写需求描述后再生成（不伪造服务端原文重试）。';
      return;
    }
    prompt.value = cached.prompt;
    const rebuilt = await buildRetryRequest(cached.request, cached.prompt);
    if (!rebuilt) return;
    await executeGeneration(rebuilt, cached.prompt);
  }

  /** 20261228-chenweihua STUDIO-FE-06：拒绝/超时/低置信度统一转人工，切回传统编辑器「结构」页签 */
  function onHandoffToManual() {
    stageText.value = '已转人工：请在传统编辑器（左栏「结构」页签）手动处理';
    try {
      if (typeof ui?.setLeftTab === 'function') ui.setLeftTab('structure');
    } catch {
      // 页签切换失败时保留提示文案，不阻断当前画布
    }
  }

  function onOpenGeneratedTarget() {
    const path = targetPath.value;
    if (!path) return;
    const router = (instance?.appContext.config.globalProperties as { $router?: { push?: (to: string) => unknown } })
      ?.$router;
    if (router && typeof router.push === 'function') {
      try {
        void router.push(path);
        stageText.value = `正在打开 ${path}`;
        return;
      } catch {
        // 路由不可用：回落到提示文案
      }
    }
    stageText.value = `请在浏览器打开 ${path} 查看新生成的项目/页面`;
  }

  function historyFailureReason(run: GenerationRunView): string {
    return runFailureReason(run);
  }

  // ==== 生命周期 ====
  onBeforeUnmount(() => {
    activeStream?.abort();
    activeStream = null;
    copyAbort?.();
    copyAbort = null;
  });

  return {
    // 表单/模型
    models,
    modelsLoading,
    modelsError,
    modelKey,
    mode,
    prompt,
    projectName,
    projectType,
    templateId,
    blockId,
    sessionId,
    sessionTurn,
    projectOptions,
    pageOptions,
    selectedProjectId,
    unavailable,
    modeHint,
    projectId,
    workingPage,
    // 运行态
    busy,
    plan,
    deltaText,
    sectionNodes,
    validations,
    validationOk,
    repairs,
    diff,
    draft,
    runError,
    doneInfo,
    usage,
    runId,
    runStatus,
    diagnostics,
    sir,
    visualDiffs,
    budgetNotice,
    maxOutputTokens,
    stageText,
    errorText,
    stageSteps,
    runFailureReasonText,
    // 预览/应用
    previewModel,
    activePreviewPage,
    previewBlocks,
    selectedPreviewPageKey,
    selectedBlockIds,
    selectedBlocksCount,
    lowConfidence,
    lowConfidenceNotice,
    canApplyDraft,
    canApplyPartial,
    canRollback,
    appliedDraftId,
    appliedInfo,
    targetPath,
    lastReceipt,
    pending,
    executing,
    // 文案
    copyPrompt,
    copyBusy,
    copyError,
    copyCandidates,
    selectedCopy,
    canApplyCopy,
    copyTargetHint,
    // 历史
    historyRuns,
    historyLoading,
    historyError,
    historyNotice,
    historyDetail,
    historyDetailRunId,
    historyDetailLoading,
    // 方法
    reloadModels,
    refreshProjectOptions,
    refreshPageOptions,
    onGenerate,
    onStop,
    onDiscard,
    onRegenerate,
    onNewSession,
    onRefreshPage,
    applySelectionEditRequest,
    toggleBlock,
    selectAllBlocks,
    clearBlockSelection,
    onApply,
    onApplyPartial,
    onRollback,
    onConfirmApprove,
    onConfirmReject,
    onGenerateCopy,
    onStopCopy,
    onDiscardCopy,
    onApplyCopy,
    loadHistory,
    onHistoryDetail,
    onHistoryRetry,
    onOpenGeneratedTarget,
    onHandoffToManual,
    historyFailureReason
  };
}
