// src/views/hr/demo/__tests__/onboarding-effect.spec.ts
// 20261115-chenweihua：入职生效联动单测（TC-CORE-14/15/16）：生效创建员工+合同+定薪并留痕、
// 重复生效幂等、工号冲突整体失败无半截数据；补充：工号回填供档案时间线关联（T10 契约）与草稿拒生效；
// R34：闰日入职合同止日月末钳制（2028-02-29 → 2031-02-28）、计划入职日期为空前置拒绝。
// vi.mock 置于 import 之后（vitest 自动提升，与 doc-actions.spec.ts 同口径），
// 避免 import/first 把夹在 import 间的调用判为错序。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { effectOnboarding } from '../onboarding-effect';
import { hdb } from '../store';
import { reloadHrData } from '../source';
import { setDemoMode } from '../mode';

vi.mock('@/service/api/hr', () => ({
  hrList: vi.fn().mockResolvedValue([]),
  hrCreate: vi.fn(),
  hrUpdate: vi.fn(),
  hrRemove: vi.fn()
}));

describe('入职生效联动（TC-CORE-14/15/16）', () => {
  beforeEach(async () => {
    setDemoMode(true);
    await reloadHrData();
  });
  it('生效创建员工+合同+定薪并留痕', () => {
    const ob = hdb.onboardings[0]; // approved
    const empBefore = hdb.employees.length;
    const r = effectOnboarding(ob);
    expect(r.ok).toBe(true);
    expect(hdb.employees.length).toBe(empBefore + 1);
    const emp = hdb.employees[hdb.employees.length - 1];
    expect(emp.name).toBe(ob.name);
    expect(emp.accountActive).toBe(true);
    expect(hdb.contracts.some(c => c.userId === emp.id)).toBe(true);
    expect(hdb.salaryHistory.some(s => s.userId === emp.id)).toBe(true);
    expect(ob.status).toBe('effected');
  });
  it('重复生效幂等：不重复建档', () => {
    const ob = hdb.onboardings[0];
    effectOnboarding(ob);
    const n = hdb.employees.length;
    const r = effectOnboarding(ob);
    expect(r.ok).toBe(true);
    expect(hdb.employees.length).toBe(n);
  });
  it('工号冲突整体失败不产生半截数据', () => {
    const ob = hdb.onboardings[1];
    ob.status = 'approved';
    ob.employeeNo = hdb.employees[0].employeeNo; // 强制冲突
    const empBefore = hdb.employees.length;
    const contractBefore = hdb.contracts.length;
    const r = effectOnboarding(ob);
    expect(r.ok).toBe(false);
    expect(hdb.employees.length).toBe(empBefore);
    expect(hdb.contracts.length).toBe(contractBefore);
    expect(ob.status).toBe('approved'); // 未生效
  });
  it('生效回填工号并留痕，合同三年期与定薪可溯源（补充）', () => {
    const ob = hdb.onboardings[0];
    const r = effectOnboarding(ob);
    expect(r.ok).toBe(true);
    const emp = hdb.employees[hdb.employees.length - 1];
    // T10 档案时间线按生效后回填的 employeeNo 关联入职单，自动取号必须写回单据
    expect(ob.employeeNo).toBe(emp.employeeNo);
    expect(emp.employeeNo).toMatch(/^\d{8}$/);
    const contract = hdb.contracts.find(c => c.userId === emp.id)!;
    expect(contract.endDate).toBe(`${Number(ob.plannedEntryDate.slice(0, 4)) + 3}-${emp.entryDate.slice(5)}`);
    expect(contract.status).toBe('effected');
    const salary = hdb.salaryHistory.find(s => s.userId === emp.id)!;
    expect(salary.salary).toBe(ob.salary);
    expect(salary.sourceDoc).toBe(ob.id);
    expect(hdb.changeLogs.some(c => c.entityId === emp.id && c.field === '入职建档' && c.sourceDoc === ob.id)).toBe(
      true
    );
    expect(effectOnboarding(ob).msg).toBe('已生效');
  });
  it('草稿单不可生效（补充）', () => {
    const ob = hdb.onboardings[1]; // draft
    const empBefore = hdb.employees.length;
    const r = effectOnboarding(ob);
    expect(r.ok).toBe(false);
    expect(r.msg).toBe('仅已审批通过的入职单可生效');
    expect(hdb.employees.length).toBe(empBefore);
    expect(ob.status).toBe('draft');
  });
  it('闰日入职合同止日月末钳制：2028-02-29 → 2031-02-28（R34）', () => {
    const ob = hdb.onboardings[0]; // approved
    ob.plannedEntryDate = '2028-02-29';
    const r = effectOnboarding(ob);
    expect(r.ok).toBe(true);
    const emp = hdb.employees[hdb.employees.length - 1];
    const contract = hdb.contracts.find(c => c.userId === emp.id)!;
    // 字符串拼接会产出非法的 2031-02-29，必须经 addMonths 钳制到目标月最后一天
    expect(contract.endDate).toBe('2031-02-28');
  });
  it('计划入职日期为空拒绝生效，不产生半截数据（R34）', () => {
    const ob = hdb.onboardings[0]; // approved
    ob.plannedEntryDate = '';
    const empBefore = hdb.employees.length;
    const contractBefore = hdb.contracts.length;
    const r = effectOnboarding(ob);
    expect(r.ok).toBe(false);
    expect(r.msg).toBe('计划入职日期必填');
    expect(hdb.employees.length).toBe(empBefore);
    expect(hdb.contracts.length).toBe(contractBefore);
    expect(ob.status).toBe('approved');
  });
});
