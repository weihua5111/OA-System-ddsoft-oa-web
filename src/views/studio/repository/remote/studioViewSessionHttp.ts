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

const BASE = '/studio';
const WRITE_HEADERS = { repeatSubmit: false, 'Cache-Control': 'no-cache' } as const;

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
        headers: WRITE_HEADERS,
        data: { x: view.x, y: view.y, zoom: view.zoom }
      })
    );
  }
};
