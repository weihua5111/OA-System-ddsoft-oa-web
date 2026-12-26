/**
 * 20261226-chenweihua：定向类型检查垫片，替代 src/service/request 的对外签名。
 * 只为切断 service/request → 拦截器/全局 store 的类型图；真实实现以 src/service/request 为准，不参与运行时构建。
 */
export interface RequestConfig {
  url: string;
  method?: string;
  params?: Record<string, unknown>;
  data?: unknown;
}

export function request<T = unknown>(
  config: RequestConfig
): Promise<{
  data?: T;
  error?: { message?: string };
}>;
