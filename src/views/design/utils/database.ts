import Dexie from 'dexie';
import { LocalStorageDiscardedKey } from '@/views/design/configs/canvas';
import { databaseId } from '@/views/design/store';
import type { Snapshot } from '@/views/design/types/history';
// 20260321-修复：页面版本快照记录类型
import type { PageVersionRecord } from '@/views/design/types/pageVersion';

export interface WritingBoardImg {
  id: string;
  dataURL: string;
}

// export interface Snapshot {
//   index: number
//   templates: Template[]
// }

const DatabaseNamePrefix = 'YFT';
// 删除失效/过期的数据库
// 应用关闭时（关闭或刷新浏览器），会将其数据库 ID 记录在 localStorage 中，表示该 ID 指向的数据库已失效
// 当应用初初始化时，检查当前所有数据库，将被记录失效的数据库删除
// 另外，距离初始化时间超过12小时的数据库也将被删除（这是为了防止出现因意外未被正确删除的库）
export const deleteDiscardedDB = async () => {
  const now = new Date().getTime();

  const localStorageDiscardedDB = localStorage.getItem(LocalStorageDiscardedKey);
  const localStorageDiscardedDBList: string[] = localStorageDiscardedDB ? JSON.parse(localStorageDiscardedDB) : [];

  const databaseNames = await Dexie.getDatabaseNames();
  const discardedDBNames = databaseNames.filter(name => {
    if (!name.includes(DatabaseNamePrefix)) return false;

    const [prefix, id, time] = name.split('_');
    if (prefix !== DatabaseNamePrefix || !id || !time) return true;
    if (localStorageDiscardedDBList.includes(id)) return true;
    if (now - +time >= 1000 * 60 * 60 * 12) return true;

    return false;
  });

  for (const name of discardedDBNames) Dexie.delete(name);
  localStorage.removeItem(LocalStorageDiscardedKey);
};

// 20260321-修复：fix，pageVersions 用固定数据库名，确保更新后版本记录不丢失
// 与 DrawDB（session 快照）分离，DrawDB 每次刷新随机命名（session 隔离），
// pageVersionsDB 用固定名 'YFT_PV' 持久化存储，只在用户清缓存时清空。
class PageVersionDB extends Dexie {
  public pageVersions: Dexie.Table<PageVersionRecord, number>;

  public constructor() {
    super('YFT_PV');
    this.version(1).stores({
      pageVersions: '++id, pageKey, createdAt'
    });
    this.pageVersions = this.table('pageVersions');
  }
}

export const pageVersionDB = new PageVersionDB();

class DrawDB extends Dexie {
  public snapshots: Dexie.Table<Snapshot, number>;
  public writingBoardImgs: Dexie.Table<WritingBoardImg, number>;

  public constructor() {
    super(`${DatabaseNamePrefix}_${databaseId}_${new Date().getTime()}`);
    this.version(1).stores({
      snapshots: '++id',
      writingBoardImgs: '++id'
    });
    this.snapshots = this.table('snapshots');
    this.writingBoardImgs = this.table('writingBoardImgs');
  }
}

export const db = new DrawDB();
