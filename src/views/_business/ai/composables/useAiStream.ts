/**
 * AI 流式会话状态机。20261221-chenweihua：模型调试台、智能体调试、员工助手共用同一套帧处理，
 * 避免三个页面各写一遍 delta/reasoning/tool/approval/usage 的拼接逻辑。
 */
import { ref } from 'vue';
import { streamAi } from '@/service/api/ai';
import type { AiApprovalCard, AiCitation, AiStreamHandlers, AiStreamMeta, AiToolEvent } from '@/types/api/ai';
import { aiErrorText, errText } from '../shared';

export interface StreamChatItem {
  key: string;
  role: 'user' | 'assistant';
  local?: boolean;
  content: string;
  reasoning: string;
  tools: AiToolEvent[];
  citations?: AiCitation[];
  approval: AiApprovalCard | null;
  status: 'streaming' | 'done' | 'error' | 'stopped';
  error: string;
  messageId?: string;
  runId?: string;
  feedback?: string | null;
  feedbackReason?: string | null;
  promptTokens?: number;
  completionTokens?: number;
}

export interface StreamSendOptions {
  appendUser?: string;
  embedToken?: string;
  onMeta?: (meta: AiStreamMeta) => void;
  onFinished?: (item: StreamChatItem) => void;
  /** 20261225-chenweihua：把后端错误码/文案透出给调用方，便于展示「去配置大模型」等引导 */
  onError?: (error: { code: string; message: string; retryable: boolean }) => void;
}

export function useAiStream() {
  const items = ref<StreamChatItem[]>([]);
  const streaming = ref(false);
  const lastError = ref('');
  let controller: AbortController | null = null;
  let seq = 0;

  const nextKey = () => {
    seq += 1;
    return `m${Date.now()}_${seq}`;
  };
  const lastItem = () => items.value[items.value.length - 1];
  const patchLast = (patch: Partial<StreamChatItem>) => {
    const last = lastItem();
    if (last) Object.assign(last, patch);
  };

  function buildHandlers(options: StreamSendOptions): AiStreamHandlers {
    return {
      onMeta: meta => {
        patchLast({ messageId: meta.messageId, runId: meta.runId });
        options.onMeta?.(meta);
      },
      onDelta: text => {
        const last = lastItem();
        if (last) last.content += text;
      },
      onReasoning: text => {
        const last = lastItem();
        if (last) last.reasoning += text;
      },
      onTool: evt => {
        const last = lastItem();
        if (!last) return;
        if (evt.phase === 'start') {
          last.tools.push({ ...evt });
        } else {
          const target = [...last.tools].reverse().find(t => t.code === evt.code && !t.status);
          if (target) Object.assign(target, evt);
          else last.tools.push({ ...evt });
        }
      },
      onCitation: list => patchLast({ citations: list }),
      onApproval: approval => patchLast({ approval }),
      onUsage: usage => patchLast({ promptTokens: usage.promptTokens, completionTokens: usage.completionTokens }),
      onError: error => {
        const friendly = aiErrorText(error.code, error.message);
        lastError.value = friendly;
        patchLast({ status: 'error', error: friendly });
        options.onError?.(error);
      },
      onDone: () => {
        const last = lastItem();
        if (last && last.status === 'streaming') last.status = 'done';
      }
    };
  }

  async function send(path: string, body: Record<string, unknown>, options: StreamSendOptions = {}): Promise<void> {
    if (streaming.value) return;
    if (options.appendUser !== undefined) {
      items.value.push({
        key: nextKey(),
        role: 'user',
        content: options.appendUser,
        reasoning: '',
        tools: [],
        approval: null,
        status: 'done',
        error: ''
      });
    }
    items.value.push({
      key: nextKey(),
      role: 'assistant',
      content: '',
      reasoning: '',
      tools: [],
      approval: null,
      status: 'streaming',
      error: ''
    });
    streaming.value = true;
    lastError.value = '';
    controller = new AbortController();
    try {
      await streamAi({
        path,
        body,
        handlers: buildHandlers(options),
        signal: controller.signal,
        embedToken: options.embedToken
      });
      const last = lastItem();
      if (last) {
        if (last.status === 'streaming') last.status = 'done';
        options.onFinished?.(last);
      }
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === 'AbortError';
      const last = lastItem();
      if (last) {
        if (aborted) {
          if (last.status === 'streaming') last.status = 'stopped';
        } else {
          const raw = errText(e);
          last.status = 'error';
          last.error = aiErrorText('', raw);
          lastError.value = last.error;
          options.onError?.({ code: '', message: raw, retryable: false });
        }
      }
      if (!aborted) options.onFinished?.(last as StreamChatItem);
    } finally {
      streaming.value = false;
      controller = null;
    }
  }

  function stop(): void {
    controller?.abort();
  }

  function reset(): void {
    if (streaming.value) controller?.abort();
    items.value = [];
    lastError.value = '';
  }

  return { items, streaming, lastError, send, stop, reset };
}

