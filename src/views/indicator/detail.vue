<script setup lang="ts">
/**
 * 指标在线动态监测 — 单指标页（FR-IND-01~13 / FR-DRILL）
 * 依赖：data/service、lamp、components/detail/*
 * 被依赖：路由 /indicator/detail/:id
 * 约束：提示语优先取业务部门手工编辑值（DS.hintOf），没有才按派生值生成，
 *       不得用生成文案覆盖用户已保存的内容。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type {
  AlertResult,
  AlertRule,
  ComposeData,
  ContributionRow,
  DiagnosisCard as Diagnosis,
  IndicatorRow,
  Scene,
  TrendSeries,
  UnitValueRow
} from '@/types/api/indicator';
import ImFreshnessTag from '@/views/indicator/components/ImFreshnessTag.vue';
import ImLamp from '@/views/indicator/components/ImLamp.vue';
import ImPage from '@/views/indicator/components/ImPage.vue';
import ImState from '@/views/indicator/components/ImState.vue';
import AlertUnitsPanel from '@/views/indicator/components/detail/AlertUnitsPanel.vue';
import ComposePanel from '@/views/indicator/components/detail/ComposePanel.vue';
import DetailAnalysis from '@/views/indicator/components/detail/DetailAnalysis.vue';
import DetailStats from '@/views/indicator/components/detail/DetailStats.vue';
import DetailTrend from '@/views/indicator/components/detail/DetailTrend.vue';
import DiagnosisCard from '@/views/indicator/components/detail/DiagnosisCard.vue';
import HintModal from '@/views/indicator/components/detail/HintModal.vue';
import MonitorGauges from '@/views/indicator/components/detail/MonitorGauges.vue';
import RelatedPanel from '@/views/indicator/components/detail/RelatedPanel.vue';
import RootCausePanel from '@/views/indicator/components/detail/RootCausePanel.vue';
import UnitAnalysis from '@/views/indicator/components/detail/UnitAnalysis.vue';
import { diagnose } from './data/analytics';
import { DS } from './data/service';
import type { GrainResult } from './data/service';
import { alertLampOf } from './lamp';
import { useIndicatorStore } from './store';
import { errText, fmtNum } from './utils';

defineOptions({ name: 'IndicatorDetail' });

const route = useRoute();
const router = useRouter();
const store = useIndicatorStore();
const message = useMessage();

const loading = ref(true);
const error = ref('');
const ind = ref<IndicatorRow | null>(null);
const series = ref<TrendSeries | null>(null);
/** 按当前粒度（月/季/年）折算后的趋势序列，供趋势图使用 */
const grainSeries = ref<TrendSeries | null>(null);
const grain = ref<'月' | '季' | '年'>('月');
const compose = ref<ComposeData | null>(null);
const alerts = ref<AlertResult[]>([]);
const rules = ref<AlertRule[]>([]);
const allInds = ref<IndicatorRow[]>([]);
const allScenes = ref<Scene[]>([]);
const units = ref<UnitValueRow[]>([]);
const rootCause = ref<ContributionRow[]>([]);
const anomalies = ref<import('@/types/api/indicator').AnomalyPoint[]>([]);

const drillUnit = ref(store.unitId);
const monthIdx = ref(9);
const detailMode = ref(false);
const showHint = ref(false);
/* DS.hintOf 读的是普通对象、不具响应式，这里镜像一份供界面求值 */
const savedHint = ref('');

/** 取数序号：并发请求只认最后一次，避免旧结果覆盖新结果 */
let reqSeq = 0;
let grainSeq = 0;

const id = computed(() => String(route.params.id ?? ''));
const d = computed(() => ind.value?.derive);
/** 四态判定：数据齐了才渲染正文，否则走加载 / 出错 / 空 */
const ready = computed(() => Boolean(ind.value && series.value && compose.value && d.value));
const level = computed(() => alertLampOf(alerts.value, id.value));
/** 20261116-chenweihua：页面标题前置指标名称，形成「营业收入 · 单指标监测」的层级 */
const pageTitle = computed(() => (ind.value ? `${ind.value.name} · 单指标监测` : '单指标监测'));
const ruleName = computed(() => rules.value[0]?.templateName ?? '未配置');
const favorite = computed(() => store.isFavorite(id.value));
const edited = computed(() => Boolean(savedHint.value));

const monthPlan = computed(() => {
  if (!ind.value || !series.value) return 0;
  return ind.value.kind === 'rate' ? ind.value.target : (series.value.plan[monthIdx.value] ?? 0);
});

/* 当月值取 month.thisYear；series.cum 是逐月累计，拿来当当月值会把评分算高 */
const curVal = computed(() => {
  const row = ind.value;
  if (!row || !d.value) return 0;
  return row.month.thisYear[monthIdx.value] ?? d.value.cur;
});

const monthDev = computed(() => (monthPlan.value ? ((curVal.value - monthPlan.value) / monthPlan.value) * 100 : 0));

const mScore = computed(() => 100 + monthDev.value * (ind.value?.dir ?? 1));

const qScore = computed(() => {
  const row = ind.value;
  const s = series.value;
  if (!row || !s) return 100;
  const from = Math.max(0, monthIdx.value - 2);
  let sum = 0;
  let plan = 0;
  for (let i = from; i <= monthIdx.value; i += 1) {
    sum += row.month.thisYear[i] ?? 0;
    plan += row.kind === 'rate' ? row.target : (s.plan[i] ?? 0);
  }
  const avg = sum / Math.min(3, monthIdx.value + 1);
  return 100 + (plan ? ((avg - plan) / plan) * 100 : 0) * row.dir;
});

const hintText = computed(() => {
  if (savedHint.value) return savedHint.value;
  if (!ind.value || !d.value) return '';
  const dirWord = d.value.yoy >= 0 ? '上升' : '下降';
  const planWord = monthDev.value * ind.value.dir >= 0 ? '优于' : '偏离';
  const pp = ind.value.kind === 'rate' ? ' 个百分点' : '%';
  return (
    `截至 2026 年 ${monthIdx.value + 1} 月，${ind.value.name}本年累计 ${fmtNum(d.value.cum, ind.value.precision)} ${ind.value.unit}` +
    `，同比${dirWord} ${fmtNum(Math.abs(d.value.yoy))}${pp}。` +
    `${planWord}月度计划 ${fmtNum(Math.abs(monthDev.value))}%，完成年度计划 ${fmtNum(d.value.yearRate, 1)}%。`
  );
});

const related = computed(() => {
  if (!ind.value) return [];
  const same = allInds.value.filter(x => x.id !== id.value && x.domain === ind.value?.domain);
  const rest = allInds.value.filter(x => x.id !== id.value && !same.includes(x));
  return [...same, ...rest].slice(0, 3);
});

const relScenes = computed(() => allScenes.value.filter(sc => sc.domain === ind.value?.domain && sc.perm).slice(0, 3));

/** 智能诊断：偏离 → 主因 → 建议，全部来自可解释规则 */
const diagnosis = computed<Diagnosis | null>(() => {
  const row = ind.value;
  if (!row) return null;
  const streak = alerts.value
    .filter(a => a.level === 'warn' || a.level === 'watch')
    .reduce((m, a) => Math.max(m, a.streak), 0);
  return diagnose({
    name: row.name,
    unit: row.unit,
    value: d.value?.cum ?? 0,
    plan: row.target,
    yoy: d.value?.yoy,
    streak,
    anomalies: anomalies.value,
    contrib: rootCause.value,
    kind: row.kind
  });
});

const unitOptions = computed(() => {
  const base = [
    { label: '集团总部', value: 'HQ' },
    ...(store.orgs[0]?.children ?? []).map(o => ({ label: o.name, value: o.id }))
  ];
  if (!base.some(o => o.value === drillUnit.value)) {
    const cur = store.flatOrgs.find(o => o.id === drillUnit.value);
    if (cur) base.push({ label: cur.name, value: cur.id });
  }
  return base;
});

const drillOrg = computed(() => store.flatOrgs.find(o => o.id === drillUnit.value));
const monthLabel = computed(() => `2026-${String(monthIdx.value + 1).padStart(2, '0')}`);
const monthValue = computed(() => new Date(2026, monthIdx.value, 1).getTime());

/** 数据只覆盖 2026-01~2026-10，其余月份禁选，避免选到空序列 */
function disabledMonth(ts: number) {
  const dt = new Date(ts);
  return dt.getFullYear() !== 2026 || dt.getMonth() > 9;
}

function setMonth(ts: number | null) {
  if (ts === null) return;
  monthIdx.value = Math.min(9, Math.max(0, new Date(ts).getMonth()));
}

function setUnit(value: string) {
  drillUnit.value = value;
  loadUnits();
}

function shiftMonth(delta: number) {
  monthIdx.value = Math.min(9, Math.max(0, monthIdx.value + delta));
}

function drillDown(unitId: string) {
  drillUnit.value = unitId;
  loadUnits();
}

function drillUp() {
  const cur = drillOrg.value;
  let next = 'HQ';
  if (cur?.level === 3) {
    const parent = (store.orgs[0]?.children ?? []).find(sec => (sec.children ?? []).some(c => c.id === cur.id));
    if (parent) next = parent.id;
  }
  drillUnit.value = next;
  loadUnits();
}

function goBack() {
  router.back();
}

function toggleDetail() {
  detailMode.value = !detailMode.value;
}

async function toggleFavorite() {
  await store.toggleFavorite(id.value);
  message.success(favorite.value ? '已加入我的关注' : '已取消关注');
}

function refreshHint() {
  savedHint.value = DS.hintOf(id.value);
}

function openHint() {
  showHint.value = true;
}

function onHintSaved() {
  refreshHint();
}

function openIndicator(target: string) {
  router.push(`/indicator/detail/${target}`);
}

function openScene(target: string) {
  router.push(`/indicator/scene?id=${target}`);
}

async function loadUnits() {
  try {
    units.value = await DS.get('indicatorUnits', { id: id.value, unitId: drillUnit.value });
  } catch (err) {
    message.error(`单位明细加载失败：${errText(err)}`);
  }
}

/** 粒度折叠结果 → 趋势图要的 TrendSeries */
function toTrendSeries(g: GrainResult, row: IndicatorRow): TrendSeries {
  return {
    labels: g.labels,
    lastYear: g.lastYear,
    cum: g.cum,
    plan: g.plan,
    yoy: g.yoy,
    unit: row.unit,
    kind: row.kind,
    period: `${row.cycle}指标`,
    forecast: g.forecast,
    anomalies: g.anomalies,
    lastCum: g.lastCum
  };
}

async function load() {
  if (!id.value) return;
  loading.value = true;
  error.value = '';
  // 请求序号：切指标 / 切粒度 / 刷新并发时只认最后一次结果
  reqSeq += 1;
  const seq = reqSeq;
  try {
    if (!store.orgs.length) await store.loadOrgs();
    const [det, ser, cmp, al, ru, all, scs, un, gr, cause] = await Promise.all([
      DS.get('indicatorDetail', { id: id.value }),
      DS.get('indicatorSeries', { id: id.value }),
      DS.get('indicatorCompose', { id: id.value }),
      DS.get('alertResults', { indicatorId: id.value }),
      DS.get('alertRules', { indicatorId: id.value }),
      // 相关指标只需一份候选集，限制条数避免把整库拉回前端
      DS.get('indicators', { page: 1, pageSize: 200 }),
      DS.get('scenes'),
      DS.get('indicatorUnits', { id: id.value, unitId: drillUnit.value }),
      DS.get('indicatorGrain', { id: id.value, grain: grain.value }),
      DS.get('rootCause', { id: id.value })
    ]);
    if (seq !== reqSeq) return;
    ind.value = det;
    anomalies.value = gr.anomalies;
    series.value = { ...ser, forecast: gr.forecast, anomalies: gr.anomalies };
    grainSeries.value = toTrendSeries(gr, det);
    compose.value = cmp;
    alerts.value = al.list;
    rules.value = ru.list;
    allInds.value = all.list;
    allScenes.value = scs;
    units.value = un;
    rootCause.value = cause;
    refreshHint();
  } catch (err) {
    if (seq !== reqSeq) return;
    error.value = errText(err);
  } finally {
    if (seq === reqSeq) {
      loading.value = false;
      store.touch();
    }
  }
}

/** 切换粒度：只重取折叠序列，不动页面其它部分 */
async function loadGrain() {
  if (!id.value || !ind.value) return;
  grainSeq += 1;
  const seq = grainSeq;
  try {
    const gr = await DS.get('indicatorGrain', { id: id.value, grain: grain.value });
    if (seq !== grainSeq) return;
    grainSeries.value = toTrendSeries(gr, ind.value);
    anomalies.value = gr.anomalies;
  } catch (err) {
    if (seq !== grainSeq) return;
    error.value = errText(err);
  }
}

onMounted(load);
watch(id, load);
watch(grain, loadGrain);
watch(() => store.version, load);
watch(
  () => store.unitId,
  value => {
    drillUnit.value = value;
  }
);
</script>

<template>
  <ImPage :title="pageTitle" :subtitle="ind ? `${ind.domain} · ${ind.dept}` : '指标详情'">
    <!-- v-if 直接写全判据：vue-tsc 依赖它把 ind/series/compose 收窄为非空，改成 ready 计算属性会丢收窄 -->
    <div v-if="ind && series && compose && d" class="im-detail">
      <NAlert type="info" :bordered="false" class="im-detail__hint">
        <div class="im-detail__hint-row">
          <span class="im-detail__hint-text">{{ hintText }}</span>
          <ImFreshnessTag :updated-at="ind.dataUpdatedAt" :cycle="ind.cycle" />
          <NTag v-if="edited" size="small" type="warning" :bordered="false">已手工编辑</NTag>
          <NButton text type="primary" size="small" @click="openHint">编辑</NButton>
        </div>
      </NAlert>

      <!-- 20261116-chenweihua：智能诊断移到「营业收入」主卡右侧，两者同处一行 -->
      <div class="im-detail__row im-detail__row--2-1">
        <NCard size="small" :bordered="false">
          <template #header>
            <div class="im-detail__head">
              <div class="im-detail__title">
                <span class="im-detail__name">{{ ind.name }}</span>
                <ImLamp :level="level" />
                <NTag size="small" type="info" :bordered="false">{{ ind.unit }}</NTag>
                <NTag size="small" :bordered="false">{{ ind.cycle }}指标</NTag>
                <NTag size="small" :bordered="false">{{ ind.source }}</NTag>
                <NTag size="small" :bordered="false">{{ ind.dept }}</NTag>
              </div>
              <!-- 20261116-chenweihua：指标编码/口径/统计时间由正文移到标题行，紧跟在标题与标签之后 -->
              <div class="im-detail__meta">
                <span>
                  指标编码
                  <b class="im-detail__num">{{ ind.code }}</b>
                </span>
                <NDivider vertical />
                <span>口径：默认口径</span>
                <NDivider vertical />
                <span>统计时间 {{ monthLabel }}</span>
              </div>
              <!-- 20261115-chenweihua：单位/统计时间/上期下期移到标题行，紧跟在标题与标签右侧 -->
              <div class="im-detail__controls">
                <NButton size="small" @click="goBack">← 返回</NButton>
                <span class="im-detail__label">单位</span>
                <NSelect
                  :value="drillUnit"
                  :options="unitOptions"
                  size="small"
                  class="im-detail__unit"
                  @update:value="setUnit"
                />
                <span class="im-detail__label">统计时间</span>
                <NDatePicker
                  :value="monthValue"
                  type="month"
                  size="small"
                  :is-date-disabled="disabledMonth"
                  class="im-detail__month"
                  @update:value="setMonth"
                />
                <NButton size="small" :disabled="monthIdx === 0" @click="shiftMonth(-1)">上期</NButton>
                <NButton size="small" :disabled="monthIdx === 9" @click="shiftMonth(1)">下期</NButton>
                <template v-if="drillUnit !== 'HQ'">
                  <span class="im-detail__drill">穿透：{{ drillOrg?.name ?? drillUnit }}</span>
                  <NButton text type="primary" size="small" @click="drillUp">返回上级</NButton>
                </template>
              </div>
            </div>
          </template>
          <template #header-extra>
            <div class="im-detail__actions">
              <NButton size="small" :type="favorite ? 'primary' : 'default'" @click="toggleFavorite">
                {{ favorite ? '★ 已关注' : '☆ 关注' }}
              </NButton>
              <NButton size="small" type="primary" @click="toggleDetail">
                {{ detailMode ? '返回监测首页' : '二级详情页' }}
              </NButton>
            </div>
          </template>

          <DetailStats
            :ind="ind"
            :month-idx="monthIdx"
            :cur-val="curVal"
            :month-plan="monthPlan"
            :month-dev="monthDev"
          />
        </NCard>

        <DiagnosisCard :card="diagnosis" />
      </div>

      <DetailAnalysis v-if="detailMode" :ind="ind" :series="series" :compose="compose" :units="units" :level="level" />

      <template v-else>
        <div class="im-detail__row im-detail__row--2-1">
          <MonitorGauges
            :month-idx="monthIdx"
            :m-score="mScore"
            :q-score="qScore"
            :year-rate="d.yearRate"
            :rule-name="ruleName"
          />
          <ComposePanel :compose="compose" :unit="ind.unit" :precision="ind.precision" />
        </div>

        <!-- 20261116-chenweihua：趋势分析与根因贡献同处一行，左右各占一半宽度 -->
        <div class="im-detail__row im-detail__row--1-1">
          <DetailTrend :series="grainSeries" :grain="grain" @update:grain="grain = $event" />

          <RootCausePanel :rows="rootCause" :unit="ind.unit" :precision="ind.precision" :kind="ind.kind" />
        </div>

        <div class="im-detail__row im-detail__row--2-1">
          <UnitAnalysis :units="units" :kind="ind.kind" :precision="ind.precision" :dir="ind.dir" @drill="drillDown" />
          <AlertUnitsPanel :units="units" :dir="ind.dir" :kind="ind.kind" />
        </div>

        <RelatedPanel :related="related" :scenes="relScenes" @open-indicator="openIndicator" @open-scene="openScene" />
      </template>
    </div>

    <ImState v-if="loading && !ready" status="loading" :rows="8" />
    <ImState
      v-else-if="error && !ready"
      status="error"
      text="指标详情加载失败"
      :hint="`${error}。可点击右上角「刷新」重试，或返回指标监测列表。`"
      class="im-detail__empty"
    />
    <ImState
      v-else-if="!ready"
      status="empty"
      text="未找到该指标"
      hint="请从指标监测列表重新进入，或确认指标是否已被停用"
      class="im-detail__empty"
    />

    <HintModal
      :show="showHint"
      :indicator-id="id"
      :initial-text="hintText"
      @update:show="showHint = $event"
      @saved="onHintSaved"
    />
  </ImPage>
</template>

<style scoped>
.im-detail {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-detail__hint-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 8px;
}

.im-detail__hint-text {
  flex: 1 1 auto;
  font-size: 13px;
  line-height: 1.7;
}

/* 20261115-chenweihua：标题与操作控件同处卡片头部，空间不足时整块换行，不压缩控件宽度 */
.im-detail__head {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  width: 100%;
}

.im-detail__title {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.im-detail__name {
  font-size: 16px;
  font-weight: 600;
  color: rgb(var(--base-text-color));
}

.im-detail__actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}

.im-detail__meta {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.6);
}

.im-detail__num {
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-detail__controls {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.im-detail__label {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-detail__unit {
  width: 140px;
}

.im-detail__month {
  width: 120px;
}

.im-detail__drill {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-detail__row {
  display: grid;
  gap: 12px;
}

.im-detail__row--2-1 {
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
}

/* 20261116-chenweihua：趋势分析与根因贡献左右等宽并排 */
.im-detail__row--1-1 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.im-detail__empty {
  padding: 48px 0;
}

@media (width <= 1200px) {
  .im-detail__row--2-1,
  .im-detail__row--1-1 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
