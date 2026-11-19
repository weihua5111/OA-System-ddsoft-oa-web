// 20261119-chenweihua：人事单页工作台导航配置（左导航+右内容，用户拍板形态）。
// 页面 key 与路由 name 一致，组件经 extendedViews[key] 懒加载嵌入（单一 import 真源）；
// label/path 镜像 routes/index.ts 的 /hr 块 meta.title 与 path（路由改名时 key 失配会响亮报错）。
// 域分组按 view 码门控（hrCan），无权域整组隐藏；profile/:id 详情参数路由不入导航（经花名册查看打开）。
// 20261119-chenweihua：icon 键照 PvPartnerSidebar 的 SVG 图标集，左导航样式与伙伴管理一致。
import { HR_PERMS } from '../core/perms';

export interface HrNavPage {
  /** 路由 name，亦为 extendedViews 的组件键 */
  key: string;
  /** 路由 path（相对 /hr），用于 URL query 同步 */
  path: string;
  label: string;
  /** SVG 图标键（workspace.vue icons 映射） */
  icon: string;
}

export interface HrNavDomain {
  key: string;
  label: string;
  /** 域可见性权限码（hrCan 判定） */
  viewCode: string;
  pages: HrNavPage[];
}

export const HR_NAV_DOMAINS: HrNavDomain[] = [
  // 20261119-chenweihua：HR驾驶舱置顶为导航第一个菜单（用户拍板）。独立无标题域（label 空，
  // workspace 不渲染分组标题），门控仍走 ANALYSIS_VIEW——无权时整组隐藏，不牵连其余域。
  {
    key: 'dashboard',
    label: '',
    viewCode: HR_PERMS.ANALYSIS_VIEW,
    pages: [{ key: 'hr_analysis_dashboard', path: 'analysis/dashboard', label: 'HR驾驶舱', icon: 'grid' }]
  },
  {
    key: 'core',
    label: '核心人事',
    viewCode: HR_PERMS.ROSTER_LIST,
    pages: [
      { key: 'hr_core_org', path: 'core/org', label: '组织与编制', icon: 'tree' },
      { key: 'hr_core_job_level', path: 'core/job-level', label: '岗位职级', icon: 'scale' },
      { key: 'hr_core_roster', path: 'core/roster', label: '员工花名册', icon: 'users' },
      { key: 'hr_core_onboarding', path: 'core/onboarding', label: '入职管理', icon: 'check' },
      { key: 'hr_core_regularization', path: 'core/regularization', label: '转正管理', icon: 'cert' },
      { key: 'hr_core_transfer', path: 'core/transfer', label: '人事异动', icon: 'sync' },
      { key: 'hr_core_offboarding', path: 'core/offboarding', label: '离职管理', icon: 'box' },
      { key: 'hr_core_contract', path: 'core/contract', label: '合同管理', icon: 'cert' },
      { key: 'hr_core_reward_punishment', path: 'core/reward-punishment', label: '奖惩管理', icon: 'stamp' },
      { key: 'hr_core_certificate', path: 'core/certificate', label: '证照管理', icon: 'cert' },
      { key: 'hr_core_talent', path: 'core/talent', label: '人才库', icon: 'users' },
      { key: 'hr_core_blacklist', path: 'core/blacklist', label: '黑名单', icon: 'shield' },
      { key: 'hr_core_change_log', path: 'core/change-log', label: '变更台账', icon: 'mail' },
      { key: 'hr_core_reminder', path: 'core/reminder', label: '提醒中心', icon: 'bell' }
    ]
  },
  {
    key: 'attendance',
    label: '考勤假期',
    viewCode: HR_PERMS.ATT_VIEW,
    pages: [
      { key: 'hr_att_shift', path: 'attendance/shift', label: '班次管理', icon: 'grid' },
      { key: 'hr_att_group', path: 'attendance/group', label: '考勤组', icon: 'users' },
      { key: 'hr_att_schedule', path: 'attendance/schedule', label: '排班管理', icon: 'grid' },
      { key: 'hr_att_punch', path: 'attendance/punch', label: '打卡记录', icon: 'check' },
      { key: 'hr_att_leave_type', path: 'attendance/leave-type', label: '假期类型', icon: 'cert' },
      { key: 'hr_att_leave_balance', path: 'attendance/leave-balance', label: '假期余额', icon: 'coin' },
      { key: 'hr_att_request', path: 'attendance/request', label: '假勤单据', icon: 'mail' },
      { key: 'hr_att_daily', path: 'attendance/daily', label: '考勤日汇总', icon: 'chart' },
      { key: 'hr_att_monthly', path: 'attendance/monthly', label: '考勤月报', icon: 'chart' },
      { key: 'hr_att_exception', path: 'attendance/exception', label: '考勤异常', icon: 'shield' }
    ]
  },
  {
    key: 'payroll',
    label: '薪酬福利',
    viewCode: HR_PERMS.PAY_VIEW,
    pages: [
      { key: 'hr_pay_salary_structure', path: 'payroll/salary-structure', label: '薪资结构', icon: 'tree' },
      { key: 'hr_pay_salary_profile', path: 'payroll/salary-profile', label: '定薪档案', icon: 'coin' },
      { key: 'hr_pay_social_scheme', path: 'payroll/social-scheme', label: '社保方案', icon: 'shield' },
      { key: 'hr_pay_social_enrollment', path: 'payroll/social-enrollment', label: '参保登记', icon: 'cert' },
      { key: 'hr_pay_tax_deduction', path: 'payroll/tax-deduction', label: '专项附加扣除', icon: 'coin' },
      { key: 'hr_pay_payroll_run', path: 'payroll/payroll-run', label: '月度核算', icon: 'scale' },
      { key: 'hr_pay_payslip', path: 'payroll/payslip', label: '工资条', icon: 'coin' },
      { key: 'hr_pay_bank_export', path: 'payroll/bank-export', label: '银行代发', icon: 'truck' }
    ]
  },
  {
    key: 'recruit',
    label: '招聘管理',
    viewCode: HR_PERMS.REC_VIEW,
    pages: [
      { key: 'hr_rec_demand', path: 'recruit/demand', label: '招聘需求', icon: 'mail' },
      { key: 'hr_rec_posting', path: 'recruit/posting', label: '职位发布', icon: 'megaphone' },
      { key: 'hr_rec_candidate', path: 'recruit/candidate', label: '候选人管理', icon: 'users' },
      { key: 'hr_rec_interview', path: 'recruit/interview', label: '面试管理', icon: 'handshake' },
      { key: 'hr_rec_offer', path: 'recruit/offer', label: 'Offer管理', icon: 'cert' }
    ]
  },
  {
    key: 'performance',
    label: '绩效管理',
    viewCode: HR_PERMS.PERF_VIEW,
    pages: [
      { key: 'hr_perf_indicator', path: 'performance/indicator', label: '绩效指标', icon: 'target' },
      { key: 'hr_perf_plan', path: 'performance/plan', label: '绩效方案', icon: 'grid' },
      { key: 'hr_perf_task', path: 'performance/task', label: '绩效任务', icon: 'check' },
      { key: 'hr_perf_calibration', path: 'performance/calibration', label: '绩效校准', icon: 'scale' }
    ]
  },
  {
    key: 'training',
    label: '培训管理',
    viewCode: HR_PERMS.TRN_VIEW,
    pages: [
      { key: 'hr_trn_course', path: 'training/course', label: '课程管理', icon: 'cert' },
      { key: 'hr_trn_plan', path: 'training/plan', label: '培训计划', icon: 'grid' },
      { key: 'hr_trn_enrollment', path: 'training/enrollment', label: '培训报名', icon: 'check' },
      { key: 'hr_trn_record', path: 'training/record', label: '培训记录', icon: 'chart' }
    ]
  },
  {
    key: 'portal',
    label: '自助门户',
    viewCode: HR_PERMS.POR_VIEW,
    pages: [
      { key: 'hr_por_my_profile', path: 'portal/my-profile', label: '我的档案', icon: 'users' },
      { key: 'hr_por_my_payslip', path: 'portal/my-payslip', label: '我的工资条', icon: 'coin' },
      { key: 'hr_por_my_leave', path: 'portal/my-leave', label: '我的假期', icon: 'cert' },
      { key: 'hr_por_my_request', path: 'portal/my-request', label: '我的申请', icon: 'mail' },
      { key: 'hr_por_my_cert', path: 'portal/my-cert', label: '我的证照', icon: 'cert' },
      { key: 'hr_por_my_training', path: 'portal/my-training', label: '我的培训', icon: 'cert' },
      { key: 'hr_por_my_performance', path: 'portal/my-performance', label: '我的绩效', icon: 'chart' }
    ]
  },
  {
    key: 'analysis',
    label: '分析驾驶舱',
    viewCode: HR_PERMS.ANALYSIS_VIEW,
    pages: [{ key: 'hr_analysis_report', path: 'analysis/report', label: '报表中心', icon: 'chart' }]
  }
];

/** 默认选中页（员工花名册） */
export const HR_WORKSPACE_DEFAULT_KEY = 'hr_core_roster';

export function findPageByKey(key: string): HrNavPage | undefined {
  for (const d of HR_NAV_DOMAINS) {
    const hit = d.pages.find(p => p.key === key);
    if (hit) return hit;
  }
  return undefined;
}

export function findPageByPath(path: string): HrNavPage | undefined {
  for (const d of HR_NAV_DOMAINS) {
    const hit = d.pages.find(p => p.path === path);
    if (hit) return hit;
  }
  return undefined;
}
