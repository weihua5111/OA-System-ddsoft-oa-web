/**
 * 视觉复刻工作台状态与动作组合式（STUDIO-FE-09）。
 * 收敛：配置读取（vision/url config）、图片上传告知门禁、网址校验、克隆运行、
 * run 详情轮询（2s，终态停止，卸载清理）、URL 取消、SIR/本地区块审阅编辑校验、
 * 并排对比数据（阶段/区块/视口/预览 token）、应用/回滚经 FE-06 同一 Action 通道（useActionExecutor）。
 * 20261228-chenweihua STUDIO-FE-09
 */

import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { type ActionReceipt, useActionExecutor } from '@/views/_business/ai-native-shell/useActionExecutor';
import { type ReceiptView, readIdempotentReplay } from '../useGenerationWorkbench';
import {
  type VisualRunPoller,
  cancelUrlRun,
  cloneUrlPage,
  cloneVisionImage,
  createVisualRunPoller,
  fetchUrlConfig,
  fetchVisionConfig,
  fetchVisualRun,
  mergeDetail,
  resolveVisionPreviewUrl,
  toVisualErrorInfo,
  uploadVisionImage
} from '../../../core/ai/visionClient';
import {
  DEFAULT_URL_CONFIG,
  DEFAULT_VISION_CONFIG,
  type SirDocumentView,
  type UrlConfig,
  type UrlValidationResult,
  VISUAL_VIEWPORTS,
  type VisionAssetView,
  type VisionConfig,
  type VisualBlockItem,
  type VisualCloneKind,
  type VisualEditMap,
  type VisualErrorInfo,
  type VisualRunDetail,
  type VisualRunResult,
  buildInstructionWithEdits,
  deriveVisualBlocks,
  deriveVisualStages,
  describeUrlMode,
  isTerminalRunStatus,
  mapVisualError,
  validateUrlInput,
  validateVisualEdits
} from '../../../core/ai/visionTypes';

export interface VisualCloneDeps {
  kind: () => VisualCloneKind;
  projectId: () => string;
  pageId: () => string;
}

function readText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function readEventsList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function useVisualClone(deps: VisualCloneDeps) {
  const kind = computed(() => deps.kind());
  const executor = useActionExecutor();
  const { executing, pending } = executor;

  // ==== 配置 ====
  const visionConfig = ref<VisionConfig>({ ...DEFAULT_VISION_CONFIG });
  const urlConfig = ref<UrlConfig>({ ...DEFAULT_URL_CONFIG });
  const configLoaded = ref(false);
  const configLoading = ref(false);
  const configError = ref('');

  // ==== 上传 / 网址输入 ====
  const asset = ref<VisionAssetView | null>(null);
  const referenceUrl = ref('');
  const uploadBusy = ref(false);
  const uploadError = ref<VisualErrorInfo | null>(null);
  const lastUploadFile = ref<File | null>(null);
  const urlInput = ref('');
  const instruction = ref('');

  // ==== 运行态 ====
  const busy = ref(false);
  const runResult = ref<VisualRunResult | null>(null);
  const runDetail = ref<VisualRunDetail | null>(null);
  const runError = ref<VisualErrorInfo | null>(null);
  const statusText = ref('');
  const polling = ref(false);
  const cancelBusy = ref(false);
  const selectedViewport = ref<number>(VISUAL_VIEWPORTS[0]);
  const sirEdits = ref<VisualEditMap>({});
  let poller: VisualRunPoller | null = null;

  // ==== 应用 / 回滚（FE-06 同一 Action 通道） ====
  const receipt = ref<ReceiptView | null>(null);
  const appliedDraftId = ref('');
  const applyNotice = ref('');

  // ==== 计算属性 ====
  const urlValidation = computed<UrlValidationResult>(() => validateUrlInput(urlInput.value, urlConfig.value));
  const viewports = computed<number[]>(() => {
    const configured = kind.value === 'image' ? visionConfig.value.viewports : urlConfig.value.viewports;
    const list = configured.filter(item => Number.isFinite(item) && item > 0);
    return list.length > 0 ? list : [...VISUAL_VIEWPORTS];
  });
  const sir = computed<SirDocumentView | null>(() => runResult.value?.sir ?? null);
  const blocks = computed<VisualBlockItem[]>(() => deriveVisualBlocks(runResult.value));
  const stages = computed(() =>
    deriveVisualStages({
      result: runResult.value,
      busy: busy.value,
      errorMessage: runError.value?.userMessage ?? ''
    })
  );
  const runId = computed(() => runResult.value?.runId || runDetail.value?.runId || '');
  const draftId = computed(() => readText(runResult.value?.draftId));
  const previewUrl = computed(() => {
    const token = readText(runResult.value?.previewToken);
    return token ? resolveVisionPreviewUrl(token) : '';
  });
  const sirValidationErrors = computed(() => validateVisualEdits(sirEdits.value, sir.value, blocks.value));
  const effectiveInstruction = computed(() =>
    buildInstructionWithEdits(instruction.value, sirEdits.value, sir.value, blocks.value)
  );
  const configEnabled = computed(() => (kind.value === 'image' ? visionConfig.value.enabled : urlConfig.value.enabled));
  const canClone = computed(() => {
    if (busy.value || uploadBusy.value || !configLoaded.value || configError.value || !configEnabled.value)
      return false;
    if (kind.value === 'image') return Boolean(asset.value?.assetId);
    return urlValidation.value.ok;
  });
  const lastRunAttempted = ref(false);
  const canRetryRun = computed(() => Boolean(runError.value?.retryable) && !busy.value && lastRunAttempted.value);
  const canCancel = computed(() => {
    const status = readText(runResult.value?.status || runDetail.value?.status).toUpperCase();
    return kind.value === 'url' && Boolean(runId.value) && status === 'RUNNING';
  });
  const degradedNotice = computed(() => {
    if (runError.value?.degraded) return runError.value.degradedHint || runError.value.userMessage;
    const result = runResult.value;
    if (result) {
      const perception = asRecord(result.perception) ?? {};
      const vlmNote = readText(perception.vlmNote);
      const vlmError = readText(perception.vlmErrorCode);
      if (result.mode === 'DOM_ONLY' || result.degraded) {
        const extra = [vlmNote, vlmError].filter(Boolean).join(' · ');
        return `已降级为结构模式（DOM_ONLY）：未使用视觉模型补充${extra ? `（${extra}）` : ''}，结果如实标注降级。`;
      }
    }
    if (kind.value === 'url' && configLoaded.value) {
      const described = describeUrlMode(urlConfig.value);
      if (described.degradedExpected) return described.modeHint;
    }
    return '';
  });
  const applyUnavailableReason = computed(() => {
    if (!runResult.value) return '尚未生成结果，暂无可应用草稿';
    if (!draftId.value) {
      return '本次克隆 run 未创建草稿（后端仅返回结构化摘要，无 draftId），无法经 studio.ai.draft.apply 应用；不会伪造成功。';
    }
    return '';
  });
  const canApply = computed(() => Boolean(draftId.value) && !executing.value && !busy.value);
  const canRollback = computed(() => Boolean(appliedDraftId.value) && !executing.value);

  // ==== 基础 ====
  function stopPolling() {
    if (poller) {
      poller.stop();
      poller = null;
    }
    polling.value = false;
  }

  function resetRunOutput() {
    stopPolling();
    runResult.value = null;
    runDetail.value = null;
    runError.value = null;
    statusText.value = '';
    sirEdits.value = {};
    selectedViewport.value = viewports.value[0] ?? VISUAL_VIEWPORTS[0];
    appliedDraftId.value = '';
    applyNotice.value = '';
    receipt.value = null;
    lastRunAttempted.value = false;
  }

  async function loadConfig() {
    configLoading.value = true;
    configError.value = '';
    try {
      if (kind.value === 'image') {
        visionConfig.value = await fetchVisionConfig();
      } else {
        urlConfig.value = await fetchUrlConfig();
      }
      configLoaded.value = true;
      const list = viewports.value;
      if (!list.includes(selectedViewport.value)) selectedViewport.value = list[0] ?? VISUAL_VIEWPORTS[0];
    } catch (error) {
      configLoaded.value = false;
      configError.value = toVisualErrorInfo(error).userMessage;
    } finally {
      configLoading.value = false;
    }
  }

  // ==== 图片上传 ====
  function onReferencePreview(payload: { url: string }) {
    referenceUrl.value = payload.url || '';
  }

  async function uploadFile(file: File, acknowledged: boolean) {
    if (kind.value !== 'image') return;
    uploadError.value = null;
    if (acknowledged !== true) {
      uploadError.value = mapVisualError('VISION_NOTICE_REQUIRED', '上传前需勾选确认图片将发送给外部视觉模型');
      return;
    }
    if (!configLoaded.value || configError.value) {
      uploadError.value = mapVisualError('VISUAL_REQUEST_FAILED', '尚未读取视觉配置或配置读取失败，无法上传');
      return;
    }
    if (!visionConfig.value.enabled) {
      uploadError.value = mapVisualError('VISION_TENANT_DISABLED', '');
      return;
    }
    lastUploadFile.value = file;
    uploadBusy.value = true;
    resetRunOutput();
    asset.value = null;
    try {
      const result = await uploadVisionImage(file, {
        noticeAcknowledged: true,
        projectId: deps.projectId() || undefined
      });
      asset.value = result.asset;
      statusText.value = `图片已上传为受管资产 ${result.assetId || result.asset.assetId}（${result.asset.width}×${result.asset.height}，EXIF 剥离 ${result.asset.exifStripped ? '是' : '否'}）`;
    } catch (error) {
      uploadError.value = toVisualErrorInfo(error);
    } finally {
      uploadBusy.value = false;
    }
  }

  async function onUpload(file: File, acknowledged: boolean) {
    await uploadFile(file, acknowledged);
  }

  async function onRetryUpload() {
    if (!lastUploadFile.value || uploadBusy.value) return;
    await uploadFile(lastUploadFile.value, true);
  }

  // ==== 运行与轮询 ====
  function startPoller(currentRunId: string) {
    stopPolling();
    polling.value = true;
    poller = createVisualRunPoller({
      runId: currentRunId,
      fetchDetail: () => fetchVisualRun(kind.value, currentRunId),
      onUpdate: detail => {
        runDetail.value = detail;
        const merged = mergeDetail(runResult.value, detail);
        if (merged) runResult.value = merged;
        if (isTerminalRunStatus(detail.status)) {
          stopPolling();
          busy.value = false;
          if (detail.status === 'FAILED' || detail.status === 'CANCELLED') {
            const code =
              detail.errorCode || (detail.status === 'CANCELLED' ? 'URL_CANCELLED' : 'VISUAL_REQUEST_FAILED');
            runError.value = mapVisualError(code, '');
            statusText.value = detail.status === 'CANCELLED' ? '运行已取消' : '生成失败';
          } else {
            statusText.value = '生成完成';
          }
        }
      },
      onError: error => {
        runError.value = toVisualErrorInfo(error);
      }
    });
  }

  async function runClone(): Promise<void> {
    if (busy.value || uploadBusy.value) return;
    if (kind.value === 'image' && !asset.value?.assetId) {
      runError.value = mapVisualError('VISION_ASSET_NOT_FOUND', '请先上传参考图片');
      return;
    }
    if (kind.value === 'url' && !urlValidation.value.ok) {
      runError.value = mapVisualError(urlValidation.value.code, urlValidation.value.message);
      return;
    }
    if (sirValidationErrors.value.length > 0) {
      runError.value = mapVisualError('VISUAL_EDIT_INVALID', sirValidationErrors.value.join('；'));
      return;
    }
    const effective = effectiveInstruction.value;
    resetRunOutput();
    lastRunAttempted.value = true;
    busy.value = true;
    statusText.value = kind.value === 'image' ? '正在上传参考图并运行视觉复刻管线…' : '正在抓取网页并运行复刻管线…';
    let keepBusy = false;
    try {
      const requestBase = {
        instruction: effective || undefined,
        projectId: deps.projectId() || undefined,
        pageId: deps.pageId() || undefined,
        generateDraftPreview: true,
        multiViewport: true
      };
      const result =
        kind.value === 'image'
          ? await cloneVisionImage({ ...requestBase, assetId: asset.value?.assetId ?? '' })
          : await cloneUrlPage({ ...requestBase, url: urlValidation.value.normalized });
      runResult.value = result;
      selectedViewport.value = viewports.value.includes(selectedViewport.value)
        ? selectedViewport.value
        : (viewports.value[0] ?? VISUAL_VIEWPORTS[0]);
      if (result.status === 'RUNNING' && result.runId) {
        keepBusy = true;
        startPoller(result.runId);
        statusText.value = '运行中：正在轮询运行详情…';
      } else if (result.status === 'FAILED' || result.status === 'CANCELLED') {
        runError.value = mapVisualError(
          result.errorCode || (result.status === 'CANCELLED' ? 'URL_CANCELLED' : 'VISUAL_REQUEST_FAILED'),
          ''
        );
        statusText.value = result.status === 'CANCELLED' ? '运行已取消' : '生成失败';
      } else {
        statusText.value = '生成完成';
      }
    } catch (error) {
      runError.value = toVisualErrorInfo(error);
      statusText.value = '生成失败';
    } finally {
      if (!keepBusy) busy.value = false;
    }
  }

  async function onRetryRun() {
    if (busy.value) return;
    await runClone();
  }

  async function onCancelRun() {
    if (kind.value !== 'url') {
      statusText.value = '图片复刻为同步管线，后端未提供取消端点；等待当前请求返回后可重新发起。';
      return;
    }
    const id = runId.value;
    if (!id) {
      statusText.value = '后端尚未返回 runId（同步调用进行中），当前无法取消；请等待请求返回。';
      return;
    }
    if (cancelBusy.value) return;
    cancelBusy.value = true;
    try {
      const result = await cancelUrlRun(id);
      const parts = [
        result.cancelled ? '已发出取消信号' : '服务端返回未取消',
        result.status ? `状态 ${result.status}` : '',
        result.note
      ]
        .filter(Boolean)
        .join(' · ');
      statusText.value = `取消结果：${parts || '已完成'}`;
      if (result.status === 'CANCELLED' && runResult.value) {
        runResult.value = { ...runResult.value, status: 'CANCELLED' };
        stopPolling();
        busy.value = false;
      }
    } catch (error) {
      const info = toVisualErrorInfo(error);
      runError.value = info;
      statusText.value = `取消失败：${info.userMessage}`;
    } finally {
      cancelBusy.value = false;
    }
  }

  function onStopPolling() {
    if (!polling.value) return;
    stopPolling();
    busy.value = false;
    statusText.value = '已停止轮询（服务端任务可能仍在运行，结果未确认；可重新查询或重试）。';
  }

  // ==== 审阅与区块操作 ====
  function onUpdateEdits(next: VisualEditMap) {
    sirEdits.value = next;
  }

  function onResetEdits() {
    sirEdits.value = {};
  }

  function mergeInstructionNote(note: string): string {
    const base = instruction.value.trim();
    const merged = base ? `${base}\n${note}` : note;
    return merged.slice(0, 2000);
  }

  async function onRegenerateBlock(block: VisualBlockItem) {
    if (busy.value) return;
    instruction.value = mergeInstructionNote(`聚焦区块「${block.label}」重新生成，其余区块保持一致`);
    if (kind.value === 'image' ? !asset.value?.assetId : !urlValidation.value.ok) {
      statusText.value = '已把区块重生成说明带入指令；请先补全参考图/网址后点击生成。';
      return;
    }
    await runClone();
  }

  function onAdjustBlock(block: VisualBlockItem) {
    instruction.value = mergeInstructionNote(`调整区块「${block.label}」：`);
    statusText.value = '已把区块调整说明预填到指令，请补充后点击「开始生成页面」/「重新生成」。';
  }

  async function onAcceptBlock(block: VisualBlockItem) {
    if (!draftId.value) {
      applyNotice.value = applyUnavailableReason.value;
      return;
    }
    applyNotice.value = `后端未提供区块级应用契约，区块「${block.label}」的接受按整份草稿经 studio.ai.draft.apply 执行。`;
    await onApply();
  }

  // ==== Action Mesh：应用 / 回滚 / HITL ====
  function pushReceipt(action: string, args: Record<string, unknown>, outcome: ActionReceipt | null) {
    const record = (outcome ?? {}) as unknown as Record<string, unknown>;
    const resultRecord = asRecord(record.result) ?? {};
    const events = readEventsList(record.eventsPublished);
    const resultEvents = readEventsList(resultRecord.eventsPublished);
    receipt.value = outcome
      ? {
          action,
          status: String(outcome.status ?? ''),
          message: String(outcome.message ?? ''),
          invocationId:
            outcome.invocationId !== undefined && outcome.invocationId !== null ? String(outcome.invocationId) : '',
          hitlId: outcome.hitlId !== undefined && outcome.hitlId !== null ? String(outcome.hitlId) : '',
          requestKey: readText(record.requestKey) || readText(args.requestKey),
          idempotentReplay: readIdempotentReplay(outcome),
          eventsPublished: events.length > 0 ? events : resultEvents,
          confirmCode: readText(record.confirmCode),
          confirmation: readText(record.confirmation),
          errorCode: readText(record.errorCode),
          risk: readText(record.risk)
        }
      : null;
  }

  async function onApply() {
    if (executing.value || busy.value) return;
    const id = draftId.value;
    if (!id) {
      applyNotice.value = applyUnavailableReason.value;
      return;
    }
    applyNotice.value = '';
    const args: Record<string, unknown> = { draftId: id, versionLabel: 'AI 视觉复刻：人工确认' };
    const outcome = await executor.execute('studio.ai.draft.apply', args);
    pushReceipt('studio.ai.draft.apply', args, outcome);
    if (outcome?.status === 'PENDING_CONFIRMATION') {
      applyNotice.value = '待人工确认后应用草稿（请在确认卡中确认或拒绝）';
      return;
    }
    if (outcome?.status === 'SUCCESS') {
      appliedDraftId.value = id;
      applyNotice.value = outcome.message || `草稿 ${id} 已应用`;
      return;
    }
    applyNotice.value = outcome?.message || '应用草稿失败：未收到成功回执';
  }

  async function onRollback() {
    if (executing.value) return;
    const id = appliedDraftId.value;
    if (!id) return;
    applyNotice.value = '';
    const args: Record<string, unknown> = { draftId: id };
    const outcome = await executor.execute('studio.ai.draft.rollback', args);
    pushReceipt('studio.ai.draft.rollback', args, outcome);
    if (outcome?.status === 'PENDING_CONFIRMATION') {
      applyNotice.value = '待人工确认后回退草稿';
      return;
    }
    if (outcome?.status === 'SUCCESS') {
      appliedDraftId.value = '';
      applyNotice.value = outcome.message || `草稿 ${id} 已回退`;
      return;
    }
    applyNotice.value = outcome?.message || '回退草稿失败：未收到成功回执';
  }

  async function onConfirmApprove() {
    const item = pending.value;
    if (!item) return;
    const action = String(item.action ?? '');
    const args = (item.args ?? {}) as Record<string, unknown>;
    const outcome = await executor.approvePending();
    pushReceipt(action, args, outcome);
    if (outcome?.status === 'SUCCESS') {
      if (action === 'studio.ai.draft.apply') {
        appliedDraftId.value = readText(args.draftId) || draftId.value;
      }
      if (action === 'studio.ai.draft.rollback') appliedDraftId.value = '';
      applyNotice.value = outcome.message || '确认执行成功';
      return;
    }
    applyNotice.value = outcome?.message || '确认执行失败';
  }

  async function onConfirmReject() {
    const item = pending.value;
    if (!item) return;
    const action = String(item.action ?? '');
    const args = (item.args ?? {}) as Record<string, unknown>;
    const outcome = await executor.rejectPending();
    pushReceipt(action, args, outcome);
    applyNotice.value = outcome?.message || '已拒绝动作，未产生业务写入';
  }

  function onHandoff() {
    applyNotice.value = '已转人工：请在传统编辑器与项目列表中手动核对处理；系统不会自动重试写操作。';
  }

  onMounted(() => {
    void loadConfig();
  });

  onBeforeUnmount(() => {
    stopPolling();
  });

  return {
    kind,
    visionConfig,
    urlConfig,
    configLoaded,
    configLoading,
    configError,
    loadConfig,
    asset,
    referenceUrl,
    uploadBusy,
    uploadError,
    lastUploadFile,
    urlInput,
    urlValidation,
    instruction,
    busy,
    runResult,
    runDetail,
    runError,
    statusText,
    polling,
    cancelBusy,
    selectedViewport,
    viewports,
    sir,
    blocks,
    stages,
    runId,
    draftId,
    previewUrl,
    sirEdits,
    sirValidationErrors,
    effectiveInstruction,
    configEnabled,
    canClone,
    canRetryRun,
    canCancel,
    degradedNotice,
    applyUnavailableReason,
    canApply,
    canRollback,
    appliedDraftId,
    applyNotice,
    receipt,
    pending,
    executing,
    onReferencePreview,
    onUpload,
    onRetryUpload,
    runClone,
    onRetryRun,
    onCancelRun,
    onStopPolling,
    onUpdateEdits,
    onResetEdits,
    onRegenerateBlock,
    onAdjustBlock,
    onAcceptBlock,
    onApply,
    onRollback,
    onConfirmApprove,
    onConfirmReject,
    onHandoff
  };
}
