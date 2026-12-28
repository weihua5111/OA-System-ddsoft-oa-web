<script setup lang="ts">
// 20261225-chenweihua：W19-02 经营绩效审计。
// 经营指标表（目标值 / 实际值 / 达成率，偏差 >10% 红标），单位 / 年度 + 关键词筛选与分页；
// 纯 CSS 目标—实际柱状对比图、指标详情抽屉、指标录入弹窗内存操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import { c10StratCoreApi, stratCoreApi } from '../api/strat-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { C10TraceList, createPageTrail, exportTableCsv, fileStamp } from '../demo/ext/depth-C10';
import type { PerfIndicator } from '../demo/ext/strat-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditStrategyPerformance' });

const pageTrail = createPageTrail();

const loading = ref(false);
const err = ref('');
const rows = ref<PerfIndicator[]>([]);
const total = ref(0);

const query = reactive({
  unit: null as string | null,
  year: null as number | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const unitOptions = computed(() => {
  const set = new Set(rows.value.map(r => r.unit));
  return [...set].map(u => ({ label: u, value: u }));
});
const yearOptions = computed(() => {
  const y = new Date().getFullYear();
  return [y, y - 1].map(v => ({ label: `${v} 年`, value: v }));
});

const overCount = computed(() => rows.value.filter(r => r.deviation > 10).length);

function barScale(v: number, target: number): number {
  const max = Math.max(Math.abs(target), Math.abs(v), 1);
  return Math.round((Math.abs(v) / max) * 100);
}

function deviationTagType(d: number): 'error' | 'warning' | 'success' {
  if (d > 10) return 'error';
  if (d > 5) return 'warning';
  return 'success';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await stratCoreApi.perf.page({
      unit: query.unit || undefined,
      year: query.year || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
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
  query.unit = null;
  query.year = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as PerfIndicator | null });

function openDetail(item: PerfIndicator): void {
  detail.item = item;
  detail.show = true;
}

// ---------------- 指标录入弹窗 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    unit: '',
    year: new Date().getFullYear(),
    indicator: '',
    unitLabel: '亿元',
    target: 0,
    actual: 0,
    note: ''
  }
});

function emptyForm() {
  return {
    unit: '',
    year: new Date().getFullYear(),
    indicator: '',
    unitLabel: '亿元',
    target: 0,
    actual: 0,
    note: ''
  };
}

function openCreate(): void {
  modal.editingId = '';
  modal.form = emptyForm();
  modal.show = true;
}

function openEdit(item: PerfIndicator): void {
  modal.editingId = item.id;
  modal.form = {
    unit: item.unit,
    year: item.year,
    indicator: item.indicator,
    unitLabel: item.unitLabel,
    target: item.target,
    actual: item.actual,
    note: item.note
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.unit.trim()) {
    toastError('请填写考核单位');
    return;
  }
  if (!f.indicator.trim()) {
    toastError('请填写指标名称');
    return;
  }
  const target = Number(f.target);
  const actual = Number(f.actual);
  if (!Number.isFinite(target) || target <= 0) {
    toastError('目标值必须为大于 0 的数字');
    return;
  }
  if (!Number.isFinite(actual) || actual < 0) {
    toastError('实际值必须为不小于 0 的数字');
    return;
  }
  modal.saving = true;
  try {
    const cmd = { ...f, target, actual };
    if (modal.editingId) {
      await c10StratCoreApi.perf.update(modal.editingId, cmd);
      pageTrail.push('编辑绩效指标', f.indicator);
      toastOk('绩效指标已更新，达成率与偏差已重算');
    } else {
      await stratCoreApi.perf.create(cmd);
      pageTrail.push('录入绩效指标', f.indicator);
      toastOk('绩效指标已录入');
    }
    modal.show = false;
    await load();
    if (detail.item && detail.item.id === modal.editingId) {
      const fresh = rows.value.find(r => r.id === modal.editingId);
      if (fresh) detail.item = fresh;
    }
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removePerf(item: PerfIndicator): Promise<void> {
  try {
    await c10StratCoreApi.perf.remove(item.id);
    pageTrail.push('删除绩效指标', item.code);
    toastOk(`指标 ${item.code} 已删除`);
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  try {
    const page = await stratCoreApi.perf.page({
      unit: query.unit || undefined,
      year: query.year || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    exportTableCsv(
      `经营绩效指标-${fileStamp()}.csv`,
      [
        { title: '编号', key: 'code' },
        { title: '考核单位', key: 'unit' },
        { title: '年度', key: 'year' },
        { title: '指标', key: 'indicator' },
        { title: '单位', key: 'unitLabel' },
        { title: '目标值', key: 'target' },
        { title: '实际值', key: 'actual' },
        { title: '达成率(%)', key: 'attainment' },
        { title: '偏差(%)', key: 'deviation' },
        { title: '说明', key: 'note' }
      ],
      page.rows
    );
    toastOk(`已按当前筛选导出 ${page.rows.length} 项指标（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const perfColumns = [
  { title: '指标编号', key: 'code', width: 108, render: (r: PerfIndicator) => h('span', { class: 'mono' }, r.code) },
  { title: '考核单位', key: 'unit', minWidth: 140 },
  {
    title: '经营指标',
    key: 'indicator',
    minWidth: 150,
    render: (r: PerfIndicator) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.indicator)
  },
  { title: '单位', key: 'unitLabel', width: 96 },
  {
    title: '目标值',
    key: 'target',
    width: 92,
    render: (r: PerfIndicator) => h('span', { class: 'num' }, String(r.target))
  },
  {
    title: '实际值',
    key: 'actual',
    width: 92,
    render: (r: PerfIndicator) => h('span', { class: 'num' }, String(r.actual))
  },
  {
    title: '达成率',
    key: 'attainment',
    width: 100,
    render: (r: PerfIndicator) => h('span', { class: 'num' }, `${r.attainment}%`)
  },
  {
    title: '偏差',
    key: 'deviation',
    width: 100,
    render: (r: PerfIndicator) =>
      h(NTag, { size: 'tiny', bordered: false, type: deviationTagType(r.deviation) }, () => `${r.deviation}%`)
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: PerfIndicator) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removePerf(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除指标 ${r.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="经营绩效审计" desc="经营指标目标与实际达成对比、偏差预警与绩效责任跟踪；偏差超 10% 纳入红标关注">
    <PageAiAdvice page-key="strategy/performance" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.unit"
          size="small"
          placeholder="考核单位"
          clearable
          :options="unitOptions"
          class="w-180"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          class="w-110"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="单位 / 指标名称 / 备注"
          clearable
          class="w-220"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <span class="filter-tip">偏差超 10% 红标：{{ overCount }} 项</span>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增指标</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <div class="card">
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="perfColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: PerfIndicator) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无绩效指标数据，可录入目标与实际值" size="small">
                <NButton size="small" type="primary" @click="openCreate">新增指标</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </NSpin>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </div>

      <div class="card chart-card">
        <div class="card-title">目标 — 实际对比</div>
        <div class="legend">
          <span class="legend-item">
            <i class="lg-target" />
            目标值
          </span>
          <span class="legend-item">
            <i class="lg-actual" />
            实际值
          </span>
        </div>
        <div class="bar-list">
          <div v-for="r in rows" :key="r.id" class="bar-row">
            <div class="bar-head">
              <span class="bar-name">{{ r.unit }} · {{ r.indicator }}</span>
              <span class="bar-val">目标 {{ r.target }} / 实际 {{ r.actual }} {{ r.unitLabel }}</span>
            </div>
            <div class="bar-track">
              <i class="bar-target" :style="{ width: `${barScale(r.target, r.target)}%` }" />
            </div>
            <div class="bar-track">
              <i
                class="bar-actual"
                :class="{ over: r.deviation > 10 }"
                :style="{ width: `${barScale(r.actual, r.target)}%` }"
              />
            </div>
          </div>
          <div v-if="!rows.length && !loading"><NEmpty description="暂无对比数据" size="small" /></div>
        </div>
      </div>
    </div>

    <!-- 指标详情 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.unit }} · {{ detail.item.indicator }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="deviationTagType(detail.item.deviation)">
              偏差 {{ detail.item.deviation }}%
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ detail.item.year }} 年度</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>考核单位</label>
            {{ detail.item.unit }}
          </div>
          <div>
            <label>指标单位</label>
            {{ detail.item.unitLabel }}
          </div>
          <div>
            <label>目标值</label>
            {{ detail.item.target }}
          </div>
          <div>
            <label>实际值</label>
            {{ detail.item.actual }}
          </div>
          <div>
            <label>达成率</label>
            {{ detail.item.attainment }}%
          </div>
          <div>
            <label>偏差幅度</label>
            {{ detail.item.deviation }}%
          </div>
        </div>
        <div class="d-block">
          <label>近五期趋势</label>
          <div class="trend">
            <div v-for="(v, i) in detail.item.trend" :key="i" class="trend-item">
              <i
                class="trend-bar"
                :style="{ height: `${Math.max(12, barScale(v, Math.max(...detail.item.trend)))}%` }"
              />
              <span class="trend-val">{{ v }}</span>
            </div>
            <NEmpty v-if="!detail.item.trend.length" description="暂无趋势数据" size="small" />
          </div>
        </div>
        <div class="d-block">
          <label>指标说明</label>
          <p>{{ detail.item.note || '-' }}</p>
        </div>
        <div class="d-block">
          <label>操作轨迹（演示内存态，刷新复位）</label>
          <C10TraceList :items="pageTrail.items" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑</NButton>
            <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removePerf(detail.item!)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该绩效指标？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 指标录入 / 编辑 -->
    <NDrawer v-model:show="modal.show" :width="600" placement="right">
      <NDrawerContent :title="modal.editingId ? '编辑绩效指标' : '指标录入'" closable>
        <div class="form-grid">
          <div class="f-row">
            <label>
              考核单位
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.unit" size="small" placeholder="如：新能源事业部" />
          </div>
          <div class="f-row">
            <label>年度</label>
            <NSelect v-model:value="modal.form.year" size="small" :options="yearOptions" />
          </div>
          <div class="f-row">
            <label>
              指标名称
              <i>*</i>
            </label>
            <NInput v-model:value="modal.form.indicator" size="small" placeholder="如：营业收入" />
          </div>
          <div class="f-row">
            <label>指标单位</label>
            <NInput v-model:value="modal.form.unitLabel" size="small" placeholder="亿元 / %" />
          </div>
          <div class="f-row">
            <label>
              目标值
              <i>*</i>
            </label>
            <NInput v-model:number="modal.form.target" size="small" placeholder="数值" />
          </div>
          <div class="f-row">
            <label>
              实际值
              <i>*</i>
            </label>
            <NInput v-model:number="modal.form.actual" size="small" placeholder="数值" />
          </div>
          <div class="f-row span2">
            <label>指标说明</label>
            <NInput v-model:value="modal.form.note" type="textarea" size="small" :rows="3" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
    <SpecialMethodPanel type-key="strategy/performance" />
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.w-110 {
  width: 110px;
}
.w-180 {
  width: 180px;
}
.w-220 {
  width: 220px;
}
.filter-tip {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.chart-card {
  padding: 16px 20px;
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 12px;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.lg-target {
  width: 12px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.2);
}
.lg-actual {
  width: 12px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.7);
}
.bar-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.bar-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.bar-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.bar-name {
  font-size: 12px;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.bar-val {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.08);
  overflow: hidden;
}
.bar-target {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.2);
}
.bar-actual {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.7);
}
.bar-actual.over {
  background: rgb(var(--error-color) / 0.8);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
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
.trend {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  height: 72px;
}
.trend-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 36px;
}
.trend-bar {
  display: block;
  width: 20px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.6);
}
.trend-val {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
