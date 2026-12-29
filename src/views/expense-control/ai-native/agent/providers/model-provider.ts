// 20261229-chenweihua：费控 Model Provider 占位（后端 SSE 未接入前显式抛出 MODEL_PROVIDER_NOT_READY）。
// 契约：只替换 provider/adapter，不改 UI 与块协议；失败不伪装成功，由工作台给出传统页兜底入口。
import type { PlannerProvider } from '../types';

export const MODEL_PROVIDER_NOT_READY = 'MODEL_PROVIDER_NOT_READY';

export class ExpenseProviderNotReadyError extends Error {
  code: string;

  constructor(message: string) {
    super(message);
    this.name = 'ExpenseProviderNotReadyError';
    this.code = MODEL_PROVIDER_NOT_READY;
  }
}

export const MODEL_ENGINE_LABEL = 'Model 模式占位（后端 SSE 未接入）';

export const modelPlannerProvider: PlannerProvider = {
  id: 'expense-model-sse-v1',
  mode: 'model',
  engineLabel: MODEL_ENGINE_LABEL,
  plan() {
    throw new ExpenseProviderNotReadyError(
      'Model provider 尚未接入后端 SSE（MODEL_PROVIDER_NOT_READY）；请切换回「演示数据 · 本地规则引擎」，或使用传统页面完成办理。'
    );
  }
};
