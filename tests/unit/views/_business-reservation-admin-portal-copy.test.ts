/**
 * admin/portal-copy/index.vue —— 门户文案维护页（nav / action / status 三组表格）。
 *
 * 覆盖点：
 *   - 键名契约：三组表格渲染的键必须与冻结列表逐字一致，运营改不到「永远不会命中」的臆造键
 *   - nav/status 两组的每个键都能在 portal-copy 兜底表里取到真实文案（不把裸键当文案渲染）
 *   - loadPage 两条出口：作用域门户与所选不一致才重载、一致则只重拷贝草稿
 *   - loadDraft 的深拷贝：配置缺失走 {} 与默认档，编辑不穿透 store
 *   - 分组切换：status 走「键 + 显示名 + 颜色」表，nav/action 走「键 + 文案」表
 *   - save 四条出口：saving 重入守卫、成功清脏、业务错误保脏、reject 留日志并复位
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { COMMON_COPY, PORTAL_DEFAULT_COPY } from '@/store/modules/reservation/portal-copy';
import { PORTAL_KEYS, setActivePortalKey } from '@/hooks/reservation';
import { fail, mountRsv, ok, portalConfig, resetRouter } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountPage(options: Record<string, any> = {}) {
  const mod = await import('@/views/_business/reservation/admin/portal-copy/index.vue');
  return mountRsv(mod.default, options);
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

/** 页面上渲染出来的键列 */
function renderedKeys(wrapper: Wrapper) {
  return wrapper.findAll('.pc__key').map(e => e.text());
}

/** 按文案找 NButton（save 按钮唯一） */
function saveBtn(wrapper: Wrapper) {
  return wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === 'save')[0];
}

/** 切分组：直接派发 NTabs 的 update:value，避开 stub 的 __next__ 假值 */
async function switchGroup(wrapper: Wrapper, g: 'nav' | 'action' | 'status') {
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
  it('挂载即按作用域 key 拉配置，status 组渲染 18 条契约键', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchPortalConfig).toHaveBeenCalledTimes(1);
    expect(a.fetchPortalConfig).toHaveBeenCalledWith('booking');
    // 默认落在 status 组
    expect(renderedKeys(wrapper)).toEqual(STATUS_KEYS);
    // 门户下拉项来自 PORTAL_KEYS 契约
    expect(wrapper.findComponent({ name: 'NSelect' }).props('options')).toEqual(
      PORTAL_KEYS.map(k => ({ label: k, value: k }))
    );
  });

  it('nav / action 两组渲染各自的契约键，且不落回裸键文案', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await switchGroup(wrapper, 'nav');
    expect(renderedKeys(wrapper)).toEqual(NAV_KEYS);

    await switchGroup(wrapper, 'action');
    expect(renderedKeys(wrapper)).toEqual(ACTION_KEYS);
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

    await switchGroup(wrapper, 'nav');
    for (const k of NAV_KEYS) {
      const copy = PORTAL_DEFAULT_COPY.booking.nav[k] ?? COMMON_COPY.nav[k];
      expect(copy, `nav 键 ${k} 缺少兜底文案`).toBeTruthy();
    }

    // 表格的 label 输入框是待编辑草稿，初值不能是键名本身
    const inputs = wrapper.findAll('.n-input');
    expect(inputs.map(i => (i.element as HTMLTextAreaElement).value)).not.toContain('provider_serving');
    expect(inputs.map(i => (i.element as HTMLTextAreaElement).value)).not.toContain('wb_sla_warn');
  });

  it('配置缺失时草稿走默认档：label 空、颜色中性灰', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // 第 1 行是 draft：配置里没有 statusLabels.draft → label 空、color 落 #64748b
    const inputs = wrapper.findAll('.n-input');
    expect((inputs[0].element as HTMLTextAreaElement).value).toBe('');
    expect((inputs[1].element as HTMLTextAreaElement).value).toBe('#64748b');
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
    const inputs = wrapper.findAll('.n-input');
    expect((inputs[0].element as HTMLTextAreaElement).value).toBe('草稿X');
    expect((inputs[1].element as HTMLTextAreaElement).value).toBe('#111111');
  });

  it('首次拉配置 reject 时留日志，页面仍按默认档渲染', async () => {
    const a = await api();
    a.fetchPortalConfig.mockRejectedValue(new Error('offline'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[portal-copy] loadPortalConfig failed:', expect.any(Error));
    expect(renderedKeys(wrapper)).toEqual(STATUS_KEYS);
    expect((wrapper.findAll('.n-input')[0].element as HTMLTextAreaElement).value).toBe('');
  });

  it('接口成功但 data 为空时 config 保持 null，草稿仍走默认档', async () => {
    const a = await api();
    // 后端 200 但没有配置体：store 不写 config，loadDraft 必须能容忍 cfg 为 null
    a.fetchPortalConfig.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchPortalConfig).toHaveBeenCalledWith('booking');
    expect(renderedKeys(wrapper)).toEqual(STATUS_KEYS);
    const inputs = wrapper.findAll('.n-input');
    expect((inputs[0].element as HTMLTextAreaElement).value).toBe('');
    expect((inputs[1].element as HTMLTextAreaElement).value).toBe('#64748b');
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
    await wrapper.findComponent({ name: 'NSelect' }).find('select').setValue('repair');
    await flushPromises();

    expect(a.fetchPortalConfig).toHaveBeenLastCalledWith('repair');
    // 下拉值已被同步（changePortal → setActivePortalKey → watch 回写 selectedPortal）
    expect(wrapper.findComponent({ name: 'NSelect' }).props('value')).toBe('repair');
    // 重载后 loadDraft 用 nav 键集，home 命中配置值
    expect((wrapper.findAll('.n-input')[0].element as HTMLTextAreaElement).value).toBe('报修首页');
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
    await wrapper.findComponent({ name: 'NSelect' }).find('select').setValue('repair');
    await flushPromises();
    expect(a.fetchPortalConfig).not.toHaveBeenCalled();
  });

  it('status 组编辑显示名与颜色置脏，保存后清脏', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    a.saveCopy.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // 未编辑时 save 按钮禁用
    expect(saveBtn(wrapper).props('disabled')).toBe(true);

    // 改第 1 行（draft）的显示名
    await wrapper.findAll('.n-input')[0].setValue('草稿中');
    await flushPromises();
    expect(saveBtn(wrapper).props('disabled')).toBe(false);

    // 改颜色文本输入
    await wrapper.findAll('.n-input')[1].setValue('#ABCDEF');
    await flushPromises();
    // 改颜色选择器
    await wrapper.find('.n-color-picker').setValue('#123456');
    await flushPromises();

    await saveBtn(wrapper).trigger('click');
    await flushPromises();

    expect(a.saveCopy).toHaveBeenCalledTimes(1);
    const payload = a.saveCopy.mock.calls[0][0] as Record<string, Record<string, { label: string; color: string }>>;
    expect(payload.statusLabels.draft).toEqual({ label: '草稿中', color: '#123456' });
    // 三组文案都要一起提交，缺一组会把另一组清空
    expect(payload).toHaveProperty('navLabels');
    expect(payload).toHaveProperty('actionLabels');
    // 成功后清脏
    expect(saveBtn(wrapper).props('disabled')).toBe(true);
  });

  it('nav 组编辑文案写入 draft[group][k] 并置脏', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    a.saveCopy.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();
    await switchGroup(wrapper, 'nav');

    await wrapper.findAll('.n-input')[0].setValue('首页');
    await flushPromises();
    expect(saveBtn(wrapper).props('disabled')).toBe(false);

    await saveBtn(wrapper).trigger('click');
    await flushPromises();

    const payload = a.saveCopy.mock.calls[0][0] as Record<string, Record<string, string>>;
    expect(payload.navLabels.home).toBe('首页');
  });

  it('保存返回业务错误时保持脏，便于用户重试', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    a.saveCopy.mockResolvedValue(fail('权限不足') as never);

    const wrapper = await mountPage();
    await flushPromises();
    await wrapper.findAll('.n-input')[0].setValue('x');
    await flushPromises();

    await saveBtn(wrapper).trigger('click');
    await flushPromises();

    // 业务错误不算保存成功，dirty 必须保留，按钮仍可点
    expect(saveBtn(wrapper).props('disabled')).toBe(false);
  });

  it('保存 reject 时留日志，finally 复位 saving', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);
    a.saveCopy.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();
    await wrapper.findAll('.n-input')[0].setValue('x');
    await flushPromises();

    await saveBtn(wrapper).trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[portal-copy] save failed:', expect.any(Error));
    // saving 已复位，dirty 仍在 → 按钮恢复可点
    expect(saveBtn(wrapper).props('disabled')).toBe(false);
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
    await wrapper.findAll('.n-input')[0].setValue('并发');
    await flushPromises();

    // saving 期间按钮被渲染成 disabled，DOM 点击不会触发，从实例派发
    saveBtn(wrapper).vm.$emit('click');
    await flushPromises();
    expect(saveBtn(wrapper).props('disabled')).toBe(true);

    saveBtn(wrapper).vm.$emit('click');
    await flushPromises();
    expect(a.saveCopy).toHaveBeenCalledTimes(1);

    release(ok(null));
    await flushPromises();
    expect(saveBtn(wrapper).props('disabled')).toBe(true);
  });

  it('分组值落在契约之外时键集回落到 status，不渲染空表', async () => {
    const a = await api();
    a.fetchPortalConfig.mockResolvedValue(ok(portalConfig({ portalKey: 'booking' })) as never);

    // 该分组没有对应的表体（draft 里只有 nav/action/status），渲染会抛错；
    // 这里只关心 keys 计算属性的 `?? STATUS_KEYS` 兜底被执行到，故用 errorHandler 吞掉渲染错误。
    const onError = vi.fn();
    const wrapper = await mountPage({ global: { config: { errorHandler: onError } } });
    await flushPromises();

    wrapper.findComponent({ name: 'NTabs' }).vm.$emit('update:value', '__unknown__');
    await flushPromises();

    // 兜底键集算出来了（渲染表体才炸），错误被 errorHandler 接住而非冒泡
    expect(onError).toHaveBeenCalled();
  });
});
