/**
 * IM 会话/消息持久化（IndexedDB）
 * 大消息体走 IDB；localStorage 只留轻量 meta，避免 QuotaExceeded。
 */
const DB_NAME = 'fe-im-persist';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
const SNAPSHOT_KEY = 'flowengine_im_state';

export interface ImPersistSnapshot {
  id: string;
  messageList: unknown[];
  groupChatList: unknown[];
  selectMsgIndex: string | null;
  selectMsgType: string | null;
  tabValue: string;
  savedAt: number;
  /**
   * 20261204-chenweihua：快照所属登录用户。
   * 持久化是「按浏览器」而非「按账号」，同一浏览器切换账号后，
   * 旧账号的会话与 message.mine 会被当成本账号的数据 —— 既串号又导致气泡左右全反。
   */
  ownerUserId?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error || new Error('open IndexedDB failed'));
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
}

export async function persistIdbPut(snapshot: Omit<ImPersistSnapshot, 'id'>): Promise<void> {
  try {
    const db = await openDb();
    const record: ImPersistSnapshot = { id: SNAPSHOT_KEY, ...snapshot };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // 隐私模式 / 配额失败时静默，由调用方保留 localStorage 兜底
  }
}

export async function persistIdbGet(): Promise<ImPersistSnapshot | null> {
  try {
    const db = await openDb();
    const row = await new Promise<ImPersistSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SNAPSHOT_KEY);
      req.onsuccess = () => resolve((req.result as ImPersistSnapshot) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return row;
  } catch {
    return null;
  }
}

export async function persistIdbClear(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(SNAPSHOT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

/** localStorage meta 标记：正文已迁到 IndexedDB */
export const PERSIST_META_VERSION = 2;

export interface ImPersistMeta {
  v: number;
  selectMsgIndex: string | null;
  selectMsgType: string | null;
  tabValue: string;
  /** 会话壳（无 message 数组或仅尾部预览） */
  messageListShell?: unknown[];
  groupChatListShell?: unknown[];
  /** 快照所属登录用户（同 ImPersistSnapshot.ownerUserId） */
  ownerUserId?: string;
  _savedAt?: number;
  _savedAtStr?: string;
  /** 旧版全量落盘时也会有这些字段，hydrate 时兼容 */
  messageList?: unknown[];
  groupChatList?: unknown[];
}

/** 去掉会话上的 message，只留列表壳 */
export function stripSessionMessages(list: any[] | undefined): any[] {
  if (!Array.isArray(list)) return [];
  return list.map(s => {
    if (!s || typeof s !== 'object') return s;
    const { message: _m, ...rest } = s;
    return rest;
  });
}
