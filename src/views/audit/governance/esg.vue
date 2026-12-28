<script setup lang="ts">
// 20261225-chenweihua：FE-W18-07 ESG 审计。
// ESG 指标清单（环境 E / 社会 S / 治理 G；维度筛选 + 分页）+ 达成率条 + 问题与鉴证；详情抽屉。
// 数据出口：govItEsgApi.esg。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import { govItEsgApi } from '../api/gov-it-esg-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  type C11ExportColumn,
  type C11Field,
  C11FormModal,
  type C11Trace,
  C11TraceList,
  applyOverlay,
  exportRowsCsv,
  nextId,
  overlayCreate,
  overlayMergeDetail,
  overlayRemove,
  overlayUpdate,
  todayText,
  useC11BatchDelete
} from '../demo/ext/depth-C11';
import { ESG_DIMENSION_MAP, ESG_DIMENSION_OPTIONS, type EsgDimension, type EsgIndicator } from '../demo/ext/gov-it-esg';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGovEsg' });

type DetailItem = EsgIndicator & { traces?: C11Trace[] };
const OV_KEY = 'c11-gov-esg';
const esgFields: C11Field[] = [
  { key: 'name', label: '指标名称', required: true, span: true },
  { key: 'dimension', label: '维度', type: 'select', options: ESG_DIMENSION_OPTIONS, required: true },
  { key: 'unit', label: '单位' },
  { key: 'target', label: '目标值', type: 'number' },
  { key: 'actual', label: '实际值', type: 'number' },
  { key: 'reachRate', label: '达成率%', type: 'number', min: 0, max: 200 },
  { key: 'ownerName', label: '负责人', required: true },
  { key: 'issue', label: '问题与鉴证', type: 'textarea', span: true }
];

const loading = ref(false);
const err = ref('');
const rows = ref<EsgIndicator[]>([]);
const allRows = ref<EsgIndicator[]>([]);
const total = ref(0);

const query = reactive({
  dimension: null as EsgDimension | null,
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

const dimType: Record<EsgDimension, 'success' | 'info' | 'warning'> = {
  E: 'success',
  S: 'info',
  G: 'warning'
};

const stats = computed(() => {
  // 顶部统计卡为全量口径，不能只统计当前分页
  const list = allRows.value;
  const below = list.filter(e => e.reachRate < 100).length;
  const avg = list.length ? Math.round(list.reduce((s, e) => s + e.reachRate, 0) / list.length) : 0;
  return { total: list.length, below, avg };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, allPage] = await Promise.all([
      govItEsgApi.esg.page({
        dimension: query.dimension || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      govItEsgApi.esg.page({ pageNum: 1, pageSize: 500 })
    ]);
    rows.value = applyOverlay(OV_KEY, page.rows || []);
    total.value = page.total || 0;
    allRows.value = applyOverlay(OV_KEY, allPage.rows || []);
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    allRows.value = [];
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
  query.dimension = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as DetailItem | null });

async function openDetail(item: EsgIndicator): Promise<void> {
  try {
    const remote = await govItEsgApi.esg.detail(item.id);
    detail.item = overlayMergeDetail(OV_KEY, remote);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  try {
    const page = await govItEsgApi.esg.page({
      dimension: query.dimension || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 5000
    });
    const data = applyOverlay(OV_KEY, page.rows || []);
    const columns: C11ExportColumn<EsgIndicator>[] = [
      { title: '编号', key: 'code' },
      { title: '维度', format: r => ESG_DIMENSION_MAP[r.dimension] },
      { title: '指标', key: 'name' },
      { title: '目标', format: r => `${r.target}${r.unit}` },
      { title: '实际', format: r => `${r.actual}${r.unit}` },
      { title: '达成率%', key: 'reachRate' },
      { title: '负责人', key: 'ownerName' },
      { title: '问题与鉴证', key: 'issue' }
    ];
    exportRowsCsv({ fileBase: 'ESG审计指标', title: 'ESG 审计指标清单', columns, rows: data });
    toastOk(`已导出 ${data.length} 项指标（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const fModal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: {} as Record<string, unknown>
});
function openCreate(): void {
  fModal.mode = 'create';
  fModal.id = '';
  fModal.form = { name: '', dimension: 'E', unit: '', target: 0, actual: 0, reachRate: 0, ownerName: '', issue: '' };
  fModal.show = true;
}
function openEdit(r: EsgIndicator): void {
  fModal.mode = 'edit';
  fModal.id = r.id;
  fModal.form = {
    name: r.name,
    dimension: r.dimension,
    unit: r.unit,
    target: r.target,
    actual: r.actual,
    reachRate: r.reachRate,
    ownerName: r.ownerName,
    issue: r.issue
  };
  fModal.show = true;
}
async function submitForm(): Promise<void> {
  const f = fModal.form;
  fModal.saving = true;
  try {
    if (fModal.mode === 'create') {
      const row: EsgIndicator = {
        id: nextId('ESG'),
        code: `ESG-${Date.now().toString().slice(-6)}`,
        name: String(f.name),
        dimension: f.dimension as EsgDimension,
        unit: String(f.unit || ''),
        target: Number(f.target) || 0,
        actual: Number(f.actual) || 0,
        reachRate: Number(f.reachRate) || 0,
        ownerName: String(f.ownerName),
        updatedAt: todayText(),
        issue: String(f.issue || '')
      };
      overlayCreate(OV_KEY, row, { action: '新增ESG指标', detail: row.name });
      toastOk('指标已新增（演示内存态，刷新还原）');
    } else {
      overlayUpdate(OV_KEY, fModal.id, {
        patch: { ...f, updatedAt: todayText() },
        action: '编辑ESG指标',
        detail: String(f.name)
      });
      toastOk('指标已保存（演示内存态）');
    }
    fModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    fModal.saving = false;
  }
}
async function removeRow(r: EsgIndicator): Promise<void> {
  overlayRemove(OV_KEY, r.id, { action: '删除ESG指标', detail: r.name });
  toastOk('已删除（演示内存态）');
  if (detail.item?.id === r.id) detail.show = false;
  await load();
}

const { checkedKeys, onCheckedRowKeys, removeChecked } = useC11BatchDelete({
  ovKey: OV_KEY,
  action: '批量删除ESG指标',
  label: 'ESG指标',
  rows: () => rows.value,
  reload: load
});
function exportDetail(): void {
  if (!detail.item) return;
  exportRowsCsv({
    fileBase: `ESG指标-${detail.item.code}`,
    title: `ESG 指标 ${detail.item.code}`,
    columns: [
      { title: '编号', key: 'code' },
      { title: '指标', key: 'name' },
      { title: '达成率', key: 'reachRate' },
      { title: '问题', key: 'issue' }
    ],
    rows: [detail.item]
  });
}

function reachBarClass(rate: number): string {
  if (rate >= 100) return 'ok';
  if (rate >= 85) return 'warn';
  return 'bad';
}

const columns = [
  { type: 'selection' as const },
  { title: '编号', key: 'code', width: 100, render: (r: EsgIndicator) => h('span', { class: 'mono' }, r.code) },
  {
    title: '维度',
    key: 'dimension',
    width: 90,
    render: (r: EsgIndicator) =>
      h(NTag, { size: 'small', bordered: false, type: dimType[r.dimension] }, () => ESG_DIMENSION_MAP[r.dimension])
  },
  {
    title: '指标名称',
    key: 'name',
    minWidth: 160,
    render: (r: EsgIndicator) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name)
  },
  {
    title: '目标值',
    key: 'target',
    width: 110,
    render: (r: EsgIndicator) => h('span', { class: 'nowrap' }, `${r.target} ${r.unit}`)
  },
  {
    title: '实际值',
    key: 'actual',
    width: 110,
    render: (r: EsgIndicator) => h('span', { class: 'nowrap' }, `${r.actual} ${r.unit}`)
  },
  {
    title: '达成率',
    key: 'reachRate',
    width: 160,
    render: (r: EsgIndicator) => [
      h('div', { class: 'bar' }, [
        h('div', {
          class: ['bar-fill', reachBarClass(r.reachRate)],
          style: { width: `${Math.min(100, r.reachRate)}%` }
        })
      ]),
      h('span', { class: 'bar-num' }, `${r.reachRate}%`)
    ]
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '操作',
    key: 'ops',
    width: 168,
    render: (r: EsgIndicator) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除指标「${r.name}」？演示态刷新后还原。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="ESG 审计" desc="环境 E / 社会 S / 治理 G 指标清单：目标值、实际值、达成率、问题与鉴证跟踪">
    <PageAiAdvice page-key="governance/esg" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.dimension"
          size="small"
          placeholder="维度"
          clearable
          :options="ESG_DIMENSION_OPTIONS"
          class="w-120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="指标名 / 编号 / 负责人"
          clearable
          class="w-220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增指标</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">ESG 指标</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.below }}</span>
        <span class="stat-label">未达目标</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avg }}%</span>
        <span class="stat-label">平均达成率</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <div class="batch-bar">
          <NPopconfirm @positive-click="removeChecked">
            <template #trigger>
              <NButton size="small" type="error" ghost :disabled="!checkedKeys.length">
                批量删除
                <template v-if="checkedKeys.length">（已选 {{ checkedKeys.length }}）</template>
              </NButton>
            </template>
            确认删除勾选的 {{ checkedKeys.length }} 条 ESG 指标？仅删除选中记录，演示态刷新后还原。
          </NPopconfirm>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: EsgIndicator) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckedRowKeys"
        >
          <template #empty>
            <NEmpty description="暂无 ESG 指标" size="small" />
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
      </div>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="dimType[detail.item.dimension]">
              {{ ESG_DIMENSION_MAP[detail.item.dimension] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>目标值</label>
            {{ detail.item.target }} {{ detail.item.unit }}
          </div>
          <div>
            <label>实际值</label>
            {{ detail.item.actual }} {{ detail.item.unit }}
          </div>
          <div>
            <label>达成率</label>
            {{ detail.item.reachRate }}%
          </div>
        </div>

        <div class="d-block">
          <label>负责人</label>
          <p>{{ detail.item.ownerName }}</p>
        </div>
        <div class="d-block">
          <label>更新时间</label>
          <p>{{ detail.item.updatedAt }}</p>
        </div>
        <div class="d-block">
          <label>问题与鉴证说明</label>
          <p>{{ detail.item.issue || '-' }}</p>
        </div>
        <div class="d-block">
          <label>操作轨迹（{{ detail.item.traces?.length || 0 }}）</label>
          <C11TraceList :traces="detail.item.traces || []" />
        </div>
        <template #footer>
          <div class="flex justify-end gap-2">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportDetail">导出本条</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail.item!)">编辑指标</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <C11FormModal
      v-model:show="fModal.show"
      :title="fModal.mode === 'create' ? '新增 ESG 指标' : '编辑 ESG 指标'"
      :fields="esgFields"
      :model="fModal.form"
      :saving="fModal.saving"
      @save="submitForm"
    />
    <SpecialMethodPanel type-key="governance/esg" />
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.batch-bar {
  display: flex;
  justify-content: flex-end;
  padding-bottom: 10px;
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
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.bar) {
  display: inline-block;
  width: 90px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  vertical-align: middle;
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.dt :deep(.bar-fill.ok) {
  background: var(--pv-success);
}
.dt :deep(.bar-fill.warn) {
  background: var(--pv-warning);
}
.dt :deep(.bar-fill.bad) {
  background: var(--pv-error);
}
.dt :deep(.bar-num) {
  margin-left: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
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
</style>
