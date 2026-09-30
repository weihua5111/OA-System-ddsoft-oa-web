/**
 * Studio 偏好 HTTP 客户端单测（文档 35 §3.3.1 / §4.1.1）
 *
 * 覆盖：值编解码契约（JSON 文本 <-> 原始类型）、增量写编码、null 删除语义、
 * URL 组装。request 由 vi.mock 替换，不产生真实网络请求。
 *
 * 开发日期：2026-09-30
 * 作者：chenweihua
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from '@/service/request';
import { decodePreferenceValue, encodePreferenceValue, studioPreferenceHttp } from './studioPreferenceHttp';

vi.mock('@/service/request', () => ({
  request: vi.fn()
}));

const mockRequest = vi.mocked(request);

function setup(data: unknown, error: unknown = null): void {
  mockRequest.mockResolvedValueOnce({ data, error } as never);
}

function lastCall(): { url: string; method: string; data?: unknown } {
  const [arg] = mockRequest.mock.calls.at(-1) ?? [];
  return arg as { url: string; method: string; data?: unknown };
}

describe('encodePreferenceValue / decodePreferenceValue 契约', () => {
  it('字符串原样传输（已是 JSON 文本）', () => {
    expect(encodePreferenceValue('dark')).toBe('dark');
    expect(encodePreferenceValue('{"mode":"dark"}')).toBe('{"mode":"dark"}');
  });

  it('数字/布尔/对象序列化为 JSON 文本；解码还原', () => {
    expect(encodePreferenceValue(8)).toBe('8');
    expect(encodePreferenceValue(true)).toBe('true');
    expect(encodePreferenceValue({ a: 1 })).toBe('{"a":1}');
    expect(decodePreferenceValue('8')).toBe(8);
    expect(decodePreferenceValue('true')).toBe(true);
    expect(decodePreferenceValue('{"a":1}')).toEqual({ a: 1 });
  });

  it('非 JSON 文本解码回原字符串（不抛错）', () => {
    expect(decodePreferenceValue('not-json')).toBe('not-json');
    expect(decodePreferenceValue('')).toBe('');
  });
});

describe('studioPreferenceHttp.listUserPreferences', () => {
  beforeEach(() => mockRequest.mockReset());

  it('GET 用户偏好接口并按 JSON 文本解码', async () => {
    setup({ theme: '"dark"', gridSize: '8' });
    const map = await studioPreferenceHttp.listUserPreferences();
    expect(lastCall().url).toBe('/studio/preference/user');
    expect(lastCall().method).toBe('get');
    expect(map).toEqual({ theme: 'dark', gridSize: 8 });
  });

  it('请求失败时向上抛错，由调用方降级', async () => {
    setup(null, new Error('network down'));
    await expect(studioPreferenceHttp.listUserPreferences()).rejects.toThrow('network down');
  });
});

describe('studioPreferenceHttp.batchSaveUserPreferences', () => {
  beforeEach(() => mockRequest.mockReset());

  it('POST 增量写：非字符串值统一编码为 JSON 文本', async () => {
    setup(null);
    await studioPreferenceHttp.batchSaveUserPreferences({ theme: 'dark', gridSize: 8, snapToGuide: false });
    const call = lastCall();
    expect(call.url).toBe('/studio/preference/user');
    expect(call.method).toBe('post');
    expect(call.data).toEqual({ theme: 'dark', gridSize: '8', snapToGuide: 'false' });
  });

  it('值为 null/undefined 时保留 null 表达删除语义', async () => {
    setup(null);
    await studioPreferenceHttp.batchSaveUserPreferences({ theme: null, zoom: undefined, keep: 'x' });
    expect(lastCall().data).toEqual({ theme: null, zoom: null, keep: 'x' });
  });
});

describe('studioPreferenceHttp.deleteUserPreference', () => {
  beforeEach(() => mockRequest.mockReset());

  it('DELETE 并对 key 做 URL 编码', async () => {
    setup(null);
    await studioPreferenceHttp.deleteUserPreference('theme mode');
    expect(lastCall().url).toBe('/studio/preference/user/theme%20mode');
    expect(lastCall().method).toBe('delete');
  });
});

describe('studioPreferenceHttp 项目偏好', () => {
  beforeEach(() => mockRequest.mockReset());

  it('GET 项目偏好：projectId 进路径', async () => {
    setup({ gridSize: '12' });
    const map = await studioPreferenceHttp.listProjectPreferences('9001');
    expect(lastCall().url).toBe('/studio/preference/project/9001');
    expect(map).toEqual({ gridSize: 12 });
  });

  it('POST 项目偏好：编码后随 URL 一并发送', async () => {
    setup(null);
    await studioPreferenceHttp.batchSaveProjectPreferences('9001', { gridSize: 12 });
    const call = lastCall();
    expect(call.url).toBe('/studio/preference/project/9001');
    expect(call.method).toBe('post');
    expect(call.data).toEqual({ gridSize: '12' });
  });
});
