<script setup lang="ts">
// 20261225-chenweihua：FE-W29-03 企业健康度。权重配置（合计=100% 校验，否则禁用保存）+ 总览（评级分布/趋势折线/维度雷达）
// + 单位列表下钻（筛选+分页+评分详情抽屉）+ 评分解读。数据出口：quantAnalyticsApi.health。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin
} from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAToolbar from '../components/gap/GapAToolbar.vue';
import GapAFormModal from '../components/gap/GapAFormModal.vue';
import { gapAId, useGapAForm } from '../components/gap/gapA-kit';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { quantAnalyticsApi } from '../api/quant-analytics-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  c08AppendTrace,
  c08FilterDeleted,
  c08MarkDeleted,
  useC08Delete,
  useC08Selection,
  useC08Traces
} from '../demo/ext/depth-C08';
import type { HealthGrade, HealthUnit } from '../demo/ext/quant-analytics';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'QuantHealth' });

const loading = ref(false);
const err = ref('');
const overview = ref<{
  distribution: Array<{ grade: HealthGrade; count: number }>;
  trend: number[];
  radar: Array<{ code: string; name: string; score: number }>;
  avgScore: number;
} | null>(null);

const weights = reactive<Array<{ code: string; name: string; weight: number }>>([]);
const weightsLoading = ref(false);
const weightsSaving = ref(false);

const query = reactive({
  keyword: '',
  grade: null as HealthGrade | null,
  pageNum: 1,
  pageSize: 8
});
const rows = ref<HealthUnit[]>([]);
const total = ref(0);
const detail = reactive({ show: false, item: null as HealthUnit | null });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const weightTotal = computed(() => Math.round(weights.reduce((s, w) => s + (Number(w.weight) || 0), 0) * 10) / 10);
const weightSaveDisabled = computed(() => Math.abs(weightTotal.value - 100) > 0.01);

const GRADE_META: Record<HealthGrade, { label: string; tone: 'green' | 'info' | 'yellow' | 'red' }> = {
  A: { label: '优秀', tone: 'green' },
  B: { label: '良好', tone: 'info' },
  C: { label: '关注', tone: 'yellow' },
  D: { label: '重点关注', tone: 'red' }
};

const gradeOptions = [
  { label: 'A 优秀', value: 'A' },
  { label: 'B 良好', value: 'B' },
  { label: 'C 关注', value: 'C' },
  { label: 'D 重点关注', value: 'D' }
];

async function loadOverview(): Promise<void> {
  overview.value = await quantAnalyticsApi.health.overview();
}

async function loadWeights(): Promise<void> {
  weightsLoading.value = true;
  try {
    const dims = await quantAnalyticsApi.health.dimensions();
    weights.splice(0, weights.length, ...dims.map(d => ({ code: d.code, name: d.name, weight: d.weight })));
  } finally {
    weightsLoading.value = false;
  }
}

async function loadUnits(): Promise<void> {
  const page = await quantAnalyticsApi.health.unitPage({
    keyword: query.keyword.trim() || undefined,
    grade: query.grade,
    pageNum: query.pageNum,
    pageSize: query.pageSize
  });
  rows.value = c08FilterDeleted('quant.healthUnit', page.rows || []);
  total.value = page.total;
}

async function loadAll(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await Promise.all([loadOverview(), loadWeights(), loadUnits()]);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(loadAll);

function search(): void {
  query.pageNum = 1;
  loadUnits().catch(e => toastError(e));
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前筛选的单位健康评分（最多 500 条） */
async function exportUnits(): Promise<void> {
  try {
    const page = await quantAnalyticsApi.health.unitPage({
      keyword: query.keyword.trim() || undefined,
      grade: query.grade,
      pageNum: 1,
      pageSize: 500
    });
    if (!page.rows.length) {
      toastError('当前筛选条件下没有可导出的单位');
      return;
    }
    const header = ['单位编码', '单位名称', '行业', '综合得分', '评级', '风险项', '控制项', '评价日期'];
    const lines = [
      header.map(csvCell).join(','),
      ...page.rows.map(u =>
        [
          u.orgCode,
          u.orgName,
          u.industry,
          u.totalScore,
          GRADE_META[u.grade].label,
          u.riskCount,
          u.controlCount,
          u.evaluateDate
        ]
          .map(csvCell)
          .join(',')
      )
    ];
    const blob = new Blob([`${String.fromCharCode(0xfeff)}${lines.join('\n')}`], {
      type: 'text/csv;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `企业健康度评分-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${page.rows.length} 家单位评分`);
  } catch (e) {
    toastError(e);
  }
}

function resetQuery(): void {
  query.keyword = '';
  query.grade = null;
  search();
}

async function saveWeights(): Promise<void> {
  if (weightSaveDisabled.value) {
    toastError(`权重合计 ${weightTotal.value}%，须等于 100% 才能保存`);
    return;
  }
  weightsSaving.value = true;
  try {
    await quantAnalyticsApi.health.saveWeights(weights.map(w => ({ code: w.code, weight: Number(w.weight) })));
    toastOk('权重配置已保存，综合得分口径已更新');
    await Promise.all([loadOverview(), loadWeights()]);
  } catch (e) {
    toastError(e);
  } finally {
    weightsSaving.value = false;
  }
}

const { removingId, removeOne } = useC08Delete('quant.healthUnit', loadUnits, {
  entityLabel: '单位评分',
  closeDetail: () => {
    detail.show = false;
  }
});
const batchRemoving = ref(false);
const { checkedKeys, onChecked, clear: clearChecked } = useC08Selection<HealthUnit>();

async function batchRemoveUnits(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length) {
    toastError('请先勾选要删除的单位评分');
    return;
  }
  batchRemoving.value = true;
  try {
    ids.forEach(id => {
      const target = rows.value.find(r => r.id === id);
      c08MarkDeleted('quant.healthUnit', id);
      c08AppendTrace('quant.healthUnit', id, { action: '批量删除单位评分', note: target?.orgName || id });
    });
    if (detail.item && ids.includes(detail.item.id)) detail.show = false;
    clearChecked();
    toastOk(`已批量删除 ${ids.length} 条单位评分（演示内存态，刷新复位）`);
    await loadUnits();
  } finally {
    batchRemoving.value = false;
  }
}
const { traces: detailTraces, refresh: refreshTraces } = useC08Traces('quant.healthUnit');

async function openDetail(u: HealthUnit): Promise<void> {
  try {
    detail.item = await quantAnalyticsApi.health.unitDetail(u.id);
    detail.show = true;
    refreshTraces(u.id);
  } catch (e) {
    toastError(e);
  }
}

// 趋势折线：viewBox 560×180，6 期
const trendLine = computed(() => {
  const trend = overview.value?.trend || [];
  if (!trend.length)
    return {
      points: '',
      max: 100,
      min: 0,
      labels: [] as string[],
      pts: [] as Array<{ x: number; y: number; v: number }>
    };
  const W = 560;
  const H = 160;
  const pad = 24;
  const max = 100;
  const min = Math.min(...trend) - 5;
  const step = (W - pad * 2) / Math.max(1, trend.length - 1);
  const pts = trend.map((v, i) => {
    const x = pad + i * step;
    const y = pad + (1 - (v - min) / (max - min)) * (H - pad * 2);
    return { x, y, v };
  });
  return {
    points: pts.map(p => `${p.x},${p.y}`).join(' '),
    max,
    min,
    labels: trend.map((_, i) => `T-${i + 1}`),
    pts
  };
});

// 雷达图：6 维，半径 78，中心 (100,100)
const radar = computed(() => {
  const radarData = overview.value?.radar || [];
  const cx = 100;
  const cy = 100;
  const r = 78;
  const n = Math.max(3, radarData.length);
  const angle = (i: number) => (-90 + (i * 360) / n) * (Math.PI / 180);
  const point = (i: number, value: number) => {
    const norm = Math.min(1, Math.max(0, value / 100));
    return { x: cx + r * norm * Math.cos(angle(i)), y: cy + r * norm * Math.sin(angle(i)) };
  };
  const rings = [0.25, 0.5, 0.75, 1].map(f =>
    Array.from({ length: n }, (_, i) => ({ x: cx + r * f * Math.cos(angle(i)), y: cy + r * f * Math.sin(angle(i)) }))
  );
  const dataPoints = radarData.map((d, i) => point(i, d.score));
  const axisLabels = radarData.map((d, i) => ({
    label: d.name,
    x: cx + (r + 18) * Math.cos(angle(i)),
    y: cy + (r + 18) * Math.sin(angle(i))
  }));
  return { rings, dataPoints, axisLabels, cx, cy };
});

const gradeDist = computed(() => {
  const dist = overview.value?.distribution || [];
  const max = Math.max(1, ...dist.map(d => d.count));
  return dist.map(d => ({ ...d, pct: Math.round((d.count / max) * 100), meta: GRADE_META[d.grade] }));
});

const focusCount = computed(() =>
  (overview.value?.distribution || []).filter(d => d.grade === 'C' || d.grade === 'D').reduce((s, d) => s + d.count, 0)
);

const unitColumns = [
  { type: 'selection' as const, width: 44 },
  {
    title: '单位',
    key: 'orgName',
    minWidth: 180,
    render: (r: HealthUnit) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.orgName),
        h('div', { class: 'cell-sub' }, r.orgCode)
      ])
  },
  { title: '行业', key: 'industry', width: 110 },
  {
    title: '综合得分',
    key: 'totalScore',
    width: 90,
    render: (r: HealthUnit) => h('span', { class: 'num' }, [h('b', {}, String(r.totalScore))])
  },
  {
    title: '评级',
    key: 'grade',
    width: 110,
    render: (r: HealthUnit) => h(LightTag, { tone: GRADE_META[r.grade].tone, text: GRADE_META[r.grade].label })
  },
  {
    title: '风险项',
    key: 'riskCount',
    width: 90,
    render: (r: HealthUnit) => h('span', { class: 'num' }, String(r.riskCount))
  },
  {
    title: '控制项',
    key: 'controlCount',
    width: 90,
    render: (r: HealthUnit) => h('span', { class: 'num' }, String(r.controlCount))
  },
  {
    title: '评价日期',
    key: 'evaluateDate',
    width: 110,
    render: (r: HealthUnit) => h('span', { class: 'num' }, r.evaluateDate)
  },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    fixed: 'right' as const,
    render: (r: HealthUnit) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r.id, r.orgName) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除单位「${r.orgName}」的评分记录？演示内存态，刷新复位。`
          }
        )
      ])
  }
];
// 20261227 L2-A：健康度画像单位登记（演示内存态；既有移除/批量移除与权重配置不变，刷新复位）
const healthGradeOptions = [
  { label: 'A（优秀）', value: 'A' },
  { label: 'B（良好）', value: 'B' },
  { label: 'C（一般）', value: 'C' },
  { label: 'D（关注）', value: 'D' }
];
const {
  selectedId: gapASelectedId,
  show: gapAShow,
  model: gapAModel,
  fields: gapAFields,
  rowOptions: gapAOptions,
  openCreate: openGapACreate,
  submit: submitGapA
} = useGapAForm<HealthUnit>(rows, {
  label: '健康度评价单位',
  idPrefix: 'QH-UNIT',
  fields: [
    { key: 'orgName', label: '单位名称', required: true, span: true },
    { key: 'orgCode', label: '单位编码' },
    { key: 'industry', label: '所属行业' },
    { key: 'owner', label: '责任人' },
    { key: 'grade', label: '初始等级', type: 'select', options: healthGradeOptions }
  ],
  optionLabel: row => `${row.orgName}（${row.orgCode || row.id}）`,
  build: values =>
    ({
      id: gapAId('QH-UNIT'),
      orgCode: String(values.orgCode ?? ''),
      orgName: String(values.orgName ?? ''),
      industry: String(values.industry ?? ''),
      grade: (values.grade as HealthGrade) || 'B',
      totalScore: 0,
      dimensionScores: {},
      trend: [],
      riskCount: 0,
      controlCount: 0,
      owner: String(values.owner ?? ''),
      evaluateDate: new Date().toLocaleDateString('zh-CN'),
      comment: '演示内存态登记单位，评分待指标采集后更新，刷新复位。'
    }) as HealthUnit
});
</script>

<template>
  <AuditPage
    title="企业健康度"
    desc="按维度加权评价各单位经营与内控健康水平；权重可配置，合计须为 100%，评级 A/B/C/D 四档"
  >
    <PageAiAdvice page-key="quant/health" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="单位名称 / 编码 / 行业"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.grade"
          size="small"
          placeholder="评级"
          clearable
          class="f-grade"
          :options="gradeOptions"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetQuery">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <section class="kpi-row">
        <div class="kpi">
          <div class="kpi-label">平均健康度得分</div>
          <div class="kpi-value">{{ overview?.avgScore ?? '-' }}</div>
          <div class="kpi-sub">评分域 0-100</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">A 级（优秀）单位</div>
          <div class="kpi-value">{{ gradeDist.find(d => d.grade === 'A')?.count ?? 0 }}</div>
          <div class="kpi-sub">评级区间 [85,100]</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">B 级（良好）单位</div>
          <div class="kpi-value">{{ gradeDist.find(d => d.grade === 'B')?.count ?? 0 }}</div>
          <div class="kpi-sub">评级区间 [70,85)</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">C/D 重点关注单位</div>
          <div class="kpi-value">{{ focusCount }}</div>
          <div class="kpi-sub">建议纳入季度跟踪名单</div>
        </div>
      </section>

      <section class="grid-2">
        <PanelCard title="评级分布" extra="四档评级单位数量">
          <div class="dist-list">
            <div v-for="d in gradeDist" :key="d.grade" class="dist-row">
              <span class="dist-label">{{ d.meta.label }}</span>
              <div class="dist-track">
                <div class="dist-fill" :class="`fill-${d.grade.toLowerCase()}`" :style="{ width: `${d.pct}%` }" />
              </div>
              <span class="dist-val">{{ d.count }}</span>
            </div>
            <div v-if="!gradeDist.length"><NEmpty description="暂无分布数据" size="small" /></div>
          </div>
        </PanelCard>

        <PanelCard title="综合得分趋势" extra="近 6 期全部单位均值">
          <svg viewBox="0 0 560 180" class="trend">
            <line
              v-for="i in 4"
              :key="`g${i}`"
              x1="24"
              :x2="536"
              :y1="20 + (i - 1) * 40"
              :y2="20 + (i - 1) * 40"
              class="trend-grid"
            />
            <polyline :points="trendLine.points" class="trend-line" />
            <circle v-for="p in trendLine.pts" :key="p.x" :cx="p.x" :cy="p.y" r="3.5" class="trend-dot" />
            <text
              v-for="(l, i) in trendLine.labels"
              :key="`t${i}`"
              :x="trendLine.pts[i]?.x"
              y="172"
              class="trend-x"
              text-anchor="middle"
            >
              {{ l }}
            </text>
          </svg>
        </PanelCard>
      </section>

      <section class="grid-2">
        <PanelCard title="维度与权重配置" :extra="`当前合计 ${weightTotal}%`">
          <div class="weight-list">
            <div v-for="w in weights" :key="w.code" class="weight-row">
              <span class="weight-name">{{ w.name }}</span>
              <NInputNumber
                v-model:value="w.weight"
                :min="0"
                :max="100"
                :precision="1"
                size="small"
                class="weight-input"
              />
              <span class="weight-pct">%</span>
            </div>
            <div v-if="!weights.length"><NEmpty description="暂无维度配置" size="small" /></div>
          </div>
          <div class="weight-foot">
            <span class="weight-total" :class="[weightSaveDisabled ? 'is-warn' : 'is-ok']">
              合计 {{ weightTotal }}%
              <template v-if="weightSaveDisabled">（须等于 100%）</template>
            </span>
            <NButton
              size="small"
              type="primary"
              :disabled="weightSaveDisabled"
              :title="weightSaveDisabled ? '权重合计须等于 100% 才能保存' : '保存权重配置'"
              :loading="weightsSaving"
              @click="saveWeights"
            >
              保存权重
            </NButton>
          </div>
        </PanelCard>

        <PanelCard title="维度均分雷达" extra="各维度全部单位平均得分">
          <svg viewBox="0 0 200 200" class="radar">
            <polygon
              v-for="(ring, ri) in radar.rings"
              :key="ri"
              :points="ring.map(p => `${p.x},${p.y}`).join(' ')"
              class="radar-ring"
            />
            <line
              v-for="(lab, i) in radar.axisLabels"
              :key="`a${i}`"
              :x1="radar.cx"
              :y1="radar.cy"
              :x2="lab.x"
              :y2="lab.y"
              class="radar-axis"
            />
            <polygon :points="radar.dataPoints.map(p => `${p.x},${p.y}`).join(' ')" class="radar-data" />
            <circle v-for="(p, i) in radar.dataPoints" :key="`d${i}`" :cx="p.x" :cy="p.y" r="3" class="radar-dot" />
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
        </PanelCard>
      </section>

      <PanelCard title="单位健康评分列表">
        <template #extra>
          <span class="pc-note">点击单位查看评分详情与维度拆解</span>
          <NButton size="tiny" ghost type="primary" @click="exportUnits">导出 CSV</NButton>
        </template>
        <div v-if="checkedKeys.length" class="batch-bar">
          <span>已勾选 {{ checkedKeys.length }} 家单位评分（仅当前页）</span>
          <NPopconfirm @positive-click="batchRemoveUnits">
            <template #trigger>
              <NButton size="tiny" type="error" ghost :loading="batchRemoving">批量删除</NButton>
            </template>
            确认删除勾选单位的评分记录？演示内存态，刷新复位。
          </NPopconfirm>
        </div>
        <NDataTable
          class="dt"
          :columns="unitColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: HealthUnit) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onChecked"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的单位评分记录" size="small">
              <template #extra>
                <NButton size="small" @click="resetQuery">清空筛选条件</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadUnits())">
            上一页
          </NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), loadUnits())">
            下一页
          </NButton>
        </div>
      </PanelCard>

      <PanelCard title="评分解读" extra="口径：维度加权得分 + 风险/控制数量综合判断">
        <div class="interpret">
          <p class="para">
            健康度综合得分由各维度得分按当前权重加权汇总；A 级单位关键控制运行有效、风险暴露可控，B
            级单位存在局部改进项， C 级单位需关注短板并制定跟踪措施，D 级单位列入重点关注名单并按季复核。
          </p>
          <ul class="note-list">
            <li>评级区间：[85,100] 优秀 / [70,85) 良好 / [55,70) 关注 / [0,55) 重点关注。</li>
            <li>维度权重在上方面板配置，调整后保存即参与综合得分与雷达口径重算（演示口径）。</li>
            <li>单位风险项、控制项数量取自风险库与控制矩阵当前在管记录，评分明细见详情抽屉。</li>
          </ul>
        </div>
      </PanelCard>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable :title="detail.item.orgName">
        <div class="d-head">
          <div class="d-meta">
            <LightTag :tone="GRADE_META[detail.item.grade].tone" :text="GRADE_META[detail.item.grade].label" />
            <span>编码 {{ detail.item.orgCode }}</span>
            <span>负责人 {{ detail.item.owner }}</span>
            <span>评价日期 {{ detail.item.evaluateDate }}</span>
          </div>
          <div class="d-score">
            <b class="d-score-v">{{ detail.item.totalScore }}</b>
            <span class="d-score-k">综合得分</span>
          </div>
        </div>

        <div class="d-block">
          <label>维度得分拆解</label>
          <div class="d-dims">
            <div v-for="d in overview?.radar || []" :key="d.code" class="d-dim-row">
              <span class="d-dim-name">{{ d.name }}</span>
              <div class="d-dim-track">
                <div class="d-dim-fill" :style="{ width: `${detail.item.dimensionScores[d.code] || 0}%` }" />
              </div>
              <span class="d-dim-val">{{ detail.item.dimensionScores[d.code] ?? '-' }}</span>
            </div>
            <NEmpty v-if="!(overview?.radar || []).length" description="暂无维度拆解" size="small" />
          </div>
        </div>

        <div class="d-kv">
          <div class="d-kv-item">
            <label>在管风险项</label>
            <span>{{ detail.item.riskCount }} 项</span>
          </div>
          <div class="d-kv-item">
            <label>在管控制项</label>
            <span>{{ detail.item.controlCount }} 项</span>
          </div>
        </div>

        <div class="d-block">
          <label>评分解读</label>
          <p class="para">{{ detail.item.comment }}</p>
        </div>

        <div class="d-block">
          <div class="sub-head"><span>操作留痕</span></div>
          <div v-if="!detailTraces.length" class="trace-empty">暂无本会话操作留痕</div>
          <div v-for="t in detailTraces" :key="t.at + t.action" class="trace-row">
            <span class="trace-time">{{ t.at }}</span>
            <span class="trace-action">{{ t.action }}</span>
            <span class="trace-note">{{ t.note }}</span>
            <span class="trace-operator">{{ t.operator }}</span>
          </div>
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NPopconfirm @positive-click="detail.item && removeOne(detail.item.id, detail.item.orgName)">
              <template #trigger>
                <NButton size="small" type="error" ghost :disabled="!detail.item">删除评分记录</NButton>
              </template>
              确认删除该单位评分记录？演示内存态，刷新复位。
            </NPopconfirm>
            <NButton size="small" type="primary" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <!-- 20261227 L2-A：单位登记（演示内存态，刷新复位；删除沿用页面既有按钮） -->
    <GapAToolbar
      v-model:selected-id="gapASelectedId"
      label="健康度评价单位"
      :options="gapAOptions"
      :show-select="false"
      :show-edit="false"
      :show-delete="false"
      create-text="登记评价单位"
      @create="openGapACreate"
    />
    <GapAFormModal
      v-model:show="gapAShow"
      title="登记健康度评价单位"
      :fields="gapAFields"
      :model="gapAModel"
      submit-text="登记单位"
      @submit="submitGapA"
    />
  </AuditPage>
</template>

<style scoped>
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
.kpi-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.dist-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dist-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.dist-label {
  color: var(--pv-text-2);
}
.dist-track {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.dist-fill {
  height: 100%;
  border-radius: 2px;
}
.fill-a {
  background: rgb(var(--success-color));
}
.fill-b {
  background: rgb(var(--info-color));
}
.fill-c {
  background: rgb(var(--warning-color));
}
.fill-d {
  background: rgb(var(--error-color));
}
.dist-val {
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.trend {
  width: 100%;
  display: block;
}
.trend-grid {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.trend-line {
  fill: none;
  stroke: rgb(var(--primary-color));
  stroke-width: 1.5;
}
.trend-dot {
  fill: rgb(var(--primary-color));
}
.trend-x {
  font-size: 11px;
  fill: var(--pv-muted);
}
.weight-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.weight-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) 32px;
  align-items: center;
  gap: 12px;
}
.weight-name {
  font-size: 13px;
  color: var(--pv-text-2);
}
.weight-input {
  width: 100%;
}
.weight-pct {
  font-size: 12px;
  color: var(--pv-muted);
}
.weight-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.weight-total {
  font-size: 13px;
  font-weight: 600;
}
.weight-total.is-warn {
  color: var(--pv-warning);
}
.weight-total.is-ok {
  color: var(--pv-success);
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
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.f-keyword {
  width: 230px;
}
.f-grade {
  width: 150px;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: none;
  font-size: 13px;
  color: var(--pv-primary);
  cursor: pointer;
  text-align: left;
}
.dt :deep(.link:hover) {
  text-decoration: underline;
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.ops) {
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-cur {
  font-variant-numeric: tabular-nums;
}
.interpret {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.para {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.note-list {
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-muted);
}
.d-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.d-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-score {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}
.d-score-v {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.d-score-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}
.d-block label {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.d-dims {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.d-dim-row {
  display: grid;
  grid-template-columns: 90px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.d-dim-name {
  color: var(--pv-text-2);
}
.d-dim-track {
  height: 6px;
  border-radius: 4px;
  background: var(--pv-fill);
  overflow: hidden;
}
.d-dim-fill {
  height: 100%;
  border-radius: 4px;
  background: rgb(var(--primary-color) / 0.7);
}
.d-dim-val {
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.d-kv {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.d-kv-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 13px;
  color: var(--pv-text);
}
.d-kv-item label {
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
