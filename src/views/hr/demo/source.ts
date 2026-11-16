// 20261115-chenweihua：人事数据源桥接。开关开=静态种子；关=后台 /hr/* 接口。
// 依赖：demo/store(hdb)、demo/seed、demo/mode、service/api/hr。被依赖：hr 各页写操作与 hr-page。
// 约束：关闭后不静默回退假数据；资源映射实时比对（数组整体替换后仍有效）；序列号守卫防旧响应覆盖。
import { hrCreate, hrList, hrRemove, hrUpdate } from '@/service/api/hr';
import { hdb, pushToast } from './store';
import * as seed from './seed';
// 20261116-chenweihua：P1 考勤种子仅追加映射条目；reloadHrData 演示分支按 Object.keys(seedMap)
// 遍历播种，新集合自动被覆盖，既有守卫/序列号逻辑不动。
import * as seedAtt from './seed-attendance';
// 20261116-chenweihua：P2 薪酬种子仅追加映射条目；reloadHrData 演示分支按 Object.keys(seedMap)
// 遍历播种，新集合自动被覆盖，既有守卫/序列号逻辑不动。
import * as seedPay from './seed-payroll';
// 20261116-chenweihua：P3 招聘绩效培训种子仅追加映射条目；reloadHrData 演示分支按 Object.keys(seedMap)
// 遍历播种，新集合自动被覆盖，既有守卫/序列号逻辑不动。
import * as seedTalent from './seed-talent';
import { backendReady, demoMode } from './mode';

const clone = (v: any) => JSON.parse(JSON.stringify(v));

type Dataset = [any, string, string];
let datasetsCache: Dataset[] | null = null;
function getDatasets(): Dataset[] {
  if (!datasetsCache) {
    datasetsCache = [
      [hdb, 'employees', 'employee'],
      [hdb, 'depts', 'dept'],
      [hdb, 'posts', 'post'],
      [hdb, 'levels', 'jobLevel'],
      [hdb, 'headcounts', 'headcount'],
      [hdb, 'contracts', 'contract'],
      [hdb, 'onboardings', 'onboarding'],
      [hdb, 'regularizations', 'regularization'],
      [hdb, 'transfers', 'transfer'],
      [hdb, 'offboardings', 'offboarding'],
      [hdb, 'rewardPunishments', 'rewardPunishment'],
      [hdb, 'certificates', 'certificate'],
      [hdb, 'talents', 'talent'],
      [hdb, 'blacklist', 'blacklist'],
      [hdb, 'changeLogs', 'changeLog'],
      [hdb, 'reminders', 'reminder'],
      [hdb, 'educations', 'education'],
      [hdb, 'workExps', 'workExp'],
      [hdb, 'families', 'family'],
      [hdb, 'salaryHistory', 'salaryHistory'],
      [hdb, 'shifts', 'shift'],
      [hdb, 'attendanceGroups', 'attendanceGroup'],
      [hdb, 'schedules', 'schedule'],
      [hdb, 'punchRecords', 'punchRecord'],
      [hdb, 'leaveTypes', 'leaveType'],
      [hdb, 'leaveBalances', 'leaveBalance'],
      [hdb, 'leaveBalanceLogs', 'leaveBalanceLog'],
      [hdb, 'attRequests', 'attRequest'],
      [hdb, 'attendanceDaily', 'attendanceDaily'],
      [hdb, 'attendanceMonthly', 'attendanceMonthly'],
      [hdb, 'salaryItems', 'salaryItem'],
      [hdb, 'salaryStructures', 'salaryStructure'],
      [hdb, 'salaryProfiles', 'salaryProfile'],
      [hdb, 'salaryProfileVersions', 'salaryProfileVersion'],
      [hdb, 'socialSchemes', 'socialScheme'],
      [hdb, 'socialEnrollments', 'socialEnrollment'],
      [hdb, 'taxDeductions', 'taxDeduction'],
      [hdb, 'payrollRuns', 'payrollRun'],
      [hdb, 'payrollDetails', 'payrollDetail'],
      [hdb, 'recruitDemands', 'recruitDemand'],
      [hdb, 'jobPostings', 'jobPosting'],
      [hdb, 'candidates', 'candidate'],
      [hdb, 'interviews', 'interview'],
      [hdb, 'offers', 'offer'],
      [hdb, 'perfIndicators', 'perfIndicator'],
      [hdb, 'perfPlans', 'perfPlan'],
      [hdb, 'perfTasks', 'perfTask'],
      [hdb, 'courses', 'course'],
      [hdb, 'trainingPlans', 'trainingPlan'],
      [hdb, 'trainingEnrollments', 'trainingEnrollment']
    ];
  }
  return datasetsCache;
}

export function resourceOf(rows: any[]): string | undefined {
  const hit = getDatasets().find(([obj, key]) => obj[key] === rows);
  return hit ? hit[2] : undefined;
}

let reloadSeq = 0;

export async function reloadDataset(resource: string): Promise<void> {
  const hit = getDatasets().find(([, , res]) => res === resource);
  if (!hit) return;
  const [obj, key] = hit;
  // 20261115-chenweihua：R15——await 前捕获序列号：切回演示态或新一轮 reload 后，
  // 晚归回填不得覆盖种子/新数据源（与 reloadHrData 的序列号守卫同口径）。
  const seq = reloadSeq;
  try {
    const rows = await hrList(resource);
    if (seq !== reloadSeq || demoMode.value) return;
    obj[key] = rows;
  } catch {
    // 回填失败保留现有数据由调用方重试；错误提示已由全局请求层弹出
  }
}

// 20261115-chenweihua：纯判断（不弹提示）——后台态且资源无映射时才拦截，
// 供 {ok,message} 型写函数使用，提示由页面层按约定弹出（与 partner specializedWriteBlocked 同口径）。
export function hrWriteBlocked(rows: any[]): boolean {
  return !demoMode.value && resourceOf(rows) === undefined;
}

export async function backendWrite(rows: any[], op: 'create' | 'update' | 'remove', payload?: any): Promise<boolean> {
  if (demoMode.value) return false;
  const res = resourceOf(rows);
  if (!res) {
    pushToast('error', '后台资源映射缺失，本次操作已阻止');
    return true;
  }
  try {
    if (op === 'create') await hrCreate(res, payload);
    else if (op === 'update') await hrUpdate(res, payload);
    else await hrRemove(res, payload?.ids ?? []);
    await reloadDataset(res);
    pushToast('success', '已同步到后台');
  } catch {
    // 失败提示由全局请求层原样弹出后端 msg，此处不叠加通用文案
  }
  return true;
}

const seedMap: Record<string, any> = {
  employees: seed.seedEmployees,
  depts: seed.seedDepts,
  posts: seed.seedPosts,
  levels: seed.seedLevels,
  headcounts: seed.seedHeadcounts,
  contracts: seed.seedContracts,
  onboardings: seed.seedOnboardings,
  regularizations: seed.seedRegularizations,
  transfers: seed.seedTransfers,
  offboardings: seed.seedOffboardings,
  rewardPunishments: seed.seedRewardPunishments,
  certificates: seed.seedCertificates,
  talents: seed.seedTalents,
  blacklist: seed.seedBlacklist,
  changeLogs: seed.seedChangeLogs,
  educations: seed.seedEducations,
  workExps: seed.seedWorkExps,
  families: seed.seedFamilies,
  salaryHistory: seed.seedSalaryHistory,
  shifts: seedAtt.seedShifts,
  attendanceGroups: seedAtt.seedAttendanceGroups,
  schedules: seedAtt.seedSchedules,
  punchRecords: seedAtt.seedPunchRecords,
  leaveTypes: seedAtt.seedLeaveTypes,
  leaveBalances: seedAtt.seedLeaveBalances,
  leaveBalanceLogs: seedAtt.seedLeaveBalanceLogs,
  attRequests: seedAtt.seedAttRequests,
  attendanceDaily: seedAtt.seedAttendanceDaily,
  attendanceMonthly: seedAtt.seedAttendanceMonthly,
  salaryItems: seedPay.seedSalaryItems,
  salaryStructures: seedPay.seedSalaryStructures,
  salaryProfiles: seedPay.seedSalaryProfiles,
  salaryProfileVersions: seedPay.seedSalaryProfileVersions,
  socialSchemes: seedPay.seedSocialSchemes,
  socialEnrollments: seedPay.seedSocialEnrollments,
  taxDeductions: seedPay.seedTaxDeductions,
  payrollRuns: seedPay.seedPayrollRuns,
  payrollDetails: seedPay.seedPayrollDetails,
  recruitDemands: seedTalent.seedRecruitDemands,
  jobPostings: seedTalent.seedJobPostings,
  candidates: seedTalent.seedCandidates,
  interviews: seedTalent.seedInterviews,
  offers: seedTalent.seedOffers,
  perfIndicators: seedTalent.seedPerfIndicators,
  perfPlans: seedTalent.seedPerfPlans,
  perfTasks: seedTalent.seedPerfTasks,
  courses: seedTalent.seedCourses,
  trainingPlans: seedTalent.seedTrainingPlans,
  trainingEnrollments: seedTalent.seedTrainingEnrollments
};

let loadedMode: boolean | null = null;
export async function reloadHrData(): Promise<void> {
  const seq = reloadSeq + 1;
  reloadSeq = seq;
  loadedMode = demoMode.value;
  if (demoMode.value) {
    Object.keys(seedMap).forEach(k => {
      (hdb as any)[k] = clone(seedMap[k]);
    });
    hdb.reminders = [];
    backendReady.value = false;
    return;
  }
  // 20261115-chenweihua：R12 整轮饱和告警去重标记——任一数据集触顶 500 只弹一次，不逐数据集叠加。
  let capHit = false;
  const results = await Promise.all(
    getDatasets().map(async ([obj, key, res]) => {
      try {
        const rows = await hrList(res);
        // 序列号守卫必须在赋值前：旧请求晚归不得覆盖新数据源（TC-DEMO-05）
        if (seq !== reloadSeq) return false;
        if (rows.length === 500) capHit = true;
        obj[key] = rows;
        return true;
      } catch {
        if (seq === reloadSeq) obj[key] = [];
        return false;
      }
    })
  );
  if (seq !== reloadSeq) return;
  if (capHit) pushToast('warning', '后台数据可能超过 500 条上限，完整分页将在后端阶段实现');
  backendReady.value = results.every(Boolean);
}
export async function ensureHrData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadHrData();
}
