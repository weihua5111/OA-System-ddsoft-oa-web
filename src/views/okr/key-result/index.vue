<script setup lang="ts">
/**
 * OKR 关键结果管理（O5）
 * 20261010-chenweihua:KR 的信心度不在 KR 表里，而在打卡记录里，
 * 故这里由 fetchCheckins 现算「每个 KR 最近一次打卡的信心度」，不额外造字段。
 */
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { createKeyResult, fetchCheckins, fetchKeyResults, fetchObjectives } from '@/service/api/okr';
import { useOkrStore } from '@/store/modules/okr';
import SectionCard from '@/views/okr/components/SectionCard.vue';
import StatCard from '@/views/okr/components/StatCard.vue';
import KrTable from '@/views/okr/components/KrTable.vue';
import ConfidenceTag from '@/views/okr/components/ConfidenceTag.vue';
import OkrWriteDrawer from '@/views/okr/components/OkrWriteDrawer.vue';
import { useOkrPage } from '@/views/okr/composables/useOkrPage';
import { calcAchievement, calcProgress } from '@/views/okr/utils/score';
import { isRiskConfidence } from '@/views/okr/utils/confidence';
import { formatRatio } from '@/views/okr/utils/format';
import { notifyError, notifySuccess, notifyWarn } from '@/views/okr/utils/notify';
import { KR_TYPE_LABEL, METRIC_TYPE_LABEL } from '@/types/api/okr';
import type {
  Confidence,
  KrType,
  MetricType,
  OkrCheckin,
  OkrKeyResult,
  OkrKeyResultCreateInput
} from '@/types/api/okr';

const router = useRouter();
const store = useOkrStore();

const { data: krs, loading } = useOkrPage(fetchKeyResults);
const { data: checkins } = useOkrPage(fetchCheckins);
const { data: objectives } = useOkrPage(fetchObjectives);

/* ---------- 新建 KR ---------- */

const showCreate = ref(false);
const submitting = ref(false);

/** 只有执行中的目标能挂新 KR：DRAFT 可挂，ACTIVE 可挂，ABANDONED/DONE 已定格不再加指标 */
const attachableObjectives = computed(() =>
  (objectives.value ?? []).filter(o => o.status === 'DRAFT' || o.status === 'ACTIVE')
);

const metricOptions = (Object.keys(METRIC_TYPE_LABEL) as MetricType[]).map(t => ({
  label: METRIC_TYPE_LABEL[t],
  value: t
}));

const krTypeOptions = (Object.keys(KR_TYPE_LABEL) as KrType[]).map(t => ({ label: KR_TYPE_LABEL[t], value: t }));

const form = reactive({
  title: '',
  objectiveId: null as string | null,
  metricType: 'NUMBER' as MetricType,
  krType: 'COMMITTED' as KrType,
  direction: 'UP' as 'UP' | 'DOWN',
  startValue: 0,
  targetValue: 0,
  weight: 0,
  ownerName: '',
  dimensionKey: 'delivery'
});

/**
 * NInputNumber 被清空时 emit 的是 null，而表单字段声明为 number。
 * 🔴 这里统一兜底成 0 而不是把字段改成 number | null：
 * 字段一旦变成可空，下游的 directionHint 比较、payload 构造就都要处理 null，
 * 而 0 恰好是这些数值字段的合法缺省（基线 0、权重 0），语义上也说得通。
 */
function numOrZero(value: number | null): number {
  return value ?? 0;
}

/**
 * 🔴 方向与目标值的组合校验放在前端做，而不是等接口报错：
 * UP 配 target <= start 时达成度分母非正，算出来的达成度是个负数，
 * 页面看起来仍像一个正常数值，不会立刻暴露，但数据已经错了。
 */
const directionHint = computed(() => {
  const { direction, startValue, targetValue } = form;
  if (direction === 'UP' && targetValue <= startValue) return '目标值必须大于基线值';
  if (direction === 'DOWN' && targetValue >= startValue) return '目标值必须小于基线值';
  return '';
});

function openCreate(): void {
  form.title = '';
  form.objectiveId = null;
  form.metricType = 'NUMBER';
  form.krType = 'COMMITTED';
  form.direction = 'UP';
  form.startValue = 0;
  form.targetValue = 0;
  form.weight = 0;
  form.ownerName = '';
  form.dimensionKey = 'delivery';
  showCreate.value = true;
}

async function submitCreate(): Promise<void> {
  if (!form.title.trim() || !form.ownerName.trim() || !form.objectiveId) {
    notifyWarn('请先补全 KR 标题、所属目标与负责人');
    return;
  }
  if (directionHint.value) {
    notifyWarn(directionHint.value);
    return;
  }
  submitting.value = true;
  try {
    const payload: OkrKeyResultCreateInput = {
      title: form.title.trim(),
      objectiveId: form.objectiveId,
      metricType: form.metricType,
      krType: form.krType,
      direction: form.direction,
      startValue: form.startValue,
      targetValue: form.targetValue,
      weight: form.weight,
      ownerId: form.ownerName.trim(),
      ownerName: form.ownerName.trim(),
      dimensionKey: form.dimensionKey
    };
    await createKeyResult(payload);
    showCreate.value = false;
    notifySuccess('KR 已创建');
    // 🔴 必须 bump：不 bump 时新 KR 不会出现在列表，用户看到的就是「提交成功但没反应」
    store.bump();
  } catch (error) {
    notifyError(error);
  } finally {
    submitting.value = false;
  }
}

/** KR ID → 最近一次打卡（按 createTime 倒序取首条） */
const latestCheckin = computed<Record<string, OkrCheckin>>(() => {
  const map: Record<string, OkrCheckin> = {};
  (checkins.value ?? [])
    .slice()
    .sort((a, b) => b.createTime.localeCompare(a.createTime))
    .forEach(item => {
      if (!map[item.keyResultId]) map[item.keyResultId] = item;
    });
  return map;
});

function confidenceOf(kr: OkrKeyResult): Confidence {
  return latestCheckin.value[kr.id]?.confidence ?? 'MEDIUM';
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

const total = computed(() => krs.value?.length ?? 0);
const committedCount = computed(() => (krs.value ?? []).filter(k => k.krType === 'COMMITTED').length);
const exceededCount = computed(
  () => (krs.value ?? []).filter(k => calcAchievement(percent(k) / 100) === 'EXCEEDED').length
);
const riskCount = computed(() => (krs.value ?? []).filter(k => isRiskConfidence(confidenceOf(k))).length);

/** 🔴 任务全完成但 KR 未达标：只看打卡与 KR 本身即可判定（任务维度在 KR 详情页展示） */
const weightSum = computed(() => (krs.value ?? []).reduce((sum, k) => sum + k.weight, 0));

/** 指标类型筛选：走本地 ref，不污染跨页共享的 keyword */
const metricType = ref<MetricType | null>(null);

const visibleKrs = computed(() => {
  const list = krs.value ?? [];
  if (!metricType.value) return list;
  return list.filter(kr => kr.metricType === metricType.value);
});

function goDetail(kr: OkrKeyResult): void {
  router.push({ path: '/okr/key-result/detail', query: { id: kr.id } });
}

function handleSearch(value: string): void {
  store.setKeyword(value);
}
</script>

<template>
  <div class="okr-page">
    <header class="okr-page__header">
      <div>
        <h1 class="okr-page__title">关键结果</h1>
        <p class="okr-page__desc">共 {{ total }} 个 KR · 承诺型 {{ committedCount }} 个 · 权重合计 {{ weightSum }}%</p>
      </div>
      <NSpace>
        <NInput
          class="okr-page__search"
          :value="store.keyword"
          placeholder="搜索 KR 标题"
          clearable
          @update:value="handleSearch"
        />
        <NSelect
          class="okr-page__type"
          :value="metricType"
          clearable
          placeholder="按指标类型筛选"
          :options="
            (Object.keys(METRIC_TYPE_LABEL) as MetricType[]).map(k => ({ label: METRIC_TYPE_LABEL[k], value: k }))
          "
          @update:value="(v: MetricType | null) => (metricType = v)"
        />
        <NButton type="primary" @click="openCreate">+ 新建 KR</NButton>
      </NSpace>
    </header>

    <section class="okr-page__stats">
      <StatCard label="KR 总数" :value="String(total)" />
      <StatCard label="承诺型 KR" :value="String(committedCount)" hint="必须达成，未达成需解释" />
      <StatCard label="已超越 KR" :value="String(exceededCount)" hint="达成度 ≥ 100%" />
      <StatCard label="需关注 KR" :value="String(riskCount)" accent="var(--okr-warning)" hint="信心度低或有风险" />
    </section>

    <SectionCard title="KR 列表" subtitle="信心度取自最近一次打卡，仅用于风险识别，不参与评分" :loading="loading">
      <KrTable :rows="visibleKrs" :on-row-click="goDetail" :show-confidence="true" :confidence-of="confidenceOf" />
    </SectionCard>

    <SectionCard title="信心度分布" subtitle="🔴 信心度不参与评分，仅用于风险识别与干预触发">
      <div class="okr-page__confidences">
        <ConfidenceTag
          v-for="level in ['HIGH', 'MEDIUM', 'LOW', 'AT_RISK'] as Confidence[]"
          :key="level"
          :confidence="level"
          :show-hint="false"
        />
        <span class="okr-page__confidences-text">低信心与有风险共{{ riskCount }} 个，已同步到风险看板</span>
      </div>
      <template #footer>
        <span>
          承诺型 {{ committedCount }} 个 · 挑战型 {{ total - committedCount }} 个（挑战型允许不达成，不惩罚）。
        </span>
      </template>
    </SectionCard>

    <SectionCard title="权重校验" subtitle="同一目标下 KR 权重之和应为 100%">
      <p class="okr-page__weight">
        当前周期 {{ total }} 个 KR 权重合计
        <strong>{{ formatRatio(weightSum, 100) }}</strong>
        （跨目标累加，仅作参考；单目标内的权重和由目标详情页校验）
      </p>
      <p class="okr-page__weight-type">
        类型分布：
        <span v-for="t in ['COMMITTED', 'ASPIRATIONAL'] as KrType[]" :key="t">
          {{ KR_TYPE_LABEL[t] }}
          {{ t === 'COMMITTED' ? committedCount : total - committedCount }} 个 ·
        </span>
      </p>
    </SectionCard>

    <OkrWriteDrawer
      :show="showCreate"
      title="新建 KR"
      :submitting="submitting"
      @update:show="showCreate = $event"
      @submit="submitCreate"
    >
      <NForm label-placement="top" :show-feedback="false">
        <NFormItem label="KR 标题">
          <NInput
            :value="form.title"
            placeholder="一句话可衡量，如「注册漏斗流失率降到 13%」"
            @update:value="form.title = $event"
          />
        </NFormItem>
        <NFormItem label="所属目标">
          <NSelect
            :value="form.objectiveId"
            :options="attachableObjectives.map(o => ({ label: o.title, value: o.id }))"
            placeholder="仅可选执行中的目标"
            @update:value="form.objectiveId = $event"
          />
        </NFormItem>
        <NFormItem label="指标类型">
          <NSelect :value="form.metricType" :options="metricOptions" @update:value="form.metricType = $event" />
        </NFormItem>
        <NFormItem label="KR 类型">
          <NSelect :value="form.krType" :options="krTypeOptions" @update:value="form.krType = $event" />
        </NFormItem>
        <NFormItem label="指标方向">
          <NRadioGroup :value="form.direction" @update:value="form.direction = $event">
            <NRadioButton value="UP">越大越好</NRadioButton>
            <NRadioButton value="DOWN">越小越好</NRadioButton>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="基线值">
          <NInputNumber
            :value="form.startValue"
            class="okr-page__field"
            @update:value="form.startValue = numOrZero($event)"
          />
        </NFormItem>
        <NFormItem label="目标值">
          <NInputNumber
            :value="form.targetValue"
            class="okr-page__field"
            @update:value="form.targetValue = numOrZero($event)"
          />
        </NFormItem>
        <NFormItem v-if="directionHint" label=" ">
          <span class="okr-page__warn">{{ directionHint }}</span>
        </NFormItem>
        <NFormItem label="权重（0-100）">
          <NInputNumber
            :value="form.weight"
            :min="0"
            :max="100"
            :step="5"
            class="okr-page__field"
            @update:value="form.weight = numOrZero($event)"
          />
        </NFormItem>
        <NFormItem label="负责人">
          <NInput :value="form.ownerName" placeholder="唯一负责人" @update:value="form.ownerName = $event" />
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

.okr-page__search {
  width: 240px;
}

.okr-page__type {
  width: 180px;
}

.okr-page__field {
  width: 100%;
}

/* 🔴 方向与目标值组合非法时的就地提示：颜色走语义 token，不硬编码 hex */
.okr-page__warn {
  font-size: 12px;
  color: var(--okr-warning);
}

.okr-page__stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-page__confidences {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--okr-space-gap);
}

.okr-page__confidences-text {
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-page__weight {
  margin: 0;
  font-size: 14px;
  color: var(--okr-text-secondary);
}

.okr-page__weight-type {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
