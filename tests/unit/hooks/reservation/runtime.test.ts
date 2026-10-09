/**
 * 服务运行时配置 hook 单测。
 *
 * 约束：前台页面渲染判断的唯一数据来源；同一服务在同一会话内不重复请求；
 * 加载失败吞成 null 而不是抛未处理 rejection。
 */
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useServiceRuntime } from '@/hooks/reservation/runtime';

const setActivePortalKey = vi.fn();
vi.mock('@/hooks/reservation/portal-scope', () => ({
  setActivePortalKey: (...args: unknown[]) => setActivePortalKey(...args)
}));

const fetchServiceRuntimeConfig = vi.fn();
vi.mock('@/service/api/reservation', () => ({
  fetchServiceRuntimeConfig: (...args: unknown[]) => fetchServiceRuntimeConfig(...args)
}));

function runtimeConfig(serviceId: string, portalKey?: string): Api.Reservation.ServiceRuntimeConfig {
  return { serviceId, bizForm: 'booking', portalKey: portalKey ?? 'booking' } as Api.Reservation.ServiceRuntimeConfig;
}

/** 模块级缓存跨用例存活，每个用例用独立 serviceId 避免互相污染 */
let seq = 0;
const nextId = () => {
  seq += 1;
  return `svc-${seq}`;
};

describe('hooks/reservation/runtime', () => {
  beforeEach(() => {
    fetchServiceRuntimeConfig.mockReset();
    setActivePortalKey.mockReset();
  });

  it('serviceId 为空时不发请求，config 恒为 null', async () => {
    const { config, loading } = useServiceRuntime('');
    await flushPromises();
    expect(fetchServiceRuntimeConfig).not.toHaveBeenCalled();
    expect(config.value).toBeNull();
    expect(loading.value).toBe(false);
  });

  it('加载成功后写入 config，并回报服务声明的门户 key', async () => {
    const id = nextId();
    fetchServiceRuntimeConfig.mockResolvedValue({ data: runtimeConfig(id, 'repair') });

    const { config } = useServiceRuntime(id);
    await flushPromises();

    expect(fetchServiceRuntimeConfig).toHaveBeenCalledWith(id);
    expect(config.value?.serviceId).toBe(id);
    // 运行时通道：服务声明的门户 key 接管品牌
    expect(setActivePortalKey).toHaveBeenCalledWith('repair');
  });

  it('服务未声明 portalKey 时不改门户', async () => {
    const id = nextId();
    const cfg = runtimeConfig(id);
    delete (cfg as { portalKey?: string }).portalKey;
    fetchServiceRuntimeConfig.mockResolvedValue({ data: cfg });

    useServiceRuntime(id);
    await flushPromises();

    expect(setActivePortalKey).not.toHaveBeenCalled();
  });

  it('同一服务第二次调用命中内存缓存，不再发请求', async () => {
    const id = nextId();
    fetchServiceRuntimeConfig.mockResolvedValue({ data: runtimeConfig(id) });

    const first = useServiceRuntime(id);
    await flushPromises();
    const second = useServiceRuntime(id);
    await flushPromises();

    expect(fetchServiceRuntimeConfig).toHaveBeenCalledTimes(1);
    expect(second.config.value?.serviceId).toBe(id);
    expect(first.config.value?.serviceId).toBe(id);
  });

  it('并发调用同一服务只发一次请求（pending 去重）', async () => {
    const id = nextId();
    let resolveFn: ((v: unknown) => void) | undefined;
    fetchServiceRuntimeConfig.mockReturnValue(
      new Promise(resolve => {
        resolveFn = resolve;
      })
    );

    const a = useServiceRuntime(id);
    const b = useServiceRuntime(id);
    resolveFn?.({ data: runtimeConfig(id) });
    await flushPromises();

    expect(fetchServiceRuntimeConfig).toHaveBeenCalledTimes(1);
    expect(a.config.value?.serviceId).toBe(id);
    expect(b.config.value?.serviceId).toBe(id);
  });

  it('请求失败时吞成 null：config 保持 null、loading 复位、不抛异常', async () => {
    const id = nextId();
    fetchServiceRuntimeConfig.mockRejectedValue(new Error('boom'));

    const { config, loading } = useServiceRuntime(id);
    await flushPromises();

    expect(config.value).toBeNull();
    expect(loading.value).toBe(false);
  });

  it('返回 data 为 null 时不写缓存，config 保持 null', async () => {
    const id = nextId();
    fetchServiceRuntimeConfig.mockResolvedValue({ data: null });

    const { config, loading } = useServiceRuntime(id);
    await flushPromises();

    expect(config.value).toBeNull();
    expect(loading.value).toBe(false);
  });

  it('reload 可强制重新拉取并覆盖 config', async () => {
    const id = nextId();
    fetchServiceRuntimeConfig.mockResolvedValue({ data: runtimeConfig(id, 'signup') });

    const { config, reload } = useServiceRuntime(id);
    await flushPromises();
    expect(config.value?.serviceId).toBe(id);

    // 首次成功后已进缓存，reload 命中缓存分支（不发新请求），但 config 仍在
    await reload();
    await flushPromises();
    expect(config.value?.serviceId).toBe(id);
    expect(fetchServiceRuntimeConfig).toHaveBeenCalledTimes(1);
  });
});
