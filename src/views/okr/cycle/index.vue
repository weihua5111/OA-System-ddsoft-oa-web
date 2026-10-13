<script setup lang="ts">
/**
 * OKR 周期管理（O2）
 * 20261010-chenweihua:周期是全模块的筛选基准，故这里除展示状态外还提供
 * 「设为当前周期」—— 一次写入store 即可让其余 12 个页面同步切换。
 */
import { computed, reactive, ref } from 'vue';
import { createCycle, fetchCycles, fetchKeyResults, fetchObjectives } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcAvgAchievement } from '@/views/okr/utils/score';
import { formatDate } from '@/views/okr/utils/format';
import { notifyError, notifySuccess, notifyWarn } from '@/views/okr/utils/notify';
import { CYCLE_STATUS_LABEL } from '@/types/api/okr';
import type { OkrCycle, OkrCycleCreateInput } from '@/types/api/okr';

const store = useOkrStore();
const { data: cycles, loading } = useOkrPage(() => fetchCycles());
const { data: objectives } = useOkrPage(fetchObjectives);
const { data: krs } = useOkrPage(fetchKeyResults);

/* ---------- 新建周期 ---------- */

const showCreate = ref(false);
const submitting = ref(false);

/**
 * 🔴 状态默认 PLANNING 且不提供「直接建ACTIVE」的选项：
 * mock 与真实数据里都已有 ACTIVE 周期（c1），再建一个会让「当前周期」失去唯一性，
 * 而 store.cycleId 与评分表缺省取数都依赖这份唯一性。
 * 要切ACTIVE 走「设为当前周期」或后续的状态流转，而不是新建时抢跑。
 */
/** NInputNumber 清空时 emit null，而表单字段声明为 number，统一兜底成 0（0 是这些字段的合法缺省） */
function numOrZero(value: number | null): number {
  return value ?? 0;
}

const form = reactive({
  name: '',
  weekCount: 12,
  startDate: null as number | null,
  endDate: null as number | null,
  description: ''
});

/** 日期必选：endDate > startDate 的完整判断要两个值都在才能做，故用计算属性 */
const dateHint = computed(() => {
  if (form.startDate === null || form.endDate === null) return '请选择起止日期';
  return form.endDate > form.startDate ? '' : '结束日期必须晚于起始日期';
});

function openCreate(): void {
  form.name = '';
  form.weekCount = 12;
  form.startDate = null;
  form.endDate = null;
  form.description = '';
  showCreate.value = true;
}

function toDateString(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

async function submitCreate(): Promise<void> {
  if (!form.name.trim()) {
    notifyWarn('请填写周期名称');
    return;
  }
  if (form.startDate === null || form.endDate === null || dateHint.value) {
    notifyWarn(dateHint.value || '请选择起止日期');
    return;
  }
  submitting.value = true;
  try {
    const payload: OkrCycleCreateInput = {
      name: form.name.trim(),
      weekCount: form.weekCount,
      // 🔴 筹备中周期尚未开跑，currentWeek 给 0 会让时间进度恒为 0%，
      // 且第 6 周中期干预的周次推算整体错位一周。故从第 1 周起算（与 mock 缺省一致）。
      currentWeek: 1,
      startDate: toDateString(form.startDate),
      endDate: toDateString(form.endDate),
      status: 'PLANNING',
      description: form.description.trim() || undefined
    };
    await createCycle(payload);
    showCreate.value = false;
    notifySuccess('周期已创建（筹备中）');
    // 🔴 必须 bump：周期列表走 useOkrPage，不 bump 则新周期不出现在列表
    store.bump();
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

/** 时间进度（0-100）：当前周 / 总周数 */
function timeProgress(cycle: OkrCycle): number {
  if (cycle.weekCount === 0) return 0;
  return Math.min((cycle.currentWeek / cycle.weekCount) * 100, 100);
}

/** 每个周期的目标数 / KR 数 / 达成度：数据按 cycleId 现算 */
const cycleStats = computed(() =>
  (cycles.value ?? []).map(cycle => {
    const os = (objectives.value ?? []).filter(o => o.cycleId === cycle.id);
    const ks = (krs.value ?? []).filter(k => k.cycleId === cycle.id);
    return {
      cycle,
      objectiveCount: os.length,
      krCount: ks.length,
      achievement: calcAvgAchievement(ks),
      timeProgress: timeProgress(cycle),
      isCurrent: cycle.id === store.cycleId,
      readOnly: cycle.status === 'ARCHIVED'
    };
  })
);

const activeCount = computed(() => cycleStats.value.filter(i => i.cycle.status === 'ACTIVE').length);
const archivedCount = computed(() => cycleStats.value.filter(i => i.cycle.status === 'ARCHIVED').length);
const avgAchievement = computed(() => {
  const list = cycleStats.value.filter(i => i.cycle.status === 'ACTIVE');
  if (!list.length) return 0;
  return list.reduce((sum, i) => sum + i.achievement, 0) / list.length;
});
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">周期管理</h1>
        <p class="okr-page__desc">周期决定全模块的数据口径；切换后其余 12 个页面会同步刷新。</p>
      </div>
      <NSpace>
        <NButton type="primary" @click="openCreate">+ 新建周期</NButton>
      </NSpace>
    </header>

    <section class="okr-page__stats">
      <StatCard label="周期总数" :value="String(cycles?.length ?? 0)" />
      <StatCard label="进行中" :value="String(activeCount)" hint="当前可打卡的周期" />
      <StatCard label="已归档" :value="String(archivedCount)" hint="归档后只读，不可编辑" />
      <StatCard label="进行中平均达成" :value="`${avgAchievement.toFixed(1)}%`" hint="按 KR 权重加权" />
    </section>

    <SectionCard title="周期列表" subtitle="时间进度与完成进度并排对比，差距过大即中期干预信号" :loading="loading">
      <div class="okr-page__list">
        <article
          v-for="item in cycleStats"
          :key="item.cycle.id"
          class="okr-cycle"
          :class="{ 'okr-cycle--current': item.isCurrent }"
        >
          <div class="okr-cycle__head">
            <div>
              <h3 class="okr-cycle__name">
                {{ item.cycle.name }}
                <StatusBadge :status="item.cycle.status" size="tiny" />
              </h3>
              <p class="okr-cycle__desc">{{ item.cycle.description }}</p>
              <p class="okr-cycle__meta">
                {{ formatDate(item.cycle.startDate) }} ~ {{ formatDate(item.cycle.endDate) }} · 第
                {{ item.cycle.currentWeek }} / {{ item.cycle.weekCount }} 周
              </p>
            </div>
            <ProgressRing
              :value="item.achievement"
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
                <div class="okr-cycle__bar-fill okr-cycle__bar-fill--done" :style="{ width: `${item.achievement}%` }" />
              </div>
              <span class="okr-cycle__bar-value">{{ item.achievement.toFixed(0) }}%</span>
            </div>
          </div>

          <p class="okr-cycle__footer">
            目标 {{ item.objectiveCount }} 个 · KR {{ item.krCount }} 个 ·状态
            {{ CYCLE_STATUS_LABEL[item.cycle.status] }}
            <em v-if="item.isCurrent" class="okr-cycle__current-flag">当前周期</em>
            <em v-if="item.readOnly" class="okr-cycle__readonly-flag">已归档，只读</em>
          </p>

          <NSpace v-if="!item.readOnly && !item.isCurrent">
            <NButton size="small" type="primary" ghost @click="store.setCycleId(item.cycle.id)">设为当前周期</NButton>
          </NSpace>
        </article>
        <NEmpty v-if="!cycleStats.length && !loading" description="暂无周期数据" size="small" />
      </div>
    </SectionCard>

    <OkrWriteDrawer
      :show="showCreate"
      title="新建周期"
      :submitting="submitting"
      @update:show="showCreate = $event"
      @submit="submitCreate"
    >
      <NForm label-placement="top" :show-feedback="false">
        <NFormItem label="周期名称">
          <NInput
            :value="form.name"
            placeholder="如「2027 Q1」，不可与既有周期重名"
            @update:value="form.name = $event"
          />
        </NFormItem>
        <NFormItem label="总周数">
          <NInputNumber
            :value="form.weekCount"
            :min="1"
            :max="52"
            class="okr-page__field"
            @update:value="form.weekCount = numOrZero($event)"
          />
        </NFormItem>
        <NFormItem label="起始日期">
          <NDatePicker
            :value="form.startDate"
            type="date"
            class="okr-page__field"
            @update:value="form.startDate = $event"
          />
        </NFormItem>
        <NFormItem label="结束日期">
          <NDatePicker
            :value="form.endDate"
            type="date"
            class="okr-page__field"
            @update:value="form.endDate = $event"
          />
        </NFormItem>
        <NFormItem v-if="dateHint" label=" ">
          <span class="okr-page__warn">{{ dateHint }}</span>
        </NFormItem>
        <NFormItem label="周期说明">
          <NInput :value="form.description" type="textarea" :rows="3" @update:value="form.description = $event" />
        </NFormItem>
        <NFormItem label=" ">
          <span class="okr-page__hint">新建周期一律为「筹备中」；进行中的周期需先归档既有周期才能激活。</span>
        </NFormItem>
      </NForm>
    </OkrWriteDrawer>
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  padding: var(--okr-space-page);
  font-family: var(--okr-font-family);
  background: var(--okr-bg);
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
