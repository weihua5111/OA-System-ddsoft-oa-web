/**
 * 并发请求去重：同一时刻发起的相同只读请求共用一次网络调用。
 *
 * 只合并「进行中」的请求，settled 后立即清除 —— 不缓存结果，
 * 因此写操作之后的读取必定是新的请求，不会拿到陈旧数据。
 * 与带 TTL 的结果缓存不同，这里无需担心缓存失效，适合配置类/统计类等读接口。
 */
const inFlight = new Map<string, Promise<unknown>>();

export function dedupeInFlight<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key);
  if (existing) return existing as Promise<T>;

  const task = fetcher();
  inFlight.set(key, task);
  const clear = () => {
    if (inFlight.get(key) === task) inFlight.delete(key);
  };
  task.then(clear, clear);
  return task;
}
