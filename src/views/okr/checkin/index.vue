<script setup lang="ts">
/**
 * OKR 进度跟踪 · 每周打卡（O7）
 *
 * 20261010-chenweihua:
 * - 「待打卡/ 已打卡」由当前周期 currentWeek 与 checkins 现算，不落一个checkedIn 字段 ——
 *   否则第7 周一到来所有历史记录都得重写；
 * - 🔴 打卡是 currentValue 的**唯一**写入入口，表单里不接受任何来自任务进度的回填。
 * 20261104-chenweihua:打卡提交从本地 state 改为真实调 createCheckin 接口，成功后 store.bump() 刷新。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { createCheckin, fetchCheckins, fetchCycles, fetchKeyResults } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcProgress } from '@/views/okr/utils/score';
import { CONFIDENCE_OPTIONS, confidenceLabel } from '@/views/okr/utils/confidence';
import { formatDateTime, formatMetricValue, formatWeek } from '@/views/okr/utils/format';
import { buildSparklinePoints } from '@/views/okr/utils/geometry';
import { notifyError, notifySuccess } from '@/views/okr/utils/notify';
import { CONFIDENCE_COLOR, CONFIDENCE_LABEL, KR_TYPE_LABEL } from '@/types/api/okr';
import type { Confidence, OkrCheckin, OkrKeyResult } from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: krs } = useOkrPage(fetchKeyResults);
const { data: history } = useOkrPage(fetchCheckins);
const { data: cycles } = useOkrPage(() => fetchCycles());

const currentCycle = computed(() => (cycles.value ?? []).find(c => c.id === store.cycleId));
const currentWeek = computed(() => currentCycle.value?.currentWeek ?? 1);
const weekLabel = computed(() => formatWeek(currentCycle.value?.name ?? '', currentWeek.value));

/** 20261104-chenweihua:打卡记录全部来自接口，不再维护本地草稿数组 */
const allCheckins = computed(() =>
  [...(history.value ?? [])].sort((a, b) => b.week - a.week || b.createTime.localeCompare(a.createTime))
);

/** 本周已打卡的 KR ID 集合 */
const checkedIds = computed(() => {
  const set = new Set<string>();
  allCheckins.value.filter(c => c.week === currentWeek.value).forEach(c => set.add(c.keyResultId));
  return set;
});

const pendingKrs = computed(() => (krs.value ?? []).filter(kr => !checkedIds.value.has(kr.id)));
const weekRecords = computed(() => allCheckins.value.filter(c => c.week === currentWeek.value));

/** 选中待打卡的 KR；默认选第一条，提交后自动跳下一条 */
const selectedId = ref<string>('');
const selectedKr = computed<OkrKeyResult | null>(
  () => pendingKrs.value.find(kr => kr.id === selectedId.value) ?? pendingKrs.value[0] ?? null
);

const checkinRate = computed(() => {
  const total = (krs.value ?? []).length;
  return total === 0 ? 0 : (weekRecords.value.length / total) * 100;
});

/** 本周信心度分布（4 档计数） */
const confidenceDist = computed(() => {
  const counts: Record<string, number> = { HIGH: 0, MEDIUM: 0, LOW: 0, AT_RISK: 0 };
  weekRecords.value.forEach(c => {
    if (counts[c.confidence] !== undefined) counts[c.confidence] += 1;
  });
  return counts;
});

/** 平均进度变化：本周打卡 KR 的达成度减去上周同KR 的达成度 */
const avgDelta = computed(() => {
  const current = new Map<string, number>();
  weekRecords.value.forEach(c => current.set(c.keyResultId, c.currentValue));
  const prev = new Map<string, number>();
  allCheckins.value.filter(c => c.week === currentWeek.value - 1).forEach(c => prev.set(c.keyResultId, c.currentValue));

  const deltas: number[] = [];
  current.forEach((value, krId) => {
    const before = prev.get(krId);
    const kr = (krs.value ?? []).find(k => k.id === krId);
    if (before === undefined || !kr) return;
    const now = calcProgress({ start: kr.startValue, target: kr.targetValue, current: value, direction: kr.direction });
    const prevProgress = calcProgress({
      start: kr.startValue,
      target: kr.targetValue,
      current: before,
      direction: kr.direction
    });
    deltas.push((now - prevProgress) * 100);
  });
  if (deltas.length === 0) return 0;
  return deltas.reduce((sum, d) => sum + d, 0) / deltas.length;
});

/** 连续打卡周数：从当前周往前数，连续有打卡记录的周数 */
const streak = computed(() => {
  const weeks = new Set(allCheckins.value.map(c => c.week));
  let count = 0;
  for (let w = currentWeek.value; w >= 1; w -= 1) {
    if (!weeks.has(w)) break;
    count += 1;
  }
  return count;
});

/** 某 KR 最近 3 次打卡的达成度序列，供 sparkline 用 */
function sparkline(krId: string): number[] {
  const kr = (krs.value ?? []).find(k => k.id === krId);
  if (!kr) return [];
  return allCheckins.value
    .filter(c => c.keyResultId === krId)
    .slice(0, 3)
    .reverse()
    .map(
      c =>
        calcProgress({
          start: kr.startValue,
          target: kr.targetValue,
          current: c.currentValue,
          direction: kr.direction
        }) * 100
    );
}

function sparklinePoints(krId: string): string {
  return buildSparklinePoints(sparkline(krId), 64, 20)
    .map(p => `${p.x},${p.y}`)
    .join(' ');
}

function percent(kr: OkrKeyResult): number {
  return (
    calcProgress({
      start: kr.startValue,
      target: kr.targetValue,
      current: kr.currentValue,
      direction: kr.direction
    }) * 100
  );
}

/** 距上次打卡天数；从未打过卡返回 null（卡片上显示「首次打卡」而非「0 天」） */
function daysSinceCheckin(krId: string): number | null {
  const last = allCheckins.value.find(c => c.keyResultId === krId);
  if (!last) return null;
  const diff = Date.now() - new Date(last.createTime).getTime();
  return Math.max(Math.floor(diff / 86400000), 0);
}

/** 上次打卡摘要（选中 KR） */
const lastCheckin = computed(() => allCheckins.value.find(c => c.keyResultId === selectedKr.value?.id) ?? null);

/* ---------- 打卡表单（真实提交） ---------- */

const formValue = ref<number | null>(null);
const formConfidence = ref<Confidence>('MEDIUM');
const formNote = ref('');
const submitting = ref(false);

function selectKr(kr: OkrKeyResult): void {
  selectedId.value = kr.id;
  formValue.value = kr.currentValue;
  formNote.value = '';
}

/** 20261104-chenweihua:提交打卡改为调 createCheckin 接口，成功后 bump 刷新 */
async function submit(): Promise<void> {
  const kr = selectedKr.value;
  if (!kr || formValue.value === null || submitting.value) return;
  submitting.value = true;
  try {
    await createCheckin({
      keyResultId: kr.id,
      week: currentWeek.value,
      currentValue: formValue.value,
      confidence: formConfidence.value,
      progressNote: formNote.value || undefined
    });
    notifySuccess('打卡已提交');
    formNote.value = '';
    store.bump();
    // 自动选中下一个待打卡项，提交动作不中断
    const rest = pendingKrs.value.filter(item => item.id !== kr.id);
    selectedId.value = rest[0]?.id ?? '';
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

/** 20261104-chenweihua:一键全部打卡改为逐 KR 调 createCheckin，不再写本地数组 */
async function fillAllDemo(): Promise<void> {
  const rest = pendingKrs.value.filter(kr => kr.id !== selectedKr.value?.id);
  if (!rest.length) return;
  submitting.value = true;
  try {
    for (const kr of rest) {
      await createCheckin({
        keyResultId: kr.id,
        week: currentWeek.value,
        currentValue: kr.currentValue,
        confidence: 'MEDIUM',
        progressNote: undefined
      });
    }
    notifySuccess(`已批量打卡 ${rest.length} 个 KR`);
    store.bump();
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

function valueDelta(record: OkrCheckin): string {
  const prev = allCheckins.value
    .filter(c => c.keyResultId === record.keyResultId && c.week < record.week)
    .slice(0, 1)[0];
  if (!prev) return '首次打卡';
  const diff = record.currentValue - prev.currentValue;
  return `${diff > 0 ? '+' : ''}${diff}`;
}

function krTitle(krId: string): string {
  return (krs.value ?? []).find(k => k.id === krId)?.title ?? krId;
}

function confidenceOptions(): { label: string; value: Confidence }[] {
  return CONFIDENCE_OPTIONS.map(c => ({ label: CONFIDENCE_LABEL[c], value: c }));
}

function confidenceColor(confidence: string): string {
  return CONFIDENCE_COLOR[confidence as Confidence] ?? 'var(--okr-text-tertiary)';
}

function confidenceText(confidence: string): string {
  return confidenceLabel(confidence);
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">每周打卡</h1>
        <p class="okr-page__desc">{{ weekLabel }} · 我的待打卡 {{ pendingKrs.length }} 项</p>
      </div>
      <NSpace align="center">
        <NButton size="small" :loading="submitting" @click="fillAllDemo">一键全部打卡</NButton>
        <NButton size="small" type="primary" @click="router.push('/okr/checkin/calendar')">查看打卡日历</NButton>
      </NSpace>
    </header>

    <section class="okr-page__stats">
      <StatCard
        label="本周打卡进度"
        :value="`${weekRecords.length}/${krs?.length ?? 0}`"
        :hint="`完成率 ${checkinRate.toFixed(1)}%`"
      />
      <StatCard
        label="连续打卡周数"
        :value="`${streak} 周`"
        :accent="streak > 4 ? 'var(--okr-warning)' : ''"
        hint="连续无中断周数"
      />
      <div class="okr-page__conf-card">
        <p class="okr-page__conf-title">本周信心度分布</p>
        <div class="okr-page__conf-list">
          <ConfidenceTag
            v-for="level in ['HIGH', 'MEDIUM', 'LOW', 'AT_RISK'] as Confidence[]"
            :key="level"
            :confidence="level"
            size="tiny"
            :show-hint="false"
          />
          <span class="okr-page__conf-count">
            {{ confidenceDist.HIGH }} / {{ confidenceDist.MEDIUM }} / {{ confidenceDist.LOW }} /
            {{ confidenceDist.AT_RISK }}
          </span>
        </div>
      </div>
      <StatCard
        label="平均进度变化"
        :value="`${avgDelta > 0 ? '+' : ''}${avgDelta.toFixed(1)}%`"
        :delta="avgDelta"
        delta-suffix="%"
        hint="较上周同批 KR"
      />
    </section>

    <div class="okr-page__grid">
      <SectionCard title="待打卡 KR" subtitle="点击卡片选中，右侧表单即激活" :loading="!krs">
        <ul v-if="pendingKrs.length" class="okr-page__pending">
          <li
            v-for="kr in pendingKrs"
            :key="kr.id"
            class="okr-card"
            :class="{ 'okr-card--active': selectedKr?.id === kr.id }"
            @click="selectKr(kr)"
          >
            <!--
              20261010-chenweihua:卡片头用「标题 + 徽章」两栏而非标题独占一行，
              因为 KR 类型（承诺/挑战）直接决定这条 KR 敢不敢不达成，必须一眼可见，
              挤到第二行小字里就等于没有。
            -->
            <div class="okr-card__head">
              <OkrTitleLink :id="kr.id" :label="kr.title" type="kr" link-class="okr-card__title" />
              <span class="okr-card__badge">{{ KR_TYPE_LABEL[kr.krType] }}</span>
            </div>

            <p class="okr-card__meta">
              {{ kr.ownerName }} · 目标 {{ formatMetricValue(kr.targetValue, kr.metricType) }}
              <span class="okr-card__dot">·</span>
              当前 {{ formatMetricValue(kr.currentValue, kr.metricType) }}
            </p>

            <KrWeightBar
              :weight="kr.weight"
              :achievement="percent(kr)"
              :start-value="kr.startValue"
              :target-value="kr.targetValue"
              :current-value="kr.currentValue"
              :direction="kr.direction"
              compact
            />

            <!-- 卡片底栏三件事：权重 / 达成率 / 距上次打卡天数，用 tabular-nums 保证纵向对齐 -->
            <div class="okr-card__foot">
              <span class="okr-card__stat">
                <span class="okr-card__stat-label">权重</span>
                <span class="okr-card__stat-value">{{ kr.weight }}%</span>
              </span>
              <span class="okr-card__stat">
                <span class="okr-card__stat-label">达成率</span>
                <span class="okr-card__stat-value">{{ percent(kr).toFixed(1) }}%</span>
              </span>
              <span class="okr-card__stat">
                <span class="okr-card__stat-label">距上次打卡</span>
                <span class="okr-card__stat-value">
                  {{ daysSinceCheckin(kr.id) === null ? '首次' : `${daysSinceCheckin(kr.id)} 天` }}
                </span>
              </span>
              <svg class="okr-card__spark" viewBox="0 0 64 20" preserveAspectRatio="none">
                <polyline :points="sparklinePoints(kr.id)" fill="none" stroke="var(--okr-primary)" stroke-width="1.5" />
              </svg>
            </div>
          </li>
        </ul>
        <NEmpty v-else description="本周没有待打卡的 KR" size="small">
          <template #extra>
            <NButton size="small" @click="router.push('/okr/checkin/calendar')">查看打卡日历</NButton>
          </template>
        </NEmpty>
      </SectionCard>

      <SectionCard title="本周打卡" :subtitle="selectedKr ? selectedKr.title : '请先选择一个 KR'">
        <template v-if="selectedKr">
          <NSpace vertical :size="12">
            <div class="okr-page__form-row">
              <span class="okr-page__form-label">周次</span>
              <span class="okr-page__form-value">{{ weekLabel }}</span>
            </div>
            <div class="okr-page__form-row">
              <span class="okr-page__form-label">当前值</span>
              <NInputNumber v-model:value="formValue" :min="0" size="small" class="okr-page__form-input" />
              <span class="okr-page__form-hint">
                基线 {{ formatMetricValue(selectedKr.startValue, selectedKr.metricType) }} · 目标
                {{ formatMetricValue(selectedKr.targetValue, selectedKr.metricType) }}
              </span>
            </div>

            <div class="okr-page__form-row">
              <span class="okr-page__form-label">信心度</span>
              <NSpace>
                <button
                  v-for="option in confidenceOptions()"
                  :key="option.value"
                  type="button"
                  class="okr-page__conf-option"
                  :class="{ 'okr-page__conf-option--active': formConfidence === option.value }"
                  :style="{ borderColor: formConfidence === option.value ? confidenceColor(option.value) : '' }"
                  @click="formConfidence = option.value"
                >
                  {{ option.label }}
                </button>
              </NSpace>
            </div>
            <p class="okr-page__form-hint">信心度不参与评分，仅用于风险识别与干预触发。</p>

            <div class="okr-page__form-row">
              <span class="okr-page__form-label">进展描述</span>
            </div>
            <NInput v-model:value="formNote" type="textarea" :rows="3" placeholder="本周做了什么？遇到了什么问题？" />

            <NAlert type="info" :bordered="false">
              上次打卡：{{
                lastCheckin
                  ? `${formatDateTime(lastCheckin.createTime)} · ${lastCheckin.currentValue} · ${confidenceText(lastCheckin.confidence)}`
                  : '暂无记录'
              }}
            </NAlert>

            <NSpace justify="end">
              <NButton size="small" @click="formNote = ''">取消</NButton>
              <NButton size="small" type="primary" :disabled="formValue === null" :loading="submitting" @click="submit">
                提交打卡
              </NButton>
            </NSpace>
          </NSpace>
        </template>
        <NEmpty v-else description="本周没有待打卡的 KR" size="small" />
      </SectionCard>
    </div>

    <SectionCard title="本周已打卡记录" :subtitle="`共 ${weekRecords.length} 条`">
      <NDataTable
        size="small"
        :bordered="false"
        :columns="[
          { title: 'KR 名称', key: 'title', minWidth: 200, ellipsis: { tooltip: true } },
          { title: '时间', key: 'createTime', width: 150, render: (r: OkrCheckin) => formatDateTime(r.createTime) },
          { title: '值变化', key: 'delta', width: 100, render: (r: OkrCheckin) => valueDelta(r) },
          { title: '信心度', key: 'confidence', width: 100, render: (r: OkrCheckin) => r.confidence },
          { title: '描述摘要', key: 'progressNote', minWidth: 200, ellipsis: { tooltip: true } }
        ]"
        :data="weekRecords.map((r: OkrCheckin) => ({ ...r, title: krTitle(r.keyResultId) }))"
      />
    </SectionCard>
  </div>
</template>

<!-- 20261010-chenweihua:页面样式外置到同级 styles/，守住单文件 500 行上限 -->
<style scoped src="./styles/index.css"></style>
