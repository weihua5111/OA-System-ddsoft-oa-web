// src/views/hr/demo/__tests__/hr-effects.spec.ts
// 20261115-chenweihua：转正/异动/离职生效联动单测（TC-CORE-17/19/21/22）：转正更新档案+调薪版本、
// 组合异动逐字段留痕前后值、离职交接门禁/停用账号/终止合同；三函数幂等。
// 补充（审查 R31）：employee 越权三函数拒绝且零写入、deptManager 域内创建权可生效；
// 草稿状态门零写入、异动/离职重复生效不重复追加版本与留痕、转正调薪可溯源+职级更新。
// 补充（审查 R37）：非试用员工转正生效被拒且零写入；幂等短路先于试用前置校验。
// vi.mock 置于 import 之后（vitest 自动提升，与 onboarding-effect.spec.ts 同口径）；
// perms.ts 模块级引 useAuth → auth store → @/router 顶层 createRouter，不截断这条链 import 期即崩
// （perms.spec.ts 先例），演示态鉴权走角色集，hasAuth 不参与。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { effectOffboarding, effectRegularization, effectTransfer } from '../hr-effects';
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

// 20261115-chenweihua：角色是模块级持久态，越权用例改角色后必须复位，避免污染同文件后续用例。
afterEach(() => {
  setDemoRole('hrAdmin');
});

describe('转正生效（TC-CORE-17）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
  });
  it('更新转正日期与状态，调薪生成新版本', () => {
    const doc = hdb.regularizations[0];
    doc.status = 'approved';
    doc.newSalary = 15000;
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const r = effectRegularization(doc);
    expect(r.ok).toBe(true);
    expect(emp.empStatus).toBe('regular');
    expect(emp.formalDate).toBe(doc.regularDate);
    expect(hdb.salaryHistory.some(s => s.userId === emp.id && s.salary === 15000)).toBe(true);
  });
  it('幂等：重复生效不重复追加薪资版本', () => {
    const doc = hdb.regularizations[0];
    doc.status = 'approved';
    doc.newSalary = 15000;
    effectRegularization(doc);
    const n = hdb.salaryHistory.length;
    effectRegularization(doc);
    expect(hdb.salaryHistory.length).toBe(n);
  });
  it('调薪版本可溯源到单据，新职级写入档案（补充）', () => {
    const doc = hdb.regularizations[0];
    doc.status = 'approved';
    doc.newSalary = 15000;
    doc.newLevelId = 'L5';
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const r = effectRegularization(doc);
    expect(r.ok).toBe(true);
    expect(emp.levelId).toBe('L5');
    const salary = hdb.salaryHistory.find(s => s.userId === emp.id && s.salary === 15000)!;
    expect(salary.sourceDoc).toBe(doc.id);
    expect(salary.effectDate).toBe(doc.regularDate);
    expect(doc.status).toBe('effected');
  });
});

describe('转正生效前置校验（R37）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
  });
  it('非试用员工生效被拒且零写入', () => {
    const doc = hdb.regularizations[0];
    doc.status = 'approved';
    doc.newSalary = 15000;
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    emp.empStatus = 'regular'; // 模拟已经由其他途径转正
    const logs = hdb.changeLogs.length;
    const salaries = hdb.salaryHistory.length;
    const r = effectRegularization(doc);
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('试用');
    expect(emp.empStatus).toBe('regular');
    expect(emp.formalDate).toBe('');
    expect(doc.status).toBe('approved');
    expect(hdb.changeLogs.length).toBe(logs);
    expect(hdb.salaryHistory.length).toBe(salaries);
  });
  it('幂等短路先于试用校验：已生效单对非试用员工仍返回成功', () => {
    const doc = hdb.regularizations[0];
    doc.status = 'effected';
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    emp.empStatus = 'regular';
    const logs = hdb.changeLogs.length;
    const r = effectRegularization(doc);
    expect(r.ok).toBe(true);
    expect(r.msg).toBe('已生效');
    expect(hdb.changeLogs.length).toBe(logs);
  });
});

describe('异动生效（TC-CORE-19）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
  });
  it('组合异动逐字段更新并留痕前后值', () => {
    const doc = hdb.transfers[0];
    doc.status = 'approved';
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const oldDept = emp.deptId;
    const r = effectTransfer(doc);
    expect(r.ok).toBe(true);
    expect(emp.deptId).toBe(doc.after.deptId);
    expect(emp.levelId).toBe(doc.after.levelId);
    const log = hdb.changeLogs.find(c => c.entityId === emp.id && c.field === 'deptId')!;
    expect(log.before).toBe(oldDept);
    expect(log.after).toBe(doc.after.deptId);
  });
  it('幂等：重复生效不重复追加薪资版本与留痕（补充）', () => {
    const doc = hdb.transfers[0];
    doc.status = 'approved';
    effectTransfer(doc);
    const salaries = hdb.salaryHistory.length;
    const logs = hdb.changeLogs.length;
    const r = effectTransfer(doc);
    expect(r.ok).toBe(true);
    expect(r.msg).toBe('已生效');
    expect(hdb.salaryHistory.length).toBe(salaries);
    expect(hdb.changeLogs.length).toBe(logs);
  });
});

describe('离职生效（TC-CORE-21/22）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
  });
  it('交接未完成被阻断', () => {
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    const r = effectOffboarding(doc);
    expect(r.ok).toBe(false);
    expect(r.msg).toContain('交接');
  });
  it('交接完成后停用账号+终止合同+留痕', () => {
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    doc.handover.forEach(h => {
      h.done = true;
    });
    const emp = hdb.employees.find(e => e.id === doc.userId)!;
    const r = effectOffboarding(doc);
    expect(r.ok).toBe(true);
    expect(emp.empStatus).toBe('left');
    expect(emp.accountActive).toBe(false);
    expect(emp.leaveDate).toBe(doc.lastWorkDate);
    expect(hdb.contracts.filter(c => c.userId === emp.id).every(c => c.contractStatus === 'terminated')).toBe(true);
  });
  it('幂等：重复生效不重复留痕（补充）', () => {
    const doc = hdb.offboardings[0];
    doc.status = 'approved';
    doc.handover.forEach(h => {
      h.done = true;
    });
    effectOffboarding(doc);
    const logs = hdb.changeLogs.length;
    const r = effectOffboarding(doc);
    expect(r.ok).toBe(true);
    expect(hdb.changeLogs.length).toBe(logs);
  });
});

describe('生效权限守卫（R31）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
  });
  it('employee 越权：三生效函数拒绝且零写入', () => {
    const rg = hdb.regularizations[0];
    rg.status = 'approved';
    rg.newSalary = 15000;
    const tr = hdb.transfers[0];
    tr.status = 'approved';
    const of = hdb.offboardings[0];
    of.status = 'approved';
    of.handover.forEach(h => {
      h.done = true;
    });
    const empRg = hdb.employees.find(e => e.id === rg.userId)!;
    const empTr = hdb.employees.find(e => e.id === tr.userId)!;
    const empOf = hdb.employees.find(e => e.id === of.userId)!;
    const trDept = empTr.deptId;
    const logs = hdb.changeLogs.length;
    const salaries = hdb.salaryHistory.length;
    setDemoRole('employee');
    const r1 = effectRegularization(rg);
    const r2 = effectTransfer(tr);
    const r3 = effectOffboarding(of);
    expect(r1.ok).toBe(false);
    expect(r1.msg).toContain('权限');
    expect(r2.ok).toBe(false);
    expect(r2.msg).toContain('权限');
    expect(r3.ok).toBe(false);
    expect(r3.msg).toContain('权限');
    expect(empRg.empStatus).toBe('probation');
    expect(empTr.deptId).toBe(trDept);
    expect(empOf.empStatus).toBe('probation');
    expect(empOf.accountActive).toBe(true);
    expect(hdb.changeLogs.length).toBe(logs);
    expect(hdb.salaryHistory.length).toBe(salaries);
    expect(rg.status).toBe('approved');
    expect(tr.status).toBe('approved');
    expect(of.status).toBe('approved');
  });
  it('deptManager 持域内创建权可生效（权限矩阵 E2E-03）', () => {
    setDemoRole('deptManager');
    const doc = hdb.regularizations[0];
    doc.status = 'approved';
    expect(effectRegularization(doc).ok).toBe(true);
  });
});

describe('状态门（补充）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    await reloadHrData();
  });
  it('草稿单拒绝生效且零写入', () => {
    const rg = hdb.regularizations[0];
    const tr = hdb.transfers[0];
    const of = hdb.offboardings[0];
    const logs = hdb.changeLogs.length;
    const salaries = hdb.salaryHistory.length;
    expect(effectRegularization(rg).ok).toBe(false);
    expect(effectTransfer(tr).ok).toBe(false);
    expect(effectOffboarding(of).ok).toBe(false);
    expect(rg.status).toBe('draft');
    expect(tr.status).toBe('draft');
    expect(of.status).toBe('draft');
    expect(hdb.changeLogs.length).toBe(logs);
    expect(hdb.salaryHistory.length).toBe(salaries);
  });
});
