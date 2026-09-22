/**
 * 本地草稿模式：后端不可达时切换至 localStudioRepository（P1-T27-08 / §7.16 18.14）。
 *
 * 会话级开关（sessionStorage），刷新同标签页保持；不落盘成永久偏好。
 * 401/403 不自动降级（须先登录）。
 *
 * 20260923-chenweihua
 * 依赖：vue（模式 ref 供 UI 响应）
 * 被依赖：repository/index、useDocumentSession、index.vue、editor
 */

import { readonly, ref } from 'vue';

export type StudioStorageMode = 'remote' | 'local';

const SESSION_KEY = 'studio.localDraft.active';

/** 响应式模式；UI 横幅 / 状态栏订阅它 */
const modeRef = ref<StudioStorageMode>('remote');

export const studioStorageMode = readonly(modeRef);

function readSession(): boolean {
  try {
    return globalThis.sessionStorage?.getItem(SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function writeSession(on: boolean): void {
  try {
    if (on) globalThis.sessionStorage?.setItem(SESSION_KEY, '1');
    else globalThis.sessionStorage?.removeItem(SESSION_KEY);
  } catch {
    /* 隐私模式等：忽略 */
  }
}

/** 模块加载时恢复本标签页模式 */
export function hydrateLocalDraftMode(): void {
  modeRef.value = readSession() ? 'local' : 'remote';
}

hydrateLocalDraftMode();

export function getStudioStorageMode(): StudioStorageMode {
  return modeRef.value;
}

export function isLocalDraftMode(): boolean {
  return modeRef.value === 'local';
}

/** 进入本地草稿；幂等 */
export function enterLocalDraftMode(): void {
  modeRef.value = 'local';
  writeSession(true);
}

/** 退出本地草稿（回到 HTTP）；幂等 */
export function exitLocalDraftMode(): void {
  modeRef.value = 'remote';
  writeSession(false);
}

export const LOCAL_DRAFT_BANNER =
  '当前为本地草稿模式：改动仅保存在本机浏览器，恢复服务后请重新打开在线项目';

/**
 * 可降级为本地的传输/服务端故障。
 * 401/403 与明确鉴权文案不降级。
 */
export function isRetriableBackendError(error: unknown): boolean {
  if (error == null) return false;

  if (typeof error === 'object') {
    const err = error as {
      response?: { status?: number };
      code?: string | number;
      message?: string;
    };
    const status = err.response?.status;
    if (status === 401 || status === 403) return false;
    if (status === 404 || status === 408) return true;
    if (typeof status === 'number' && status >= 500) return true;

    const code = String(err.code ?? '');
    if (
      code === 'ERR_NETWORK' ||
      code === 'ECONNABORTED' ||
      code === 'ETIMEDOUT' ||
      code === 'ECONNREFUSED'
    ) {
      return true;
    }

    if (status == null) {
      const msg = String(err.message ?? '').toLowerCase();
      if (msg.includes('unauthorized') || msg.includes('forbidden')) return false;
      if (
        msg.includes('network') ||
        msg.includes('timeout') ||
        msg.includes('failed to fetch') ||
        msg.includes('networkerror')
      ) {
        return true;
      }
      // 无 HTTP 响应的 Axios/请求层错误 → 传输失败
      if (err.message || err.code) return true;
    }
    return false;
  }

  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('unauthorized') || msg.includes('forbidden') || msg.includes('401')) return false;
    return (
      msg.includes('network') ||
      msg.includes('timeout') ||
      msg.includes('failed to fetch') ||
      msg.length > 0
    );
  }

  return false;
}

/** 单测重置 */
export function resetLocalDraftModeForTest(): void {
  modeRef.value = 'remote';
  writeSession(false);
}
