/**
 * 后端契约层 AI 兼容接口。20261224：真实签名来自后端 AiCompatController（@RequestMapping("/ai-compat")），
 * 全部接口要求 system:config:list 权限点。
 */
import { request } from '@/service/request';
import type {
  AiCompatFeature,
  AiCompatRegressionResult,
  AiCompatRouteRequest,
  AiCompatRouteResult
} from '@/types/api/ai-compat';

interface CallOptions {
  params?: Record<string, unknown>;
  data?: unknown;
}

async function call<T>(method: 'get' | 'post', url: string, options: CallOptions = {}): Promise<T> {
  const res = await request<T>({ url, method, params: options.params, data: options.data });
  if (res.error) {
    throw new Error(res.error.message || '请求失败');
  }
  return res.data as T;
}

/** GET /ai-compat/features：现有 AI 功能与 AI 原生内核的兼容映射（14 条） */
export const fetchAiCompatFeatures = () => call<AiCompatFeature[]>('get', '/ai-compat/features');

/** GET /ai-compat/regression：兼容回归清单（逐条 passed + 汇总 total/passed/failed/parity） */
export const fetchAiCompatRegression = () => call<AiCompatRegressionResult>('get', '/ai-compat/regression');

/** POST /ai-compat/route：按 feature 路由到内核，携带可选 correlationId */
export const routeAiCompatFeature = (data: AiCompatRouteRequest) =>
  call<AiCompatRouteResult>('post', '/ai-compat/route', { data });
