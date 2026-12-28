/**
 * admin/portal/index.vue —— 门户品牌配置页（卡片列表 + 抽屉编辑 + 独立预览弹层）。
 *
 * 20261228-chenweihua：由「左右分栏 + 内嵌实时预览」改为「卡片清单 + 抽屉表单 + 预览弹层」，
 * 表单字段由 TEXT_FIELDS 配置数组驱动（#tab 走插槽，无 NTabPane）。
 *
 * 覆盖点：
 *   - load：`res.data?.rows ?? []` 的「有 rows / data 为 null / data 无 rows」三条落值路径
 *     + res.error / reject 均置失败态并展示 RsvEmpty
 *   - 列表卡片：色块取行内 brandColor、bizLabel 中文化、默认门户 chip、meta 信息
 *   - create 建新门户：字段走 create 默认值（含 brandColor/accentColor/radiusStyle/layoutBlocks）
 *   - edit 复制整行（满字段）与复制缺字段行（控件走 `?? 默认值` 兜底）
 *   - 输入回写：文本 / 下拉 / 取色 / 快捷入口增删改 / layoutBlocks JSON 校验
 *   - 保存四条出口：portalKey 空校验、成功关抽屉并刷新、业务错误留抽屉、reject 留日志、saving 重入
 *   - 预览弹层：取行内配置渲染 mock 区，portalKey 非空才渲染 iframe（/portal/rsvp/{key}），
 *     关闭弹层清空预览目标
 *   - 按钮文案走门户文案（配置 → 兜底表），界面上不出现 action.save 这类内部键
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PORTAL_KEY } from '@/hooks/reservation';
import { fail, mountRsv, ok, pageOk, portalConfig, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/admin/portal/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return rsv.portalAdminApi as unknown as {
    page: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    saveCopy: ReturnType<typeof vi.fn>;
  };
}

type W = Awaited<ReturnType<typeof mountPage>>;

/** 字段齐全的门户行：编辑它可覆盖所有 `?? 默认值` 的左侧分支 */
const FULL = {
  id: 'p1',
  portalKey: 'bk',
  bizForm: 'booking',
  siteName: '预约中心',
  siteSubtitle: '副标题',
  heroTitle: '欢迎光临',
  heroSubtitle: '首页副标题',
  noticeText: '公告',
  brandColor: '#112233',
  accentColor: '#445566',
  radiusStyle: 'flat',
  density: 'compact',
  themeMode: 'light',
  bannerUrls: [],
  quickEntries: [],
  layoutBlocks: [{ type: 'banner' }],
  navLabels: {},
  actionLabels: {},
  statusLabels: {}
};
/** 只带 id 的行：编辑它可覆盖所有 `?? 默认值` 的右侧分支 */
const PARTIAL = { id: 'p2' };

function btn(w: W, text: string, index = 0) {
  return w.findAllComponents({ name: 'NButton' }).filter(b => b.text() === text)[index];
}

function rowBtn(w: W, rowIndex: number, text: string) {
  return w
    .findAll('.pa__row')
    [rowIndex].findAllComponents({ name: 'NButton' })
    .filter(b => b.text() === text)[0];
}

function field(w: W, cls: string) {
  return w.find(`.pa__f-${cls}`);
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
  vi.clearAllMocks();
});

describe('admin/portal 门户品牌页', () => {
  it('挂载即拉列表，data 为 null 时回落空数组并渲染空态', async () => {
    const a = await api();
    a.page.mockResolvedValue(ok(null) as never);

    const w = await mountPage();
    await flushPromises();

    expect(a.page).toHaveBeenCalledWith({ pageNum: 1, pageSize: 20 });
    expect(w.findAll('.pa__row')).toHaveLength(0);
    expect(w.find('.rsv-empty__title').text()).toBe('暂无门户配置');
    expect(w.find('.n-drawer').exists()).toBe(false);
  });

  it('data 存在但没有 rows 字段时同样回落空数组', async () => {
    const a = await api();
    a.page.mockResolvedValue(ok({ total: 0 }) as never);

    const w = await mountPage();
    await flushPromises();

    expect(w.findAll('.pa__row')).toHaveLength(0);
    expect(w.find('.rsv-empty__title').text()).toBe('暂无门户配置');
  });

  it('列表接口 reject 时置失败态并留日志', async () => {
    const a = await api();
    a.page.mockRejectedValue(new Error('offline'));

    const w = await mountPage();
    await flushPromises();

    expect(w.find('.rsv-empty__title').text()).toBe('门户列表加载失败');
    expect(errSpy).toHaveBeenCalledWith('[admin/portal] load failed:', expect.any(Error));
  });

  it('业务错误（res.error）进入失败态但不记控制台错误', async () => {
    const a = await api();
    a.page.mockResolvedValue(fail('no auth') as never);

    const w = await mountPage();
    await flushPromises();

    expect(w.find('.rsv-empty__title').text()).toBe('门户列表加载失败');
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('列表有数据时渲染门户卡片：色块/名称/形态/默认标记/meta 与统计卡', async () => {
    const a = await api();
    const DEFAULT_ROW = { id: 'p3', portalKey: DEFAULT_PORTAL_KEY, siteName: '默认门户', bizForm: 'booking' };
    a.page.mockResolvedValue(pageOk([FULL, PARTIAL, DEFAULT_ROW]) as never);

    const w = await mountPage();
    await flushPromises();

    expect(w.findAll('.pa__row')).toHaveLength(3);
    const first = w.findAll('.pa__row')[0];
    expect(first.text()).toContain('预约中心');
    expect(first.text()).toContain('标识 bk');
    expect(first.text()).toContain('会议空间预约');
    expect(first.text()).toContain('主色 #112233');
    expect(first.text()).toContain('首页标题 欢迎光临');
    expect(first.find('.pa__swatch').attributes('style')).toContain('rgb(17, 34, 51)');
    expect(w.findAll('.pa__row')[2].text()).toContain('默认门户');
    // 3 张统计卡：门户总数 3 / 覆盖形态 1 / 快捷入口总数 0
    expect(w.findAll('.rsv-stat__value').map(v => v.text())).toEqual(['3', '1', '0']);
  });

  it('点「新增门户」建新门户：字段走 create 默认值', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([]) as never);

    const w = await mountPage();
    await flushPromises();

    await btn(w, '新增门户')!.trigger('click');
    expect(w.find('.n-drawer').exists()).toBe(true);
    expect(w.find('.pa__editor').exists()).toBe(true);

    expect((field(w, 'portalKey').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'siteName').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'siteSubtitle').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'heroTitle').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'noticeText').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'bizForm').element as HTMLSelectElement).value).toBe('booking');
    expect((field(w, 'brand').element as HTMLInputElement).value).toBe('#0ea5e9');
    expect((field(w, 'accent').element as HTMLInputElement).value).toBe('#22d3ee');
    expect((field(w, 'radius').element as HTMLSelectElement).value).toBe('rounded');
    expect((w.find('.pa__blocks').element as HTMLTextAreaElement).value).toBe('[]');
    expect(w.find('.pa__entries').exists()).toBe(false);
  });

  it('点行内「编辑」复制整行，缺字段行回落到默认值', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL, PARTIAL]) as never);

    const w = await mountPage();
    await flushPromises();

    await rowBtn(w, 0, '编辑').trigger('click');
    expect((field(w, 'portalKey').element as HTMLTextAreaElement).value).toBe('bk');
    expect((field(w, 'siteName').element as HTMLTextAreaElement).value).toBe('预约中心');
    expect((field(w, 'heroTitle').element as HTMLTextAreaElement).value).toBe('欢迎光临');
    expect((field(w, 'brand').element as HTMLInputElement).value).toBe('#112233');
    expect((w.find('.pa__blocks').element as HTMLTextAreaElement).value).toBe('[{"type":"banner"}]');

    // 关闭抽屉后编辑缺字段行
    await btn(w, '取消')!.trigger('click');
    expect(w.find('.n-drawer').exists()).toBe(false);

    await rowBtn(w, 1, '编辑').trigger('click');
    expect((field(w, 'portalKey').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'siteName').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'bizForm').element as HTMLSelectElement).value).toBe('booking');
    expect((field(w, 'brand').element as HTMLInputElement).value).toBe('#000000');
    expect((field(w, 'accent').element as HTMLInputElement).value).toBe('#000000');
    expect((field(w, 'radius').element as HTMLSelectElement).value).toBe('rounded');
    expect((w.find('.pa__blocks').element as HTMLTextAreaElement).value).toBe('[]');
  });

  it('各输入控件 update:value 真实写回 editing 并可随保存提交', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    a.save.mockResolvedValue(ok(null) as never);

    const w = await mountPage();
    await flushPromises();
    await rowBtn(w, 0, '编辑').trigger('click');

    await field(w, 'portalKey').setValue('bk2');
    await field(w, 'siteName').setValue('新站点');
    await field(w, 'siteSubtitle').setValue('新副标题');
    await field(w, 'heroTitle').setValue('新标题');
    await field(w, 'heroSubtitle').setValue('新首页副标题');
    await field(w, 'noticeText').setValue('新公告');
    await field(w, 'bizForm').setValue('repair');
    await field(w, 'radius').setValue('rounded');
    await field(w, 'brand').setValue('#123456');
    await field(w, 'accent').setValue('#654321');
    await flushPromises();

    expect((field(w, 'portalKey').element as HTMLTextAreaElement).value).toBe('bk2');
    expect((field(w, 'noticeText').element as HTMLTextAreaElement).value).toBe('新公告');
    expect((field(w, 'bizForm').element as HTMLSelectElement).value).toBe('repair');
    expect((field(w, 'radius').element as HTMLSelectElement).value).toBe('rounded');
    expect((field(w, 'brand').element as HTMLInputElement).value).toBe('#123456');

    await btn(w, '保存')!.trigger('click');
    await flushPromises();
    expect(a.save.mock.calls[0][0]).toMatchObject({
      id: 'p1',
      portalKey: 'bk2',
      siteName: '新站点',
      heroSubtitle: '新首页副标题',
      bizForm: 'repair',
      radiusStyle: 'rounded',
      brandColor: '#123456',
      accentColor: '#654321'
    });
  });

  it('快捷入口：预置项回显、字段修改写回、移除后显示空提示、可新增', async () => {
    const a = await api();
    const withEntries = {
      ...FULL,
      quickEntries: [{ bizForm: 'booking', icon: 'grid', title: '我的预约', route: '/reservation/my' }]
    };
    a.page.mockResolvedValue(pageOk([withEntries]) as never);
    a.save.mockResolvedValue(ok(null) as never);

    const w = await mountPage();
    await flushPromises();
    await rowBtn(w, 0, '编辑').trigger('click');

    expect(w.findAll('.pa__entry')).toHaveLength(1);
    expect((w.find('.pa__entry-title').element as HTMLTextAreaElement).value).toBe('我的预约');
    expect((w.find('.pa__entry-route').element as HTMLTextAreaElement).value).toBe('/reservation/my');
    expect((w.find('.pa__entry-icon').element as HTMLTextAreaElement).value).toBe('grid');

    await w.find('.pa__entry-title').setValue('预约记录');
    await flushPromises();

    // 移除后显示空提示
    await btn(w, '移除')!.trigger('click');
    await flushPromises();
    expect(w.findAll('.pa__entry')).toHaveLength(0);
    expect(w.text()).toContain('暂无快捷入口');

    // 再添加一个新入口并保存
    await btn(w, '添加入口')!.trigger('click');
    await flushPromises();
    expect(w.findAll('.pa__entry')).toHaveLength(1);

    await btn(w, '保存')!.trigger('click');
    await flushPromises();
    const payload = a.save.mock.calls[0][0] as { quickEntries: Array<Record<string, unknown>> };
    expect(payload.quickEntries).toEqual([{ bizForm: 'booking', icon: 'grid', title: '', route: '' }]);
  });

  it('layoutBlocks 原生 textarea：空串回落 []，合法 JSON 被解析回写，非法 JSON 不改动配置', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    a.save.mockResolvedValue(ok(null) as never);

    const w = await mountPage();
    await flushPromises();
    await rowBtn(w, 0, '编辑').trigger('click');
    const area = w.find('.pa__blocks');

    // 清空 → `|| '[]'` 兜底，不能抛 JSON.parse 空串异常
    await area.setValue('');
    await area.trigger('change');
    expect((w.find('.pa__blocks').element as HTMLTextAreaElement).value).toBe('[]');

    // 合法 JSON → 解析后回写
    await area.setValue('[{"type":"notice"}]');
    await area.trigger('change');
    expect((w.find('.pa__blocks').element as HTMLTextAreaElement).value).toBe('[{"type":"notice"}]');

    // 非法 JSON → 只提示不覆盖已有配置（保存仍是上一次合法值）
    await area.setValue('{bad');
    await area.trigger('change');
    await btn(w, '保存')!.trigger('click');
    await flushPromises();
    expect(a.save.mock.calls[0][0]).toMatchObject({ layoutBlocks: [{ type: 'notice' }] });
  });

  it('预览弹层：按行内配置渲染 mock 区，portalKey 非空才渲染 iframe（/portal/rsvp/{key}）', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL, PARTIAL]) as never);

    const w = await mountPage();
    await flushPromises();

    await rowBtn(w, 0, '预览').trigger('click');
    expect(w.find('.n-modal').exists()).toBe(true);
    expect(w.find('.pa__mock-nav').text()).toBe('预约中心');
    expect(w.find('.pa__mock-hero').text()).toBe('欢迎光临');
    expect(w.find('.pa__mock-hero').attributes('style')).toContain('rgb(17, 34, 51)');
    expect(w.find('.pa__iframe').attributes('src')).toBe('/portal/rsvp/bk');

    // 关闭弹层
    await w.find('.n-modal__close').trigger('click');
    expect(w.find('.n-modal').exists()).toBe(false);

    // 缺 portalKey 的行：主标题走占位文案，iframe 不渲染
    await rowBtn(w, 1, '预览').trigger('click');
    expect(w.find('.pa__mock-hero').text()).toBe('首页主标题预览');
    expect(w.find('.pa__iframe').exists()).toBe(false);
  });

  it('保存前校验 portalKey 非空：为空时不发请求且抽屉保留', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([]) as never);

    const w = await mountPage();
    await flushPromises();
    await btn(w, '新增门户')!.trigger('click');
    await btn(w, '保存')!.trigger('click');
    await flushPromises();

    expect(a.save).not.toHaveBeenCalled();
    expect(w.find('.n-drawer').exists()).toBe(true);
  });

  it('保存成功：关闭抽屉并刷新列表', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    a.save.mockResolvedValue(ok(null) as never);

    const w = await mountPage();
    await flushPromises();
    await rowBtn(w, 0, '编辑').trigger('click');
    await field(w, 'siteName').setValue('改过的名字');
    await btn(w, '保存')!.trigger('click');
    await flushPromises();

    expect(a.save).toHaveBeenCalledTimes(1);
    expect(a.save.mock.calls[0][0]).toMatchObject({ id: 'p1', siteName: '改过的名字', portalKey: 'bk' });
    expect(w.find('.n-drawer').exists()).toBe(false);
    // 成功后 load() 重新拉列表：初次 + 刷新
    expect(a.page).toHaveBeenCalledTimes(2);
  });

  it('保存返回业务错误时保留抽屉，便于用户重试', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    a.save.mockResolvedValue(fail('portalKey 重复') as never);

    const w = await mountPage();
    await flushPromises();
    await rowBtn(w, 0, '编辑').trigger('click');
    await btn(w, '保存')!.trigger('click');
    await flushPromises();

    expect(w.find('.n-drawer').exists()).toBe(true);
    expect(a.page).toHaveBeenCalledTimes(1);
  });

  it('保存 reject 进 catch 留日志，saving 复位（按钮恢复可点）', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    a.save.mockRejectedValue(new Error('500'));

    const w = await mountPage();
    await flushPromises();
    await rowBtn(w, 0, '编辑').trigger('click');
    await btn(w, '保存')!.trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[admin/portal] save failed:', expect.any(Error));
    expect(btn(w, '保存')!.props('loading')).toBe(false);
  });

  it('保存进行中重入被 saving 守卫拦住', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    let release: (v: unknown) => void = () => {};
    a.save.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const w = await mountPage();
    await flushPromises();
    await rowBtn(w, 0, '编辑').trigger('click');

    const saveBtn = btn(w, '保存')!;
    // loading 会让 stub 渲染成 disabled，DOM 点击不再冒泡，直接从实例派发
    saveBtn.vm.$emit('click');
    await flushPromises();
    saveBtn.vm.$emit('click');
    await flushPromises();

    expect(a.save).toHaveBeenCalledTimes(1);
    release(ok(null));
    await flushPromises();
  });

  it('按钮文案走门户配置 → 兜底表，界面上不出现 action.save 这类内部键', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    const { usePortalStore } = await import('@/store/modules/reservation');
    usePortalStore().config = portalConfig({ actionLabels: { edit: '修改', save: '存盘' } }) as never;

    const w = await mountPage();
    await flushPromises();

    expect(btn(w, '修改')).toBeTruthy();
    await rowBtn(w, 0, '修改').trigger('click');
    expect(btn(w, '存盘')).toBeTruthy();
    expect(w.text()).not.toContain('action.edit');
    expect(w.text()).not.toContain('action.save');
  });

  it('未配置门户文案时回落到通用档（编辑/保存为中文）', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);

    const w = await mountPage();
    await flushPromises();

    expect(btn(w, '编辑')).toBeTruthy();
    await rowBtn(w, 0, '编辑').trigger('click');
    expect(btn(w, '保存')).toBeTruthy();
    expect(w.text()).not.toContain('action.');
  });
});
