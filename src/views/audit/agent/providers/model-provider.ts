/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W3 —— 模型提供方协议与外部适配器。
 *
 * 演示阶段后端/模型网关未接入：本文件【不内置任何网络请求】、不伪造 endpoint。
 * - 真实模型就绪后，由工作台/集成层注入 completion 函数（HTTP 适配器或 SDK 适配器）；
 * - 未注入可用适配器时 available()=false，complete() 抛 code='MODEL_UNAVAILABLE'，
 *   由 ModelAgentRuntime 转为 failed run + 传统视图引导，绝不白屏。
 */
import type { ModelProvider, ModelRequest, ModelResponse } from '../types';

/** 计划 prompt 版本：模型提示词变更时递增，运行 meta 与会话留痕使用 */
export const DEFAULT_PROMPT_VERSION = 'audit-ai-native-4.0-plan-v1';

export { type ModelProvider, type ModelRequest, type ModelResponse };

/** 外部注入的补全函数：可由 HTTP/SDK/本地模型适配器实现 */
export type ModelCompletionFn = (request: ModelRequest) => Promise<ModelResponse> | ModelResponse;

export interface ExternalModelAdapter {
  id?: string;
  name?: string;
  model?: string;
  /** 可选可用性探测；缺省时以是否注入 complete 为准 */
  available?: () => boolean;
  complete: ModelCompletionFn;
}

export class ModelProviderUnavailableError extends Error {
  code = 'MODEL_UNAVAILABLE';

  constructor(message = '模型提供方当前不可用：未配置可用的模型适配器或端点') {
    super(message);
    this.name = 'ModelProviderUnavailableError';
  }
}

function normalizeResponse(
  response: ModelResponse | string,
  request: ModelRequest,
  fallback: { id: string; model: string }
): ModelResponse {
  if (typeof response === 'string') {
    return {
      content: response,
      provider: fallback.id,
      model: fallback.model,
      promptVersion: request.promptVersion || DEFAULT_PROMPT_VERSION
    };
  }
  return {
    content: response.content,
    provider: response.provider || fallback.id,
    model: response.model || fallback.model,
    promptVersion: response.promptVersion || request.promptVersion || DEFAULT_PROMPT_VERSION
  };
}

/**
 * 包装外部注入的 completion 函数为 ModelProvider。
 * 不发起任何内置网络请求；无适配器时返回不可用 provider（complete 抛错）。
 */
export function createExternalModelProvider(adapter?: ExternalModelAdapter): ModelProvider {
  const id = adapter?.id ?? 'external-model';
  const name = adapter?.name ?? 'External Model Provider';
  const model = adapter?.model ?? 'external-unknown';

  return {
    id,
    name,
    model,
    available(): boolean {
      if (!adapter) return false;
      if (typeof adapter.available === 'function') {
        try {
          return adapter.available();
        } catch {
          return false;
        }
      }
      return typeof adapter.complete === 'function';
    },
    async complete(request: ModelRequest): Promise<ModelResponse> {
      if (!adapter || typeof adapter.complete !== 'function') {
        throw new ModelProviderUnavailableError(
          `模型提供方 ${id} 未注入 completion 适配器；演示环境不内置网络请求，请切换 Demo 模式或打开 AI 原生工作台。`
        );
      }
      if (typeof adapter.available === 'function') {
        let ok = false;
        try {
          ok = adapter.available();
        } catch {
          ok = false;
        }
        if (!ok) {
          throw new ModelProviderUnavailableError(`模型提供方 ${id} 报告为不可用状态`);
        }
      }
      const response = await adapter.complete(request);
      return normalizeResponse(response, request, { id, model });
    }
  };
}

export interface HttpModelProviderConfig {
  /** 模型网关地址（仅作配置记录；演示阶段不会被内置 fetch 调用） */
  endpoint?: string;
  model?: string;
  /** 可选鉴权信息（仅传递给注入的 transport，不写入日志/会话） */
  apiKey?: string;
  /**
   * 注入式 HTTP transport：由集成层提供真实请求实现。
   * 未注入时即使配置了 endpoint，available() 仍为 false。
   */
  transport?: (input: {
    url: string;
    model: string;
    messages: Array<{ role: string; content: string }>;
    promptVersion: string;
    signal?: AbortSignal;
    apiKey?: string;
  }) => Promise<{ content: string; provider?: string; model?: string; promptVersion?: string }>;
  available?: () => boolean;
  id?: string;
  name?: string;
}

/**
 * 可选的 HTTP 模型 provider 工厂。
 * 诚实口径：无 endpoint 或无注入 transport 时 available=false、complete 抛 MODEL_UNAVAILABLE，
 * 不在前端伪造后端响应；真实 transport 由后续集成批次注入。
 */
export function createHttpModelProvider(config: HttpModelProviderConfig = {}): ModelProvider {
  const id = config.id ?? 'http-model';
  const name = config.name ?? 'HTTP Model Provider';
  const model = config.model ?? 'audit-default-model';

  const external = createExternalModelProvider({
    id,
    name,
    model,
    available: () => {
      if (typeof config.available === 'function') return config.available();
      return Boolean(config.endpoint && typeof config.transport === 'function');
    },
    complete: async request => {
      if (!config.endpoint) {
        throw new ModelProviderUnavailableError('未配置模型网关 endpoint，且当前演示阶段不内置网络请求');
      }
      if (typeof config.transport !== 'function') {
        throw new ModelProviderUnavailableError(
          '已配置 endpoint 但未注入 transport；请由集成层提供 HTTP 适配器，或切换 Demo 模式'
        );
      }
      const result = await config.transport({
        url: config.endpoint,
        model,
        messages: [
          { role: 'system', content: request.system ?? '' },
          { role: 'user', content: request.prompt }
        ],
        promptVersion: request.promptVersion,
        signal: request.signal,
        apiKey: config.apiKey
      });
      return {
        content: result.content,
        provider: result.provider ?? id,
        model: result.model ?? model,
        promptVersion: result.promptVersion ?? request.promptVersion
      };
    }
  });

  return external;
}

/** 类型守卫：判断任意值是否满足 ModelProvider 协议 */
export function isModelProvider(value: unknown): value is ModelProvider {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.model === 'string' &&
    typeof candidate.available === 'function' &&
    typeof candidate.complete === 'function'
  );
}
