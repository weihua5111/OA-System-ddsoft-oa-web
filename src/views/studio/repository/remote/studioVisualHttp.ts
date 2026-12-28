/**
 * Studio 视觉复刻与网址复刻 REST HTTP 封装（STUDIO-FE-09）。
 * 端点依据 ddsoft-oa-service：StudioAiVisionController（config/upload/upload-paste/assets/clone/runs）、
 * StudioAiUrlController（config/clone/runs/runs-cancel）与 StudioAiVisionPreviewController（preview token）。
 * 写请求沿用 studioWriteHeaders（X-Request-Key 幂等键）；不打印/不存储 token、密钥、图片 base64。
 * 20261228-chenweihua STUDIO-FE-09
 */

import { request } from '@/service/request';
import { getServiceBaseURL } from '@/utils/service';
import type { UrlCloneRequest, VisionCloneRequest } from '../../core/ai/visionTypes';
import { studioWriteHeaders } from './studioWriteHeaders';

type FlatResult<T> = Promise<{ data: T | null; error: unknown }>;

const VISION_BASE = '/studio/ai/vision';
const URL_BASE = '/studio/ai/url';

export class VisualApiError extends Error {
  code: string;
  retryable: boolean;
  status: number;

  constructor(message: string, code: string, retryable: boolean, status = 0) {
    super(message);
    this.name = 'VisualApiError';
    this.code = code;
    this.retryable = retryable;
    this.status = status;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function textOf(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/**
 * 统一提取后端错误：后端异常处理器返回 R.fail(msg, { errorCode, retryable })，
 * 网关/网络错误则退化为 HTTP 状态或 axios 错误码；保留原始信息不吞掉。
 */
export function toVisualApiError(error: unknown): VisualApiError {
  if (error instanceof VisualApiError) return error;
  const record = asRecord(error);
  const response = asRecord(record?.response);
  const body = asRecord(response?.data);
  const data = asRecord(body?.data);
  const httpStatus = typeof response?.status === 'number' ? response.status : 0;
  const hasRetryableFlag = Boolean(data && typeof data.retryable === 'boolean');
  const retryableFlag = data && typeof data.retryable === 'boolean' ? data.retryable : undefined;
  const apiCode = textOf(data?.errorCode);
  let code = apiCode;
  if (!code) {
    const rawCode = textOf(record?.code);
    if (rawCode && rawCode !== 'BACKEND_ERROR' && rawCode !== 'ERR_BAD_RESPONSE' && rawCode !== 'ERR_BAD_REQUEST') {
      code = rawCode;
    }
  }
  if (!code && httpStatus) code = `HTTP_${httpStatus}`;
  if (!code) code = 'VISUAL_REQUEST_FAILED';
  const message =
    textOf(body?.msg) || textOf(body?.message) || (error instanceof Error ? error.message : '') || '视觉复刻请求失败';
  const retryable =
    hasRetryableFlag && retryableFlag !== undefined
      ? retryableFlag
      : httpStatus === 0 ||
        httpStatus >= 500 ||
        code === 'ECONNABORTED' ||
        code === 'ERR_NETWORK' ||
        code === 'VISUAL_REQUEST_FAILED';
  return new VisualApiError(message, code, retryable, httpStatus || undefined);
}

async function unwrap<T>(promise: FlatResult<T>): Promise<T> {
  let result: { data: T | null; error: unknown };
  try {
    result = await promise;
  } catch (error) {
    throw toVisualApiError(error);
  }
  if (result.error) throw toVisualApiError(result.error);
  if (result.data === null || result.data === undefined) {
    throw new VisualApiError('空响应', 'EMPTY_RESPONSE', false);
  }
  return result.data;
}

function readRecordResponse(promise: FlatResult<Record<string, unknown>>): Promise<Record<string, unknown>> {
  return unwrap(promise);
}

/** 解析 studio 服务根地址，用于只读预览 iframe 等同源代理 URL 构造（不热链外网） */
export function resolveStudioVisualUrl(path: string): string {
  const { baseURL } = getServiceBaseURL(import.meta.env);
  const root = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
  return `${root}${path.startsWith('/') ? path : `/${path}`}`;
}

/** GET /studio/ai/vision/config */
export async function fetchVisionConfigRaw(): Promise<Record<string, unknown>> {
  return readRecordResponse(request<Record<string, unknown>>({ url: `${VISION_BASE}/config`, method: 'get' }));
}

export interface VisionUploadHttpOptions {
  noticeAcknowledged: boolean;
  projectId?: string;
}

/** POST /studio/ai/vision/upload（multipart：file + noticeAcknowledged + projectId） */
export async function uploadVisionFileRaw(
  file: File,
  options: VisionUploadHttpOptions
): Promise<Record<string, unknown>> {
  const form = new FormData();
  form.append('file', file, file.name || 'vision-upload.png');
  form.append('noticeAcknowledged', options.noticeAcknowledged ? 'true' : 'false');
  if (options.projectId) form.append('projectId', options.projectId);
  return readRecordResponse(
    request<Record<string, unknown>>({
      url: `${VISION_BASE}/upload`,
      method: 'post',
      data: form,
      headers: studioWriteHeaders(),
      // 20261228-chenweihua STUDIO-AI-21 OI-16：上传（≤10MB + 魔数/病毒/EXIF 处理）可能超过 axios 默认 10s 超时，放宽到 60s
      timeout: 60000
    })
  );
}

export interface VisionPasteHttpBody {
  imageBase64: string;
  fileName?: string;
  noticeAcknowledged: boolean;
  projectId?: string;
}

/** POST /studio/ai/vision/upload/paste（JSON：imageBase64/fileName/noticeAcknowledged/projectId） */
export async function uploadVisionPasteRaw(body: VisionPasteHttpBody): Promise<Record<string, unknown>> {
  const payload: Record<string, unknown> = {
    imageBase64: body.imageBase64,
    fileName: body.fileName || 'pasted-image.png',
    noticeAcknowledged: body.noticeAcknowledged === true
  };
  if (body.projectId) payload.projectId = body.projectId;
  return readRecordResponse(
    request<Record<string, unknown>>({
      url: `${VISION_BASE}/upload/paste`,
      method: 'post',
      data: payload,
      headers: studioWriteHeaders(),
      // 20261228-chenweihua STUDIO-AI-21 OI-16：粘贴上传同样放宽到 60s，避免默认 10s 误超时
      timeout: 60000
    })
  );
}

/** GET /studio/ai/vision/assets/{assetId}（只读资产元信息） */
export async function fetchVisionAssetRaw(assetId: string): Promise<Record<string, unknown>> {
  return readRecordResponse(
    request<Record<string, unknown>>({
      url: `${VISION_BASE}/assets/${encodeURIComponent(assetId)}`,
      method: 'get'
    })
  );
}

/** POST /studio/ai/vision/clone（同步视觉复刻管线，不落库页面/草稿/版本） */
export async function cloneVisionRaw(body: VisionCloneRequest): Promise<Record<string, unknown>> {
  const payload: Record<string, unknown> = {
    assetId: body.assetId,
    generateDraftPreview: body.generateDraftPreview !== false,
    multiViewport: body.multiViewport !== false
  };
  if (body.instruction) payload.instruction = body.instruction;
  if (body.projectId) payload.projectId = body.projectId;
  if (body.pageId) payload.pageId = body.pageId;
  if (body.sessionId) payload.sessionId = body.sessionId;
  return readRecordResponse(
    request<Record<string, unknown>>({
      url: `${VISION_BASE}/clone`,
      method: 'post',
      data: payload,
      headers: studioWriteHeaders(),
      // 20261228-chenweihua：同步视觉复刻管线（解析+映射+diff 轮次）可能超过 axios 默认 10s 超时，放宽到 300s
      timeout: 300000
    })
  );
}

/** GET /studio/ai/vision/runs/{runId}（只读 run 摘要） */
export async function fetchVisionRunRaw(runId: string): Promise<Record<string, unknown>> {
  return readRecordResponse(
    request<Record<string, unknown>>({
      url: `${VISION_BASE}/runs/${encodeURIComponent(runId)}`,
      method: 'get'
    })
  );
}

/** GET /studio/ai/url/config */
export async function fetchUrlConfigRaw(): Promise<Record<string, unknown>> {
  return readRecordResponse(request<Record<string, unknown>>({ url: `${URL_BASE}/config`, method: 'get' }));
}

/** POST /studio/ai/url/clone（受控只读抓取并复刻；同步返回结果摘要） */
export async function cloneUrlRaw(body: UrlCloneRequest): Promise<Record<string, unknown>> {
  const payload: Record<string, unknown> = {
    url: body.url,
    generateDraftPreview: body.generateDraftPreview !== false,
    multiViewport: body.multiViewport !== false
  };
  if (body.instruction) payload.instruction = body.instruction;
  if (body.projectId) payload.projectId = body.projectId;
  if (body.pageId) payload.pageId = body.pageId;
  if (body.sessionId) payload.sessionId = body.sessionId;
  return readRecordResponse(
    request<Record<string, unknown>>({
      url: `${URL_BASE}/clone`,
      method: 'post',
      data: payload,
      headers: studioWriteHeaders(),
      // 20261228-chenweihua：同步抓取+复刻可能超过 axios 默认 10s 超时，放宽到 300s
      timeout: 300000
    })
  );
}

/** GET /studio/ai/url/runs/{runId}（只读 run 摘要） */
export async function fetchUrlRunRaw(runId: string): Promise<Record<string, unknown>> {
  return readRecordResponse(
    request<Record<string, unknown>>({
      url: `${URL_BASE}/runs/${encodeURIComponent(runId)}`,
      method: 'get'
    })
  );
}

/** POST /studio/ai/url/runs/{runId}/cancel（幂等取消，携带幂等键） */
export async function cancelUrlRunRaw(runId: string): Promise<Record<string, unknown>> {
  return readRecordResponse(
    request<Record<string, unknown>>({
      url: `${URL_BASE}/runs/${encodeURIComponent(runId)}/cancel`,
      method: 'post',
      headers: studioWriteHeaders()
    })
  );
}
