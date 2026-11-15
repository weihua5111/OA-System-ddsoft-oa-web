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
