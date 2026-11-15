/**
 * 20261114（开源前独立安全审计 M1）：登出时清理 IndexedDB 中的会话敏感数据。
 *
 * 旧登出只清 localStorage 与内存 token，但 IM 消息、IM 端到端加密私钥、
 * 待发队列、Studio 预览缓存、设计器快照都持久化在 IndexedDB。共享设备 / 公共电脑
 * 上切换账号后，下一个用户（或任意本机脚本）仍能读到上一位用户的消息与密钥材料。
 *
 * 清理范围刻意收敛到**本应用自有**的库，避免误删同源下第三方 SDK 的数据：
 * - 精确名单：im-e2ee-keys / fe-im-outbox / fe-im-persist /
 *             flowengine_im_sync / studio-preview-cache / YFT_PV
 * - 前缀名单：YFT_（设计器每次刷新会创建 `YFT_<id>_<timestamp>` 会话库）
 *
 * `indexedDB.databases()` 在旧浏览器不可用，此时退回精确名单删除。
 * 整个函数保证不抛异常——清理失败不应阻断登出。
 */

const EXACT_DB_NAMES = [
  'im-e2ee-keys',
  'fe-im-outbox',
  'fe-im-persist',
  'flowengine_im_sync',
  'studio-preview-cache',
  'YFT_PV'
];

/** 设计器按会话动态命名的库前缀 */
const DB_NAME_PREFIXES = ['YFT_'];

function isSensitiveDb(name: string): boolean {
  return EXACT_DB_NAMES.includes(name) || DB_NAME_PREFIXES.some(prefix => name.startsWith(prefix));
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise(resolve => {
    try {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
      // 有其他标签页持有连接时 deleteDatabase 会一直 pending，
      // 加超时兜底，不能让登出卡住
      setTimeout(() => resolve(), 1500);
    } catch {
      resolve();
    }
  });
}

/**
 * 清除本应用写入 IndexedDB 的会话敏感数据。
 * 可重复调用；失败静默（仅 console.warn，不阻断登出）。
 */
export async function clearSensitiveIndexedDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;

  let names: string[] = [];
  try {
    const listDatabases = (indexedDB as IDBFactory & { databases?: () => Promise<{ name?: string }[]> }).databases;
    if (typeof listDatabases === 'function') {
      const all = await listDatabases.call(indexedDB);
      names = (all || []).map(item => item.name || '').filter(isSensitiveDb);
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('[auth] 枚举 IndexedDB 失败，改用精确名单清理:', e instanceof Error ? e.message : e);
  }

  // 枚举不可用或结果为空时，至少把已知固定库名删掉
  if (!names.length) {
    names = [...EXACT_DB_NAMES];
  } else {
    names = Array.from(new Set([...names, ...EXACT_DB_NAMES]));
  }

  await Promise.all(names.map(deleteDatabase));
}
