/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W3 —— 本地确定性 DemoProvider。
 *
 * 与 DemoPlanner 共用纯意图函数 resolveIntent/buildDemoPlan：
 * 无网络、无模型、无后端依赖，输出与 DemoPlanner 一致的严格 JSON plan 文本，
 * 供 ModelAgentRuntime / 契约测试在无真实模型时注入使用。
 */
import type { ModelProvider, ModelRequest, ModelResponse } from '../types';
import { buildDemoPlan } from '../planner';
import { DEFAULT_PROMPT_VERSION } from './model-provider';

export const DEMO_PROVIDER_ID = 'demo-local';
export const DEMO_PROVIDER_NAME = 'Demo Provider';
export const DEMO_PROVIDER_MODEL = 'audit-ai-native-demo-planner';

export class DemoProvider implements ModelProvider {
  readonly id = DEMO_PROVIDER_ID;
  readonly name = DEMO_PROVIDER_NAME;
  readonly model = DEMO_PROVIDER_MODEL;

  // 本地演示 provider 恒可用，无实例状态
  // eslint-disable-next-line class-methods-use-this
  available(): boolean {
    return true;
  }

  async complete(request: ModelRequest): Promise<ModelResponse> {
    const plan = buildDemoPlan(request.prompt);
    return {
      content: JSON.stringify(plan, null, 2),
      provider: this.id,
      model: this.model,
      promptVersion: request.promptVersion || DEFAULT_PROMPT_VERSION
    };
  }
}

export function createDemoProvider(): DemoProvider {
  return new DemoProvider();
}
