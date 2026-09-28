/**
 * SSE 解析单测。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 */
import { describe, expect, it } from 'vitest';
import { parseSseBlock, toAiStreamEvent } from './sseParse';

describe('parseSseBlock', () => {
  it('解析 stage 与 delta 事件', () => {
    const stage = parseSseBlock('event: stage\ndata: {"type":"stage","stage":"generating","message":"正在调用模型"}\n');
    expect(stage?.type).toBe('stage');
    expect(toAiStreamEvent(stage!)).toEqual({
      type: 'stage',
      stage: 'generating',
      message: '正在调用模型'
    });

    const delta = parseSseBlock('data: {"type":"delta","delta":"{"}\n');
    expect(delta?.delta).toBe('{');
    expect(toAiStreamEvent(delta!)).toEqual({ type: 'delta', delta: '{' });
  });

  it('解析 result 事件并保留嵌套 result 字段', () => {
    const block =
      'event: result\ndata: {"type":"result","stage":"done","result":{"taskType":"COPYWRITING","copyCandidates":[{"text":"OK"}]}}\n';
    const parsed = parseSseBlock(block);
    expect(parsed?.type).toBe('result');
    expect(parsed?.result).toEqual({
      taskType: 'COPYWRITING',
      copyCandidates: [{ text: 'OK' }]
    });
  });

  it('非法 JSON 返回 null 而不抛错', () => {
    expect(parseSseBlock('data: {broken json}\n')).toBeNull();
  });
});
