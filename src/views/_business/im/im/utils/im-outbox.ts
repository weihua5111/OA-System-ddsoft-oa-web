/**
 * IM 发信 Outbox（IndexedDB）
 * 断线 / 刷新后仍可重发；与内存 messageQueue 双写，内存优先、磁盘兜底。
 */
const DB_NAME = 'fe-im-outbox';
const DB_VERSION = 1;
const STORE_NAME = 'pending';

export interface ImOutboxItem {
  /** 本地唯一键 */
  id: string;
  /** 入队时间 */
  createdAt: number;
  /** 待发送载荷（与 send()/flush 一致） */
  payload: unknown;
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

function makeId(payload: unknown): string {
  const p = payload as Record<string, any>;
  const msgId = p?.msgId || p?.data?.mine?.msgId || p?.cid || p?.data?.mine?.cid || '';
  return String(msgId || `outbox_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`);
}

/** 与 outbox 写入相同的 id 算法，便于发送成功后删除 */
export function outboxIdOf(payload: unknown): string {
  return makeId(payload);
}

export async function outboxPut(payload: unknown): Promise<string> {
  const id = makeId(payload);
  const item: ImOutboxItem = { id, createdAt: Date.now(), payload };
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // 隐私模式 / 配额失败时静默，内存队列仍可用
  }
  return id;
}

export async function outboxList(): Promise<ImOutboxItem[]> {
  try {
    const db = await openDb();
    const items = await new Promise<ImOutboxItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result || []) as ImOutboxItem[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return [];
  }
}

export async function outboxDelete(id: string): Promise<void> {
  if (!id) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export async function outboxClear(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

/** 内存队列 + IndexedDB 双写入队 */
export function enqueuePendingMessage(queue: unknown[], msg: unknown): void {
  queue.push(msg);
  void outboxPut(msg);
}

/** 发送成功后清 outbox（内存由调用方 splice/清空） */
export function markPendingMessageSent(msg: unknown): void {
  void outboxDelete(outboxIdOf(msg));
}
