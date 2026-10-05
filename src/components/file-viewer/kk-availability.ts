/**
 * kk 可用性：只问后台，不直连 kk 探活。
 * 后台启动时已检查并缓存；前端登录后同步一次即可。
 * kk 未启动 → 整会话跳过 kk 后备通道（open-file-viewer/Flyfish 失败后直接落下载）。
 */
import { fetchKkPreviewStatus } from '@/service/api/filemanager';
import { getToken } from '@/store/modules/auth/shared';
import { applyBackendPreviewMaxFileSize } from './preview-limits';

/** bad 时长缓存，避免「老是监测」；ok 也缓存一段时间 */
const TTL_OK_MS = 10 * 60_000;
const TTL_BAD_MS = 30 * 60_000;

type Status = 'unknown' | 'ok' | 'bad';

let status: Status = 'unknown';
let expireAt = 0;
let serverUrl = '';
let syncing: Promise<boolean> | null = null;
let syncedOnce = false;

export function getKkServerBaseUrl(): string {
  return serverUrl || String(import.meta.env.VITE_KKFILEVIEW_SERVER_URL || 'http://localhost:8012').replace(/\/$/, '');
}

/** 同步完成前偏保守：未知时仍允许尝试 kk（有 fileId 时以后端 preview 为准） */
export function isKkLikelyAvailable(): boolean {
  if (status === 'bad' && Date.now() < expireAt) return false;
  if (status === 'ok' && Date.now() < expireAt) return true;
  // 已明确同步过且过期：仍沿用上次结论，直到下次 sync（不主动狂探）
  if (syncedOnce && status === 'bad') return false;
  if (syncedOnce && status === 'ok') return true;
  return true;
}

export function markKkUnavailable(ttlMs = TTL_BAD_MS): void {
  status = 'bad';
  expireAt = Date.now() + ttlMs;
  syncedOnce = true;
}

export function markKkAvailable(ttlMs = TTL_OK_MS): void {
  status = 'ok';
  expireAt = Date.now() + ttlMs;
  syncedOnce = true;
}

/**
 * 从后台拉取 kk 状态（唯一探活入口）。
 * force=false 时：已同步且未过期则直接返回缓存。
 * 只在用户登录后才调用接口。
 */
export async function syncKkStatusFromBackend(force = false): Promise<boolean> {
  if (!force && syncedOnce && Date.now() < expireAt) {
    return status === 'ok';
  }
  if (syncing) return syncing;

  // 检查用户是否登录：必须读内存令牌
  // 20261005-修复登录页无限自刷：令牌内存化后 localStorage 不再被写入，旧的
  // localStorage.getItem('token') 只会读到改造前的残留值 —— 有残留就误判为已登录，
  // 在未登录/登录页上照旧发请求，拿 401 后被 onError 硬刷新到 /login，形成刷新死循环；
  // 没有残留则永远不同步。两种情况都错，统一改用内存真源 getToken()。
  const token = getToken();
  if (!token) {
    // 未登录时，标记为不可用，但不尝试调用接口
    syncedOnce = true;
    expireAt = Date.now() + 15_000;
    return false;
  }

  syncing = (async () => {
    try {
      const res: any = await fetchKkPreviewStatus();
      const data = res?.data ?? res;
      const enabled = data?.enabled !== false && data?.enabled !== 'false';
      const available = Boolean(data?.available);
      if (data?.serverUrl) {
        serverUrl = String(data.serverUrl).replace(/\/$/, '');
      }
      if (data?.maxFileSize !== null && data?.maxFileSize !== undefined) {
        applyBackendPreviewMaxFileSize(data.maxFileSize);
      }

      if (!enabled || !available) {
        markKkUnavailable();
        return false;
      }
      markKkAvailable();
      return true;
    } catch {
      // 状态接口失败：短退避，避免每次打开狂打；不臆测 kk 已挂
      syncedOnce = true;
      expireAt = Date.now() + 15_000;
      return status !== 'bad';
    } finally {
      syncing = null;
    }
  })();

  return syncing;
}

/** @deprecated 使用 syncKkStatusFromBackend；保留别名避免旧调用 */
export const ensureKkAvailability = syncKkStatusFromBackend;

/** 仅在后台确认 kk 可用时做 DNS 预热 */
export function preconnectKkServer(): void {
  if (typeof document === 'undefined') return;
  if (!isKkLikelyAvailable() || status === 'bad') return;

  const base = getKkServerBaseUrl();
  if (!base || !/^https?:/i.test(base)) return;
  if (document.querySelector(`link[data-kk-preconnect="${base}"]`)) return;

  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = base;
  link.crossOrigin = 'anonymous';
  link.setAttribute('data-kk-preconnect', base);
  document.head.appendChild(link);

  const dns = document.createElement('link');
  dns.rel = 'dns-prefetch';
  dns.href = base;
  document.head.appendChild(dns);
}
