/**
 * admin/ledger/index.vue —— 五形态共用台账页。
 *
 * 20261228-chenweihua：页面新增统计卡、关键字本地筛选、状态 chips、日期范围筛选、
 * 详情跳转与统一空态；重开弹窗与分页行为保持。
 *
 * 覆盖点：
 *   - 挂载即按 booking 拉第一页，参数形状 { pageNum, pageSize, bizForm } 固定
 *   - 状态 chips / 日期筛选走接口入参，关键字在当前页本地过滤，清空筛选重置并重查
 *   - 切换 bizForm 换差异列与标题，并把页码重置回 1
 *   - 行操作列：终态订单有「查看详情 + 重开」，其它只有「查看详情」；详情跳转带订单 id
 *   - load 的出口：成功、data 为 null（空态）、业务错误、reject（清空 + 留日志）
 *   - 分页 prev/next 的两个边界守卫（首页不可退、末页不可进）
 *   - 重开弹窗：守卫、原因必填、成功（关窗 + 刷新）/ 业务错误（留窗）/ reject（复位 loading）
 */
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fail, mountRsv, ok, pageOk, resetRouter, routerPush } from './reservation-harness';

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());
vi.mock('vue-router', async () => (await import('./reservation-harness')).routerMock());

const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

async function mountPage() {
  const mod = await import('@/views/_business/reservation/admin/ledger/index.vue');
  return mountRsv(mod.default);
}

async function api() {
  const rsv = await import('@/service/api/reservation');
  return {
    fetchOrderPage: vi.mocked(rsv.fetchOrderPage),
    reopenOrder: vi.mocked(rsv.reopenOrder)
  };
}

type Wrapper = Awaited<ReturnType<typeof mountPage>>;

/** 按按钮文案找 NButton（stub 根元素是 <button>，文本来自默认插槽） */
function btn(wrapper: Wrapper, text: string, index = 0) {
  return wrapper.findAllComponents({ name: 'NButton' }).filter(b => b.text() === text)[index];
}

function tableCols(wrapper: Wrapper) {
  return wrapper.findComponent({ name: 'NDataTable' }).props('columns') as Array<{
    key: string;
    render?: (row: Record<string, unknown>) => unknown;
  }>;
}

function rowButtons(wrapper: Wrapper, rowIndex: number) {
  return wrapper.findAll('.n-data-table__row')[rowIndex].findAllComponents({ name: 'NButton' });
}

const ROWS = [
  // 终态 → 可重开
  {
    id: 11,
    orderNo: 'A001',
    serviceName: '体检套餐',
    applicantName: '张三',
    status: 'cancelled',
    createTime: '2026-10-01 09:00'
  },
  // 非终态 → 不可重开
  {
    id: 12,
    orderNo: 'A002',
    serviceName: '专家咨询',
    applicantName: '李四',
    status: 'submitted',
    createTime: '2026-10-02 10:30'
  },
  // 无状态 → 不可重开（覆盖 canReopen 的 !status 早返回）
  { id: 13, orderNo: 'A003', serviceName: '设备维修', applicantName: '王五', createTime: '2026-10-03 14:00' }
];

beforeEach(() => {
  setActivePinia(createPinia());
  resetRouter();
  errSpy.mockClear();
  vi.clearAllMocks();
});

describe('admin/ledger 台账页', () => {
  it('挂载即按 booking 拉第一页，参数形状与总数字段正确', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 45) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(a.fetchOrderPage).toHaveBeenCalledTimes(1);
    expect(a.fetchOrderPage).toHaveBeenCalledWith({ pageNum: 1, pageSize: 20, bizForm: 'booking' });
    expect(wrapper.find('.lg__total').text()).toContain('45');
    expect(wrapper.findAll('.n-data-table__row')).toHaveLength(3);
    // pageCount = ceil(45 / 20) = 3
    expect(wrapper.find('.lg__page').text()).toBe('1 / 3');
    // 4 张统计卡：总条数 / 进行中 / 已完成 / 已取消爽约
    const stats = wrapper.findAll('.rsv-stat__value').map(v => v.text());
    expect(stats).toEqual(['45', '1', '0', '1']);
  });

  it('行操作列：终态订单有「查看详情 + 重开」，其它只有「查看详情」', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(rowButtons(wrapper, 0).map(b => b.text())).toEqual(['查看详情', '重开']);
    expect(rowButtons(wrapper, 1).map(b => b.text())).toEqual(['查看详情']);
    expect(rowButtons(wrapper, 2).map(b => b.text())).toEqual(['查看详情']);

    // 列 render 始终返回操作容器，重开按钮只对终态出现
    const ops = tableCols(wrapper).find(c => c.key === '__ops')!;
    expect(ops.render!({ status: 'cancelled' })).toBeTruthy();
    expect(ops.render!({ status: 'submitted' })).toBeTruthy();
    expect(ops.render!({})).toBeTruthy();
  });

  it('点「查看详情」按仓库路由跳 /reservation/order-detail?id=', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await rowButtons(wrapper, 0)
      .filter(b => b.text() === '查看详情')[0]
      .trigger('click');
    expect(routerPush).toHaveBeenCalledWith({ path: '/reservation/order-detail', query: { id: '11' } });
  });

  it('状态 chips 走接口 status 入参，计数来自当前页状态分布', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const chips = wrapper.findAll('.lg__chip');
    expect(chips[0].text()).toContain('全部');
    expect(chips[0].text()).toContain('3');
    // 行里出现 cancelled / submitted 两种状态
    expect(chips).toHaveLength(3);
    const cancelledChip = chips.find(c => c.text().includes('已取消'))!;
    expect(cancelledChip.text()).toContain('1');

    await cancelledChip.trigger('click');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 20,
      bizForm: 'booking',
      status: 'cancelled'
    });
  });

  it('日期筛选走 dateFrom/dateTo 入参，清空后 formatted-value 回落 null 且不再带该参数', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const pickers = wrapper.findAllComponents({ name: 'NDatePicker' });
    pickers[0].vm.$emit('update:formatted-value', '2026-10-01');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 20,
      bizForm: 'booking',
      dateFrom: '2026-10-01'
    });

    pickers[1].vm.$emit('update:formatted-value', '2026-10-31');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenLastCalledWith({
      pageNum: 1,
      pageSize: 20,
      bizForm: 'booking',
      dateFrom: '2026-10-01',
      dateTo: '2026-10-31'
    });

    pickers[0].vm.$emit('update:formatted-value', null);
    await flushPromises();
    expect(pickers[0].props('formattedValue')).toBeNull();
    const lastArg = a.fetchOrderPage.mock.calls.at(-1)![0] as Record<string, unknown>;
    expect(lastArg.dateFrom).toBeUndefined();
    expect(lastArg.dateTo).toBe('2026-10-31');
  });

  it('关键字本地过滤不发新请求，清空筛选重置条件并重查', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 45) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(1);

    await wrapper.find('.lg__search').setValue('李四');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(1);
    expect(wrapper.findAll('.n-data-table__row')).toHaveLength(1);
    expect(wrapper.find('.lg__filtered').text()).toContain('1');

    await btn(wrapper, '清空筛选').trigger('click');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(2);
    expect(a.fetchOrderPage).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 20, bizForm: 'booking' });
    expect(wrapper.findAll('.n-data-table__row')).toHaveLength(3);
    expect((wrapper.find('.lg__search').element as HTMLTextAreaElement).value).toBe('');
  });

  it('切换 bizForm 换差异列与标题，并把页码重置回 1', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 45) as never);

    const wrapper = await mountPage();
    await flushPromises();

    const tabs = wrapper.findComponent({ name: 'NTabs' });
    // 先翻到第 2 页，验证切形态会重置页码
    await btn(wrapper, '→').trigger('click');
    await flushPromises();
    expect(wrapper.find('.lg__page').text()).toBe('2 / 3');

    for (const f of ['signup', 'workorder', 'repair', 'onsite', 'booking']) {
      tabs.vm.$emit('update:value', f);
      await flushPromises();
      expect(a.fetchOrderPage).toHaveBeenLastCalledWith({ pageNum: 1, pageSize: 20, bizForm: f });
    }

    // 工单形态：差异列为 prio + 两条 SLA
    tabs.vm.$emit('update:value', 'workorder');
    await flushPromises();
    expect(tableCols(wrapper).map(c => c.key)).toEqual([
      'orderNo',
      'serviceName',
      'applicantName',
      'status',
      'prio',
      'slaFirstResponseAt',
      'slaResolveAt',
      'createTime',
      '__ops'
    ]);

    // 上门形态：差异列为 provider + slot
    tabs.vm.$emit('update:value', 'onsite');
    await flushPromises();
    expect(tableCols(wrapper).map(c => c.key)).toEqual([
      'orderNo',
      'serviceName',
      'applicantName',
      'status',
      'providerUserName',
      'slotTime',
      'createTime',
      '__ops'
    ]);
  });

  it('响应 data 为 null 时 rows/total 回落空与 0，展示空态且页码仍为 1', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findAll('.n-data-table__row')).toHaveLength(0);
    expect(wrapper.findComponent({ name: 'NDataTable' }).exists()).toBe(false);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('暂无台账记录');
    expect(wrapper.find('.lg__total').text()).toContain('0');
    // pageCount = max(1, ceil(0/20)) = 1，不能出现 "1 / 0"
    expect(wrapper.find('.lg__page').text()).toBe('1 / 1');
  });

  it('业务错误（res.error）进入加载失败空态，不记控制台错误，可点重新加载', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(fail('no auth') as never);

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findAll('.n-data-table__row')).toHaveLength(0);
    expect(wrapper.find('.rsv-empty__title').text()).toBe('台账加载失败');
    expect(errSpy).not.toHaveBeenCalled();

    await wrapper.find('.rsv-empty__action button').trigger('click');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(2);
  });

  it('接口 reject 时清空列表、置失败态并留日志', async () => {
    const a = await api();
    a.fetchOrderPage.mockRejectedValue(new Error('offline'));

    const wrapper = await mountPage();
    await flushPromises();

    expect(wrapper.findAll('.n-data-table__row')).toHaveLength(0);
    expect(wrapper.find('.lg__total').text()).toContain('0');
    expect(wrapper.find('.rsv-empty__title').text()).toBe('台账加载失败');
    expect(errSpy).toHaveBeenCalledWith('[ledger] load failed:', expect.any(Error));
  });

  it('分页：首页点上一页早退、末页点下一页早退', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 45) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(1);

    // 第 1 页点「←」：pageNum > 1 不成立 → 不发请求
    btn(wrapper, '←').vm.$emit('click');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(1);

    await btn(wrapper, '→').trigger('click');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenLastCalledWith({ pageNum: 2, pageSize: 20, bizForm: 'booking' });

    await btn(wrapper, '→').trigger('click');
    await flushPromises();
    expect(wrapper.find('.lg__page').text()).toBe('3 / 3');

    // 第 3 页（末页）点「→」：pageNum < pageCount 不成立 → 不发请求
    btn(wrapper, '→').vm.$emit('click');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(3);

    // 「←」回到第 2 页
    await btn(wrapper, '←').trigger('click');
    await flushPromises();
    expect(wrapper.find('.lg__page').text()).toBe('2 / 3');
  });

  it('重开成功：带订单 id 与原因提交，关窗并刷新列表', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);
    a.reopenOrder.mockResolvedValue(ok(null) as never);

    const wrapper = await mountPage();
    await flushPromises();

    // 弹窗初始不渲染
    expect(wrapper.find('.n-modal').exists()).toBe(false);

    await btn(wrapper, '重开').trigger('click');
    await flushPromises();
    expect(wrapper.find('.n-modal').exists()).toBe(true);
    // 弹窗顶部回显单号与业务名，避免运营重开错单
    expect(wrapper.find('.lg__reopen-tip').text()).toContain('A001');
    expect(wrapper.find('.lg__reopen-tip').text()).toContain('体检套餐');
    // 未填原因时确认按钮不可点
    expect(btn(wrapper, '确认重开').props('disabled')).toBe(true);

    await wrapper.find('.n-modal .n-input').setValue('客户要求恢复');
    await flushPromises();
    expect(btn(wrapper, '确认重开').props('disabled')).toBe(false);

    await btn(wrapper, '确认重开').trigger('click');
    await flushPromises();

    expect(a.reopenOrder).toHaveBeenCalledWith({ id: '11', reason: '客户要求恢复' });
    expect(wrapper.find('.n-modal').exists()).toBe(false);
    // 成功后重新拉当前页
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(2);
  });

  it('重开返回业务错误时保留弹窗，便于改原因重试', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);
    a.reopenOrder.mockResolvedValue(fail('时段已被占用') as never);

    const wrapper = await mountPage();
    await flushPromises();

    await btn(wrapper, '重开').trigger('click');
    await wrapper.find('.n-modal .n-input').setValue('原因');
    await flushPromises();
    await btn(wrapper, '确认重开').trigger('click');
    await flushPromises();

    expect(wrapper.find('.n-modal').exists()).toBe(true);
    // 业务错误不算成功，不刷新列表
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(1);
  });

  it('重开 reject 进 catch，finally 复位 loading', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);
    a.reopenOrder.mockRejectedValue(new Error('500'));

    const wrapper = await mountPage();
    await flushPromises();

    await btn(wrapper, '重开').trigger('click');
    await wrapper.find('.n-modal .n-input').setValue('原因');
    await flushPromises();
    await btn(wrapper, '确认重开').trigger('click');
    await flushPromises();

    expect(errSpy).toHaveBeenCalledWith('[ledger] reopen failed:', expect.any(Error));
    // finally 复位：按钮不应还停在 loading
    expect(btn(wrapper, '确认重开').props('loading')).toBe(false);
  });

  it('重开进行中按钮处于 loading，完成后复位', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);
    let release: (v: unknown) => void = () => {};
    a.reopenOrder.mockImplementation(
      () =>
        new Promise(r => {
          release = r;
        })
    );

    const wrapper = await mountPage();
    await flushPromises();

    await btn(wrapper, '重开').trigger('click');
    await wrapper.find('.n-modal .n-input').setValue('原因');
    await flushPromises();

    // loading 期间按钮被 stub 渲染成 disabled，这里直接派发事件驱动状态
    btn(wrapper, '确认重开').vm.$emit('click');
    await flushPromises();
    expect(btn(wrapper, '确认重开').props('loading')).toBe(true);

    // 用业务错误收尾：弹窗保留，确认按钮仍在 DOM 里，才能断言 loading 已复位
    release(fail('busy'));
    await flushPromises();
    expect(btn(wrapper, '确认重开').props('loading')).toBe(false);
  });

  it('未选中订单时确认重开被守卫拦下（不误伤上一次目标）', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await btn(wrapper, '重开').trigger('click');
    await flushPromises();

    // 弹窗打开时确认按钮已在 DOM 中，先取出页面 setup 里的 confirmReopen
    const handler = (wrapper.vm as unknown as { $: { setupState: Record<string, () => void> } }).$.setupState
      .confirmReopen;

    // 点「取消」把 reopenTarget 置空
    await btn(wrapper, '取消').trigger('click');
    await flushPromises();
    expect(wrapper.find('.n-modal').exists()).toBe(false);

    // 目标为空时再触发：应被 `if (!reopenTarget.value) return` 拦下
    handler();
    await flushPromises();
    expect(a.reopenOrder).not.toHaveBeenCalled();
  });

  it('弹窗 update:show：true 不改状态、false 关闭并清空目标', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);

    const wrapper = await mountPage();
    await flushPromises();

    await btn(wrapper, '重开').trigger('click');
    await flushPromises();
    const modal = wrapper.findComponent({ name: 'NModal' });

    // v=true 时 `!v && ...` 短路，弹窗保持打开
    modal.vm.$emit('update:show', true);
    await flushPromises();
    expect(wrapper.find('.n-modal').exists()).toBe(true);

    // v=false 时清空目标并关闭
    modal.vm.$emit('update:show', false);
    await flushPromises();
    expect(wrapper.find('.n-modal').exists()).toBe(false);
  });

  it('页头刷新按钮重新拉取当前页', async () => {
    const a = await api();
    a.fetchOrderPage.mockResolvedValue(pageOk(ROWS, 3) as never);

    const wrapper = await mountPage();
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(1);

    await btn(wrapper, '刷新').trigger('click');
    await flushPromises();
    expect(a.fetchOrderPage).toHaveBeenCalledTimes(2);
  });
});
