/**
 * Studio AI SSE 事件块解析。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 */

import type { AiStreamEvent } from './types';

export interface ParsedSsePayload {
  type: string;
  stage?: string;
  message?: string;
  delta?: string;
  result?: unknown;
  draftId?: string;
  preview?: unknown;
}

/** 解析单个 SSE 块（event + data 行） */
export function parseSseBlock(block: string, fallbackEvent = 'message'): ParsedSsePayload | null {
  const lines = block.split(/\r?\n/);
  let eventName = fallbackEvent;
  const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith('event:')) eventName = line.slice(6).trim();
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
  }
  if (dataLines.length === 0) return null;
  try {
    const payload = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
    const type = String(payload.type ?? eventName);
    return {
      type,
      stage: payload.stage !== undefined && payload.stage !== null ? String(payload.stage) : undefined,
      message: payload.message !== undefined && payload.message !== null ? String(payload.message) : undefined,
      delta: payload.delta !== undefined && payload.delta !== null ? String(payload.delta) : undefined,
      result: payload.result ?? payload,
      draftId: payload.draftId !== undefined && payload.draftId !== null ? String(payload.draftId) : undefined,
      preview: payload.preview
    };
  } catch {
    return null;
  }
}

/** 将解析后的 payload 转为 UI 层 AiStreamEvent */
export function toAiStreamEvent(payload: ParsedSsePayload): AiStreamEvent | null {
  if (payload.type === 'stage') {
    return { type: 'stage', stage: payload.stage ?? '', message: payload.message ?? '' };
  }
  if (payload.type === 'delta') {
    return { type: 'delta', delta: payload.delta ?? '' };
  }
  if (payload.type === 'draft' && payload.draftId) {
    return { type: 'draft', draftId: payload.draftId, preview: payload.preview ?? null };
  }
  if (payload.type === 'error') {
    return { type: 'error', message: payload.message ?? 'AI 生成失败' };
  }
  return null;
}
