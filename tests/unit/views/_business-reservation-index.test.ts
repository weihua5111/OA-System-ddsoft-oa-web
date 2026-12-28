/**
 * reservation/index.vue —— 服务广场（门户 Hero + 场景分类 + 搜索 + 服务卡片墙）。
 *
 * 20261228-chenweihua 随页面重做同步更新：
 *   - 门户主视觉取自 portal config，缺省回落站点名与默认副标题；快捷入口缺省三条
 *   - 当前门户形态的服务排最前（排序稳定），场景交集/关键字 AND 过滤
 *   - 加载中展示骨架屏不展示空态；加载失败展示失败态并可重试
 *   - 卡片点击 / 查看详情都进服务详情；主按钮进预约下单并带 serviceId
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountRsv, ok, pageOk, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

const CATALOG: Api.Reservation.ServiceCatalogItem[] = [
  {
    id: 's1',
    name: '会议室',
    bizForm: 'workorder',
    slotMode: 'interval',
    resourceType: 'asset',
    sceneId: 'r1',
    sceneName: '会议',
    summary: '可约'
  },
  {
    id: 's2',
    name: '投影仪',
    bizForm: 'booking',
    slotMode: 'quota',
    resourceType: 'person',
    sceneId: 'r1',
    sceneName: '会议',
    summary: '借用投影仪'
  },
  { id: 's3', name: '打印机', bizForm: 'booking', slotMode: 'session', resourceType: 'virtual', sceneId: 'r2' },
  { id: 's4', name: '公共设备', bizForm: 'repair', slotMode: 'quota', resourceType: 'asset' }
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

function cardIds(wrapper: Awaited<ReturnType<typeof mountPage>>) {
  return wrapper.findAll('.rsv-svc').map(c => c.attributes('data-service-id'));
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  vi.clearAllMocks();
  errSpy.mockClear();
});

beforeAll(async () => {
  await import('@/views/_business/reservation/index.vue');
}, 60_000);

describe('reservation 服务广场', () => {
  it('挂载拉 50 条目录，当前门户（booking）服务排前，场景分类按 sceneId 去重并统计数量', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(fetchServiceCatalog).toHaveBeenCalledWith({ pageNum: 1, pageSize: 50 });
    // booking 的 s2、s3 排在最前，其余维持原顺序
    expect(cardIds(wrapper)).toEqual(['s2', 's3', 's1', 's4']);
    // 场景分类：全部 + r1(2) + r2(1)；s4 无 sceneId 不产生分类
    const chips = wrapper.findAll('.scene-chip').map(c => c.text().replace(/\s+/g, ''));
    expect(chips.join('|')).toContain('全部4');
    expect(chips.join('|')).toContain('会议2');
    expect(chips.join('|')).toContain('综合服务1');
    // 门户主视觉与快捷入口默认渲染
    expect(wrapper.find('.plaza-hero__title').text()).toBeTruthy();
    expect(wrapper.findAll('.plaza-hero__quick').length).toBe(3);
    // 当前门户标记：两张 booking 卡片
    expect(wrapper.findAll('.rsv-svc.is-current')).toHaveLength(2);
  });

  it('点场景分类按 sceneId 过滤，再点「全部」恢复', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAll('.scene-chip')[1].trigger('click');
    expect(cardIds(wrapper).sort()).toEqual(['s1', 's2']);
    expect(wrapper.findAll('.scene-chip')[1].classes('active')).toBe(true);

    await wrapper.findAll('.scene-chip')[0].trigger('click');
    expect(wrapper.findAll('.rsv-svc')).toHaveLength(4);
  });

  it('关键字按名称/摘要过滤，无命中显示空态并可一键清空筛选', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.find('.n-input').setValue('投影');
    await flushPromises();
    expect(cardIds(wrapper)).toEqual(['s2']);

    await wrapper.find('.n-input').setValue('zzz');
    await flushPromises();
    expect(wrapper.findAll('.rsv-svc')).toHaveLength(0);
    expect(wrapper.find('.rsv-empty').exists()).toBe(true);

    // 空态里的「清空筛选条件」恢复全量
    await wrapper.find('.rsv-empty .n-button').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.rsv-svc')).toHaveLength(4);
  });

  it('场景与关键字同时生效（AND 语义）', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAll('.scene-chip')[1].trigger('click'); // r1 → s1、s2
    await wrapper.find('.n-input').setValue('投影');
    await flushPromises();
    expect(cardIds(wrapper)).toEqual(['s2']);
  });

  it('加载中展示骨架屏而非空态，加载结束后空列表才出空态', async () => {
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

    expect(wrapper.findAll('.plaza-sk').length).toBe(6);
    expect(wrapper.find('.rsv-empty').exists()).toBe(false);

    release(ok({ rows: [], total: 0 }));
    await flushPromises();

    expect(wrapper.findAll('.plaza-sk').length).toBe(0);
    expect(wrapper.find('.rsv-empty').exists()).toBe(true);
  });

  it('响应体缺 rows 时回落空数组并展示空态', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findAll('.rsv-svc')).toHaveLength(0);
    expect(wrapper.find('.rsv-empty').exists()).toBe(true);
  });

  it('拉取抛错时吞掉异常并展示失败态，点重新加载可恢复', async () => {
    const { fetchServiceCatalog } = await api();
    fetchServiceCatalog.mockRejectedValueOnce(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[reservation] load failed:', expect.any(Error));
    expect(wrapper.find('.rsv-empty').text()).toContain('服务列表加载失败');

    fetchServiceCatalog.mockResolvedValueOnce(pageOk(CATALOG, 4) as never);
    await wrapper.find('.rsv-empty .n-button').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('.rsv-svc')).toHaveLength(4);
  });

  it('点卡片/查看详情跳服务详情，点主按钮跳预约下单并带 serviceId', async () => {
    const { fetchServiceCatalog, routerPush } = await api();
    fetchServiceCatalog.mockResolvedValue(pageOk(CATALOG, 4) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const first = wrapper.findAll('.rsv-svc')[0];
    await first.trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/detail?serviceId=s2');

    await first.find('.card__more').trigger('click');
    expect(routerPush).toHaveBeenCalledWith('/reservation/detail?serviceId=s2');

    await first.find('.card__foot .n-button').trigger('click');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/book', query: { serviceId: 's2' } });
  });
});
