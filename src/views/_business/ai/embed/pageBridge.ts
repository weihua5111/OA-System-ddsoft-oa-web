/**
 * 页面嵌入助手桥接层。20261221-chenweihua：提供页面上下文收集与页面动作注册/执行能力；
 * 业务页面通过 useAiPageBridge 声明可被 AI 调用的动作（如筛选、预填、打开弹窗、跳转），
 * 组件卸载时自动注销，避免跨页面误调用。上下文只收集业务摘要，不读取输入框内容与敏感信息。
 */
import { onScopeDispose } from 'vue';
import { isAllowedAiPageActionCode } from './actionWhitelist';

export interface AiPageActionMeta {
  code: string;
  name: string;
  description: string;
}

export interface AiPageActionDef extends AiPageActionMeta {
  confirmText?: string;
  run: (args: Record<string, unknown>) => unknown | Promise<unknown>;
}

export interface AiPageBridgeOptions {
  context?: () => Record<string, unknown>;
  actions?: AiPageActionDef[];
}

const actionRegistry = new Map<string, AiPageActionDef>();
const contextProviders: Array<() => Record<string, unknown>> = [];

export function registerAiPageAction(def: AiPageActionDef): () => void {
  if (!isAllowedAiPageActionCode(def.code)) {
    throw new Error(`[ai-page-bridge] 动作编码不在命名空间白名单内: ${def.code}`);
  }
  actionRegistry.set(def.code, def);
  return () => {
    if (actionRegistry.get(def.code) === def) actionRegistry.delete(def.code);
  };
}

export function getAiPageAction(code: string): AiPageActionDef | undefined {
  return actionRegistry.get(code);
}

export function listAiPageActions(): AiPageActionMeta[] {
  return [...actionRegistry.values()].map(({ code, name, description }) => ({ code, name, description }));
}

export function collectAiPageContext(): Record<string, unknown> {
  const merged: Record<string, unknown> = {};
  for (const provider of contextProviders) {
    try {
      const part = provider();
      if (part && typeof part === 'object') Object.assign(merged, part);
    } catch {
      // 单个页面上下文提供者异常不影响整体
    }
  }
  return merged;
}

/** 在页面 setup 中调用：注册页面上下文与动作，并在作用域销毁时自动清理 */
export function useAiPageBridge(options: AiPageBridgeOptions): void {
  if (options.context) contextProviders.push(options.context);
  const disposers = (options.actions || []).map(registerAiPageAction);
  onScopeDispose(() => {
    if (options.context) {
      const idx = contextProviders.indexOf(options.context);
      if (idx >= 0) contextProviders.splice(idx, 1);
    }
    disposers.forEach(fn => fn());
  });
}
