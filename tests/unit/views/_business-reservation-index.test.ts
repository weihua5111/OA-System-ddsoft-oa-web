/**
 * reservation/index.vue —— 服务广场（分类树 + 卡片墙 + 搜索）。
 *
 * 为什么值得单测：
 *   场景侧栏是从返回的服务里按 sceneId 去重聚合出来的（后端不单独给分类接口），
 *   去重/回落 sceneName 的逻辑错了侧栏就会串场或出现空名；filtered 是
 *   「场景 AND 关键字」的组合筛选，短路顺序错了会过滤出不该出现的卡片。
 *
 * 覆盖点：
 *   - 挂载即按 50 条拉目录；侧栏去重（同 sceneId 只出一个）、sceneName 缺失回落空串
 *   - 按场景过滤 / 点「全部」恢复 / 场景与关键字同时生效
 *   - 关键字过滤命中与不命中（不命中出空态）
 *   - coverUrl 有无两条渲染分支、summary 缺失回落 sceneName
 *   - 加载中即使为空也不出空态；finally 复位 loading
 *   - res.data 缺 rows 回落、reject 进 catch 清空
 *   - 点卡片跳服务详情
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountRsv, ok, pageOk, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

/**
 * 四张卡覆盖全部分支：
 *   s1 有封面 + 有 summary，属场景 r1
 *   s2 同属 r1（验证 sceneId 去重）、summary 为空 → 回落 sceneName
 *   s3 属 r2 但无 sceneName → 侧栏名回落 ''
 *   s4 无 sceneId → 不进侧栏；summary/sceneName 皆空
 */
const CATALOG: Api.Reservation.ServiceCatalogItem[] = [
  {
    id: 's1',
    name: '会议室',
    bizForm: 'booking',
    slotMode: 'range',
    resourceType: 'room',
    sceneId: 'r1',
    sceneName: '会议',
    coverUrl: 'http://a/1.png',
    summary: '可约'
  },
  {
    id: 's2',
    name: '投影仪',
    bizForm: 'booking',
    slotMode: 'range',
    resourceType: 'device',
    sceneId: 'r1',
    sceneName: '会议',
    summary: ''
  },
  { id: 's3', name: '打印机', bizForm: 'booking', slotMode: 'range', resourceType: 'device', sceneId: 'r2' },
  { id: 's4', name: '公共设备', bizForm: 'booking', slotMode: 'range', resourceType: 'device' }
];

async function mountPage() {
  const mod = await import('@/views/_business/reservation/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  const { routerPush } = await import('./reservation-harness');
  return { fetchServiceCatalog: vi.mocked(rsv.fetchServiceCatalog), routerPush };
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  vi.clearAllMocks();
  errSpy.mockClear();
});

// 预热：把首次 SFC transform 成本挪出用例，否则首个用例会撞 10s testTimeout
beforeAll(async () => {
  await import('@/views/_business/reservation/index.vue');
}, 60_000);

describe('reservation 服务广场', () => {
  it('挂载即拉 50 条目录，场景侧栏按 sceneId 去重、缺 sceneName 回落空串', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(fetchServiceCatalog).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50 });

    // 侧栏 = 「全部」+ r1 + r2（s1/s2 同 sceneId 只出一个；s4 无 sceneId 被排除）
    const buttons = wrapper.findAllComponents({ name: 'NButton' });
    expect(buttons).toHaveLength(3);
    expect(buttons[0].props('type')).toBe('primary'); // sceneId 为空 → 「全部」高亮
    expect(buttons[1].text()).toBe('会议');
    expect(buttons[2].text()).toBe(''); // sceneName 缺失回落 ''

    expect(wrapper.findAll('.rsv-plaza__card')).toHaveLength(4);
    // 只有 s1 有封面
    expect(wrapper.findAll('.rsv-plaza__cover')).toHaveLength(1);
    expect(wrapper.text()).toContain('可约');
  });

  it('点场景按钮按 sceneId 过滤，再点「全部」恢复全量', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAllComponents({ name: 'NButton' })[1].trigger('click'); // r1
    await flushPromises();
    expect(wrapper.findAll('.rsv-plaza__card')).toHaveLength(2);
    expect(wrapper.findAllComponents({ name: 'NButton' })[1].props('type')).toBe('primary');
    expect(wrapper.findAllComponents({ name: 'NButton' })[2].props('type')).toBe('default');

    await wrapper.findAllComponents({ name: 'NButton' })[0].trigger('click'); // 全部
    await flushPromises();
    expect(wrapper.findAll('.rsv-plaza__card')).toHaveLength(4);
    expect(wrapper.findAllComponents({ name: 'NButton' })[0].props('type')).toBe('primary');
  });

  it('搜索关键字按名称过滤，无命中且非加载中时出空态', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.n-input').setValue('打印');
    await flushPromises();
    expect(wrapper.findAll('.rsv-plaza__card')).toHaveLength(1);
    expect(wrapper.text()).toContain('打印机');

    await wrapper.find('.n-input').setValue('zzz');
    await flushPromises();
    expect(wrapper.findAll('.rsv-plaza__card')).toHaveLength(0);
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('场景与关键字同时生效（AND 语义，两条短路都走到）', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAllComponents({ name: 'NButton' })[1].trigger('click'); // r1 → s1、s2
    await wrapper.find('.n-input').setValue('投影');
    await flushPromises();

    // s1 场景命中但名称不含「投影」被剔除；s2 两条都命中
    expect(wrapper.findAll('.rsv-plaza__card')).toHaveLength(1);
    expect(wrapper.text()).toContain('投影仪');
  });

  it('加载中即使列表为空也不显示空态，加载结束后才出空态', async () => {
    const { fetchServiceCatalog } = await api();
    let release: (v: unknown) => void = () => {};
    fetchServiceCatalog.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        }) as never
    );

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NSpin' }).props('show')).toBe(true);
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(false);

    release(ok({ rows: [], total: 0 }));
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NSpin' }).props('show')).toBe(false);
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('响应体缺 rows 时回落空数组', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(wrapper.findAllComponents({ name: 'NButton' })).toHaveLength(1); // 只有「全部」
  });

  it('拉取抛错时吞掉异常、清空列表并留日志，loading 复位', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[reservation] load failed:', expect.any(Error));
    expect(wrapper.findComponent({ name: 'NSpin' }).props('show')).toBe(false);
    expect(wrapper.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('点卡片跳服务详情并带上 serviceId', async () => {
    const { fetchServiceCatalog, routerPush } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.rsv-plaza__card').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/detail?serviceId=s1');
  });
});
