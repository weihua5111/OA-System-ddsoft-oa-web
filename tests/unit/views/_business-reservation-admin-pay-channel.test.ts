/**
 * admin/pay-channel/index.vue —— 支付渠道配置页。
 *
 * 本页唯一的逻辑是 **onSave 的双端点分发**：普通 admin 页是统一 save 端点，
 * 而支付渠道是 POST(create) / PUT(update) 两个端点。
 * 分发条件写错（例如漏判空串）会把「新建」打到 PUT，后端返回 405；
 * 或者把「编辑」打到 POST，直接多插一条渠道。所以三个"空 id"形态都要钉住。
 *
 * 20261228-chenweihua：页面接入统一 AdminCrud 外壳（标题/图标/敏感说明）并全量中文化字段标签，
 * 测试同步断言中文标签与外壳 props。
 */
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from './reservation-harness';

const { crudProps } = vi.hoisted(() => ({
  crudProps: { current: null as Record<string, any> | null }
}));

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('@/views/_business/reservation/components/AdminCrud.vue', () => ({
  default: {
    name: 'AdminCrud',
    props: ['fetchPage', 'onSave', 'onRemove', 'columns', 'fields', 'rowKey', 'title', 'icon', 'description'],
    setup(p: Record<string, any>) {
      crudProps.current = p;
      return () => null;
    }
  }
}));

async function mountPage() {
  const mod = await import('@/views/_business/reservation/admin/pay-channel/index.vue');
  const { mountRsv } = await import('./reservation-harness');
  mountRsv(mod.default);
  return crudProps.current!;
}

async function api() {
  return (await import('@/service/api/reservation')).payChannelApi as unknown as Record<string, any>;
}

beforeEach(() => {
  setActivePinia(createPinia());
  crudProps.current = null;
  vi.clearAllMocks();
});

describe('admin/pay-channel 支付渠道页', () => {
  it('列表/删除走 payChannelApi，保存走本页自己的 onSave 分发器', async () => {
    const props = await mountPage();
    const a = await api();
    expect(props.fetchPage).toBe(a.page);
    expect(props.onRemove).toBe(a.remove);
    expect(props.onSave).not.toBe(a.save);
    expect(typeof props.onSave).toBe('function');
  });

  it('外壳接入统一配置：中文标题、图标与敏感字段说明', async () => {
    const props = await mountPage();
    expect(props.title).toBe('支付渠道');
    expect(props.icon).toBe('wallet');
    expect(props.description).toContain('敏感');
    expect(props.description).toContain('留空');
  });

  it('无 id / 空串 id / null id 都走 create（新建）', async () => {
    const props = await mountPage();
    const a = await api();
    vi.mocked(a.create).mockResolvedValue(ok(null));
    vi.mocked(a.update).mockResolvedValue(ok(null));

    await props.onSave({ name: '微信A' });
    await props.onSave({ name: '微信B', id: '' });
    await props.onSave({ name: '微信C', id: null });

    expect(a.create).toHaveBeenCalledTimes(3);
    expect(a.update).not.toHaveBeenCalled();
    expect(a.create).toHaveBeenLastCalledWith({ name: '微信C', id: null });
  });

  it('带非空 id 走 update（编辑留空敏感字段由后端保留原值）', async () => {
    const props = await mountPage();
    const a = await api();
    vi.mocked(a.update).mockResolvedValue(ok(null));

    await props.onSave({ id: '42', name: '支付宝', certPath: '' });

    expect(a.update).toHaveBeenCalledWith({ id: '42', name: '支付宝', certPath: '' });
    expect(a.create).not.toHaveBeenCalled();
  });

  it('id 为数字 0 时也算「有 id」——不能被 falsy 判断吞掉', async () => {
    const props = await mountPage();
    const a = await api();
    vi.mocked(a.update).mockResolvedValue(ok(null));

    // 0 是合法主键值；若写成 `if (data.id)` 就会误判为新建
    await props.onSave({ id: 0, name: '零号渠道' });
    expect(a.update).toHaveBeenCalledTimes(1);
    expect(a.create).not.toHaveBeenCalled();
  });

  it('渠道/退款/沙箱/启用四个枚举下拉取值与后端约定一致', async () => {
    const props = await mountPage();
    const byKey = Object.fromEntries((props.fields as Api.Reservation.CrudField[]).map(f => [f.key, f]));

    expect(byKey.channel.options?.map(o => o.value)).toEqual(['wechat', 'alipay', 'union', 'offline', 'transfer']);
    expect(byKey.refundSupport.options?.map(o => o.value)).toEqual(['1', '0']);
    expect(byKey.sandbox.options?.map(o => o.value)).toEqual(['0', '1']);
    expect(byKey.enabled.options?.map(o => o.value)).toEqual(['0', '1']);
    expect(byKey.minAmount.type).toBe('number');
    expect(byKey.feeRate.type).toBe('number');
    expect(byKey.priority.type).toBe('number');
  });

  it('字段标签全量中文化，两个敏感路径字段明确提示「编辑留空保留原值」', async () => {
    const props = await mountPage();
    const labels = (props.fields as Api.Reservation.CrudField[]).map(f => f.label);
    expect(labels).toContain('证书路径（敏感，编辑留空保留原值）');
    expect(labels).toContain('私钥路径（敏感，编辑留空保留原值）');
    expect(labels).toContain('商户号（编辑留空保留原值）');
    expect(labels).toContain('应用编号（编辑留空保留原值）');
    // 不再把英文字段键直接暴露给运营
    expect(labels).not.toContain('certPath (敏感，编辑留空保留原值)');
  });

  it('列标题中文化且商户号缺失有兜底文案', async () => {
    const props = await mountPage();
    const cols = props.columns as Array<{ title: string; key: string; render?: (r: any) => string }>;
    expect(cols.map(c => c.title)).toEqual([
      '渠道名称',
      '渠道类型',
      '商户号（脱敏）',
      '最低金额',
      '费率',
      '优先级',
      '运行环境',
      '启用状态'
    ]);
    const mask = cols.find(c => c.key === 'merchantNoMask')!;
    expect(mask.render!({ merchantNoMask: '138****0000' })).toBe('138****0000');
    expect(mask.render!({ merchantNoMask: '' })).toBe('未配置');
  });
});
