/**
 * admin/portal-copy/index.vue —— 门户文案维护页（nav / action / status 三组表格）。
 *
 * 20261228-chenweihua：按键集改由 KEY_LABELS 推导（键名冻结契约不变）；主视图展示中文说明
 * （原始键放 title 属性），支持未保存标记、单行保存/还原、批量保存/还原与加载错误提示。
 *
 * 覆盖点：
 *   - 键名契约：三组表格的原始键（title 属性）与冻结列表逐字一致
 *   - nav/status 两组的每个键都能在 portal-copy 兜底表里取到真实文案（不把裸键当文案渲染）
 *   - loadPage 两条出口：作用域门户与所选不一致才重载、一致则只重拷贝草稿
 *   - loadDraft 的深拷贝：配置缺失走 {} 与默认档，编辑不穿透 store
 *   - 分组切换：status 走「键 + 显示名 + 颜色」表，nav/action 走「键 + 文案」表
 *   - 未保存标记与计数：编辑置脏、行内还原、批量还原、保存成功清脏
 *   - 保存出口：saving 重入守卫、成功清脏、业务错误保脏、reject 留日志并复位
 *   - 分组值落在契约之外时回落到 status
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMON_COPY, PORTAL_DEFAULT_COPY } from '@/store/modules/reservation/portal-copy';
import { PORTAL_KEYS, setActivePortalKey } from '@/hooks/reservation';
import { fail, mountRsv, ok, portalConfig, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

// 本页监听了模块级门户 key，切选中门户后会重新拉配置。
// 用例之间若不复原挂载，上一用例遗留实例会在后续 beforeEach 改 key 时继续发请求，
// 污染「不重复请求」类断言；这里统一在 afterEach 卸载。
const mounted: Array<{ unmount: () => void }> = [];
afterEach(() => {
  while (mounted.length) mounted.pop()?.unmount();
});

async function mountPage(options: Record<string, any> = {}) {
  const mod = await import('@/views/_business/reservation/admin/portal-copy/index.vue');
  const wrapper = mountRsv(mod.default, options);
  mounted.push(wrapper);
  return wrapper;
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    fetchPortalConfig: vi.mocked(rsv.fetchPortalConfig),
    saveCopy: vi.mocked((rsv.portalAdminApi as unknown as Record<string, any>).saveCopy)
  };
}

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

// 与视图里的冻结契约逐字对齐（页面用到的键 = 允许运营编辑的键）
const NAV_KEYS = [
  'home',
  'services',
  'my',
  'knowledge',
  'provider_pending_confirm',
  'provider_pending_service',
  'provider_serving',
  'provider_finished',
  'wb_pending_accept',
  'wb_pending_dispatch',
  'wb_sla_warn'
];
const ACTION_KEYS = [
  'submit',
  'cancel',
  'reschedule',
  'approval',
  'confirm',
  'pay',
  'checkin',
  'dispatch',
  'transfer',
  'grab',
  'provider_confirm',
  'applicant_confirm',
  'start',
  'finish',
  'result_confirm',
  'review',
  'execute_submit',
  'reason'
];
const STATUS_KEYS = [
  'draft',
  'submitted',
  'accepted',
  'assigned',
  'provider_confirmed',
  'confirmed',
  'pending_payment',
  'pending_service_form',
  'ready',
  'servicing',
  'finished',
  'result_confirmed',
  'completed',
  'cancelled',
  'rejected',
  'noshow',
  'expired',
  'passed'
];

/** 页面上渲染出来的原始键（展示的是中文说明，原始键放在 title 属性） */
function renderedKeys(wrapper: Wrapper) {
  return wrapper.findAll('.pc__key').map(e => (e.attributes('title') ?? '').replace('文案键：', ''));
}

function saveAllBtn(wrapper: Wrapper) {
  return wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === '保存全部')[0];
}

function restoreAllBtn(wrapper: Wrapper) {
  return wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === '还原全部')[0];
}

function rowBtn(wrapper: Wrapper, rowIndex: number, text: string) {
  return wrapper
    .findAll('.pc__row')
    [rowIndex].findAllComponents({ name: 'NButton' })
    .filter(b => b.text() === text)[0];
}

/** 切分组：直接派发 NTabs 的 update:value，避开 stub 的 __next__ 假值 */
async function switchGroup(wrapper: Wrapper, g: string) {
  wrapper.findComponent({ name: 'NTabs' }).vm.$emit('update:value', g);
  await flushPromises();
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  // activePortalKey 是模块级单例，跨用例必须复位，否则 selectedPortal 会串味
  setActivePortalKey('booking');
  errSpy.mockClear();
  vi.clearAllMocks();
});

describe('admin/portal-copy 门户文案页', () => {
  it('挂载即按作用域 key 拉配置，status 组渲染 18 条契约键且展示中文说明', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchPortalConfig).toHaveBeenCalledTimes(1);
    expect(a.fetchPortalConfig).toHaveBeenCalledWith('booking');
    // 默认落在 status 组
    expect(renderedKeys(wrapper)).toEqual(STATUS_KEYS);
    expect(wrapper.findAll('.pc__row')).toHaveLength(18);
    expect(wrapper.findAll('.pc__key')[0].text()).toBe('草稿');
    expect(wrapper.findAll('.pc__key')[0].attributes('title')).toBe('文案键：draft');
    // 门户下拉项来自 PORTAL_KEYS 契约（label 已中文化，value 仍是门户 key）
    const PORTAL_LABELS: Record<string, string> = {
      booking: '会议空间预约',
      signup: '活动报名',
      workorder: '工单处理',
      repair: '设施报修',
      onsite: '上门服务'
    };
    expect(wrapper.findComponent({ name: 'NSelect' }).props('options')).toEqual(
      PORTAL_KEYS.map(k => ({ label: PORTAL_LABELS[k] ?? k, value: k }))
    );
  });

  it('nav / action 两组渲染各自的契约键，且不落回裸键文案', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await switchGroup(wrapper, 'nav');
    expect(renderedKeys(wrapper)).toEqual(NAV_KEYS);
    expect(wrapper.findAll('.pc__text-input')).toHaveLength(11);
    expect(wrapper.findAll('.pc__key')[0].text()).toBe('首页');

    await switchGroup(wrapper, 'action');
    expect(renderedKeys(wrapper)).toEqual(ACTION_KEYS);
    expect(wrapper.findAll('.pc__text-input')).toHaveLength(18);
  });

  it('nav / status 的每个键都能在兜底表取到真实文案，绝不把内部键当文案渲染', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // status 组：18 个键全部有兜底文案（否则 store.text 会原样返回键名）
    for (const k of STATUS_KEYS) {
      const copy = PORTAL_DEFAULT_COPY.booking.status[k] ?? COMMON_COPY.status[k];
      expect(copy, `status 键 ${k} 缺少兜底文案`).toBeTruthy();
    }
    expect(wrapper.find('.pc__key').text()).not.toBe('draft');

    await switchGroup(wrapper, 'nav');
    for (const k of NAV_KEYS) {
      const copy = PORTAL_DEFAULT_COPY.booking.nav[k] ?? COMMON_COPY.nav[k];
      expect(copy, `nav 键 ${k} 缺少兜底文案`).toBeTruthy();
    }

    // 表格的文案输入框是待编辑草稿，初值不能是键名本身
    const inputs = wrapper.findAll('.pc__text-input');
    expect(inputs.map(i => (i.element as HTMLTextAreaElement).value)).not.toContain('provider_serving');
    expect(inputs.map(i => (i.element as HTMLTextAreaElement).value)).not.toContain('wb_sla_warn');
  });

  it('配置缺失时草稿走默认档：label 空、颜色中性灰', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect((wrapper.findAll('.pc__status-label')[0].element as HTMLTextAreaElement).value).toBe('');
    expect((wrapper.findAll('.pc__status-color')[0].element as HTMLTextAreaElement).value).toBe('#64748b');
  });

  it('配置已存在且与所选门户一致时不重复请求，直接读配置里的文案', async () => {
    const a = await api();
    const { usePortalStore } = await import('@/store/modules/reservation');
    const store = usePortalStore();
    store.config = portalConfig({
      portalKey: 'booking',
      statusLabels: { draft: { label: '草稿X', color: '#111111' } }
    }) as never;

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchPortalConfig).not.toHaveBeenCalled();
    expect((wrapper.findAll('.pc__status-label')[0].element as HTMLTextAreaElement).value).toBe('草稿X');
    expect((wrapper.findAll('.pc__status-color')[0].element as HTMLTextAreaElement).value).toBe('#111111');
  });

  it('首次拉配置 reject 时留日志并显示错误提示，页面仍按默认档渲染', async () => {
    const a = await api();
    a.fetchPortalConfig.mockRejectedValue(new Error('offline'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[portal-copy] loadPortalConfig failed:', expect.any(Error));
    expect(wrapper.find('.pc__alert').text()).toContain('加载门户文案失败');
    expect(renderedKeys(wrapper)).toEqual(STATUS_KEYS);
    expect((wrapper.findAll('.pc__status-label')[0].element as HTMLTextAreaElement).value).toBe('');
  });

  it('接口成功但 data 为空时 config 保持 null，草稿仍走默认档', async () => {
    const a = await api();
    // 后端 200 但没有配置体：store 不写 config，loadDraft 必须能容忍 cfg 为 null
    a.fetchPortalConfig.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchPortalConfig).toHaveBeenCalledWith('booking');
    expect(renderedKeys(wrapper)).toEqual(STATUS_KEYS);
    expect((wrapper.findAll('.pc__status-label')[0].element as HTMLTextAreaElement).value).toBe('');
    expect((wrapper.findAll('.pc__status-color')[0].element as HTMLTextAreaElement).value).toBe('#64748b');
    expect(wrapper.find('.pc__alert').exists()).toBe(false);
  });

  it('切换门户下拉触发重新加载，并把作用域 key 同步到所选门户', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // 切到 nav 组，让随后的 loadDraft 按 nav 键集拷贝，覆盖 src[k] 命中的分支
    await switchGroup(wrapper, 'nav');

    a.fetchPortalConfig.mockResolvedValue(
      ok(portalConfig({ portalKey: 'repair', navLabels: { home: '报修首页' } })) as never
    );
    await wrapper.find('.pc__portal-select').setValue('repair');
    await flushPromises();

    expect(a.fetchPortalConfig).toHaveBeenLastCalledWith('repair');
    expect(wrapper.findComponent({ name: 'NSelect' }).props('value')).toBe('repair');
    expect((wrapper.findAll('.pc__text-input')[0].element as HTMLTextAreaElement).value).toBe('报修首页');
  });

  it('顶栏切换门户（作用域 key 变更）时重新加载草稿并清脏，避免旧门户文案覆盖新门户', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();
    // 先制造未保存编辑（dirty）
    await wrapper.findAll('.pc__status-label')[0].setValue('改了一半');
    await flushPromises();
    expect(saveAllBtn(wrapper).props('disabled')).toBe(false);
    expect(wrapper.find('.pc__dirty').text()).toContain('已修改 1 项未保存');

    a.fetchPortalConfig.mockResolvedValue(
      ok(
        portalConfig({ portalKey: 'repair', statusLabels: { draft: { label: '维修草稿', color: '#222222' } } })
      ) as never
    );
    // 模拟顶栏门户切换：改写模块级作用域 key
    setActivePortalKey('repair');
    await flushPromises();

    expect(a.fetchPortalConfig).toHaveBeenLastCalledWith('repair');
    // 切门户后放弃未保存编辑：脏标记清掉、草稿换成新门户的文案
    expect(saveAllBtn(wrapper).props('disabled')).toBe(true);
    expect((wrapper.findAll('.pc__status-label')[0].element as HTMLTextAreaElement).value).toBe('维修草稿');
    expect(wrapper.findComponent({ name: 'NSelect' }).props('value')).toBe('repair');
  });

  it('切到与当前配置一致的门户时不重复请求', async () => {
    const a = await api();
    const { usePortalStore } = await import('@/store/modules/reservation');
    const store = usePortalStore();
    store.config = portalConfig({ portalKey: 'repair' }) as never;
    // 作用域当前 key 也切到 repair，使 selectedPortal 初值即 repair
    setActivePortalKey('repair');

    const wrapper = await mountPage();
    await flushPromises();
    expect(a.fetchPortalConfig).not.toHaveBeenCalled();

    // 再次选 repair：config.portalKey === selectedPortal → 只重拷贝，不发请求
    await wrapper.find('.pc__portal-select').setValue('repair');
    await flushPromises();
    expect(a.fetchPortalConfig).not.toHaveBeenCalled();
  });

  it('status 组编辑显示名与颜色置脏，保存后清脏', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    a.saveCopy.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // 未编辑时保存全部按钮禁用、无未保存标记
    expect(saveAllBtn(wrapper).props('disabled')).toBe(true);
    expect(wrapper.find('.pc__dirty').text()).toBe('暂无未保存修改');
    expect(wrapper.findAll('.pc__row.is-dirty')).toHaveLength(0);

    // 改第 1 行（draft）的显示名
    await wrapper.findAll('.pc__status-label')[0].setValue('草稿中');
    await flushPromises();
    expect(saveAllBtn(wrapper).props('disabled')).toBe(false);
    expect(wrapper.findAll('.pc__row.is-dirty')).toHaveLength(1);
    expect(wrapper.find('.pc__dirty-chip').text()).toBe('未保存');
    expect(wrapper.find('.pc__dirty').text()).toContain('已修改 1 项未保存');

    // 改颜色文本输入与颜色选择器
    await wrapper.findAll('.pc__status-color')[0].setValue('#ABCDEF');
    await flushPromises();
    await wrapper.find('.pc__status-picker').setValue('#123456');
    await flushPromises();

    await saveAllBtn(wrapper).trigger('click');
    await flushPromises();

    expect(a.saveCopy).toHaveBeenCalledTimes(1);
    const payload = a.saveCopy.mock.calls[0][0] as Record<string, Record<string, { label: string; color: string }>>;
    expect(payload.portalKey).toBe('booking');
    expect(payload.statusLabels.draft).toEqual({ label: '草稿中', color: '#123456' });
    // 三组文案都要一起提交，缺一组会把另一组清空
    expect(payload).toHaveProperty('navLabels');
    expect(payload).toHaveProperty('actionLabels');
    // 成功后清脏
    expect(saveAllBtn(wrapper).props('disabled')).toBe(true);
    expect(wrapper.findAll('.pc__row.is-dirty')).toHaveLength(0);
    expect(wrapper.find('.pc__dirty').text()).toBe('暂无未保存修改');
  });

  it('nav 组编辑文案写入 draft[group][k] 并置脏，保存提交 navLabels', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    a.saveCopy.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await switchGroup(wrapper, 'nav');

    await wrapper.findAll('.pc__text-input')[0].setValue('首页');
    await flushPromises();
    expect(saveAllBtn(wrapper).props('disabled')).toBe(false);

    await saveAllBtn(wrapper).trigger('click');
    await flushPromises();

    const payload = a.saveCopy.mock.calls[0][0] as Record<string, Record<string, string>>;
    expect(payload.navLabels.home).toBe('首页');
  });

  it('行内「保存」只提交一次完整三组文案；行内「还原」恢复为基线且清脏', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    a.saveCopy.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await wrapper.findAll('.pc__status-label')[0].setValue('临时值');
    await flushPromises();
    expect(wrapper.findAll('.pc__row.is-dirty')).toHaveLength(1);

    // 行内还原：恢复基线值
    await rowBtn(wrapper, 0, '还原').trigger('click');
    await flushPromises();
    expect((wrapper.findAll('.pc__status-label')[0].element as HTMLTextAreaElement).value).toBe('');
    expect(wrapper.findAll('.pc__row.is-dirty')).toHaveLength(0);
    expect(a.saveCopy).not.toHaveBeenCalled();

    // 再次编辑后行内保存
    await wrapper.findAll('.pc__status-label')[0].setValue('单行保存');
    await flushPromises();
    await rowBtn(wrapper, 0, '保存').trigger('click');
    await flushPromises();

    expect(a.saveCopy).toHaveBeenCalledTimes(1);
    const payload = a.saveCopy.mock.calls[0][0] as Record<string, Record<string, { label: string }>>;
    expect(payload.statusLabels.draft.label).toBe('单行保存');
    expect(wrapper.findAll('.pc__row.is-dirty')).toHaveLength(0);
  });

  it('「还原全部」把所有未保存修改恢复为基线', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await wrapper.findAll('.pc__status-label')[0].setValue('临时一');
    await wrapper.findAll('.pc__status-label')[1].setValue('临时二');
    await flushPromises();
    expect(wrapper.find('.pc__dirty').text()).toContain('已修改 2 项未保存');

    await restoreAllBtn(wrapper).trigger('click');
    await flushPromises();
    expect(wrapper.find('.pc__dirty').text()).toBe('暂无未保存修改');
    expect((wrapper.findAll('.pc__status-label')[0].element as HTMLTextAreaElement).value).toBe('');
    expect((wrapper.findAll('.pc__status-label')[1].element as HTMLTextAreaElement).value).toBe('');
    expect(wrapper.findAll('.pc__row.is-dirty')).toHaveLength(0);
    expect(saveAllBtn(wrapper).props('disabled')).toBe(true);
  });

  it('保存返回业务错误时保持脏，便于用户重试', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    a.saveCopy.mockResolvedValue(fail('权限不足') as never);

    const wrapper = await mountPage();
    await flushPromises();
    await wrapper.findAll('.pc__status-label')[0].setValue('x');
    await flushPromises();

    await saveAllBtn(wrapper).trigger('click');
    await flushPromises();

    // 业务错误不算保存成功，dirty 必须保留，按钮仍可点
    expect(saveAllBtn(wrapper).props('disabled')).toBe(false);
    expect(wrapper.findAll('.pc__row.is-dirty')).toHaveLength(1);
  });

  it('保存 reject 时留日志，finally 复位 saving', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    a.saveCopy.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();
    await wrapper.findAll('.pc__status-label')[0].setValue('x');
    await flushPromises();

    await saveAllBtn(wrapper).trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[portal-copy] save failed:', expect.any(Error));
    // saving 已复位，dirty 仍在 → 按钮恢复可点
    expect(saveAllBtn(wrapper).props('disabled')).toBe(false);
  });

  it('保存进行中重入被 saving 守卫拦住', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    let release: (v: unknown) => void = () => {};
    a.saveCopy.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountPage();
    await flushPromises();
    await wrapper.findAll('.pc__status-label')[0].setValue('并发');
    await flushPromises();

    // saving 期间按钮被渲染成 disabled，DOM 点击不会触发，从实例派发
    saveAllBtn(wrapper).vm.$emit('click');
    await flushPromises();
    expect(saveAllBtn(wrapper).props('disabled')).toBe(true);

    saveAllBtn(wrapper).vm.$emit('click');
    await flushPromises();
    expect(a.saveCopy).toHaveBeenCalledTimes(1);

    release(ok(null));
    await flushPromises();
    expect(saveAllBtn(wrapper).props('disabled')).toBe(true);
  });

  it('分组值落在契约之外时回落到 status，不渲染空表也不抛错', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const onError = vi.fn();
    const wrapper = await mountPage({ global: { config: { errorHandler: onError } } });
    await flushPromises();

    await switchGroup(wrapper, '__unknown__');

    expect(onError).not.toHaveBeenCalled();
    expect(renderedKeys(wrapper)).toEqual(STATUS_KEYS);
    expect(wrapper.findAll('.pc__row')).toHaveLength(18);
  });
});
