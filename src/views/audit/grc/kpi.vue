<script setup lang="ts">
// 20261225-chenweihua：FE-W30-06 内控 KPI。
// KPI 指标卡（目标 / 实际 / 达成率条）+ 指标明细表（类别筛选 + 分页）+ 纯 SVG 趋势图 + 详情抽屉 + 新增指标弹窗。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcMainApi } from '../api/grc-core-main-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { Kpi, KpiCategory } from '../demo/ext/grc-core-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcKpi' });

const CATEGORY_MAP: Record<KpiCategory, string> = {
  MATURITY: '成熟度',
  REMEDIATION: '缺陷整改',
  COVERAGE: '制度覆盖',
  ASSESSMENT: '风险评估',
  SELF_EVAL: '自评完成'
};
const CATEGORY_OPTIONS = (Object.keys(CATEGORY_MAP) as KpiCategory[]).map(k => ({ label: CATEGORY_MAP[k], value: k }));

const currentPeriod = `${dayjs().year()} 年度`;

const SVG_W = 560;
const SVG_H = 180;
const PAD_L = 36;
const PAD_R = 16;
const PAD_T = 16;
const PAD_B = 28;

const loading = ref(false);
const err = ref('');
const cards = ref<Kpi[]>([]);
const rows = ref<Kpi[]>([]);
const total = ref(0);
const selected = ref<Kpi | null>(null);

const query = reactive({ category: null as KpiCategory | null, keyword: '', pageNum: 1, pageSize: 8 });

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});
const onTarget = computed(() => cards.value.filter(k => k.target > 0 && k.actual >= k.target).length);

function achieve(k: Kpi): number {
  if (!k.target) return 0;
  return Math.round((k.actual / k.target) * 100);
}
function achieveBar(k: Kpi): 'success' | 'primary' | 'warning' {
  const v = achieve(k);
  if (v >= 100) return 'success';
  if (v >= 80) return 'primary';
  return 'warning';
}
const barColor: Record<'success' | 'primary' | 'warning', string> = {
  success: 'var(--pv-success)',
  primary: 'var(--pv-primary)',
  warning: 'var(--pv-warning)'
};

function trendMin(vals: number[]): number {
  return Math.min(...vals, 0);
}
function trendMax(vals: number[]): number {
  return Math.max(...vals, 1);
}
function yAt(v: number, min: number, max: number): number {
  const span = max - min || 1;
  return SVG_H - PAD_B - ((v - min) / span) * (SVG_H - PAD_T - PAD_B);
}
function xAt(i: number, n: number): number {
  return PAD_L + (i * (SVG_W - PAD_L - PAD_R)) / Math.max(1, n - 1);
}
function linePoints(vals: number[]): string {
  const min = trendMin(vals);
  const max = trendMax(vals);
  return vals.map((v, i) => `${xAt(i, vals.length)},${yAt(v, min, max)}`).join(' ');
}
function yTicks(vals: number[]): number[] {
  const min = trendMin(vals);
  const max = trendMax(vals);
  const step = (max - min) / 2 || 1;
  return [min, min + step, max];
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [list, page] = await Promise.all([
      grcMainApi.kpi.list(),
      grcMainApi.kpi.page({
        category: query.category || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      })
    ]);
    cards.value = overlayList('c01-kpi', list || []);
    const mergedPage = overlayPage('c01-kpi', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
    if (!selected.value && cards.value.length) selected.value = cards.value[0];
  } catch (e) {
    err.value = errText(e);
    cards.value = [];
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.category = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function pick(k: Kpi): void {
  selected.value = k;
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as Kpi | null });

const modal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: {
    name: '',
    category: 'MATURITY' as KpiCategory,
    target: 0,
    actual: 0,
    unit: '项',
    ownerName: '',
    period: currentPeriod,
    remark: ''
  }
});

async function openDetail(item: Kpi): Promise<void> {
  try {
    const fetched = await grcMainApi.kpi.detail(item.id);
    const [merged] = overlayList('c01-kpi', [fetched]);
    detail.item = merged ?? fetched;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 导出 / 趋势维护 ----------------

function openEdit(item: Kpi): void {
  modal.editId = item.id;
  modal.form = {
    name: item.name,
    category: item.category,
    target: item.target,
    actual: item.actual,
    unit: item.unit,
    ownerName: item.ownerName,
    period: item.period,
    remark: item.remark
  };
  modal.show = true;
}

async function removeKpi(item: Kpi): Promise<void> {
  overlayRemove('c01-kpi', item.id);
  addTrace(traceScope('grc-kpi', item.id), '删除指标', `${item.code} ${item.name}`);
  toastOk('指标已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  if (selected.value?.id === item.id) selected.value = null;
  await load();
}

const exportColumns: C01Column<Kpi>[] = [
  { title: '编号', key: 'code' },
  { title: '指标名称', key: 'name' },
  { title: '类别', key: 'category', format: k => CATEGORY_MAP[k.category] },
  { title: '目标值', key: 'target' },
  { title: '实际值', key: 'actual' },
  { title: '单位', key: 'unit' },
  { title: '达成率%', key: 'achieve', format: k => String(achieve(k)) },
  { title: '责任人', key: 'ownerName' },
  { title: '周期', key: 'period' },
  { title: '口径说明', key: 'remark' }
];

async function exportKpis(): Promise<void> {
  try {
    const page = await grcMainApi.kpi.page({
      category: query.category || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-kpi', page.rows || []);
    const count = exportCsv(`内控KPI台账-${fileStamp()}`, exportColumns, exportRows);
    addTrace(traceScope('grc-kpi', '*'), '导出 KPI 台账 CSV', `导出 ${count} 条`);
    toastOk(`已按当前筛选导出 ${count} 条指标（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function persistKpi(): void {
  if (!detail.item) return;
  overlayUpsert('c01-kpi', detail.item, true);
  if (selected.value?.id === detail.item.id) selected.value = detail.item;
}

const trendInput = ref<number | null>(null);

function addTrendPoint(): void {
  const item = detail.item;
  if (!item) return;
  if (trendInput.value === null || !Number.isFinite(trendInput.value) || trendInput.value < 0) {
    toastError('请输入不小于 0 的趋势数值');
    return;
  }
  item.trend.push(Number(trendInput.value));
  item.actual = Number(trendInput.value);
  persistKpi();
  addTrace(
    traceScope('grc-kpi', item.id),
    '追加趋势点并更新实际值',
    `${item.trend.length} 期：${trendInput.value}${item.unit}`
  );
  trendInput.value = null;
  toastOk('趋势点已追加，实际值同步更新');
}

function removeTrendPoint(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.trend.splice(index, 1);
  persistKpi();
  addTrace(traceScope('grc-kpi', item.id), '删除趋势点', `第 ${index + 1} 期 ${removed}`);
  toastOk('趋势点已删除');
}

// ---------------- 新增 / 编辑指标 ----------------

function openCreate(): void {
  modal.editId = '';
  modal.form = {
    name: '',
    category: 'MATURITY',
    target: 0,
    actual: 0,
    unit: '项',
    ownerName: '',
    period: `${dayjs().year()} 年度`,
    remark: ''
  };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写指标名称');
    return;
  }
  if (!Number.isFinite(f.target) || f.target <= 0) {
    toastError('目标值须为大于 0 的数字');
    return;
  }
  if (!Number.isFinite(f.actual) || f.actual < 0) {
    toastError('实际值须为不小于 0 的数字');
    return;
  }
  if (!f.period.trim()) {
    toastError('请填写指标周期');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editId) {
      const origin = rows.value.find(k => k.id === modal.editId) ?? detail.item;
      if (!origin) throw new Error('指标不存在或已被删除');
      const updated: Kpi = {
        ...origin,
        name: f.name.trim(),
        category: f.category,
        target: f.target,
        actual: f.actual,
        unit: f.unit.trim() || '项',
        ownerName: f.ownerName.trim(),
        period: f.period.trim(),
        remark: f.remark.trim()
      };
      overlayUpsert('c01-kpi', updated, true);
      addTrace(traceScope('grc-kpi', updated.id), '编辑指标', `${updated.code} ${updated.name}`);
      toastOk('指标已更新（演示内存态，刷新复位）');
      if (detail.item?.id === updated.id) detail.item = updated;
      if (selected.value?.id === updated.id) selected.value = updated;
    } else {
      await grcMainApi.kpi.create({
        name: f.name.trim(),
        category: f.category,
        target: f.target,
        actual: f.actual,
        unit: f.unit.trim() || '项',
        ownerName: f.ownerName.trim(),
        period: f.period.trim(),
        remark: f.remark.trim()
      });
      addTrace(traceScope('grc-kpi', '*'), '新增指标', f.name.trim());
      toastOk('指标已新增');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (k: Kpi) => h('span', { class: 'mono' }, k.code) },
  {
    title: '指标名称',
    key: 'name',
    minWidth: 180,
    render: (k: Kpi) => h('button', { class: 'link', type: 'button', onClick: () => openDetail(k) }, () => k.name)
  },
  {
    title: '类别',
    key: 'category',
    width: 100,
    render: (k: Kpi) => h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => CATEGORY_MAP[k.category])
  },
  { title: '目标', key: 'target', width: 90, render: (k: Kpi) => h('span', { class: 'num' }, `${k.target}${k.unit}`) },
  { title: '实际', key: 'actual', width: 90, render: (k: Kpi) => h('span', { class: 'num' }, `${k.actual}${k.unit}`) },
  {
    title: '达成率',
    key: 'achieve',
    width: 150,
    render: (k: Kpi) =>
      h('div', { class: 'bar-row' }, [
        h('div', { class: 'bar-track' }, [
          h('div', {
            class: 'bar-fill',
            style: { width: `${Math.min(100, achieve(k))}%`, background: barColor[achieveBar(k)] }
          })
        ]),
        h('span', { class: 'bar-num' }, `${achieve(k)}%`)
      ])
  },
  { title: '责任人', key: 'ownerName', width: 90 },
  {
    title: '操作',
    key: 'ops',
    width: 172,
    fixed: 'right' as const,
    render: (k: Kpi) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(k) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(k) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeKpi(k) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除指标「${k.name}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="内控 KPI"
    desc="内控成熟度、缺陷整改率、制度覆盖率、风险评估与自评完成率等关键指标的目标、实际与趋势跟踪"
  >
    <PageAiAdvice page-key="grc/kpi" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="类别"
          clearable
          :options="CATEGORY_OPTIONS"
          style="width: 140px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 指标名 / 责任人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportKpis">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增指标</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="kpi-grid">
        <div
          v-for="k in cards"
          :key="k.id"
          class="kpi-card kpi-def-card"
          @click="
            pick(k);
            openDetail(k);
          "
        >
          <div class="kpi-name">{{ k.name }}</div>
          <div class="kpi-nums">
            <span class="kpi-num">
              {{ k.actual }}
              <i>{{ k.unit }}</i>
            </span>
            <span class="kpi-target">目标 {{ k.target }}{{ k.unit }}</span>
          </div>
          <div class="bar-row">
            <div class="bar-track">
              <div
                class="bar-fill"
                :style="{ width: `${Math.min(100, achieve(k))}%`, background: barColor[achieveBar(k)] }"
              />
            </div>
            <span class="bar-num">{{ achieve(k) }}%</span>
          </div>
          <div class="kpi-foot">
            <NTag size="tiny" :bordered="false" type="info">{{ CATEGORY_MAP[k.category] }}</NTag>
            <span class="muted">{{ k.ownerName }}</span>
          </div>
        </div>
      </div>

      <div class="two-col">
        <PanelCard
          :title="selected ? `${selected.name} · 近 12 期趋势` : '指标趋势'"
          :extra="selected ? selected.period : ''"
        >
          <div v-if="selected && selected.trend.length" class="trend-box">
            <svg :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="trend-svg">
              <g v-for="t in yTicks(selected.trend)" :key="`t${t}`">
                <line
                  :x1="PAD_L"
                  :x2="SVG_W - PAD_R"
                  :y1="yAt(t, trendMin(selected.trend), trendMax(selected.trend))"
                  :y2="yAt(t, trendMin(selected.trend), trendMax(selected.trend))"
                  class="grid-line"
                />
                <text
                  :x="PAD_L - 6"
                  :y="yAt(t, trendMin(selected.trend), trendMax(selected.trend)) + 4"
                  class="axis-text"
                  text-anchor="end"
                >
                  {{ Math.round(t) }}
                </text>
              </g>
              <polyline
                :points="linePoints(selected.trend)"
                fill="none"
                stroke="var(--pv-primary)"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
              <circle
                v-for="(v, i) in selected.trend"
                :key="i"
                :cx="xAt(i, selected.trend.length)"
                :cy="yAt(v, trendMin(selected.trend), trendMax(selected.trend))"
                r="2.4"
                fill="var(--pv-primary)"
              />
            </svg>
          </div>
          <div v-else><NEmpty description="暂无趋势数据" size="small" /></div>
        </PanelCard>

        <PanelCard title="指标概览" :extra="`达标 ${onTarget} / ${cards.length}`">
          <div v-for="k in cards.slice(0, 5)" :key="k.id" class="overview-row">
            <span class="ov-name">{{ k.name }}</span>
            <div class="bar-row small">
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :style="{ width: `${Math.min(100, achieve(k))}%`, background: barColor[achieveBar(k)] }"
                />
              </div>
              <span class="bar-num">{{ achieve(k) }}%</span>
            </div>
          </div>
          <NEmpty v-if="!cards.length" description="暂无指标概览" size="small" />
        </PanelCard>
      </div>

      <PanelCard title="指标明细" :extra="rangeText">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="980"
          :row-key="(r: Kpi) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的指标" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">新增指标</NButton>
            </NEmpty>
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">{{ CATEGORY_MAP[detail.item.category] }}</NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.period }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>目标值</label>
            {{ detail.item.target }}{{ detail.item.unit }}
          </div>
          <div>
            <label>实际值</label>
            {{ detail.item.actual }}{{ detail.item.unit }}
          </div>
          <div>
            <label>达成率</label>
            {{ achieve(detail.item) }}%
          </div>
        </div>
        <div class="d-block">
          <label>近 12 期趋势</label>
          <div v-if="detail.item.trend.length" class="trend-box">
            <svg :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="trend-svg">
              <g v-for="t in yTicks(detail.item.trend)" :key="`t${t}`">
                <line
                  :x1="PAD_L"
                  :x2="SVG_W - PAD_R"
                  :y1="yAt(t, trendMin(detail.item.trend), trendMax(detail.item.trend))"
                  :y2="yAt(t, trendMin(detail.item.trend), trendMax(detail.item.trend))"
                  class="grid-line"
                />
                <text
                  :x="PAD_L - 6"
                  :y="yAt(t, trendMin(detail.item.trend), trendMax(detail.item.trend)) + 4"
                  class="axis-text"
                  text-anchor="end"
                >
                  {{ Math.round(t) }}
                </text>
              </g>
              <polyline
                :points="linePoints(detail.item.trend)"
                fill="none"
                stroke="var(--pv-primary)"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
              <circle
                v-for="(v, i) in detail.item.trend"
                :key="i"
                :cx="xAt(i, detail.item.trend.length)"
                :cy="yAt(v, trendMin(detail.item.trend), trendMax(detail.item.trend))"
                r="2.4"
                fill="var(--pv-primary)"
              />
            </svg>
          </div>
          <div v-else><NEmpty description="暂无趋势数据" size="small" /></div>
          <div class="trend-edit">
            <NInputNumber
              v-model:value="trendInput"
              size="tiny"
              :min="0"
              :show-button="false"
              placeholder="录入本期数值"
              style="width: 150px"
            />
            <NButton size="tiny" type="primary" ghost @click="addTrendPoint">追加趋势点</NButton>
          </div>
          <div v-if="detail.item.trend.length" class="trend-chips">
            <NTag
              v-for="(v, i) in detail.item.trend"
              :key="`${i}-${v}`"
              size="small"
              :bordered="false"
              closable
              @close="removeTrendPoint(i)"
            >
              P{{ i + 1 }}：{{ v }}
            </NTag>
          </div>
        </div>
        <div class="d-block">
          <label>口径说明</label>
          <p>{{ detail.item.remark || '-' }}</p>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-kpi" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportKpis">导出台账</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑指标</NButton>
            <NPopconfirm @positive-click="removeKpi(detail.item)">
              <template #trigger>
                <NButton size="small" type="error">删除</NButton>
              </template>
              确认删除该指标？删除仅在当前演示会话生效。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑指标 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑内控指标' : '新增内控指标'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            指标名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>类别</label>
          <NSelect v-model:value="modal.form.category" size="small" :options="CATEGORY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>单位</label>
          <NInput v-model:value="modal.form.unit" size="small" placeholder="% / 级 / 项" />
        </div>
        <div class="f-row">
          <label>目标值</label>
          <NInputNumber
            v-model:value="modal.form.target"
            size="small"
            :min="0"
            :show-button="false"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>实际值</label>
          <NInputNumber
            v-model:value="modal.form.actual"
            size="small"
            :min="0"
            :show-button="false"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" />
        </div>
        <div class="f-row">
          <label>周期</label>
          <NInput v-model:value="modal.form.period" size="small" />
        </div>
        <div class="f-row span2">
          <label>口径说明</label>
          <NInput v-model:value="modal.form.remark" type="textarea" :rows="2" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: 10px;
  cursor: pointer;
  min-width: 0;
}
.kpi-card:hover {
  border-color: var(--pv-primary);
}
.kpi-name {
  font-size: 13px;
  color: var(--pv-text-2);
}
.kpi-nums {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.kpi-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-num i {
  font-style: normal;
  font-size: 12px;
  color: var(--pv-muted);
  margin-left: 2px;
}
.kpi-target {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bar-row.small {
  flex: 1 1 auto;
}
.bar-track {
  flex: 1 1 auto;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.bar-num {
  flex: 0 0 44px;
  font-size: 12px;
  color: var(--pv-text-2);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.overview-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.ov-name {
  flex: 0 0 160px;
  font-size: 12px;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.trend-box {
  min-width: 0;
}
.trend-svg {
  width: 100%;
  height: auto;
  display: block;
}
.grid-line {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.trend-edit {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.trend-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
</style>
