/**
 * Studio 视口会话 HTTP 客户端（文档 35 §3.3.3 / §4.1.2）
 *
 * 视口按 用户 x 项目 x 页面 三维定位（studio_view_session 表）：
 * 读取时后端无记录会返回默认原点 (0, 0) + 缩放 1，与前端默认视口一致；
 * 写入由前端在平移/缩放停止后防抖调用（文档 35 §6.1），避免高频写库。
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

export interface StudioViewSession {
  x: number;
  y: number;
  zoom: number;
}

/** 后端 x/y/zoom 可能是数值或数字字符串，统一归一为有限数字，非法值回退默认 */
function toNumber(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export const studioViewSessionHttp = {
  /** 读取当前用户在指定项目页的视口；无记录或后端无数据时返回 null，由调用方兜底 */
  async getViewSession(projectId: string, pageId: string): Promise<StudioViewSession | null> {
    const raw = await unwrap<Record<string, unknown> | null>(
      request({
        url: `${BASE}/view-session/${encodeURIComponent(projectId)}/${encodeURIComponent(pageId)}`,
        method: 'get'
      })
    );
    if (raw === null || raw === undefined) return null;
    return {
      x: toNumber(raw.x, 0),
      y: toNumber(raw.y, 0),
      zoom: toNumber(raw.zoom, 1)
    };
  },

  /** 保存当前用户在某项目某页的视口（前端防抖调用，写入即覆盖） */
  async saveViewSession(projectId: string, pageId: string, view: StudioViewSession): Promise<void> {
    await unwrap<unknown>(
      request({
        url: `${BASE}/view-session/${encodeURIComponent(projectId)}/${encodeURIComponent(pageId)}`,
        method: 'put',
        headers: studioWriteHeaders(),
        data: { x: view.x, y: view.y, zoom: view.zoom }
      })
    );
  },

  /**
   * 页面卸载阶段的视口补发（文档 35 §7：后台通时数据读写全部走后台）。
   *
   * 后台通时视口不落 localStorage，防抖窗口（500ms）内关闭/刷新页面会让
   * 最后一批待发视口丢在内存里。pagehide 时用 keepalive fetch 直达后台：
   * 浏览器保证请求在页面销毁后仍发出，且 keepalive 可携带 Authorization 头
   * （sendBeacon 做不到，故不用；鉴权与本项目其他请求一致走 Bearer token）。
   *
   * 只补发防抖窗口内的待发载荷；后台不可达时静默 —— 视口同时随文档自动保存
   * （page.view 已 markStruct），文档侧卸载 flush 是另一路保险。
   * 2026-10-01 chenweihua
   */
  flushViewSessionOnUnload(projectId: string, pageId: string, view: StudioViewSession): void {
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
    void fetch(`${baseURL}${BASE}/view-session/${encodeURIComponent(projectId)}/${encodeURIComponent(pageId)}`, {
      method: 'put',
      headers,
      keepalive: true,
      body: JSON.stringify({ x: view.x, y: view.y, zoom: view.zoom })
    }).catch(() => {});
  }
};
