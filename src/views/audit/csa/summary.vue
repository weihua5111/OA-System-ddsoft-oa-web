<script setup lang="ts">
// 20261225-chenweihua：CSA 汇总看板（FE-W01-07）。KPI 卡 + 单位完成率 + 维度均分雷达 + 低分项候选清单。
// 口径：完成率/平均分/低分项数均取 /audit/v1/csa/summary 接口返回，前端不自行臆算；候选清单取 /csa/issue/candidates。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import '../demo/ext/depth-advice-C03';
import { csaTestApi } from '../api/csa-test-api';
import { errText, toastError, toastOk } from '../feedback';
import { CSA_DIMENSION_MAP } from '../constants-csa-test';
import type { CsaItem, CsaScheme, CsaSummary } from '../types/csa-test';
import { c03HtmlReport, c03Table } from '../demo/ext/depth-C03';

const router = useRouter();
const loading = ref(false);
const err = ref('');
const schemes = ref<CsaScheme[]>([]);
const schemeId = ref<string | null>(null);
const summary = ref<CsaSummary | null>(null);
const candidates = ref<CsaItem[]>([]);

const DIM_ORDER = ['CE', 'RA', 'CA', 'IC', 'MO'];

const ITEM_STATUS_MAP: Record<string, { label: string; type: 'warning' | 'success' | 'default' }> = {
  PENDING_DEFICIENCY: { label: '待转化缺陷', type: 'warning' },
  CONVERTED: { label: '已转化缺陷', type: 'success' },
  CLOSED: { label: '已关闭', type: 'default' }
};

async function loadSchemes(): Promise<void> {
  const res = await csaTestApi.csa.schemePage({ pageNum: 1, pageSize: 50 });
  schemes.value = res.rows || [];
  if (!schemeId.value && schemes.value.length) schemeId.value = schemes.value[0].id;
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [sum, items] = await Promise.all([
      csaTestApi.csa.summary(schemeId.value || undefined),
      csaTestApi.csa.issueCandidates()
    ]);
    summary.value = sum;
    candidates.value = items;
  } catch (e) {
    err.value = errText(e);
    summary.value = null;
    candidates.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(async () => {
  try {
    await loadSchemes();
  } catch (e) {
    toastError(e);
  }
  await load();
});

function onSchemeChange(): void {
  load();
}

const dimOptions = computed(() => schemes.value.map(s => ({ label: `${s.code} · ${s.name}`, value: s.id })));

// 雷达图：5 维，半径 78，中心 (100, 100)，分值按 1~5 归一化到 0~1
const radar = computed(() => {
  const avgs = new Map((summary.value?.dimensionAvgs || []).map(d => [d.dimension, d.avgScore]));
  const cx = 100;
  const cy = 100;
  const r = 78;
  const point = (i: number, value: number): { x: number; y: number } => {
    const angle = (-90 + i * 72) * (Math.PI / 180);
    const norm = Math.min(1, Math.max(0, value / 5));
    return { x: cx + r * norm * Math.cos(angle), y: cy + r * norm * Math.sin(angle) };
  };
  const rings = [0.25, 0.5, 0.75, 1].map(f =>
    Array.from({ length: 5 }, (_, i) => {
      const angle = (-90 + i * 72) * (Math.PI / 180);
      return { x: cx + r * f * Math.cos(angle), y: cy + r * f * Math.sin(angle) };
    })
  );
  const dataPoints = DIM_ORDER.map((d, i) => point(i, avgs.get(d) || 0));
  const axisLabels = DIM_ORDER.map((d, i) => {
    const angle = (-90 + i * 72) * (Math.PI / 180);
    return {
      label: CSA_DIMENSION_MAP[d] || d,
      x: cx + (r + 16) * Math.cos(angle),
      y: cy + (r + 16) * Math.sin(angle)
    };
  });
  return { rings, dataPoints, axisLabels, cx, cy };
});

const byOrgRows = computed(() => summary.value?.byOrg || []);

function goTasks(): void {
  router.push({ path: '/audit/csa/task', query: schemeId.value ? { schemeId: schemeId.value } : {} });
}

/** 导出当前方案 CSA 汇总快照（HTML，可用 Word 打开），含 KPI、维度均分、单位统计与低分项 */
function exportSummary(): void {
  const s = summary.value;
  if (!s) {
    toastError('汇总数据尚未加载完成，请稍后重试');
    return;
  }
  const scheme = schemes.value.find(x => x.id === s.schemeId);
  const body = `<h2>一、总体指标</h2>${c03Table(
    ['指标', '数值'],
    [
      ['方案', scheme ? `${scheme.code} · ${scheme.name}` : s.schemeId],
      ['任务总数 / 已提交 / 已复核', `${s.totalTasks} / ${s.submittedTasks} / ${s.reviewedTasks}`],
      ['完成率 / 复核率', `${s.completionRate}% / ${s.reviewedRate}%`],
      ['平均得分 / 低分项数', `${s.avgScore} / ${s.lowScoreCount}`]
    ]
  )}<h2>二、五维度均分</h2>${c03Table(
    ['维度', '均分', '样本数'],
    (s.dimensionAvgs || []).map(d => [CSA_DIMENSION_MAP[d.dimension] || d.dimension, d.avgScore, d.count])
  )}<h2>三、单位完成情况</h2>${c03Table(
    ['填报单位', '任务总数', '已提交', '平均得分'],
    (s.byOrg || []).map(o => [o.orgName, o.totalTasks, o.submittedTasks, o.avgScore])
  )}<h2>四、低分项候选清单（待转化缺陷）</h2>${c03Table(
    ['题目', '类型', '得分', '状态', '责任人', '说明'],
    candidates.value.map(c => [c.questionTitle, c.itemType, c.score, c.status, c.ownerName || '', c.description])
  )}`;
  c03HtmlReport('CSA控制自评汇总', `CSA 控制自评汇总快照（${scheme?.name || s.schemeId}）`, body);
  toastOk('汇总快照已导出（HTML，可用 Word 打开）');
}

const columns = [
  {
    title: '题目',
    key: 'questionTitle',
    minWidth: 220,
    render: (c: CsaItem) =>
      h('div', {}, [h('div', { class: 'cell-main' }, c.questionTitle), h('div', { class: 'cell-sub' }, c.itemType)])
  },
  {
    title: '得分',
    key: 'score',
    width: 80,
    render: (c: CsaItem) => h('span', { class: 'num' }, [h('b', {}, String(c.score))])
  },
  { title: '责任人', key: 'ownerName', width: 110, render: (c: CsaItem) => c.ownerName || '-' },
  {
    title: '说明',
    key: 'description',
    minWidth: 200,
    render: (c: CsaItem) => h('div', { class: 'ellipsis', title: c.description }, c.description)
  },
  {
    title: '状态',
    key: 'status',
    width: 120,
    render: (c: CsaItem) => {
      const meta = ITEM_STATUS_MAP[c.status] || { label: c.status || '未知', type: 'default' as const };
      return h(NTag, { size: 'small', bordered: false, type: meta.type }, () => meta.label);
    }
  },
  {
    title: '缺陷编号',
    key: 'deficiencyId',
    width: 150,
    render: (c: CsaItem) => c.deficiencyId || '-'
  }
];
</script>

<template>
  <AuditPage title="CSA 汇总看板" desc="任务完成进度、维度均分与低分项一览；口径取自汇总接口，与任务清单一致">
    <PageAiAdvice page-key="csa/summary" />
    <template #actions>
      <GapBReadonlyBadge
        reason="CSA 汇总看板为只读分析视图，完成率、维度均分与低分项均取自汇总接口，本页仅支持方案切换、刷新、导出与下钻任务清单，不提供新增、编辑、删除与状态变更。"
      />
      <NSelect
        v-model:value="schemeId"
        size="small"
        placeholder="选择方案"
        :options="dimOptions"
        style="width: 260px"
        @update:value="onSchemeChange"
      />
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" :disabled="!summary" @click="exportSummary">导出汇总</NButton>
    </template>

    <div v-if="err" class="panel err-panel">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading && !summary">
      <div v-if="summary" class="dash">
        <section class="kpi-row">
          <div class="kpi is-link" @click="goTasks">
            <div class="kpi-label">完成率</div>
            <div class="kpi-value">
              {{ summary.completionRate }}
              <small>%</small>
            </div>
            <div class="kpi-sub">复核率 {{ summary.reviewedRate }}%</div>
          </div>
          <div class="kpi is-link" @click="goTasks">
            <div class="kpi-label">已提交 / 总任务</div>
            <div class="kpi-value">
              {{ summary.submittedTasks }}
              <small>/ {{ summary.totalTasks }}</small>
            </div>
            <div class="kpi-sub">已复核 {{ summary.reviewedTasks }}</div>
          </div>
          <div class="kpi">
            <div class="kpi-label">平均分</div>
            <div class="kpi-value">{{ summary.avgScore }}</div>
            <div class="kpi-sub">评分域 1~5</div>
          </div>
          <div class="kpi">
            <div class="kpi-label">低分项数（&lt;4）</div>
            <div class="kpi-value">{{ summary.lowScoreCount }}</div>
            <div class="kpi-sub">待转化候选 {{ candidates.length }} 项</div>
          </div>
        </section>

        <section class="grid-2">
          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">各单位完成情况</span>
              <span class="panel-hint">已提交 / 总任务 · 均分</span>
            </div>
            <div class="hbar-list">
              <div v-for="o in byOrgRows" :key="o.orgName" class="hbar-row">
                <span class="hbar-label" :title="o.orgName">{{ o.orgName }}</span>
                <div class="hbar-track">
                  <div
                    class="hbar-fill"
                    :style="{ width: (o.totalTasks ? (o.submittedTasks / o.totalTasks) * 100 : 0) + '%' }"
                  />
                </div>
                <span class="hbar-val">{{ o.submittedTasks }}/{{ o.totalTasks }}</span>
                <span class="hbar-score">{{ o.avgScore || '-' }}</span>
              </div>
              <div v-if="!byOrgRows.length"><NEmpty description="暂无单位数据" size="small" /></div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">维度均分雷达</span>
              <span class="panel-hint">控制环境 / 风险评估 / 控制活动 / 信息沟通 / 监控</span>
            </div>
            <svg viewBox="0 0 200 200" class="radar">
              <polygon
                v-for="(ring, ri) in radar.rings"
                :key="ri"
                :points="ring.map(p => `${p.x},${p.y}`).join(' ')"
                class="radar-ring"
              />
              <line
                v-for="(lab, i) in radar.axisLabels"
                :key="'a' + i"
                :x1="radar.cx"
                :y1="radar.cy"
                :x2="lab.x"
                :y2="lab.y"
                class="radar-axis"
              />
              <polygon :points="radar.dataPoints.map(p => `${p.x},${p.y}`).join(' ')" class="radar-data" />
              <circle v-for="(p, i) in radar.dataPoints" :key="'d' + i" :cx="p.x" :cy="p.y" r="3" class="radar-dot" />
              <text
                v-for="lab in radar.axisLabels"
                :key="lab.label"
                :x="lab.x"
                :y="lab.y"
                class="radar-label"
                text-anchor="middle"
                dominant-baseline="middle"
              >
                {{ lab.label }}
              </text>
            </svg>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <span class="panel-title">低分项 / 缺陷候选清单</span>
            <span class="panel-hint">转化动作在缺陷台账模块处理（契约未提供本域转化接口）</span>
          </div>
          <NDataTable
            class="dt"
            :columns="columns"
            :data="candidates"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(c: CsaItem) => c.id"
          >
            <template #empty>
              <NEmpty description="暂无待转化低分项" size="small" />
            </template>
          </NDataTable>
        </section>
      </div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi.is-link {
  cursor: pointer;
}
.kpi.is-link:hover {
  border-color: var(--pv-primary);
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  line-height: 1.15;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value small {
  margin-left: 2px;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-muted);
}
.kpi-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 16px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.err-panel {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--pv-error);
  border-color: var(--pv-error);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hbar-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hbar-row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr) 70px 56px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.hbar-label {
  color: var(--pv-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hbar-track {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
}
.hbar-val {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.hbar-score {
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.radar {
  width: 100%;
  max-width: 320px;
  display: block;
  margin: 0 auto;
}
.radar-ring {
  fill: none;
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.radar-axis {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.radar-data {
  fill: rgb(var(--primary-color) / 0.18);
  stroke: rgb(var(--primary-color));
  stroke-width: 1.5;
}
.radar-dot {
  fill: rgb(var(--primary-color));
}
.radar-label {
  font-size: 11px;
  fill: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: middle;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.cell-main,
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.cell-sub,
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ellipsis,
.dt :deep(.ellipsis) {
  max-width: 260px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
@media (max-width: 1440px) {
  .kpi-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>
