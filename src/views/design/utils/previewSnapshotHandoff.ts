/**
 * 2026-09-15 chenweihua：编辑器 → 预览页数据交接
 * sessionStorage 在 window.open 新标签里偶发拿不到（空/未拷贝），导致静默走 getDesignPage 旧稿。
 * 同时写 localStorage + sessionStorage；预览优先读，读完双删。
 */

const PREFIX = 'design_preview_handoff:';

export type PreviewHandoffPayload = {
  templateData: any;
  display?: 'original' | 'autoScale';
  /** 写入时间，超时丢弃防脏数据 */
  ts: number;
};

const TTL_MS = 10 * 60 * 1000;

export function writePreviewHandoff(snapshotKey: string, payload: Omit<PreviewHandoffPayload, 'ts'>) {
  const body = JSON.stringify({ ...payload, ts: Date.now() } satisfies PreviewHandoffPayload);
  const k = PREFIX + snapshotKey;
  try {
    localStorage.setItem(k, body);
  } catch (e) {
    console.warn('[previewHandoff] localStorage 写入失败', e);
  }
  try {
    sessionStorage.setItem(snapshotKey, body);
  } catch (e) {
    console.warn('[previewHandoff] sessionStorage 写入失败', e);
  }
}

export function readPreviewHandoff(snapshotKey: string): PreviewHandoffPayload | null {
  const keys = [PREFIX + snapshotKey, snapshotKey];
  const stores: Storage[] = [];
  try {
    stores.push(localStorage);
  } catch {
    /* ignore */
  }
  try {
    stores.push(sessionStorage);
  } catch {
    /* ignore */
  }

  for (const store of stores) {
    for (const k of keys) {
      try {
        const raw = store.getItem(k);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as PreviewHandoffPayload;
        if (!parsed?.templateData) continue;
        if (parsed.ts && Date.now() - parsed.ts > TTL_MS) continue;
        return parsed;
      } catch {
        /* try next */
      }
    }
  }
  return null;
}

export function clearPreviewHandoff(snapshotKey: string) {
  try {
    localStorage.removeItem(PREFIX + snapshotKey);
  } catch {
    /* ignore */
  }
  try {
    sessionStorage.removeItem(snapshotKey);
  } catch {
    /* ignore */
  }
}
