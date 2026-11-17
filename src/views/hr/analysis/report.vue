<script setup lang="ts">
// 20261117-chenweihua：报表中心（P4 Task 6，FR-POR-04）。六标准报表选择+月份轴+预览+自定义列勾选导出
// （exportRows 只投影勾选列）；报表口径/列定义/掩码全部消费 report/definitions 纯构建器（薪酬汇总经其
// 消费 P2 monthlyCost 冻结口径，不建第二份聚合）。ANALYSIS_VIEW 页面守卫；deptManager 本部门口径与
// dashboard.vue T5 冻结先例同口径：演示态固定 D1 根（根子树=全量），后台态按登录档案 deptId 以 parentId
// 闭包展开子树，解析不到档案=空集不泄露；从属集合按 userId 归口，候选人经 需求→发布单→面试/Offer 链路归口。
// SALARY_VIEW 字段权限：预览/导出/留痕三处共用同一掩码投影（****，R49 量级不外泄）。
// 导出留痕：操作人/时间由 logChange 承载，报表类型/行数入 after（薪资金额明文不入留痕，bank-export T5 C1 口径）。
// 后台态拒绝导出（bank-export I1 先例）：exportRows 纯本地落盘、logChange 本地台账非后台真源，
// 后台态导出即零审计——后台报表导出由后端报表服务承担，零导出零留痕。
// R31 导出入口独立复核 hrCan；R44 in-flight 第二击拒绝；落盘异常收口零留痕可重试。
// 依赖：demo/{store,mode,hr-io}、core/perms、report/definitions、共享 HrPage/HrCrudTable。被依赖：/hr/analysis/report 路由。
import { computed, ref, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import { hdb, logChange, pushToast } from '../demo/store';
import { demoMode, demoRole } from '../demo/mode';
import { exportRows } from '../demo/hr-io';
import { HR_PERMS, hrCan } from '../core/perms';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { REPORTS, REPORT_COLUMNS, buildReport, maskReportRows, reportMonths } from './report/definitions';
import type { ReportData, ReportKey } from './report/definitions';

const canView = computed(() => hrCan(HR_PERMS.ANALYSIS_VIEW));
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
// 全量管理口径：演示态 hrAdmin；后台态以 PERF_CALIBRATE 持有者近似（校准仅 hrAdmin，T5 冻结先例）。
const canManageAll = computed(() => (demoMode.value ? demoRole.value === 'hrAdmin' : hrCan(HR_PERMS.PERF_CALIBRATE)));
const deptScoped = computed(() => !canManageAll.value);
const selfUserId = computed(() => (demoMode.value ? 'U1' : String(useAuthStore().userInfo.user?.userId ?? '')));
const managerDeptId = computed(() =>
  demoMode.value ? 'D1' : (hdb.employees.find(e => e.id === selfUserId.value)?.deptId ?? '')
);
// 部门子树闭包：HrDept 仅 parentId（无 ancestors 冗余列），迭代收编直到不动点（T5 同口径）。
function subtreeIds(rootId: string): Set<string> {
  const out = new Set<string>();
  if (!rootId) return out;
  out.add(rootId);
  let grew = true;
  while (grew) {
    grew = false;
    for (const d of hdb.depts) {
      if (out.has(d.parentId) && !out.has(d.id)) {
        out.add(d.id);
        grew = true;
      }
    }
  }
  return out;
}
const deptIds = computed(() => (canManageAll.value ? null : subtreeIds(managerDeptId.value)));
const scopedEmployees = computed(() =>
  deptIds.value ? hdb.employees.filter(e => deptIds.value!.has(e.deptId)) : hdb.employees
);
const scopedIds = computed(() => new Set(scopedEmployees.value.map(e => e.id)));
// userId 归属集合按在职+离职全档案归口（离职者历史事实仍属本部门，T5 同口径）。
function byUser<T extends { userId: string }>(rows: T[]): T[] {
  return deptIds.value ? rows.filter(r => scopedIds.value.has(r.userId)) : rows;
}
// 候选人无部门字段：需求 deptId→发布单→面试/Offer postingId→候选人经链路归口，未进链路者不归属（T5 漏斗同口径）。
const scopedCandidates = computed(() => {
  const set = deptIds.value;
  if (!set) return hdb.candidates;
  const demandIds = new Set(hdb.recruitDemands.filter(d => set.has(d.deptId)).map(d => d.id));
  const postingIds = new Set(hdb.jobPostings.filter(p => demandIds.has(p.demandId)).map(p => p.id));
  const candIds = new Set([
    ...hdb.interviews.filter(i => postingIds.has(i.postingId)).map(i => i.candidateId),
    ...hdb.offers.filter(o => postingIds.has(o.postingId)).map(o => o.candidateId)
  ]);
  return hdb.candidates.filter(c => candIds.has(c.id));
});
// 主数据（depts/posts/levels/courses）全量透传供名称投影；事实集合按数据权限先过滤再喂构建器。
// runs 是全公司核算单，部门成本=其明细子集聚合（monthlyCost 承担，T5 成本口径）。
const scopedData = computed<ReportData>(() => ({
  employees: scopedEmployees.value,
  depts: hdb.depts,
  posts: hdb.posts,
  levels: hdb.levels,
  transfers: byUser(hdb.transfers),
  attendanceMonthly: byUser(hdb.attendanceMonthly),
  payrollRuns: hdb.payrollRuns,
  payrollDetails: byUser(hdb.payrollDetails),
  candidates: scopedCandidates.value,
  trainingEnrollments: byUser(hdb.trainingEnrollments),
  courses: hdb.courses
}));

const reportKey = ref<ReportKey>('roster');
const month = ref('');
const months = computed(() => reportMonths(reportKey.value, scopedData.value));
const selectedCols = ref<string[]>(REPORT_COLUMNS.roster.map(c => c.key));
const reportOptions = REPORTS.map(r => ({ label: r.label, value: r.key }));
const monthOptions = computed(() => months.value.map(m => ({ label: m, value: m })));
const MONTH_SCOPED = new Set<ReportKey>(['transfer', 'attendance', 'payroll']);
const monthScoped = computed(() => MONTH_SCOPED.has(reportKey.value));
// 切报表：月份回最新可选月、勾选重置为新报表全列（旧报表列键不残留）。
watch(reportKey, key => {
  month.value = reportMonths(key, scopedData.value)[0] ?? '';
  selectedCols.value = REPORT_COLUMNS[key].map(c => c.key);
});
// 数据源切换/权限变化后旧月失效即回最新月（月轴空落空串，预览空态承接）。
watch(months, ms => {
  if (!ms.includes(month.value)) month.value = ms[0] ?? '';
});

const built = computed(() => buildReport({ key: reportKey.value, month: month.value, data: scopedData.value }));
const reportColumns = computed(() => built.value.columns);
// 预览/导出/留痕共用同一掩码投影：无 SALARY_VIEW 时屏上与文件里都只有 ****，不存在「预览掩码导出明文」旁路。
const reportRows = computed(() =>
  maskReportRows({ columns: reportColumns.value, rows: built.value.rows, canSalary: canSalary.value })
);
const columnOptions = computed(() => reportColumns.value.map(c => ({ label: c.title, value: c.key })));
const checkedColumns = computed(() => reportColumns.value.filter(c => selectedCols.value.includes(c.key)));
const previewColumns = computed(() => checkedColumns.value.map(c => ({ key: c.key, title: c.title })));
const hasSalaryCols = computed(() => reportColumns.value.some(c => c.salary));
const reportLabel = computed(() => REPORTS.find(r => r.key === reportKey.value)?.label ?? '');

// R44：exportRows 是异步落盘，in-flight 期间第二击拒绝，finally 复位。
let exporting = false;
async function onExport() {
  if (exporting) {
    pushToast('error', '导出进行中');
    return;
  }
  // R31：导出入口独立复核 ANALYSIS_VIEW，不信任按钮可见性；越权零导出零留痕。
  if (!hrCan(HR_PERMS.ANALYSIS_VIEW)) {
    pushToast('error', '无分析查看权限');
    return;
  }
  // 后台态拒绝：本地落盘+本地台账非后台真源，导出即零审计（bank-export I1 先例），零导出零留痕。
  if (!demoMode.value) {
    pushToast('info', '后台态报表导出由后端报表服务承担，请在后台发起');
    return;
  }
  const cols = checkedColumns.value.map(c => ({ key: c.key, title: c.title }));
  if (!cols.length) {
    pushToast('error', '请至少勾选一个导出列');
    return;
  }
  const rows = reportRows.value;
  if (!rows.length) {
    pushToast('info', '当前报表无数据，无可导出记录');
    return;
  }
  exporting = true;
  try {
    await exportRows(rows, cols, month.value ? `${reportLabel.value}-${month.value}` : reportLabel.value);
    // 留痕只落报表类型/月份/行数，不落行内容——薪资金额明文不得入台账（deptManager 可见台账）。
    logChange({
      entity: 'hrReport',
      entityId: reportKey.value,
      entityName: reportLabel.value,
      field: '报表导出',
      before: '',
      after: `${month.value ? `${month.value} ` : ''}导出 ${rows.length} 行`
    });
    pushToast('success', `已导出 ${rows.length} 行`);
  } catch {
    // 落盘异常收口：error 提示、零留痕（不得留「已导出」幻影台账），finally 复位可重试。
    pushToast('error', '导出失败，请重试');
  } finally {
    exporting = false;
  }
}

defineExpose({
  canView,
  canSalary,
  deptScoped,
  managerDeptId,
  scopedEmployees,
  reportKey,
  month,
  months,
  reportColumns,
  reportRows,
  selectedCols,
  checkedColumns,
  onExport
});
</script>

<template>
  <HrPage title="报表中心">
    <template v-if="canView">
      <div class="hr-report__filters">
        <NSelect
          :value="reportKey"
          :options="reportOptions"
          size="small"
          class="hr-report__type"
          @update:value="(v: ReportKey) => (reportKey = v)"
        />
        <NSelect
          v-if="monthScoped"
          :value="month || null"
          :options="monthOptions"
          placeholder="选择月份"
          size="small"
          class="hr-report__month"
          @update:value="(v: string | null) => (month = v ?? '')"
        />
        <span class="hr-report__count">共 {{ reportRows.length }} 行</span>
        <NButton size="small" type="primary" @click="onExport">导出 Excel</NButton>
      </div>
      <div class="hr-report__cols">
        <span class="hr-report__cols-label">导出列</span>
        <NCheckboxGroup
          :value="selectedCols"
          @update:value="(v: Array<string | number>) => (selectedCols = v.map(String))"
        >
          <NCheckbox v-for="c in columnOptions" :key="c.value" :value="c.value" :label="c.label" />
        </NCheckboxGroup>
      </div>
      <NAlert v-if="hasSalaryCols && !canSalary" type="info" :bordered="false">
        薪酬列已按字段权限脱敏（hr:payroll:salary:view 授权可见明文）
      </NAlert>
      <HrCrudTable
        v-if="checkedColumns.length"
        :rows="reportRows"
        :columns="previewColumns"
        :search-keys="['employeeNo', 'name', 'userName', 'deptName', 'courseName', 'channel']"
      />
      <div v-else class="hr-report__empty">
        <NEmpty description="请勾选导出列" />
      </div>
    </template>
    <NEmpty v-else description="无分析查看权限（hr:analysis:view）" />
  </HrPage>
</template>

<style scoped>
.hr-report__filters {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}
.hr-report__type {
  width: 160px;
}
.hr-report__month {
  width: 140px;
}
.hr-report__count {
  font-size: 13px;
  font-weight: 600;
}
.hr-report__cols {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 10px;
}
.hr-report__cols-label {
  font-size: 13px;
  opacity: 0.7;
  line-height: 24px;
}
.hr-report__empty {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
