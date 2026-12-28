<script setup lang="ts">
// FE-W36-01 / FE-AUDIT-107：流程挖掘增强（六维诊断 + 流程偏差清单）。
// 六维指标卡：效率 / 质量 / 合规 / 成本 / 体验 / 风险；偏差清单支持筛选、分页与转疑点（演示内存态）。
// 数据来源：demo/ext/fe-audit-107-114.ts（超大型中央企业演示口径，后续由流程挖掘服务替换）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { toastError, toastOk } from '../feedback';
import {
  type DeviationSeverity,
  type DeviationStatus,
  MINING_DEVIATIONS,
  MINING_DIMENSIONS,
  type MiningDeviationExt
} from '../demo/ext/fe-audit-107-114';
import { DepthFormDrawer, downloadCsv, uid } from '../demo/ext/depth-C09';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditPlatformMiningExt' });

const rows = ref<MiningDeviationExt[]>(MINING_DEVIATIONS.map(r => ({ ...r })));

// 演示态数据来自只读种子，挂载时模拟异步装载以呈现表格加载态（刷新复位）
const loading = ref(true);
onMounted(() => {
  window.setTimeout(() => {
    loading.value = false;
  }, 200);
});

const query = reactive({
  keyword: '',
  process: null as string | null,
  severity: null as DeviationSeverity | null,
  status: null as DeviationStatus | null,
  pageNum: 1,
  pageSize: 8
});

const processOptions = computed(() => {
  const set = new Set(rows.value.map(r => r.process));
  return [...set].map(p => ({ label: p, value: p }));
});
const severityOptions = [
  { label: '高严重度', value: 'HIGH' },
  { label: '中严重度', value: 'MID' },
  { label: '低严重度', value: 'LOW' }
];
const statusOptions = [
  { label: '待处理', value: 'OPEN' },
  { label: '已转疑点', value: 'FLAGGED' },
  { label: '已关闭', value: 'CLOSED' }
];

const SEV_META: Record<DeviationSeverity, { text: string; tone: 'red' | 'yellow' | 'green' }> = {
  HIGH: { text: '高', tone: 'red' },
  MID: { text: '中', tone: 'yellow' },
  LOW: { text: '低', tone: 'green' }
};
const STATUS_META: Record<DeviationStatus, { text: string; type: 'default' | 'warning' | 'success' }> = {
  OPEN: { text: '待处理', type: 'warning' },
  FLAGGED: { text: '已转疑点', type: 'success' },
  CLOSED: { text: '已关闭', type: 'default' }
};

const filtered = computed(() => {
  const kw = query.keyword.trim().toLowerCase();
  return rows.value.filter(r => {
    if (query.process && r.process !== query.process) return false;
    if (query.severity && r.severity !== query.severity) return false;
    if (query.status && r.status !== query.status) return false;
    if (kw && !`${r.caseId} ${r.activity} ${r.devType} ${r.owner} ${r.org}`.toLowerCase().includes(kw)) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const pagedRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});
const rangeText = computed(() => {
  if (!filtered.value.length) return '共 0 条';
  const s = (query.pageNum - 1) * query.pageSize + 1;
  const e = Math.min(filtered.value.length, query.pageNum * query.pageSize);
  return `第 ${s}-${e} 条 / 共 ${filtered.value.length} 条`;
});

const summary = computed(() => ({
  total: rows.value.length,
  highOpen: rows.value.filter(r => r.severity === 'HIGH' && r.status === 'OPEN').length,
  flagged: rows.value.filter(r => r.status === 'FLAGGED').length,
  closed: rows.value.filter(r => r.status === 'CLOSED').length
}));

function search(): void {
  query.pageNum = 1;
}
function reset(): void {
  query.keyword = '';
  query.process = null;
  query.severity = null;
  query.status = null;
  query.pageNum = 1;
}

interface MiningOpLog {
  time: string;
  action: string;
  target: string;
  detail: string;
  operator: string;
}
const opLogs = ref<MiningOpLog[]>([]);
const logShow = ref(false);

function flagToIssue(row: MiningDeviationExt): void {
  row.status = 'FLAGGED';
  opLogs.value.unshift({
    time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    action: '转审计疑点',
    target: `${row.id}（${row.caseId} · ${row.process}）`,
    detail: `偏差类型：${row.devType}；严重度：${SEV_META[row.severity].text}；责任单位：${row.org} / ${row.owner}。已进入疑点台账复核。`,
    operator: '当前用户（演示态）'
  });
  toastOk(`偏差 ${row.id} 已转为审计疑点，进入疑点台账复核并留痕`);
}

function scoreClass(score: number): string {
  if (score >= 90) return 'score-good';
  if (score >= 80) return 'score-mid';
  return 'score-bad';
}

// ---------------- 偏差记录维护（页面演示内存态，刷新复位；复用 opLogs 留痕） ----------------

const editModal = reactive({
  show: false,
  saving: false,
  editId: '',
  model: {
    caseId: '',
    process: '',
    activity: '',
    devType: '',
    severity: 'MID' as DeviationSeverity,
    status: 'OPEN' as DeviationStatus,
    expectedFlow: '',
    actualFlow: '',
    durationMin: 0,
    owner: '',
    org: '',
    foundAt: ''
  }
});
const editFields = [
  { key: 'caseId', label: '案例编号', required: true },
  { key: 'process', label: '流程', required: true },
  { key: 'activity', label: '环节', required: true },
  { key: 'devType', label: '偏差类型', required: true },
  {
    key: 'severity',
    label: '严重程度',
    type: 'select' as const,
    options: severityOptions
  },
  {
    key: 'status',
    label: '状态',
    type: 'select' as const,
    options: statusOptions
  },
  { key: 'expectedFlow', label: '标准路径', type: 'textarea' as const, required: true },
  { key: 'actualFlow', label: '实际轨迹', type: 'textarea' as const, required: true },
  { key: 'durationMin', label: '耗时(分钟)', type: 'number' as const, min: 0 },
  { key: 'owner', label: '责任人', required: true },
  { key: 'org', label: '责任单位', required: true },
  { key: 'foundAt', label: '发现时间', required: true, placeholder: '2027-01-22 10:00' }
];

function pushOpLog(action: string, target: string, detail: string): void {
  opLogs.value.unshift({
    time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    action,
    target,
    detail,
    operator: '当前用户（演示态）'
  });
}

function openCreate(): void {
  editModal.editId = '';
  editModal.model = {
    caseId: '',
    process: query.process || '',
    activity: '',
    devType: '',
    severity: 'MID',
    status: 'OPEN',
    expectedFlow: '',
    actualFlow: '',
    durationMin: 0,
    owner: '',
    org: '',
    foundAt: dayjs().format('YYYY-MM-DD HH:mm')
  };
  editModal.show = true;
}

function openEdit(r: MiningDeviationExt): void {
  editModal.editId = r.id;
  editModal.model = { ...r };
  editModal.show = true;
}

function submitEdit(): void {
  const m = editModal.model;
  if (
    !m.caseId.trim() ||
    !m.process.trim() ||
    !m.activity.trim() ||
    !m.devType.trim() ||
    !m.owner.trim() ||
    !m.org.trim()
  ) {
    toastError('案例编号、流程、环节、偏差类型、责任人与单位必填');
    return;
  }
  if (editModal.editId) {
    const target = rows.value.find(x => x.id === editModal.editId);
    if (target) Object.assign(target, { ...m, caseId: m.caseId.trim() });
    pushOpLog('编辑偏差记录', `${editModal.editId}（${m.caseId}）`, `更新偏差「${m.devType}」信息。`);
    toastOk('偏差记录已更新（演示内存态）');
  } else {
    const item: MiningDeviationExt = { id: uid('MDEV'), ...m, caseId: m.caseId.trim() };
    rows.value.unshift(item);
    pushOpLog('新增偏差记录', `${item.id}（${item.caseId} · ${item.process}）`, `登记偏差类型：${item.devType}。`);
    toastOk('偏差记录已新增（演示内存态，刷新复位）');
  }
  editModal.show = false;
}

function removeRow(r: MiningDeviationExt): void {
  rows.value = rows.value.filter(x => x.id !== r.id);
  pushOpLog('删除偏差记录', `${r.id}（${r.caseId}）`, `删除偏差「${r.devType}」。`);
  toastOk('偏差记录已删除（演示内存态）');
}

const checkedKeys = ref<Array<string | number>>([]);

function onCheckedChange(keys: Array<string | number>): void {
  checkedKeys.value = keys;
}

function batchRemove(): void {
  const selected = rows.value.filter(r => checkedKeys.value.includes(r.id));
  if (!selected.length) {
    toastError('请先勾选要删除的偏差记录');
    return;
  }
  selected.forEach(r => removeRow(r));
  checkedKeys.value = [];
}

function closeRow(r: MiningDeviationExt): void {
  r.status = 'CLOSED';
  pushOpLog('关闭偏差', `${r.id}（${r.caseId}）`, '偏差经复核后关闭。');
  toastOk('偏差已关闭（演示内存态）');
}

function exportCsv(): void {
  const list = filtered.value;
  if (!list.length) {
    toastError('当前筛选结果为空，无可导出偏差');
    return;
  }
  const n = downloadCsv(
    `流程挖掘偏差清单-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
    [
      '编号',
      '案例编号',
      '流程',
      '环节',
      '偏差类型',
      '严重度',
      '状态',
      '标准路径',
      '实际轨迹',
      '耗时(分钟)',
      '责任人',
      '单位',
      '发现时间'
    ],
    list.map(r => [
      r.id,
      r.caseId,
      r.process,
      r.activity,
      r.devType,
      SEV_META[r.severity].text,
      STATUS_META[r.status].text,
      r.expectedFlow,
      r.actualFlow,
      r.durationMin,
      r.owner,
      r.org,
      r.foundAt
    ])
  );
  toastOk(`已导出 ${n} 条偏差（CSV，基于当前筛选全量）`);
}

const columns = [
  { type: 'selection' as const, width: 42 },
  {
    title: '案例编号',
    key: 'caseId',
    width: 140,
    render: (r: MiningDeviationExt) => h('span', { class: 'mono' }, r.caseId)
  },
  {
    title: '流程 / 环节',
    key: 'process',
    minWidth: 170,
    render: (r: MiningDeviationExt) =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'cell-main' }, r.process),
        h('span', { class: 'cell-sub' }, r.activity)
      ])
  },
  {
    title: '偏差类型',
    key: 'devType',
    width: 150,
    render: (r: MiningDeviationExt) => h('span', { class: 'cell-main' }, r.devType)
  },
  {
    title: '严重程度',
    key: 'severity',
    width: 84,
    render: (r: MiningDeviationExt) => h(LightTag, { tone: SEV_META[r.severity].tone, text: SEV_META[r.severity].text })
  },
  {
    title: '标准路径 / 实际轨迹',
    key: 'flow',
    minWidth: 260,
    render: (r: MiningDeviationExt) =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'flow-expect' }, `应：${r.expectedFlow}`),
        h('span', { class: 'flow-actual' }, `实：${r.actualFlow}`)
      ])
  },
  {
    title: '耗时',
    key: 'durationMin',
    width: 90,
    render: (r: MiningDeviationExt) =>
      h(
        'span',
        { class: 'num' },
        r.durationMin >= 60 ? `${(r.durationMin / 60).toFixed(1)} 小时` : `${r.durationMin} 分钟`
      )
  },
  {
    title: '责任单位 / 人',
    key: 'owner',
    minWidth: 180,
    render: (r: MiningDeviationExt) =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'cell-main' }, r.owner),
        h('span', { class: 'cell-sub' }, r.org)
      ])
  },
  {
    title: '发现时间',
    key: 'foundAt',
    width: 140,
    render: (r: MiningDeviationExt) => h('span', { class: 'num' }, r.foundAt)
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: MiningDeviationExt) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_META[r.status].type }, () => STATUS_META[r.status].text)
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    fixed: 'right' as const,
    render: (r: MiningDeviationExt) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        r.status === 'OPEN'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => flagToIssue(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'primary', size: 'tiny' }, () => '转疑点'),
                default: () => '确认将该流程偏差转为审计疑点并进入复核台账？'
              }
            )
          : null,
        r.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => closeRow(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '关闭'),
                default: () => '确认关闭该偏差记录？'
              }
            )
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeRow(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除偏差「${r.caseId}」？仅作用于当前演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="流程挖掘增强"
    desc="基于事件日志从效率、质量、合规、成本、体验、风险六维诊断流程运行，自动识别偏差轨迹并支持转审计疑点（FE-AUDIT-107）"
  >
    <PageAiAdvice page-key="platform/mining-ext" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="案例编号 / 环节 / 偏差类型 / 责任人"
          clearable
          class="w-240"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.process"
          size="small"
          placeholder="流程"
          clearable
          :options="processOptions"
          class="w-150"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.severity"
          size="small"
          placeholder="严重程度"
          clearable
          :options="severityOptions"
          class="w-120"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          class="w-120"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="reset">重置筛选</NButton>
      <NButton size="small" secondary :disabled="!filtered.length" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增偏差</NButton>
      <NButton size="small" @click="logShow = true">操作留痕（{{ opLogs.length }}）</NButton>
    </template>

    <section class="dim-grid">
      <div v-for="d in MINING_DIMENSIONS" :key="d.key" class="dim-card">
        <div class="dim-head">
          <span class="dim-name">{{ d.name }}</span>
          <span class="dim-delta" :class="[d.deltaGood ? 'delta-up' : 'delta-down']">
            环比 {{ d.delta > 0 ? '+' : '' }}{{ d.delta }}%
          </span>
        </div>
        <div class="dim-score" :class="[scoreClass(d.score)]">
          {{ d.score.toFixed(1) }}
          <small>分</small>
        </div>
        <div class="dim-metric">{{ d.metric }}</div>
        <div class="dim-target">{{ d.target }}</div>
        <p class="dim-note">{{ d.note }}</p>
      </div>
    </section>

    <PanelCard
      title="流程偏差清单"
      :extra="`共 ${summary.total} 条 · 高风险待处理 ${summary.highOpen} · 已转疑点 ${summary.flagged} · 已关闭 ${summary.closed}`"
    >
      <div class="batch-bar">
        <NPopconfirm @positive-click="batchRemove">
          <template #trigger>
            <NButton size="small" type="error" ghost :disabled="checkedKeys.length === 0">
              批量删除
              <template v-if="checkedKeys.length">（{{ checkedKeys.length }}）</template>
            </NButton>
          </template>
          确认删除选中的 {{ checkedKeys.length }} 条偏差记录？仅作用于当前演示内存态，刷新后恢复种子。
        </NPopconfirm>
      </div>
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="pagedRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1560"
          :row-key="(r: MiningDeviationExt) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="onCheckedChange"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的流程偏差记录" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">新增偏差</NButton>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </PanelCard>

    <NModal
      v-model:show="logShow"
      preset="card"
      title="流程挖掘操作留痕（当前演示会话）"
      style="width: 680px; max-width: 92vw"
    >
      <div v-if="opLogs.length" class="log-list">
        <div v-for="(log, idx) in opLogs" :key="idx" class="log-item">
          <div class="log-head">
            <NTag size="tiny" :bordered="false" type="warning">{{ log.action }}</NTag>
            <span class="log-time">{{ log.time }}</span>
            <span class="log-op">{{ log.operator }}</span>
          </div>
          <div class="log-target">{{ log.target }}</div>
          <div class="log-detail">{{ log.detail }}</div>
        </div>
      </div>
      <NEmpty v-else description="本次会话暂无「转疑点」操作记录" size="small" />
    </NModal>

    <DepthFormDrawer
      v-model:show="editModal.show"
      :title="editModal.editId ? '编辑流程偏差' : '新增流程偏差'"
      :fields="editFields"
      :model="editModal.model"
      :saving="editModal.saving"
      @submit="submitEdit"
    />
  </AuditPage>
</template>

<style scoped>
.dim-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.dim-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.dim-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.dim-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.dim-delta {
  font-size: 11px;
  white-space: nowrap;
}
.delta-up {
  color: rgb(var(--success-color));
}
.delta-down {
  color: rgb(var(--error-color));
}
.dim-score {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.dim-score small {
  margin-left: 2px;
  font-size: 12px;
  font-weight: 500;
  color: var(--pv-muted);
}
.score-good {
  color: rgb(var(--success-color));
}
.score-mid {
  color: rgb(var(--warning-color));
}
.score-bad {
  color: rgb(var(--error-color));
}
.dim-metric {
  font-size: 13px;
  color: var(--pv-text-2);
}
.dim-target {
  font-size: 11px;
  color: var(--pv-muted);
}
.dim-note {
  margin: 2px 0 0;
  padding-top: 8px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 11px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.w-240 {
  width: 240px;
}
.w-150 {
  width: 150px;
}
.w-120 {
  width: 120px;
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.flow-expect),
.dt :deep(.flow-actual) {
  font-size: 11px;
  line-height: 1.5;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.dt :deep(.flow-expect) {
  color: var(--pv-muted);
}
.dt :deep(.flow-actual) {
  color: var(--pv-text-2);
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.ops-done) {
  font-size: 12px;
  color: var(--pv-muted);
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
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.log-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 60vh;
  overflow-y: auto;
}
.log-item {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.log-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}
.log-time {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.log-op {
  margin-left: auto;
  font-size: 11px;
  color: var(--pv-muted);
}
.log-target {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.log-detail {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.6;
}
.ops {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.batch-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
</style>
