<script setup lang="ts">
// 20261225-chenweihua：FE-W20-02 指标穿透（指标列表 + 下级单位值对比下钻 + 异常线索台账）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { penCoreApi } from '../api/pen-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { CLUE_LEVEL_MAP, METRIC_CATEGORY_MAP, TRACE_STATUS_MAP } from '../demo/ext/pen-core';
import type { ClueLevel, MetricCategory, PenClue, PenMetric, PenMetricUnit } from '../demo/ext/pen-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { requireFields, uid, useDepthTrail } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditPenMetric' });

const loading = ref(false);
const err = ref('');
const all = ref<PenMetric[]>([]);
const allClues = ref<PenClue[]>([]);
const selectedId = ref('');
const selected = ref<PenMetric | null>(null);
const detailLoading = ref(false);
const drillLoading = ref(false);
const query = reactive({
  category: null as MetricCategory | null,
  keyword: '',
  unit: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const clues = computed<PenClue[]>(() =>
  allClues.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize)
);
const clueTotal = computed(() => allClues.value.length);

const CATEGORY_OPTIONS = (Object.keys(METRIC_CATEGORY_MAP) as MetricCategory[]).map(k => ({
  label: METRIC_CATEGORY_MAP[k],
  value: k
}));

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return all.value.filter(m => {
    if (query.category && m.category !== query.category) return false;
    if (text && !m.name.toLowerCase().includes(text) && !m.code.toLowerCase().includes(text)) return false;
    return true;
  });
});

const rows = computed(() => filtered.value.slice((query.pageNum - 1) * query.pageSize, query.pageNum * query.pageSize));

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const cluePageCount = computed(() => Math.max(1, Math.ceil(clueTotal.value / query.pageSize)));

const kpi = computed(() => {
  const abnormal = all.value.reduce((s, m) => s + m.units.filter(u => u.abnormal).length, 0);
  const high = allClues.value.filter(c => c.level === 'HIGH').length;
  return { metrics: all.value.length, abnormal, high };
});

function levelTagType(l: ClueLevel): 'error' | 'warning' | 'default' {
  if (l === 'HIGH') return 'error';
  if (l === 'MID') return 'warning';
  return 'default';
}

function statusTagType(s: PenClue['status']): 'warning' | 'info' | 'success' | 'default' {
  if (s === 'PENDING') return 'warning';
  if (s === 'CHECKING') return 'info';
  if (s === 'RECTIFIED') return 'success';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await penCoreApi.metric.page({ pageNum: 1, pageSize: 500 });
    all.value = page.rows;
    if (!selectedId.value && rows.value.length) await selectMetric(rows.value[0].id);
    await loadAllClues();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

/** KPI 与导出使用全量线索，避免仅统计当前分页；线索增删改在前端内存态进行 */
async function loadAllClues(): Promise<void> {
  try {
    const page = await penCoreApi.metric.cluePage({ pageNum: 1, pageSize: 500 });
    allClues.value = page.rows || [];
  } catch (e) {
    toastError(e);
  }
}

async function selectMetric(id: string): Promise<void> {
  selectedId.value = id;
  drillLoading.value = true;
  try {
    selected.value = await penCoreApi.metric.detail(id);
  } catch (e) {
    toastError(e);
  } finally {
    drillLoading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.category = null;
  query.keyword = '';
  query.unit = null;
  query.pageNum = 1;
  load();
}

const drawer = reactive({ show: false, item: null as PenMetric | null });

async function openDrawer(item: PenMetric): Promise<void> {
  detailLoading.value = true;
  try {
    drawer.item = await penCoreApi.metric.detail(item.id);
    drawer.show = true;
  } catch (e) {
    toastError(e);
  } finally {
    detailLoading.value = false;
  }
}

const unitOptions = computed(() => {
  const set = new Set<string>();
  all.value.forEach(m => m.units.forEach(u => set.add(u.orgName)));
  return [...set].map(v => ({ label: v, value: v }));
});

const drillUnits = computed<PenMetricUnit[]>(() => {
  if (!selected.value) return [];
  const list = selected.value.units;
  return query.unit ? list.filter(u => u.orgName === query.unit) : list;
});

function barWidthPct(actual: number, target: number): number {
  if (!target || target <= 0) return actual > 0 ? 100 : 0;
  return Math.min(100, Math.max(0, (actual / target) * 100));
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 导出当前筛选的指标穿透台账 CSV（含下级单位值） */
function exportMetrics(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出指标');
    return;
  }
  const lines = [
    ['指标编号', '指标名称', '类别', '口径', '目标值', '单位', '负责人', '下级单位数', '异常单位数']
      .map(csvCell)
      .join(','),
    ...list.map(m =>
      [
        m.code,
        m.name,
        METRIC_CATEGORY_MAP[m.category],
        m.caliber,
        m.targetValue,
        m.unit,
        m.ownerName,
        m.units.length,
        m.units.filter(u => u.abnormal).length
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
  a.download = `指标穿透台账-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${list.length} 项指标`);
}

/** 导出全量异常线索 CSV */
function exportClues(): void {
  if (!allClues.value.length) {
    toastError('暂无异常线索可导出');
    return;
  }
  const metricName = (id: string): string => all.value.find(m => m.id === id)?.name || id;
  const lines = [
    ['线索编号', '所属指标', '下级单位', '实际值', '阈值', '等级', '状态', '日期'].map(csvCell).join(','),
    ...allClues.value.map(c =>
      [
        c.id,
        metricName(c.metricId),
        c.orgName,
        c.actual,
        c.threshold,
        CLUE_LEVEL_MAP[c.level],
        TRACE_STATUS_MAP[c.status],
        c.at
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
  a.download = `穿透异常线索-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk(`已导出 ${allClues.value.length} 条异常线索`);
}

const { trailMap, ensure: ensureTrail, log: logTrail } = useDepthTrail();

function syncMetricView(id: string): void {
  const m = all.value.find(x => x.id === id) || null;
  if (selected.value?.id === id) selected.value = m;
  if (drawer.item?.id === id) drawer.item = m;
}

// ---------------- 指标维护 ----------------

const metricModal = reactive({
  show: false,
  editId: '',
  saving: false,
  form: {
    code: '',
    name: '',
    category: 'FINANCE' as MetricCategory,
    caliber: '',
    targetValue: 0,
    unit: '',
    ownerName: ''
  }
});

function openMetricCreate(): void {
  metricModal.editId = '';
  metricModal.form = {
    code: `MET-${Date.now().toString(36).toUpperCase()}`,
    name: '',
    category: 'FINANCE',
    caliber: '',
    targetValue: 0,
    unit: '万元',
    ownerName: ''
  };
  metricModal.show = true;
}

function openMetricEdit(m: PenMetric): void {
  metricModal.editId = m.id;
  metricModal.form = {
    code: m.code,
    name: m.name,
    category: m.category,
    caliber: m.caliber,
    targetValue: m.targetValue,
    unit: m.unit,
    ownerName: m.ownerName
  };
  metricModal.show = true;
}

function submitMetric(): void {
  const f = metricModal.form;
  const errMsg = requireFields(f as unknown as Record<string, unknown>, [
    ['code', '指标编号'],
    ['name', '指标名称'],
    ['caliber', '指标口径'],
    ['unit', '计量单位'],
    ['ownerName', '负责人']
  ]);
  if (errMsg) {
    toastError(errMsg);
    return;
  }
  if (typeof f.targetValue !== 'number' || f.targetValue < 0) {
    toastError('目标值需为不小于 0 的数字');
    return;
  }
  metricModal.saving = true;
  try {
    if (metricModal.editId) {
      const target = all.value.find(m => m.id === metricModal.editId);
      if (!target) throw new Error('指标不存在或已被删除');
      Object.assign(target, { ...f, updatedAt: new Date().toISOString().slice(0, 10) });
      logTrail(target.id, '编辑指标', `更新指标「${f.name}」口径与目标值`);
      syncMetricView(target.id);
      toastOk('指标已更新（演示内存态）');
    } else {
      const item: PenMetric = {
        id: uid('MET'),
        ...f,
        updatedAt: new Date().toISOString().slice(0, 10),
        units: []
      };
      all.value.unshift(item);
      logTrail(item.id, '新增指标', `登记指标「${f.name}」`);
      selectedId.value = item.id;
      selected.value = item;
      toastOk('指标已新增（演示内存态，刷新复位）');
    }
    metricModal.show = false;
  } catch (e) {
    toastError(e);
  } finally {
    metricModal.saving = false;
  }
}

function removeMetric(m: PenMetric): void {
  const idx = all.value.findIndex(x => x.id === m.id);
  if (idx >= 0) all.value.splice(idx, 1);
  allClues.value = allClues.value.filter(c => c.metricId !== m.id);
  logTrail(m.id, '删除指标', `删除指标「${m.name}」及其线索`);
  if (selectedId.value === m.id) {
    selectedId.value = all.value[0]?.id || '';
    selected.value = all.value[0] || null;
  }
  if (drawer.item?.id === m.id) drawer.show = false;
  toastOk('指标已删除（演示内存态）');
}

// ---------------- 异常线索维护 ----------------

const CLUE_FLOW: Record<PenClue['status'], PenClue['status'] | null> = {
  PENDING: 'CHECKING',
  CHECKING: 'RECTIFIED',
  RECTIFIED: 'CLOSED',
  CLOSED: null
};
const CLUE_NEXT_LABEL: Record<PenClue['status'], string> = {
  PENDING: '开始核查',
  CHECKING: '核查完成·整改',
  RECTIFIED: '复核销号',
  CLOSED: '已销号'
};

const clueModal = reactive({
  show: false,
  editId: '',
  saving: false,
  form: {
    metricId: '',
    orgName: '',
    actual: 0,
    threshold: 0,
    level: 'MID' as ClueLevel,
    status: 'PENDING' as PenClue['status'],
    at: new Date().toISOString().slice(0, 10),
    summary: ''
  }
});

function openClueCreate(metricId?: string): void {
  clueModal.editId = '';
  clueModal.form = {
    metricId: metricId || selectedId.value || all.value[0]?.id || '',
    orgName: '',
    actual: 0,
    threshold: selected.value?.targetValue || 0,
    level: 'MID',
    status: 'PENDING',
    at: new Date().toISOString().slice(0, 10),
    summary: ''
  };
  clueModal.show = true;
}

function openClueEdit(c: PenClue): void {
  ensureClueTrail(c);
  clueModal.editId = c.id;
  clueModal.form = {
    metricId: c.metricId,
    orgName: c.orgName,
    actual: c.actual,
    threshold: c.threshold,
    level: c.level,
    status: c.status,
    at: c.at,
    summary: c.summary
  };
  clueModal.show = true;
}

function submitClue(): void {
  const f = clueModal.form;
  const errMsg = requireFields(f as unknown as Record<string, unknown>, [
    ['metricId', '所属指标'],
    ['orgName', '下级单位'],
    ['at', '日期'],
    ['summary', '线索说明']
  ]);
  if (errMsg) {
    toastError(errMsg);
    return;
  }
  if (typeof f.actual !== 'number' || f.actual < 0 || typeof f.threshold !== 'number' || f.threshold < 0) {
    toastError('实际值与阈值需为不小于 0 的数字');
    return;
  }
  clueModal.saving = true;
  try {
    if (clueModal.editId) {
      const target = allClues.value.find(c => c.id === clueModal.editId);
      if (!target) throw new Error('线索不存在或已被删除');
      Object.assign(target, { ...f });
      logTrail(target.id, '编辑线索', `更新「${target.orgName}」异常线索`);
      toastOk('线索已更新（演示内存态）');
    } else {
      const item: PenClue = { id: uid('CLUE'), ...f };
      allClues.value.unshift(item);
      logTrail(item.id, '登记异常线索', `${item.orgName} 实际 ${item.actual} / 阈值 ${item.threshold}`);
      toastOk('线索已登记（演示内存态，刷新复位）');
    }
    clueModal.show = false;
  } catch (e) {
    toastError(e);
  } finally {
    clueModal.saving = false;
  }
}

function removeClue(c: PenClue): void {
  const idx = allClues.value.findIndex(x => x.id === c.id);
  if (idx >= 0) allClues.value.splice(idx, 1);
  logTrail(c.id, '删除线索', `删除「${c.orgName}」异常线索`);
  toastOk('线索已删除（演示内存态）');
}

function advanceClue(c: PenClue): void {
  const next = CLUE_FLOW[c.status];
  if (!next) {
    toastError('该线索已销号关闭，不可继续流转');
    return;
  }
  const prev = c.status;
  c.status = next;
  logTrail(c.id, '状态流转', `${TRACE_STATUS_MAP[prev]} → ${TRACE_STATUS_MAP[next]}`);
  toastOk(`已流转为「${TRACE_STATUS_MAP[next]}」`);
}

function ensureClueTrail(c: PenClue): void {
  if (!ensureTrail(c.id).length) logTrail(c.id, '线索登记', `登记于 ${c.at}，等级 ${CLUE_LEVEL_MAP[c.level]}`);
}

// ---------------- 下级单位值维护（指标子表） ----------------

const unitModal = reactive({
  show: false,
  editOrg: '',
  targetId: '',
  saving: false,
  form: { orgName: '', actual: 0, abnormal: false }
});

function openUnitCreate(m: PenMetric): void {
  unitModal.editOrg = '';
  unitModal.targetId = m.id;
  unitModal.form = { orgName: '', actual: 0, abnormal: false };
  unitModal.show = true;
}

function openUnitEdit(m: PenMetric, u: PenMetricUnit): void {
  unitModal.targetId = m.id;
  unitModal.editOrg = u.orgName;
  unitModal.form = { orgName: u.orgName, actual: u.actual, abnormal: u.abnormal };
  unitModal.show = true;
}

function submitUnit(): void {
  const m = all.value.find(x => x.id === unitModal.targetId);
  if (!m) {
    toastError('指标不存在');
    return;
  }
  const f = unitModal.form;
  if (!f.orgName.trim()) {
    toastError('请填写下级单位名称');
    return;
  }
  if (typeof f.actual !== 'number' || f.actual < 0) {
    toastError('实际值需为不小于 0 的数字');
    return;
  }
  if (unitModal.editOrg) {
    const u = m.units.find(x => x.orgName === unitModal.editOrg);
    if (u) Object.assign(u, { orgName: f.orgName.trim(), actual: f.actual, abnormal: f.abnormal });
    logTrail(m.id, '维护下级单位值', `更新 ${f.orgName} 实际值 ${f.actual}`);
  } else {
    if (m.units.some(x => x.orgName === f.orgName.trim())) {
      toastError('该下级单位已存在，请勿重复添加');
      return;
    }
    m.units.push({ orgName: f.orgName.trim(), actual: f.actual, abnormal: f.abnormal });
    logTrail(m.id, '新增下级单位值', `新增 ${f.orgName} 实际值 ${f.actual}`);
  }
  syncMetricView(m.id);
  unitModal.show = false;
  toastOk('下级单位值已保存（演示内存态）');
}

function removeUnit(m: PenMetric, u: PenMetricUnit): void {
  m.units = m.units.filter(x => x.orgName !== u.orgName);
  logTrail(m.id, '删除下级单位值', `移除 ${u.orgName}`);
  syncMetricView(m.id);
  toastOk('已移除该下级单位值');
}

const metricColumns = [
  {
    title: '指标名称',
    key: 'name',
    minWidth: 200,
    render: (m: PenMetric) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => selectMetric(m.id) }, () => m.name),
        h('div', { class: 'sub-text' }, m.code)
      ])
  },
  { title: '口径', key: 'caliber', minWidth: 180, ellipsis: { tooltip: true } },
  {
    title: '类别',
    key: 'category',
    width: 100,
    render: (m: PenMetric) =>
      h(NTag, { size: 'tiny', bordered: false, type: 'info' }, () => METRIC_CATEGORY_MAP[m.category])
  },
  {
    title: '目标值',
    key: 'targetValue',
    width: 110,
    align: 'right' as const,
    render: (m: PenMetric) => h('span', { class: 'num' }, `${m.targetValue}${m.unit}`)
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    fixed: 'right' as const,
    render: (m: PenMetric) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => selectMetric(m.id) }, () => '下钻'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDrawer(m) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openMetricEdit(m) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeMetric(m) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除指标「${m.name}」？其异常线索将一并移除。`
          }
        )
      ])
  }
];

const clueColumns = [
  { title: '编号', key: 'id', width: 130, render: (c: PenClue) => h('span', { class: 'mono' }, c.id) },
  {
    title: '所属指标',
    key: 'metricId',
    minWidth: 160,
    render: (c: PenClue) => rows.value.find(m => m.id === c.metricId)?.name || c.metricId
  },
  { title: '下级单位', key: 'orgName', width: 140 },
  {
    title: '实际值',
    key: 'actual',
    width: 100,
    align: 'right' as const,
    render: (c: PenClue) => h('span', { class: ['num', { bad: c.level === 'HIGH' }] }, String(c.actual))
  },
  {
    title: '阈值',
    key: 'threshold',
    width: 90,
    align: 'right' as const,
    render: (c: PenClue) => h('span', { class: 'num' }, String(c.threshold))
  },
  {
    title: '等级',
    key: 'level',
    width: 80,
    render: (c: PenClue) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelTagType(c.level) }, () => CLUE_LEVEL_MAP[c.level])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (c: PenClue) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(c.status) }, () => TRACE_STATUS_MAP[c.status])
  },
  { title: '日期', key: 'at', width: 110 },
  {
    title: '操作',
    key: 'ops',
    width: 220,
    fixed: 'right' as const,
    render: (c: PenClue) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', disabled: c.status === 'CLOSED', onClick: () => advanceClue(c) },
          () => CLUE_NEXT_LABEL[c.status]
        ),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openClueEdit(c) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeClue(c) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除线索「${c.orgName}」？`
          }
        )
      ])
  }
];

function metricRowClass(m: PenMetric): string {
  return selectedId.value === m.id ? 'on' : '';
}

onMounted(load);
</script>

<template>
  <AuditPage title="指标穿透" desc="穿透指标口径、目标值与下级单位实际值对比，异常值标红并联动异常线索台账">
    <PageAiAdvice page-key="penetration/metric" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          clearable
          class="f-category"
          placeholder="指标类别"
          :options="CATEGORY_OPTIONS"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          clearable
          class="f-keyword"
          placeholder="指标名称 / 编号"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" type="primary" @click="openMetricCreate">新增指标</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <NSpin :show="loading">
      <div class="kpi">
        <div class="stat-card">
          <span class="stat-num">{{ kpi.metrics }}</span>
          <span class="stat-label">穿透指标</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.abnormal }}</span>
          <span class="stat-label">异常单位值</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ kpi.high }}</span>
          <span class="stat-label">高等级线索</span>
        </div>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="layout">
        <PanelCard title="穿透指标列表">
          <template #extra>
            <span class="pc-note">共 {{ filtered.length }} 条</span>
            <NButton size="tiny" type="primary" ghost @click="openMetricCreate">新增</NButton>
            <NButton size="tiny" ghost type="primary" @click="exportMetrics">导出 CSV</NButton>
          </template>
          <NDataTable
            class="dt"
            :columns="metricColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: PenMetric) => r.id"
            :row-class-name="metricRowClass"
          >
            <template #empty>
              <NEmpty description="暂无穿透指标" size="small" />
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页 · 共 {{ filtered.length }} 条</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
          </div>
        </PanelCard>

        <PanelCard v-if="selected" :title="`下钻：${selected.name}`">
          <template #extra>
            <span class="pc-note">目标值 {{ selected.targetValue }}{{ selected.unit }}</span>
          </template>
          <NSpin :show="drillLoading">
            <AuditFilterBar>
              <NSelect
                v-model:value="query.unit"
                size="small"
                clearable
                class="f-unit"
                placeholder="下级单位"
                :options="unitOptions"
              />
            </AuditFilterBar>
            <div v-for="u in drillUnits" :key="u.orgName" class="bar-item">
              <div class="bar-line">
                <span class="bar-org">{{ u.orgName }}</span>
                <span class="bar-val" :class="{ bad: u.abnormal }">{{ u.actual }}{{ selected.unit }}</span>
              </div>
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :class="{ bad: u.abnormal }"
                  :style="{ width: `${barWidthPct(u.actual, selected.targetValue)}%` }"
                />
              </div>
              <div class="bar-note">目标值 {{ selected.targetValue }}{{ selected.unit }}</div>
            </div>
            <NEmpty v-if="!drillUnits.length" description="该指标暂无下级单位数据" size="small" />
          </NSpin>
        </PanelCard>
      </div>

      <PanelCard title="异常线索台账">
        <template #extra>
          <span class="pc-note">共 {{ clueTotal }} 条</span>
          <NButton size="tiny" type="primary" ghost @click="openClueCreate()">新增线索</NButton>
          <NButton size="tiny" ghost type="primary" @click="exportClues">导出线索 CSV</NButton>
        </template>
        <NDataTable
          class="dt"
          :columns="clueColumns"
          :data="clues"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: PenClue) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无异常线索" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">第 {{ query.pageNum }} / {{ cluePageCount }} 页 · 共 {{ clueTotal }} 条</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
          <NButton size="tiny" :disabled="query.pageNum >= cluePageCount" @click="query.pageNum += 1">下一页</NButton>
        </div>
      </PanelCard>

      <NDrawer v-model:show="drawer.show" :width="560" placement="right">
        <NDrawerContent v-if="drawer.item" :title="drawer.item.name" closable>
          <NSpin :show="detailLoading">
            <div class="d-grid">
              <div>
                <label>编号</label>
                {{ drawer.item.code }}
              </div>
              <div>
                <label>类别</label>
                {{ METRIC_CATEGORY_MAP[drawer.item.category] }}
              </div>
              <div>
                <label>目标值</label>
                {{ drawer.item.targetValue }}{{ drawer.item.unit }}
              </div>
              <div>
                <label>负责人</label>
                {{ drawer.item.ownerName }}
              </div>
              <div>
                <label>更新时间</label>
                {{ drawer.item.updatedAt }}
              </div>
            </div>
            <div class="d-block">
              <label>指标口径</label>
              <p>{{ drawer.item.caliber }}</p>
            </div>
            <div class="d-block">
              <div class="block-head">
                <label>下级单位实际值（子表维护）</label>
                <NButton size="tiny" type="primary" ghost @click="openUnitCreate(drawer.item)">新增单位值</NButton>
              </div>
              <div v-if="drawer.item.units.length">
                <div v-for="u in drawer.item.units" :key="u.orgName" class="clue-row">
                  <span>{{ u.orgName }}</span>
                  <span class="unit-ops">
                    <span class="num" :class="{ bad: u.abnormal }">{{ u.actual }}{{ drawer.item.unit }}</span>
                    <NButton text type="primary" size="tiny" @click="openUnitEdit(drawer.item, u)">编辑</NButton>
                    <NPopconfirm @positive-click="removeUnit(drawer.item, u)">
                      <template #trigger>
                        <NButton text type="error" size="tiny">移除</NButton>
                      </template>
                      确认移除「{{ u.orgName }}」的单位值？
                    </NPopconfirm>
                  </span>
                </div>
              </div>
              <NEmpty v-else description="暂无下级单位数据，可点击右上角新增" size="small" />
            </div>
            <div class="d-block">
              <label>维护轨迹</label>
              <ul v-if="trailMap.get(drawer.item.id)?.length" class="trail-list">
                <li v-for="t in trailMap.get(drawer.item.id)" :key="t.id" class="trail-item">
                  <div class="trail-head">
                    <span class="trail-action">{{ t.action }}</span>
                    <span class="trail-meta">{{ t.at }} · {{ t.operator }}</span>
                  </div>
                  <p v-if="t.detail" class="trail-detail">{{ t.detail }}</p>
                </li>
              </ul>
              <NEmpty v-else description="暂无维护轨迹" size="small" />
            </div>
          </NSpin>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="drawer.show = false">关闭</NButton>
              <NButton size="small" type="primary" ghost @click="openClueCreate(drawer.item.id)">登记线索</NButton>
              <NButton size="small" type="primary" @click="openMetricEdit(drawer.item)">编辑指标</NButton>
              <NPopconfirm @positive-click="removeMetric(drawer.item)">
                <template #trigger>
                  <NButton size="small" type="error" ghost>删除指标</NButton>
                </template>
                确认删除该指标及其全部异常线索？
              </NPopconfirm>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>

      <!-- 指标新增/编辑 -->
      <NDrawer v-model:show="metricModal.show" :width="560" placement="right">
        <NDrawerContent :title="metricModal.editId ? '编辑穿透指标' : '新增穿透指标'" closable>
          <NForm label-placement="left" label-width="92" size="small">
            <NFormItem label="指标编号" required>
              <NInput v-model:value="metricModal.form.code" />
            </NFormItem>
            <NFormItem label="指标名称" required>
              <NInput v-model:value="metricModal.form.name" />
            </NFormItem>
            <NFormItem label="指标类别" required>
              <NSelect v-model:value="metricModal.form.category" :options="CATEGORY_OPTIONS" />
            </NFormItem>
            <NFormItem label="指标口径" required>
              <NInput v-model:value="metricModal.form.caliber" type="textarea" :rows="3" />
            </NFormItem>
            <NFormItem label="目标值">
              <NInputNumber v-model:value="metricModal.form.targetValue" :min="0" class="full-w" />
            </NFormItem>
            <NFormItem label="计量单位" required>
              <NInput v-model:value="metricModal.form.unit" placeholder="如：万元 / % / 次" />
            </NFormItem>
            <NFormItem label="负责人" required>
              <NInput v-model:value="metricModal.form.ownerName" />
            </NFormItem>
          </NForm>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="metricModal.show = false">取消</NButton>
              <NButton size="small" type="primary" :loading="metricModal.saving" @click="submitMetric">保存</NButton>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>

      <!-- 线索新增/编辑 -->
      <NDrawer v-model:show="clueModal.show" :width="560" placement="right">
        <NDrawerContent :title="clueModal.editId ? '编辑异常线索' : '登记异常线索'" closable>
          <NForm label-placement="left" label-width="92" size="small">
            <NFormItem label="所属指标" required>
              <NSelect
                v-model:value="clueModal.form.metricId"
                :options="all.map(m => ({ label: `${m.name}（${m.code}）`, value: m.id }))"
              />
            </NFormItem>
            <NFormItem label="下级单位" required>
              <NInput v-model:value="clueModal.form.orgName" />
            </NFormItem>
            <NFormItem label="实际值">
              <NInputNumber v-model:value="clueModal.form.actual" :min="0" class="full-w" />
            </NFormItem>
            <NFormItem label="阈值">
              <NInputNumber v-model:value="clueModal.form.threshold" :min="0" class="full-w" />
            </NFormItem>
            <NFormItem label="风险等级">
              <NSelect
                v-model:value="clueModal.form.level"
                :options="
                  (Object.keys(CLUE_LEVEL_MAP) as ClueLevel[]).map(k => ({ label: CLUE_LEVEL_MAP[k], value: k }))
                "
              />
            </NFormItem>
            <NFormItem label="状态">
              <NSelect
                v-model:value="clueModal.form.status"
                :options="
                  (Object.keys(TRACE_STATUS_MAP) as PenClue['status'][]).map(k => ({
                    label: TRACE_STATUS_MAP[k],
                    value: k
                  }))
                "
              />
            </NFormItem>
            <NFormItem label="日期" required>
              <NInput v-model:value="clueModal.form.at" placeholder="YYYY-MM-DD" />
            </NFormItem>
            <NFormItem label="线索说明" required>
              <NInput v-model:value="clueModal.form.summary" type="textarea" :rows="3" />
            </NFormItem>
          </NForm>
          <div v-if="clueModal.editId" class="d-block">
            <label>处理轨迹</label>
            <ul v-if="trailMap.get(clueModal.editId)?.length" class="trail-list">
              <li v-for="t in trailMap.get(clueModal.editId)" :key="t.id" class="trail-item">
                <div class="trail-head">
                  <span class="trail-action">{{ t.action }}</span>
                  <span class="trail-meta">{{ t.at }} · {{ t.operator }}</span>
                </div>
                <p v-if="t.detail" class="trail-detail">{{ t.detail }}</p>
              </li>
            </ul>
            <NEmpty v-else description="暂无轨迹" size="small" />
          </div>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="clueModal.show = false">取消</NButton>
              <NButton size="small" type="primary" :loading="clueModal.saving" @click="submitClue">保存</NButton>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>

      <!-- 下级单位值新增/编辑 -->
      <NDrawer v-model:show="unitModal.show" :width="480" placement="right">
        <NDrawerContent :title="unitModal.editOrg ? '编辑下级单位值' : '新增下级单位值'" closable>
          <NForm label-placement="left" label-width="92" size="small">
            <NFormItem label="单位名称" required>
              <NInput v-model:value="unitModal.form.orgName" />
            </NFormItem>
            <NFormItem label="实际值">
              <NInputNumber v-model:value="unitModal.form.actual" :min="0" class="full-w" />
            </NFormItem>
            <NFormItem label="是否异常">
              <NSelect
                :value="unitModal.form.abnormal ? 'true' : 'false'"
                :options="[
                  { label: '异常（标红）', value: 'true' },
                  { label: '正常', value: 'false' }
                ]"
                @update:value="v => (unitModal.form.abnormal = v === 'true')"
              />
            </NFormItem>
          </NForm>
          <template #footer>
            <div class="drawer-footer">
              <NButton size="small" @click="unitModal.show = false">取消</NButton>
              <NButton size="small" type="primary" @click="submitUnit">保存</NButton>
            </div>
          </template>
        </NDrawerContent>
      </NDrawer>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.kpi {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.f-category {
  width: 150px;
}
.f-keyword {
  width: 200px;
}
.f-unit {
  width: 180px;
}
.pc-note {
  font-size: 12px;
  color: var(--pv-muted);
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
.dt :deep(.n-data-table-tr.on .n-data-table-td) {
  background: var(--pv-primary-soft);
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.bad {
  color: var(--pv-error);
  font-weight: 600;
}
.dt :deep(.bad) {
  color: var(--pv-error);
  font-weight: 600;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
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
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.bar-item {
  margin-bottom: 12px;
}
.bar-line {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  margin-bottom: 4px;
}
.bar-org {
  color: var(--pv-text);
}
.bar-val {
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.bar-fill.bad {
  background: var(--pv-error);
}
.bar-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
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
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 4px 0 12px;
  font-size: 12px;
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
  white-space: pre-wrap;
}
.clue-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-text-2);
}
.unit-ops {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.block-head label {
  margin-bottom: 0;
}
.drawer-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
.full-w {
  width: 100%;
}
.ops {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.trail-item {
  position: relative;
  padding: 8px 10px;
  background: var(--pv-fill);
  border-radius: 0 var(--pv-radius-sm) var(--pv-radius-sm) 0;
}
.trail-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.trail-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trail-meta {
  color: var(--pv-muted);
  font-size: 11px;
  white-space: nowrap;
}
.trail-detail {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.5;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
