/**
 * Studio AI HTTP / SSE 客户端（文档 Studio AI 辅助 §前端）。
 * 沿用 request 认证约定；SSE 走 fetch 流式读取，密钥仅在后端保存。
 * 开发日期：2026-09-24
 * 作者：chenweihua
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

type FlatResult<T> = Promise<{ data: T | null; error: unknown }>;

const BASE = '/studio/ai';
const WRITE_HEADERS = { repeatSubmit: false, 'Cache-Control': 'no-cache' } as const;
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
  return unwrap(request<AiProviderSummary[]>({ url: `${BASE}/models`, method: 'get' }));
}

/** 管理端：列出全部供应商配置 */
export async function fetchStudioAiProviders(): Promise<AiProviderConfigView[]> {
  return unwrap(request<AiProviderConfigView[]>({ url: `${BASE}/providers`, method: 'get' }));
}

/** 管理端：新增供应商 */
export async function createStudioAiProvider(body: AiProviderUpsertRequest): Promise<AiProviderConfigView> {
  return unwrap(
    request<AiProviderConfigView>({ url: `${BASE}/providers`, method: 'post', data: body, headers: WRITE_HEADERS })
  );
}

/** 管理端：更新供应商（apiKey 留空表示不替换） */
export async function updateStudioAiProvider(id: string, body: AiProviderUpsertRequest): Promise<AiProviderConfigView> {
  return unwrap(
    request<AiProviderConfigView>({
      url: `${BASE}/providers/${id}`,
      method: 'put',
      data: body,
      headers: WRITE_HEADERS
    })
  );
}

/** 管理端：删除供应商 */
export async function deleteStudioAiProvider(id: string): Promise<void> {
  const { error } = await request({ url: `${BASE}/providers/${id}`, method: 'delete', headers: WRITE_HEADERS });
  if (error) throw error instanceof Error ? error : new Error(String(error));
}

/** 管理端：启用 / 停用 */
export async function setStudioAiProviderEnabled(id: string, enabled: boolean): Promise<AiProviderConfigView> {
  return unwrap(
    request<AiProviderConfigView>({
      url: `${BASE}/providers/${id}/enabled`,
      method: 'put',
      params: { enabled },
      headers: WRITE_HEADERS
    })
  );
}

/** 管理端：测试连接 */
export async function testStudioAiProvider(id: string): Promise<string> {
  return unwrap(request<string>({ url: `${BASE}/providers/${id}/test`, method: 'post', headers: WRITE_HEADERS }));
}

/** 人工确认应用草稿：后端在同一事务内做版本快照与页面补丁 */
export async function applyStudioAiDraft(
  draftId: string,
  body: { versionLabel?: string } = {}
): Promise<{ draftId: string; pageId: string; revision: number; status: string }> {
  return unwrap(
    request({
      url: `${BASE}/drafts/${encodeURIComponent(draftId)}/apply`,
      method: 'post',
      data: body,
      headers: WRITE_HEADERS
    })
  );
}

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
