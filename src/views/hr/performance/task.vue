<script setup lang="ts">
// 20261116-chenweihua：绩效任务（P3 Task 8，FR-PER-03）。按方案生成任务（planId+userId+period 三元组幂等，
// 启用方案门+validateWeights 权重门先于写 R32）；指标目标/实际/得分+weightedScore 加权自动（task/score-modal）；
// OKR 引用——okrRef 存引用标识，完成度为确定性演示投影（宿主 okr 无跨模块读接口，不臆造真实接口，
// 真实口径待后端 flowengine-okr 替换），跳转 /okr；自评→上级评 pending→selfDone→managerDone（gradeOf 定级），
// calibrated/confirmed 由校准页承担（结果联动 Task 9 confirmPerf）；详情/评分/生成弹窗 task/ 子组件。
// 本人隔离（payslip 先例）：演示 employee 映射 U1、deptManager 映射 D1（U1 所在部门，验收矩阵口径）；
// 后台 selfUserId 取登录态、主管部门按 userId 解析档案 deptId，服务端登录态最终裁决。employee 仅本人自评
// （PERF_VIEW+userId）；deptManager 持 PERF_EDIT 限本部门上级评（perms.ts 口径）跨部门拒；生成仅限 HR 全量
// 管理口径（演示 hrAdmin / 后台 PERF_CALIBRATE 持有者近似，校准码仅 hrAdmin Task 3 冻结）。
// 依赖：demo/store、demo/source、demo/logic-talent、core/perms、共享组件与 task/ 子组件。被依赖：/hr/performance/task。
// 约束：PERF_VIEW 守卫；R31 写入口独立复核；R29 授权收回关弹窗；R44 in-flight；syncFailed 数组身份判定；
// 生成按三元组幂等无草稿 id 语义（重试跳过已同步防重复落库）；评分 update 既有任务；权重以方案快照为真源防漂移。
// T8 审查修复：评分缺行 NaN 门（I1）/上级评职责分离排除本人（M2）/周期格式门+默认周期随 cycle（M1）。
import { computed, ref, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import type { HrPerfPlan, HrPerfTask } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, localTimestamp, logChange, nextId, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode, demoRole } from '../demo/mode';
import { gradeOf, validateWeights, weightedScore } from '../demo/logic-talent';
import { HR_PERMS, hrCan } from '../core/perms';
import DetailModal from './task/detail-modal.vue';
import GenerateModal from './task/generate-modal.vue';
import ScoreModal from './task/score-modal.vue';

const canView = computed(() => hrCan(HR_PERMS.PERF_VIEW));
const canEdit = computed(() => hrCan(HR_PERMS.PERF_EDIT));
// HR 全量管理口径：演示态 hrAdmin；后台态以 PERF_CALIBRATE 持有者近似（校准仅 hrAdmin，Task 3 冻结）。
const canManageAll = computed(() => (demoMode.value ? demoRole.value === 'hrAdmin' : hrCan(HR_PERMS.PERF_CALIBRATE)));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何任务）。
const selfUserId = computed(() => (demoMode.value ? 'U1' : String(useAuthStore().userInfo.user?.userId ?? '')));
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const planMap = computed(() => new Map(hdb.perfPlans.map(p => [p.id, p])));
const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d.name])));
const indicatorMap = computed(() => new Map(hdb.perfIndicators.map(it => [it.id, it.name])));
// deptManager 主管部门：演示态固定 D1；后台态按登录 userId 解析员工档案，解析不到=空串拒一切部门范围写。
const managerDeptId = computed(() => (demoMode.value ? 'D1' : (empMap.value.get(selfUserId.value)?.deptId ?? '')));
function nameOf(userId: string): string {
  return empMap.value.get(userId)?.name ?? userId;
}
function indicatorName(id: string): string {
  return indicatorMap.value.get(id) ?? id;
}
const STATUS_TEXT: Record<HrPerfTask['status'], string> = {
  pending: '待自评',
  selfDone: '待上级评',
  managerDone: '待校准',
  calibrated: '待确认',
  confirmed: '已确认'
};
// OKR 完成度演示投影：由引用标识确定性派生（同引用同值，任何运行日可复现），不臆造真实接口。
function okrProgressOf(okrRef: string): number {
  if (!okrRef) return 0;
  let h = 0;
  for (let i = 0; i < okrRef.length; i += 1) h = (h * 31 + okrRef.charCodeAt(i)) % 997;
  return 50 + (h % 51);
}
// 可见性：HR 全量；deptManager 本部门；employee 仅本人（他人任务不进 DOM）。
function canSeeTask(t: HrPerfTask): boolean {
  if (canManageAll.value) return true;
  if (canEdit.value) return Boolean(managerDeptId.value) && empMap.value.get(t.userId)?.deptId === managerDeptId.value;
  return canView.value && t.userId === selfUserId.value;
}
// 自评权：HR 代登记或本人（PERF_VIEW/EDIT + userId 匹配，payslip canSign 先例）。
function canSelfScore(t: HrPerfTask): boolean {
  return canManageAll.value || ((canView.value || canEdit.value) && t.userId === selfUserId.value);
}
// 上级评权：PERF_EDIT 且（HR 全量或本部门他人）；职责分离（M2）：非 HR 口径排除本人任务。
function canManagerScore(t: HrPerfTask): boolean {
  if (!canEdit.value) return false;
  if (canManageAll.value) return true;
  const deptOk = Boolean(managerDeptId.value) && empMap.value.get(t.userId)?.deptId === managerDeptId.value;
  return t.userId !== selfUserId.value && deptOk;
}
const taskRows = computed(() =>
  hdb.perfTasks.filter(canSeeTask).map(t => {
    const emp = empMap.value.get(t.userId);
    return {
      ...t,
      userName: nameOf(t.userId),
      employeeNo: emp?.employeeNo ?? '',
      deptName: deptMap.value.get(emp?.deptId ?? '') ?? '',
      planName: planMap.value.get(t.planId)?.name ?? t.planId,
      weighted: weightedScore(t.items),
      gradeText: t.grade || '—',
      statusText: STATUS_TEXT[t.status],
      okrText: t.okrRef ? `${okrProgressOf(t.okrRef)}%` : '—'
    };
  })
);
const columns = [
  { key: 'userName', title: '员工', width: 150, render: (r: any) => `${r.userName}（${r.employeeNo}）` },
  { key: 'deptName', title: '部门', width: 110 },
  { key: 'period', title: '周期', width: 90 },
  { key: 'planName', title: '方案', width: 170 },
  { key: 'weighted', title: '加权得分', width: 80 },
  { key: 'selfScore', title: '自评', width: 70 },
  { key: 'managerScore', title: '上级评', width: 80 },
  { key: 'gradeText', title: '等级', width: 60 },
  { key: 'statusText', title: '状态', width: 90 },
  { key: 'okrText', title: 'OKR 完成度', width: 100 }
];
// 周期口径（M1）：格式门+默认周期随方案 cycle（month/quarter/halfYear/year），本地时钟（seed-talent 同公式，R16）。
const now = localTimestamp();
const mo = Number(now.slice(5, 7));
const CYCLE_FMT: Record<HrPerfPlan['cycle'], { re: RegExp; hint: string; def: string }> = {
  month: { re: /^\d{4}-(0[1-9]|1[0-2])$/, hint: 'YYYY-MM', def: now.slice(0, 7) },
  quarter: { re: /^\d{4}-Q[1-4]$/, hint: 'YYYY-Qn', def: `${now.slice(0, 4)}-Q${Math.floor((mo - 1) / 3) + 1}` },
  halfYear: { re: /^\d{4}-H[12]$/, hint: 'YYYY-Hn', def: `${now.slice(0, 4)}-H${mo <= 6 ? 1 : 2}` },
  year: { re: /^\d{4}$/, hint: 'YYYY', def: now.slice(0, 4) }
};
const generating = ref<{ planId: string | null; period: string } | null>(null);
const periodHint = computed(
  () => CYCLE_FMT[planMap.value.get(generating.value?.planId ?? '')?.cycle ?? 'quarter'].hint
);
function openGenerate() {
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  if (!canManageAll.value) {
    pushToast('error', '无任务生成权限');
    return;
  }
  generating.value = { planId: null, period: CYCLE_FMT.quarter.def };
}
// 选方案即按 cycle 重置默认周期（M1，生成弹窗 pickPlan 事件）；格式门在 saveGenerate 统一承担（R32）。
function pickPlan(v: string) {
  if (!generating.value) return;
  const p = planMap.value.get(v);
  generating.value = { planId: v, period: p ? CYCLE_FMT[p.cycle].def : generating.value.period };
}
function scopedEmployees(plan: HrPerfPlan) {
  return hdb.employees.filter(
    e => (e.empStatus === 'regular' || e.empStatus === 'probation') && plan.scopeDeptIds.includes(e.deptId)
  );
}
// 幂等靶：同方案同周期已有任务的人跳过；新任务指标取方案权重快照，target=100/actual=0/score=0。
function generateTargets(plan: HrPerfPlan, period: string): HrPerfTask[] {
  const existing = new Set(hdb.perfTasks.filter(t => t.planId === plan.id && t.period === period).map(t => t.userId));
  return scopedEmployees(plan)
    .filter(e => !existing.has(e.id))
    .map(e => ({
      id: nextId('PT'),
      planId: plan.id,
      userId: e.id,
      period,
      items: plan.items.map(x => ({ indicatorId: x.indicatorId, target: 100, actual: 0, score: 0, weight: x.weight })),
      selfScore: 0,
      managerScore: 0,
      grade: '',
      status: 'pending' as const,
      okrRef: `OKR-${e.id}-${period}`
    }));
}
// 写入逐笔成功判定（leave-balance 先例）：backendWrite 返回 true 仅表示已路由，成功回填必整体替换数组，
// 故以回填数组身份判定：未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// 任务留痕统一口径（entityName=姓名+周期+考核任务）；patch 收对象守住 max-params≤3。
function logTask(t: HrPerfTask, patch: { field: string; before: string; after: string }) {
  logChange({ entity: 'perfTask', entityId: t.id, entityName: `${nameOf(t.userId)} ${t.period} 考核任务`, ...patch });
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
async function saveGenerate() {
  if (writing) {
    pushToast('error', '任务写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  if (!canManageAll.value) {
    pushToast('error', '无任务生成权限');
    return;
  }
  const model = generating.value;
  if (!model) return;
  const plan = hdb.perfPlans.find(p => p.id === model.planId);
  if (!plan) {
    pushToast('error', '请选择考核方案');
    return;
  }
  // 状态/数据门先于 backendWrite（R32）：仅启用中方案可生成；权重合计须合格防带病方案产出任务。
  if (plan.status !== 'active') {
    pushToast('error', '仅启用中方案可生成任务');
    return;
  }
  const w = validateWeights(plan.items);
  if (!w.ok) {
    pushToast('error', `权重合计 ${w.sum}，须为 100 才能生成任务`);
    return;
  }
  const period = String(model.period ?? '').trim();
  if (!period) {
    pushToast('error', '考核周期必填');
    return;
  }
  // 周期格式门（M1）：随方案 cycle 校验（month→YYYY-MM/quarter→YYYY-Qn/halfYear→YYYY-Hn/year→YYYY）。
  const fmt = CYCLE_FMT[plan.cycle];
  if (!fmt.re.test(period)) {
    pushToast('error', `考核周期格式须为 ${fmt.hint}`);
    return;
  }
  const fresh = generateTargets(plan, period);
  const skipped = scopedEmployees(plan).length - fresh.length;
  if (!fresh.length) {
    pushToast('info', `该周期任务已全部存在（幂等跳过 ${skipped} 人）`);
    generating.value = null;
    return;
  }
  writing = true;
  try {
    if (demoMode.value) {
      fresh.forEach(t => {
        hdb.perfTasks.push(t);
        logTask(t, { field: '新增', before: '', after: `待自评/${plan.name}` });
      });
    } else {
      // 后台批量逐笔落库，首笔失败即中止不本地双写；重试按三元组幂等跳过已同步（无草稿 id 语义）。
      for (const t of fresh) {
        const beforeTasks = hdb.perfTasks;
        // eslint-disable-next-line no-await-in-loop -- 批量生成须逐笔串行：后台态逐笔同步后才写下一笔，首笔失败即中止
        const handled = await backendWrite(hdb.perfTasks, 'create', t);
        if (syncFailed(handled, beforeTasks, hdb.perfTasks)) return;
      }
    }
    pushToast('success', `已生成 ${fresh.length} 人考核任务（幂等跳过 ${skipped} 人）`);
    generating.value = null;
  } finally {
    writing = false;
  }
}

// 评分弹窗模型：items 工作副本（权重只读），selfScore/managerScore 按 mode 取一登记。
const scoring = ref<Record<string, any> | null>(null);
// 详情弹窗按 taskId 键控（渲染在 task/detail-modal 子组件）；openSelf/openManager 互斥关闭详情。
const detailId = ref<string | null>(null);
const detail = computed(() => hdb.perfTasks.find(t => t.id === detailId.value) ?? null);
const scoringRatios = computed<HrPerfPlan['gradeRatios']>(() => {
  const t = scoring.value ? hdb.perfTasks.find(x => x.id === scoring.value!.id) : undefined;
  return t ? (planMap.value.get(t.planId)?.gradeRatios ?? []) : [];
});
// 评分模型：items 工作副本（权重只读）；登记分预填加权得分，另一侧保留真源值。
function scoreModel(src: HrPerfTask, mode: 'self' | 'manager'): Record<string, any> {
  const weighted = weightedScore(src.items);
  return {
    id: src.id,
    mode,
    items: src.items.map(x => ({ ...x })),
    selfScore: mode === 'self' ? weighted : src.selfScore,
    managerScore: mode === 'manager' ? weighted : src.managerScore
  };
}
function openSelf(row: { id: string }) {
  const src = hdb.perfTasks.find(t => t.id === row.id);
  if (!src) return;
  if (!canSelfScore(src)) {
    pushToast('error', '无自评权限（仅本人或绩效管理员）');
    return;
  }
  if (src.status !== 'pending') {
    pushToast('error', '仅待自评任务可自评');
    return;
  }
  detailId.value = null;
  scoring.value = scoreModel(src, 'self');
}
function openManager(row: { id: string }) {
  const src = hdb.perfTasks.find(t => t.id === row.id);
  if (!src) return;
  if (!canEdit.value) {
    pushToast('error', '无绩效编辑权限');
    return;
  }
  if (!canManagerScore(src)) {
    pushToast('error', '仅限本部门上级评（本人任务除外）');
    return;
  }
  if (src.status !== 'selfDone') {
    pushToast('error', '仅待上级评任务可上级评');
    return;
  }
  detailId.value = null;
  scoring.value = scoreModel(src, 'manager');
}
// 数据门：指标目标/实际非负有效数字、得分 0~100、登记分 0~100（null 先拦防 Number(null)=0 伪装合法）。
function numOrNaN(v: any): number {
  return v === null || v === undefined ? Number.NaN : Number(v);
}
function scoreError(model: Record<string, any>): string {
  for (const it of (model.items ?? []) as any[]) {
    const name = indicatorName(it.indicatorId);
    const target = numOrNaN(it.target);
    const actual = numOrNaN(it.actual);
    if (!Number.isFinite(target) || target < 0 || !Number.isFinite(actual) || actual < 0) {
      return `指标「${name}」目标/实际值须为非负有效数字`;
    }
    const score = numOrNaN(it.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) return `指标「${name}」得分须为 0~100 的有效数字`;
  }
  const isSelf = model.mode === 'self';
  const v = numOrNaN(isSelf ? model.selfScore : model.managerScore);
  if (!Number.isFinite(v) || v < 0 || v > 100) return `${isSelf ? '自评分' : '上级评分'}须为 0~100 的有效数字`;
  return '';
}
// 写前解析（complexity 拆分，plan.vue resolvePlan 先例）：按 id 重解析真源（R39）+按 mode 复核权限（R31）
// +状态门（R32）+数据门+方案存在门，通过返回 payload，拒绝返回提示文案。权重以真源快照为准防漂移。
// 数据门在按真源行构造后跑（I1）：model 缺行时 Number(undefined)=NaN 被 numOrNaN 拦截，零写入。
function resolveScore(model: Record<string, any>): HrPerfTask | string {
  const src = hdb.perfTasks.find(t => t.id === model.id);
  if (!src) return '考核任务不存在或已被删除';
  const isSelf = model.mode === 'self';
  if (isSelf ? !canSelfScore(src) : !canManagerScore(src)) {
    return isSelf ? '无自评权限（仅本人或绩效管理员）' : '无绩效编辑权限';
  }
  if (src.status !== (isSelf ? 'pending' : 'selfDone')) {
    return isSelf ? '仅待自评任务可自评' : '仅待上级评任务可上级评';
  }
  const plan = planMap.value.get(src.planId);
  if (!plan) return '考核方案不存在';
  const items = src.items.map(si => {
    const m = (model.items ?? []).find((x: any) => x.indicatorId === si.indicatorId);
    return {
      indicatorId: si.indicatorId,
      target: Number(m?.target),
      actual: Number(m?.actual),
      score: Number(m?.score),
      weight: si.weight
    };
  });
  const err = scoreError({ ...model, items });
  if (err) return err;
  const score = Number(isSelf ? model.selfScore : model.managerScore);
  return {
    ...src,
    items,
    selfScore: isSelf ? score : src.selfScore,
    managerScore: isSelf ? src.managerScore : score,
    grade: isSelf ? src.grade : gradeOf(score, plan.gradeRatios),
    status: isSelf ? 'selfDone' : 'managerDone'
  };
}
async function saveScore() {
  if (writing) {
    pushToast('error', '评分写入进行中');
    return;
  }
  const model = scoring.value;
  if (!model) return;
  const draft = resolveScore(model);
  if (typeof draft === 'string') {
    pushToast('error', draft);
    return;
  }
  const isSelf = model.mode === 'self';
  const src = hdb.perfTasks.find(t => t.id === draft.id)!;
  writing = true;
  try {
    const beforeTasks = hdb.perfTasks;
    const handled = await backendWrite(hdb.perfTasks, 'update', draft);
    if (syncFailed(handled, beforeTasks, hdb.perfTasks)) return;
    if (!handled) {
      const before = `${STATUS_TEXT[src.status]}/自评${src.selfScore}/上级${src.managerScore}`;
      Object.assign(src, draft);
      const after = `${STATUS_TEXT[src.status]}/自评${src.selfScore}/上级${src.managerScore}${isSelf ? '' : `/${src.grade}`}`;
      logTask(src, { field: isSelf ? '自评' : '上级评', before, after });
      pushToast('success', isSelf ? '自评已提交' : '上级评已提交');
    }
    scoring.value = null;
  } finally {
    writing = false;
  }
}

// 详情弹窗：可见性门在此复核（canSeeTask），渲染与 OKR 跳转子组件承担。
function openDetail(row: { id: string }) {
  const src = hdb.perfTasks.find(t => t.id === row.id);
  if (!src || !canSeeTask(src)) {
    pushToast('error', '无绩效查看权限');
    return;
  }
  detailId.value = src.id;
}
// R29：授权收回即关闭残留弹窗——生成弹窗收于全量管理权，评分/详情按当前角色复核可见与评分权。
watch([canManageAll, canEdit, canView], () => {
  if (generating.value && !canManageAll.value) generating.value = null;
  const s = scoring.value;
  if (s) {
    const src = hdb.perfTasks.find(t => t.id === s.id);
    const ok = src && (s.mode === 'self' ? canSelfScore(src) : canManagerScore(src));
    if (!ok) scoring.value = null;
  }
  if (detail.value && !canSeeTask(detail.value)) detailId.value = null;
});

defineExpose({
  taskRows,
  generating,
  openGenerate,
  pickPlan,
  saveGenerate,
  scoring,
  openSelf,
  openManager,
  saveScore,
  detailId,
  openDetail,
  okrProgressOf
});
</script>

<template>
  <HrPage title="绩效任务">
    <template v-if="canView">
      <HrCrudTable
        :rows="taskRows"
        :columns="columns"
        :search-keys="['userName', 'employeeNo', 'period', 'planName', 'statusText']"
        @row-click="openDetail"
      >
        <template #toolbar>
          <NButton v-if="canManageAll" size="small" type="primary" @click="openGenerate">生成任务</NButton>
        </template>
        <template #actions="{ row }">
          <NButton text size="small" @click="openDetail(row)">详情</NButton>
          <NButton
            v-if="canSelfScore(row) && row.status === 'pending'"
            text
            size="small"
            type="primary"
            @click="openSelf(row)"
          >
            自评
          </NButton>
          <NButton
            v-if="canManagerScore(row) && row.status === 'selfDone'"
            text
            size="small"
            type="warning"
            @click="openManager(row)"
          >
            上级评
          </NButton>
        </template>
      </HrCrudTable>
      <GenerateModal
        v-model="generating"
        :period-hint="periodHint"
        @pick-plan="pickPlan"
        @save="saveGenerate"
        @close="generating = null"
      />
      <ScoreModal
        v-model="scoring"
        :mode="scoring?.mode ?? 'self'"
        :grade-ratios="scoringRatios"
        @save="saveScore"
        @close="scoring = null"
      />
      <DetailModal :task-id="detailId" @close="detailId = null" />
    </template>
    <div v-else class="hr-task__denied">
      <NEmpty description="无绩效查看权限（hr:perf:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-task__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
