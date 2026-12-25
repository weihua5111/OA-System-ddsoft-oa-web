/**
 * AI 原生工作台后端契约适配（真实 8083 服务）。
 * 端点与权限以 UiSchemaController / AiCompatController 为准：
 *   POST /ui-schema/generate  {intent, taskType} -> Map（含 schema / fallbackRoute / renderMode）
 *   POST /ui-schema/validate  Schema Map -> {valid, errors, componentWhitelist, actionWhitelist, actionPolicySource}
 *   GET  /ui-schema/views     视图列表
 *   GET  /ai-compat/features  兼容特性列表
 * 读取端要求 system:config:list；令牌由 @/service/request 从内存会话注入，本模块不接触任何凭据。
 */
import { request } from '@/service/request';

export type AiNativeSchemaNode = Record<string, unknown>;

export interface AiNativeGenerateRequest {
  intent: string;
  taskType?: string;
}

export interface AiNativeGenerateData {
  schema: AiNativeSchemaNode;
  fallbackRoute?: string;
  renderMode?: string;
  streaming?: boolean;
  streamingNote?: string;
  chunks?: string[];
  citationSlot?: { source?: string; binding?: string; populated?: boolean };
  whitelistBound?: boolean;
  actionBound?: boolean;
}

export interface AiNativeValidateData {
  valid: boolean;
  errors: string[];
  componentWhitelist?: string[];
  actionWhitelist?: string[];
  actionPolicySource?: string;
}

export interface AiNativeViewItem {
  viewId?: string | number;
  name?: string;
  status?: string;
  version?: number;
  fallbackRoute?: string;
  schema?: AiNativeSchemaNode;
}

export interface AiCompatFeatureItem {
  feature?: string;
  permission?: string;
  kernelAction?: string;
  parity?: string;
  [key: string]: unknown;
}

/**
 * request 封装已按后端 R{code,data,msg,success} 统一拆包并拦截业务错误，
 * 这里只取 res.data 即为接口 data 字段，避免二次解包把 schema 读成 undefined。
 */
async function callApi<T>(method: 'get' | 'post', url: string, payload?: unknown): Promise<T> {
  const res = await request<T>({ url, method, data: payload });
  if (res.error) {
    throw new Error(res.error.message || 'AI 原生工作台接口请求失败');
  }
  return res.data as T;
}

/** 按意图生成受白名单约束的前端 Schema（后端当前为固定模板一次性返回）。 */
export function generateAiNativeSchema(body: AiNativeGenerateRequest): Promise<AiNativeGenerateData> {
  return callApi<AiNativeGenerateData>('post', '/ui-schema/generate', body);
}

/** 将 Schema Map 交给后端 Policy Kernel 校验，返回白名单与策略来源。 */
export function validateAiNativeSchema(schema: AiNativeSchemaNode): Promise<AiNativeValidateData> {
  return callApi<AiNativeValidateData>('post', '/ui-schema/validate', schema);
}

/** 当前租户已保存的 UI Schema 视图。 */
export function fetchAiNativeViews(): Promise<AiNativeViewItem[]> {
  return callApi<AiNativeViewItem[]>('get', '/ui-schema/views');
}

/** 双轨兼容特性清单（传统控制器与内核动作的映射）。 */
export function fetchAiCompatFeatures(): Promise<AiCompatFeatureItem[]> {
  return callApi<AiCompatFeatureItem[]>('get', '/ai-compat/features');
}
