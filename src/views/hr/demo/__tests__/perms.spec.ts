// src/views/hr/demo/__tests__/perms.spec.ts
import { describe, expect, it, vi } from 'vitest';
import { HR_PERMS, hrCan } from '../../core/perms';
import { setDemoMode, setDemoRole } from '../mode';

vi.mock('@/hooks/business/auth', () => ({ useAuth: () => ({ hasAuth: (c: string) => c === 'hr:core:roster:list' }) }));

describe('hrCan', () => {
  it('演示态 hrAdmin 全权限', () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    expect(hrCan(HR_PERMS.SALARY_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.BLACKLIST_VIEW)).toBe(true);
  });
  it('演示态 employee 无薪资/黑名单权限，可看花名册', () => {
    setDemoRole('employee');
    expect(hrCan(HR_PERMS.SALARY_VIEW)).toBe(false);
    expect(hrCan(HR_PERMS.BLACKLIST_VIEW)).toBe(false);
    expect(hrCan(HR_PERMS.ROSTER_LIST)).toBe(true);
  });
  it('演示态 deptManager 无薪酬权限', () => {
    setDemoRole('deptManager');
    expect(hrCan(HR_PERMS.SALARY_VIEW)).toBe(false);
    expect(hrCan(HR_PERMS.TRANSFER_CREATE)).toBe(true);
  });
  it('后台态走宿主 hasAuth', () => {
    setDemoMode(false);
    expect(hrCan(HR_PERMS.ROSTER_LIST)).toBe(true);
    expect(hrCan(HR_PERMS.SALARY_VIEW)).toBe(false);
  });
});

// 20261116-chenweihua：P1 考勤权限码负向用例（Task 3）。
describe('hrCan ATT 权限码', () => {
  it('演示态 hrAdmin 拥有全部 ATT 权限', () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    expect(hrCan(HR_PERMS.ATT_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_EDIT)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_REQUEST)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_APPROVE)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_LOCK)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_BALANCE)).toBe(true);
  });
  it('演示态 employee 仅可查看与自助申请，无编辑/锁定/审批/余额权限', () => {
    setDemoMode(true);
    setDemoRole('employee');
    expect(hrCan(HR_PERMS.ATT_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_REQUEST)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_EDIT)).toBe(false);
    expect(hrCan(HR_PERMS.ATT_LOCK)).toBe(false);
    expect(hrCan(HR_PERMS.ATT_APPROVE)).toBe(false);
    expect(hrCan(HR_PERMS.ATT_BALANCE)).toBe(false);
  });
  it('演示态 deptManager 可查看/申请/审批，无编辑/锁定/余额权限', () => {
    setDemoMode(true);
    setDemoRole('deptManager');
    expect(hrCan(HR_PERMS.ATT_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_REQUEST)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_APPROVE)).toBe(true);
    expect(hrCan(HR_PERMS.ATT_EDIT)).toBe(false);
    expect(hrCan(HR_PERMS.ATT_LOCK)).toBe(false);
    expect(hrCan(HR_PERMS.ATT_BALANCE)).toBe(false);
  });
});

// 20261116-chenweihua：P2 薪酬权限码负向用例（Task 3）——薪资隔离：deptManager 无任何 PAY 码。
describe('hrCan PAY 权限码', () => {
  it('演示态 hrAdmin 拥有全部 PAY 权限', () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    expect(hrCan(HR_PERMS.PAY_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.PAY_EDIT)).toBe(true);
    expect(hrCan(HR_PERMS.PAY_RUN)).toBe(true);
    expect(hrCan(HR_PERMS.PAY_PAYSLIP)).toBe(true);
    expect(hrCan(HR_PERMS.PAY_EXPORT)).toBe(true);
  });
  it('演示态 employee 仅本人工资条，无查看/编辑/核算/导出权限', () => {
    setDemoMode(true);
    setDemoRole('employee');
    expect(hrCan(HR_PERMS.PAY_PAYSLIP)).toBe(true);
    expect(hrCan(HR_PERMS.PAY_VIEW)).toBe(false);
    expect(hrCan(HR_PERMS.PAY_EDIT)).toBe(false);
    expect(hrCan(HR_PERMS.PAY_RUN)).toBe(false);
    expect(hrCan(HR_PERMS.PAY_EXPORT)).toBe(false);
  });
  it('演示态 deptManager 无任何 PAY 权限（薪资隔离）', () => {
    setDemoMode(true);
    setDemoRole('deptManager');
    expect(hrCan(HR_PERMS.PAY_VIEW)).toBe(false);
    expect(hrCan(HR_PERMS.PAY_EDIT)).toBe(false);
    expect(hrCan(HR_PERMS.PAY_RUN)).toBe(false);
    expect(hrCan(HR_PERMS.PAY_PAYSLIP)).toBe(false);
    expect(hrCan(HR_PERMS.PAY_EXPORT)).toBe(false);
  });
});

// 20261116-chenweihua：P3 招聘权限码负向用例（Task 3）——招聘域仅 hrAdmin 可编辑/审批，deptManager 只读，employee 不可见。
describe('hrCan REC 权限码', () => {
  it('演示态 hrAdmin 拥有全部 REC 权限', () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    expect(hrCan(HR_PERMS.REC_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.REC_EDIT)).toBe(true);
    expect(hrCan(HR_PERMS.REC_APPROVE)).toBe(true);
  });
  it('演示态 employee 无任何 REC 权限', () => {
    setDemoMode(true);
    setDemoRole('employee');
    expect(hrCan(HR_PERMS.REC_VIEW)).toBe(false);
    expect(hrCan(HR_PERMS.REC_EDIT)).toBe(false);
    expect(hrCan(HR_PERMS.REC_APPROVE)).toBe(false);
  });
  it('演示态 deptManager 仅可查看，无编辑/审批权限', () => {
    setDemoMode(true);
    setDemoRole('deptManager');
    expect(hrCan(HR_PERMS.REC_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.REC_EDIT)).toBe(false);
    expect(hrCan(HR_PERMS.REC_APPROVE)).toBe(false);
  });
});

// 20261116-chenweihua：P3 绩效权限码负向用例（Task 3）——deptManager 编辑限本部门 managerScore（页面侧再强制部门过滤），校准仅 hrAdmin。
describe('hrCan PER 权限码', () => {
  it('演示态 hrAdmin 拥有全部 PER 权限', () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    expect(hrCan(HR_PERMS.PERF_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.PERF_EDIT)).toBe(true);
    expect(hrCan(HR_PERMS.PERF_CALIBRATE)).toBe(true);
  });
  it('演示态 employee 仅可查看（本人），无编辑/校准权限', () => {
    setDemoMode(true);
    setDemoRole('employee');
    expect(hrCan(HR_PERMS.PERF_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.PERF_EDIT)).toBe(false);
    expect(hrCan(HR_PERMS.PERF_CALIBRATE)).toBe(false);
  });
  it('演示态 deptManager 可查看/编辑（本部门），无校准权限', () => {
    setDemoMode(true);
    setDemoRole('deptManager');
    expect(hrCan(HR_PERMS.PERF_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.PERF_EDIT)).toBe(true);
    expect(hrCan(HR_PERMS.PERF_CALIBRATE)).toBe(false);
  });
});

// 20261116-chenweihua：P3 培训权限码负向用例（Task 3）——employee 仅查看（报名走页面动作，不放开编辑）。
describe('hrCan TRN 权限码', () => {
  it('演示态 hrAdmin 拥有全部 TRN 权限', () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    expect(hrCan(HR_PERMS.TRN_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.TRN_EDIT)).toBe(true);
  });
  it('演示态 employee 仅可查看（报名），无编辑权限', () => {
    setDemoMode(true);
    setDemoRole('employee');
    expect(hrCan(HR_PERMS.TRN_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.TRN_EDIT)).toBe(false);
  });
  it('演示态 deptManager 仅可查看，无编辑权限', () => {
    setDemoMode(true);
    setDemoRole('deptManager');
    expect(hrCan(HR_PERMS.TRN_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.TRN_EDIT)).toBe(false);
  });
});

// 20261117-chenweihua：P4 门户/分析权限码负向用例（Task 2）——POR 员工自助默认持；
// ANALYSIS 仅 hrAdmin/deptManager（本部门口径由页面侧过滤），employee 不可见驾驶舱/报表。
describe('hrCan POR/ANALYSIS 权限码', () => {
  it('演示态 hrAdmin 拥有 POR/ANALYSIS 两码', () => {
    setDemoMode(true);
    setDemoRole('hrAdmin');
    expect(hrCan(HR_PERMS.POR_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.ANALYSIS_VIEW)).toBe(true);
  });
  it('演示态 employee 默认持 POR_VIEW，无 ANALYSIS_VIEW', () => {
    setDemoMode(true);
    setDemoRole('employee');
    expect(hrCan(HR_PERMS.POR_VIEW)).toBe(true);
    expect(hrCan(HR_PERMS.ANALYSIS_VIEW)).toBe(false);
  });
  it('演示态 deptManager 持 ANALYSIS_VIEW（本部门口径驾驶舱），无 POR_VIEW（T2 审查 Minor-1 负向）', () => {
    setDemoMode(true);
    setDemoRole('deptManager');
    expect(hrCan(HR_PERMS.ANALYSIS_VIEW)).toBe(true);
    // 自助门户是 employee 本人视角，deptManager 不持 POR_VIEW（管理侧走各域列表页）。
    expect(hrCan(HR_PERMS.POR_VIEW)).toBe(false);
  });
  it('POR 域仅 view 码，无写码（自助页写动作走各域既有码）', () => {
    expect(HR_PERMS.POR_VIEW).toBe('hr:por:view');
    expect(HR_PERMS.ANALYSIS_VIEW).toBe('hr:analysis:view');
    expect(Object.values(HR_PERMS).filter(c => c.startsWith('hr:por:'))).toEqual([HR_PERMS.POR_VIEW]);
  });
});
