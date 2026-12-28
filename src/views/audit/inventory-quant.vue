<script setup lang="ts">
// 20261226：需求追溯 FE-W34-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：库存风险量化（W34-06~08，R3 slide 25–30）：需求预测（P50/P90）+ 风险指数 + 因子归因 + 情景模拟。
// 依赖：api-grc.ts（/inventory2/forecast）；被依赖：导航「生态与量化」。
// 约束：预测值/风险指数/归因贡献由量化服务输出（必须带 MAPE 口径）；页面不做再拟合，只做可视化；情景结果为建议态。
import { computed, onMounted, reactive, ref } from 'vue';
import { NButton, NInput, NInputNumber, NModal, NPopconfirm, NSpin } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, fileStamp } from './demo/ext/depth-C06';
import type { AiAdviceData, InventoryData } from './types-grc';

const loading = ref(false);
const err = ref('');
const data = ref<InventoryData | null>(null);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    data.value = await grcApi.inventory.detail();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const maxBar = computed(() => {
  const f = data.value?.forecast || [];
  return Math.max(1, ...f.map(x => Math.max(x.p50, x.p90)));
});

const latest = computed(() => {
  const f = data.value?.forecast || [];
  return f.length ? f[f.length - 1] : null;
});

const avgRisk = computed(() => {
  const f = data.value?.forecast || [];
  return f.length ? Math.round(f.reduce((s, x) => s + x.riskIndex, 0) / f.length) : 0;
});

const topFactors = computed(() =>
  data.value ? data.value.factors.slice().sort((a, b) => b.contributionPct - a.contributionPct) : []
);

const DIM_TONE: Record<InventoryData['factors'][number]['dim'], 'info' | 'yellow' | 'neutral'> = {
  时间: 'info',
  用量: 'yellow',
  管理: 'neutral'
};
function dimTone(d: InventoryData['factors'][number]['dim']): 'info' | 'yellow' | 'neutral' {
  return DIM_TONE[d];
}
function deltaTone(pct: number): 'red' | 'yellow' | 'green' {
  if (pct > 20) return 'red';
  if (pct > 5) return 'yellow';
  return 'green';
}

const advice = computed<AiAdviceData | null>(() => {
  const d = data.value;
  if (!d || !latest.value) return null;
  const top = topFactors.value[0];
  const worst = d.scenario.slice().sort((a, b) => b.deltaPct - a.deltaPct)[0];
  return {
    title: '库存风险量化解读',
    text: `模型 MAPE 为 ${d.mape}%，下一期需求 P50 ${latest.value.p50} / P90 ${latest.value.p90}，风险指数 ${latest.value.riskIndex}（均值 ${avgRisk.value}）。${
      top ? `归因贡献最高因子为「${top.name}」（${top.contributionPct}%），` : ''
    }${
      worst ? `最不利情景「${worst.name}」使风险敞口变化 ${worst.deltaPct}%。` : '暂未维护情景模拟。'
    }建议结合安全库存目标区间复核该因子对应采购策略（建议，需人工确认）。`,
    basis: [
      '需求预测：时序模型（P50/P90 分位），精度以 MAPE 衡量并随结果展示',
      '因子归因：时间/用量/管理三维度贡献度之和为 100%（四舍五入误差 ±1%）',
      '情景模拟为假设分析，不写入业务台账'
    ],
    confidence: Math.max(0.6, Math.min(0.95, 1 - d.mape / 100)),
    mode: '量化模型输出 + 模板解读 · 演示口径'
  };
});

// ---------------- C06：情景新增 / 删除 / 导出 ----------------

const scenarioModal = reactive({
  show: false,
  saving: false,
  form: { name: '', baseline: null as number | null, shocked: null as number | null }
});

function openScenarioCreate(): void {
  scenarioModal.form = { name: '', baseline: null, shocked: null };
  scenarioModal.show = true;
}

async function submitScenario(): Promise<void> {
  const f = scenarioModal.form;
  if (!f.name.trim()) {
    toastError('请填写情景名称');
    return;
  }
  if (f.baseline === null || f.baseline <= 0 || f.shocked === null || f.shocked < 0) {
    toastError('基准库存须大于 0，冲击后库存须不小于 0');
    return;
  }
  scenarioModal.saving = true;
  try {
    await grcApi.inventory.addScenario({ name: f.name.trim(), baseline: f.baseline, shocked: f.shocked });
    toastOk('情景已加入模拟列表，敞口变化率自动计算（演示内存态）');
    scenarioModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    scenarioModal.saving = false;
  }
}

async function removeScenario(index: number): Promise<void> {
  try {
    await grcApi.inventory.removeScenario(index);
    toastOk('情景已删除（演示内存态）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  const d = data.value;
  if (!d) {
    toastError('数据尚未加载完成');
    return;
  }
  const rows: Array<Array<string | number>> = [];
  rows.push(['# 需求预测（月度）']);
  rows.push(['月份', 'P50', 'P90', '风险指数']);
  d.forecast.forEach(m => rows.push([m.month, m.p50, m.p90, m.riskIndex]));
  rows.push([]);
  rows.push(['# 因子归因']);
  rows.push(['因子', '维度', '阶段', '取值', '敏感度', '贡献度(%)', '目标下限', '目标上限']);
  d.factors.forEach(f =>
    rows.push([f.name, f.dim, f.stage, f.value, f.sensitivity, f.contributionPct, f.targetMin, f.targetMax])
  );
  rows.push([]);
  rows.push(['# 情景模拟']);
  rows.push(['情景', '基准', '冲击后', '变化率(%)']);
  d.scenario.forEach(s => rows.push([s.name, s.baseline, s.shocked, s.deltaPct]));
  downloadCsv(`库存风险量化-${fileStamp()}.csv`, ['区块/字段', '列2', '列3', '列4', '列5', '列6', '列7', '列8'], rows);
  toastOk('已导出预测、归因与情景全量数据（CSV）');
}
</script>

<template>
  <AuditPage
    title="库存风险量化"
    desc="需求预测（P50/P90）· 风险指数 · 因子归因（时间/用量/管理）· 情景模拟（假设分析）"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice v-if="advice" :advice="advice" />
    <template #actions>
      <NButton size="small" @click="exportCsv">导出量化结果（CSV）</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !data">
      <template v-if="data && latest">
        <div class="kpis">
          <div class="kpi">
            <span class="kpi-k">预测精度 MAPE</span>
            <b class="kpi-v">{{ data.mape }}%</b>
            <span class="kpi-s">MAPE＜15% 可用 · 15–25% 谨慎 · ＞25% 仅供参考</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">下期需求预测（P50 / P90）</span>
            <b class="kpi-v">{{ latest.p50 }} / {{ latest.p90 }}</b>
            <span class="kpi-s">{{ latest.month }} · 分位预测</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">风险指数（当期 / 均值）</span>
            <b class="kpi-v">{{ latest.riskIndex }} / {{ avgRisk }}</b>
            <span class="kpi-s">≥60 关注 · ≥80 预警</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">归因因子数</span>
            <b class="kpi-v">{{ data.factors.length }}</b>
            <span class="kpi-s">贡献度合计 100%</span>
          </div>
        </div>

        <PanelCard title="需求预测与风险指数（月度）" extra="蓝柱 = P50，黄柱 = P90；右侧数值为当月风险指数（0–100）">
          <div class="chart">
            <div v-for="m in data.forecast" :key="m.month" class="month">
              <div class="bars">
                <span
                  class="bar b50"
                  :style="{ height: `${Math.round((m.p50 / maxBar) * 100)}%` }"
                  :title="`P50 ${m.p50}`"
                />
                <span
                  class="bar b90"
                  :style="{ height: `${Math.round((m.p90 / maxBar) * 100)}%` }"
                  :title="`P90 ${m.p90}`"
                />
              </div>
              <div class="m-val">{{ m.p50 }} / {{ m.p90 }}</div>
              <div class="m-risk">
                <RiskBar :value="m.riskIndex" />
              </div>
              <div class="m-name">{{ m.month }}</div>
            </div>
          </div>
        </PanelCard>

        <div class="layout">
          <PanelCard title="因子归因" extra="贡献度 = 因子对风险敞口的方差贡献（Shapley 近似）">
            <div class="factors">
              <div v-for="f in topFactors" :key="f.id" class="fac">
                <div class="fac-head">
                  <b class="fac-name">{{ f.name }}</b>
                  <LightTag :tone="dimTone(f.dim)" :text="f.dim" />
                  <span class="fac-stage">{{ f.stage }}</span>
                  <span class="fac-val">取值 {{ f.value }} · 敏感度 {{ f.sensitivity }}</span>
                </div>
                <div class="fac-bar">
                  <span class="fac-track"><i class="fac-fill" :style="{ width: `${f.contributionPct}%` }" /></span>
                  <b class="fac-pct">{{ f.contributionPct }}%</b>
                </div>
                <div class="fac-target">安全库存目标区间：{{ f.targetMin }} ~ {{ f.targetMax }}</div>
              </div>
            </div>
          </PanelCard>

          <PanelCard title="情景模拟" extra="假设分析：不写入业务台账，可另存为评估底稿">
            <template #extra>
              <NButton size="tiny" type="primary" secondary @click="openScenarioCreate">新增情景</NButton>
            </template>
            <div class="scens">
              <div v-for="(s, idx) in data.scenario" :key="`${s.name}-${idx}`" class="scen">
                <div class="scen-head">
                  <span class="scen-name">{{ s.name }}</span>
                  <NPopconfirm @positive-click="removeScenario(idx)">
                    <template #trigger>
                      <NButton size="tiny" text type="error">删除</NButton>
                    </template>
                    确认删除情景「{{ s.name }}」？（演示内存态）
                  </NPopconfirm>
                </div>
                <div class="scen-row">
                  <span class="scen-k">基准</span>
                  <b class="scen-v num">{{ s.baseline }}</b>
                  <span class="scen-arrow">→</span>
                  <span class="scen-k">冲击后</span>
                  <b class="scen-v num">{{ s.shocked }}</b>
                  <LightTag :tone="deltaTone(s.deltaPct)" :text="`${s.deltaPct > 0 ? '+' : ''}${s.deltaPct}%`" />
                </div>
              </div>
              <div v-if="!data.scenario.length" class="empty">暂无情景，点击「新增情景」做假设分析</div>
            </div>
          </PanelCard>
        </div>
      </template>
    </NSpin>

    <NModal v-model:show="scenarioModal.show" preset="card" title="新增库存情景模拟" style="width: 460px">
      <div class="c06-form">
        <div class="f-row">
          <label>
            情景名称
            <i>*</i>
          </label>
          <NInput v-model:value="scenarioModal.form.name" size="small" placeholder="如：供应商断供 30 天" />
        </div>
        <div class="f-row">
          <label>
            基准库存（件/万元）
            <i>*</i>
          </label>
          <NInputNumber v-model:value="scenarioModal.form.baseline" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>
            冲击后库存
            <i>*</i>
          </label>
          <NInputNumber v-model:value="scenarioModal.form.shocked" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="c06-tip">
          变化率 =（冲击后 − 基准）/ 基准 × 100%，保存后自动计算并参与 AI 解读；仅前端演示内存态，刷新复位。
        </div>
      </div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="scenarioModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="scenarioModal.saving" @click="submitScenario">
            保存并模拟
          </NButton>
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
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi-k {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-s {
  font-size: 12px;
  color: var(--pv-muted);
}
.chart {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
  align-items: end;
}
.month {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bars {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 140px;
  padding-top: 6px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.bar {
  display: block;
  width: 22px;
  border-radius: 2px 2px 0 0;
  transition: height 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.b50 {
  background: rgb(var(--primary-color) / 0.7);
}
.b90 {
  background: rgb(var(--warning-color) / 0.7);
}
.m-val {
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.m-risk {
  width: 100%;
  min-width: 0;
}
.m-name {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.factors {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.fac {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.fac-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.fac-name {
  font-size: 13px;
  color: var(--pv-text);
}
.fac-stage {
  font-size: 12px;
  color: var(--pv-muted);
}
.fac-val {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.fac-bar {
  display: flex;
  align-items: center;
  gap: 10px;
}
.fac-track {
  flex: 1 1 auto;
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
  transition: width 0.2s ease;
}
.fac-pct {
  flex: 0 0 40px;
  text-align: right;
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.fac-target {
  font-size: 12px;
  color: var(--pv-muted);
}
.scens {
  display: flex;
  flex-direction: column;
}
.scen {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.scen:last-child {
  border-bottom: 0;
}
.scen-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text);
}
.scen-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
}
.scen-k {
  color: var(--pv-muted);
}
.scen-v {
  color: var(--pv-text);
  font-weight: 600;
}
.scen-arrow {
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
}
.scen-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.empty {
  padding: 20px 12px;
  text-align: center;
  font-size: 12px;
  color: var(--pv-muted);
}
.c06-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.c06-form .f-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.c06-form label {
  font-size: 12px;
  color: var(--pv-muted);
}
.c06-form label i {
  color: rgb(var(--error-color));
  font-style: normal;
  margin-left: 2px;
}
.c06-tip {
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.c06-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 1200px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 900px) {
  .chart {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
