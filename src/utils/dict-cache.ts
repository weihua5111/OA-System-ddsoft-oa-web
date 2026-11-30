/**
 * 字典读结果缓存：字典被多个页面/弹窗反复拉取，缓存命中时省掉整个请求。
 *
 * 只在成功的 Promise 里写入，失败不缓存；并发同 key 复用在途请求。
 * key 带 token 隔离，切换账号不会串数据；TTL 作为写操作漏失效的兜底。
 * 任何字典写操作成功后调用 clearDictCache() 全量失效，保证改完立刻生效。
 */
import { getToken } from '@/store/modules/auth/shared';
import { dedupeInFlight } from './request-dedupe';

interface CacheEntry {
  data: unknown;
  expireAt: number;
}

const cache = new Map<string, CacheEntry>();
const TTL = 3 * 60 * 1000;

export function getCachedDict<T>(scope: string, key: string, fetcher: () => Promise<T>): Promise<T> {
  const cacheKey = `${getToken()}|${scope}|${key}`;
  const hit = cache.get(cacheKey);
  if (hit && hit.expireAt > Date.now()) {
    return Promise.resolve(hit.data as T);
  }
  return dedupeInFlight(cacheKey, fetcher).then(data => {
    cache.set(cacheKey, { data, expireAt: Date.now() + TTL });
    return data;
  });
}

/** 字典写操作成功后调用：清空全部字典缓存，避免拿到改动前的选项 */
export function clearDictCache() {
  cache.clear();
}
