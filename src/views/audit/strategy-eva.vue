<script setup lang="ts">
// 20261226：需求追溯 FE-W35-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：战略—预算—投资量化联动（W35-01~09，R3 slide 15、33–42）：EVA 模拟、目标节点限额、投资风险调整、预算预测与目标—预算—投资贯通。
// 依赖：api-grc.ts（/strategy/eva、/objective、/invest/project、/budget/forecast、/forecast/calibrate）；
// 被依赖：导航「战略与投资」。
// 约束：蒙特卡洛结果必须带迭代次数、耗时与区间口径；阈值审批属配置变更，须人工点击；投资调整值由 NPV−风险损失 规则计算。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NInputNumber, NModal, NPopconfirm, NSelect, NSpin } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, fileStamp } from './demo/ext/depth-C06';
import type { InvestCmd } from './demo/grc-store';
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
  { type: 'selection' as const },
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
  },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    fixed: 'right' as const,
    render: (r: InvestProject) =>
      h('div', { class: 'row-ops' }, [
        h(
          NButton,
          { size: 'tiny', text: true, type: 'primary', onClick: () => openInvestEdit(r) },
          { default: () => '编辑' }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeInvest(r.id) },
          {
            default: () => `确认删除投资项目「${r.name}」？（演示内存态）`,
            trigger: () => h(NButton, { size: 'tiny', text: true, type: 'error' }, { default: () => '删除' })
          }
        )
      ])
  }
]);

// ---------------- C06：投资项目 CRUD / EVA 阈值编辑 / 导出 ----------------

const STAGE_OPTIONS = ['决策期', '建设期', '运营期'].map(v => ({ label: v, value: v }));
const RISK_OPTIONS = ['低', '中', '高'].map(v => ({ label: v, value: v }));

interface InvestForm {
  name: string;
  stage: InvestProject['stage'];
  riskLevel: string;
  totalInvest: number | null;
  npv: number | null;
  irr: number | null;
  riskLoss: number | null;
  delayDays: number | null;
  progress: number | null;
  planProgress: number | null;
}

function emptyInvestForm(): InvestForm {
  return {
    name: '',
    stage: '决策期',
    riskLevel: '中',
    totalInvest: null,
    npv: null,
    irr: null,
    riskLoss: 0,
    delayDays: 0,
    progress: 0,
    planProgress: 0
  };
}

const investModal = reactive({ show: false, saving: false, editId: null as string | null, form: emptyInvestForm() });

function openInvestCreate(): void {
  investModal.editId = null;
  investModal.form = emptyInvestForm();
  investModal.show = true;
}

function openInvestEdit(r: InvestProject): void {
  investModal.editId = r.id;
  investModal.form = {
    name: r.name,
    stage: r.stage,
    riskLevel: r.riskLevel,
    totalInvest: r.totalInvest,
    npv: r.npv,
    irr: r.irr,
    riskLoss: r.riskLoss,
    delayDays: r.delayDays,
    progress: r.progress,
    planProgress: r.planProgress
  };
  investModal.show = true;
}

async function submitInvest(): Promise<void> {
  const f = investModal.form;
  if (!f.name.trim()) {
    toastError('项目名称必填');
    return;
  }
  const nums: Array<[string, number | null, number, number]> = [
    ['总投资', f.totalInvest, 0, Number.POSITIVE_INFINITY],
    ['NPV', f.npv, Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY],
    ['IRR', f.irr, -100, 1000],
    ['风险损失', f.riskLoss, 0, Number.POSITIVE_INFINITY],
    ['延误天数', f.delayDays, 0, 100000],
    ['实际进度', f.progress, 0, 100],
    ['计划进度', f.planProgress, 0, 100]
  ];
  for (const [label, v, min, max] of nums) {
    if (v === null || !Number.isFinite(v) || v < min || v > max) {
      toastError(`${label}取值不合法`);
      return;
    }
  }
  const npv = f.npv as number;
  const riskLoss = f.riskLoss as number;
  const cmd: InvestCmd = {
    name: f.name.trim(),
    stage: f.stage,
    riskLevel: f.riskLevel,
    totalInvest: f.totalInvest as number,
    npv,
    irr: f.irr as number,
    riskLoss,
    adjustedValue: Math.round((npv - riskLoss) * 100) / 100,
    delayDays: f.delayDays as number,
    progress: f.progress as number,
    planProgress: f.planProgress as number
  };
  investModal.saving = true;
  try {
    if (investModal.editId) {
      await grcApi.strategy.updateInvest(investModal.editId, cmd);
      toastOk('投资项目已更新，风险调整价值按 NPV−风险损失 重算（演示内存态）');
    } else {
      await grcApi.strategy.createInvest(cmd);
      toastOk('投资项目已新增（演示内存态）');
    }
    investModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    investModal.saving = false;
  }
}

async function removeInvest(id: string): Promise<void> {
  try {
    await grcApi.strategy.removeInvest(id);
    toastOk('投资项目已删除（演示内存态）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// r3：投资项目台账批量勾选删除（仅删选中行，删后清勾）
const checkedInvestKeys = ref<string[]>([]);
function onCheckedInvestKeys(keys: Array<string | number>): void {
  checkedInvestKeys.value = keys.map(String);
}
async function batchRemoveInvest(): Promise<void> {
  const ids = [...checkedInvestKeys.value];
  if (!ids.length) return;
  // 并发删除选中行；allSettled 保证单条失败不影响其余行
  const results = await Promise.allSettled(ids.map(id => grcApi.strategy.removeInvest(id)));
  const failedCount = results.filter(r => r.status === 'rejected').length;
  checkedInvestKeys.value = [];
  await load();
  if (failedCount) toastError(`批量删除完成：成功 ${ids.length - failedCount}/${ids.length} 个，${failedCount} 个失败`);
  else toastOk(`已批量删除 ${ids.length} 个投资项目（演示内存态）`);
}

const thresholdModal = reactive({ show: false, saving: false, name: '', value: null as number | null, suggestion: '' });

function openThresholdEdit(t: EvaRun['thresholds'][number]): void {
  thresholdModal.name = t.name;
  thresholdModal.value = t.value;
  thresholdModal.suggestion = t.suggestion;
  thresholdModal.show = true;
}

async function submitThreshold(): Promise<void> {
  if (thresholdModal.value === null || !Number.isFinite(thresholdModal.value)) {
    toastError('阈值须为数字');
    return;
  }
  thresholdModal.saving = true;
  try {
    await grcApi.strategy.updateThreshold(thresholdModal.name, {
      value: thresholdModal.value,
      suggestion: thresholdModal.suggestion
    });
    toastOk('阈值建议已保存（演示内存态），审批采纳仍需人工点击');
    thresholdModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    thresholdModal.saving = false;
  }
}

function exportCsv(): void {
  if (!invest.value.length) {
    toastError('暂无投资项目可导出');
    return;
  }
  downloadCsv(
    `战略投资组合-${fileStamp()}.csv`,
    [
      '项目',
      '阶段',
      '风险等级',
      '总投资(亿)',
      'NPV(亿)',
      'IRR(%)',
      '风险损失(亿)',
      '风险调整后价值(亿)',
      '实际进度(%)',
      '计划进度(%)',
      '延误(天)'
    ],
    invest.value.map(p => [
      p.name,
      p.stage,
      p.riskLevel,
      p.totalInvest,
      p.npv,
      p.irr,
      p.riskLoss,
      p.adjustedValue,
      p.progress,
      p.planProgress,
      p.delayDays
    ])
  );
  toastOk(`已导出 ${invest.value.length} 个投资项目（CSV，当前全量）`);
}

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
      <NButton size="small" @click="exportCsv">导出投资组合（CSV）</NButton>
      <NButton size="small" type="primary" @click="openInvestCreate">新增投资项目</NButton>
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
                  <NButton size="tiny" secondary @click="openThresholdEdit(t)">编辑阈值</NButton>
                  <NButton
                    v-if="!t.approved"
                    size="tiny"
                    type="primary"
                    :loading="busy === t.name"
                    @click="approve(t.name)"
                  >
                    审批采纳
                  </NButton>
                  <LightTag v-else tone="green" text="已审批采纳" />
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

        <PanelCard title="投资组合（风险调整价值）">
          <template #extra>
            <span class="pc-extra-text">负价值项目 {{ budgetPending }} 个 · 调整值 = NPV − 风险损失</span>
            <NPopconfirm @positive-click="batchRemoveInvest">
              <template #trigger>
                <NButton size="tiny" type="error" ghost :disabled="!checkedInvestKeys.length">
                  批量删除
                  <template v-if="checkedInvestKeys.length">（{{ checkedInvestKeys.length }}）</template>
                </NButton>
              </template>
              确认删除选中的 {{ checkedInvestKeys.length }} 个投资项目？仅删除勾选行，删除后不可恢复（演示内存态）。
            </NPopconfirm>
            <NButton size="tiny" type="primary" secondary @click="openInvestCreate">新增项目</NButton>
          </template>
          <NDataTable
            :columns="investCols"
            :data="invest"
            :bordered="false"
            size="small"
            :max-height="560"
            :row-key="(r: InvestProject) => r.id"
            :checked-row-keys="checkedInvestKeys"
            :scroll-x="1400"
            @update:checked-row-keys="onCheckedInvestKeys"
          >
            <template #empty>
              <NEmpty description="暂无投资项目" size="small">
                <template #extra>
                  <NButton size="small" type="primary" @click="openInvestCreate">新增投资项目</NButton>
                </template>
              </NEmpty>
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

    <NModal
      v-model:show="investModal.show"
      preset="card"
      :title="investModal.editId ? '编辑投资项目' : '新增投资项目'"
      style="width: 720px"
    >
      <div class="c06-grid">
        <div class="f-row span2">
          <label>
            项目名称
            <i>*</i>
          </label>
          <NInput v-model:value="investModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>阶段</label>
          <NSelect v-model:value="investModal.form.stage" size="small" :options="STAGE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="investModal.form.riskLevel" size="small" :options="RISK_OPTIONS" />
        </div>
        <div class="f-row">
          <label>总投资（亿元）</label>
          <NInputNumber
            v-model:value="investModal.form.totalInvest"
            size="small"
            :min="0"
            :step="0.1"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>NPV（亿元）</label>
          <NInputNumber v-model:value="investModal.form.npv" size="small" :step="0.1" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>IRR（%）</label>
          <NInputNumber v-model:value="investModal.form.irr" size="small" :step="0.1" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>风险损失（亿元）</label>
          <NInputNumber
            v-model:value="investModal.form.riskLoss"
            size="small"
            :min="0"
            :step="0.01"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>实际进度（%）</label>
          <NInputNumber
            v-model:value="investModal.form.progress"
            size="small"
            :min="0"
            :max="100"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>计划进度（%）</label>
          <NInputNumber
            v-model:value="investModal.form.planProgress"
            size="small"
            :min="0"
            :max="100"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>延误（天）</label>
          <NInputNumber v-model:value="investModal.form.delayDays" size="small" :min="0" style="width: 100%" />
        </div>
      </div>
      <div class="c06-tip">保存时风险调整后价值自动按 NPV − 风险损失 重算（演示内存态，刷新复位）。</div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="investModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="investModal.saving" @click="submitInvest">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="thresholdModal.show" preset="card" title="编辑 EVA 阈值建议" style="width: 480px">
      <div class="c06-form">
        <div class="f-row">
          <label>阈值名称</label>
          <NInput :value="thresholdModal.name" size="small" disabled />
        </div>
        <div class="f-row">
          <label>
            阈值数值
            <i>*</i>
          </label>
          <NInputNumber v-model:value="thresholdModal.value" size="small" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>建议说明</label>
          <NInput v-model:value="thresholdModal.suggestion" type="textarea" size="small" :rows="3" />
        </div>
        <div class="c06-tip">保存仅更新建议值；采纳仍需在卡片上人工点击「审批采纳」并留痕。</div>
      </div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="thresholdModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="thresholdModal.saving" @click="submitThreshold">保存</NButton>
        </div>
      </template>
    </NModal>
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
.row-ops {
  display: flex;
  align-items: center;
  gap: 4px;
}
.c06-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.c06-grid .f-row,
.c06-form .f-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.c06-grid .f-row.span2 {
  grid-column: span 2;
}
.c06-grid label,
.c06-form label {
  font-size: 12px;
  color: var(--pv-muted);
}
.c06-grid label i,
.c06-form label i {
  color: rgb(var(--error-color));
  font-style: normal;
  margin-left: 2px;
}
.c06-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.c06-tip {
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.c06-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.pc-extra-text {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
