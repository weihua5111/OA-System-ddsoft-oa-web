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
import { getAuthorization } from '@/service/request/shared';
import { getServiceBaseURL } from '@/utils/service';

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
  },

  /**
   * 页面卸载阶段的待发载荷补发（文档 35 §7：后台通时数据读写全部走后台）。
   *
   * 后台通时变更不落 localStorage 草稿，防抖窗口（500ms）内关闭/刷新页面
   * 会让最后一批写进后台的变更丢失。pagehide 时用 keepalive fetch 直达后台：
   * 浏览器保证该请求在页面销毁后仍会发出，且 keepalive 请求可携带自定义
   * 请求头（Authorization 等），这是 sendBeacon 做不到的 —— 本项目鉴权走
   * Bearer token 头，sendBeacon 无法携带，故不用。
   *
   * 只补发防抖窗口内的待发载荷；后台不可达时静默（草稿已在离线模式落盘）。
   * 2026-10-01 chenweihua
   */
  flushUserPreferencesOnUnload(prefs: Record<string, unknown>): void {
    const isHttpProxy = import.meta.env.DEV && import.meta.env.VITE_HTTP_PROXY === 'Y';
    const { baseURL } = getServiceBaseURL(import.meta.env, isHttpProxy);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const authorization = getAuthorization();
    if (authorization) {
      headers.Authorization = authorization;
    }
    headers.clientid = import.meta.env.VITE_APP_CLIENT_ID;
    // keepalive 请求浏览器不等待响应，失败也不影响页面关闭流程，静默即可
    void fetch(`${baseURL}${BASE}/preference/user`, {
      method: 'post',
      headers,
      keepalive: true,
      body: JSON.stringify(encodeAll(prefs))
    }).catch(() => {});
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
