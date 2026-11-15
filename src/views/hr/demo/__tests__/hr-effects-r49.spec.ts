// src/views/hr/demo/__tests__/hr-effects-r49.spec.ts
// 20261115-chenweihua：终审 R49 两件事的引擎侧契约：
// C1——salary 留痕写入侧即掩码（固定串「****」不泄露量级）：台账/时间线对无 SALARY_VIEW 者
// （deptManager 持 CHANGELOG_VIEW、employee 可见档案时间线）不再二次泄露明文金额；
// I2——FR-CORE-08 全字段留痕：转正补 formalDate/levelId/调薪版本、离职补账号停用/最后工作日/
// 离职原因/合同终止，条数与前后值逐字段断言。
// vi.mock 置于 import 之后（vitest 自动提升）；perms.ts 模块级引 useAuth → @/router 顶层
// createRouter，不截断这条链 import 期即崩（hr-effects.spec.ts 先例）。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectOffboarding, effectRegularization, effectTransfer } from '../hr-effects';
import { maskSalary } from '../logic';
import { hdb } from '../store';
import { reloadHrData } from '../source';
import { setDemoMode, setDemoRole } from '../mode';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));
vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: () => false }) }));

afterEach(() => {
  setDemoRole('hrAdmin');
});
beforeEach(async () => {
  setDemoMode(true);
  setDemoRole('hrAdmin');
  await reloadHrData();
});

describe('maskSalary 口径（R49 C1）', () => {
  it('非空金额一律固定串「****」，空值保持空串', () => {
    expect(maskSalary(12000)).toBe('****');
    expect(maskSalary(0)).toBe('****');
    expect(maskSalary('9000')).toBe('****');
    expect(maskSalary('')).toBe('');
  });
});

describe('异动生效 salary 留痕掩码（R49 C1）', () => {
  it('salary 前后值写入即掩码，台账不出现明文金额；薪资版本数据本身不受影响', () => {
    const doc = hdb.transfers[0]; // 种子 TR1：before.salary=10000 → after.salary=12000
    doc.status = 'approved';
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const r = effectTransfer(doc);
    expect(r.ok).toBe(true);
    const log = hdb.changeLogs.find(c => c.entityId === emp.id && c.field === 'salary' && c.sourceDoc === doc.id)!;
    expect(log).toBeTruthy();
    expect(log.before).toBe('****');
    expect(log.after).toBe('****');
    // 全部留痕（含种子）不得携带本次异动的前后明文金额
    const plain = hdb.changeLogs.filter(
      c => c.entityId === emp.id && [c.before, c.after].some(v => v === '10000' || v === '12000')
    );
    expect(plain).toHaveLength(0);
    // 掩码只作用于留痕展示口径，薪资版本真值仍可溯源
    expect(hdb.salaryHistory.some(s => s.userId === emp.id && s.salary === 12000 && s.sourceDoc === doc.id)).toBe(true);
  });
});

describe('转正生效全字段留痕（R49 I2）', () => {
  it('empStatus/formalDate/levelId/salary 四字段逐条留痕，salary 掩码', () => {
    const doc = hdb.regularizations[0];
    doc.status = 'approved';
    doc.newSalary = 15000;
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const oldLevel = emp.levelId;
    // 取一个确定的不同职级，避免种子职级恰与目标相同导致差异留痕被合法跳过
    doc.newLevelId = hdb.levels.find(l => l.id !== oldLevel)!.id;
    const logs = hdb.changeLogs.length;
    const r = effectRegularization(doc);
    expect(r.ok).toBe(true);
    const mine = hdb.changeLogs.slice(logs);
    expect(mine).toHaveLength(4);
    expect(mine.map(c => c.field)).toEqual(['empStatus', 'formalDate', 'levelId', 'salary']);
    mine.forEach(c => {
      expect(c.entity).toBe('employee');
      expect(c.entityId).toBe(emp.id);
      expect(c.sourceDoc).toBe(doc.id);
    });
    expect(mine[0]).toMatchObject({ before: 'probation', after: 'regular' });
    expect(mine[1]).toMatchObject({ before: '', after: doc.regularDate });
    expect(mine[2]).toMatchObject({ before: oldLevel, after: doc.newLevelId });
    expect(mine[3]).toMatchObject({ before: '****', after: '****' });
    expect(mine.some(c => c.before === '15000' || c.after === '15000')).toBe(false);
  });
  it('不调薪且职级未变：仅 empStatus/formalDate 两条，不产生噪声 salary/levelId 留痕', () => {
    const doc = hdb.regularizations[0];
    doc.status = 'approved';
    doc.newSalary = 0;
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    doc.newLevelId = emp.levelId;
    const logs = hdb.changeLogs.length;
    expect(effectRegularization(doc).ok).toBe(true);
    const mine = hdb.changeLogs.slice(logs);
    expect(mine.map(c => c.field)).toEqual(['empStatus', 'formalDate']);
  });
});

describe('离职生效全字段留痕（R49 I2）', () => {
  it('empStatus/accountActive/leaveDate/leaveReason + 合同终止逐条留痕前后值', () => {
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    doc.handover.forEach(x => {
      x.done = true;
    });
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const terminating = hdb.contracts.filter(
      c => c.userId === emp.id && (c.contractStatus === 'active' || c.contractStatus === 'expiring')
    );
    const logs = hdb.changeLogs.length;
    const r = effectOffboarding(doc);
    expect(r.ok).toBe(true);
    const mine = hdb.changeLogs.slice(logs);
    expect(mine).toHaveLength(4 + terminating.length);
    expect(mine.slice(0, 4).map(c => c.field)).toEqual(['empStatus', 'accountActive', 'leaveDate', 'leaveReason']);
    expect(mine[0]).toMatchObject({ before: 'probation', after: 'left' });
    expect(mine[1]).toMatchObject({ before: 'true', after: 'false' });
    expect(mine[2]).toMatchObject({ before: '', after: doc.lastWorkDate });
    expect(mine[3]).toMatchObject({ before: '', after: doc.type });
    mine.slice(0, 4).forEach(c => {
      expect(c.entity).toBe('employee');
      expect(c.sourceDoc).toBe(doc.id);
    });
    const contractLogs = mine.slice(4);
    expect(contractLogs.map(c => c.entityId).sort()).toEqual(terminating.map(c => c.id).sort());
    contractLogs.forEach(c => {
      expect(c.entity).toBe('contract');
      expect(c.field).toBe('contractStatus');
      expect(['active', 'expiring']).toContain(c.before);
      expect(c.after).toBe('terminated');
      expect(c.sourceDoc).toBe(doc.id);
    });
  });
});
