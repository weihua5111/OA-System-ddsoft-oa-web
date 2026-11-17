<script setup lang="ts">
// 20261117-chenweihua：我的绩效（P4 Task 4，FR-POR-01）。本人绩效任务列表+自评入口+结果公示范围内可见：
// 自评消费 P3 task.vue 口径——pending 状态门、指标目标/实际/得分数据门（numOrNaN 拦 null/NaN）、
// 登记分预填 weightedScore、权重以真源快照为真源防漂移、自评→selfDone 不定级（定级归上级评/校准），
// 评分弹窗复用 performance/task/score-modal（受控编辑只 emit，门由本页统一承担）；
// 公示范围消费 P3 calibration.vue 口径——DTO 无公示字段，演示态公示为页面态+留痕，跨页消费其
// changeLogs 留痕（entity=perfPlan field=公示范围 after=周期/部门/范围文案，方案×周期×部门键控，
// 同键后登记覆盖先登记）；结果（等级/上级评）仅 confirmed 终态且公示覆盖本人部门时展示，否则「未公示」；
// 后台阶段公示由公示服务承担、employee 侧可见性届时接通（calibration 冻结口径）。
// 本人隔离消费 P2 payslip.vue:31-34 selfUserId 投影口径（演示态 U1/后台态登录 userId，空串=未登录
// 本人集为空不泄露任何任务，服务端登录态是最终裁决）；自评仅本人（门户不承载 HR 代登记/上级评/校准）。
// POR_VIEW 页面守卫；R31 写入口独立复核；R29 授权收回关弹窗；R44 in-flight；syncFailed 数组身份判定；
// 自评 update 既有任务无草稿 id。依赖：demo/store、demo/source、demo/mode、demo/logic-talent、core/perms、
// 共享组件与 performance/task/score-modal。被依赖：/hr/portal/my-performance 路由。
import { computed, ref, watch } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import type { HrPerfPlan, HrPerfTask } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, logChange, pushToast } from '../demo/store';
import { backendWrite } from '../demo/source';
import { demoMode } from '../demo/mode';
import { weightedScore } from '../demo/logic-talent';
import { HR_PERMS, hrCan } from '../core/perms';
import ScoreModal from '../performance/task/score-modal.vue';

const canView = computed(() => hrCan(HR_PERMS.POR_VIEW));
// 本人 userId：演示态映射 U1；后台态取登录态（空串=未登录，本人列表为空不泄露任何任务）。
const selfUserId = computed(() => (demoMode.value ? 'U1' : String(useAuthStore().userInfo.user?.userId ?? '')));
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const planMap = computed(() => new Map(hdb.perfPlans.map(p => [p.id, p])));
const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d.name])));
const STATUS_TEXT: Record<HrPerfTask['status'], string> = {
  pending: '待自评',
  selfDone: '待上级评',
  managerDone: '待校准',
  calibrated: '待确认',
  confirmed: '已确认'
};
// 公示留痕投影（calibration publishRegister 同口径）：after=周期/部门文案/范围文案，
// 键=方案|周期|部门（部门文案「全部门」=不限部门），同键后登记覆盖先登记；解析失败行忽略不臆造公示。
const PUBLISHED_SCOPES = new Set(['仅本部门', '全员公示']);
const publishMap = computed(() => {
  const map: Record<string, string> = {};
  hdb.changeLogs.forEach(l => {
    if (l.entity !== 'perfPlan' || l.field !== '公示范围') return;
    const parts = l.after.split('/');
    if (parts.length !== 3) return;
    map[`${l.entityId}|${parts[0]}|${parts[1]}`] = parts[2];
  });
  return map;
});
// 结果公示门：confirmed 终态 + 公示覆盖（全部门键或本人部门键命中已登记范围）。
function publishedOf(t: HrPerfTask): boolean {
  if (t.status !== 'confirmed') return false;
  const deptName = deptMap.value.get(empMap.value.get(t.userId)?.deptId ?? '') ?? '';
  return [`${t.planId}|${t.period}|全部门`, `${t.planId}|${t.period}|${deptName}`].some(k =>
    PUBLISHED_SCOPES.has(publishMap.value[k] ?? '')
  );
}
// 本人任务投影（userId 强制本人，他人任务不进 DOM）；结果字段未公示掩码，自评/加权是本人输入恒可见。
const myTasks = computed(() =>
  hdb.perfTasks
    .filter(t => t.userId === selfUserId.value)
    .map(t => ({
      ...t,
      planName: planMap.value.get(t.planId)?.name ?? t.planId,
      statusText: STATUS_TEXT[t.status],
      weighted: weightedScore(t.items),
      resultText: publishedOf(t) ? t.grade || '—' : '未公示',
      managerScoreText: publishedOf(t) ? String(t.managerScore) : '未公示'
    }))
);
const columns = [
  { key: 'period', title: '周期', width: 100 },
  { key: 'planName', title: '方案', width: 190 },
  { key: 'statusText', title: '状态', width: 90 },
  { key: 'selfScore', title: '自评', width: 70 },
  { key: 'weighted', title: '加权得分', width: 90 },
  { key: 'managerScoreText', title: '上级评', width: 90 },
  { key: 'resultText', title: '结果等级', width: 90 }
];

// 自评弹窗模型（task.vue scoreModel 同口径）：items 工作副本（权重只读），登记分预填加权得分。
const scoring = ref<Record<string, any> | null>(null);
const scoringRatios = computed<HrPerfPlan['gradeRatios']>(() => {
  const t = scoring.value ? hdb.perfTasks.find(x => x.id === scoring.value!.id) : undefined;
  return t ? (planMap.value.get(t.planId)?.gradeRatios ?? []) : [];
});
function openSelf(row: { id: string }) {
  // 列表行是派生副本，按 id 重解析真源（R39）；权限/状态门独立复核（R31/R32）。
  const src = hdb.perfTasks.find(t => t.id === row.id);
  if (!src) return;
  if (!canView.value || src.userId !== selfUserId.value) {
    pushToast('error', '无自评权限（仅本人）');
    return;
  }
  if (src.status !== 'pending') {
    pushToast('error', '仅待自评任务可自评');
    return;
  }
  scoring.value = {
    id: src.id,
    mode: 'self',
    items: src.items.map(x => ({ ...x })),
    selfScore: weightedScore(src.items),
    managerScore: src.managerScore
  };
}
// R29：门户查看权收回即关闭残留评分弹窗。
watch(canView, v => {
  if (!v) scoring.value = null;
});
// 数据门（task.vue 同口径）：null 先拦防 Number(null)=0 伪装合法。
function numOrNaN(v: any): number {
  return v === null || v === undefined ? Number.NaN : Number(v);
}
// 写前解析：按 id 重解析真源+本人/状态门复核+方案存在门+数据门；权重以真源快照为准防漂移。
function resolveScore(model: Record<string, any>): HrPerfTask | string {
  const src = hdb.perfTasks.find(t => t.id === model.id);
  if (!src) return '考核任务不存在或已被删除';
  if (!canView.value || src.userId !== selfUserId.value) return '无自评权限（仅本人）';
  if (src.status !== 'pending') return '仅待自评任务可自评';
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
  for (const it of items) {
    if (!Number.isFinite(it.target) || it.target < 0 || !Number.isFinite(it.actual) || it.actual < 0) {
      return '指标目标/实际值须为非负有效数字';
    }
    if (!Number.isFinite(it.score) || it.score < 0 || it.score > 100) return '指标得分须为 0~100 的有效数字';
  }
  const score = numOrNaN(model.selfScore);
  if (!Number.isFinite(score) || score < 0 || score > 100) return '自评分须为 0~100 的有效数字';
  return { ...src, items, selfScore: score, status: 'selfDone' };
}
// 写入逐笔成功判定（task.vue 先例）：以回填数组身份判定，未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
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
  const src = hdb.perfTasks.find(t => t.id === draft.id)!;
  writing = true;
  try {
    const beforeTasks = hdb.perfTasks;
    const handled = await backendWrite(hdb.perfTasks, 'update', draft);
    if (syncFailed(handled, beforeTasks, hdb.perfTasks)) return;
    if (!handled) {
      const before = `${STATUS_TEXT[src.status]}/自评${src.selfScore}`;
      Object.assign(src, draft);
      logChange({
        entity: 'perfTask',
        entityId: src.id,
        entityName: `${empMap.value.get(src.userId)?.name ?? src.userId} ${src.period} 考核任务`,
        field: '自评',
        before,
        after: `${STATUS_TEXT[src.status]}/自评${src.selfScore}`
      });
      pushToast('success', '自评已提交');
    }
    scoring.value = null;
  } finally {
    writing = false;
  }
}

defineExpose({ canView, selfUserId, myTasks, publishedOf, scoring, openSelf, saveScore });
</script>

<template>
  <HrPage title="我的绩效">
    <template v-if="canView">
      <NAlert type="info" :bordered="false" class="hr-my-perf__hint">
        绩效结果（等级/上级评）仅确认终态且公示覆盖本人部门时展示；自评入口仅待自评任务开放。
      </NAlert>
      <HrCrudTable :rows="myTasks" :columns="columns" :search-keys="['period', 'planName', 'statusText']">
        <template #actions="{ row }">
          <NButton v-if="row.status === 'pending'" text size="small" type="primary" @click="openSelf(row)">
            自评
          </NButton>
        </template>
      </HrCrudTable>
      <ScoreModal
        v-model="scoring"
        mode="self"
        :grade-ratios="scoringRatios"
        @save="saveScore"
        @close="scoring = null"
      />
    </template>
    <div v-else class="hr-my-perf__denied">
      <NEmpty description="无自助门户访问权限（hr:por:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-my-perf__hint {
  margin-bottom: 10px;
}
.hr-my-perf__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
