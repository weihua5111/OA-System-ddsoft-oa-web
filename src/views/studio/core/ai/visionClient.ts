/**
 * 视觉复刻（图片 / 网址）客户端封装（STUDIO-FE-09）。
 * 职责：配置读取与归一化、上传前告知强制门禁（noticeAcknowledged=true 才发请求）、
 * 图片/粘贴上传、克隆运行、run 详情轮询与 URL 取消、预览 URL 构造（同源代理，不热链外网）。
 * 写路径为后端既有 REST 入口（StudioAiVisionController / StudioAiUrlController 未接入 Action Gateway，
 * 已在证据 gaps 登记）；草稿应用/回滚经 useActionExecutor→/action/invoke（studio.ai.draft.*）。
 * 不打印/不存储 token、密钥与图片 base64。
 * 20261228-chenweihua STUDIO-FE-09
 */

import {
  VisualApiError,
  cancelUrlRunRaw,
  cloneUrlRaw,
  cloneVisionRaw,
  fetchUrlConfigRaw,
  fetchUrlRunRaw,
  fetchVisionAssetRaw,
  fetchVisionConfigRaw,
  fetchVisionRunRaw,
  resolveStudioVisualUrl,
  toVisualApiError,
  uploadVisionFileRaw,
  uploadVisionPasteRaw
} from '../../repository/remote/studioVisualHttp';
import {
  type UrlCancelResult,
  type UrlCloneRequest,
  type UrlConfig,
  type VisionAssetView,
  type VisionCloneRequest,
  type VisionConfig,
  type VisionUploadResult,
  type VisualCloneKind,
  type VisualErrorInfo,
  type VisualRunDetail,
  type VisualRunResult,
  isTerminalRunStatus,
  mapVisualError,
  mergeRunDetailIntoResult,
  normalizeUploadResult,
  normalizeUrlConfig,
  normalizeVisionConfig,
  normalizeVisualRunDetail,
  normalizeVisualRunResult
} from './visionTypes';

export { VisualApiError } from '../../repository/remote/studioVisualHttp';

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function textOf(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/** 任意异常 → 对外展示的错误信息（保留 code / 原始 message，补充面向用户说明） */
export function toVisualErrorInfo(error: unknown): VisualErrorInfo {
  if (error instanceof VisualApiError) {
    return mapVisualError(error.code, error.message, error.retryable);
  }
  if (error instanceof Error) {
    return mapVisualError('VISUAL_REQUEST_FAILED', error.message);
  }
  if (typeof error === 'string' && error.trim()) {
    return mapVisualError('VISUAL_REQUEST_FAILED', error.trim());
  }
  return mapVisualError('VISUAL_REQUEST_FAILED', '');
}

/** GET /studio/ai/vision/config */
export async function fetchVisionConfig(): Promise<VisionConfig> {
  try {
    return normalizeVisionConfig(await fetchVisionConfigRaw());
  } catch (error) {
    throw toVisualApiError(error);
  }
}

/** GET /studio/ai/url/config */
export async function fetchUrlConfig(): Promise<UrlConfig> {
  try {
    return normalizeUrlConfig(await fetchUrlConfigRaw());
  } catch (error) {
    throw toVisualApiError(error);
  }
}

export interface VisionUploadOptions {
  noticeAcknowledged: boolean;
  projectId?: string;
}

/**
 * POST /studio/ai/vision/upload。
 * 上传前告知门禁：noticeAcknowledged 必须为 true 才发请求（否则本地直接拒绝，不发起网络请求）。
 */
export async function uploadVisionImage(file: File, options: VisionUploadOptions): Promise<VisionUploadResult> {
  if (!options || options.noticeAcknowledged !== true) {
    throw new VisualApiError(
      '上传前需确认已阅读图片外发告知（noticeAcknowledged=true）',
      'VISION_NOTICE_REQUIRED',
      false
    );
  }
  if (!file) {
    throw new VisualApiError('请先选择图片', 'VISION_EMPTY_FILE', false);
  }
  try {
    const raw = await uploadVisionFileRaw(file, {
      noticeAcknowledged: true,
      projectId: options.projectId
    });
    return normalizeUploadResult(raw);
  } catch (error) {
    throw toVisualApiError(error);
  }
}

export interface VisionPasteOptions extends VisionUploadOptions {
  fileName?: string;
}

/**
 * POST /studio/ai/vision/upload/paste。
 * 同上传告知门禁：未确认不发请求；imageBase64 原样透传（不落日志）。
 */
export async function uploadVisionPaste(imageBase64: string, options: VisionPasteOptions): Promise<VisionUploadResult> {
  if (!options || options.noticeAcknowledged !== true) {
    throw new VisualApiError(
      '上传前需确认已阅读图片外发告知（noticeAcknowledged=true）',
      'VISION_NOTICE_REQUIRED',
      false
    );
  }
  const data = textOf(imageBase64);
  if (!data) {
    throw new VisualApiError('粘贴图片为空', 'VISION_EMPTY_FILE', false);
  }
  try {
    const raw = await uploadVisionPasteRaw({
      imageBase64: data,
      fileName: options.fileName,
      noticeAcknowledged: true,
      projectId: options.projectId
    });
    return normalizeUploadResult(raw);
  } catch (error) {
    throw toVisualApiError(error);
  }
}

/** GET /studio/ai/vision/assets/{assetId} */
export async function fetchVisionAsset(assetId: string): Promise<VisionAssetView> {
  const id = textOf(assetId);
  if (!id) throw new VisualApiError('缺少 assetId', 'VISION_BAD_REQUEST', false);
  try {
    const raw = await fetchVisionAssetRaw(id);
    return normalizeUploadResult({ asset: raw }).asset;
  } catch (error) {
    throw toVisualApiError(error);
  }
}

/** POST /studio/ai/vision/clone */
export async function cloneVisionImage(request: VisionCloneRequest): Promise<VisualRunResult> {
  const assetId = textOf(request.assetId);
  if (!assetId) throw new VisualApiError('缺少 assetId，请先上传图片', 'VISION_BAD_REQUEST', false);
  try {
    const raw = await cloneVisionRaw({ ...request, assetId });
    return normalizeVisualRunResult(raw);
  } catch (error) {
    throw toVisualApiError(error);
  }
}

/** POST /studio/ai/url/clone */
export async function cloneUrlPage(request: UrlCloneRequest): Promise<VisualRunResult> {
  const url = textOf(request.url);
  if (!url) throw new VisualApiError('请输入网址', 'URL_BAD_REQUEST', false);
  try {
    const raw = await cloneUrlRaw({ ...request, url });
    return normalizeVisualRunResult(raw);
  } catch (error) {
    throw toVisualApiError(error);
  }
}

/** GET /studio/ai/vision/runs/{runId} */
export async function fetchVisualRun(kind: VisualCloneKind, runId: string): Promise<VisualRunDetail> {
  const id = textOf(runId);
  if (!id) throw new VisualApiError('缺少 runId', 'VISION_BAD_REQUEST', false);
  try {
    const raw = kind === 'image' ? await fetchVisionRunRaw(id) : await fetchUrlRunRaw(id);
    return normalizeVisualRunDetail(raw);
  } catch (error) {
    throw toVisualApiError(error);
  }
}

/** POST /studio/ai/url/runs/{runId}/cancel */
export async function cancelUrlRun(runId: string): Promise<UrlCancelResult> {
  const id = textOf(runId);
  if (!id) throw new VisualApiError('缺少 runId', 'URL_BAD_REQUEST', false);
  try {
    const raw = await cancelUrlRunRaw(id);
    const record = asRecord(raw) ?? {};
    return {
      runId: textOf(record.runId) || id,
      cancelled: record.cancelled === true,
      status: textOf(record.status),
      note: textOf(record.note)
    };
  } catch (error) {
    throw toVisualApiError(error);
  }
}

/** 预览 token → 同源代理地址（/dev-api/studio/ai/vision/preview/{token}），禁止外链 */
export function resolveVisionPreviewUrl(token: string): string {
  const value = textOf(token);
  if (!value) return '';
  return resolveStudioVisualUrl(`/studio/ai/vision/preview/${encodeURIComponent(value)}`);
}

export const VISUAL_POLL_INTERVAL_MS = 2000;

export interface VisualRunPollerOptions {
  runId: string;
  fetchDetail: () => Promise<VisualRunDetail>;
  intervalMs?: number;
  onUpdate: (detail: VisualRunDetail) => void;
  onError?: (error: unknown) => void;
}

export interface VisualRunPoller {
  stop: () => void;
  readonly active: boolean;
}

/** 轮询 run 详情：间隔默认 2s，终态自动停止；须在组件卸载时调用 stop 清理定时器 */
export function createVisualRunPoller(options: VisualRunPollerOptions): VisualRunPoller {
  const intervalMs =
    typeof options.intervalMs === 'number' && options.intervalMs > 0 ? options.intervalMs : VISUAL_POLL_INTERVAL_MS;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const schedule = () => {
    if (stopped) return;
    clearTimer();
    timer = setTimeout(() => {
      timer = null;
      void tick();
    }, intervalMs);
  };

  const tick = async (): Promise<void> => {
    if (stopped) return;
    try {
      const detail = await options.fetchDetail();
      if (stopped) return;
      options.onUpdate(detail);
      if (isTerminalRunStatus(detail.status)) {
        stopped = true;
        return;
      }
    } catch (error) {
      if (stopped) return;
      options.onError?.(error);
    }
    schedule();
  };

  schedule();

  return {
    stop: () => {
      stopped = true;
      clearTimer();
    },
    get active() {
      return !stopped;
    }
  };
}

/** 供组件在轮询更新时合并详情（保持导出的纯函数可测） */
export function mergeDetail(current: VisualRunResult | null, detail: VisualRunDetail): VisualRunResult | null {
  return mergeRunDetailIntoResult(current, detail);
}
