<script setup lang="ts">
/**
 * OKR 进度跟踪 · 每周打卡（O7）
 *
 * 20261106-chenweihua：接线真实契约，六处纠正
 * 1. 🔴 周次一律按 **KR 自己的周期** 现算（`clampedCycleWeek`）。后端 `fe_okr_cycle` 没有
 *    current_week 列，而 `CheckinApplicationService.submit` 是用 `kr.cycleId` 反查周期后
 *    按它的 weekCount 封顶校验的 —— 按页面筛选的周期算周次，跨周期打卡必报「打卡周次超出周期范围」。
 * 2. 🔴 入参对齐后端：`cycleWeek`（不是 week）、`progressDesc`（不是 progressNote）；
 *    objectiveId/cycleId 由后端从 KR 继承，前端不传。
 * 3. 🔴 信心度换成后端 `ConfidenceEnum` 的 3 档（on_track/at_risk/off_track）。
 *    旧界面的 HIGH/MEDIUM/LOW/AT_RISK 四档后端不认，提交必报「非法信心度」。
 * 4. 达成度口径统一：KR 行读后端 `progress` 列，历史上报值按后端同一公式现算
 *    （`calcProgressPercent`），不再有第三条算法。
 * 5. 后端同一 KR 同一周只允许一条打卡（重复提交直接报错），故「本周已打卡」由 checkins 现算、
 *    提交后自动跳到下一条待打卡，批量补卡只补「本周还没打过」的那些。
 * 6. 归档周期后端拒打卡，界面先把原因写出来再禁用控件，不做静默禁用。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { createCheckin, fetchCheckins, fetchCycles, fetchKeyResults, fetchPlanTree } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import PageHeader from '@/views/okr/components/PageHeader.vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import CheckinKrCard from '@/views/okr/components/CheckinKrCard.vue';
import CheckinDayPanel from '@/views/okr/components/CheckinDayPanel.vue';
import EmptyState from '@/views/okr/components/EmptyState.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { CONFIDENCE_NO_PENALTY_HINT, CONFIDENCE_OPTIONS, confidenceLabel } from '@/views/okr/utils/confidence';
import { clampedCycleWeek } from '@/views/okr/utils/cycle';
import { buildSparklinePoints } from '@/views/okr/utils/geometry';
import { PLACEHOLDER, formatDate, formatDateTime, formatMetricValue, formatWeek } from '@/views/okr/utils/format';
import { notifyError, notifyWarn } from '@/views/okr/utils/notify';
import { calcProgressPercent } from '@/views/okr/utils/score';
import { buildCheckinPlanOptions } from '@/views/okr/utils/planTree';
import type { Confidence, OkrCheckin, OkrKeyResult, OkrPlanTreeView } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: krs } = useOkrPage(fetchKeyResults);
const { data: history } = useOkrPage(fetchCheckins);
const { data: cycles } = useOkrPage(fetchCycles);
/**
 * 计划树（打卡要选「支撑计划 / 支撑任务」）。
 * 🔴 一次取整棵，不给每条 KR 单独拉一次计划：本页要在待打卡的 KR 之间来回切，
 * 逐条拉就是 N+1；`/okr/plan/tree` 服务端按层批量取数，一次请求覆盖全部可见 KR。
 *
 * 🔴 刻意**不传 keyword**（20261110-chenweihua 审计 B6）。这棵树有两个消费者，
 * 它们要的都是「某个 KR 名下的全部计划」，与列表搜索词无关：
 * 1. 支撑计划下拉 —— 用户已经选中了 KR，再按计划标题过滤一遍，筛掉的正是他要选的那条；
 * 2. 批量补卡的「该 KR 未拆计划」资格判定 —— 关键词命中 KR 却没命中它的计划时，
 *    过滤后的树看起来像「没有计划」，前端就把它放进批量队列，后端随即回
 *    「该 KR 已拆计划，请选择支撑计划」，整批必然误报。
 * 传 keyword 只会让同一份数据少几行，却把这行少掉的计划变成错误提示的来源。
 */
const { data: planTree } = useOkrPage<OkrPlanTreeView>(query => fetchPlanTree(query.cycleId));

/* ---------- 周期与周次 ---------- */

/** 页面主周期：筛选栏选了哪个就是哪个，取不到则禁用打卡（不兜到「第一个周期」） */
const pageCycle = computed(() => (cycles.value ?? []).find(c => c.id === store.cycleId) ?? null);

/**
 * 🔴 周次按记录/KR 自己的周期算：打卡的 cycleWeek 是「该 KR 所属周期的第几周」，
 * 不是页面筛选周期的第几周。周期取不到返回 null —— 宁可不让提交，也不猜一个周次。
 */
function weekOfCycle(cycleId?: string | null): number | null {
  if (!cycleId) return null;
  const cycle = (cycles.value ?? []).find(c => c.id === cycleId);
  return cycle ? clampedCycleWeek(cycle).cycleWeek : null;
}

const pageWeek = computed(() => weekOfCycle(pageCycle.value?.id));

const weekLabel = computed(() => {
  const cycle = pageCycle.value;
  const week = pageWeek.value;
  if (!cycle || week === null) return PLACEHOLDER;
  return formatWeek(cycle.cycleName, week);
});

/** 打卡被挡住的原因；'' 表示可打卡。归档与周期缺失都如实写在界面上 */
const checkinBlock = computed(() => {
  const cycle = pageCycle.value;
  if (!cycle) return '未取到当前周期，暂不能打卡';
  if (cycle.status === 'archived') return '当前周期已归档，后端不再接受打卡';
  return '';
});

const canCheckin = computed(() => checkinBlock.value === '');

/* ---------- 周 / 日 两个 tab ---------- */

/**
 * 打卡粒度 tab。两个 tab 共用同一份 `history`（`/okr/checkin/page` 一次把两种粒度都带回来），
 * 切 tab 只是换一组派生结果，不再发一次请求 —— 日卡数据量与周卡同量级，多拉一次的代价没有任何收益。
 */
const activeTab = ref<'week' | 'day'>('week');

function setTab(value: 'week' | 'day' | string): void {
  activeTab.value = value as 'week' | 'day';
}

/* ---------- 打卡记录派生 ---------- */

/**
 * 周卡序列（周次倒序），供本周记录、环比、迷你走势、距上次打卡、连续周数复用（一次排序，多处派生）。
 *
 * 20261110-chenweihua：页面加了日卡后必须在这里分粒度。日卡的 `cycle_week` 是后端写死的 0 哨兵，
 * 混进这条序列会排到最末尾，污染迷你走势的 `slice(0, 3)`（拿日卡凑数）与「距上次打卡」的读数口径。
 * 滤掉日卡后，周打卡 tab 的全部派生与加日卡之前逐字一致。
 */
const allCheckins = computed(() =>
  (history.value ?? [])
    .filter(c => c.granularity !== 'day')
    .sort((a, b) => b.cycleWeek - a.cycleWeek || b.createTime.localeCompare(a.createTime))
);

/** 日卡序列（日期倒序），整条交给日打卡面板；`filter` 已产生新数组，原地 sort 不动 history */
const dayRecords = computed(() =>
  (history.value ?? []).filter(c => c.granularity === 'day').sort((a, b) => b.checkinDate.localeCompare(a.checkinDate))
);

/** 本周已打卡记录：每条按自己的周期判「本周」，与提交时用的周次同一口径 */
const weekRecords = computed(() => allCheckins.value.filter(c => c.cycleWeek === weekOfCycle(c.cycleId)));

const checkedIds = computed(() => new Set(weekRecords.value.map(c => c.keyResultId)));

const pendingKrs = computed(() => (krs.value ?? []).filter(kr => !checkedIds.value.has(kr.id)));

/*
  20261113-chenweihua：页头说明改为在脚本里拼好整串文本。
  原来这段文案写在模板的 <p> 里，改成单行页头后要走 PageHeader 的 description 属性，
  把两种 tab 的文案收敛成一个 computed，模板里只留一个表达式，避免模板套 template 分支。
*/
const headerDesc = computed(() =>
  activeTab.value === 'day'
    ? '每天一条检查记录，只写今天的事；不影响本周汇报'
    : `${weekLabel.value} · 待打卡 ${pendingKrs.value.length} 项 · 已打卡 ${weekRecords.value.length} 项`
);

const checkinRate = computed(() => {
  const total = (krs.value ?? []).length;
  return total === 0 ? 0 : (weekRecords.value.length / total) * 100;
});

/** 本周信心度分布：档位就是后端那 3 档，不在前端补一个不存在的档 */
const confidenceDist = computed(() => {
  const counts: Record<Confidence, number> = { on_track: 0, at_risk: 0, off_track: 0 };
  weekRecords.value.forEach(c => {
    counts[c.confidence] += 1;
  });
  return counts;
});

/** 连续打卡周数：从本页当前周往前数，连续有打卡记录的周数（本周还没打就是 0） */
const streak = computed(() => {
  const week = pageWeek.value;
  if (week === null) return 0;
  // 走已滤掉日卡的序列：日卡周次是 0，虽然循环下界是 1、多滤少滤都不计数，
  // 但留着这行就会让人怀疑「0 会不会被算进去」，读代码的人不该去做这种心算
  const weeks = new Set(allCheckins.value.filter(c => c.cycleId === pageCycle.value?.id).map(c => c.cycleWeek));
  let count = 0;
  for (let w = week; w >= 1; w -= 1) {
    if (!weeks.has(w)) break;
    count += 1;
  }
  return count;
});

function krById(krId: string): OkrKeyResult | undefined {
  return (krs.value ?? []).find(k => k.id === krId);
}

/**
 * 达成度两口径同源：KR 行上的当前值直接读后端 `progress`，
 * 历史上报值后端没存进度，只能按 `ProgressCalculator` 同一公式现算。
 */
function achievementAt(kr: OkrKeyResult, value: number): number {
  return calcProgressPercent({ start: kr.startValue, target: kr.targetValue, current: value, direction: kr.direction });
}

/** 平均进度变化（百分点）：本周打卡相对上一周同一 KR 的达成度差值 */
const avgDelta = computed(() => {
  const deltas: number[] = [];
  weekRecords.value.forEach(record => {
    const kr = krById(record.keyResultId);
    if (!kr) return;
    const before = allCheckins.value.find(c => c.keyResultId === kr.id && c.cycleWeek === record.cycleWeek - 1);
    if (!before) return;
    deltas.push(achievementAt(kr, record.currentValue) - achievementAt(kr, before.currentValue));
  });
  if (deltas.length === 0) return 0;
  return deltas.reduce((sum, d) => sum + d, 0) / deltas.length;
});

/** 某 KR 最近 3 次打卡的达成度序列，供 sparkline 用（旧→新） */
function sparklinePoints(krId: string): string {
  const kr = krById(krId);
  if (!kr) return '';
  const series = allCheckins.value
    .filter(c => c.keyResultId === krId)
    .slice(0, 3)
    .reverse()
    .map(c => achievementAt(kr, c.currentValue));
  return buildSparklinePoints(series, 64, 20)
    .map(p => `${p.x},${p.y}`)
    .join(' ');
}

/** 距上次打卡天数；从未打过卡返回 null（卡片显示「首次」而不是「0 天」） */
function daysSinceCheckin(krId: string): number | null {
  const last = allCheckins.value.find(c => c.keyResultId === krId);
  if (!last) return null;
  const diff = Date.now() - new Date(last.checkinDate).getTime();
  return Math.max(Math.floor(diff / 86400000), 0);
}

/** 较上周的指标值变化；上周没打就是首次 */
function valueDelta(record: OkrCheckin): string {
  const prev = allCheckins.value.find(
    c => c.keyResultId === record.keyResultId && c.cycleWeek === record.cycleWeek - 1
  );
  if (!prev) return '首次打卡';
  const diff = record.currentValue - prev.currentValue;
  return `${diff > 0 ? '+' : ''}${diff}`;
}

function krTitle(krId: string): string {
  return krById(krId)?.title ?? krId;
}

function krUnit(krId: string): string | null {
  return krById(krId)?.unit ?? null;
}

/* ---------- 打卡表单 ---------- */

const selectedId = ref<string>('');
const selectedKr = computed<OkrKeyResult | null>(
  () => pendingKrs.value.find(kr => kr.id === selectedId.value) ?? pendingKrs.value[0] ?? null
);

/** 选中 KR 所在周期的周次；取不到就是 null，表单随之禁用 */
const selectedWeek = computed(() => (selectedKr.value ? weekOfCycle(selectedKr.value.cycleId) : null));

const formValue = ref<number | null>(null);
const formConfidence = ref<Confidence>('on_track');
const formNote = ref('');
const submitting = ref(false);
/** 本次打卡支撑的计划与任务（该 KR 已拆计划时计划必填，后端同口径校验） */
const formPlanId = ref<string | null>(null);
const formTaskId = ref<string | null>(null);

/** krId → 该 KR 的计划下拉项（含支撑任务）；由计划树就地拍平，不额外发请求 */
const planOptionsByKr = computed(() => buildCheckinPlanOptions(planTree.value));

/** 当前 KR 的计划；空数组 = 还没拆计划，此时不要求选（历史 KR 照常打卡） */
const formPlanOptions = computed(() => planOptionsByKr.value.get(selectedKr.value?.id ?? '') ?? []);

/** 任务候选跟随已选计划：没选计划或计划下没任务就整项不出现 */
const formTaskOptions = computed(
  () => formPlanOptions.value.find(option => option.value === formPlanId.value)?.tasks ?? []
);

const lastCheckin = computed(() => allCheckins.value.find(c => c.keyResultId === selectedKr.value?.id) ?? null);

function selectKr(kr: OkrKeyResult): void {
  selectedId.value = kr.id;
  formValue.value = kr.currentValue;
  formNote.value = '';
  // 计划属于 KR，换 KR 必须清空，否则会把上一条 KR 的计划 id 报到这一条上
  formPlanId.value = null;
  formTaskId.value = null;
}

function setFormPlanId(value: string | null): void {
  formPlanId.value = value;
  // 任务挂在计划下，换计划不清任务就是跨计划的脏引用
  formTaskId.value = null;
}

function setFormTaskId(value: string | null): void {
  formTaskId.value = value;
}

function setFormValue(value: number | null): void {
  formValue.value = value;
}

function setFormConfidence(value: Confidence | string | number): void {
  formConfidence.value = value as Confidence;
}

function setFormNote(value: string): void {
  formNote.value = value;
}

/**
 * 批量补卡的目标。
 * 两类 KR 直接跳过：① 周次取不到的（不兜成第 1 周）；② 已经拆了实施计划的 ——
 * 后端 `assertPlanTaskMatched` 对「有计划的 KR」强制要求打卡带 planId，
 * 而批量补卡是按当前值一次性发 N 条，无法替每条 KR 决定「这次进展支撑的是哪个计划」。
 * 与其让后端整批报错，这里就不把它们放进批量列表，界面提示逐条打卡。
 */
const batchTargets = computed(() =>
  pendingKrs.value.flatMap(kr => {
    const week = weekOfCycle(kr.cycleId);
    if (week === null || (planOptionsByKr.value.get(kr.id)?.length ?? 0) > 0) return [];
    return [{ kr, week }];
  })
);

/** 因「已拆计划」而不能批量补卡的条数，写在批量按钮旁，避免用户以为漏了 */
const batchSkipped = computed(() => pendingKrs.value.length - batchTargets.value.length);

async function submit(): Promise<void> {
  const kr = selectedKr.value;
  const week = selectedWeek.value;
  if (!kr || week === null || formValue.value === null || !canCheckin.value || submitting.value) return;
  // 与后端同口径：该 KR 已拆计划时计划必填（没拆计划的历史 KR 照常打卡）
  if (formPlanOptions.value.length && !formPlanId.value) {
    notifyWarn('该 KR 已拆实施计划，请先选择本次打卡支撑的计划');
    return;
  }
  submitting.value = true;
  try {
    await createCheckin({
      keyResultId: kr.id,
      cycleWeek: week,
      currentValue: formValue.value,
      confidence: formConfidence.value,
      progressDesc: formNote.value.trim() || undefined,
      planId: formPlanId.value ?? undefined,
      taskId: formTaskId.value ?? undefined
    });
    formNote.value = '';
    formPlanId.value = null;
    formTaskId.value = null;
    store.notifyWritten('打卡已提交');
    // 自动跳到下一条待打卡，连续录入不打断
    const rest = pendingKrs.value.filter(item => item.id !== kr.id);
    selectedId.value = rest[0]?.id ?? '';
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

/**
 * 按当前值批量补卡：指标值用 KR 现值（不改数），信心度用表单里选的那一档，
 * 这两件事都写在按钮文案上 —— 静默给每条 KR 编一个信心度等于替用户填数据。
 */
let batchFirstError: unknown = null;

async function checkinOne(item: { kr: OkrKeyResult; week: number }): Promise<boolean> {
  try {
    await createCheckin({
      keyResultId: item.kr.id,
      cycleWeek: item.week,
      currentValue: item.kr.currentValue,
      confidence: formConfidence.value
    });
    return true;
  } catch (err) {
    // 只留第一条原因：十几个 KR 同时失败会把界面刷成一屏提示
    if (batchFirstError === null) batchFirstError = err;
    return false;
  }
}

async function fillAllPending(): Promise<void> {
  const targets = batchTargets.value;
  if (!canCheckin.value || !targets.length || submitting.value) return;
  submitting.value = true;
  batchFirstError = null;
  try {
    const results = await Promise.all(targets.map(item => checkinOne(item)));
    const done = results.filter(Boolean).length;
    const failed = targets.length - done;
    if (done > 0) store.notifyWritten(`已按当前值补卡 ${done} 个 KR${failed ? `（另有 ${failed} 个失败）` : ''}`);
    if (failed > 0) notifyError(batchFirstError);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="okr-page">
    <!-- 20261113-chenweihua：页头改用统一组件的单行模式，标题、说明、操作区排在同一行 -->
    <PageHeader
      :title="activeTab === 'day' ? '每日打卡' : '每周打卡'"
      :description="headerDesc"
      inline
    >
      <NSpace align="center">
        <NButton
          v-if="activeTab === 'week'"
          size="small"
          :disabled="!canCheckin || !batchTargets.length"
          :loading="submitting"
          @click="fillAllPending"
        >
          按当前值补卡（信心度同所选）
        </NButton>
        <!-- 已拆计划的 KR 必须逐条选计划，批量补不了；把条数写明，免得以为漏了 -->
        <span v-if="batchSkipped > 0" class="okr-page__form-hint">{{ batchSkipped }} 项已拆计划需逐条打卡</span>
        <NButton size="small" type="primary" @click="router.push('/okr/checkin/calendar')">查看打卡日历</NButton>
      </NSpace>
    </PageHeader>

    <NAlert v-if="checkinBlock" type="warning" :bordered="false">{{ checkinBlock }}</NAlert>

    <NTabs :value="activeTab" type="line" size="small" @update:value="setTab">
      <NTabPane name="week" tab="周打卡">
        <section class="okr-page__stats">
          <StatCard
            label="本周打卡进度"
            :value="`${weekRecords.length}/${(krs ?? []).length}`"
            :hint="`完成率 ${checkinRate.toFixed(1)}%`"
          />
          <StatCard
            label="连续打卡周数"
            :value="`${streak} 周`"
            :accent="streak > 4 ? 'var(--okr-warning)' : ''"
            hint="从本周往前连续有打卡的周数"
          />
          <div class="okr-page__conf-card">
            <p class="okr-page__conf-title">本周信心度分布</p>
            <div class="okr-page__conf-list">
              <ConfidenceTag
                v-for="level in CONFIDENCE_OPTIONS"
                :key="level"
                :confidence="level"
                size="tiny"
                :show-hint="false"
              />
              <span class="okr-page__conf-count">
                {{ confidenceDist.on_track }} / {{ confidenceDist.at_risk }} / {{ confidenceDist.off_track }}
              </span>
            </div>
          </div>
          <StatCard
            label="平均进度变化"
            :value="`${avgDelta > 0 ? '+' : ''}${avgDelta.toFixed(1)}%`"
            :delta="avgDelta"
            delta-suffix="%"
            hint="较上周同一批 KR 的达成度"
          />
        </section>

        <div class="okr-page__grid">
          <SectionCard title="待打卡 KR" subtitle="点击卡片选中，右侧表单即激活" :loading="!krs">
            <ul v-if="pendingKrs.length" class="okr-page__pending">
              <CheckinKrCard
                v-for="kr in pendingKrs"
                :key="kr.id"
                :kr="kr"
                :points="sparklinePoints(kr.id)"
                :days="daysSinceCheckin(kr.id)"
                :active="selectedKr?.id === kr.id"
                @select="selectKr(kr)"
              />
            </ul>
            <EmptyState v-else description="本周没有待打卡的 KR" size="small" />
          </SectionCard>

          <SectionCard title="本周打卡" :subtitle="selectedKr ? selectedKr.title : '请先选择一个 KR'">
            <template v-if="selectedKr && selectedWeek !== null">
              <NSpace vertical :size="12">
                <div class="okr-page__form-row">
                  <span class="okr-page__form-label">周次</span>
                  <span class="okr-page__form-value">第 {{ selectedWeek }} 周</span>
                </div>
                <div class="okr-page__form-row">
                  <span class="okr-page__form-label">本次指标值</span>
                  <NInputNumber
                    :value="formValue"
                    size="small"
                    class="okr-page__form-input"
                    :disabled="!canCheckin || submitting"
                    @update:value="setFormValue"
                  />
                  <span class="okr-page__form-hint">
                    基线 {{ formatMetricValue(selectedKr.startValue, selectedKr.unit) }} · 目标
                    {{ formatMetricValue(selectedKr.targetValue, selectedKr.unit) }}
                  </span>
                </div>

                <div class="okr-page__form-row">
                  <span class="okr-page__form-label">信心度</span>
                  <NRadioGroup
                    :value="formConfidence"
                    :disabled="!canCheckin || submitting"
                    @update:value="setFormConfidence"
                  >
                    <NRadioButton v-for="level in CONFIDENCE_OPTIONS" :key="level" :value="level">
                      {{ confidenceLabel(level) }}
                    </NRadioButton>
                  </NRadioGroup>
                </div>
                <p class="okr-page__form-hint">{{ CONFIDENCE_NO_PENALTY_HINT }}。</p>

                <!--
                  支撑计划 / 支撑任务：只在「该 KR 已拆计划」时出现。
                  没拆计划的历史 KR 不显示这一行，打卡仍能正常提交（后端同样只在有计划时才强校验）。
                -->
                <template v-if="formPlanOptions.length">
                  <div class="okr-page__form-row">
                    <span class="okr-page__form-label">支撑计划</span>
                    <NSelect
                      class="okr-page__form-input"
                      size="small"
                      :value="formPlanId"
                      :options="formPlanOptions"
                      :disabled="!canCheckin || submitting"
                      placeholder="本次进展支撑的是哪一项计划（必填）"
                      @update:value="setFormPlanId"
                    />
                  </div>
                  <div v-if="formTaskOptions.length" class="okr-page__form-row">
                    <span class="okr-page__form-label">支撑任务</span>
                    <NSelect
                      class="okr-page__form-input"
                      size="small"
                      clearable
                      :value="formTaskId"
                      :options="formTaskOptions"
                      :disabled="!canCheckin || submitting || !formPlanId"
                      :placeholder="formPlanId ? '对应计划下的哪项任务（选填）' : '请先选择计划'"
                      @update:value="setFormTaskId"
                    />
                  </div>
                </template>

                <div class="okr-page__form-row">
                  <span class="okr-page__form-label">进展描述</span>
                </div>
                <NInput
                  :value="formNote"
                  type="textarea"
                  :rows="3"
                  :disabled="!canCheckin || submitting"
                  placeholder="本周做了什么？遇到了什么问题？"
                  @update:value="setFormNote"
                />

                <NAlert type="info" :bordered="false">
                  <template v-if="lastCheckin">
                    上次打卡：第 {{ lastCheckin.cycleWeek }} 周 · {{ formatDate(lastCheckin.checkinDate) }} ·
                    {{ formatMetricValue(lastCheckin.currentValue, krUnit(lastCheckin.keyResultId)) }} ·
                    {{ confidenceLabel(lastCheckin.confidence) }} · {{ formatDateTime(lastCheckin.createTime) }} 落库
                  </template>
                  <template v-else>该 KR 还没有打卡记录，本次为首次打卡</template>
                </NAlert>

                <NSpace justify="end">
                  <NButton size="small" @click="formNote = ''">清空描述</NButton>
                  <NButton
                    size="small"
                    type="primary"
                    :disabled="!canCheckin || formValue === null || submitting"
                    :loading="submitting"
                    @click="submit"
                  >
                    提交打卡
                  </NButton>
                </NSpace>
              </NSpace>
            </template>
            <EmptyState v-else :description="checkinBlock || '本周没有待打卡的 KR'" size="small" />
          </SectionCard>
        </div>

        <SectionCard title="本周已打卡记录" :subtitle="`共 ${weekRecords.length} 条`">
          <NDataTable
            v-if="weekRecords.length"
            size="small"
            :bordered="false"
            :columns="[
              {
                title: 'KR 名称',
                key: 'kr',
                minWidth: 200,
                ellipsis: { tooltip: true },
                render: (r: OkrCheckin) => krTitle(r.keyResultId)
              },
              { title: '周次', key: 'cycleWeek', width: 80, render: (r: OkrCheckin) => `第 ${r.cycleWeek} 周` },
              {
                title: '打卡日期',
                key: 'checkinDate',
                width: 110,
                render: (r: OkrCheckin) => formatDate(r.checkinDate)
              },
              {
                title: '上报值',
                key: 'currentValue',
                width: 110,
                render: (r: OkrCheckin) => formatMetricValue(r.currentValue, krUnit(r.keyResultId))
              },
              { title: '较上周', key: 'delta', width: 90, render: (r: OkrCheckin) => valueDelta(r) },
              {
                title: '信心度',
                key: 'confidence',
                width: 90,
                render: (r: OkrCheckin) => confidenceLabel(r.confidence)
              },
              {
                title: '进展描述',
                key: 'progressDesc',
                minWidth: 180,
                ellipsis: { tooltip: true },
                render: (r: OkrCheckin) => r.progressDesc || PLACEHOLDER
              }
            ]"
            :data="weekRecords"
          />
          <EmptyState v-else description="本周还没有打卡记录" size="small" />
          <template #extra>
            <NButton size="small" @click="router.push('/okr/checkin/calendar')">打卡日历</NButton>
          </template>
        </SectionCard>
      </NTabPane>

      <NTabPane name="day" tab="日打卡">
        <CheckinDayPanel
          :krs="krs ?? []"
          :day-records="dayRecords"
          :can-checkin="canCheckin"
          :block-reason="checkinBlock"
          :plan-options-by-kr="planOptionsByKr"
        />
      </NTabPane>
    </NTabs>
  </div>
</template>

<!-- 20261010-chenweihua:页面样式外置到同级 styles/，模板只留结构，视觉规则一律不写在 .vue 里 -->
<style scoped src="./styles/index.css"></style>
