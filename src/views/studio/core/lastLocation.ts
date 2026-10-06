/**
 * 编辑器会话位置：记住每个项目**上次打开的画布 + 页面**，下次进入直接恢复。
 *
 * 存储拓扑：项目偏好键 `lastLocation`
 * （/studio/preference/project/{projectId}，值 JSON 文本 `{ canvasId, pageId }`），
 * 与分享记录（core/share/roster.ts）同一张表、同一套读写约定 —— 复用现成接口，
 * 不新增后端表与字段。
 *
 * 为什么放项目偏好而不是用户偏好：项目偏好是独立端点（listProjectPreferences），
 * 不与会话启动时 prefs.ts 的 listUserPreferences 抢同一次请求；代价是同一项目
 * 多端协作时「最后位置」互相覆盖（A 停在 5 页，B 进来也落到 5 页）。若日后要求
 * 按用户隔离，把键换成用户偏好即可，本模块其余逻辑不变。20261006-chenweihua
 *
 * 失败一律静默：这只是「回到上次位置」，拉不到/写不上都不该影响编辑，
 * 更不该让编辑器打不开。默认位置（第一个画布首页）始终可用。
 */

import { studioPreferenceHttp } from '../repository/remote/studioPreferenceHttp';

/** 项目偏好键：会话位置（文档 35 §7.4 同类新增键） */
const PREF_KEY_LAST_LOCATION = 'lastLocation';
/** 位置写后台的防抖时长（毫秒，与偏好同步同一口径）：切页是高频操作，合并成一次请求 */
const LOCATION_SAVE_DEBOUNCE_MS = 500;

export interface LastLocation {
  canvasId: string;
  pageId: string;
}

/** 位置指纹：用不可能出现在 id 里的分隔符拼接，避免「a|b」与「a|b」之外的歧义 */
function locationKey(location: LastLocation): string {
  return `${location.canvasId}\u0000${location.pageId}`;
}

/** 解析后台返回的位置记录；缺字段/非法一律视为无记录（回落默认位置） */
function parseLastLocation(value: unknown): LastLocation | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Partial<LastLocation>;
  if (typeof raw.canvasId !== 'string' || raw.canvasId.length === 0) return null;
  if (typeof raw.pageId !== 'string' || raw.pageId.length === 0) return null;
  return { canvasId: raw.canvasId, pageId: raw.pageId };
}

/**
 * 最近一次「已知与后台一致」的位置指纹。
 *
 * 作用是把 saveLastLocation 做成幂等的：编辑器 load 完会把恢复出来的位置写进
 * documentStore，这会触发一次 currentPageId 变更 → 监听回写 → 一次**纯冗余的 POST**
 * （写回去的就是刚从后台读到的值）。载入时在这里播种「已知值」，监听那次回写就会被拦下。
 * 顺带也让「切走又切回原位置」不再产生无意义的请求。
 */
let syncedKey: string | null = null;

/**
 * 读取某项目上次的会话位置。
 * 无记录 / 后台不可达一律返回 null，由调用方维持默认位置。
 */
export async function loadLastLocation(projectId: string): Promise<LastLocation | null> {
  if (!projectId) return null;
  try {
    const remote = await studioPreferenceHttp.listProjectPreferences(projectId);
    const parsed = parseLastLocation(remote[PREF_KEY_LAST_LOCATION]);
    // 播种「已知值」：读到的就是后台当前值，之后写回同值不必再发请求
    syncedKey = parsed ? locationKey(parsed) : null;
    return parsed;
  } catch {
    return null;
  }
}

let pending: { projectId: string; location: LastLocation } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

/**
 * 落库某项目的会话位置（防抖合并 + 值级幂等）。
 *
 * 500ms 内连续切页只发一次；与后台已知值相同则完全不发（见 syncedKey）。
 * 后台不可达静默丢弃 —— 位置是易失的便利信息，不值得为它做重试或本地草稿
 * （那会让「本地副本」又变成一份需要对齐的真相）。
 */
export function saveLastLocation(projectId: string, location: LastLocation): void {
  if (!projectId) return;
  if (!location.canvasId || !location.pageId) return;
  const key = locationKey(location);
  if (key === syncedKey) {
    // 已是后台已知值：不必再写。同时撤销排队中的旧值 —— 会出现这种情况只有
    // 「切走又切回原位」，最终态等于已同步态，那条旧值本来也不该落库。
    pending = null;
    return;
  }
  pending = { projectId, location };
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    const task = pending;
    pending = null;
    if (!task) return;
    // 发出即视为已同步：失败也静默（位置不值得重试），下次切页自然会带上新值
    syncedKey = locationKey(task.location);
    studioPreferenceHttp
      .batchSaveProjectPreferences(task.projectId, { [PREF_KEY_LAST_LOCATION]: task.location })
      .catch(() => {
        // 后台不可达静默：位置丢了不影响编辑，下次切页会重试
      });
  }, LOCATION_SAVE_DEBOUNCE_MS);
}

/** 仅测试用：清掉防抖队列与已知值快照，避免用例间串味 */
export function resetLastLocationForTest(): void {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  pending = null;
  syncedKey = null;
}
