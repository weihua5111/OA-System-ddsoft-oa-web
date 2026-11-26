/**
 * 20261127-chenweihua：PM 接口返回值归一化。
 * pm.ts 走 createFlatRequest，实际 resolve 形状是 {data,error,response}；
 * 而共享资产（PmUserPicker/store）按「直接数据」消费。两种口径并存期间，
 * 本簇页面统一经此函数取值：flat 形状取 data（error 非空视为失败），
 * 直接形状原样返回。业务错误已被 request re-throw 并全局提示，这里吞掉返回 null，
 * 页面据 null 落错误态/保留原数据，不造假数据。
 */
export async function pmData<T>(p: Promise<unknown>): Promise<T | null> {
  try {
    const res = await p;
    if (res && typeof res === 'object' && 'data' in res && 'error' in res) {
      const flat = res as { data: unknown; error: unknown };
      return flat.error ? null : ((flat.data ?? null) as T | null);
    }
    return (res ?? null) as T | null;
  } catch {
    return null;
  }
}

/**
 * 20261127-chenweihua：pm.ts 已中心解包（方法直返业务数据、失败 throw），
 * 页面沿用 utils/info.settleRequest 的 ok/error 消费口径时经此适配：
 * 成功 { ok:true, data }，抛错捕获为 { ok:false, error }。不改业务行为。
 */
export async function pmSettle<T>(
  run: () => Promise<T>
): Promise<{ ok: true; data: T | null } | { ok: false; error: unknown }> {
  try {
    const data = await run();
    return { ok: true, data: (data ?? null) as T | null };
  } catch (error) {
    return { ok: false, error };
  }
}
