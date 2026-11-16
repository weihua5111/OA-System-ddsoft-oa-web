// 20261115-chenweihua：人事 P0 权限码集中定义（规范：perms.ts 集中 + v-auth/hasAuth）。
// 演示态用角色权限集模拟三级权限验收（E2E-03）；后台态以宿主登录态鉴权为准。
import { useAuth } from '@/hooks/business/auth';
import { demoMode, demoRole } from '../demo/mode';

export const HR_PERMS = {
  ROSTER_LIST: 'hr:core:roster:list',
  ROSTER_EXPORT: 'hr:core:roster:export',
  ROSTER_IMPORT: 'hr:core:roster:import',
  PROFILE_EDIT: 'hr:core:profile:edit',
  ORG_EDIT: 'hr:core:org:edit',
  HEADCOUNT_EDIT: 'hr:core:headcount:edit',
  ONBOARDING_CREATE: 'hr:core:onboarding:create',
  ONBOARDING_EFFECT: 'hr:core:onboarding:effect',
  REGULAR_CREATE: 'hr:core:regularization:create',
  TRANSFER_CREATE: 'hr:core:transfer:create',
  OFFBOARD_CREATE: 'hr:core:offboarding:create',
  CONTRACT_EDIT: 'hr:core:contract:edit',
  RP_EDIT: 'hr:core:rp:edit',
  CERT_EDIT: 'hr:core:certificate:edit',
  TALENT_VIEW: 'hr:core:talent:view',
  BLACKLIST_VIEW: 'hr:core:blacklist:view',
  CHANGELOG_VIEW: 'hr:core:changelog:view',
  SALARY_VIEW: 'hr:payroll:salary:view',
  DOC_APPROVE: 'hr:core:approve',
  // 20261116-chenweihua：P1 考勤假期权限码（Task 3 追加，码值 hr:att:*）。
  ATT_VIEW: 'hr:att:view',
  ATT_EDIT: 'hr:att:edit',
  ATT_REQUEST: 'hr:att:request',
  ATT_APPROVE: 'hr:att:approve',
  ATT_LOCK: 'hr:att:lock',
  ATT_BALANCE: 'hr:att:balance',
  // 20261116-chenweihua：P2 薪酬权限码（Task 3 追加，码值 hr:pay:*）。
  // 薪资隔离：deptManager 不进任何 PAY 码；employee 仅 PAY_PAYSLIP（本人工资条，页面侧再强制 userId 本人）。
  PAY_VIEW: 'hr:pay:view',
  PAY_EDIT: 'hr:pay:edit',
  PAY_RUN: 'hr:pay:run',
  PAY_PAYSLIP: 'hr:pay:payslip',
  PAY_EXPORT: 'hr:pay:export'
} as const;

const EMPLOYEE_CODES = new Set<string>([
  HR_PERMS.ROSTER_LIST,
  // 20261116-chenweihua：员工自助——考勤查看 + 假勤申请。
  HR_PERMS.ATT_VIEW,
  HR_PERMS.ATT_REQUEST,
  // 20261116-chenweihua：员工自助——本人工资条（P2 Task 3）。
  HR_PERMS.PAY_PAYSLIP
]);
const MANAGER_CODES = new Set<string>([
  HR_PERMS.ROSTER_LIST,
  HR_PERMS.ROSTER_EXPORT,
  HR_PERMS.PROFILE_EDIT,
  HR_PERMS.REGULAR_CREATE,
  HR_PERMS.TRANSFER_CREATE,
  HR_PERMS.OFFBOARD_CREATE,
  HR_PERMS.RP_EDIT,
  HR_PERMS.CERT_EDIT,
  HR_PERMS.TALENT_VIEW,
  HR_PERMS.CHANGELOG_VIEW,
  // 20261116-chenweihua：部门主管——考勤查看/自助申请/审批；不含编辑/锁定/余额账本。
  HR_PERMS.ATT_VIEW,
  HR_PERMS.ATT_REQUEST,
  HR_PERMS.ATT_APPROVE
]);

export function hrCan(code: string): boolean {
  if (!demoMode.value) {
    const { hasAuth } = useAuth();
    return hasAuth(code);
  }
  if (demoRole.value === 'hrAdmin') return true;
  if (demoRole.value === 'deptManager') return MANAGER_CODES.has(code);
  return EMPLOYEE_CODES.has(code);
}
