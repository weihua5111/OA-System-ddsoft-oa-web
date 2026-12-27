<script setup lang="ts">
// 20261226：需求追溯 FE-W34-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261226：需求追溯 FE-W29-05（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：合作伙伴信用风险（W34-01~05，R3 slide 20–24）：六维评分、信用等级、额度管控、同业对标、风险传染与报告流程。
// 依赖：api-grc.ts（/partner2/rating）；被依赖：导航「生态与量化」。
// 约束：等级/超限/名单动作状态由规则结果给出，页面只展示；风险传染概率为模型建议值并单独标注置信/口径。
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NSpin } from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText } from './feedback';
import type { AiAdviceData, PartnerCredit } from './types-grc';
import AuditFilterBar from './components/AuditFilterBar.vue';

const loading = ref(false);
const err = ref('');
const list = ref<PartnerCredit[]>([]);
const activeId = ref('');
const gradeFilter = ref('ALL');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    list.value = await grcApi.partner.list();
    if (!activeId.value && list.value.length) activeId.value = list.value[0].id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const grades = computed(() => Array.from(new Set(list.value.map(p => p.grade))));
const filtered = computed(() =>
  gradeFilter.value === 'ALL' ? list.value : list.value.filter(p => p.grade === gradeFilter.value)
);
const cur = computed(() => list.value.find(p => p.id === activeId.value) || list.value[0]);

function gradeTone(g: string): 'green' | 'yellow' | 'red' | 'info' {
  if (g.startsWith('A')) return 'green';
  if (g.startsWith('B')) return 'info';
  if (g.startsWith('C')) return 'yellow';
  return 'red';
}
function gradeText(g: string): string {
  return `${g} 级`;
}

const quotaPct = computed(() => {
  const p = cur.value;
  if (!p || !p.limit) return { used: 0, transit: 0, free: 100 };
  const u = Math.round((p.used / p.limit) * 100);
  const t = Math.round((p.inTransit / p.limit) * 100);
  return { used: u, transit: t, free: Math.max(0, 100 - u - t) };
});

const columns = computed(() => [
  {
    title: '合作伙伴',
    key: 'name',
    minWidth: 200,
    render: (r: PartnerCredit) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, r.name),
        h('span', { class: 'c-sub' }, `${r.industry} · ${r.orgScale}`)
      ])
  },
  {
    title: '信用等级',
    key: 'grade',
    width: 100,
    render: (r: PartnerCredit) => h(LightTag, { tone: gradeTone(r.grade), text: r.grade })
  },
  {
    title: '总分',
    key: 'totalScore',
    width: 120,
    render: (r: PartnerCredit) => h(RiskBar, { value: r.totalScore, tip: `总分 ${r.totalScore}` })
  },
  { title: '评分有效期', key: 'validTo', width: 110 },
  {
    title: '授信额度(万元)',
    key: 'limit',
    width: 120,
    render: (r: PartnerCredit) => h('span', { class: 'num' }, r.limit.toLocaleString())
  },
  {
    title: '已用 / 在途',
    key: 'used',
    width: 130,
    render: (r: PartnerCredit) =>
      h('span', { class: 'num' }, `${r.used.toLocaleString()} / ${r.inTransit.toLocaleString()}`)
  },
  {
    title: '是否超限',
    key: 'exceeded',
    width: 96,
    render: (r: PartnerCredit) =>
      h(LightTag, { tone: r.exceeded ? 'red' : 'green', text: r.exceeded ? '超限' : '正常' })
  },
  { title: '名单动作状态', key: 'actionStatus', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '报告类型', key: 'reportType', width: 84 }
]);

function selectRow(row: PartnerCredit): void {
  activeId.value = row.id;
}

function rowProps(row: PartnerCredit) {
  return {
    class: ['click-row', { 'row-on': cur.value && row.id === cur.value.id }],
    onClick: () => selectRow(row)
  };
}

const advice = computed<AiAdviceData | null>(() => {
  const p = cur.value;
  if (!p) return null;
  const usedPct = Math.round(((p.used + p.inTransit) / p.limit) * 100);
  return {
    title: `${p.name} 信用解读`,
    text:
      `信用等级 ${p.grade}（总分 ${p.totalScore}），额度已用+在途占比 ${usedPct}%，${p.exceeded ? '已触发超限管控' : '未超限'}；` +
      `风险传染模型给出 ${Math.round(p.contagion.prob * 100)}% 概率（${p.contagion.horizon}），主要因子：${p.contagion.factors.join('、')}。` +
      `建议按「${p.reportType}」报告节奏复核评级，若为触发式报告请确认触发条件是否持续（建议，需人工确认）。`,
    basis: [
      '六维加权得分：W34-01 评分卡（权重在模型配置中维护）',
      '额度占用采用额度池扣减+在途占用（并发申请须过同池校验）',
      '传染概率为模型输出（建议态），不直接驱动名单动作'
    ],
    confidence: 0.84,
    mode: '规则评分 + 模型建议 · 演示口径'
  };
});
</script>

<template>
  <AuditPage
    title="合作伙伴信用风险"
    desc="六维评分 · 信用等级 · 授信额度（已用/在途/超限）· 同业对标 · 风险传染 · 定期与触发式报告"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice v-if="advice" :advice="advice" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <button type="button" class="chip" :class="{ on: gradeFilter === 'ALL' }" @click="gradeFilter = 'ALL'">
          全部
        </button>
        <button
          v-for="g in grades"
          :key="g"
          type="button"
          class="chip"
          :class="{ on: gradeFilter === g }"
          @click="gradeFilter = g"
        >
          {{ g }} 级
        </button>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !list.length">
      <PanelCard
        title="合作伙伴信用评级"
        :extra="`共 ${filtered.length} 家 · 有效期内评级可复用，触发条件命中时立即重评`"
      >
        <NDataTable
          :columns="columns"
          :data="filtered"
          :bordered="false"
          size="small"
          :max-height="560"
          :row-key="(r: PartnerCredit) => r.id"
          :row-props="rowProps"
          :scroll-x="1200"
        >
          <template #empty>
            <NEmpty description="暂无数据" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <div v-if="cur" class="layout">
        <div class="col">
          <PanelCard
            title="六维评分"
            :extra="`评分有效期至 ${cur.validTo} · 报告类型 ${cur.reportType}（${cur.reportPeriod}）`"
          >
            <div class="dims">
              <div v-for="d in cur.dims" :key="d.name" class="dim">
                <span class="dim-k">{{ d.name }}</span>
                <span class="dim-bar"><RiskBar :value="d.score" /></span>
                <span class="dim-w">权重 {{ d.weight }}%</span>
              </div>
            </div>
            <div class="total-row">
              <span class="total-k">加权总分</span>
              <b class="total-v">{{ cur.totalScore }}</b>
              <LightTag :tone="gradeTone(cur.grade)" :text="gradeText(cur.grade)" />
              <span class="total-note">
                等级划分（9 级评分卡）：AAA ≥90 / AA 80–89 / A 70–79 / BBB 60–69 / B 50–59 / CCC
                ＜50（阈值在模型配置中维护）
              </span>
            </div>
          </PanelCard>

          <PanelCard title="授信额度与名单动作" :extra="`额度 ${cur.limit.toLocaleString()} 万元`">
            <div class="quota">
              <div class="q-bar">
                <span class="q-used" :style="{ width: `${quotaPct.used}%` }" :title="`已用 ${quotaPct.used}%`" />
                <span
                  class="q-transit"
                  :style="{ width: `${quotaPct.transit}%` }"
                  :title="`在途 ${quotaPct.transit}%`"
                />
              </div>
              <div class="q-legend">
                <span>
                  <i class="dot dot-used" />
                  已用 {{ cur.used.toLocaleString() }} 万（{{ quotaPct.used }}%）
                </span>
                <span>
                  <i class="dot dot-transit" />
                  在途 {{ cur.inTransit.toLocaleString() }} 万（{{ quotaPct.transit }}%）
                </span>
                <span>
                  <i class="dot dot-free" />
                  可用 {{ quotaPct.free }}%
                </span>
              </div>
            </div>
            <div class="act-row">
              <LightTag :tone="cur.exceeded ? 'red' : 'green'" :text="cur.exceeded ? '已超限' : '额度正常'" />
              <span class="act-status">名单动作状态：{{ cur.actionStatus }}</span>
              <span class="act-note">超限自动触发“限制新增合作 + 通知责任人”（规则驱动，非人工判断）</span>
            </div>
          </PanelCard>

          <PanelCard title="报告流程" :extra="`${cur.reportType}报告 · ${cur.reportPeriod}`">
            <div class="steps">
              <div v-for="(s, i) in cur.reportSteps" :key="s.step" class="step">
                <span class="step-no" :class="s.status.toLowerCase()">{{ i + 1 }}</span>
                <span class="step-name">{{ s.step }}</span>
                <LightTag
                  :tone="s.status === 'DONE' ? 'green' : s.status === 'DOING' ? 'info' : 'neutral'"
                  :text="s.status === 'DONE' ? '已完成' : s.status === 'DOING' ? '进行中' : '待办'"
                />
              </div>
            </div>
          </PanelCard>
        </div>

        <div class="col">
          <PanelCard title="同业对标" extra="相似度 ≥ 阈值方纳入对标组">
            <div class="peers">
              <div v-for="p in cur.peers" :key="p.name" class="peer">
                <span class="peer-name">{{ p.name }}</span>
                <span class="peer-score num">{{ p.score }}</span>
                <LightTag :tone="gradeTone(p.grade)" :text="p.grade" />
                <span class="peer-sim">相似 {{ Math.round(p.similarity * 100) }}%</span>
              </div>
            </div>
          </PanelCard>

          <PanelCard title="风险传染" extra="模型建议值 · 不直接驱动名单动作">
            <div class="contagion">
              <div class="cg-score">
                <b class="cg-v">{{ Math.round(cur.contagion.prob * 100) }}%</b>
                <span class="cg-k">传染概率（{{ cur.contagion.horizon }}）</span>
              </div>
              <div class="cg-row">
                <span class="cg-label">迁移方向</span>
                <span class="cg-val">{{ cur.contagion.migration }}</span>
              </div>
              <div class="cg-row">
                <span class="cg-label">主要因子</span>
                <span class="cg-val">{{ cur.contagion.factors.join('、') }}</span>
              </div>
              <div class="cg-note">
                口径：基于同业相似度、关联担保与共同债权人构建的传染网络（图模型）输出，需人工复核后进入评级建议。
              </div>
            </div>
          </PanelCard>
        </div>
      </div>

      <div class="hint">点击表格任一行查看该合作伙伴的评分、额度、对标与风险传染详情。</div>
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
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip {
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}
.chip:hover {
  background: var(--pv-fill);
}
.chip.on {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.col > .pc {
  flex: 1 1 0;
}
.dims {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dim {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.dim-k {
  flex: 0 0 82px;
  color: var(--pv-text-2);
}
.dim-bar {
  flex: 1 1 auto;
  min-width: 0;
}
.dim-w {
  flex: 0 0 70px;
  text-align: right;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.total-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.total-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.total-v {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.total-note {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.quota {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.q-bar {
  display: flex;
  gap: 2px;
  height: 12px;
  border-radius: var(--pv-radius);
  overflow: hidden;
  background: rgb(var(--base-text-color) / 0.1);
}
.q-used {
  background: rgb(var(--primary-color) / 0.75);
}
.q-transit {
  background: rgb(var(--warning-color) / 0.75);
}
.q-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 12px;
  color: var(--pv-muted);
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: var(--pv-radius-sm);
  vertical-align: baseline;
}
.dot-used {
  background: rgb(var(--primary-color) / 0.75);
}
.dot-transit {
  background: rgb(var(--warning-color) / 0.75);
}
.dot-free {
  background: rgb(var(--base-text-color) / 0.2);
}
.act-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.act-status {
  font-size: 13px;
  color: var(--pv-text);
}
.act-note {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.steps {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.step {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}
.step-no {
  flex: 0 0 20px;
  height: 20px;
  line-height: 20px;
  border-radius: 50%;
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
}
.step-no.done {
  background: rgb(var(--success-color) / 0.12);
  color: rgb(var(--success-color));
}
.step-no.doing {
  background: rgb(var(--info-color) / 0.12);
  color: rgb(var(--info-color));
}
.step-name {
  flex: 1 1 auto;
  color: var(--pv-text);
}
.peers {
  display: flex;
  flex-direction: column;
}
.peer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
}
.peer:last-child {
  border-bottom: 0;
}
.peer-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.peer-score {
  flex: 0 0 30px;
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
}
.peer-sim {
  flex: 0 0 76px;
  text-align: right;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.contagion {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cg-score {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.cg-v {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.cg-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.cg-row {
  display: flex;
  gap: 10px;
  font-size: 12px;
}
.cg-label {
  flex: 0 0 60px;
  color: var(--pv-muted);
}
.cg-val {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--pv-text-2);
}
.cg-note {
  padding-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.hint {
  font-size: 12px;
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
:deep(.n-data-table td) {
  white-space: nowrap;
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
:deep(.score-cell) {
  display: flex;
  align-items: center;
  gap: 6px;
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.click-row) {
  cursor: pointer;
}
:deep(.click-row:hover td) {
  background: var(--pv-fill);
}
:deep(.row-on td) {
  background: var(--pv-primary-softer);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
