<script setup lang="ts">
/**
 * OKR KR 详情（O6）
 *
 * 20261010-chenweihua（实现范围与两条约束）：
 * - 🔴 关联任务面板只读：任务 100% 完成但 KR 未达标时只出警示，
 *   绝不自动写 currentValue（v3.1 §2 红线）。
 * - 打卡表单与评分定稿已下沉到 CheckinForm / ScoreFinalize，本文件只做编排（守 500 行上限）。
 * 20261104-chenweihua:打卡提交从本地 state 改为真实调 createCheckin 接口，成功后刷新数据。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  createCheckin,
  fetchBlockers,
  fetchCheckins,
  fetchKeyResults,
  fetchScores,
  fetchTaskLinks,
  finalizeScore
} from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatusBadge from '@/views/okr/components/StatusBadge.vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import ProgressRing from '@/views/okr/components/ProgressRing.vue';
import KrWeightBar from '@/views/okr/components/KrWeightBar.vue';
import KrTaskPanel from '@/views/okr/components/KrTaskPanel.vue';
import CheckinForm from '@/views/okr/components/CheckinForm.vue';
import ScoreFinalize from '@/views/okr/components/ScoreFinalize.vue';
import { calcProgress } from '@/views/okr/utils/score';
import { formatDateTime, formatMetricValue } from '@/views/okr/utils/format';
import { notifyError, notifySuccess } from '@/views/okr/utils/notify';
import { METRIC_TYPE_LABEL } from '@/types/api/okr';
import type {
  Confidence,
  MetricType,
  OkrBlocker,
  OkrCheckin,
  OkrKeyResult,
  OkrScore,
  OkrTaskLink
} from '@/types/api/okr';

const route = useRoute();
const router = useRouter();
const store = useOkrStore();

const list = ref<OkrKeyResult[]>([]);
const kr = ref<OkrKeyResult | null>(null);
const checkins = ref<OkrCheckin[]>([]);
const links = ref<OkrTaskLink[]>([]);
const blockers = ref<OkrBlocker[]>([]);
const scores = ref<OkrScore[]>([]);
const loading = ref(true);
const submitting = ref(false);

/** 20261104-chenweihua:评分定稿暂无后端接口，保留本地 state 并标注 TODO */
const finalScore = ref<number | null>(null);
const finalReason = ref('');
const finalizedLocal = ref<Record<string, { score: number; reason: string }>>({});

const krId = computed(() => {
  const raw = route.query.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (typeof id === 'string' && id) return id;
  return list.value[0]?.id ?? '';
});

async function loadKr(): Promise<void> {
  loading.value = true;
  list.value = (await fetchKeyResults()).data;
  kr.value = list.value.find(k => k.id === krId.value) ?? list.value[0] ?? null;
  loading.value = false;
}

async function loadRelations(): Promise<void> {
  const target = kr.value;
  if (!target) return;
  const [checkinRes, linkRes, blockerRes, scoreRes] = await Promise.all([
    fetchCheckins({ cycleId: target.cycleId }),
    fetchTaskLinks(target.id),
    fetchBlockers(),
    fetchScores()
  ]);
  checkins.value = checkinRes.data.filter(c => c.keyResultId === target.id).sort((a, b) => b.week - a.week);
  links.value = linkRes.data;
  blockers.value = blockerRes.data.filter(b => b.keyResultId === target.id);
  scores.value = scoreRes.data.filter(s => s.keyResultId === target.id);
}

/**
 * 挂载即取数，切id 重取关联数据
 * 20261010-chenweihua:用 then 链而非 void 运算符 ——
 * void 表达式在这里没有任何语义价值，只为消警告，反而让「这里有意忽略返回值」变模糊。
 */
loadKr()
  .then(loadRelations)
  .catch(() => undefined);
watch(krId, () => {
  loadRelations().catch(() => undefined);
});

const progress = computed(() =>
  kr.value
    ? calcProgress({
        start: kr.value.startValue,
        target: kr.value.targetValue,
        current: kr.value.currentValue,
        direction: kr.value.direction
      })
    : 0
);

/** 最近一次打卡信心度（数据全部来自接口） */
const timeline = computed<OkrCheckin[]>(() => checkins.value);
const latestCheckin = computed(() => timeline.value[0]);
const latestConfidence = computed<Confidence>(() => latestCheckin.value?.confidence ?? 'MEDIUM');

/** 当前周次：历史最大周次 + 1 */
const currentWeek = computed(() => (checkins.value[0]?.week ?? 0) + 1);

/** 已归档周期只读 */
const readOnly = computed(() => kr.value?.status === 'DONE' && kr.value?.cycleId === 'c2');

/** 20261104-chenweihua:打卡提交改为调 createCheckin 接口，成功后刷新关联数据 */
async function handleCheckin(payload: {
  week: number;
  currentValue: number;
  confidence: Confidence;
  progressNote?: string;
}): Promise<void> {
  if (!kr.value || submitting.value) return;
  submitting.value = true;
  try {
    await createCheckin({
      keyResultId: kr.value.id,
      week: payload.week,
      currentValue: payload.currentValue,
      confidence: payload.confidence,
      progressNote: payload.progressNote
    });
    notifySuccess('打卡已提交');
    await loadRelations();
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

/**
 * 20261104-chenweihua:评分定稿改为调 finalizeScore 接口落库。
 * TODO 后端 OkrScoreFinalizeInput 需要 finalAchievement 字段，前端暂传 'ACHIEVED'，待确认。
 */
async function handleFinalize(payload: { scoreId: string; finalScore: number; finalReason: string }): Promise<void> {
  try {
    await finalizeScore(payload.scoreId, {
      scoreId: payload.scoreId,
      finalScore: payload.finalScore,
      finalAchievement: 'ACHIEVED',
      finalReason: payload.finalReason
    });
    notifySuccess('评分已定稿');
    finalizedLocal.value = {
      ...finalizedLocal.value,
      [payload.scoreId]: { score: payload.finalScore, reason: payload.finalReason }
    };
    await loadRelations();
  } catch (error) {
    notifyError(error);
  }
}

/** 评分卡传入的记录：本地已定稿的优先 */
const displayedScore = computed(() => {
  const target = scores.value[0];
  if (!target) return null;
  const local = finalizedLocal.value[target.id];
  if (!local) return target;
  return { ...target, finalScore: local.score, finalReason: local.reason };
});

function goCheckin(): void {
  router.push('/okr/checkin');
}
</script>

<template>
  <div class="okr-page">
    <SectionCard :loading="loading">
      <div class="okr-kr-detail__head">
        <div class="okr-kr-detail__main">
          <div class="okr-kr-detail__badges">
            <StatusBadge :status="kr?.status ?? 'DRAFT'" />
            <span class="okr-kr-detail__tag">{{ METRIC_TYPE_LABEL[(kr?.metricType ?? 'NUMBER') as MetricType] }}</span>
            <span class="okr-kr-detail__tag">{{ kr?.direction === 'DOWN' ? '越小越好' : '越大越好' }}</span>
          </div>
          <h1 class="okr-kr-detail__title">{{ kr?.title ?? 'KR 详情' }}</h1>
          <div class="okr-kr-detail__metrics">
            <div class="okr-kr-detail__metric">
              <span class="okr-kr-detail__metric-label">基线值</span>
              <span class="okr-kr-detail__metric-value">
                {{ formatMetricValue(kr?.startValue ?? 0, kr?.metricType ?? 'NUMBER') }}
              </span>
            </div>
            <div class="okr-kr-detail__metric">
              <span class="okr-kr-detail__metric-label">目标值</span>
              <span class="okr-kr-detail__metric-value">
                {{ formatMetricValue(kr?.targetValue ?? 0, kr?.metricType ?? 'NUMBER') }}
              </span>
            </div>
            <div class="okr-kr-detail__metric">
              <span class="okr-kr-detail__metric-label">当前值（仅打卡写入）</span>
              <span class="okr-kr-detail__metric-value okr-kr-detail__metric-value--current">
                {{ formatMetricValue(kr?.currentValue ?? 0, kr?.metricType ?? 'NUMBER') }}
              </span>
            </div>
            <ProgressRing :value="progress * 100" :size="72" :stroke-width="7" />
          </div>
          <KrWeightBar
            v-if="kr"
            class="okr-kr-detail__weight"
            :weight="kr.weight"
            :achievement="progress * 100"
            :start-value="kr.startValue"
            :target-value="kr.targetValue"
            :current-value="kr.currentValue"
            :direction="kr.direction"
          />
        </div>
        <div class="okr-kr-detail__side">
          <ConfidenceTag :confidence="latestConfidence" size="medium" />
          <NButton type="primary" :disabled="readOnly" @click="goCheckin">本周打卡</NButton>
        </div>
      </div>
    </SectionCard>

    <SectionCard title="关联任务" subtitle="🔴 任务进度为只读快照，任务完成不会自动写入 KR 指标">
      <KrTaskPanel v-if="kr" :links="links" :kr="kr" :loading="loading" :on-update-metric="goCheckin" />
    </SectionCard>

    <div class="okr-page__grid">
      <SectionCard title="进展时间线" subtitle="倒序展示历史打卡记录">
        <ul class="okr-timeline">
          <li v-for="item in timeline" :key="item.id" class="okr-timeline__item">
            <div class="okr-timeline__head">
              <span class="okr-timeline__week">第 {{ item.week }} 周</span>
              <span class="okr-timeline__time">{{ formatDateTime(item.createTime) }}</span>
              <ConfidenceTag :confidence="item.confidence" size="tiny" :show-hint="false" />
            </div>
            <p class="okr-timeline__value">上报指标值 {{ item.currentValue }}</p>
            <p class="okr-timeline__note">{{ item.progressNote || '（未填写进展描述）' }}</p>
            <span class="okr-timeline__reporter">填报人 {{ item.reporterName }}</span>
          </li>
        </ul>
        <NEmpty v-if="!timeline.length" description="暂无打卡记录" size="small" />
      </SectionCard>

      <SectionCard title="提交本周打卡">
        <CheckinForm
          :last-value="latestCheckin?.currentValue ?? null"
          :week="currentWeek"
          :disabled="readOnly"
          @submit="handleCheckin"
        />
      </SectionCard>
    </div>

    <div class="okr-page__grid">
      <SectionCard title="阻塞项" subtitle="阻塞解决不等于 KR 达成，仍需更新指标值">
        <ul class="okr-blockers">
          <li v-for="item in blockers" :key="item.id" class="okr-blockers__item">
            <StatusBadge :status="item.status" size="tiny" />
            <div class="okr-blockers__main">
              <p class="okr-blockers__desc">{{ item.description }}</p>
              <p class="okr-blockers__meta">
                提出人 {{ item.reporterName }} · {{ formatDateTime(item.createTime) }}
                <em v-if="item.escalated" class="okr-blockers__escalated">已升级</em>
              </p>
              <p v-if="item.impact" class="okr-blockers__impact">影响：{{ item.impact }}</p>
              <p v-if="item.resolveNote" class="okr-blockers__resolve">解决记录：{{ item.resolveNote }}</p>
            </div>
          </li>
        </ul>
        <NEmpty v-if="!blockers.length" description="该 KR 暂无阻塞项" size="small" />
      </SectionCard>

      <SectionCard title="评分" subtitle="两阶段：引擎给建议分，周期末人工确认定稿">
        <ScoreFinalize
          v-model:final-score="finalScore"
          v-model:final-reason="finalReason"
          :score="displayedScore"
          :read-only="readOnly"
          @finalize="handleFinalize"
        />
      </SectionCard>
    </div>
  </div>
</template>

<style scoped>
.okr-page {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  padding: var(--okr-space-page);
  font-family: var(--okr-font-family);
  min-height: 100%;
}

.okr-page__grid {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: var(--okr-space-gap);
  align-items: start;
}

.okr-kr-detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--okr-space-section);
}

.okr-kr-detail__main {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  min-width: 0;
}

.okr-kr-detail__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-field);
}

.okr-kr-detail__tag {
  padding: 2px 8px;
  border-radius: var(--okr-radius-badge);
  background: var(--okr-surface-muted);
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-kr-detail__title {
  margin: 0;
  font-size: var(--okr-font-page-title-size);
  line-height: var(--okr-font-page-title-line);
  font-weight: var(--okr-font-page-title-weight);
  color: var(--okr-text);
}

.okr-kr-detail__metrics {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--okr-space-section);
}

.okr-kr-detail__metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.okr-kr-detail__metric-label {
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-kr-detail__metric-value {
  font-size: 18px;
  font-weight: 600;
  color: var(--okr-text);
  font-variant-numeric: tabular-nums;
}

.okr-kr-detail__metric-value--current {
  color: var(--okr-primary);
}

.okr-kr-detail__weight {
  max-width: 420px;
}

.okr-kr-detail__side {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--okr-space-field);
  flex-shrink: 0;
}

.okr-timeline {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-gap);
  margin: 0;
  padding: 0 0 0 var(--okr-space-gap);
  list-style: none;
  border-left: 1px solid var(--okr-border);
}

.okr-timeline__item {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.okr-timeline__item::before {
  content: '';
  position: absolute;
  left: calc(-1 * var(--okr-space-gap) - 4px);
  top: 6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--okr-primary);
}

.okr-timeline__head {
  display: flex;
  align-items: center;
  gap: var(--okr-space-field);
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-timeline__week {
  font-weight: 600;
  color: var(--okr-text);
}

.okr-timeline__value {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--okr-text-secondary);
  font-variant-numeric: tabular-nums;
}

.okr-timeline__note {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: var(--okr-text-secondary);
}

.okr-timeline__reporter {
  font-size: 11px;
  color: var(--okr-text-tertiary);
}

.okr-blockers {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  margin: 0;
  padding: 0;
  list-style: none;
}

.okr-blockers__item {
  display: flex;
  gap: var(--okr-space-field);
  padding: 12px var(--okr-space-gap);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-control);
}

.okr-blockers__main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.okr-blockers__desc {
  margin: 0;
  font-size: 13px;
  color: var(--okr-text);
}

.okr-blockers__meta,
.okr-blockers__impact,
.okr-blockers__resolve {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-blockers__escalated {
  margin-left: var(--okr-space-field);
  font-style: normal;
  color: var(--okr-danger);
}
</style>
