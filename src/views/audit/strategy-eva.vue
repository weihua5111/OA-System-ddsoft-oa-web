<script setup lang="ts">
// 20261226：需求追溯 FE-W35-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：战略—预算—投资量化联动（W35-01~09，R3 slide 15、33–42）：EVA 模拟、目标节点限额、投资风险调整、预算预测与目标—预算—投资贯通。
// 依赖：api-grc.ts（/strategy/eva、/objective、/invest/project、/budget/forecast、/forecast/calibrate）；
// 被依赖：导航「战略与投资」。
// 约束：蒙特卡洛结果必须带迭代次数、耗时与区间口径；阈值审批属配置变更，须人工点击；投资调整值由 NPV−风险损失 规则计算。
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NSpin } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastOk } from './feedback';
import type { AiAdviceData, BudgetRow, EvaRun, InvestProject, StrategyTarget } from './types-grc';

const loading = ref(false);
const err = ref('');
const eva = ref<EvaRun | null>(null);
const targets = ref<StrategyTarget[]>([]);
const invest = ref<InvestProject[]>([]);
const budget = ref<BudgetRow[]>([]);
const busy = ref('');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [e, t, i, b] = await Promise.all([
      grcApi.strategy.eva(),
      grcApi.strategy.targets(),
      grcApi.strategy.invest(),
      grcApi.strategy.budget()
    ]);
    eva.value = e;
    targets.value = t;
    invest.value = i;
    budget.value = b;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

async function approve(name: string): Promise<void> {
  busy.value = name;
  try {
    await grcApi.strategy.approveThreshold(name);
    toastOk('阈值建议已审批采纳，已写入预算边界（留痕）');
  } catch (e) {
    err.value = errText(e, '阈值审批失败');
  } finally {
    busy.value = '';
  }
}

const evaFactors = computed(() =>
  eva.value ? eva.value.factors.slice().sort((a, b) => b.contributionPct - a.contributionPct) : []
);

const stageTone: Record<InvestProject['stage'], 'info' | 'yellow' | 'green'> = {
  决策期: 'info',
  建设期: 'yellow',
  运营期: 'green'
};

const investCols = computed(() => [
  {
    title: '投资项目',
    key: 'name',
    minWidth: 190,
    render: (r: InvestProject) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, r.name),
        h('span', { class: 'c-sub' }, `风险等级 ${r.riskLevel}`)
      ])
  },
  {
    title: '阶段',
    key: 'stage',
    width: 84,
    render: (r: InvestProject) => h(LightTag, { tone: stageTone[r.stage], text: r.stage })
  },
  {
    title: '总投资(亿)',
    key: 'totalInvest',
    width: 104,
    render: (r: InvestProject) => h('span', { class: 'num' }, r.totalInvest.toFixed(1))
  },
  {
    title: 'NPV(亿)',
    key: 'npv',
    width: 92,
    render: (r: InvestProject) => h('span', { class: 'num' }, r.npv.toFixed(2))
  },
  {
    title: 'IRR(%)',
    key: 'irr',
    width: 84,
    render: (r: InvestProject) => h('span', { class: 'num' }, r.irr.toFixed(1))
  },
  {
    title: '风险损失(亿)',
    key: 'riskLoss',
    width: 108,
    render: (r: InvestProject) =>
      h('span', { class: 'num', style: 'color: rgb(var(--error-color))' }, `-${r.riskLoss.toFixed(2)}`)
  },
  {
    title: '风险调整后价值(亿)',
    key: 'adjustedValue',
    width: 132,
    render: (r: InvestProject) => h('span', { class: 'num' }, r.adjustedValue.toFixed(2))
  },
  {
    title: '进度（实际/计划）',
    key: 'progress',
    width: 180,
    render: (r: InvestProject) =>
      h('div', { class: 'prog-cell' }, [
        h(RiskBar, { value: r.progress, max: 100, tip: `实际 ${r.progress}% / 计划 ${r.planProgress}%` }),
        h('span', { class: 'c-sub' }, `计划 ${r.planProgress}%`)
      ])
  },
  {
    title: '延误(天)',
    key: 'delayDays',
    width: 84,
    render: (r: InvestProject) => h('span', { class: 'num' }, String(r.delayDays))
  }
]);

function hitTone(hit: BudgetRow['hit']): 'red' | 'yellow' | 'green' {
  if (hit === '越界') return 'red';
  if (hit === '临界') return 'yellow';
  return 'green';
}

const LIGHT_TONE: Record<'GREEN' | 'YELLOW' | 'RED', 'green' | 'yellow' | 'red'> = {
  GREEN: 'green',
  YELLOW: 'yellow',
  RED: 'red'
};
const LIGHT_TEXT: Record<'GREEN' | 'YELLOW' | 'RED', string> = { GREEN: '绿灯', YELLOW: '黄灯', RED: '红灯' };
function lightTone(l: 'GREEN' | 'YELLOW' | 'RED'): 'green' | 'yellow' | 'red' {
  return LIGHT_TONE[l];
}
function lightText(l: 'GREEN' | 'YELLOW' | 'RED'): string {
  return LIGHT_TEXT[l];
}

const budgetCols = computed(() => [
  {
    title: '预算指标',
    key: 'indicator',
    minWidth: 180,
    render: (r: BudgetRow) => h('span', { class: 'c-org' }, r.indicator)
  },
  {
    title: '目标值',
    key: 'target',
    width: 100,
    render: (r: BudgetRow) => h('span', { class: 'num' }, String(r.target))
  },
  {
    title: '预测 P50',
    key: 'forecastP50',
    width: 100,
    render: (r: BudgetRow) => h('span', { class: 'num' }, String(r.forecastP50))
  },
  {
    title: '预算边界',
    key: 'boundary',
    width: 130,
    render: (r: BudgetRow) => h('span', { class: 'num' }, `[${r.boundaryMin}, ${r.boundaryMax}]`)
  },
  {
    title: '边界命中',
    key: 'hit',
    width: 96,
    render: (r: BudgetRow) => h(LightTag, { tone: hitTone(r.hit), text: r.hit })
  },
  {
    title: '评估得分',
    key: 'evalScore',
    width: 130,
    render: (r: BudgetRow) => h(RiskBar, { value: r.evalScore })
  },
  { title: '评级', key: 'grade', width: 90 }
]);

// 目标—预算—投资 贯通校验：按序取同名或同序配对，未配置项目的目标标为“待补齐”（配置提示，非错误）
const chain = computed(() =>
  targets.value.map((t, i) => {
    const b = budget.value[i];
    const p = invest.value[i];
    return { target: t, budget: b, project: p, linked: Boolean(b && p) };
  })
);

const advice = computed<AiAdviceData | null>(() => {
  const e = eva.value;
  if (!e) return null;
  const pending = e.thresholds.filter(t => !t.approved);
  const overruns = invest.value.filter(p => p.adjustedValue < 0 || p.delayDays > 30 || p.progress < p.planProgress);
  return {
    title: '战略—预算—投资解读',
    text:
      `EVA 模拟（${e.period}）P50 ${e.p50} / P90 ${e.p90}，区间 ${e.range}，迭代 ${e.iterations} 次，耗时 ${e.costMs} ms；` +
      `阈值建议中 ${pending.length} 项待审批。投资项目 ${invest.value.length} 个，其中 ${overruns.length} 个存在"调整后价值为负 / 延误＞30 天 / 进度落后"风险。` +
      `建议优先审批待定阈值并复核风险投资项目（建议，需人工确认）。`,
    basis: [
      'EVA 分布：蒙特卡洛模拟输出（迭代次数与耗时必须随结果披露）',
      `因子贡献 Top：${evaFactors.value
        .slice(0, 2)
        .map(f => `${f.name} ${f.contributionPct}%`)
        .join('、')}`,
      `目标—预算—投资贯通：${chain.value.filter(c => c.linked).length}/${chain.value.length} 已配对`
    ],
    confidence: 0.83,
    mode: '量化模拟输出 + 模板解读 · 演示口径'
  };
});

const budgetPending = computed(() => investmentNeedingDecision());
function investmentNeedingDecision(): number {
  return invest.value.filter(p => p.adjustedValue < 0).length;
}
</script>

<template>
  <AuditPage
    title="战略—预算—投资量化联动"
    desc="EVA 蒙特卡洛分布 · 目标节点限额 · 投资风险调整价值 · 预算预测与边界命中 · 目标—预算—投资贯通"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice v-if="advice" :advice="advice" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !eva">
      <template v-if="eva">
        <div class="layout3">
          <PanelCard title="EVA 模拟分布" :extra="`${eva.period} · 迭代 ${eva.iterations} 次 / ${eva.costMs} ms`">
            <div class="eva-nums">
              <div class="en">
                <span class="en-k">P50</span>
                <b class="en-v">{{ eva.p50 }}</b>
              </div>
              <div class="en">
                <span class="en-k">P90</span>
                <b class="en-v">{{ eva.p90 }}</b>
              </div>
              <div class="en">
                <span class="en-k">置信区间</span>
                <b class="en-v sm">{{ eva.range }}</b>
              </div>
            </div>
            <div class="sec-h">因子贡献</div>
            <div class="facs">
              <div v-for="f in evaFactors" :key="f.name" class="fac">
                <span class="fac-name">{{ f.name }}</span>
                <span class="fac-track"><i class="fac-fill" :style="{ width: `${f.contributionPct}%` }" /></span>
                <span class="fac-pct">{{ f.contributionPct }}%</span>
                <span class="fac-meta">
                  权重 {{ Math.round(f.weight * 100) }}% · KRI {{ f.kri }} · 阈值 {{ f.threshold }}
                </span>
              </div>
            </div>
            <div class="note">
              口径：结果来自蒙特卡洛模拟（非点估计），每次重跑必须披露迭代次数与耗时；分布用于预算边界设定，不直接写入考核。
            </div>
          </PanelCard>

          <PanelCard title="阈值建议与审批" :extra="`待审批 ${eva.thresholds.filter(t => !t.approved).length} 项`">
            <div class="ths">
              <div v-for="t in eva.thresholds" :key="t.name" class="th">
                <div class="th-main">
                  <b class="th-name">{{ t.name }}</b>
                  <span class="th-val">{{ t.value }} {{ t.unit }}</span>
                  <LightTag :tone="t.approved ? 'green' : 'yellow'" :text="t.approved ? '已采纳' : '待审批'" />
                </div>
                <div class="th-sug">{{ t.suggestion }}</div>
                <div class="th-foot">
                  <NButton
                    v-if="!t.approved"
                    size="tiny"
                    type="primary"
                    :loading="busy === t.name"
                    @click="approve(t.name)"
                  >
                    审批采纳
                  </NButton>
                </div>
              </div>
            </div>
          </PanelCard>
        </div>

        <PanelCard title="战略目标与节点限额" extra="限额按节点（集团/板块/子公司）逐层下达，超限亮灯由规则引擎判定">
          <div class="targets">
            <div v-for="t in targets" :key="t.id" class="target">
              <div class="target-head">
                <b class="target-name">{{ t.name }}</b>
                <span class="target-val">目标：{{ t.target }}</span>
                <span class="target-owner">责任人：{{ t.owner }}</span>
              </div>
              <div class="limits">
                <div class="limit-row limit-head">
                  <span class="lc-node">节点</span>
                  <span class="lc-kpi">关键指标</span>
                  <span class="lc-limit">限额</span>
                  <span class="lc-th">阈值</span>
                  <span class="lc-light">亮灯</span>
                </div>
                <div v-for="l in t.limits" :key="`${l.node}-${l.kpi}`" class="limit-row">
                  <span class="lc-node">{{ l.node }}</span>
                  <span class="lc-kpi">{{ l.kpi }}</span>
                  <span class="lc-limit num">{{ l.limit }}</span>
                  <span class="lc-th num">{{ l.threshold }}</span>
                  <span class="lc-light">
                    <LightTag :tone="lightTone(l.light)" :text="lightText(l.light)" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </PanelCard>

        <PanelCard title="投资组合（风险调整价值）" :extra="`负价值项目 ${budgetPending} 个 · 调整值 = NPV − 风险损失`">
          <NDataTable
            :columns="investCols"
            :data="invest"
            :bordered="false"
            size="small"
            :max-height="560"
            :row-key="(r: InvestProject) => r.id"
            :scroll-x="1280"
          >
            <template #empty>
              <NEmpty description="暂无数据" size="small" />
            </template>
          </NDataTable>
        </PanelCard>

        <PanelCard title="预算预测与边界命中" extra="预测 P50 越出预算边界 → 边界命中标记；评估得分由规则计算">
          <NDataTable
            :columns="budgetCols"
            :data="budget"
            :bordered="false"
            size="small"
            :max-height="560"
            :row-key="(r: BudgetRow) => r.indicator"
            :scroll-x="920"
          >
            <template #empty>
              <NEmpty description="暂无数据" size="small" />
            </template>
          </NDataTable>
        </PanelCard>

        <PanelCard
          title="目标—预算—投资贯通校验"
          extra="对应关系由配置决定；未配对的预算/项目属配置待补齐，不阻断其他业务"
        >
          <div class="chains">
            <div v-for="c in chain" :key="c.target.id" class="chain">
              <div class="chain-item">
                <span class="ci-k">战略目标</span>
                <b class="ci-v">{{ c.target.name }}</b>
              </div>
              <span class="chain-arrow">→</span>
              <div class="chain-item">
                <span class="ci-k">预算指标</span>
                <b class="ci-v">{{ c.budget ? c.budget.indicator : '未配置预算指标' }}</b>
              </div>
              <span class="chain-arrow">→</span>
              <div class="chain-item">
                <span class="ci-k">投资项目</span>
                <b class="ci-v">{{ c.project ? c.project.name : '未配置投资项目' }}</b>
              </div>
              <LightTag :tone="c.linked ? 'green' : 'yellow'" :text="c.linked ? '已贯通' : '待补齐'" />
            </div>
          </div>
        </PanelCard>
      </template>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.layout3 {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261226-chenweihua：两列卡片同高，默认 stretch 让 PanelCard 撑满行高 */
  align-items: stretch;
}
.eva-nums {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.en {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.en + .en {
  padding-left: 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.en-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.en-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.en-v.sm {
  font-size: 16px;
}
.sec-h {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.facs {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fac {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
}
.fac-name {
  flex: 0 0 110px;
  color: var(--pv-text);
}
.fac-track {
  flex: 1 1 120px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.fac-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.7);
}
.fac-pct {
  flex: 0 0 40px;
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.fac-meta {
  flex: 1 0 100%;
  color: var(--pv-muted);
  line-height: 1.5;
}
.note {
  padding-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.ths {
  display: flex;
  flex-direction: column;
}
.th {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.th:last-child {
  border-bottom: 0;
}
.th-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.th-name {
  font-size: 13px;
  color: var(--pv-text);
}
.th-val {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.th-sug {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-text-2);
}
.th-foot {
  display: flex;
  justify-content: flex-end;
}
.th-foot:empty {
  display: none;
}
.targets {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.target {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.target-head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.target-name {
  font-size: 14px;
  color: var(--pv-text);
}
.target-val {
  font-size: 13px;
  color: var(--pv-text-2);
}
.target-owner {
  font-size: 12px;
  color: var(--pv-muted);
}
.limits {
  display: flex;
  flex-direction: column;
}
.limit-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
}
.limit-row:last-child {
  border-bottom: 0;
}
.limit-head {
  color: var(--pv-muted);
  font-size: 12px;
}
.lc-node {
  flex: 0 0 96px;
  color: var(--pv-text-2);
}
.lc-kpi {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--pv-text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.lc-limit {
  flex: 0 0 84px;
  text-align: right;
  color: var(--pv-text);
}
.lc-th {
  flex: 0 0 84px;
  text-align: right;
  color: var(--pv-text);
}
.lc-light {
  flex: 0 0 60px;
  text-align: right;
}
.chains {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.chain {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
}
.chain:last-child {
  border-bottom: 0;
}
.chain-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 140px;
  flex: 1 1 160px;
}
.ci-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.ci-v {
  font-size: 13px;
  color: var(--pv-text);
  word-break: break-all;
}
.chain-arrow {
  color: var(--pv-muted);
}
:deep(.n-data-table) {
  background: var(--pv-surface);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
:deep(.n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--pv-border-soft);
}
:deep(.cell-main) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
:deep(.c-org) {
  overflow: hidden;
  font-size: 13px;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.c-sub) {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.prog-cell) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
@media (max-width: 1280px) {
  .layout3 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
