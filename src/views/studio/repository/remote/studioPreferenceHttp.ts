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
import { STUDIO_REQUEST_KEY_HEADER, newStudioRequestKey, studioWriteHeaders } from './studioWriteHeaders';

const BASE = '/studio';

/** 后端 R 包装由 request 拦截器解开，此处只解 { data, error } 扁平结果 */
async function unwrap<T>(result: Promise<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await result;
  if (error) throw error;
  return data as T;
}

/**
 * 20261012-chenweihua：读取侧并发合并（single-flight）的复用窗口（毫秒）。
 *
 * 编辑器首屏四处调用只读两份数据：用户偏好被 prefs.syncPreferences 与
 * document.loadRemoteTokenMode 各拉一次（后者只为读 tokenMode 一个字段），
 * 项目偏好被 share/roster 与 lastLocation 各拉一次。而 /preference/user 是全站
 * 最慢的接口（实测均值 62ms / 峰值 743ms），重复拉取等于首屏等待翻倍。
 *
 * 窗口只需覆盖「启动期这一簇调用」，取 5s；写/删立即失效，读不到写入前的旧值。
 * 不用「只合并 in-flight、settle 即清」的严格版：两处调用虽在同一毫秒发出，
 * 但一旦后端变慢到让第一请求先 settle，严格版就会漏合并，窗口版仍能兜住。
 */
const READ_FLIGHT_TTL_MS = 5_000;

/** 读取合并条目：同一 key 在窗口内复用同一个 Promise */
interface ReadFlight {
  promise: Promise<unknown>;
  expireAt: number;
}

const readFlights = new Map<string, ReadFlight>();

/**
 * 读取合并：窗口内同一 key 复用同一个 Promise，只发一次请求。
 *
 * 失败立即清除该条目 —— 缓存一个 rejected Promise 会让窗口内所有调用一起拿不到数据，
 * 把一次网络抖动放大成整段启动期的偏好失效。清除时比对 promise 引用，避免误删
 * 后继调用已重建的新条目。
 */
function mergeRead<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = readFlights.get(key);
  if (hit) {
    if (hit.expireAt > now) return hit.promise as Promise<T>;
    // 过期条目就地清理，避免 Map 随访问过的项目数无限增长
    readFlights.delete(key);
  }
  const promise = loader().catch((error: unknown) => {
    if (readFlights.get(key)?.promise === promise) readFlights.delete(key);
    throw error;
  });
  readFlights.set(key, { promise, expireAt: now + READ_FLIGHT_TTL_MS });
  return promise;
}

/** 写/删成功后失效对应读取条目，保证下次读取拿最新值（否则会读到写入前的旧值） */
function invalidateRead(...keys: string[]): void {
  for (const key of keys) readFlights.delete(key);
}

/** 仅测试用：重置读取合并状态，避免用例间串味（与 prefs.resetPreferenceSyncForTest 同套路） */
export function resetPreferenceReadFlightForTest(): void {
  readFlights.clear();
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
    return mergeRead('user', async () => {
      const raw = await unwrap<Record<string, unknown>>(request({ url: `${BASE}/preference/user`, method: 'get' }));
      return decodeAll(raw);
    });
  },

  /** 批量写入当前用户偏好（增量覆盖；值为 null 时删除该键） */
  async batchSaveUserPreferences(prefs: Record<string, unknown>): Promise<void> {
    await unwrap<unknown>(
      request({
        url: `${BASE}/preference/user`,
        method: 'post',
        headers: studioWriteHeaders(),
        data: encodeAll(prefs)
      })
    );
    invalidateRead('user');
  },

  /** 删除单条用户偏好（恢复默认值） */
  async deleteUserPreference(key: string): Promise<void> {
    await unwrap<unknown>(
      request({
        url: `${BASE}/preference/user/${encodeURIComponent(key)}`,
        method: 'delete',
        headers: studioWriteHeaders()
      })
    );
    invalidateRead('user');
  },

  /** 批量读取项目级偏好，返回 键 -> 原始类型值 */
  async listProjectPreferences(projectId: string): Promise<Record<string, unknown>> {
    return mergeRead(`project:${projectId}`, async () => {
      const raw = await unwrap<Record<string, unknown>>(
        request({ url: `${BASE}/preference/project/${encodeURIComponent(projectId)}`, method: 'get' })
      );
      return decodeAll(raw);
    });
  },

  /** 批量写入项目级偏好（增量覆盖；值为 null 时删除该键） */
  async batchSaveProjectPreferences(projectId: string, prefs: Record<string, unknown>): Promise<void> {
    await unwrap<unknown>(
      request({
        url: `${BASE}/preference/project/${encodeURIComponent(projectId)}`,
        method: 'post',
        headers: studioWriteHeaders(),
        data: encodeAll(prefs)
      })
    );
    invalidateRead(`project:${projectId}`);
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
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      [STUDIO_REQUEST_KEY_HEADER]: newStudioRequestKey()
    };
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
