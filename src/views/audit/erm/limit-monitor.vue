<script setup lang="ts">
// 20261225-chenweihua：FE-ERM-06 限额监测。
// 限额编号、类型（风险敞口/集中度/止损/流动性）、限额值/已用/占用率进度条、
// 预警线/红线、监测状态与责任单位；支持刷新占用、确认超限处置，联动限额管理与传导模块。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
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
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import { ermApi } from '../api/erm-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { ErmLimit, LimitStatus, LimitType } from '../demo/ext/erm';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'ErmLimitMonitor' });

function downloadBlob(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function escapeHtml(v: unknown): string {
  return String(v ?? '').replace(
    /[&<>"']/g,
    ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string
  );
}

const router = useRouter();

const TYPE_MAP: Record<LimitType, string> = {
  EXPOSURE: '风险敞口',
  CONCENTRATION: '集中度',
  STOPLOSS: '止损',
  LIQUIDITY: '流动性'
};

const STATUS_MAP: Record<LimitStatus, string> = {
  NORMAL: '正常',
  NEAR: '接近预警',
  EXCEED: '超限'
};

function statusTagType(s: LimitStatus): 'success' | 'warning' | 'error' {
  if (s === 'EXCEED') return 'error';
  if (s === 'NEAR') return 'warning';
  return 'success';
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (r: ErmLimit) => h('span', { class: 'mono' }, r.code) },
  {
    title: '限额名称',
    key: 'name',
    minWidth: 180,
    render: (r: ErmLimit) =>
      h('div', { class: 'cell-stack' }, [
        h('div', {}, r.name),
        h('div', { class: 'sub' }, `${r.ownerDept} · ${r.ownerName}`)
      ])
  },
  { title: '类型', key: 'type', width: 100, render: (r: ErmLimit) => TYPE_MAP[r.type] },
  {
    title: '限额 / 已用',
    key: 'used',
    width: 120,
    render: (r: ErmLimit) => h('span', { class: 'num' }, `${r.usedValue} / ${r.limitValue}`)
  },
  {
    title: '占用率',
    key: 'occupancy',
    width: 180,
    render: (r: ErmLimit) => {
      const rate = occupancyOf(r);
      return h('div', { class: 'bar-row' }, [
        h('div', { class: 'bar-track' }, [
          h('div', {
            class: 'bar-fill',
            style: { width: `${Math.min(100, rate)}%`, background: occupancyColor(rate) }
          })
        ]),
        h('span', { class: 'bar-num' }, `${rate}%`)
      ]);
    }
  },
  {
    title: '预警 / 红线',
    key: 'lines',
    width: 120,
    render: (r: ErmLimit) => h('span', { class: 'num' }, `${r.warnLine}% / ${r.redLine}%`)
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: ErmLimit) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    render: (r: ErmLimit) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => refreshUsage(r) }, () => '刷新占用')
      ];
      if (r.status === 'EXCEED') {
        btns.push(
          h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openDispose(r) }, () => '处置')
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];

const loading = ref(false);
const err = ref('');
const rows = ref<ErmLimit[]>([]);
const total = ref(0);
const stats = ref({ normal: 0, near: 0, exceed: 0 });

const query = reactive({
  keyword: '',
  type: null as string | null,
  status: null as string | null,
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

function occupancyOf(l: ErmLimit): number {
  return l.limitValue > 0 ? Math.round((l.usedValue / l.limitValue) * 1000) / 10 : 0;
}

function occupancyColor(ratio: number): string {
  if (ratio >= 90) return 'var(--pv-error)';
  if (ratio >= 75) return 'var(--pv-warning)';
  return 'rgb(var(--primary-color))';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await ermApi.limit.page({
      keyword: query.keyword.trim() || undefined,
      type: query.type || undefined,
      status: query.status || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
    await loadStats();
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadStats(): Promise<void> {
  const page = await ermApi.limit.page({ pageNum: 1, pageSize: 500 });
  const list = page.rows || [];
  stats.value = {
    normal: list.filter(l => l.status === 'NORMAL').length,
    near: list.filter(l => l.status === 'NEAR').length,
    exceed: list.filter(l => l.status === 'EXCEED').length
  };
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.keyword = '';
  query.type = null;
  query.status = null;
  query.pageNum = 1;
  load();
}

/** 导出限额监测台账 CSV（当前筛选全量） */
async function exportLedger(): Promise<void> {
  try {
    const page = await ermApi.limit.page({
      keyword: query.keyword.trim() || undefined,
      type: query.type || undefined,
      status: query.status || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    const list = page.rows || [];
    if (!list.length) {
      toastError('当前筛选条件下暂无限额记录可导出');
      return;
    }
    const header = [
      '编号',
      '限额名称',
      '类型',
      '限额值',
      '已用值',
      '占用率(%)',
      '预警线(%)',
      '红线(%)',
      '状态',
      '责任部门',
      '责任人',
      '处置意见',
      '更新时间'
    ];
    const lines = list.map(l =>
      [
        l.code,
        l.name,
        TYPE_MAP[l.type],
        l.limitValue,
        l.usedValue,
        occupancyOf(l),
        l.warnLine,
        l.redLine,
        STATUS_MAP[l.status],
        l.ownerDept,
        l.ownerName,
        l.disposeOpinion || '',
        l.updatedAt
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `限额监测台账-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${list.length} 条限额记录（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

/** 导出超限处置单 Word */
function exportDisposeWord(l: ErmLimit): void {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>超限处置单 ${escapeHtml(l.code)}</title>
<style>body{font-family:"SimSun",serif;font-size:11pt;line-height:1.8;}h1{text-align:center;font-size:18pt;}table{border-collapse:collapse;width:100%;}th,td{border:1px solid #333;padding:5px;}th{background:#f0f0f0;}</style></head>
<body>
<h1>限额超限处置单</h1>
<table>
<tr><th>限额编号</th><td>${escapeHtml(l.code)}</td><th>状态</th><td>${escapeHtml(STATUS_MAP[l.status])}</td></tr>
<tr><th>限额名称</th><td colspan="3">${escapeHtml(l.name)}</td></tr>
<tr><th>限额类型</th><td>${escapeHtml(TYPE_MAP[l.type])}</td><th>责任单位</th><td>${escapeHtml(l.ownerDept)} / ${escapeHtml(l.ownerName)}</td></tr>
<tr><th>限额值 / 已用</th><td>${l.limitValue} / ${l.usedValue}</td><th>占用率</th><td>${occupancyOf(l)}%</td></tr>
<tr><th>预警线 / 红线</th><td>${l.warnLine}% / ${l.redLine}%</td><th>更新时间</th><td>${escapeHtml(l.updatedAt)}</td></tr>
<tr><th>处置意见</th><td colspan="3">${escapeHtml(l.disposeOpinion || '暂无').replace(/\n/g, '<br/>')}</td></tr>
</table>
<p style="margin-top:24px;">责任单位负责人：____________&emsp;风险管理部：____________&emsp;日期：${dayjs().format('YYYY年MM月DD日')}</p>
</body></html>`;
  downloadBlob(
    `限额超限处置单-${l.code}-${dayjs().format('YYYYMMDD-HHmm')}.doc`,
    `\uFEFF${html}`,
    'application/msword;charset=utf-8'
  );
  toastOk('超限处置单 Word 已开始下载');
}

async function refreshUsage(l: ErmLimit): Promise<void> {
  try {
    await ermApi.limit.refreshUsage(l.id);
    toastOk('占用数据已刷新');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as ErmLimit | null });

async function openDetail(l: ErmLimit): Promise<void> {
  try {
    detail.item = await ermApi.limit.detail(l.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 超限处置 ----------------

const disposeModal = reactive({ show: false, id: '', name: '', opinion: '' });

function openDispose(l: ErmLimit): void {
  disposeModal.show = true;
  disposeModal.id = l.id;
  disposeModal.name = l.name;
  disposeModal.opinion = l.disposeOpinion || '';
}

async function submitDispose(): Promise<void> {
  if (!disposeModal.opinion.trim()) {
    toastError('请填写处置意见（压降措施、责任安排与预计回控时间）');
    return;
  }
  try {
    await ermApi.limit.dispose(disposeModal.id, disposeModal.opinion.trim());
    toastOk('处置意见已确认');
    disposeModal.show = false;
    await load();
    if (detail.item) detail.item = await ermApi.limit.detail(detail.item.id);
  } catch (e) {
    toastError(e);
  }
}

function jumpTo(path: string): void {
  router.push(path);
}
</script>

<template>
  <AuditPage title="限额监测" desc="风险敞口/集中度/止损/流动性限额占用、预警红线与超限处置跟踪">
    <PageAiAdvice page-key="erm/limit-monitor" />
    <template #actions>
      <GapBReadonlyBadge
        reason="限额监控台账：阈值与占用数据由限额配置及监测规则生成，本页仅支持查询、刷新占用、超限处置留痕与导出，不提供台账新增、编辑、删除等维护操作；限额维护请前往对应限额配置页。"
      />
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="限额类型"
          clearable
          :options="Object.entries(TYPE_MAP).map(([value, label]) => ({ label, value }))"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="监测状态"
          clearable
          :options="Object.entries(STATUS_MAP).map(([value, label]) => ({ label, value }))"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 责任单位"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportLedger">监测台账（CSV）</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ total }}</span>
        <span class="stat-label">限额总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.normal }}</span>
        <span class="stat-label">正常</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.near }}</span>
        <span class="stat-label">接近预警</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.exceed }}</span>
        <span class="stat-label">超限</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ErmLimit) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无限额记录" size="small" />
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
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ TYPE_MAP[detail.item.type] }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>限额值</label>
            {{ detail.item.limitValue }}
          </div>
          <div>
            <label>已用</label>
            {{ detail.item.usedValue }}
          </div>
          <div>
            <label>占用率</label>
            {{ occupancyOf(detail.item) }}%
          </div>
        </div>

        <div class="bar-row">
          <div class="bar-track-lg">
            <div
              class="bar-fill"
              :style="{
                width: `${Math.min(100, occupancyOf(detail.item))}%`,
                background: occupancyColor(occupancyOf(detail.item))
              }"
            />
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>预警线</label>
            {{ detail.item.warnLine }}%
          </div>
          <div>
            <label>红线</label>
            {{ detail.item.redLine }}%
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
        </div>

        <div class="d-block">
          <label>责任单位 / 责任人</label>
          <p>{{ detail.item.ownerDept }} · {{ detail.item.ownerName }}</p>
        </div>
        <div class="d-block">
          <label>处置意见</label>
          <p>{{ detail.item.disposeOpinion || '暂无' }}</p>
        </div>

        <div class="rel-links">
          <NButton text type="primary" size="small" @click="jumpTo('/audit/quant/limit')">限额管理</NButton>
          <NButton text type="primary" size="small" @click="jumpTo('/audit/quant/conduction')">限额传导</NButton>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="exportDisposeWord(detail.item)">导出处置单（Word）</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 超限处置 -->
    <NDrawer v-model:show="disposeModal.show" :width="480" placement="right">
      <NDrawerContent title="确认超限处置" closable>
        <div class="d-block">
          <label>限额</label>
          <p>{{ disposeModal.name }}</p>
        </div>
        <div class="d-block">
          <label>处置意见</label>
          <NInput
            v-model:value="disposeModal.opinion"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="说明压降措施、责任安排与预计回控时间"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="disposeModal.show = false">取消</NButton>
            <NPopconfirm @positive-click="submitDispose">
              <template #trigger>
                <NButton size="small" type="primary">确认处置</NButton>
              </template>
              确认提交超限处置意见？提交后将记录处置轨迹并同步监测台账。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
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
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub),
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.bar-row) {
  display: flex;
  align-items: center;
  gap: 10px;
}
.dt :deep(.bar-track) {
  flex: 1;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.dt :deep(.bar-num) {
  flex: 0 0 48px;
  font-size: 12px;
  color: var(--pv-text-2);
  text-align: right;
  font-variant-numeric: tabular-nums;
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
.bar-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bar-track {
  flex: 1;
  height: 8px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-track-lg {
  flex: 1;
  height: 10px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.bar-num {
  flex: 0 0 48px;
  font-size: 12px;
  color: var(--pv-text-2);
  text-align: right;
  font-variant-numeric: tabular-nums;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.rel-links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
}
</style>
