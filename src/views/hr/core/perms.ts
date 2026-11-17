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
  PAY_EXPORT: 'hr:pay:export',
  // 20261116-chenweihua：P3 招聘权限码（Task 3 追加，码值 hr:rec:*）。
  // 招聘域涉候选人隐私与 Offer 薪资：employee 不进任何 REC 码；deptManager 仅 VIEW（需求/面试只读本部门）。
  REC_VIEW: 'hr:rec:view',
  REC_EDIT: 'hr:rec:edit',
  REC_APPROVE: 'hr:rec:approve',
  // 20261116-chenweihua：P3 绩效权限码（Task 3 追加，码值 hr:perf:*）。
  // deptManager 的 EDIT 限本部门 managerScore（页面侧再强制部门过滤）；校准 CALIBRATE 仅 hrAdmin。
  PERF_VIEW: 'hr:perf:view',
  PERF_EDIT: 'hr:perf:edit',
  PERF_CALIBRATE: 'hr:perf:calibrate',
  // 20261116-chenweihua：P3 培训权限码（Task 3 追加，码值 hr:trn:*）。
  // employee 仅 VIEW（报名是页面动作，不放开 EDIT）；课程/计划维护仅 hrAdmin。
  TRN_VIEW: 'hr:trn:view',
  TRN_EDIT: 'hr:trn:edit',
  // 20261117-chenweihua：P4 门户/分析权限码（Task 2 追加，码值 hr:por:* / hr:analysis:*）。
  // POR 仅 view 码：自助页写动作走各域既有码（ATT_REQUEST/PAY_PAYSLIP 等），页面侧再强制 userId 本人；
  // ANALYSIS 仅 hrAdmin/deptManager（驾驶舱/报表），deptManager 本部门口径由页面侧过滤。
  POR_VIEW: 'hr:por:view',
  ANALYSIS_VIEW: 'hr:analysis:view'
} as const;

const EMPLOYEE_CODES = new Set<string>([
  HR_PERMS.ROSTER_LIST,
  // 20261116-chenweihua：员工自助——考勤查看 + 假勤申请。
  HR_PERMS.ATT_VIEW,
  HR_PERMS.ATT_REQUEST,
  // 20261116-chenweihua：员工自助——本人工资条（P2 Task 3）。
  HR_PERMS.PAY_PAYSLIP,
  // 20261116-chenweihua：员工自助——本人绩效查看 + 培训查看/报名（P3 Task 3，页面侧再强制 userId 本人）。
  HR_PERMS.PERF_VIEW,
  HR_PERMS.TRN_VIEW,
  // 20261117-chenweihua：员工自助——门户 7 页默认持（P4 Task 2，页面侧再强制 userId 本人）。
  HR_PERMS.POR_VIEW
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
  HR_PERMS.ATT_APPROVE,
  // 20261116-chenweihua：部门主管——招聘/培训只读；绩效可查看+本部门上级评（P3 Task 3）；不含招聘审批/绩效校准/培训编辑。
  HR_PERMS.REC_VIEW,
  HR_PERMS.PERF_VIEW,
  HR_PERMS.PERF_EDIT,
  HR_PERMS.TRN_VIEW,
  // 20261117-chenweihua：部门主管——驾驶舱/报表查看（P4 Task 2，本部门口径由页面侧过滤）。
  HR_PERMS.ANALYSIS_VIEW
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
