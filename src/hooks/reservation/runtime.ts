/**
 * 20261007-chenweihua
 * 服务运行时配置 hook：拉取 runtime-config 并按 serviceId 内存缓存。
 *
 * 约束：前台页面渲染判断的唯一数据来源；同一服务在同一会话内不重复请求。
 */
import { ref } from 'vue';
import { fetchServiceRuntimeConfig } from '@/service/api/reservation';
import { setActivePortalKey } from './portal-scope';

const cache = new Map<string, Api.Reservation.ServiceRuntimeConfig>();
const pending = new Map<string, Promise<Api.Reservation.ServiceRuntimeConfig | null>>();

/** useServiceRuntime(serviceId)：config 为 null 表示尚未加载或加载失败 */
export function useServiceRuntime(serviceId: string) {
  const config = ref<Api.Reservation.ServiceRuntimeConfig | null>(cache.get(serviceId) ?? null);
  const loading = ref(false);

  async function load() {
    if (!serviceId || cache.has(serviceId)) {
      config.value = cache.get(serviceId) ?? null;
      return;
    }
    loading.value = true;
    // 并发去重：同一服务的并发请求只发一次。
    // 20261007-chenweihua（P4 审计修复）：原写法用 `let p = pending.get(...)` 再在
    // `if (!p)` 里赋值，TS 无法把 p 收窄掉 `undefined`（闭包内重新赋值），
    // 导致 `await p` / `pending.set(..., p)` 三处类型报错。
    // 改成 `const p = existing ?? create()` 的表达式形式，类型恒为 Promise，不再有 undefined 分支。
    const cached = pending.get(serviceId);
    const p =
      cached ??
      (() => {
        const created = fetchServiceRuntimeConfig(serviceId)
          .then((res: { data: Api.Reservation.ServiceRuntimeConfig | null }) => {
            const data = res.data ?? null;
            if (data) {
              cache.set(serviceId, data);
              // 运行时通道：服务声明的门户 key 接管品牌（让服务页展示自己形态的配色）
              if (data.portalKey) setActivePortalKey(data.portalKey);
            }
            return data;
          })
          .catch((): null => null)
          .finally(() => pending.delete(serviceId));
        pending.set(serviceId, created);
        return created;
      })();

    const data = await p;
    if (data) config.value = data;
    loading.value = false;
  }

  // 20261007-chenweihua（P4 审计修复）：原为 `void load()`，触发 no-void 规则（本项目禁 void）。
  // load() 内部已把失败吞成 null，不会产生未处理的 rejection，直接调用即可。
  load();
  return { config, loading, reload: load };
}
