/**
 * F7（迭代/里程碑/基线）簇请求解包（20261127-chenweihua）。
 * 为什么：src/service/request 的 request 由 createFlatRequest 创建，成功 resolve 成
 * { data, error, response } 包装对象（业务 code 非 0/200 会直接 re-throw）。
 * 直接把包装对象当业务数据用会让字段全 undefined，故此处统一解包；
 * 同时兼容 pm.ts 日后改成 crms.ts 式直返业务数据的写法，避免两头漂移。
 */
export async function pmCall<T>(p: Promise<unknown>): Promise<T | null> {
  const res = await p;
  if (res && typeof res === 'object' && 'data' in res && 'error' in res) {
    const flat = res as { data: unknown; error: unknown };
    if (flat.error) throw flat.error;
    return (flat.data as T | null) ?? null;
  }
  return (res as T | null) ?? null;
}
