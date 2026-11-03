/**
 * 预览 bundle 的浏览器持久缓存（IndexedDB）+ 指纹协商。
 * 20261028-chenweihua
 *
 * 【解决什么问题】
 * 预览页要单独发给外部用户访问。bundle（含全页 content）可达数 MB，
 * 每次进入都全量下载，首屏时间与流量都不可接受。
 *
 * 【为什么不是裸缓存】
 * 缓存的前提是「数据必须新」。做法是协商式：
 *   1. 进入预览先 GET preview-fingerprint（几百字节，服务端实时聚合、响应 no-store）；
 *   2. 指纹与本地缓存条目一致 ⇒ 编辑器没有保存过任何内容 ⇒ 直接渲染本地 bundle；
 *   3. 不一致 ⇒ 全量重拉 bundle，并按新指纹回写。
 * 指纹由「项目 revision + 项目内容长度 + 页/画布/文件夹三表的
 * (id, revision, update_time) 聚合散列」构成 —— 与 preview-bundle 取数口径逐条对齐
 * （软删回收站这类不动 revision 的结构变化也在指纹里显形），
 * 所以「数据变了而指纹不变」在后端语义上不成立。
 *
 * 【缓存键含指纹】
 * 条目主键是 `${projectId}@${fingerprint}`，读回时再校验一次键一致 ——
 * 结构上不可能把旧指纹的缓存当新数据渲染。旧指纹条目在写入时清掉。
 *
 * 【降级路径】
 * IndexedDB 不可用（隐私模式 / 老浏览器）或读写抛错：本模块所有方法安静地
 * 变成「无缓存」，预览照常走全量拉取。缓存永远只是加速器，不是数据链路的一部分。
 *
 * 依赖：无（原生 IDB）
 * 被依赖：composables/usePreviewSession
 */

const DB_NAME = 'studio-preview-cache';
const DB_VERSION = 1;
const STORE_NAME = 'bundles';
/** 单条目体积闸门：超过约 32MB 不写盘（IDB 大对象序列化会明显卡顿） */
const MAX_ENTRY_BYTES = 32 * 1024 * 1024;

/** 落盘结构：指纹 + 拉取时间 + 原样 bundle（bundle 不做任何变形，读回即可用） */
export interface PersistedPreviewEntry<T = unknown> {
  projectId: string;
  fingerprint: string;
  savedAt: number;
  bundle: T;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: ['projectId', 'fingerprint'] });
        store.createIndex('projectId', 'projectId', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('IndexedDB open failed'));
    };
    request.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB blocked'));
    };
  });
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(
    db =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, mode);
        const request = run(transaction.objectStore(STORE_NAME));
        request.onsuccess = () => resolve(request.result as T);
        request.onerror = () => reject(request.error);
      })
  );
}

/**
 * 读缓存条目；任何异常（库打不开 / 记录损坏）都返回 null，调用方按未命中处理。
 */
export async function readPreviewCache<T>(projectId: string, fingerprint: string): Promise<T | null> {
  try {
    const entry = await tx<PersistedPreviewEntry<T> | undefined>('readonly', store =>
      store.get([projectId, fingerprint])
    );
    // 键内指纹再校验一次：防手工改库 / 结构漂移后错渲染
    if (!entry || entry.fingerprint !== fingerprint || !entry.bundle) return null;
    return entry.bundle;
  } catch {
    return null;
  }
}

/**
 * 写入当前指纹条目，并清掉同项目的所有旧指纹条目（缓存永远只留「最新一份」）。
 * 超体积阈值的 bundle 不写盘；失败静默（缓存是加速器，不是链路）。
 */
export async function writePreviewCache<T>(projectId: string, fingerprint: string, bundle: T): Promise<void> {
  try {
    // 体积闸门用 JSON 长度近似（bundle 本就是可序列化数据，不做 structuredClone 探测）
    const size = JSON.stringify(bundle).length;
    if (size > MAX_ENTRY_BYTES) return;

    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      store.put({ projectId, fingerprint, savedAt: Date.now(), bundle } satisfies PersistedPreviewEntry<T>);
      // 清理同项目旧指纹：用游标按主键前缀扫，命中非当前指纹即删
      const range = IDBKeyRange.bound([projectId], [projectId, '\uFFFF']);
      const cursorRequest = store.index('projectId').openCursor(range);
      cursorRequest.onsuccess = () => {
        const cursor = cursorRequest.result;
        if (!cursor) return;
        if (cursor.value.fingerprint !== fingerprint) cursor.delete();
        cursor.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } catch {
    // 静默：写盘失败不影响本次预览
  }
}

/** 项目被删除 / 手动清场时用；正常流程靠 write 时的旧条目清理 */
export async function clearPreviewCacheProject(projectId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const range = IDBKeyRange.bound([projectId], [projectId, '\uFFFF']);
      store.delete(range);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } catch {
    // 静默
  }
}
