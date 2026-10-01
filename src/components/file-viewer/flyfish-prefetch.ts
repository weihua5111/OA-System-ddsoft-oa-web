/**
 * URL→File 预取池：打开预览弹窗/入口时抢先拉取目标文件，
 * open-file-viewer 最优先消费实现零等待渲染，其失败后 Flyfish 复用同一缓存；
 * 关闭或全部降级到 kk 时 abort 丢弃。
 */
import { getToken } from '@/store/modules/auth/shared';
import { resolvePreviewFileUrl } from './resolve-file-url';

interface PrefetchEntry {
  key: string;
  promise: Promise<File>;
  file?: File;
  abort: AbortController;
  createdAt: number;
}

const MAX_CACHE = 4;
const TTL_MS = 90_000;
/** 预取下载超时：网络挂起时主动放弃，避免占用通道拖慢降级链 */
const FETCH_TIMEOUT_MS = 15_000;
const cache = new Map<string, PrefetchEntry>();

function authHeaders(): HeadersInit {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const clientId = import.meta.env.VITE_APP_CLIENT_ID;
  if (clientId) headers.clientid = String(clientId);
  return headers;
}

function cacheKey(url: string, fileName: string): string {
  return `${resolvePreviewFileUrl(url)}::${fileName}`;
}

function prune(): void {
  const now = Date.now();
  for (const [k, e] of cache) {
    if (now - e.createdAt > TTL_MS) {
      e.abort.abort();
      cache.delete(k);
    }
  }
  while (cache.size > MAX_CACHE) {
    const oldest = cache.keys().next().value;
    // 20261001-chenweihua: 空 Map 时 keys().next().value 为 undefined，改用 === 通过 no-eq-null/eqeqeq
    if (oldest === undefined) break;
    const e = cache.get(oldest);
    e?.abort.abort();
    cache.delete(oldest);
  }
}

export function startFlyfishPrefetch(url: string, fileName: string): void {
  if (typeof window === 'undefined') return;
  const href = resolvePreviewFileUrl(url);
  if (!href || !fileName) return;

  prune();
  const key = cacheKey(url, fileName);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.createdAt < TTL_MS) return;

  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), FETCH_TIMEOUT_MS);
  const promise = (async () => {
    try {
      const res = await fetch(href, {
        method: 'GET',
        headers: authHeaders(),
        credentials: 'include',
        signal: abort.signal
      });
      if (!res.ok) throw new Error(`下载失败 HTTP ${res.status}`);
      const blob = await res.blob();
      const contentType = (res.headers.get('content-type') || blob.type || '').toLowerCase();
      if (contentType.includes('text/html') && blob.size < 4096) {
        throw new Error('文件下载失败（可能未登录或无权限）');
      }
      const file = new File([blob], fileName || 'preview.bin', {
        type: blob.type || 'application/octet-stream'
      });
      const cur = cache.get(key);
      if (cur) cur.file = file;
      return file;
    } finally {
      clearTimeout(timer);
    }
  })().catch(err => {
    cache.delete(key);
    throw err;
  });

  cache.set(key, { key, promise, abort, createdAt: Date.now() });
}

/** 取预取结果（进行中则 await）；无则 null。命中即消费并删除缓存条目 */
export async function takeFlyfishPrefetch(url: string, fileName: string): Promise<File | null> {
  const key = cacheKey(url, fileName);
  const hit = cache.get(key);
  if (!hit) return null;
  try {
    const file = hit.file || (await hit.promise);
    cache.delete(key);
    return file;
  } catch {
    cache.delete(key);
    return null;
  }
}

/** 关闭/切换（open-file-viewer 与 Flyfish 均不再展示）时取消预取下载，省带宽 */
export function cancelFlyfishPrefetch(url?: string, fileName?: string): void {
  if (url && fileName) {
    const key = cacheKey(url, fileName);
    const hit = cache.get(key);
    if (hit) {
      hit.abort.abort();
      cache.delete(key);
    }
    return;
  }
  for (const e of cache.values()) e.abort.abort();
  cache.clear();
}
