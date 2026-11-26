/**
 * appfa（移动端）后台兼容层 API —— 对接 oa-service flowengine-appfa-compat（/fa 前缀）。
 *
 * 为什么不走 src/service/request 的 axios：compat 返回体是旧 srjeeping Result 口径
 * （{code:"0"字符串, message, data}），不是 oa-service 原生 R（code:200）；
 * 全局 transform/logoutCodes 拦截按 R 语义判，套在 FaResult 上会误判登出/吞错误。
 * 这里用 fetch 直连并自行判 code==='0'，与 trunk（Vue2 旧后台同名接口）的判断写法 1:1。
 *
 * dev：/dev-api/fa/** 经 vite 主代理 rewrite 掉 /dev-api → http://localhost:8083/fa/**
 * prod：Nginx 把 /prod-api 反代到后端根 → /prod-api/fa/** 同源直达。
 */
import { getAuthorization } from '@/service/request/shared';
import { assertUploadableFile } from '@/utils/upload-guard';

const API_BASE = import.meta.env.VITE_APP_BASE_API || '/dev-api';

/** compat FaResult 形态 */
export interface FaResult<T = unknown> {
  success?: boolean;
  code: string;
  message?: string;
  data?: T;
}

async function faRequest<T>(path: string, init?: RequestInit): Promise<FaResult<T>> {
  const authorization = getAuthorization();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined)
  };
  // compat 走 sa-token：getAuthorization() 已带 Bearer 前缀（与 axios 主拦截器同口径）
  if (authorization) {
    headers.Authorization = authorization;
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = (await res.json()) as FaResult<T>;
  return json;
}

// ========== TabBar 图标配置（configuration_info_appicon，appfa 底部导航） ==========

export interface AppIconItem {
  id?: string;
  name: string;
  title?: string;
  url: string;
  type: string;
  isCheck: string | boolean;
  icon?: string;
  selectIcon?: string;
  isFixed?: string;
  sort?: number;
}

/** 查 TabBar 配置列表（读端与 appfa findAppIcon 同接口同表） */
export async function fetchFindAppIcon(): Promise<AppIconItem[]> {
  const res = await faRequest<AppIconItem[]>('/fa/admin/config/findAppIcon', { method: 'POST', body: JSON.stringify({}) });
  if (!(res.code === '0' || res.success === true)) {
    throw new Error(res.message || '加载TabBar配置失败');
  }
  return res.data ?? [];
}

/** 保存 TabBar 配置（整表逐条 upsert，1:1 旧 saveAppIcon 语义） */
export async function fetchSaveAppIcon(list: AppIconItem[]): Promise<void> {
  const res = await faRequest('/fa/admin/config/saveAppIcon', { method: 'POST', body: JSON.stringify(list) });
  if (!(res.code === '0' || res.success === true)) {
    throw new Error(res.message || '保存失败');
  }
}

/** 删除单个 TabBar 配置（物理删，1:1 旧 deleteAppIcon） */
export async function fetchDeleteAppIcon(id: string): Promise<void> {
  const res = await faRequest(`/fa/admin/config/deleteAppIcon?id=${encodeURIComponent(id)}`, { method: 'GET' });
  if (!(res.code === '0' || res.success === true)) {
    throw new Error(res.message || '删除失败');
  }
}

/**
 * 上传 TabBar 图标（旧后台 FileUploadServer 口径：direName=tabbar，
 * 落 userfiles/tabbar/{yyyy-MM}/uuid.png，返回相对路径 /userfiles/...）。
 * 返回可直接回填 item.icon 的相对路径。
 */
export async function uploadTabBarIcon(file: File): Promise<{ url: string; fileName: string; fileSize: number }> {
  // 20261126-chenweihua：fetch 直传旧后台同样拦截可执行文件
  assertUploadableFile(file);
  const fd = new FormData();
  fd.append('file', file);
  fd.append('direName', 'tabbar');
  const authorization = getAuthorization();
  const headers: Record<string, string> = {};
  if (authorization) {
    headers.Authorization = authorization;
  }
  // multipart 不手动设 Content-Type，浏览器自动带 boundary
  const res = await fetch(`${API_BASE}/fa/admin/FileUploadServer/uploadFile`, {
    method: 'POST',
    body: fd,
    headers
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const data = (await res.json()) as FaResult<{ url?: string; relativeUrl?: string; fileName?: string; fileSize?: number }>;
  if (!(data.code === '0' || data.success === true) || !data.data) {
    throw new Error(data.message || '上传失败');
  }
  const url = data.data.relativeUrl || data.data.url || '';
  return { url, fileName: data.data.fileName || file.name, fileSize: data.data.fileSize || file.size };
}

/**
 * 把后端返回的 userfiles 相对路径解析成浏览器可访 URL。
 * dev：/userfiles/** 由 vite 静态代理直达后端映射；prod：Nginx 需同样透传（与 appfa 约定一致）。
 * 纯文件名（home.png 之类本地兜底）原样返回，由页面决定回落 /static/tabbar。
 */
export function resolveAppIconUrl(path: string | undefined | null): string {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  if (path.startsWith('/userfiles') || path.startsWith('/fa/userfiles')) return path;
  if (path.includes('/')) return `/${path.replace(/^\/+/, '')}`;
  return path;
}
