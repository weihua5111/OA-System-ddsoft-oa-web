/**
 * 分享链接与成员权限：后台主存（文档 35 §7.4，20261001 起接入项目偏好）。
 *
 * 存储拓扑：每条项目分享记录（token / roles / linkPermission）存后台项目偏好
 * 键 `share`（/studio/preference/project/{projectId}，值 JSON 文本）；localStorage
 * 仅充当「本地草稿 + 会话缓存」——
 *  1. 后台已确认可用时，读写以会话缓存（后台值）为准，变更防抖批量写后台，
 *     后台确认后草稿转正清除；
 *  2. 后台尚未确认/离线时，变更落草稿兜底；后台恢复后 refreshShareRecords 拉取
 *     主存值，无记录则把草稿整体上推转正，有记录则以后台为权威收敛。
 * 同步读 API（ensureShare/memberRole/linkPermissionOf）保持同步签名：
 * 预览页只读热路径不因分享权限而引入网络往返，异步刷新由 ShareDialog 打开时显式触发。
 *
 * 多端并发以「最后一次写入确认」收敛（权限写后覆盖先写），与偏好键同一语义；
 * 本机刷新瞬间尚未上推的改动保留草稿为事实源，避免 UI 回跳。
 *
 * 20260920-chenweihua（20261001 后台主存重构）
 */

import { nextId } from '../id';
import { STUDIO_LS_PREFIX, studioPreviewPath } from '../../route';
import { studioPreferenceHttp } from '../../repository/remote/studioPreferenceHttp';

const LS_SHARE = `${STUDIO_LS_PREFIX}share.v1`;
/** 项目级后台偏好键：分享记录（文档 35 §7.4 新增键） */
const PREF_KEY_SHARE = 'share';
/** 分享权限写后台的防抖时长（毫秒，与偏好同步同一口径） */
const SHARE_SAVE_DEBOUNCE_MS = 500;

export type ShareRole = 'owner' | 'editor' | 'commenter' | 'viewer';

export const SHARE_ROLES: readonly { value: Exclude<ShareRole, 'owner'>; label: string }[] = [
  { value: 'editor', label: '可编辑' },
  { value: 'commenter', label: '可评论' },
  { value: 'viewer', label: '仅查看' }
];

interface ShareRecord {
  token: string;
  roles: Record<string, ShareRole>;
  /** 分享链接默认权限（无成员 id 时）；缺省按 viewer 只读。20260922-chenweihua */
  linkPermission?: Exclude<ShareRole, 'owner'>;
}

type ShareStore = Record<string, ShareRecord>;

/**
 * 会话内已确认的分享记录（null = 已确认后台暂无该项目的记录）。
 * 读路径的优先级高过草稿：后台值在主存，草稿只是离线兜底。
 */
const recordCache = new Map<string, ShareRecord | null>();
/** 本会话内已对该项目完成过后台确认（含“后台无记录”的空确认）；用于抑制重复拉取 */
const shareBackendConfirmed = new Set<string>();
/** 正在后台拉取中的项目 id（防重入；拉取失败移除，允许下次重试） */
const refreshing = new Set<string>();
/** 防抖窗口内待写后台的项目记录（projectId -> 最新记录） */
let pendingShareSaves = new Map<string, ShareRecord>();
let shareSaveTimer: ReturnType<typeof setTimeout> | null = null;

function readStore(): ShareStore {
  try {
    const raw = localStorage.getItem(LS_SHARE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ShareStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(store: ShareStore) {
  try {
    localStorage.setItem(LS_SHARE, JSON.stringify(store));
  } catch {
    // 配额满时链接仍可当场生成，只是刷新后会换新 token
  }
}

/** 删除某项目的本地草稿（后台已确认该记录为权威，冗余副本不再保留）；空包时彻底移除键 */
function removeDraftShare(projectId: string): void {
  const store = readStore();
  if (!(projectId in store)) return;
  Reflect.deleteProperty(store, projectId);
  if (Object.keys(store).length === 0) {
    try {
      localStorage.removeItem(LS_SHARE);
    } catch {
      // 隐私模式等场景 removeItem 可能抛异常，草稿清不掉时下次启动按 pending 处理
    }
    return;
  }
  writeStore(store);
}

function isShareRole(role: unknown): role is ShareRole {
  return role === 'owner' || role === 'editor' || role === 'commenter' || role === 'viewer';
}

/**
 * 解析后台返回的分享记录；token 缺失/非法即视为无记录。
 * 逐字段校验（同 prefs sanitize 口径）：后台数据被手工改坏时只丢坏项，不回退权限语义。
 */
function parseShareRecord(value: unknown): ShareRecord | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Partial<ShareRecord>;
  if (typeof raw.token !== 'string' || raw.token.length === 0) return null;
  const roles: Record<string, ShareRole> = {};
  if (raw.roles && typeof raw.roles === 'object') {
    for (const [memberId, role] of Object.entries(raw.roles)) {
      if (isShareRole(role)) roles[memberId] = role;
    }
  }
  // 后台值经 JSON 反序列化，运行时可能被改坏为 owner；静态类型已排除，先还原为 unknown 再按运行时值裁决：
  // 越界（含 owner）一律回落只读，分享链接永不提权（20261001-chenweihua）
  const linkPermission: unknown = raw.linkPermission;
  const permission = isShareRole(linkPermission) && linkPermission !== 'owner' ? linkPermission : 'viewer';
  return { token: raw.token, roles, linkPermission: permission };
}

export function shareLink(origin: string, projectId: string, token: string): string {
  const base = origin.replace(/\/$/, '');
  // 分享先进只读预览（P1-T27-02）；?share= 供权限裁决
  return `${base}${studioPreviewPath(projectId)}?share=${encodeURIComponent(token)}`;
}

/**
 * 读取某项目分享记录：会话缓存（后台已确认值）→ 草稿 → 新生成。
 *
 * 新生成时写草稿并触发一次后台异步确认（refreshShareRecords）：若后台已有
 * 跨设备记录（不同 token），刷新结果会经缓存覆盖——分享链接以最先发布的值稳定，
 * 避免同项目在两台设备各自生成互不相认的 token。
 */
function readOrCreateRecord(projectId: string): ShareRecord {
  const cached = recordCache.get(projectId);
  if (cached) return cached;
  const draft = readStore()[projectId];
  if (draft?.token) {
    recordCache.set(projectId, draft);
    return draft;
  }
  const created: ShareRecord = { token: nextId('sh'), roles: {}, linkPermission: 'viewer' };
  recordCache.set(projectId, created);
  const store = readStore();
  store[projectId] = created;
  writeStore(store);
  // 本会话尚未确认过后台时异步确认主存：后台已有跨设备记录则覆盖，无记录草稿转正上推。
  // 已确认过（含空确认）不再重复拉取，避免每次读都发起网络请求。
  if (!shareBackendConfirmed.has(projectId) && !refreshing.has(projectId)) {
    void refreshShareRecords(projectId);
  }
  return created;
}

/** 同一项目重复打开得到同一个 token。 */
export function ensureShare(projectId: string): ShareRecord {
  return readOrCreateRecord(projectId);
}

export function memberRole(projectId: string, memberId: string, fallback: ShareRole): ShareRole {
  const stored = readOrCreateRecord(projectId).roles[memberId];
  return stored ?? fallback;
}

/**
 * 统一的写路径：改内存缓存与草稿，随后防抖批量写后台。
 * 后台确认成功后记录转正、清理冗余草稿；失败保留草稿，下次变更/刷新重试。
 */
function updateRecord(projectId: string, mutate: (record: ShareRecord) => void): void {
  const record = readOrCreateRecord(projectId);
  mutate(record);
  recordCache.set(projectId, record);
  const store = readStore();
  store[projectId] = record;
  writeStore(store);
  scheduleShareSave(projectId);
}

export function setMemberRole(projectId: string, memberId: string, role: ShareRole) {
  if (role === 'owner') return;
  updateRecord(projectId, record => {
    record.roles[memberId] = role;
  });
}

/** 设置分享链接默认权限（无成员身份时的兜底） */
export function setLinkPermission(projectId: string, permission: Exclude<ShareRole, 'owner'>) {
  updateRecord(projectId, record => {
    record.linkPermission = permission;
  });
}

export function linkPermissionOf(projectId: string): Exclude<ShareRole, 'owner'> {
  return readOrCreateRecord(projectId).linkPermission ?? 'viewer';
}

/** 把防抖窗口内的待写记录批量提交后台（稍后 setTimeout 回调与 refresh 上推共用） */
function flushPendingShareSaves(): void {
  const batch = pendingShareSaves;
  pendingShareSaves = new Map();
  for (const [projectId, record] of batch) {
    studioPreferenceHttp
      .batchSaveProjectPreferences(projectId, { [PREF_KEY_SHARE]: record })
      .then(() => {
        // 后台确认写入：记录转正为权威值；草稿若仍等于该记录即为冗余，清除
        const latest = readStore()[projectId];
        if (latest && JSON.stringify(latest) === JSON.stringify(record)) removeDraftShare(projectId);
        recordCache.set(projectId, record);
      })
      .catch(() => {
        // 后台不可达：草稿在写路径已落盘，等待下次变更/启动的 refresh 补推
      });
  }
}

/** 防抖合并写后台：500ms 内同项目多次权限变更叠加成一次批量请求 */
function scheduleShareSave(projectId: string): void {
  const current = recordCache.get(projectId) ?? readStore()[projectId];
  if (current) pendingShareSaves.set(projectId, current);
  if (shareSaveTimer) return;
  shareSaveTimer = setTimeout(() => {
    shareSaveTimer = null;
    flushPendingShareSaves();
  }, SHARE_SAVE_DEBOUNCE_MS);
}

/**
 * 从后台拉取某项目的分享记录并更新会话缓存（文档 35 §7.4：后台通时主存）。
 *
 * ShareDialog 打开 / 编辑器进入时显式调用。分三种情形：
 *  1) 后台有记录 → 以其为权威覆盖缓存；本机草稿与后台一致则清除冗余，
 *     刷新瞬间刚产生的未上推改动（草稿较新）保留为本地事实，由写路径随后收敛；
 *  2) 后台无记录 + 本地留有草稿（老版本 / 离线首启迁移）→ 草稿整体转正立即上推；
 *  3) 后台无记录且无草稿 → 记为「已确认空」（缓存 null），避免下次重复拉取。
 * 后台不可达静默：同步读路径继续用缓存/草稿，不阻塞分享对话框。
 * 20261001-chenweihua
 */
export async function refreshShareRecords(projectId: string): Promise<void> {
  if (refreshing.has(projectId)) return;
  refreshing.add(projectId);
  try {
    let remote: Record<string, unknown>;
    try {
      remote = await studioPreferenceHttp.listProjectPreferences(projectId);
    } catch {
      return;
    }
    shareBackendConfirmed.add(projectId);
    const remoteRecord = parseShareRecord(remote[PREF_KEY_SHARE]);
    const draftPid = readStore()[projectId];
    if (!remoteRecord) {
      recordCache.set(projectId, null);
      if (draftPid?.token) {
        // 后台无记录 + 本地有草稿：老版本/离线期数据，整体上推转正
        pendingShareSaves.set(projectId, draftPid);
        flushPendingShareSaves();
      }
      return;
    }
    if (recordCache.has(projectId)) {
      // 本会话已有活跃事实（确认过/刚修改过）：刷新不覆盖，等写路径收敛，避免 UI 回跳；
      // 草稿与后台恰好一致时清冗余
      if (draftPid && JSON.stringify(draftPid) === JSON.stringify(remoteRecord)) removeDraftShare(projectId);
      return;
    }
    // 首次拉到后台记录：后台为权威，覆盖缓存与遗留草稿（离线旧 token 弃用）
    recordCache.set(projectId, remoteRecord);
    removeDraftShare(projectId);
  } finally {
    refreshing.delete(projectId);
  }
}

/** 仅测试用：重置会话缓存、确认集合、拉取中集合与防抖队列，避免用例间串味 */
export function resetShareBackendForTest(): void {
  recordCache.clear();
  shareBackendConfirmed.clear();
  refreshing.clear();
  if (shareSaveTimer) {
    clearTimeout(shareSaveTimer);
    shareSaveTimer = null;
  }
  pendingShareSaves = new Map();
}
