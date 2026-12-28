/**
 * Studio AI HTTP / SSE 客户端（文档 Studio AI 辅助 §前端）。
 * 沿用 request 认证约定；SSE 走 fetch 流式读取，密钥仅在后端保存。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 * 20261228-chenweihua STUDIO-FE-06：写路径审计标注 —— 草稿应用/回退/页面补丁/文案写入/生成取消均由
 * Action Mesh（/action/invoke）执行；本模块仅保留只读查询、模型生成流与 legacy 兼容函数。
 */

import { request } from '@/service/request';
import { ensureSessionToken, getSessionToken, refreshSessionToken } from '@/utils/auth/tokenStore';
import { getServiceBaseURL } from '@/utils/service';
import type {
  AiGenerateRequest,
  AiProviderConfigView,
  AiProviderSummary,
  AiProviderUpsertRequest
} from '../../core/ai/types';
import type { GenerationRunQuery } from '../../core/ai/generationTypes';
import { studioWriteHeaders } from './studioWriteHeaders';

type FlatResult<T> = Promise<{ data: T | null; error: unknown }>;

const BASE = '/studio/ai';
const SSE_HEADERS = {
  Accept: 'text/event-stream',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-cache'
} as const;

async function unwrap<T>(result: FlatResult<T>): Promise<T> {
  const { data, error } = await result;
  if (error) throw error instanceof Error ? error : new Error(String(error));
  if (data === null || data === undefined) throw new Error('空响应');
  return data;
}

function resolveUrl(path: string): string {
  const { baseURL } = getServiceBaseURL(import.meta.env);
  const root = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
  return `${root}${path.startsWith('/') ? path : `/${path}`}`;
}

function authHeaders(extra: Record<string, string> = {}): HeadersInit {
  const token = getSessionToken();
  const headers: Record<string, string> = { ...extra };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/** 拉取当前租户可用模型摘要（不含密钥） */
export async function fetchStudioAiModels(): Promise<AiProviderSummary[]> {
  // 20261228-chenweihua STUDIO 加载体验：慢网络/dev 代理下默认 10s 易误超时，放宽到 60s 避免误报「未配置模型」
  return unwrap(request<AiProviderSummary[]>({ url: `${BASE}/models`, method: 'get', timeout: 60000 }));
}

/** 管理端：列出全部供应商配置 */
export async function fetchStudioAiProviders(): Promise<AiProviderConfigView[]> {
  return unwrap(request<AiProviderConfigView[]>({ url: `${BASE}/providers`, method: 'get' }));
}

// 20261228-chenweihua STUDIO-FE-06：以下 Studio 私有 provider 写函数为 legacy 兼容保留（调用方 StudioAiConfigDialog），
// 后端 StudioAiController 已收敛为只读并明确拒绝（STUDIO-AI-07），且 spec/actions 尚无对应 provider Action；
// 已登记为本任务 gaps/needsBackendAction，不在前端伪造成功。

/** 管理端：新增供应商（legacy，后端只读拒绝） */
export async function createStudioAiProvider(body: AiProviderUpsertRequest): Promise<AiProviderConfigView> {
  return unwrap(
    request<AiProviderConfigView>({
      url: `${BASE}/providers`,
      method: 'post',
      data: body,
      headers: studioWriteHeaders()
    })
  );
}

/** 管理端：更新供应商（apiKey 留空表示不替换；legacy，后端只读拒绝） */
export async function updateStudioAiProvider(id: string, body: AiProviderUpsertRequest): Promise<AiProviderConfigView> {
  return unwrap(
    request<AiProviderConfigView>({
      url: `${BASE}/providers/${id}`,
      method: 'put',
      data: body,
      headers: studioWriteHeaders()
    })
  );
}

/** 管理端：删除供应商（legacy，后端只读拒绝） */
export async function deleteStudioAiProvider(id: string): Promise<void> {
  const { error } = await request({ url: `${BASE}/providers/${id}`, method: 'delete', headers: studioWriteHeaders() });
  if (error) throw error instanceof Error ? error : new Error(String(error));
}

/** 管理端：启用 / 停用（legacy，后端只读拒绝） */
export async function setStudioAiProviderEnabled(id: string, enabled: boolean): Promise<AiProviderConfigView> {
  return unwrap(
    request<AiProviderConfigView>({
      url: `${BASE}/providers/${id}/enabled`,
      method: 'put',
      params: { enabled },
      headers: studioWriteHeaders()
    })
  );
}

/** 管理端：测试连接 */
export async function testStudioAiProvider(id: string): Promise<string> {
  return unwrap(
    request<string>({ url: `${BASE}/providers/${id}/test`, method: 'post', headers: studioWriteHeaders() })
  );
}

// AI 写操作统一经 /action/invoke（src/service/api/ai-action.ts）执行，本模块只负责生成与配置读取。

/** 发起 SSE 生成请求，返回可读 Response（调用方负责 abort signal） */
export async function postStudioAiGenerateStream(body: AiGenerateRequest, signal: AbortSignal): Promise<Response> {
  await ensureSessionToken();
  const send = () =>
    fetch(resolveUrl(`${BASE}/generate`), {
      method: 'POST',
      headers: authHeaders(SSE_HEADERS),
      body: JSON.stringify(body),
      signal
    });
  let response = await send();
  if (response.status === 401) {
    await refreshSessionToken();
    response = await send();
  }
  if (!response.ok || !response.body) {
    throw new Error(`AI 请求失败 (${response.status})`);
  }
  return response;
}

// 20261228-chenweihua STUDIO-FE-04：SSE v2 生成协议（只追加，不改旧端点与既有 export）。
const GENERATION_BASE = `${BASE}/generation`;

/** 发起 SSE v2 生成请求（POST /studio/ai/generation/run），401 刷新会话令牌后重试一次 */
export async function postStudioAiGenerationStream(body: unknown, signal: AbortSignal): Promise<Response> {
  await ensureSessionToken();
  const send = () =>
    fetch(resolveUrl(`${GENERATION_BASE}/run`), {
      method: 'POST',
      headers: authHeaders(SSE_HEADERS),
      body: JSON.stringify(body),
      signal
    });
  let response = await send();
  if (response.status === 401) {
    await refreshSessionToken();
    response = await send();
  }
  if (!response.ok || !response.body) {
    throw new Error(`AI 生成请求失败 (${response.status})`);
  }
  return response;
}

/** 查询生成历史（只读，limit ≤ 50） */
export async function fetchStudioAiGenerationRuns(params: GenerationRunQuery = {}): Promise<Record<string, unknown>[]> {
  const query: Record<string, string | number> = {
    limit: Math.max(1, Math.min(Math.trunc(params.limit ?? 20) || 20, 50))
  };
  if (params.projectId) query.projectId = String(params.projectId);
  if (params.pageId) query.pageId = String(params.pageId);
  if (params.status) query.status = String(params.status);
  const data = await unwrap(
    request<Record<string, unknown>[]>({ url: `${GENERATION_BASE}/runs`, method: 'get', params: query })
  );
  return Array.isArray(data) ? data : [];
}

/** 查询单次生成 run 详情（只读） */
export async function fetchStudioAiGenerationRun(runId: string): Promise<Record<string, unknown>> {
  return unwrap(
    request<Record<string, unknown>>({
      url: `${GENERATION_BASE}/runs/${encodeURIComponent(runId)}`,
      method: 'get'
    })
  );
}

/**
 * 取消运行中的生成 run（幂等；REST 兼容 legacy 函数，保留既有导出）。
 * 20261228-chenweihua STUDIO-FE-06：工作台停止生成已改走 Action Mesh（studio.ai.generation.cancel），
 * 不再调用本函数；后端该 REST 入口同样委派 Action Gateway（StudioWriteActionPort），不经领域服务旁路。
 */
export async function cancelStudioAiGenerationRun(runId: string): Promise<{ runId: string; cancelled: boolean }> {
  const data = await unwrap(
    request<Record<string, unknown>>({
      url: `${GENERATION_BASE}/runs/${encodeURIComponent(runId)}/cancel`,
      method: 'post',
      headers: studioWriteHeaders()
    })
  );
  return { runId: String(data.runId ?? runId), cancelled: Boolean(data.cancelled) };
}
