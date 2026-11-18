// src/views/hr/demo/__tests__/source.spec.ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hdb, logChange, toasts } from '../store';
import { setDemoMode } from '../mode';
import { backendWrite, ensureHrData, hrWriteBlocked, reloadHrData, resourceOf } from '../source';

const listMock = vi.fn();
const createMock = vi.fn();
vi.mock('@/service/api/hr', () => ({
  hrList: (...a: any[]) => listMock(...a),
  hrCreate: (...a: any[]) => createMock(...a),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));

describe('hr demo source', () => {
  beforeEach(() => {
    listMock.mockReset();
    createMock.mockReset();
    setDemoMode(true);
  });
  it('演示态 reload 播种 200 员工（TC-DEMO-01）', async () => {
    await reloadHrData();
    expect(hdb.employees.length).toBe(200);
    expect(listMock).not.toHaveBeenCalled();
  });
  it('演示态写操作 backendWrite 返回 false（调用方本地乐观更新）', async () => {
    await reloadHrData();
    expect(await backendWrite(hdb.employees, 'create', {})).toBe(false);
    expect(createMock).not.toHaveBeenCalled();
  });
  it('后台态接口失败：清空数据集且不回退假数据（TC-DEMO-03/06）', async () => {
    setDemoMode(false);
    listMock.mockRejectedValue(new Error('network'));
    await reloadHrData();
    expect(hdb.employees.length).toBe(0);
    expect(hdb.contracts.length).toBe(0);
  });
  it('后台态成功：数据来自接口；写走 hrCreate（TC-DEMO-04）', async () => {
    setDemoMode(false);
    listMock.mockResolvedValue([{ id: 'X1', name: '真实员工' }]);
    createMock.mockResolvedValue({ id: 'X2' });
    await reloadHrData();
    expect(hdb.employees).toEqual([{ id: 'X1', name: '真实员工' }]);
    const handled = await backendWrite(hdb.employees, 'create', { name: '新员工' });
    expect(handled).toBe(true);
    expect(createMock).toHaveBeenCalledWith('employee', { name: '新员工' });
  });
  it('序列号守卫：旧请求晚归不覆盖新数据源（TC-DEMO-05）', async () => {
    setDemoMode(false);
    let resolveOld: (v: any[]) => void = () => {};
    listMock.mockImplementationOnce(
      () =>
        new Promise(r => {
          resolveOld = r;
        })
    );
    listMock.mockResolvedValue([{ id: 'NEW' }]);
    const p1 = reloadHrData(); // 旧（后台态，挂起）
    setDemoMode(true);
    await reloadHrData(); // 新（演示态，立即播种）
    resolveOld([{ id: 'OLD' }]);
    await p1;
    expect(hdb.employees.length).toBe(200); // 旧响应被丢弃
  });
  it('resourceOf 实时比对：数组整体替换后映射仍有效', async () => {
    await reloadHrData();
    expect(resourceOf(hdb.employees)).toBe('employee');
    hdb.employees = [];
    expect(resourceOf(hdb.employees)).toBe('employee');
  });
  it('logChange 写入前后值留痕', () => {
    logChange({ entity: 'employee', entityId: 'U1', entityName: '张三', field: 'address', before: 'A', after: 'B' });
    const last = hdb.changeLogs[hdb.changeLogs.length - 1];
    expect(last).toMatchObject({ field: 'address', before: 'A', after: 'B', operator: 'HR' });
  });
  it('ensureHrData 同模式不重复加载', async () => {
    await ensureHrData();
    const calls = listMock.mock.calls.length;
    await ensureHrData();
    expect(listMock.mock.calls.length).toBe(calls);
  });
});

// 20261115-chenweihua：控制器批准的附加范围——R12 饱和告警整轮只弹一次；hrWriteBlocked 是纯判断不得带 toast 副作用。
describe('hr demo source 附加范围', () => {
  beforeEach(() => {
    listMock.mockReset();
    createMock.mockReset();
    toasts.value = [];
    setDemoMode(true);
  });
  it('后台态任一数据集触顶 500：整轮只告警一次（R12）', async () => {
    setDemoMode(false);
    const full = Array.from({ length: 500 }, (_, i) => ({ id: `E${i}` }));
    listMock.mockImplementation((res: string) => Promise.resolve(res === 'employee' || res === 'contract' ? full : []));
    await reloadHrData();
    const capToasts = toasts.value.filter(
      t => t.type === 'warning' && t.text === '后台数据可能超过 500 条上限，完整分页将在后端阶段实现'
    );
    expect(capToasts.length).toBe(1);
  });
  it('后台态返回 499 条：不弹饱和告警（R12）', async () => {
    setDemoMode(false);
    listMock.mockResolvedValue(Array.from({ length: 499 }, (_, i) => ({ id: `E${i}` })));
    await reloadHrData();
    expect(toasts.value.filter(t => t.type === 'warning').length).toBe(0);
  });
  it('hrWriteBlocked 纯判断：后台态且资源无映射才拦截', async () => {
    setDemoMode(false);
    listMock.mockResolvedValue([]);
    await reloadHrData();
    expect(hrWriteBlocked(hdb.employees)).toBe(false);
    const foreign: any[] = [];
    expect(hrWriteBlocked(foreign)).toBe(true);
    expect(toasts.value.length).toBe(0);
    setDemoMode(true);
    expect(hrWriteBlocked(foreign)).toBe(false);
  });
});

// 20261115-chenweihua：审查修复 R15——写后回填挂起期间切回演示态并 reload，晚归响应不得覆盖种子。
describe('hr demo source 审查修复（R15）', () => {
  beforeEach(() => {
    listMock.mockReset();
    createMock.mockReset();
    toasts.value = [];
    setDemoMode(true);
  });
  it('写后回填挂起时切回演示态并 reload：晚归响应不覆盖种子（R15）', async () => {
    setDemoMode(false);
    listMock.mockResolvedValue([{ id: 'X1' }]);
    createMock.mockResolvedValue({ id: 'X2' });
    await reloadHrData();
    const callsBefore = listMock.mock.calls.length;
    let resolveLate: (v: any[]) => void = () => {};
    listMock.mockImplementationOnce(
      () =>
        new Promise(r => {
          resolveLate = r;
        })
    );
    const p = backendWrite(hdb.employees, 'create', { name: '新员工' });
    // 等 hrCreate 落定、reloadDataset 已发出回填请求并挂起（seq 已在 await 前捕获）
    await Promise.resolve();
    await Promise.resolve();
    expect(listMock.mock.calls.length).toBe(callsBefore + 1);
    setDemoMode(true);
    await reloadHrData(); // 切回演示态：播种 200 且 reloadSeq 递增
    resolveLate([{ id: 'LATE' }]);
    await p;
    expect(hdb.employees.length).toBe(200); // 晚归回填被丢弃，种子未被覆盖
  });
});

// B4-T2（20261117-chenweihua）：金额归一适配层——后端全局 Number→String 序列化，
// 顶层 BigDecimal 金额字段字符串→Number 按资源映射归一；掩码串「****」/空串/null 原样保留；
// JSON 块后端已桥接对象不处理；Integer 计数字段不在金额归一范围（简报口径）。
describe('B4-T2 金额归一（reload 适配层）', () => {
  beforeEach(() => {
    listMock.mockReset();
    setDemoMode(true);
  });
  it('后台态 reloadHrData：payrollDetail/offer/leaveBalance 金额字段归一为 Number', async () => {
    setDemoMode(false);
    listMock.mockImplementation(async (res: string) => {
      if (res === 'payrollDetail')
        return [{ id: '1', gross: '12000.00', net: '9557.50', tax: '142.50', otherDeduction: '0', userId: '777' }];
      if (res === 'offer') return [{ id: 'O1', salary: '8000' }];
      if (res === 'leaveBalance') return [{ id: 'LB1', quota: '10.00', used: '2.50', frozen: '0' }];
      return [];
    });
    await reloadHrData();
    expect(hdb.payrollDetails[0].gross).toBe(12000);
    expect(hdb.payrollDetails[0].net).toBe(9557.5);
    expect(hdb.payrollDetails[0].tax).toBe(142.5);
    expect(hdb.payrollDetails[0].otherDeduction).toBe(0);
    expect(hdb.payrollDetails[0].userId).toBe('777'); // id 域不动
    expect(hdb.offers[0].salary).toBe(8000);
    expect(hdb.leaveBalances[0].quota).toBe(10);
    expect(hdb.leaveBalances[0].used).toBe(2.5);
    expect(hdb.leaveBalances[0].frozen).toBe(0);
  });
  it('掩码串/空串/null 原样保留不转 NaN；非金额字段不动', async () => {
    setDemoMode(false);
    listMock.mockImplementation(async (res: string) => {
      if (res === 'offer') return [{ id: 'O1', salary: '****', expireDate: '2026-12-01' }];
      if (res === 'salaryHistory') return [{ id: 'SH1', salary: '', effectDate: '2026-01-01' }];
      if (res === 'onboarding') return [{ id: 'OB1', salary: null, name: '张三' }];
      if (res === 'headcount') return [{ id: 'HC1', count: '5' }];
      return [];
    });
    await reloadHrData();
    expect(hdb.offers[0].salary).toBe('****');
    expect(hdb.offers[0].expireDate).toBe('2026-12-01');
    expect(hdb.salaryHistory[0].salary).toBe('');
    expect(hdb.onboardings[0].salary).toBeNull();
    expect(hdb.headcounts[0].count).toBe('5'); // Integer 计数不在金额归一范围
  });
  it('reloadDataset 单资源回填同样归一；演示态种子不受影响', async () => {
    setDemoMode(false);
    listMock.mockResolvedValue([{ id: 'PD1', runId: 'R1', userId: 'U1', gross: '100.00', net: '90.00' }]);
    await reloadHrData();
    listMock.mockResolvedValue([{ id: 'PD2', runId: 'R1', userId: 'U1', gross: '200.00', net: '180.00' }]);
    const { reloadDataset } = await import('../source');
    await reloadDataset('payrollDetail');
    expect(hdb.payrollDetails[0].gross).toBe(200);
    expect(hdb.payrollDetails[0].net).toBe(180);
    setDemoMode(true);
    await reloadHrData();
    expect(typeof hdb.payrollDetails[0].gross).toBe('number'); // 种子本就是 Number
  });
});
