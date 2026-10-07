/**
 * 20261007-chenweihua
 * 服务运行时配置 hook：拉取 runtime-config 并按 serviceId 内存缓存。
 *
 * 约束：前台页面渲染判断的唯一数据来源；同一服务在同一会话内不重复请求。
 */
import { ref } from 'vue';
import { fetchServiceRuntimeConfig } from '@/service/api/reservation';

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
    // 并发去重：同一服务的并发请求只发一次
    let p = pending.get(serviceId);
    if (!p) {
      loading.value = true;
      p = fetchServiceRuntimeConfig(serviceId)
        .then(res => {
          if (res.data) cache.set(serviceId, res.data);
          return res.data;
        })
        .catch(() => null)
        .finally(() => pending.delete(serviceId));
      pending.set(serviceId, p);
    }
    config.value = await p;
    loading.value = false;
  }

  void load();
  return { config, loading, reload: load };
}
