<script setup lang="ts">
// 20261225-chenweihua：FE-W28-01 预警指标字典（KRI/KCI/KPI）。
// 分类 Tab + 状态/关键词筛选 + 分页列表；详情抽屉（口径/阈值/来源/当前值·预警值/SVG 趋势折线/版本历史）；
// 新增/编辑弹窗；启停确认；跳转指标×风险联动。数据出口：warnCoreApi.indicator。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import { warnCoreApi } from '../api/warn-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  type C08Trace,
  c08AppendTrace,
  c08DownloadCsv,
  c08Now,
  c08SubCreate,
  c08SubRecords,
  c08SubRemove,
  c08SubUpdate,
  c08Traces,
  useC08Selection
} from '../demo/ext/depth-C08';
import {
  INDICATOR_STATUS_MAP,
  type IndicatorStatus,
  type IndicatorVersion,
  WARN_CATEGORY_MAP,
  WARN_CATEGORY_OPTIONS,
  type WarnCategory,
  type WarnIndicator
} from '../demo/ext/warn-core';

defineOptions({ name: 'AuditWarnIndicator' });

const STORE = 'warn.indicator';
const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<WarnIndicator[]>([]);
const all = ref<WarnIndicator[]>([]);
const total = ref(0);
const togglingId = ref('');
const removingId = ref('');
const batchRemoving = ref(false);
const detailLoading = ref(false);
const { checkedKeys, onChecked, clear: clearChecked } = useC08Selection<WarnIndicator>();
const drawerTraces = ref<C08Trace[]>([]);
const historyRows = ref<Array<IndicatorVersion & { id?: string }>>([]);
const historyModal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: { version: '', changedBy: '', note: '' }
});

const query = reactive({
  category: null as WarnCategory | null,
  keyword: '',
  status: null as IndicatorStatus | null,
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

const stats = computed(() => ({
  total: all.value.length,
  enabled: all.value.filter(i => i.status === 'ENABLE').length,
  disabled: all.value.filter(i => i.status === 'DISABLE').length,
  categories: new Set(all.value.map(i => i.category)).size
}));

const tabs = computed(() => [
  { label: '全部', value: null as WarnCategory | null },
  ...WARN_CATEGORY_OPTIONS.map(o => ({ label: o.label, value: o.value as WarnCategory | null }))
]);

async function loadAll(): Promise<void> {
  const page = await warnCoreApi.indicator.page({ pageNum: 1, pageSize: 500 });
  all.value = page.rows || [];
  await load();
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await warnCoreApi.indicator.page({
      category: query.category,
      keyword: query.keyword.trim() || undefined,
      status: query.status,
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

onMounted(() => {
  loadAll().catch(e => {
    err.value = errText(e);
  });
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.status = null;
  query.pageNum = 1;
  load();
}

function switchTab(cat: WarnCategory | null): void {
  query.category = cat;
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as WarnIndicator | null });

function historyKey(id: string): string {
  return `${STORE}.history:${id}`;
}

function refreshDrawerExtras(): void {
  if (!detail.item) return;
  drawerTraces.value = c08Traces(STORE, detail.item.id);
  historyRows.value = c08SubRecords(
    historyKey(detail.item.id),
    detail.item.history as unknown as Array<Record<string, unknown>>
  ) as unknown as Array<IndicatorVersion & { id?: string }>;
}

async function openDetail(item: WarnIndicator): Promise<void> {
  detailLoading.value = true;
  try {
    detail.item = await warnCoreApi.indicator.detail(item.id);
    detail.show = true;
    refreshDrawerExtras();
  } catch (e) {
    toastError(e);
  } finally {
    detailLoading.value = false;
  }
}

async function reloadDetail(): Promise<void> {
  if (!detail.item) return;
  try {
    detail.item = await warnCoreApi.indicator.detail(detail.item.id);
    refreshDrawerExtras();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 删除 / 批量删除 ----------------

async function removeOne(item: WarnIndicator): Promise<void> {
  removingId.value = item.id;
  try {
    await warnCoreApi.indicator.remove(item.id);
    toastOk(`指标「${item.name}」已删除（演示内存态，刷新复位）`);
    if (detail.item?.id === item.id) detail.show = false;
    clearChecked();
    await loadAll();
  } catch (e) {
    toastError(e);
  } finally {
    removingId.value = '';
  }
}

async function batchRemove(): Promise<void> {
  const ids = checkedKeys.value;
  if (!ids.length) {
    toastError('请先勾选要删除的指标');
    return;
  }
  batchRemoving.value = true;
  const results = await Promise.allSettled(ids.map(id => warnCoreApi.indicator.remove(id)));
  const failed = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
  const ok = results.length - failed.length;
  batchRemoving.value = false;
  clearChecked();
  await loadAll();
  if (failed.length) {
    toastError(
      `已删除 ${ok} 项，${failed.length} 项被拦截：${failed[0].reason instanceof Error ? failed[0].reason.message : '存在引用关系'}`
    );
  } else {
    toastOk(`已批量删除 ${ok} 项指标（演示内存态）`);
  }
}

function exportOne(item: WarnIndicator): void {
  c08DownloadCsv(
    `预警指标-${item.code}`,
    [
      '指标编号',
      '指标名称',
      '类型',
      '分类',
      '单位',
      '当前值',
      '预警值',
      '阈值下限',
      '阈值上限',
      '状态',
      '频率',
      '数据来源',
      '责任人',
      '口径'
    ],
    [
      [
        item.code,
        item.name,
        item.kind,
        WARN_CATEGORY_MAP[item.category],
        item.unit,
        item.currentValue,
        item.warnValue,
        item.thresholdMin ?? '',
        item.thresholdMax ?? '',
        INDICATOR_STATUS_MAP[item.status],
        item.freq,
        item.dataSource,
        item.ownerName,
        item.caliber
      ]
    ]
  );
  c08AppendTrace(STORE, item.id, { action: '导出指标', note: '导出单条指标 CSV' });
  refreshDrawerExtras();
}

// ---------------- 版本历史子表维护 ----------------

function openHistoryCreate(): void {
  historyModal.mode = 'create';
  historyModal.id = '';
  historyModal.form = { version: '', changedBy: '', note: '' };
  historyModal.show = true;
}

function openHistoryEdit(row: IndicatorVersion & { id?: string }): void {
  historyModal.mode = 'edit';
  historyModal.id = row.id || '';
  historyModal.form = { version: row.version, changedBy: row.changedBy, note: row.note };
  historyModal.show = true;
}

async function submitHistory(): Promise<void> {
  if (!detail.item) return;
  const f = historyModal.form;
  if (!f.version.trim()) {
    toastError('请填写版本号（如 V1.1）');
    return;
  }
  if (!f.note.trim()) {
    toastError('请填写变更说明');
    return;
  }
  historyModal.saving = true;
  try {
    const key = historyKey(detail.item.id);
    if (historyModal.mode === 'create') {
      c08SubCreate(key, {
        version: f.version.trim(),
        changedAt: c08Now(),
        changedBy: f.changedBy.trim() || '审计管理员',
        note: f.note.trim()
      });
      c08AppendTrace(STORE, detail.item.id, { action: '登记版本记录', note: `${f.version.trim()}：${f.note.trim()}` });
    } else {
      c08SubUpdate(key, historyModal.id, {
        version: f.version.trim(),
        changedBy: f.changedBy.trim(),
        note: f.note.trim()
      });
      c08AppendTrace(STORE, detail.item.id, { action: '编辑版本记录', note: f.version.trim() });
    }
    historyModal.show = false;
    refreshDrawerExtras();
    toastOk('版本记录已保存（演示内存态）');
  } finally {
    historyModal.saving = false;
  }
}

function removeHistory(row: IndicatorVersion & { id?: string }): void {
  if (!detail.item) return;
  const id = row.id;
  if (!id) return;
  c08SubRemove(historyKey(detail.item.id), id);
  refreshDrawerExtras();
  toastOk('版本记录已删除');
}

function csvCell(v: string | number): string {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 按当前筛选导出指标字典 CSV（最多 500 条） */
async function exportIndicators(): Promise<void> {
  try {
    const page = await warnCoreApi.indicator.page({
      category: query.category,
      keyword: query.keyword.trim() || undefined,
      status: query.status,
      pageNum: 1,
      pageSize: 500
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下没有可导出的指标');
      return;
    }
    const lines = [
      [
        '指标编号',
        '指标名称',
        '类型',
        '分类',
        '单位',
        '当前值',
        '预警值',
        '阈值下限',
        '阈值上限',
        '状态',
        '频率',
        '数据来源',
        '责任人',
        '口径'
      ]
        .map(csvCell)
        .join(','),
      ...list.map(i =>
        [
          i.code,
          i.name,
          i.kind,
          WARN_CATEGORY_MAP[i.category],
          i.unit,
          i.currentValue,
          i.warnValue,
          i.thresholdMin ?? '',
          i.thresholdMax ?? '',
          INDICATOR_STATUS_MAP[i.status],
          i.freq,
          i.dataSource,
          i.ownerName,
          i.caliber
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
    a.download = `预警指标字典-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toastOk(`已导出 ${list.length} 项预警指标`);
  } catch (e) {
    toastError(e);
  }
}

const SVG_W = 480;
const SVG_H = 130;
const PAD = 16;

function trendPoints(trend: number[]): string {
  if (!trend.length) return '';
  const min = Math.min(...trend);
  const max = Math.max(...trend);
  const span = max - min || 1;
  return trend
    .map((v, i) => {
      const x = PAD + (i / (trend.length - 1)) * (SVG_W - PAD * 2);
      const y = SVG_H - PAD - ((v - min) / span) * (SVG_H - PAD * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function statusTagType(s: IndicatorStatus): 'success' | 'default' {
  return s === 'ENABLE' ? 'success' : 'default';
}

// ---------------- 新增 / 编辑 ----------------

const modal = reactive({
  show: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  saving: false,
  form: {
    name: '',
    category: 'FINANCE' as WarnCategory,
    kind: 'KRI' as 'KRI' | 'KCI' | 'KPI',
    caliber: '',
    unit: '',
    thresholdMin: null as number | null,
    thresholdMax: null as number | null,
    warnValue: 0,
    dataSource: '',
    freq: '月度',
    ownerName: ''
  }
});

function openCreate(): void {
  modal.mode = 'create';
  modal.id = '';
  modal.form = {
    name: '',
    category: query.category || 'FINANCE',
    kind: 'KRI',
    caliber: '',
    unit: '',
    thresholdMin: null,
    thresholdMax: null,
    warnValue: 0,
    dataSource: '',
    freq: '月度',
    ownerName: ''
  };
  modal.show = true;
}

function openEdit(item: WarnIndicator): void {
  modal.mode = 'edit';
  modal.id = item.id;
  modal.form = {
    name: item.name,
    category: item.category,
    kind: item.kind,
    caliber: item.caliber,
    unit: item.unit,
    thresholdMin: item.thresholdMin,
    thresholdMax: item.thresholdMax,
    warnValue: item.warnValue,
    dataSource: item.dataSource,
    freq: item.freq,
    ownerName: item.ownerName
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('请填写指标名称');
    return;
  }
  if (!f.unit.trim()) {
    toastError('请填写计量单位（如 % / 倍 / 天）');
    return;
  }
  if (!f.caliber.trim()) {
    toastError('请填写指标口径');
    return;
  }
  if (!f.dataSource.trim()) {
    toastError('请填写数据来源');
    return;
  }
  if (f.thresholdMin !== null && f.thresholdMax !== null && f.thresholdMin > f.thresholdMax) {
    toastError('阈值下限不能大于上限');
    return;
  }
  modal.saving = true;
  try {
    const cmd = { ...f };
    if (modal.mode === 'create') {
      const id = await warnCoreApi.indicator.create(cmd);
      c08AppendTrace(STORE, id, { action: '新增指标', note: `创建指标「${f.name.trim()}」` });
      toastOk('指标已创建（演示内存态）');
    } else {
      await warnCoreApi.indicator.update(modal.id, cmd);
      c08AppendTrace(STORE, modal.id, { action: '编辑指标', note: `更新指标「${f.name.trim()}」口径/阈值` });
      toastOk('指标已保存（演示内存态）');
    }
    modal.show = false;
    await loadAll();
    if (detail.show && detail.item && detail.item.id === modal.id) await reloadDetail();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 启停 ----------------

async function toggleStatus(item: WarnIndicator): Promise<void> {
  const next: IndicatorStatus = item.status === 'ENABLE' ? 'DISABLE' : 'ENABLE';
  togglingId.value = item.id;
  try {
    await warnCoreApi.indicator.status(item.id, next);
    c08AppendTrace(STORE, item.id, {
      action: next === 'ENABLE' ? '启用指标' : '停用指标',
      note: `状态变更为${next === 'ENABLE' ? '启用' : '停用'}`
    });
    toastOk(next === 'ENABLE' ? '指标已启用' : '指标已停用');
    await loadAll();
    if (detail.show && detail.item?.id === item.id) await reloadDetail();
  } catch (e) {
    toastError(e);
  } finally {
    togglingId.value = '';
  }
}

function goLinkage(): void {
  router.push('/audit/linkage/indicator');
}

function thresholdText(item: WarnIndicator): string {
  const lo = item.thresholdMin === null ? '—' : item.thresholdMin;
  const hi = item.thresholdMax === null ? '—' : item.thresholdMax;
  return `[${lo}, ${hi}]`;
}

function toggleActionText(item: WarnIndicator): string {
  return item.status === 'ENABLE' ? '停用' : '启用';
}

const indicatorColumns = [
  { type: 'selection' as const, width: 42, fixed: 'left' as const },
  { title: '编号', key: 'code', width: 110, render: (r: WarnIndicator) => h('span', { class: 'mono' }, r.code) },
  {
    title: '指标名称',
    key: 'name',
    minWidth: 200,
    render: (r: WarnIndicator) =>
      h('div', { class: 'name-cell' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h(NTag, { size: 'tiny', bordered: false }, () => r.kind)
      ])
  },
  { title: '分类', key: 'category', width: 84, render: (r: WarnIndicator) => WARN_CATEGORY_MAP[r.category] },
  {
    title: '指标口径摘要',
    key: 'caliber',
    minWidth: 180,
    render: (r: WarnIndicator) => h('div', { class: 'ellipsis', title: r.caliber }, r.caliber || '-')
  },
  {
    title: '当前值 / 预警值',
    key: 'currentValue',
    width: 150,
    render: (r: WarnIndicator) =>
      h('span', { class: 'num' }, [
        String(r.currentValue),
        h('span', { class: 'unit' }, r.unit),
        h('span', { class: 'sub' }, `/ 预警 ${r.warnValue}${r.unit}`)
      ])
  },
  {
    title: '阈值区间',
    key: 'threshold',
    width: 110,
    render: (r: WarnIndicator) => h('span', { class: 'num' }, thresholdText(r))
  },
  {
    title: '数据来源',
    key: 'dataSource',
    width: 150,
    render: (r: WarnIndicator) => h('div', { class: 'ellipsis', title: r.dataSource }, r.dataSource || '-')
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (r: WarnIndicator) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => INDICATOR_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 268,
    fixed: 'right' as const,
    render: (r: WarnIndicator) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => toggleStatus(r) },
          {
            trigger: () =>
              h(
                NButton,
                {
                  text: true,
                  type: r.status === 'ENABLE' ? 'warning' : 'success',
                  size: 'tiny',
                  loading: togglingId.value === r.id
                },
                () => toggleActionText(r)
              ),
            default: () => `确认${toggleActionText(r)}指标「${r.name}」？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(r) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === r.id }, () => '删除'),
            default: () => `确认删除指标「${r.name}」？被规则引用时将被拦截，删除后演示数据刷新复位。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="预警指标字典"
    desc="KRI/KCI/KPI 指标口径、阈值区间、数据来源与当前值/预警值；趋势序列支撑规则引擎试运行"
  >
    <PageAiAdvice page-key="warn/indicator" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 口径 / 责任人"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          class="f-status"
          :options="[
            { label: '启用', value: 'ENABLE' },
            { label: '停用', value: 'DISABLE' }
          ]"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
        <NButton size="small" ghost type="primary" @click="exportIndicators">导出 CSV</NButton>
        <NButton size="small" @click="goLinkage">指标×风险联动</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增指标</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">指标总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.enabled }}</span>
        <span class="stat-label">启用中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.disabled }}</span>
        <span class="stat-label">已停用</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.categories }}</span>
        <span class="stat-label">覆盖分类</span>
      </div>
    </div>

    <div class="tabs">
      <button
        v-for="t in tabs"
        :key="String(t.value)"
        class="tab"
        :class="{ active: query.category === t.value }"
        @click="switchTab(t.value)"
      >
        {{ t.label }}
      </button>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <div v-if="checkedKeys.length" class="batch-bar">
        <span>已勾选 {{ checkedKeys.length }} 项指标</span>
        <NPopconfirm @positive-click="batchRemove">
          <template #trigger>
            <NButton size="tiny" type="error" ghost :loading="batchRemoving">批量删除</NButton>
          </template>
          确认删除勾选的 {{ checkedKeys.length }} 项指标？被规则引用的指标会被拦截。
        </NPopconfirm>
        <NButton size="tiny" @click="clearChecked">取消选择</NButton>
      </div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="indicatorColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: WarnIndicator) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onChecked"
        >
          <template #empty>
            <NEmpty description="暂无指标数据，可新增首个预警指标" size="small">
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

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <NSpin :show="detailLoading">
          <div class="d-head">
            <div class="d-name">{{ detail.item.name }}</div>
            <div class="d-meta">
              <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
                {{ INDICATOR_STATUS_MAP[detail.item.status] }}
              </NTag>
              <NTag size="small" :bordered="false" type="info">{{ detail.item.kind }}</NTag>
              <span>编号 {{ detail.item.code }}</span>
              <span>{{ WARN_CATEGORY_MAP[detail.item.category] }}</span>
            </div>
          </div>

          <div class="d-grid">
            <div>
              <label>单位</label>
              {{ detail.item.unit || '-' }}
            </div>
            <div>
              <label>监测频率</label>
              {{ detail.item.freq }}
            </div>
            <div>
              <label>责任人</label>
              {{ detail.item.ownerName || '-' }}
            </div>
            <div>
              <label>版本</label>
              {{ detail.item.version }}
            </div>
            <div>
              <label>更新时间</label>
              {{ detail.item.updatedAt }}
            </div>
            <div>
              <label>阈值区间</label>
              {{ thresholdText(detail.item) }}
            </div>
          </div>

          <div class="d-block">
            <label>指标口径</label>
            <p>{{ detail.item.caliber || '-' }}</p>
          </div>

          <div class="d-block">
            <label>当前值 / 预警值</label>
            <p class="num">
              当前 {{ detail.item.currentValue }}{{ detail.item.unit }} · 预警参考 {{ detail.item.warnValue
              }}{{ detail.item.unit }}
            </p>
          </div>

          <div class="d-block">
            <label>近 12 期趋势</label>
            <svg v-if="detail.item.trend.length" :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="trend-svg">
              <polyline :points="trendPoints(detail.item.trend)" class="trend-line" />
              <circle
                v-for="(v, i) in detail.item.trend"
                :key="i"
                :cx="PAD + (i / (detail.item.trend.length - 1)) * (SVG_W - PAD * 2)"
                :cy="
                  SVG_H -
                  PAD -
                  ((v - Math.min(...detail.item.trend)) /
                    (Math.max(...detail.item.trend) - Math.min(...detail.item.trend) || 1)) *
                    (SVG_H - PAD * 2)
                "
                r="2.5"
                class="trend-dot"
              />
            </svg>
            <NEmpty v-else description="暂无趋势数据" size="small" />
          </div>

          <div class="d-block">
            <label>数据来源</label>
            <p>{{ detail.item.dataSource || '-' }}</p>
          </div>

          <div class="d-block">
            <div class="sub-head">
              <label>版本历史（可维护）</label>
              <NButton size="tiny" type="primary" ghost @click="openHistoryCreate">登记版本</NButton>
            </div>
            <div v-for="hist in historyRows" :key="hist.id || hist.version" class="history-row">
              <div class="history-head">
                <NTag size="tiny" :bordered="false" type="info">{{ hist.version }}</NTag>
                <span class="history-time">{{ hist.changedAt }}</span>
                <span class="history-by">{{ hist.changedBy }}</span>
                <span class="sub-ops">
                  <NButton text size="tiny" type="primary" @click="openHistoryEdit(hist)">编辑</NButton>
                  <NPopconfirm @positive-click="removeHistory(hist)">
                    <template #trigger>
                      <NButton text size="tiny" type="error">删除</NButton>
                    </template>
                    确认删除该版本记录？
                  </NPopconfirm>
                </span>
              </div>
              <p class="history-note">{{ hist.note }}</p>
            </div>
            <NEmpty v-if="!historyRows.length" description="暂无版本记录，可点击右上角登记" size="small">
              <NButton size="tiny" type="primary" @click="openHistoryCreate">登记版本</NButton>
            </NEmpty>
          </div>

          <div class="d-block">
            <label>操作留痕（演示内存态）</label>
            <div v-for="(t, i) in drawerTraces" :key="i" class="trace-row">
              <span class="trace-time">{{ t.at }}</span>
              <NTag size="tiny" :bordered="false" type="success">{{ t.action }}</NTag>
              <span class="trace-by">{{ t.operator }}</span>
              <span v-if="t.note" class="trace-note">{{ t.note }}</span>
            </div>
            <NEmpty v-if="!drawerTraces.length" description="本次会话暂无写操作留痕" size="small" />
          </div>
        </NSpin>
        <template #footer>
          <div class="m-foot drawer-foot">
            <NButton size="small" @click="goLinkage">指标×风险联动</NButton>
            <NButton size="small" @click="exportOne(detail.item)">导出本指标</NButton>
            <NButton size="small" type="primary" ghost @click="openEdit(detail.item)">编辑</NButton>
            <NPopconfirm @positive-click="toggleStatus(detail.item)">
              <template #trigger>
                <NButton size="small" :type="detail.item.status === 'ENABLE' ? 'warning' : 'success'">
                  {{ detail.item.status === 'ENABLE' ? '停用' : '启用' }}
                </NButton>
              </template>
              确认{{ detail.item.status === 'ENABLE' ? '停用' : '启用' }}该指标？
            </NPopconfirm>
            <NPopconfirm @positive-click="removeOne(detail.item)">
              <template #trigger>
                <NButton size="small" type="error" ghost :loading="removingId === detail.item.id">删除</NButton>
              </template>
              确认删除该指标？被规则引用时将被拦截。
            </NPopconfirm>
            <NButton size="small" type="primary" @click="detail.show = false">关闭</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑弹窗 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      class="indicator-modal"
      :title="modal.mode === 'create' ? '新增预警指标' : '编辑预警指标'"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            指标名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="120" placeholder="如：应收账款逾期率" />
        </div>
        <div class="f-row">
          <label>指标分类</label>
          <NSelect v-model:value="modal.form.category" size="small" :options="WARN_CATEGORY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>指标类型</label>
          <NSelect
            v-model:value="modal.form.kind"
            size="small"
            :options="[
              { label: 'KRI 关键风险指标', value: 'KRI' },
              { label: 'KCI 关键控制指标', value: 'KCI' },
              { label: 'KPI 绩效指标', value: 'KPI' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>
            单位
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.unit" size="small" placeholder="如：% / 倍 / 天" />
        </div>
        <div class="f-row">
          <label>监测频率</label>
          <NSelect
            v-model:value="modal.form.freq"
            size="small"
            :options="[
              { label: '月度', value: '月度' },
              { label: '季度', value: '季度' },
              { label: '年度', value: '年度' },
              { label: '周度', value: '周度' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>阈值下限</label>
          <NInputNumber v-model:value="modal.form.thresholdMin" size="small" :min="0" :show-button="false" />
        </div>
        <div class="f-row">
          <label>阈值上限</label>
          <NInputNumber v-model:value="modal.form.thresholdMax" size="small" :min="0" :show-button="false" />
        </div>
        <div class="f-row">
          <label>预警参考值</label>
          <NInputNumber v-model:value="modal.form.warnValue" size="small" :min="0" :show-button="false" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" placeholder="部门-姓名" />
        </div>
        <div class="f-row span2">
          <label>
            数据来源
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.dataSource" size="small" placeholder="系统 / 报表 / 台账" />
        </div>
        <div class="f-row span2">
          <label>
            指标口径
            <i>*</i>
          </label>
          <NInput
            v-model:value="modal.form.caliber"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="500"
            placeholder="统计口径、取数范围与计算方式"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 版本记录维护弹窗 -->
    <NModal
      v-model:show="historyModal.show"
      preset="card"
      class="history-modal"
      :title="historyModal.mode === 'create' ? '登记版本记录' : '编辑版本记录'"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            版本号
            <i>*</i>
          </label>
          <NInput v-model:value="historyModal.form.version" size="small" maxlength="20" placeholder="如 V1.1" />
        </div>
        <div class="f-row">
          <label>变更人</label>
          <NInput
            v-model:value="historyModal.form.changedBy"
            size="small"
            maxlength="30"
            placeholder="默认审计管理员"
          />
        </div>
        <div class="f-row span2">
          <label>
            变更说明
            <i>*</i>
          </label>
          <NInput
            v-model:value="historyModal.form.note"
            type="textarea"
            size="small"
            :rows="3"
            maxlength="300"
            placeholder="口径、阈值或数据源变更说明"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="historyModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="historyModal.saving" @click="submitHistory">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stats {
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
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tab {
  padding: 6px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}
.tab:hover {
  border-color: var(--pv-primary);
}
.tab.active {
  background: var(--pv-primary-soft);
  border-color: var(--pv-primary);
  color: var(--pv-primary);
  font-weight: 600;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.f-keyword {
  width: 230px;
}
.f-status {
  width: 110px;
}
.indicator-modal {
  width: 640px;
  max-width: calc(100vw - 32px);
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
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
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.name-cell) {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
  white-space: nowrap;
}
.dt :deep(.unit) {
  font-size: 11px;
  color: var(--pv-muted);
  margin-left: 2px;
}
.dt :deep(.sub) {
  font-size: 11px;
  color: var(--pv-muted);
  margin-left: 4px;
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 260px;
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
  align-items: center;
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
  white-space: pre-wrap;
}
.trend-svg {
  display: block;
  width: 100%;
  height: 130px;
}
.trend-line {
  fill: none;
  stroke: var(--pv-primary);
  stroke-width: 1.5;
}
.trend-dot {
  fill: var(--pv-primary);
}
.history-row {
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.history-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.history-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.history-by {
  color: var(--pv-text-2);
}
.history-note {
  margin: 4px 0 0;
  color: var(--pv-text);
}
.batch-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  margin-bottom: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
  background: var(--pv-primary-soft);
  border-radius: var(--pv-radius-sm);
}
.sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.sub-head label {
  margin: 0;
}
.sub-ops {
  display: inline-flex;
  gap: 4px;
  margin-left: auto;
}
.trace-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px dashed var(--pv-border-soft);
  font-size: 12px;
}
.trace-time {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-by {
  color: var(--pv-text-2);
}
.trace-note {
  flex-basis: 100%;
  color: var(--pv-text);
}
.drawer-foot {
  flex-wrap: wrap;
}
.history-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
</style>
