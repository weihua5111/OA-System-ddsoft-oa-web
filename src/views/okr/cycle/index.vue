<script setup lang="ts">
/**
 * OKR 周期管理（O2）
 *
 * 20261106-chenweihua：接线真实接口，三处口径随契约纠正：
 * 1. 周期实体**没有** name/description/currentWeek 字段 —— 分别是 cycleName / remark，
 *    而「第几周」后端不落库（只有 week_count），由起始日现算，算法对齐后端
 *    `CheckinReminderJob.currentWeek`（见 utils/cycle.ts）。
 * 2. 状态不再由表单指定：`CycleCmd` 无 status，新建恒为 draft；
 *    推进走 `POST /okr/cycle/{id}/status`，后端状态机**单向逐级**
 *    （draft→active→scoring→archived），所以界面只给「下一级」这一个按钮，
 *    不提供跳步或回退入口 —— 那是必然 500 的死按钮。
 * 3. 日期用 `formatted-value + value-format` 直取 `YYYY-MM-DD`。旧代码用
 *    `new Date(ts).toISOString().slice(0,10)` 会把本地 0 点算成 UTC 的前一天，
 *    整条周期的起止日集体提前一天。
 */
import { computed, reactive, ref } from 'vue';
import {
  changeCycleStatus,
  createCycle,
  fetchCycles,
  fetchKeyResults,
  fetchObjectives,
  fetchTeams,
  removeCycle,
  setCurrentCycle,
  updateCycle
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import AchievementBar from '@/views/okr/components/AchievementBar.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcWeekCount, cycleTimeProgress } from '@/views/okr/utils/cycle';
import { calcScore, calcWeightedProgress, scoreLevelOf } from '@/views/okr/utils/score';
import { PLACEHOLDER, formatDate } from '@/views/okr/utils/format';
import { notifyError, notifyWarn } from '@/views/okr/utils/notify';
import { CYCLE_STATUS_FLOW, CYCLE_STATUS_LABEL } from '@/types/api/okr';
import type { CycleStatus, OkrCycle, OkrCycleCmd, OkrDistribution, OkrKeyResult } from '@/types/api/okr';

const store = useOkrStore();
// 🔴 三个全量取数都不带 cycleId：本页要按 cycleId 自己分组统计，
// 一旦带上当前周期过滤，列表里其他周期就永远显示 0 个目标 / 0 个 KR
const { data: cycles, loading } = useOkrPage(() => fetchCycles());
const { data: objectives } = useOkrPage(() => fetchObjectives());
const { data: krs } = useOkrPage(() => fetchKeyResults());
const { data: teams } = useOkrPage(() => fetchTeams());

const teamOptions = computed(() => (teams.value ?? []).map(t => ({ label: t.name, value: t.id })));

/** 状态推进的下一步与按钮文案（后端只允许 ordinal+1） */
const NEXT_STATUS_LABEL: Record<string, string> = {
  draft: '启动周期',
  active: '进入评分',
  scoring: '归档周期'
};

function nextStatus(status: CycleStatus): CycleStatus | null {
  const index = CYCLE_STATUS_FLOW.indexOf(status);
  if (index < 0 || index >= CYCLE_STATUS_FLOW.length - 1) return null;
  return CYCLE_STATUS_FLOW[index + 1];
}

/* ---------- 新建 / 编辑 ---------- */

const showWrite = ref(false);
const submitting = ref(false);
/** '' 表示新建；非空表示编辑该周期（编辑走同一个抽屉，避免两套表单字段漂移） */
const editingId = ref('');

const form = reactive({
  cycleName: '',
  cycleCode: '',
  cycleType: 'quarter',
  startDate: null as string | null,
  endDate: null as string | null,
  deptId: '',
  remark: ''
});

const dateHint = computed(() => {
  if (!form.startDate || !form.endDate) return '请选择起止日期';
  return form.endDate >= form.startDate ? '' : '结束日期不能早于开始日期';
});

/** 总周数预览：与后端同一算法，落库值仍以返回的 weekCount 为准 */
const weekCountPreview = computed(() => calcWeekCount(form.startDate, form.endDate));

function resetForm(): void {
  form.cycleName = '';
  form.cycleCode = '';
  form.cycleType = 'quarter';
  form.startDate = null;
  form.endDate = null;
  form.deptId = '';
  form.remark = '';
}

function openCreate(): void {
  editingId.value = '';
  resetForm();
  showWrite.value = true;
}

function openEdit(cycle: OkrCycle): void {
  editingId.value = cycle.id;
  form.cycleName = cycle.cycleName;
  form.cycleCode = cycle.cycleCode ?? '';
  form.cycleType = cycle.cycleType ?? 'quarter';
  form.startDate = cycle.startDate;
  form.endDate = cycle.endDate;
  form.deptId = cycle.deptId ?? '';
  form.remark = cycle.remark ?? '';
  showWrite.value = true;
}

async function submitWrite(): Promise<void> {
  if (!form.cycleName.trim()) {
    notifyWarn('请填写周期名称');
    return;
  }
  if (dateHint.value) {
    notifyWarn(dateHint.value);
    return;
  }
  const cmd: OkrCycleCmd = {
    cycleName: form.cycleName.trim(),
    cycleCode: form.cycleCode.trim() || undefined,
    cycleType: form.cycleType || undefined,
    startDate: form.startDate as string,
    endDate: form.endDate as string,
    deptId: form.deptId || undefined,
    remark: form.remark.trim() || undefined
  };
  submitting.value = true;
  try {
    if (editingId.value) {
      await updateCycle({ ...cmd, id: editingId.value });
      store.notifyWritten('周期已更新');
    } else {
      await createCycle(cmd);
      // 🔴 文案说明「为什么不是进行中」：新建恒为 draft，需再点一次「启动周期」
      store.notifyWritten('周期已创建（草稿），点「启动周期」后方可打卡');
    }
    showWrite.value = false;
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

/* ---------- 状态流转 / 设为当前 / 删除 ---------- */

const acting = ref('');

async function runAction(id: string, action: () => Promise<unknown>, message: string): Promise<void> {
  if (acting.value) return;
  acting.value = id;
  try {
    await action();
    store.notifyWritten(message);
  } catch (error) {
    notifyError(error);
  } finally {
    acting.value = '';
  }
}

async function advanceStatus(cycle: OkrCycle): Promise<void> {
  const target = nextStatus(cycle.status);
  if (!target) return;
  await runAction(cycle.id, () => changeCycleStatus(cycle.id, target), `周期已切换为「${CYCLE_STATUS_LABEL[target]}」`);
}

async function markCurrent(cycle: OkrCycle): Promise<void> {
  await runAction(cycle.id, () => setCurrentCycle(cycle.id), `已将「${cycle.cycleName}」设为当前周期`);
}

async function dropCycle(cycle: OkrCycle): Promise<void> {
  await runAction(cycle.id, () => removeCycle(cycle.id), `周期「${cycle.cycleName}」已删除`);
}

/* ---------- 列表统计 ---------- */

/**
 * 该周期 KR 的达成分布（本地算，不逐周期打 `/okr/stat/distribution`）。
 *
 * 20261110-chenweihua：口径逐条镜像后端 `StatAggregator.distribution` + `ScoringEngine.levelOf`：
 * 优先用已经落库的建议分 `score`，没有才用 start/target/current 现算（与 `calcObjectiveScore`
 * 取分数的第一行完全一致，同一批 KR 在两处不会算出两个档位）。
 * 🔴 分数为 null（没打卡、target==start 导致分母为 0）必须落 `unscored` 而不是 `poor`：
 * 把「还没评分」画进「未达标」，读图的人会得到「评过且很差」这个完全相反的结论。
 * 桶的顺序照后端 LinkedHashMap 固定 excellent / good / poor / unscored，颜色与图例才不会漂。
 *
 * 为什么本地算：本页为做分组已经把全部 KR 一次性拉回前端（上面的「完成进度」就是本地加权），
 * 逐周期请求就是把一次请求变成 N 次往返，首屏只会更慢；而且同一份数据源能保证
 * 这一条分布条与它上面那根完成进度条永远对得上（否则两处接口取数时刻不同会出现「进度 80% 但全格未达标」）。
 */
function krDistribution(list: OkrKeyResult[]): OkrDistribution {
  const buckets: OkrDistribution = { excellent: 0, good: 0, poor: 0, unscored: 0 };
  list.forEach(kr => {
    const score =
      kr.score ??
      calcScore({ start: kr.startValue, target: kr.targetValue, current: kr.currentValue, direction: kr.direction });
    buckets[scoreLevelOf(score) ?? 'unscored'] += 1;
  });
  return buckets;
}

interface CycleRow {
  cycle: OkrCycle;
  objectiveCount: number;
  krCount: number;
  /** KR 加权平均进度；该周期还没有可算的 KR 时为 null（界面显示 --） */
  progress: number | null;
  /** 该周期 KR 的达成档位分布，键同后端 `/okr/stat/distribution` */
  distribution: OkrDistribution;
  cycleWeek: number;
  timeProgress: number;
  isCurrent: boolean;
  readOnly: boolean;
  next: CycleStatus | null;
}

const cycleRows = computed<CycleRow[]>(() =>
  (cycles.value ?? []).map(cycle => {
    const ks = (krs.value ?? []).filter(k => k.cycleId === cycle.id);
    const { cycleWeek, timeProgress } = cycleTimeProgress(cycle);
    return {
      cycle,
      objectiveCount: (objectives.value ?? []).filter(o => o.cycleId === cycle.id).length,
      krCount: ks.length,
      progress: calcWeightedProgress(ks),
      distribution: krDistribution(ks),
      cycleWeek,
      timeProgress,
      isCurrent: cycle.isCurrent === '1',
      readOnly: cycle.status === 'archived',
      next: nextStatus(cycle.status)
    };
  })
);

const activeCount = computed(() => cycleRows.value.filter(i => i.cycle.status === 'active').length);
const archivedCount = computed(() => cycleRows.value.filter(i => i.cycle.status === 'archived').length);
const currentName = computed(() => cycleRows.value.find(i => i.isCurrent)?.cycle.cycleName ?? PLACEHOLDER);
</script>

<template>
  <div class="okr-page">
    <!-- 20261113-chenweihua：新建周期下移到「周期列表」区块卡头部右侧，页头只留标题与说明 -->
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">周期管理</h1>
        <p class="okr-page__desc">周期决定全模块的数据口径；切换后其余 12 个页面会同步刷新。</p>
      </div>
    </header>

    <section class="okr-page__stats">
      <StatCard label="周期总数" :value="String(cycleRows.length)" />
      <StatCard label="进行中" :value="String(activeCount)" hint="当前可打卡的周期" />
      <StatCard label="已归档" :value="String(archivedCount)" hint="归档后只读，不可编辑" />
      <StatCard label="当前周期" :value="currentName" hint="全表唯一，由后端 is_current 维护" />
    </section>

    <SectionCard title="周期列表" subtitle="时间进度与完成进度并排对比，差距过大即中期干预信号" :loading="loading">
      <!-- 20261113-chenweihua：新建入口与列表同屏，走 SectionCard 的 extra 插槽与标题同行靠右 -->
      <template #extra>
        <NButton type="primary" @click="openCreate">+ 新建周期</NButton>
      </template>
      <div class="okr-page__list">
        <article
          v-for="item in cycleRows"
          :key="item.cycle.id"
          class="okr-cycle"
          :class="{ 'okr-cycle--current': item.isCurrent }"
        >
          <div class="okr-cycle__head">
            <div>
              <h3 class="okr-cycle__name">
                {{ item.cycle.cycleName }}
                <StatusBadge :status="item.cycle.status" size="tiny" />
              </h3>
              <p class="okr-cycle__desc">{{ item.cycle.remark || PLACEHOLDER }}</p>
              <p class="okr-cycle__meta">
                {{ formatDate(item.cycle.startDate) }} ~ {{ formatDate(item.cycle.endDate) }} · 第
                {{ item.cycleWeek }} / {{ item.cycle.weekCount }} 周
                <template v-if="item.cycle.cycleCode">· 编号 {{ item.cycle.cycleCode }}</template>
              </p>
            </div>
            <ProgressRing
              :value="item.progress ?? 0"
              :size="80"
              :stroke-width="8"
              label="完成进度"
              :color="item.isCurrent ? 'var(--okr-primary)' : 'var(--okr-info)'"
            />
          </div>

          <div class="okr-cycle__bars">
            <div class="okr-cycle__bar">
              <span class="okr-cycle__bar-label">时间进度</span>
              <div class="okr-cycle__bar-track">
                <div
                  class="okr-cycle__bar-fill okr-cycle__bar-fill--time"
                  :style="{ width: `${item.timeProgress}%` }"
                />
              </div>
              <span class="okr-cycle__bar-value">{{ item.timeProgress.toFixed(0) }}%</span>
            </div>
            <div class="okr-cycle__bar">
              <span class="okr-cycle__bar-label">完成进度</span>
              <div class="okr-cycle__bar-track">
                <div
                  class="okr-cycle__bar-fill okr-cycle__bar-fill--done"
                  :style="{ width: `${item.progress ?? 0}%` }"
                />
              </div>
              <span class="okr-cycle__bar-value">{{ item.progress === null ? '--' : `${item.progress}%` }}</span>
            </div>
            <!--
              20261110-chenweihua：每行一个迷你分布条（周期统计图）。
              这里刻意不用 ECharts：列表最多几十行，几十个 canvas 实例的初始化与 resize 监听
              会把首屏拖慢一个数量级，而堆叠条要表达的只是「四档各占多少」，纯 CSS 更划算。
              关掉图例是因为四档的含义在「统计分析」页的整块分布里已经给了，行内只比长度。
            -->
            <div class="okr-cycle__bar">
              <span class="okr-cycle__bar-label">达成分布</span>
              <AchievementBar :distribution="item.distribution" :height="8" :show-legend="false" />
              <span class="okr-cycle__bar-value">{{ item.krCount }}</span>
            </div>
          </div>

          <p class="okr-cycle__footer">
            目标 {{ item.objectiveCount }} 个 · KR {{ item.krCount }} 个 · 状态
            {{ CYCLE_STATUS_LABEL[item.cycle.status] }}
            <em v-if="item.isCurrent" class="okr-cycle__current-flag">当前周期</em>
            <em v-if="item.readOnly" class="okr-cycle__readonly-flag">已归档，只读</em>
          </p>

          <NSpace>
            <template v-if="!item.readOnly">
              <NButton size="small" @click="openEdit(item.cycle)">编辑</NButton>
              <NButton
                v-if="item.next"
                size="small"
                type="primary"
                :loading="acting === item.cycle.id"
                @click="advanceStatus(item.cycle)"
              >
                {{ NEXT_STATUS_LABEL[item.cycle.status] }}
              </NButton>
              <NButton
                v-if="!item.isCurrent"
                size="small"
                type="primary"
                ghost
                :loading="acting === item.cycle.id"
                @click="markCurrent(item.cycle)"
              >
                设为当前周期
              </NButton>
              <NPopconfirm @positive-click="dropCycle(item.cycle)">
                <template #trigger>
                  <NButton size="small" type="error" ghost :disabled="item.isCurrent">删除</NButton>
                </template>
                <template v-if="item.objectiveCount > 0">
                  ⚠️ 后端只逻辑删除周期本身，
                  <b>不会级联删除</b>
                  其下 {{ item.objectiveCount }} 个目标与 {{ item.krCount }} 个
                  KR，它们将变成没有周期可归属的孤儿数据。确认继续？
                </template>
                <template v-else>
                  确认删除周期「{{ item.cycle.cycleName }}」？删除后该周期不再出现在列表与筛选下拉中。
                </template>
              </NPopconfirm>
            </template>
            <span v-else class="okr-cycle__readonly-tip">已归档周期不提供任何写操作</span>
          </NSpace>
        </article>
        <NEmpty v-if="!cycleRows.length && !loading" description="暂无周期数据" size="small" />
      </div>
    </SectionCard>

    <!-- 20261107-chenweihua：与目标/KR 弹框统一 —— modal、1040px、三列、标签在左 -->
    <OkrWriteDrawer
      :show="showWrite"
      mode="modal"
      width="1040px"
      :title="editingId ? '编辑周期' : '新建周期'"
      :submitting="submitting"
      @update:show="showWrite = $event"
      @submit="submitWrite"
    >
      <NForm label-placement="left" label-width="112" :show-feedback="false">
        <NGrid :cols="3" :x-gap="16" :y-gap="12">
          <NGridItem>
            <NFormItem label="周期名称">
              <NInput
                :value="form.cycleName"
                placeholder="如「2027 Q1」，不可与既有周期重名"
                @update:value="form.cycleName = $event"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="周期编号">
              <NInput
                :value="form.cycleCode"
                placeholder="如 FY27-Q1，可留空"
                @update:value="form.cycleCode = $event"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="周期类型">
              <NSelect
                :value="form.cycleType"
                :options="[
                  { label: '季度', value: 'quarter' },
                  { label: '半年', value: 'half_year' },
                  { label: '年度', value: 'year' }
                ]"
                @update:value="form.cycleType = $event"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="归属部门">
              <NSelect
                :value="form.deptId"
                :options="teamOptions"
                clearable
                placeholder="留空表示全公司周期"
                @update:value="form.deptId = $event || ''"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="起始日期">
              <NDatePicker
                :formatted-value="form.startDate"
                type="date"
                value-format="yyyy-MM-dd"
                class="okr-page__field"
                @update:formatted-value="form.startDate = $event"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem>
            <NFormItem label="结束日期">
              <NDatePicker
                :formatted-value="form.endDate"
                type="date"
                value-format="yyyy-MM-dd"
                class="okr-page__field"
                @update:formatted-value="form.endDate = $event"
              />
            </NFormItem>
          </NGridItem>
          <NGridItem :span="3">
            <NFormItem label="周数">
              <span v-if="dateHint" class="okr-page__warn">{{ dateHint }}</span>
              <span v-else class="okr-page__hint">
                总周数按起止日期自动推算为 {{ weekCountPreview }} 周（向上取整，最少 1 周），无需手填。
              </span>
            </NFormItem>
          </NGridItem>
          <NGridItem :span="3">
            <NFormItem label="周期说明">
              <NInput :value="form.remark" type="textarea" :rows="3" @update:value="form.remark = $event" />
            </NFormItem>
          </NGridItem>
          <NGridItem :span="3">
            <NFormItem label="状态说明">
              <span class="okr-page__hint">
                新建周期一律为「草稿」；启动需回到列表点「启动周期」，状态只能逐级向前流转。
              </span>
            </NFormItem>
          </NGridItem>
        </NGrid>
      </NForm>
    </OkrWriteDrawer>
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  /* 20261107-chenweihua:页面间距由布局层 page-host（p-16px）统一注入，根元素不再叠加 24px */
  padding: 0;
  font-family: var(--okr-font-family);
  min-height: 100%;
}

.okr-page__header {
  display: flex;
  justify-content: space-between;
  gap: var(--okr-space-gap);
}

.okr-page__title {
  margin: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-page__desc {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--okr-text-tertiary);
}

.okr-page__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-page__field {
  width: 100%;
}

/* 🔴 校验提示与说明文字：颜色走语义 token，不硬编码 hex */
.okr-page__warn {
  font-size: 12px;
  color: var(--okr-warning);
}

.okr-page__hint {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-page__list {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
}

.okr-cycle {
  padding: var(--okr-space-card);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
  transition: border-color 0.2s ease;
}

.okr-cycle:hover {
  border-color: var(--okr-border-strong);
}

.okr-cycle--current {
  border-color: var(--okr-primary);
  background: var(--okr-primary-subtle);
}

.okr-cycle__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--okr-space-gap);
}

.okr-cycle__name {
  display: flex;
  align-items: center;
  gap: var(--okr-space-field);
  margin: 0;
  font-size: var(--okr-font-section-title-size);
  line-height: var(--okr-font-section-title-line);
  font-weight: var(--okr-font-section-title-weight);
  color: var(--okr-text);
}

.okr-cycle__desc {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-cycle__meta {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-cycle__bars {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin-top: var(--okr-space-gap);
}

.okr-cycle__bar {
  display: grid;
  grid-template-columns: 72px 1fr 48px;
  align-items: center;
  gap: var(--okr-space-field);
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-cycle__bar-track {
  height: 8px;
  border-radius: var(--okr-radius-pill);
  background: var(--okr-surface-muted);
}

.okr-cycle__bar-fill {
  height: 100%;
  border-radius: var(--okr-radius-pill);
}

/* 20261010-chenweihua:进度条配色从内联 style 提到类名 ——
   ESLint no-static-inline-styles 不允许静态 style，色值仍统一走 token 变量。 */
.okr-cycle__bar-fill--time {
  background: var(--okr-info);
}

.okr-cycle__bar-fill--done {
  background: var(--okr-primary);
}

.okr-cycle__bar-value {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.okr-cycle__footer {
  margin: var(--okr-space-gap) 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-cycle__current-flag,
.okr-cycle__readonly-flag {
  margin-left: var(--okr-space-field);
  font-style: normal;
  color: var(--okr-primary);
}

.okr-cycle__readonly-flag {
  color: var(--okr-text-tertiary);
}
</style>
