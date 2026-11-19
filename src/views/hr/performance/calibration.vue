<script setup lang="ts">
// 20261116-chenweihua：绩效校准（P3 Task 8，FR-PER-04）。部门校准视图：方案×周期×部门范围任务等级分布
// 经 distributionCheck 对照方案强制比例（actual/expected 人数口径，未评级占基数，超限 NAlert 警示）；
// 校准定级（managerDone→calibrated，等级限方案 gradeRatios 等级集）；结果确认（calibrated→confirmed，
// 审批预留——PERF 域无 APPROVE 码 Task 3 冻结，Flowable 回调将来替换确认入口；演示态确认消费
// Task 9 talent-effects.confirmPerf：系数投影/调薪建议/档案时间线/处分提示，后台态联动属后台应用层事务）；
// 公示范围控制（不公示/仅本部门/
// 全员公示，按方案×周期×部门键控登记+留痕；HrPerfTask/HrPerfPlan DTO 无公示字段，不改数据层，演示态公示范围
// 为页面态+留痕口径，后台阶段由公示服务承担、employee 侧可见性届时接通）。
// 权限：页面级 PERF_VIEW 守卫；校准内容仅 PERF_CALIBRATE（仅 hrAdmin，employee/deptManager 持 PERF_EDIT
// 亦无校准权）；R31 写入口独立复核；R29 授权收回关残留弹窗；R44 in-flight；syncFailed 数组身份判定
// （leave-balance 先例）；校准/确认均 update 既有任务无草稿 id；状态门先于 backendWrite（R32）。
// 依赖：demo/store、demo/source、demo/logic-talent、core/perms、共享组件。被依赖：/hr/performance/calibration 路由。
import { computed, ref, watch } from 'vue';
import { hrCalibrate, hrConfirmPerf } from '@/service/api/hr-actions';
import type { HrPerfTask } from '@/types/api/hr/talent';
import HrPage from '../components/hr-page.vue';
import HrCrudTable from '../components/hr-crud-table.vue';
import { hdb, logChange, pushToast } from '../demo/store';
import { backendWrite, reloadDataset } from '../demo/source';
import { demoMode } from '../demo/mode';
import { distributionCheck } from '../demo/logic-talent';
import { maskSalary } from '../demo/logic';
import { confirmPerf, perfCoefficientOf } from '../demo/talent-effects';
import { HR_PERMS, hrCan } from '../core/perms';

const canView = computed(() => hrCan(HR_PERMS.PERF_VIEW));
const canCalibrate = computed(() => hrCan(HR_PERMS.PERF_CALIBRATE));
// R49 展示侧：调薪建议金额独立受 SALARY_VIEW 约束（持 CALIBRATE 未必持 SALARY_VIEW，精确授权口径）。
const canSalary = computed(() => hrCan(HR_PERMS.SALARY_VIEW));
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e])));
const deptMap = computed(() => new Map(hdb.depts.map(d => [d.id, d.name])));
const planMap = computed(() => new Map(hdb.perfPlans.map(p => [p.id, p])));
function nameOf(userId: string): string {
  return empMap.value.get(userId)?.name ?? userId;
}
const STATUS_TEXT: Record<HrPerfTask['status'], string> = {
  pending: '待自评',
  selfDone: '待上级评',
  managerDone: '待校准',
  calibrated: '待确认',
  confirmed: '已确认'
};
// 默认方案取首个有任务的方案；周期取该方案最新周期（localeCompare 倒序首项）。
function latestPeriod(planId: string | null): string {
  return (
    hdb.perfTasks
      .filter(t => t.planId === planId)
      .map(t => t.period)
      .sort((a, b) => b.localeCompare(a))[0] ?? ''
  );
}
const planFilter = ref<string | null>(
  hdb.perfPlans.find(p => hdb.perfTasks.some(t => t.planId === p.id))?.id ?? hdb.perfPlans[0]?.id ?? null
);
const periodFilter = ref(latestPeriod(planFilter.value));
const deptFilter = ref<string | null>(null);
// 换方案即重置周期/部门（旧周期/部门可能不属于新方案范围）。
watch(planFilter, v => {
  periodFilter.value = latestPeriod(v);
  deptFilter.value = null;
});
const planOptions = computed(() => hdb.perfPlans.map(p => ({ label: p.name, value: p.id })));
const periodOptions = computed(() =>
  [...new Set(hdb.perfTasks.filter(t => t.planId === planFilter.value).map(t => t.period))]
    .sort((a, b) => b.localeCompare(a))
    .map(p => ({ label: p, value: p }))
);
const currentPlan = computed(() => planMap.value.get(planFilter.value ?? '') ?? null);
const deptOptions = computed(() =>
  (currentPlan.value?.scopeDeptIds ?? []).map(id => ({ label: deptMap.value.get(id) ?? id, value: id }))
);
const gradeOptions = computed(() =>
  (currentPlan.value?.gradeRatios ?? []).map(r => ({ label: `${r.grade}（${r.ratio}%）`, value: r.grade }))
);
// 范围任务：方案×周期×部门（部门空=全部门）；分布与公示门共用同一范围口径。
const scopeTasks = computed(() =>
  hdb.perfTasks.filter(
    t =>
      t.planId === planFilter.value &&
      t.period === periodFilter.value &&
      (!deptFilter.value || empMap.value.get(t.userId)?.deptId === deptFilter.value)
  )
);
const distRows = computed(() => distributionCheck(scopeTasks.value, currentPlan.value?.gradeRatios ?? []));
const overGrades = computed(() => distRows.value.filter(r => r.over));
const distText = computed(() =>
  overGrades.value.length
    ? `等级 ${overGrades.value.map(o => `${o.grade}（实际${o.actual}/上限${o.expected}）`).join('、')} 超出强制分布比例`
    : '等级分布符合强制比例'
);
const stats = computed(() => ({
  total: scopeTasks.value.length,
  confirmed: scopeTasks.value.filter(t => t.status === 'confirmed').length
}));
const calibRows = computed(() =>
  scopeTasks.value.map(t => ({
    ...t,
    userName: nameOf(t.userId),
    deptName: deptMap.value.get(empMap.value.get(t.userId)?.deptId ?? '') ?? '',
    gradeText: t.grade || '—',
    statusText: STATUS_TEXT[t.status],
    // 系数列按行自身 grade 经共享映射求值（P3-T9 审查 I2）：员工投影只存最新确认周期（单调守卫），
    // 历史周期行读投影会串读新周期系数；未确认占位不塌陷。
    coefficientText: t.status === 'confirmed' ? String(perfCoefficientOf(t.grade)) : '—'
  }))
);
const columns = [
  { key: 'userName', title: '员工', width: 140 },
  { key: 'deptName', title: '部门', width: 110 },
  { key: 'selfScore', title: '自评', width: 70 },
  { key: 'managerScore', title: '上级评', width: 80 },
  { key: 'gradeText', title: '等级', width: 60 },
  { key: 'coefficientText', title: '系数', width: 60 },
  { key: 'statusText', title: '状态', width: 90 }
];

// 写入逐笔成功判定（leave-balance 先例）：以回填数组身份判定，未变即失败，中止保留弹窗可重试。
function syncFailed(handled: boolean, before: any[], current: any[]): boolean {
  if (!handled || current !== before) return false;
  pushToast('error', '同步失败，请重试');
  return true;
}
// R44：后台态写是异步的，in-flight 期间写入口不得并发进入，finally 复位。
let writing = false;
const calibrating = ref<{ id: string; grade: string } | null>(null);
function openCalibrate(row: { id: string }) {
  const src = hdb.perfTasks.find(t => t.id === row.id);
  // 拒绝即关闭残留校准弹窗（防上次非法等级模型悬挂）；权限/状态门独立复核。
  if (!canCalibrate.value) {
    calibrating.value = null;
    pushToast('error', '无绩效校准权限');
    return;
  }
  if (!src || src.status !== 'managerDone') {
    calibrating.value = null;
    if (src) pushToast('error', '仅待校准任务可校准');
    return;
  }
  calibrating.value = { id: src.id, grade: src.grade };
}
// R29：校准权收回即关闭残留校准弹窗。
watch(canCalibrate, v => {
  if (!v) calibrating.value = null;
});
async function saveCalibrate() {
  if (writing) {
    pushToast('error', '校准写入进行中');
    return;
  }
  // R31：写入口独立复核权限，不信任按钮可见性与弹窗残留状态。
  if (!canCalibrate.value) {
    pushToast('error', '无绩效校准权限');
    return;
  }
  const model = calibrating.value;
  if (!model) return;
  const src = hdb.perfTasks.find(t => t.id === model.id);
  if (!src) {
    pushToast('error', '考核任务不存在或已被删除');
    return;
  }
  // 状态门先于 backendWrite（R32）：仅待校准可校准；等级限方案等级集防臆造等级。
  if (src.status !== 'managerDone') {
    pushToast('error', '仅待校准任务可校准');
    return;
  }
  const plan = planMap.value.get(src.planId);
  if (!plan || !plan.gradeRatios.some(r => r.grade === model.grade)) {
    pushToast('error', '校准等级无效');
    return;
  }
  const draft = { ...src, grade: model.grade, status: 'calibrated' as const };
  writing = true;
  try {
    if (!demoMode.value) {
      // B4-T2：改接 POST /hr/perfPlan/{id}/calibrate（方案×周期批量校准+分布对照后端单事务，
      // 警示不阻断）；单行校准以 adjustments 单笔提交，成功后回填任务与台账。
      try {
        const r = await hrCalibrate(src.planId, {
          period: src.period,
          adjustments: [{ taskId: src.id, grade: model.grade }]
        });
        await Promise.all(['perfTask', 'changeLog'].map(x => reloadDataset(x)));
        pushToast('success', String(r?.message || '校准完成'));
        if (r?.over) {
          const overRows = (r.distribution ?? []).filter((d: any) => d.over);
          pushToast(
            'warning',
            `等级 ${overRows.map((o: any) => `${o.grade}（实际${o.actual}/上限${o.expected}）`).join('、')} 超出强制分布比例`
          );
        }
        calibrating.value = null;
      } catch {
        // 失败提示由全局请求层原样冒后端 msg；保留弹窗可重试，零本地写
      }
      return;
    }
    const beforeTasks = hdb.perfTasks;
    const handled = await backendWrite(hdb.perfTasks, 'update', draft);
    if (syncFailed(handled, beforeTasks, hdb.perfTasks)) return;
    if (!handled) {
      const before = `${src.grade || '—'}/待校准`;
      Object.assign(src, draft);
      logChange({
        entity: 'perfTask',
        entityId: src.id,
        entityName: `${nameOf(src.userId)} ${src.period} 考核任务`,
        field: '校准',
        before,
        after: `${src.grade}/待确认`
      });
      pushToast('success', '校准完成');
    }
    calibrating.value = null;
  } finally {
    writing = false;
  }
}
async function confirmResult(row: { id: string }) {
  if (writing) {
    pushToast('error', '校准写入进行中');
    return;
  }
  if (!canCalibrate.value) {
    pushToast('error', '无绩效校准权限');
    return;
  }
  const src = hdb.perfTasks.find(t => t.id === row.id);
  if (!src) return;
  if (src.status !== 'calibrated') {
    pushToast('error', '仅待确认任务可确认');
    return;
  }
  writing = true;
  try {
    if (!demoMode.value) {
      // B4-T2：改接 POST /hr/perfTask/{id}/confirm（系数投影/调薪建议/档案时间线/处分提示
      // 后端单事务）；建议金额服务端按 SALARY_VIEW 掩码出参，前端不再二次掩码。
      try {
        const r = await hrConfirmPerf(src.id);
        await Promise.all(['perfTask', 'employee', 'salaryHistory', 'changeLog'].map(x => reloadDataset(x)));
        pushToast('success', String(r?.message || '结果已确认'));
        if (r?.suggestion) {
          pushToast(
            'info',
            `连续优秀，已生成调薪建议：${r.suggestion.before}→${r.suggestion.after}（建议投影，不改定薪）`
          );
        }
        if (r?.punishmentTip) pushToast('warning', String(r.punishmentTip));
      } catch {
        // 失败提示由全局请求层原样冒后端 msg；零本地写
      }
      return;
    }
    const beforeTasks = hdb.perfTasks;
    const handled = await backendWrite(hdb.perfTasks, 'update', { ...src, status: 'confirmed' });
    if (syncFailed(handled, beforeTasks, hdb.perfTasks)) return;
    if (!handled) {
      // 演示态联动（内存原子，confirmPerf 内含状态/等级/员工门与幂等）；后台态上面已经
      // backendWrite 路由返回，联动属后台应用层事务（offer 先例）。审批预留：确认即终态。
      const r = confirmPerf(src.id);
      if (!r.ok) {
        pushToast('error', r.msg);
        return;
      }
      pushToast('success', r.msg);
      if (r.suggestion) {
        // R49 展示侧：无 SALARY_VIEW 建议金额掩码，不泄露量级（留痕写入侧已掩码）。
        const amount = canSalary.value
          ? `${r.suggestion.before}→${r.suggestion.after}`
          : `${maskSalary(r.suggestion.before)}→${maskSalary(r.suggestion.after)}`;
        pushToast('info', `连续优秀，已生成调薪建议：${amount}（建议投影，不改定薪）`);
      }
      if (r.punishmentTip) pushToast('warning', r.punishmentTip);
    }
  } finally {
    writing = false;
  }
}

// 公示范围：按方案×周期×部门键控登记；publishDraft 为选择器草稿，登记成功才落 publishScopes（留痕前后值可溯）。
const PUBLISH_TEXT: Record<string, string> = { none: '不公示', dept: '仅本部门', all: '全员公示' };
const PUBLISH_OPTIONS = [
  { label: '不公示', value: 'none' },
  { label: '仅本部门', value: 'dept' },
  { label: '全员公示', value: 'all' }
];
const publishScopes = ref<Record<string, string>>({});
const publishDraft = ref<string | null>(null);
const publishKey = computed(() => `${planFilter.value ?? ''}|${periodFilter.value}|${deptFilter.value ?? 'all'}`);
watch(publishKey, () => {
  publishDraft.value = null;
});
const publishScope = computed<string>({
  get: () => publishDraft.value ?? publishScopes.value[publishKey.value] ?? 'none',
  set: v => {
    publishDraft.value = v;
  }
});
async function publishRegister() {
  if (!canCalibrate.value) {
    pushToast('error', '无绩效校准权限');
    return;
  }
  const plan = currentPlan.value;
  if (!plan || !periodFilter.value) {
    pushToast('error', '请选择方案与周期');
    return;
  }
  const scope = publishScope.value;
  if (scope === 'none') {
    pushToast('error', '请选择公示范围');
    return;
  }
  const tasks = scopeTasks.value;
  if (!tasks.length) {
    pushToast('error', '当前范围无考核任务');
    return;
  }
  const pending = tasks.filter(t => t.status !== 'confirmed').length;
  if (pending) {
    pushToast('error', `尚有 ${pending} 条任务未确认，不可公示`);
    return;
  }
  // 后台态公示由公示服务承担（DTO 无公示字段，不写本地幻影台账，remindUnsigned 先例）。
  if (!demoMode.value) {
    pushToast('info', '后台态公示由公示服务承担，请在后台发起');
    return;
  }
  const key = publishKey.value;
  const before = PUBLISH_TEXT[publishScopes.value[key] ?? 'none'];
  const deptText = deptFilter.value ? (deptMap.value.get(deptFilter.value) ?? deptFilter.value) : '全部门';
  publishScopes.value = { ...publishScopes.value, [key]: scope };
  publishDraft.value = null;
  logChange({
    entity: 'perfPlan',
    entityId: plan.id,
    entityName: plan.name,
    field: '公示范围',
    before,
    after: `${periodFilter.value}/${deptText}/${PUBLISH_TEXT[scope]}`
  });
  pushToast('success', `公示范围已登记：${PUBLISH_TEXT[scope]}`);
}

defineExpose({
  canView,
  canCalibrate,
  canSalary,
  planFilter,
  periodFilter,
  deptFilter,
  distRows,
  overGrades,
  stats,
  calibRows,
  calibrating,
  openCalibrate,
  saveCalibrate,
  confirmResult,
  publishScope,
  publishScopes,
  publishRegister
});
</script>

<template>
  <HrPage title="绩效校准">
    <template v-if="canView">
      <template v-if="canCalibrate">
        <NAlert :type="overGrades.length ? 'warning' : 'success'" :bordered="false" class="hr-cal__alert">
          {{ distText }}
        </NAlert>
        <table class="hr-cal__dist">
          <thead>
            <tr>
              <th>等级</th>
              <th>实际人数</th>
              <th>比例上限人数</th>
              <th>超限</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in distRows" :key="r.grade" :class="{ 'hr-cal__over': r.over }">
              <td>{{ r.grade }}</td>
              <td>{{ r.actual }}</td>
              <td>{{ r.expected }}</td>
              <td>{{ r.over ? '超限' : '—' }}</td>
            </tr>
          </tbody>
        </table>
        <HrCrudTable
          :rows="calibRows"
          :columns="columns"
          :search-keys="['userName', 'deptName', 'gradeText', 'statusText']"
        >
          <!-- 20261119-chenweihua：筛选行汇入标题行单行工具条 -->
          <template #toolbar>
            <NSelect v-model:value="planFilter" :options="planOptions" size="small" class="hr-cal__plan" />
            <NSelect v-model:value="periodFilter" :options="periodOptions" size="small" class="hr-cal__period" />
            <NSelect
              v-model:value="deptFilter"
              :options="deptOptions"
              clearable
              placeholder="全部部门"
              size="small"
              class="hr-cal__dept"
            />
            <span class="hr-cal__stats">共 {{ stats.total }} 人 · 已确认 {{ stats.confirmed }}</span>
          </template>
          <template #actions="{ row }">
            <NButton v-if="row.status === 'managerDone'" text size="small" type="primary" @click="openCalibrate(row)">
              校准
            </NButton>
            <NPopconfirm
              v-if="row.status === 'calibrated'"
              positive-text="确认"
              @positive-click="() => confirmResult(row)"
            >
              <template #trigger>
                <NButton text size="small" type="success">确认</NButton>
              </template>
              确认「{{ row.userName }}」的绩效结果？确认后进入终态（审批预留）。
            </NPopconfirm>
          </template>
        </HrCrudTable>
        <div class="hr-cal__publish">
          <span class="hr-cal__label">公示范围</span>
          <NSelect v-model:value="publishScope" :options="PUBLISH_OPTIONS" size="small" class="hr-cal__scope" />
          <NButton size="small" type="primary" @click="publishRegister">登记公示</NButton>
          <span class="hr-cal__hint">公示须当前范围任务全部确认；范围按方案×周期×部门键控登记。</span>
        </div>
        <NModal
          :show="!!calibrating"
          preset="card"
          title="校准定级"
          class="hr-cal__modal"
          @update:show="
            (v: boolean) => {
              if (!v) calibrating = null;
            }
          "
        >
          <template v-if="calibrating">
            <NFormItem label="校准等级" required>
              <NSelect
                :value="calibrating.grade"
                :options="gradeOptions"
                @update:value="(v: string) => (calibrating!.grade = v)"
              />
            </NFormItem>
            <NButton type="primary" block class="hr-cal__save" @click="saveCalibrate">保存校准</NButton>
          </template>
        </NModal>
      </template>
      <div v-else class="hr-cal__denied">
        <NEmpty description="无绩效校准权限（hr:perf:calibrate）" />
      </div>
    </template>
    <div v-else class="hr-cal__denied">
      <NEmpty description="无绩效查看权限（hr:perf:view）" />
    </div>
  </HrPage>
</template>

<style scoped>
.hr-cal__plan {
  width: 220px;
}
.hr-cal__period {
  width: 130px;
}
.hr-cal__dept {
  width: 160px;
}
.hr-cal__stats {
  font-size: 13px;
  font-weight: 600;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
.hr-cal__alert {
  margin-bottom: 10px;
}
.hr-cal__dist {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  margin-bottom: 12px;
}
.hr-cal__dist th,
.hr-cal__dist td {
  border: 1px solid var(--divider-color, #efeff5);
  padding: 4px 8px;
  text-align: left;
}
.hr-cal__over td {
  /* --error-color 宿主为完整色值（hr-page .hr-toast--error 先例），直接 var() 取色带兜底 */
  color: var(--error-color, #d03050);
}
.hr-cal__publish {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}
.hr-cal__label {
  font-size: 13px;
}
.hr-cal__scope {
  width: 140px;
}
.hr-cal__hint {
  font-size: 12px;
  opacity: 0.7;
}
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-cal__modal) {
  width: 420px;
}
.hr-cal__save {
  margin-top: 12px;
}
.hr-cal__denied {
  min-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
