<script setup lang="ts">
// 20261115-chenweihua：伙伴培训与认证页（培训计划全流程 + 考试记录 + 认证门禁联动）。
// 依赖：demo/training（计划/考试/门禁口径）、demo/portal（课程，复用）、PvTrainingExam / PvTrainingGate。
// 被依赖：路由 /partner/training。约束：门禁阈值与逾期判定一律取数据层；完成计划必须对应报名已结业；
//       写操作只走动作函数，校验失败点名提示且弹窗不关。
import { type ComponentPublicInstance, computed, h, reactive, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { courseOf, ptdb } from './demo/portal';
import { db } from './demo/store';
import type { PvStatItem } from './demo/theme';
import {
  COMPLIANCE_COURSE_ID,
  EXAM_MAX_ATTEMPTS,
  EXAM_PASS_SCORE,
  GOLD_REQUIRED_COMPLETIONS,
  type TrainingPlan,
  type TrainingPlanStatus,
  cancelPlan,
  completePlan,
  courseTitle,
  createPlan,
  isPlanOverdue,
  partnerName,
  planOverdueDays,
  planStatusLabel,
  planStatusTagType,
  planStudyState,
  startPlan,
  trainingMetrics,
  trdb
} from './demo/training';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import PvTrainingExam from './components/PvTrainingExam.vue';
import PvTrainingGate from './components/PvTrainingGate.vue';
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvTraining' });

// 筛选
const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const courseFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const specialFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({
  partner: null,
  course: null,
  status: null,
  special: null
});

const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
const courseOptions = computed(() =>
  ptdb.courses.map(c => ({ label: `${c.code} ${c.title}${c.required ? '（必修）' : ''}`, value: c.id }))
);
const statusOptions = Object.entries(planStatusLabel).map(([value, label]) => ({ label, value }));
const specialOptions = [{ label: '已逾期', value: 'overdue' }];
const filterDefs = [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'course', label: '课程', options: courseOptions.value },
  { key: 'status', label: '状态', options: statusOptions },
  { key: 'special', label: '专项', options: specialOptions }
];

function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'course') courseFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'special') specialFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  courseFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = null;
  searchValues.value = { partner: null, course: null, status: null, special: null };
}

// 指标卡
const metrics = computed(() => trainingMetrics());
const plannedCount = computed(() => trdb.plans.filter(p => p.status === 'planned').length);
const processingCount = computed(() => trdb.plans.filter(p => p.status === 'in_progress').length);
const pct = (v: number | null): string => (v === null ? '—' : `${(v * 100).toFixed(1)}%`);

const tab = ref('plans');
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['total', '培训计划', m.totalPlans, 'mdi:clipboard-list-outline', 'primary'],
    ['overdue', '逾期计划', m.overduePlans, 'mdi:timer-alert-outline', 'danger'],
    ['planned', '待启动', plannedCount.value, 'mdi:play-circle-outline', 'warning'],
    ['processing', '进行中', processingCount.value, 'mdi:progress-clock', 'info'],
    ['examPass', '考试通过率', pct(m.examPassRate), 'mdi:check-decagram-outline', 'success'],
    ['complianceRisk', '合规风险伙伴', m.complianceRisk, 'mdi:shield-alert-outline', 'danger']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});
function cardActive(key?: string | null): boolean {
  if (!key) return false;
  if (key === 'overdue') return specialFilter.value === 'overdue';
  if (key === 'planned' || key === 'processing') return statusFilter.value === key;
  if (key === 'complianceRisk') return tab.value === 'gates';
  return false;
}
function pickCard(key?: string | null): void {
  if (!key) return;
  if (key === 'overdue') {
    specialFilter.value = specialFilter.value === 'overdue' ? null : 'overdue';
    searchValues.value.special = specialFilter.value;
    tab.value = 'plans';
  } else if (key === 'planned' || key === 'processing') {
    statusFilter.value = statusFilter.value === key ? null : key;
    searchValues.value.status = statusFilter.value;
    tab.value = 'plans';
  } else if (key === 'complianceRisk') {
    tab.value = 'gates';
  }
}

// 列表（逾期在前 → 活跃在前 → 目标日期升序）
const statusOrder: Record<TrainingPlanStatus, number> = { in_progress: 0, planned: 1, completed: 2, cancelled: 3 };
function comparePlans(a: TrainingPlan, b: TrainingPlan): number {
  const ao = isPlanOverdue(a) ? 0 : 1;
  const bo = isPlanOverdue(b) ? 0 : 1;
  if (ao !== bo) return ao - bo;
  const so = statusOrder[a.status] - statusOrder[b.status];
  if (so !== 0) return so;
  return a.targetDate.localeCompare(b.targetDate);
}
function matchDims(p: TrainingPlan): boolean {
  if (partnerFilter.value && p.partnerId !== partnerFilter.value) return false;
  if (courseFilter.value && p.courseId !== courseFilter.value) return false;
  if (statusFilter.value && p.status !== statusFilter.value) return false;
  return true;
}
function matchSpecial(p: TrainingPlan): boolean {
  if (!specialFilter.value) return true;
  if (specialFilter.value === 'overdue') return isPlanOverdue(p);
  return true;
}
const filteredPlans = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return trdb.plans
    .filter(p => {
      if (!matchDims(p) || !matchSpecial(p)) return false;
      if (!k) return true;
      return (
        p.planNo.toLowerCase().includes(k) ||
        partnerName(p.partnerId).toLowerCase().includes(k) ||
        courseTitle(p.courseId).toLowerCase().includes(k) ||
        p.owner.toLowerCase().includes(k)
      );
    })
    .sort(comparePlans);
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filteredPlans.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 表格
function renderTarget(p: TrainingPlan) {
  const days = planOverdueDays(p);
  return h('div', [
    h('span', { class: 'num' }, p.targetDate),
    days > 0 ? h('div', { class: 'overdue-mark' }, `逾期 ${days} 天`) : null
  ]);
}
function renderCourse(p: TrainingPlan) {
  const c = courseOf(p.courseId);
  return h('div', [
    h('div', courseTitle(p.courseId)),
    h('div', { class: 't-sub' }, c ? `${c.category} · ${c.hours}h${c.required ? ' · 必修' : ''}` : '')
  ]);
}
function renderActions(p: TrainingPlan) {
  if (p.status === 'completed' || p.status === 'cancelled') return h('span', { class: 'muted' }, '—');
  const btns = [];
  if (p.status === 'planned') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => startPlan(p.id) },
        { default: () => '启动' }
      )
    );
  }
  if (p.status === 'in_progress') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'success', onClick: () => completePlan(p.id) },
        { default: () => '完成' }
      )
    );
  }
  btns.push(
    h(
      NButton,
      { size: 'tiny', quaternary: true, type: 'error', onClick: () => openCancel(p) },
      { default: () => '取消' }
    )
  );
  return h('div', { class: 'row-actions' }, btns);
}
const columns: DataTableColumns<TrainingPlan> = [
  {
    title: '计划',
    key: 'planNo',
    minWidth: 200,
    render: p =>
      h('div', [
        h('div', { class: 't-no' }, p.planNo),
        renderCourse(p),
        h('div', { class: 't-sub' }, partnerName(p.partnerId))
      ])
  },
  { title: '负责人', key: 'owner', width: 120 },
  { title: '目标日期', key: 'targetDate', width: 110, render: renderTarget },
  { title: '学习进度', key: 'study', width: 95, render: p => h('span', { class: 'num' }, planStudyState(p)) },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: p =>
      h(NTag, { size: 'small', type: planStatusTagType[p.status], bordered: false }, () => planStatusLabel[p.status])
  },
  { title: '操作', key: 'actions', width: 130, fixed: 'right', render: renderActions }
];

// 新建计划
const showCreate = ref(false);
const form = reactive({
  partnerId: null as string | null,
  courseId: null as string | null,
  owner: '',
  targetDate: '',
  note: ''
});
function openCreate(): void {
  form.partnerId = null;
  form.courseId = null;
  form.owner = '';
  form.targetDate = '';
  form.note = '';
  showCreate.value = true;
}
function submitCreate(): void {
  const ok = createPlan({
    partnerId: form.partnerId ?? '',
    courseId: form.courseId ?? '',
    owner: form.owner,
    targetDate: form.targetDate,
    note: form.note
  });
  if (ok) showCreate.value = false;
}

// 取消计划（原因必填）
const cancelTarget = ref<TrainingPlan | null>(null);
const cancelReason = ref('');
function openCancel(p: TrainingPlan): void {
  cancelTarget.value = p;
  cancelReason.value = '';
}
function submitCancel(): void {
  if (!cancelTarget.value) return;
  const ok = cancelPlan(cancelTarget.value.id, cancelReason.value);
  if (ok) cancelTarget.value = null;
}

// 口径说明
const gateSummary = computed(() => {
  const m = metrics.value;
  return `当前金牌达标 ${m.goldEligible} 家 · 合规风险 ${m.complianceRisk} 家 · 证书临期 ${m.expiringCerts} 张 · 计划完成率 ${pct(m.planCompletionRate)} · 首考通过率 ${pct(m.firstAttemptPassRate)}`;
});
const createModalStyle = { width: '560px' };
const cancelModalStyle = { width: '460px' };
// 20261226-chenweihua：门禁口径说明由整块 NAlert 收进页头疑问号（PvPage desc），不再占用首屏版面；
// 因含阈值常量与 gateSummary 汇总，desc 改为 computed 字符串
const pageDesc = computed(
  () =>
    '培训计划 → 学习结业 → 考试认证 → 门禁联动：课程与证书复用伙伴门户，金牌与合规认证以培训事实为准入门禁。' +
    ` 培训与认证门禁口径（阈值来自数据层）：金牌门禁：≥${GOLD_REQUIRED_COMPLETIONS} 门必修「有效结业」（证书未过期）；合规门禁：${courseTitle(COMPLIANCE_COURSE_ID)} 有效结业，适用于 certified 及以上认证伙伴。考试 ≥${EXAM_PASS_SCORE} 分通过，最多 ${EXAM_MAX_ATTEMPTS} 次，通过后不可重考；完成计划必须对应报名已结业。${gateSummary.value}。`
);
</script>

<template>
  <PvPage title="伙伴培训与认证" :desc="pageDesc">
    <!-- 20261226-chenweihua：培训计划检索条提到页头行，与标题同排；只在「培训计划」页签显示 -->
    <template #nav>
      <PvSearchBar
        v-if="tab === 'plans'"
        placeholder="搜索计划号 / 伙伴 / 课程 / 负责人"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <template #actions>
      <NButton type="primary" @click="openCreate">＋ 新建计划</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="cardActive(c.key)"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <NTabs :value="tab" type="line" @update:value="(v: string) => (tab = v)">
      <NTabPane name="plans" tab="培训计划" display-directive="show:lazy">
        <div class="tab-body">
          <NDataTable
            :ref="setTable"
            :columns="columns"
            :data="filteredPlans"
            :row-key="(r: TrainingPlan) => r.id"
            :pagination="pagination"
            :scroll-x="900"
            size="small"
          />
        </div>
      </NTabPane>
      <NTabPane name="exams" tab="考试记录" display-directive="show:lazy">
        <PvTrainingExam :active="tab === 'exams'" />
      </NTabPane>
      <NTabPane name="gates" tab="认证门禁" display-directive="show:lazy">
        <PvTrainingGate />
      </NTabPane>
    </NTabs>

    <NModal
      :show="showCreate"
      preset="card"
      title="新建培训计划"
      :style="createModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => (showCreate = v)"
    >
      <NForm label-placement="left" label-width="90" size="small">
        <NFormItem label="伙伴">
          <NSelect
            :value="form.partnerId"
            :options="partnerOptions"
            placeholder="选择伙伴"
            filterable
            @update:value="(v: string | null) => (form.partnerId = v)"
          />
        </NFormItem>
        <NFormItem label="课程">
          <NSelect
            :value="form.courseId"
            :options="courseOptions"
            placeholder="选择课程"
            filterable
            @update:value="(v: string | null) => (form.courseId = v)"
          />
        </NFormItem>
        <NFormItem label="负责人">
          <NInput :value="form.owner" placeholder="如：渠道部·孙涛" @update:value="(v: string) => (form.owner = v)" />
        </NFormItem>
        <NFormItem label="目标日期">
          <NDatePicker
            type="date"
            value-format="yyyy-MM-dd"
            class="num-input"
            :formatted-value="form.targetDate || null"
            @update:formatted-value="(v: number | string | null) => (form.targetDate = typeof v === 'string' ? v : '')"
          />
        </NFormItem>
        <NFormItem label="备注">
          <NInput
            :value="form.note"
            type="textarea"
            :rows="2"
            placeholder="选填，培训背景或跟进要求"
            @update:value="(v: string) => (form.note = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showCreate = false">取消</NButton>
          <NButton type="primary" @click="submitCreate">创建计划</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="Boolean(cancelTarget)"
      preset="card"
      title="取消培训计划"
      :style="cancelModalStyle"
      :mask-closable="false"
      @update:show="(v: boolean) => !v && (cancelTarget = null)"
    >
      <p class="cancel-hint">
        计划 {{ cancelTarget?.planNo }} · {{ partnerName(cancelTarget?.partnerId ?? '') }} ·
        {{ courseTitle(cancelTarget?.courseId ?? '') }}
      </p>
      <NForm label-placement="left" label-width="80" size="small">
        <NFormItem label="取消原因">
          <NInput
            :value="cancelReason"
            type="textarea"
            :rows="3"
            placeholder="必填，便于追溯"
            @update:value="(v: string) => (cancelReason = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="cancelTarget = null">返回</NButton>
          <NButton type="error" @click="submitCancel">确认取消</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.tab-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 12px;
}
.t-no {
  font-weight: 600;
  font-size: 12px;
  color: var(--pv-muted);
}
.t-sub {
  font-size: 12px;
  color: var(--pv-faint);
}
.overdue-mark {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-error);
}
.row-actions {
  display: flex;
  gap: 2px;
}
.num {
  font-variant-numeric: tabular-nums;
}
.num-input {
  width: 100%;
}
.muted {
  color: var(--pv-faint);
}
.cancel-hint {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--pv-text-2);
}
</style>
