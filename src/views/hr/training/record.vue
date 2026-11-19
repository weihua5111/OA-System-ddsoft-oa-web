<script setup lang="ts">
// 20261116-chenweihua：培训记录与统计（P3 Task 10，FR-TRN-04 / TC-TRN-03）。记录列表=已完成
// （completed）报名（成绩/学分/证书），报名过程态由 enrollment 页承担，两页口径不重叠。
// 统计口径（冻结注释）：人均学时=完成报名课程学时合计/完成人数（去重）；学分合计消费
// logic-talent.creditsSum（只计 completed，规则层口径唯一）；人均学分=学分合计/完成人数；
// 计划完成率=该计划已完成课程数（去重，限计划组合内）/计划课程数（TC-TRN-03）；部门覆盖=
// 有完成记录的员工部门去重数/部门总数。统计与列表同一角色可见口径（employee 仅本人，
// 不泄露全员聚合；deptManager 只读全量，perms.ts 口径），关键字过滤仅影响列表展示不影响统计。
// 依赖：demo/store、demo/logic-talent（creditsSum 只消费）、core/perms、共享组件。
// 被依赖：/hr/training/record 路由。约束：TRN_VIEW 守卫；纯只读页无写入口；空态不塌陷
// （分母为零统计收敛 0/—，不臆造比率，funnelRates null 先例）。
import { computed } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb } from '../demo/store';
import { demoMode, demoRole } from '../demo/mode';
import { creditsSum } from '../demo/logic-talent';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.TRN_VIEW));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何记录）。
const selfUserId = computed(() => (demoMode.value ? 'U1' : String(useAuthStore().userInfo.user?.userId ?? '')));
// 可见性：维护权/演示 deptManager 全量只读；其余仅本人（enrollment 页同口径）。
const canSeeAll = computed(
  () =>
    (demoMode.value ? demoRole.value === 'hrAdmin' : hrCan(HR_PERMS.TRN_EDIT)) ||
    (demoMode.value && demoRole.value === 'deptManager')
);
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const planMap = computed(() => new Map(hdb.trainingPlans.map(p => [p.id, p])));
const courseMap = computed(() => new Map(hdb.courses.map(c => [c.id, c])));
const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d.name])));
// 角色可见报名全集（含过程态，creditsSum 自带 completed 状态门）；记录列表只取 completed。
const visibleEnrollments = computed(() =>
  hdb.trainingEnrollments.filter(e => canSeeAll.value || e.userId === selfUserId.value)
);
const recordRows = computed(() =>
  visibleEnrollments.value
    .filter(e => e.status === 'completed')
    .map(e => ({
      ...e,
      userName: empMap.value.get(e.userId)?.name ?? e.userId,
      employeeNo: empMap.value.get(e.userId)?.employeeNo ?? '',
      deptName: deptMap.value.get(empMap.value.get(e.userId)?.deptId ?? '') ?? '',
      planName: planMap.value.get(e.planId)?.name ?? e.planId,
      courseName: courseMap.value.get(e.courseId)?.name ?? e.courseId,
      hours: courseMap.value.get(e.courseId)?.hours ?? 0,
      certText: e.certificate.length ? `${e.certificate.length} 份` : '—'
    }))
);
const columns = [
  { key: 'userName', title: '员工', width: 150, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'deptName', title: '部门', width: 110 },
  { key: 'planName', title: '培训计划', width: 190 },
  { key: 'courseName', title: '课程', width: 150 },
  { key: 'hours', title: '学时', width: 60 },
  { key: 'score', title: '成绩', width: 60 },
  { key: 'credits', title: '学分', width: 60 },
  { key: 'certText', title: '证书', width: 70 }
];
// 展示收敛两位小数（logic-talent round2 同口径，规则层未导出不改，页面本地实现）。
function round2(n: number): number {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}
const stats = computed(() => {
  const completed = visibleEnrollments.value.filter(e => e.status === 'completed');
  const people = new Set(completed.map(e => e.userId)).size;
  const totalHours = completed.reduce((s, e) => s + (courseMap.value.get(e.courseId)?.hours ?? 0), 0);
  const totalCredits = creditsSum(visibleEnrollments.value);
  const deptIds = new Set(completed.map(e => empMap.value.get(e.userId)?.deptId ?? '').filter(id => id !== ''));
  const deptTotal = hdb.depts.length;
  return {
    completedCount: completed.length,
    people,
    totalHours,
    avgHours: people ? round2(totalHours / people) : 0,
    totalCredits,
    avgCredits: people ? round2(totalCredits / people) : 0,
    deptCovered: deptIds.size,
    deptTotal,
    deptCoverage: deptTotal ? round2((deptIds.size / deptTotal) * 100) : 0
  };
});
// 计划完成率（TC-TRN-03）：完成课程数（去重，限计划组合内）/计划课程数；无课程计划 rate=null
// 不臆造 0%/100%（funnelRates 先例）。
const planRates = computed(() =>
  hdb.trainingPlans.map(p => {
    const done = new Set(
      visibleEnrollments.value
        .filter(e => e.status === 'completed' && e.planId === p.id && p.courseIds.includes(e.courseId))
        .map(e => e.courseId)
    );
    return {
      id: p.id,
      name: p.name,
      total: p.courseIds.length,
      done: done.size,
      rate: p.courseIds.length ? round2((done.size / p.courseIds.length) * 100) : null
    };
  })
);

defineExpose({ recordRows, stats, planRates });
</script>

<template>
  <HrPage title="培训记录">
    <template v-if="canView">
      <div class="hr-trn-record__stats">
        <div class="hr-trn-record__stat">
          <span class="hr-trn-record__label">完成记录</span>
          <span class="hr-trn-record__value">{{ stats.completedCount }} 条 / {{ stats.people }} 人</span>
        </div>
        <div class="hr-trn-record__stat">
          <span class="hr-trn-record__label">人均学时</span>
          <span class="hr-trn-record__value">{{ stats.avgHours }}</span>
        </div>
        <div class="hr-trn-record__stat">
          <span class="hr-trn-record__label">学分合计 / 人均学分</span>
          <span class="hr-trn-record__value">{{ stats.totalCredits }} / {{ stats.avgCredits }}</span>
        </div>
        <div class="hr-trn-record__stat">
          <span class="hr-trn-record__label">部门覆盖</span>
          <span class="hr-trn-record__value">
            {{ stats.deptCovered }}/{{ stats.deptTotal }} 部门（{{ stats.deptCoverage }}%）
          </span>
        </div>
      </div>
      <div class="hr-trn-record__rates">
        <div v-for="p in planRates" :key="p.id" class="hr-trn-record__rate">
          <span class="hr-trn-record__rate-name">{{ p.name }}</span>
          <span class="hr-trn-record__rate-value">
            计划完成率 {{ p.done }}/{{ p.total }} 门（{{ p.rate === null ? '—' : `${p.rate}%` }}）
          </span>
        </div>
        <div v-if="!planRates.length" class="hr-trn-record__rate">暂无培训计划</div>
      </div>
      <HrCrudTable
        :rows="recordRows"
        :columns="columns"
        :search-keys="['userName', 'employeeNo', 'deptName', 'planName', 'courseName']"
      />
    </template>
    <div v-else class="hr-trn-record__denied">
      <NEmpty description="无培训查看权限（hr:trn:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-trn-record__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-bottom: 12px;
}
.hr-trn-record__stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border: 1px solid var(--divider-color, #efeff5);
  border-radius: var(--app-radius, 6px);
}
.hr-trn-record__label {
  font-size: 12px;
  opacity: 0.7;
}
.hr-trn-record__value {
  font-size: 18px;
  font-weight: 600;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-trn-record__rates {
  display: flex;
  /* 20261119-chenweihua：计划完成率卡片改同行排列（用户反馈），窄屏自动换行 */
  flex-direction: row;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}
.hr-trn-record__rate {
  display: flex;
  justify-content: space-between;
  /* 20261119-chenweihua：同行等分——基准 420px 容纳「计划名+完成率」最长文案，有余量均分、不足换行 */
  flex: 1 1 420px;
  gap: 12px;
  font-size: 13px;
  padding: 6px 12px;
  border: 1px solid var(--divider-color, #efeff5);
  border-radius: var(--app-radius, 6px);
}
.hr-trn-record__rate-name {
  font-weight: 600;
}
.hr-trn-record__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
