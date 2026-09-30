/**
 * Studio 偏好 HTTP 客户端（文档 35 §3.3.1 / §3.3.2 / §4.1.1）
 *
 * 用户偏好按当前登录用户隔离（/preference/user），后端从登录态取 userId；
 * 项目偏好按项目共享（/preference/project/{projectId}）。
 * 值存取约定：后端统一以 JSON 文本落库（文档 35 §3.1.1 preference_value），
 * 本客户端负责写入前 stringify、读取时 parse，调用方始终面对原始类型。
 * 批量写为增量语义：只覆盖请求体内出现的键；值为 null 表示删除该键。
 *
 * 开发日期：2026-09-30
 * 作者：chenweihua
 */

import { request } from '@/service/request';

const BASE = '/studio';
const WRITE_HEADERS = { repeatSubmit: false, 'Cache-Control': 'no-cache' } as const;

/** 后端 R 包装由 request 拦截器解开，此处只解 { data, error } 扁平结果 */
async function unwrap<T>(result: Promise<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await result;
  if (error) throw error;
  return data as T;
}

/** 写入前编码：已经是字符串的原样传输（即 JSON 文本），其余类型统一 JSON 序列化 */
export function encodePreferenceValue(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/** 读取后解码：优先按 JSON 还原（数字/布尔/对象），解析失败按原字符串返回 */
export function decodePreferenceValue(raw: string): unknown {
  if (raw === '') return '';
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export const studioPreferenceHttp = {
  /** 批量读取当前用户全部偏好，返回 键 -> 原始类型值 */
  async listUserPreferences(): Promise<Record<string, unknown>> {
    const raw = await unwrap<Record<string, unknown>>(request({ url: `${BASE}/preference/user`, method: 'get' }));
    return decodeAll(raw);
  },

  /** 批量写入当前用户偏好（增量覆盖；值为 null 时删除该键） */
  async batchSaveUserPreferences(prefs: Record<string, unknown>): Promise<void> {
    await unwrap<unknown>(
      request({
        url: `${BASE}/preference/user`,
        method: 'post',
        headers: WRITE_HEADERS,
        data: encodeAll(prefs)
      })
    );
  },

  /** 删除单条用户偏好（恢复默认值） */
  async deleteUserPreference(key: string): Promise<void> {
    await unwrap<unknown>(
      request({
        url: `${BASE}/preference/user/${encodeURIComponent(key)}`,
        method: 'delete',
        headers: WRITE_HEADERS
      })
    );
  },

  /** 批量读取项目级偏好，返回 键 -> 原始类型值 */
  async listProjectPreferences(projectId: string): Promise<Record<string, unknown>> {
    const raw = await unwrap<Record<string, unknown>>(
      request({ url: `${BASE}/preference/project/${encodeURIComponent(projectId)}`, method: 'get' })
    );
    return decodeAll(raw);
  },

  /** 批量写入项目级偏好（增量覆盖；值为 null 时删除该键） */
  async batchSaveProjectPreferences(projectId: string, prefs: Record<string, unknown>): Promise<void> {
    await unwrap<unknown>(
      request({
        url: `${BASE}/preference/project/${encodeURIComponent(projectId)}`,
        method: 'post',
        headers: WRITE_HEADERS,
        data: encodeAll(prefs)
      })
    );
  }
};

/** 读取侧：后端返回的每个值都是文本，解码回原始类型 */
function decodeAll(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    out[key] = typeof value === 'string' ? decodePreferenceValue(value) : value;
  }
  return out;
}

/** 写入侧：原始类型统一编码为 JSON 文本；null/undefined 原样保留以表达删除语义 */
function encodeAll(prefs: Record<string, unknown>): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(prefs)) {
    out[key] = value === null || value === undefined ? null : encodePreferenceValue(value);
  }
  return out;
}
