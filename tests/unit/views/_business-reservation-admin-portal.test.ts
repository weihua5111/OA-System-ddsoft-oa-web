/**
 * admin/portal/index.vue —— 门户品牌配置页（列表 + 编辑抽屉 + 实时预览）。
 *
 * 覆盖点（按源码分支逐条对齐）：
 *   - load：`res.data?.rows ?? []` 的「有 rows / data 为 null / data 无 rows」三条落值路径 + reject 进 catch
 *   - edit 复制整行（满字段）与复制缺字段行（各控件走 `?? 默认值` 右侧兜底）
 *   - create 建新门户：portalKey 为空 → 预览 iframe 不渲染（v-if 假）
 *   - 输入通道：每个 NInput / NSelect / NColorPicker 的 update:value 都要真实写回 editing
 *   - layoutBlocks 原生 textarea 的 `|| '[]'` 两侧（空串回落 / 合法 JSON 解析）
 *   - save 四条出口：成功关抽屉并刷新、业务错误保留抽屉、reject 进 catch、saving 重入
 *   - 按钮文案走门户文案（配置 → 兜底表），界面上不能出现 action.save 这类内部键
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk, portalConfig, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

// 同一 spy 实例跨用例复用，beforeEach 只清记录（重复 spyOn 会残留上一用例的调用）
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

/** 一个字段齐全的门户行：编辑它可覆盖所有 `?? 默认值` 的左侧分支 */
const FULL = {
  id: 'p1',
  portalKey: 'bk',
  bizForm: 'booking',
  siteName: '预约中心',
  siteSubtitle: '副标题',
  heroTitle: '欢迎光临',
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
/** 只带 id 的行：编辑它可覆盖所有 `?? 默认值` 的右侧分支与 `heroTitle || 'hero'` 的兜底 */
const PARTIAL = { id: 'p2' };

function btn(w: W, text: string, index = 0) {
  return w.findAllComponents({ name: 'NButton' }).filter(b => b.text() === text)[index];
}

/** 按 label 文本定位表单控件（label 文本可能带上 option 文案，用 startsWith 前缀匹配） */
function field(w: W, label: string) {
  const lab = w.findAll('.pa__form label').find(l => l.text().startsWith(label));
  return lab!.find('textarea, select, input');
}

/** 原生 layoutBlocks textarea（stub 的 NInput 会渲染成 .n-input，排除掉） */
function layoutArea(w: W) {
  return w.findAll('.pa__form textarea').filter(t => !t.classes('n-input'))[0];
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

    // 分页参数形状固定
    expect(a.page).toHaveBeenCalledWith({ pageNum: 1, pageSize: 20 });
    // data 为 null：`res.data?.rows` 与 `?? []` 两条兜底同时命中
    expect(w.findAll('.pa__row')).toHaveLength(0);
    expect(w.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(w.find('.pa__editor').exists()).toBe(false);
  });

  it('data 存在但没有 rows 字段时同样回落空数组', async () => {
    const a = await api();
    a.page.mockResolvedValue(ok({ total: 0 }) as never);

    const w = await mountPage();
    await flushPromises();

    // `?.` 走左侧（data 非空）但 `?? []` 走右侧（rows 为 undefined）
    expect(w.findAll('.pa__row')).toHaveLength(0);
    expect(w.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
  });

  it('列表有数据时逐行渲染色块/名称/形态，空态隐藏', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL, PARTIAL]) as never);

    const w = await mountPage();
    await flushPromises();

    expect(w.findAll('.pa__row')).toHaveLength(2);
    expect(w.findComponent({ name: 'NEmpty' }).exists()).toBe(false);
    expect(w.findAll('.pa__row')[0].text()).toContain('预约中心');
    expect(w.findAll('.pa__row')[0].text()).toContain('bk');
    // 色块背景取行内 brandColor（预览/列表同源）
    expect(w.findAll('.pa__row')[0].find('.pa__swatch').attributes('style')).toContain('rgb(17, 34, 51)');
  });

  it('列表接口 reject 时吞异常、置空列表并留日志', async () => {
    const a = await api();
    a.page.mockRejectedValue(new Error('offline'));

    const w = await mountPage();
    await flushPromises();

    expect(w.findComponent({ name: 'NEmpty' }).exists()).toBe(true);
    expect(errSpy).toHaveBeenCalledWith('[admin/portal] load failed:', expect.any(Error));
  });

  it('点「+ add portal」建新门户：字段走 create 默认值，portalKey 为空时预览 iframe 不渲染', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([]) as never);

    const w = await mountPage();
    await flushPromises();

    await btn(w, '+ add portal')!.trigger('click');
    expect(w.find('.pa__editor').exists()).toBe(true);

    expect((field(w, 'portalKey').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'siteName').element as HTMLTextAreaElement).value).toBe('');
    // siteSubtitle / heroTitle / noticeText 在 create 里没赋值 → 覆盖 `?? ''` 右侧
    expect((field(w, 'siteSubtitle').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'heroTitle').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'noticeText').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'bizForm').element as HTMLSelectElement).value).toBe('booking');
    expect((field(w, 'brand').element as HTMLInputElement).value).toBe('#0ea5e9');
    expect((field(w, 'accent').element as HTMLInputElement).value).toBe('#22d3ee');
    expect((field(w, 'radius').element as HTMLSelectElement).value).toBe('rounded');
    expect((layoutArea(w).element as HTMLTextAreaElement).value).toBe('[]');
    // portalKey 为空 → iframe 的 v-if 为假
    expect(w.find('.pa__iframe').exists()).toBe(false);
    // 预览兜底：heroTitle 为空时显示占位 'hero'
    expect(w.find('.pa__mock-hero').text()).toBe('hero');
  });

  it('点行内「编辑」复制整行，预览 iframe 指向 /portal/rsvp/{portalKey}', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL, PARTIAL]) as never);

    const w = await mountPage();
    await flushPromises();

    await w.findAll('.pa__row')[0].findComponent({ name: 'NButton' }).trigger('click');

    expect((field(w, 'portalKey').element as HTMLTextAreaElement).value).toBe('bk');
    expect((field(w, 'siteName').element as HTMLTextAreaElement).value).toBe('预约中心');
    expect((field(w, 'heroTitle').element as HTMLTextAreaElement).value).toBe('欢迎光临');
    expect(w.find('.pa__mock-nav').text()).toBe('预约中心');
    expect(w.find('.pa__mock-hero').text()).toBe('欢迎光临');
    // 预览地址必须带 rsvp/ 一段（与 elegant-router 注册路径一致，否则恒 404）
    expect(w.find('.pa__iframe').attributes('src')).toBe('/portal/rsvp/bk');
  });

  it('编辑缺字段的行：各控件回落到默认值，iframe 不渲染', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL, PARTIAL]) as never);

    const w = await mountPage();
    await flushPromises();

    await w.findAll('.pa__row')[1].findComponent({ name: 'NButton' }).trigger('click');

    expect((field(w, 'portalKey').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'siteName').element as HTMLTextAreaElement).value).toBe('');
    expect((field(w, 'bizForm').element as HTMLSelectElement).value).toBe('booking');
    expect((field(w, 'brand').element as HTMLInputElement).value).toBe('#000000');
    expect((field(w, 'accent').element as HTMLInputElement).value).toBe('#000000');
    expect((field(w, 'radius').element as HTMLSelectElement).value).toBe('rounded');
    expect((layoutArea(w).element as HTMLTextAreaElement).value).toBe('[]');
    expect(w.find('.pa__iframe').exists()).toBe(false);
  });

  it('各输入控件 update:value 真实写回 editing（文本/下拉/取色/layoutBlocks JSON 解析）', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);

    const w = await mountPage();
    await flushPromises();
    await w.findAll('.pa__row')[0].findComponent({ name: 'NButton' }).trigger('click');

    // 文本通道
    await field(w, 'portalKey').setValue('bk2');
    await field(w, 'siteName').setValue('新站点');
    await field(w, 'siteSubtitle').setValue('新副标题');
    await field(w, 'heroTitle').setValue('新标题');
    await field(w, 'noticeText').setValue('新公告');
    // 下拉通道（stub 是原生 select，必须选已存在的 option）
    await field(w, 'bizForm').setValue('repair');
    await field(w, 'radius').setValue('rounded');
    // 取色通道
    await field(w, 'brand').setValue('#123456');
    await field(w, 'accent').setValue('#654321');

    expect((field(w, 'portalKey').element as HTMLTextAreaElement).value).toBe('bk2');
    expect((field(w, 'siteName').element as HTMLTextAreaElement).value).toBe('新站点');
    expect((field(w, 'siteSubtitle').element as HTMLTextAreaElement).value).toBe('新副标题');
    expect((field(w, 'heroTitle').element as HTMLTextAreaElement).value).toBe('新标题');
    expect((field(w, 'noticeText').element as HTMLTextAreaElement).value).toBe('新公告');
    expect((field(w, 'bizForm').element as HTMLSelectElement).value).toBe('repair');
    expect((field(w, 'radius').element as HTMLSelectElement).value).toBe('rounded');
    expect((field(w, 'brand').element as HTMLInputElement).value).toBe('#123456');
    expect((field(w, 'accent').element as HTMLInputElement).value).toBe('#654321');
    // 预览随编辑实时生效；portalKey 改为非空后 iframe 才出现
    expect(w.find('.pa__mock-nav').text()).toBe('新站点');
    expect(w.find('.pa__mock-hero').text()).toBe('新标题');
    expect(w.find('.pa__iframe').attributes('src')).toBe('/portal/rsvp/bk2');
  });

  it('layoutBlocks 原生 textarea：空串回落 []，合法 JSON 被解析回写', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);

    const w = await mountPage();
    await flushPromises();
    await w.findAll('.pa__row')[0].findComponent({ name: 'NButton' }).trigger('click');

    // 清空 → `|| '[]'` 右侧兜底，不能抛 JSON.parse 空串异常
    await layoutArea(w).setValue('');
    await layoutArea(w).trigger('change');
    expect((layoutArea(w).element as HTMLTextAreaElement).value).toBe('[]');

    // 合法 JSON → 解析后回写，再序列化展示
    await layoutArea(w).setValue('[{"type":"notice","enabled":true,"order":1}]');
    await layoutArea(w).trigger('change');
    expect((layoutArea(w).element as HTMLTextAreaElement).value).toBe('[{"type":"notice","enabled":true,"order":1}]');
  });

  it('保存成功：关闭抽屉并把编辑值 POST 出去，随后刷新列表', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    a.save.mockResolvedValue(ok(null) as never);

    const w = await mountPage();
    await flushPromises();
    await w.findAll('.pa__row')[0].findComponent({ name: 'NButton' }).trigger('click');
    await field(w, 'siteName').setValue('改过的名字');
    await btn(w, '保存')!.trigger('click');
    await flushPromises();

    // payload 形状：整份 editing 透传，且带上了刚改的字段
    expect(a.save).toHaveBeenCalledTimes(1);
    expect(a.save.mock.calls[0][0]).toMatchObject({ id: 'p1', siteName: '改过的名字', portalKey: 'bk' });
    expect(w.find('.pa__editor').exists()).toBe(false);
    // 成功后 load() 重新拉列表：初次 + 刷新
    expect(a.page).toHaveBeenCalledTimes(2);
  });

  it('保存返回业务错误时保留抽屉，便于用户重试', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    a.save.mockResolvedValue(fail('portalKey 重复') as never);

    const w = await mountPage();
    await flushPromises();
    await w.findAll('.pa__row')[0].findComponent({ name: 'NButton' }).trigger('click');
    await btn(w, '保存')!.trigger('click');
    await flushPromises();

    expect(w.find('.pa__editor').exists()).toBe(true);
    // 业务错误不刷新列表
    expect(a.page).toHaveBeenCalledTimes(1);
  });

  it('保存 reject 进 catch 留日志，saving 复位（按钮恢复可点）', async () => {
    const a = await api();
    a.page.mockResolvedValue(pageOk([FULL]) as never);
    a.save.mockRejectedValue(new Error('500'));

    const w = await mountPage();
    await flushPromises();
    await w.findAll('.pa__row')[0].findComponent({ name: 'NButton' }).trigger('click');
    await btn(w, '保存')!.trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[admin/portal] save failed:', expect.any(Error));
    // finally 复位 saving：按钮不应还停在 loading/disabled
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
    await w.findAll('.pa__row')[0].findComponent({ name: 'NButton' }).trigger('click');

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
    // 门户配置里自定义了 actionLabels → 页面必须优先取配置，而不是硬编码
    const { usePortalStore } = await import('@/store/modules/reservation');
    usePortalStore().config = portalConfig({ actionLabels: { edit: '修改', save: '存盘' } }) as never;

    const w = await mountPage();
    await flushPromises();

    expect(btn(w, '修改')).toBeTruthy();
    await w.findAll('.pa__row')[0].findComponent({ name: 'NButton' }).trigger('click');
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
    await w.findAll('.pa__row')[0].findComponent({ name: 'NButton' }).trigger('click');
    expect(btn(w, '保存')).toBeTruthy();
    expect(w.text()).not.toContain('edit');
  });
});
