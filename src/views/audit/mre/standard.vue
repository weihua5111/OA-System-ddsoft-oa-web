<script setup lang="ts">
// 20261225-chenweihua：FE-W39-03 分级标准与舆情评估。
// 分级标准分组卡片与启停/发布；定级试算器（输入要素 → 建议级别 + 命中条款 + 牵头部门）；
// 舆情五维评估器；逾期/瞒报线索核实与处罚台账；年度分析分布与趋势。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NSelect, NSpin, NSwitch, NTabPane, NTabs } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { mreCoreApi } from '../api/mre-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ClassifyHit, ClassifyInput, Penalty, ReqLevel, StandardItem, SuspectClue } from '../demo/ext/mre-core';
import { LEVEL_MAP, OPINION_ANCHORS, RISK_TYPE_MAP } from '../demo/ext/mre-core';

type CalcResult = { suggestReqLevel: ReqLevel; hits: ClassifyHit[]; leadDept: string; standardVersion: number };

defineOptions({ name: 'MreStandard' });

const loading = ref(false);
const err = ref('');
const standards = ref<StandardItem[]>([]);
const clues = ref<SuspectClue[]>([]);
const penalties = ref<Penalty[]>([]);
const activeTab = ref('standard');

const typeGroups = computed(() => {
  const out = (Object.keys(RISK_TYPE_MAP) as Array<keyof typeof RISK_TYPE_MAP>).map(t => ({
    type: t,
    report: standards.value.filter(s => s.riskType === t && s.levelGroup === 'REPORT'),
    filing: standards.value.filter(s => s.riskType === t && s.levelGroup === 'FILING')
  }));
  return out;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [std, cl, pe] = await Promise.all([
      mreCoreApi.standard.list(),
      mreCoreApi.clue.list(),
      mreCoreApi.penalty.list()
    ]);
    standards.value = std;
    clues.value = cl;
    penalties.value = pe;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function toggle(id: string): Promise<void> {
  try {
    await mreCoreApi.standard.toggle(id);
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function publish(): Promise<void> {
  try {
    const r = await mreCoreApi.standard.publish();
    toastOk(`标准 V${r.version} 已发布，历史事件按原版本重算`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 定级试算器 ----------------

const calc = reactive<ClassifyInput>({
  riskType: 'ASSET_LOSS',
  amount: 4999,
  profitTarget: 100000,
  assetTotal: 500000,
  adminPenalty: '',
  intlHit: false,
  opinionLevel: ''
});
const calcResult = ref<CalcResult | null>(null);

async function runCalc(): Promise<void> {
  try {
    calcResult.value = await mreCoreApi.event.classify(calc);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 舆情五维 ----------------

const dimLabels: Record<string, string> = {
  nature: '事件性质',
  levelImpact: '影响程度',
  platform: '传播平台',
  netizen: '网民参与度',
  timeBackground: '时间背景'
};
const scores = reactive<Record<string, number>>({
  nature: 3,
  levelImpact: 3,
  platform: 3,
  netizen: 3,
  timeBackground: 3
});
const opinionResult = ref<{ score: number; suggestLevel: 'LEVEL_1' | 'LEVEL_2' | 'NONE'; basis: string[] } | null>(
  null
);

async function evaluateOpinion(): Promise<void> {
  try {
    opinionResult.value = await mreCoreApi.opinion.evaluate(scores);
  } catch (e) {
    toastError(e);
  }
}

onMounted(evaluateOpinion);

const OPINION_TEXT_MAP: Record<string, string> = {
  LEVEL_1: '一级（报告类）',
  LEVEL_2: '二级（备案类）',
  NONE: '未达舆情事件标准'
};
const opinionLevelText = (l: string): string => OPINION_TEXT_MAP[l] || '未达舆情事件标准';

// ---------------- 线索核实 ----------------

const verify = reactive({
  show: false,
  clue: null as SuspectClue | null,
  status: 'CONFIRMED' as 'CONFIRMED' | 'EXCLUDED',
  reason: '',
  eventId: ''
});

function openVerify(c: SuspectClue): void {
  verify.clue = c;
  verify.status = c.verifyStatus === 'EXCLUDED' ? 'EXCLUDED' : 'CONFIRMED';
  verify.reason = c.excludedReason;
  verify.eventId = c.linkedEventId;
  verify.show = true;
}

async function submitVerify(): Promise<void> {
  if (!verify.clue) return;
  try {
    await mreCoreApi.clue.verify(verify.clue.id, {
      status: verify.status,
      reason: verify.reason,
      eventId: verify.eventId
    });
    toastOk('线索核实结果已保存');
    verify.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

const clueStatusMap: Record<SuspectClue['verifyStatus'], string> = {
  SUSPECT: '疑似待核',
  CONFIRMED: '已确认关联',
  EXCLUDED: '已排除'
};

// ---------------- 年度分析 ----------------

const monthly = [3, 5, 4, 6, 5, 7, 6, 8, 7, 9, 8, 10];
const SVG_W = 320;
const SVG_H = 120;
const PAD = 16;
function mp(i: number): { x: number; y: number } {
  const x = PAD + ((SVG_W - PAD * 2) * i) / (monthly.length - 1);
  const y = SVG_H - PAD - ((SVG_H - PAD * 2) * monthly[i]) / 12;
  return { x, y };
}
const monthlyPath = monthly.map((_, i) => `${i === 0 ? 'M' : 'L'}${mp(i).x},${mp(i).y}`).join(' ');
const typeDist = computed(() =>
  (Object.keys(RISK_TYPE_MAP) as Array<keyof typeof RISK_TYPE_MAP>).map(t => ({
    type: RISK_TYPE_MAP[t],
    count: standards.value.filter(s => s.riskType === t).length
  }))
);

function clueTone(status: SuspectClue['verifyStatus']): 'green' | 'neutral' | 'yellow' {
  if (status === 'CONFIRMED') return 'green';
  if (status === 'EXCLUDED') return 'neutral';
  return 'yellow';
}

function penaltyTypeText(type: Penalty['type']): string {
  if (type === 'NOTICE') return '通报';
  if (type === 'RECTIFY') return '限期整改';
  return '追责移送';
}

const clueColumns = [
  { title: '来源', key: 'sourceType', width: 110 },
  { title: '线索标题', key: 'title', minWidth: 200 },
  { title: '单位', key: 'org', width: 130 },
  {
    title: '金额(万元)',
    key: 'amount',
    width: 100,
    render: (r: SuspectClue) => h('span', { class: 'num' }, r.amount || '-')
  },
  {
    title: '发现时间',
    key: 'foundAt',
    width: 150,
    render: (r: SuspectClue) => h('span', { class: 'mono' }, r.foundAt)
  },
  {
    title: '核实状态',
    key: 'verifyStatus',
    minWidth: 160,
    render: (r: SuspectClue) =>
      h('div', { class: 'cell-stack' }, [
        h(LightTag, { tone: clueTone(r.verifyStatus), text: clueStatusMap[r.verifyStatus] }),
        r.excludedReason ? h('div', { class: 'sub' }, r.excludedReason) : null
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: SuspectClue) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openVerify(r) }, () => '核实')
  }
];

const penaltyColumns = [
  { title: '文书号', key: 'docNo', width: 160, render: (r: Penalty) => h('span', { class: 'mono' }, r.docNo) },
  { title: '类型', key: 'type', width: 110, render: (r: Penalty) => penaltyTypeText(r.type) },
  { title: '措施', key: 'measures', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '状态', key: 'status', width: 100 },
  { title: '闭环时间', key: 'closedAt', width: 150, render: (r: Penalty) => h('span', { class: 'mono' }, r.closedAt) }
];
</script>

<template>
  <AuditPage title="分级标准与舆情评估" desc="分级阈值维护、定级试算、舆情五维评估、瞒报线索核实与年度分析">
    <template #actions><NButton size="small" :loading="loading" @click="load">刷新</NButton></template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <NTabs v-model:value="activeTab" type="line">
        <!-- 分级标准 -->
        <NTabPane name="standard" tab="分级标准">
          <PanelCard title="分级阈值标准" extra="现行版本 V3 · 新建版本仅草稿可改，发布后历史事件按原版本重算">
            <template #extra><NButton size="small" type="primary" @click="publish">新建版本并发布</NButton></template>
            <div v-for="g in typeGroups" :key="g.type" class="type-group">
              <div class="group-title">{{ RISK_TYPE_MAP[g.type] }}</div>
              <div class="group-grid">
                <div v-for="s in [...g.report, ...g.filing]" :key="s.id" class="std-card">
                  <div class="std-head">
                    <LightTag :tone="s.levelGroup === 'REPORT' ? 'red' : 'yellow'" :text="LEVEL_MAP[s.levelGroup]" />
                    <span class="std-name">{{ s.conditionName }}</span>
                    <NSwitch :value="s.enabled" size="small" @update:value="toggle(s.id)" />
                  </div>
                  <div class="std-threshold">{{ s.thresholdText }}</div>
                  <div class="std-desc">{{ s.scaleDesc }}</div>
                  <div class="std-meta">条款：{{ s.clauseRef }} · V{{ s.version }}</div>
                </div>
              </div>
            </div>
          </PanelCard>
        </NTabPane>

        <!-- 定级试算器 -->
        <NTabPane name="calc" tab="定级试算器">
          <PanelCard title="定级试算" extra="输入事件要素，按现行标准输出建议级别、命中条款与牵头部门">
            <div class="calc-grid">
              <div class="f-row">
                <label>事件类型</label>
                <NSelect
                  v-model:value="calc.riskType"
                  size="small"
                  :options="
                    (Object.keys(RISK_TYPE_MAP) as Array<keyof typeof RISK_TYPE_MAP>).map(k => ({
                      label: RISK_TYPE_MAP[k],
                      value: k
                    }))
                  "
                />
              </div>
              <div class="f-row">
                <label>损失 / 标的(万元)</label>
                <NInput v-model:value="calc.amount" size="small" type="number" />
              </div>
              <div class="f-row">
                <label>净利润目标(万元)</label>
                <NInput v-model:value="calc.profitTarget" size="small" type="number" />
              </div>
              <div class="f-row">
                <label>资产总额(万元)</label>
                <NInput v-model:value="calc.assetTotal" size="small" type="number" />
              </div>
              <div class="f-row">
                <label>处罚级别</label>
                <NSelect
                  v-model:value="calc.adminPenalty"
                  size="small"
                  clearable
                  :options="[
                    { label: '省级吊销 / 停产停业', value: 'REVOKE' },
                    { label: '地市级处罚', value: 'CITY_LEVEL' }
                  ]"
                />
              </div>
              <div class="f-row">
                <label>国际业务命中</label>
                <NSelect
                  v-model:value="calc.intlHit"
                  size="small"
                  :options="[
                    { label: '是', value: true },
                    { label: '否', value: false }
                  ]"
                />
              </div>
              <div class="f-row">
                <label>舆情等级</label>
                <NSelect
                  v-model:value="calc.opinionLevel"
                  size="small"
                  clearable
                  :options="[
                    { label: '一级', value: 'LEVEL_1' },
                    { label: '二级', value: 'LEVEL_2' }
                  ]"
                />
              </div>
            </div>
            <div class="calc-actions"><NButton size="small" type="primary" @click="runCalc">试算定级</NButton></div>
            <div v-if="calcResult" class="calc-result">
              <div class="cc-head">
                <span>建议级别</span>
                <LightTag
                  :tone="
                    calcResult.suggestReqLevel === 'REPORT'
                      ? 'red'
                      : calcResult.suggestReqLevel === 'FILING'
                        ? 'yellow'
                        : 'neutral'
                  "
                  :text="LEVEL_MAP[calcResult.suggestReqLevel]"
                />
              </div>
              <div class="cc-line">牵头部门：{{ calcResult.leadDept }}</div>
              <ul class="cc-hits">
                <li v-for="(hit, i) in calcResult.hits" :key="i">
                  {{ hit.conditionName }}：{{ hit.thresholdText }}（{{ hit.actualText }}）— {{ hit.clauseRef }}
                </li>
                <li v-if="!calcResult.hits.length">未命中明确阈值条款，级别待定，转人工确认。</li>
              </ul>
            </div>
          </PanelCard>
        </NTabPane>

        <!-- 舆情五维评估 -->
        <NTabPane name="opinion" tab="舆情五维评估">
          <PanelCard title="五维打分（1–5 分）" extra="权重各 20%，综合 ≥4.0 一级、3.0–4.0 二级、&lt;3.0 未达">
            <div v-for="(label, dim) in dimLabels" :key="dim" class="dim-row">
              <div class="dim-head">
                <span class="dim-name">{{ label }}</span>
                <span class="dim-anchor">{{ OPINION_ANCHORS[dim][scores[dim] - 1] }}</span>
              </div>
              <div class="seg">
                <button
                  v-for="n in 5"
                  :key="n"
                  type="button"
                  class="seg-btn"
                  :class="{ on: scores[dim] === n }"
                  @click="
                    scores[dim] = n;
                    evaluateOpinion();
                  "
                >
                  {{ n }}
                </button>
              </div>
            </div>
            <div v-if="opinionResult" class="opinion-result">
              <div class="cc-head">
                <span>综合得分 {{ opinionResult.score }}</span>
                <LightTag
                  :tone="
                    opinionResult.suggestLevel === 'LEVEL_1'
                      ? 'red'
                      : opinionResult.suggestLevel === 'LEVEL_2'
                        ? 'yellow'
                        : 'neutral'
                  "
                  :text="opinionLevelText(opinionResult.suggestLevel)"
                />
              </div>
              <ul class="cc-hits">
                <li v-for="(b, i) in opinionResult.basis" :key="i">{{ b }}</li>
              </ul>
              <NButton size="small" type="primary" @click="toastOk('人工确认等级已回写事件')">人工确认</NButton>
            </div>
          </PanelCard>
        </NTabPane>

        <!-- 逾期 / 瞒报 -->
        <NTabPane name="clue" tab="逾期 / 瞒报线索">
          <PanelCard title="疑似瞒报线索" extra="确认后可关联事件；排除必须填写原因">
            <NDataTable
              class="dt"
              :columns="clueColumns"
              :data="clues"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: SuspectClue) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无疑似瞒报线索" size="small" />
              </template>
            </NDataTable>
          </PanelCard>
          <PanelCard title="处罚台账">
            <NDataTable
              class="dt"
              :columns="penaltyColumns"
              :data="penalties"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: Penalty) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无处罚台账" size="small" />
              </template>
            </NDataTable>
          </PanelCard>
        </NTabPane>

        <!-- 年度分析 -->
        <NTabPane name="analysis" tab="年度分析">
          <div class="ana-grid">
            <PanelCard title="四类分布">
              <div v-for="d in typeDist" :key="d.type" class="ana-row">
                <span class="ana-label">{{ d.type }}</span>
                <span class="ana-track"><i :style="{ width: `${d.count * 18}%` }" /></span>
                <span class="ana-num">{{ d.count }}</span>
              </div>
            </PanelCard>
            <PanelCard title="月度趋势">
              <svg :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="ana-svg">
                <line :x1="PAD" :x2="SVG_W - PAD" :y1="SVG_H - PAD" :y2="SVG_H - PAD" class="grid-line" />
                <polyline :points="monthlyPath" class="trend-line" />
                <circle v-for="(v, i) in monthly" :key="i" :cx="mp(i).x" :cy="mp(i).y" r="2.5" class="trend-dot" />
              </svg>
            </PanelCard>
            <PanelCard title="按期率">
              <div class="ana-big">92.5%</div>
              <div class="ana-sub">按期报出数 / 应报出数；平均上报时长 1.6 个工作日</div>
            </PanelCard>
          </div>
        </NTabPane>
      </NTabs>
    </NSpin>

    <!-- 核实抽屉 -->
    <NModal v-model:show="verify.show" preset="card" :style="{ width: '520px' }" title="线索核实">
      <div v-if="verify.clue" class="form-grid">
        <div class="f-row">
          <label>线索标题</label>
          <span>{{ verify.clue.title }}</span>
        </div>
        <div class="f-row">
          <label>核实结论</label>
          <NSelect
            v-model:value="verify.status"
            size="small"
            :options="[
              { label: '确认并关联事件', value: 'CONFIRMED' },
              { label: '排除', value: 'EXCLUDED' }
            ]"
          />
        </div>
        <div v-if="verify.status === 'CONFIRMED'" class="f-row">
          <label>关联事件</label>
          <NSelect
            v-model:value="verify.eventId"
            size="small"
            clearable
            :options="clues.value.map(c => ({ label: c.title, value: c.id }))"
          />
        </div>
        <div class="f-row span2">
          <label>
            排除原因
            <i>*</i>
          </label>
          <NInput v-model:value="verify.reason" type="textarea" :rows="2" size="small" placeholder="排除时必填" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="verify.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitVerify">保存核实</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.type-group {
  margin-bottom: 16px;
}
.group-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 10px;
}
.group-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.std-card {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.std-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.std-name {
  flex: 1 1 auto;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.std-threshold {
  font-size: 12px;
  color: var(--pv-text);
}
.std-desc {
  font-size: 11px;
  color: var(--pv-muted);
  margin: 4px 0;
}
.std-meta {
  font-size: 11px;
  color: var(--pv-muted);
}
.calc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.calc-actions {
  margin-top: 16px;
}
.calc-result {
  margin-top: 16px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.cc-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 8px;
}
.cc-line {
  font-size: 12px;
  color: var(--pv-text-2);
  margin: 4px 0;
}
.cc-hits {
  margin: 8px 0 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.dim-row {
  margin-bottom: 16px;
}
.dim-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 8px;
}
.dim-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  min-width: 80px;
}
.dim-anchor {
  font-size: 11px;
  color: var(--pv-muted);
}
.seg {
  display: flex;
  gap: 8px;
}
.seg-btn {
  width: 36px;
  height: 30px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
}
.seg-btn.on {
  background: rgb(var(--info-color) / 0.12);
  border-color: rgb(var(--info-color));
  color: rgb(var(--info-color));
  font-weight: 600;
}
.opinion-result {
  margin-top: 16px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.ana-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.ana-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 10px 0;
  font-size: 12px;
}
.ana-label {
  min-width: 70px;
  color: var(--pv-text-2);
}
.ana-track {
  flex: 1 1 auto;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.ana-track i {
  display: block;
  height: 100%;
  background: rgb(var(--info-color));
}
.ana-num {
  width: 24px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.ana-svg {
  width: 100%;
  height: 120px;
}
.grid-line {
  stroke: rgb(var(--base-text-color) / 0.12);
  stroke-width: 1;
}
.trend-line {
  fill: none;
  stroke: rgb(var(--info-color));
  stroke-width: 2;
}
.trend-dot {
  fill: rgb(var(--info-color));
}
.ana-big {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
}
.ana-sub {
  font-size: 12px;
  color: var(--pv-muted);
  margin-top: 6px;
  line-height: 1.6;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
:deep(.n-tabs-nav) {
  margin-bottom: 12px;
}
@media (max-width: 1280px) {
  .group-grid,
  .calc-grid,
  .ana-grid {
    grid-template-columns: 1fr;
  }
}
</style>
