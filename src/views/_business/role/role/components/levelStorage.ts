/**
 * 用户上下级配置 - 本地缓存层
 *
 * 数据缓存到 localStorage，每个 levelType（1=上级 2=下级 3=同级）单独存一份数组。
 *
 * 20261116：原「后端契约（待实现）/admin/user/level*」从未实现，配套死 API 函数与
 * 死组件（SuperiorSelect/LowerLevelSelect）已清理；本缓存层是 user-level 页的正式数据源。
 */

const STORAGE_PREFIX = 'oa_user_level_';

export interface LevelUser {
  id: number | string;
  name: string;
  photo?: string;
}

export interface LevelRow {
  /** 本地唯一标识 */
  id: string;
  /** 主用户 id */
  userId: number | string;
  /** 主用户名称 */
  userName: string;
  photo?: string;
  /** 1=上级 2=下级 3=同级 */
  levelType: number;
  /** 关联用户（上级/下级/同级） */
  children: LevelUser[];
  /** 主用户（限制单选，仅 1 个） */
  userList: LevelUser[];
}

export interface LevelResult {
  code: number;
  data: LevelRow[];
  msg?: string;
}

function storageKey(levelType: number): string {
  return `${STORAGE_PREFIX}${levelType}`;
}

/** 生成本地行 id */
export function genRowId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** 读取某类型的上下级配置（本地缓存） */
export function loadLevels(levelType: number): Promise<LevelResult> {
  try {
    const raw = localStorage.getItem(storageKey(levelType));
    const data: LevelRow[] = raw ? (JSON.parse(raw) as LevelRow[]) : [];
    return Promise.resolve({ code: 0, data });
  } catch {
    return Promise.resolve({ code: 0, data: [] });
  }
}

/** 保存某类型的全部上下级配置（本地缓存） */
export function saveLevels(levelType: number, rows: LevelRow[]): Promise<LevelResult> {
  try {
    localStorage.setItem(storageKey(levelType), JSON.stringify(rows));
    return Promise.resolve({ code: 0, data: rows });
  } catch {
    return Promise.resolve({ code: 1, data: [], msg: '本地存储失败' });
  }
}

/** 创建一行空数据 */
export function createEmptyRow(levelType: number): LevelRow {
  return {
    id: genRowId(),
    userId: '',
    userName: '',
    photo: '',
    levelType,
    children: [],
    userList: []
  };
}
