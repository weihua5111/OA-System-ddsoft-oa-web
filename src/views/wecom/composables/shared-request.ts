/**
 * 消息页 / 工作台 / 应用页之间共享的请求结果。
 *
 * 这三个子页在同一个 /wecom 外壳里来回切换，待办角标与应用列表原先各拉一次；
 * 这里把「同一登录态、同一参数、短时间内」的请求合并成一次，避免切 tab 反复回源。
 * 失败不缓存 —— 让下一次切换有机会重试，而不是把一次网络抖动固化成空数据。
 */
import { fetchGetAppSimpleList } from '@/service/api/system/app-admin';
import { fetchApprovalCounts } from '@/service/api/workflow';
import { getToken } from '@/store/modules/auth/shared';

/** 结果有效期：角标类数据对实时性要求不高，5 秒足够吃掉切 tab 的重复请求 */
const TTL = 5000;

interface SharedEntry<T> {
  token: string;
  key: string;
  promise: Promise<T>;
  /** 0=请求中（始终复用）；正数=完成时刻；-1=失败（不再复用） */
  settledAt: number;
}

/** 判断缓存是否仍可复用：换账号、换参数、过期、失败都会失效 */
function reusable<T>(entry: SharedEntry<T> | null, token: string, key: string): Promise<T> | null {
  if (!entry || entry.token !== token || entry.key !== key) return null;
  if (entry.settledAt < 0) return null;
  if (entry.settledAt > 0 && Date.now() - entry.settledAt >= TTL) return null;
  return entry.promise;
}

/** 发起请求并登记生命周期；settledAt 由成功/失败回调回填 */
function track<T>(fetcher: () => Promise<T>, token: string, key: string): SharedEntry<T> {
  const promise = fetcher();
  const entry: SharedEntry<T> = { token, key, promise, settledAt: 0 };
  promise.then(
    () => {
      entry.settledAt = Date.now();
    },
    () => {
      entry.settledAt = -1;
    }
  );
  return entry;
}

type CountsResult = Awaited<ReturnType<typeof fetchApprovalCounts>>;
type AppListResult = Awaited<ReturnType<typeof fetchGetAppSimpleList>>;

let countsEntry: SharedEntry<CountsResult> | null = null;
let appListEntry: SharedEntry<AppListResult> | null = null;

/** 待办角标：与工作台一级 tab 角标同源同字段，两处共用一次请求 */
export function fetchApprovalCountsShared(userId?: string) {
  const token = getToken();
  const key = String(userId ?? '');
  const hit = reusable(countsEntry, token, key);
  if (hit) return hit;
  countsEntry = track(() => fetchApprovalCounts(userId), token, key);
  return countsEntry.promise;
}

/** 应用列表：工作台常用应用与应用页分类共用一次请求 */
export function fetchAppSimpleListShared() {
  const token = getToken();
  const key = '';
  const hit = reusable(appListEntry, token, key);
  if (hit) return hit;
  appListEntry = track(() => fetchGetAppSimpleList(), token, key);
  return appListEntry.promise;
}
