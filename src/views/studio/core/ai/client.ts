/**
 * Studio AI 生成客户端：remote HTTP + SSE 解析 + 结果校验。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 * 20261228-chenweihua STUDIO-FE-06：streamAiGenerate 为模型生成调用（v1 SSE），工作台仅用于 COPYWRITING
 * 且不传 pageId（后端不走 createDraft、不落库）；所有页面/草稿/文案写入仍必须经 /action/invoke。
 */

import { fetchStudioAiModels, postStudioAiGenerateStream } from '../../repository/remote/studioAiHttp';
import { parseSseBlock, toAiStreamEvent } from './sseParse';
import { validateAiGenerationResult } from './validate';
import type { AiGenerateRequest, AiGenerationResult, AiProviderSummary, AiStreamEvent, AiTaskType } from './types';

/** 拉取当前可用模型摘要（无密钥） */
export async function fetchAiModels(): Promise<AiProviderSummary[]> {
  return fetchStudioAiModels();
}

/**
 * 发起 SSE 生成。返回 abort 与 done；调用方负责在组件卸载时 abort。
 */
export function streamAiGenerate(
  body: AiGenerateRequest,
  onEvent: (event: AiStreamEvent) => void
): { abort: () => void; done: Promise<AiGenerationResult | null> } {
  const controller = new AbortController();
  const done = (async () => {
    const response = await postStudioAiGenerateStream(body, controller.signal);
    const reader = response.body!.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finalResult: AiGenerationResult | null = null;
    let eventName = 'message';

    const flushBlock = (block: string) => {
      const payload = parseSseBlock(block, eventName);
      if (!payload) return;
      eventName = payload.type || eventName;

      if (payload.type === 'result') {
        const task = body.taskType as AiTaskType;
        const result = validateAiGenerationResult(payload.result, task);
        finalResult = result;
        onEvent({ type: 'result', result });
        return;
      }

      const event = toAiStreamEvent(payload);
      if (event) onEvent(event);
      eventName = 'message';
    };

    // SSE 流必须逐块读取，无法在循环外批量 await
    while (true) {
      // eslint-disable-next-line no-await-in-loop
      const { done: eof, value } = await reader.read();
      buffer += decoder.decode(value || new Uint8Array(), { stream: !eof });
      let sep: number;
      while ((sep = buffer.search(/\r?\n\r?\n/)) >= 0) {
        const block = buffer.slice(0, sep);
        buffer = buffer.slice(sep).replace(/^\r?\n\r?\n/, '');
        if (block.trim()) flushBlock(block);
      }
      if (eof) break;
    }
    if (buffer.trim()) flushBlock(buffer);
    return finalResult;
  })();

  return {
    abort: () => controller.abort(),
    done
  };
}
