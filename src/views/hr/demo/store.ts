// 20261115-chenweihua：人事演示状态层（临时层，后端落地即移除）。
// 依赖：vue、types/api/hr/core、demo/seed。被依赖：hr 各页与共享组件。
// 约束：单一 reactive 数据源；演示态乐观更新+撤销；后台态写操作经 source.backendWrite 路由，不静默改本地。
import { reactive, ref } from 'vue';
import type {
  HrBlacklist,
  HrCertificate,
  HrChangeLog,
  HrContract,
  HrDept,
  HrEducation,
  HrEmployee,
  HrFamily,
  HrHeadcount,
  HrJobLevel,
  HrOffboarding,
  HrOnboarding,
  HrPost,
  HrRegularization,
  HrReminder,
  HrRewardPunishment,
  HrSalaryHistory,
  HrTalent,
  HrTransfer,
  HrWorkExp
} from '@/types/api/hr/core';
// 20261116-chenweihua：P1 考勤集合仅追加进同一 hdb（单一 reactive 数据源约束不变），P0 键与逻辑不动。
import type {
  HrAttRequest,
  HrAttendanceDaily,
  HrAttendanceGroup,
  HrAttendanceMonthly,
  HrLeaveBalance,
  HrLeaveBalanceLog,
  HrLeaveType,
  HrPunchRecord,
  HrSchedule,
  HrShift
} from '@/types/api/hr/attendance';
import type {
  HrPayrollDetail,
  HrPayrollRun,
  HrSalaryItem,
  HrSalaryProfile,
  HrSalaryProfileVersion,
  HrSalaryStructure,
  HrSocialEnrollment,
  HrSocialScheme,
  HrTaxDeduction
} from '@/types/api/hr/payroll';
// 20261116-chenweihua：P3 招聘绩效培训集合仅追加进同一 hdb（单一 reactive 数据源约束不变），P0-P2 键与逻辑不动。
import type {
  HrCandidate,
  HrCourse,
  HrInterview,
  HrJobPosting,
  HrOffer,
  HrPerfIndicator,
  HrPerfPlan,
  HrPerfTask,
  HrRecruitDemand,
  HrTrainingEnrollment,
  HrTrainingPlan
} from '@/types/api/hr/talent';
import * as seed from './seed';
import * as seedAtt from './seed-attendance';
// 20261116-chenweihua：P2 薪酬集合仅追加进同一 hdb（单一 reactive 数据源约束不变），P0/P1 键与逻辑不动。
import * as seedPay from './seed-payroll';
import * as seedTalent from './seed-talent';

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}
let idCounter = 90000;
export function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}${idCounter}`;
}

export interface Toast {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  text: string;
  undo?: () => void;
}
export const toasts = ref<Toast[]>([]);
export function pushToast(type: Toast['type'], text: string, undo?: () => void): void {
  const id = nextId('toast');
  toasts.value.push({ id, type, text, undo });
  window.setTimeout(() => dismissToast(id), undo ? 7000 : 3800);
}
export function dismissToast(id: string): void {
  toasts.value = toasts.value.filter(t => t.id !== id);
}

export const hdb = reactive({
  employees: clone(seed.seedEmployees) as HrEmployee[],
  depts: clone(seed.seedDepts) as HrDept[],
  posts: clone(seed.seedPosts) as HrPost[],
  levels: clone(seed.seedLevels) as HrJobLevel[],
  headcounts: clone(seed.seedHeadcounts) as HrHeadcount[],
  contracts: clone(seed.seedContracts) as HrContract[],
  onboardings: clone(seed.seedOnboardings) as HrOnboarding[],
  regularizations: clone(seed.seedRegularizations) as HrRegularization[],
  transfers: clone(seed.seedTransfers) as HrTransfer[],
  offboardings: clone(seed.seedOffboardings) as HrOffboarding[],
  rewardPunishments: clone(seed.seedRewardPunishments) as HrRewardPunishment[],
  certificates: clone(seed.seedCertificates) as HrCertificate[],
  talents: clone(seed.seedTalents) as HrTalent[],
  blacklist: clone(seed.seedBlacklist) as HrBlacklist[],
  changeLogs: clone(seed.seedChangeLogs) as HrChangeLog[],
  reminders: [] as HrReminder[],
  educations: clone(seed.seedEducations) as HrEducation[],
  workExps: clone(seed.seedWorkExps) as HrWorkExp[],
  families: clone(seed.seedFamilies) as HrFamily[],
  salaryHistory: clone(seed.seedSalaryHistory) as HrSalaryHistory[],
  shifts: clone(seedAtt.seedShifts) as HrShift[],
  attendanceGroups: clone(seedAtt.seedAttendanceGroups) as HrAttendanceGroup[],
  schedules: clone(seedAtt.seedSchedules) as HrSchedule[],
  punchRecords: clone(seedAtt.seedPunchRecords) as HrPunchRecord[],
  leaveTypes: clone(seedAtt.seedLeaveTypes) as HrLeaveType[],
  leaveBalances: clone(seedAtt.seedLeaveBalances) as HrLeaveBalance[],
  leaveBalanceLogs: clone(seedAtt.seedLeaveBalanceLogs) as HrLeaveBalanceLog[],
  attRequests: clone(seedAtt.seedAttRequests) as HrAttRequest[],
  attendanceDaily: clone(seedAtt.seedAttendanceDaily) as HrAttendanceDaily[],
  attendanceMonthly: clone(seedAtt.seedAttendanceMonthly) as HrAttendanceMonthly[],
  salaryItems: clone(seedPay.seedSalaryItems) as HrSalaryItem[],
  salaryStructures: clone(seedPay.seedSalaryStructures) as HrSalaryStructure[],
  salaryProfiles: clone(seedPay.seedSalaryProfiles) as HrSalaryProfile[],
  salaryProfileVersions: clone(seedPay.seedSalaryProfileVersions) as HrSalaryProfileVersion[],
  socialSchemes: clone(seedPay.seedSocialSchemes) as HrSocialScheme[],
  socialEnrollments: clone(seedPay.seedSocialEnrollments) as HrSocialEnrollment[],
  taxDeductions: clone(seedPay.seedTaxDeductions) as HrTaxDeduction[],
  payrollRuns: clone(seedPay.seedPayrollRuns) as HrPayrollRun[],
  payrollDetails: clone(seedPay.seedPayrollDetails) as HrPayrollDetail[],
  recruitDemands: clone(seedTalent.seedRecruitDemands) as HrRecruitDemand[],
  jobPostings: clone(seedTalent.seedJobPostings) as HrJobPosting[],
  candidates: clone(seedTalent.seedCandidates) as HrCandidate[],
  interviews: clone(seedTalent.seedInterviews) as HrInterview[],
  offers: clone(seedTalent.seedOffers) as HrOffer[],
  perfIndicators: clone(seedTalent.seedPerfIndicators) as HrPerfIndicator[],
  perfPlans: clone(seedTalent.seedPerfPlans) as HrPerfPlan[],
  perfTasks: clone(seedTalent.seedPerfTasks) as HrPerfTask[],
  courses: clone(seedTalent.seedCourses) as HrCourse[],
  trainingPlans: clone(seedTalent.seedTrainingPlans) as HrTrainingPlan[],
  trainingEnrollments: clone(seedTalent.seedTrainingEnrollments) as HrTrainingEnrollment[]
});

export interface ChangeArgs {
  entity: string;
  entityId: string;
  entityName: string;
  field: string;
  before: string;
  after: string;
  sourceDoc?: string;
}
// 20261115-chenweihua：R16——台账时刻须与用户时钟一致：toISOString 是 UTC，与本地（UTC+8）差 8 小时，
// 故改用本地时间 getFullYear/getMonth+1/getDate/getHours/getMinutes/getSeconds 补零拼接。
export function localTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return `${date} ${time}`;
}
export function logChange(args: ChangeArgs): void {
  hdb.changeLogs.push({
    id: nextId('CL'),
    entity: args.entity,
    entityId: args.entityId,
    entityName: args.entityName,
    field: args.field,
    before: args.before,
    after: args.after,
    sourceDoc: args.sourceDoc ?? '',
    operator: 'HR',
    time: localTimestamp()
  });
}
