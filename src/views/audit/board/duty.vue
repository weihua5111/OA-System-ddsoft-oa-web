<script setup lang="ts">
// 20261225-chenweihua：FE-W23-06 董事履职记录。
// 董事列表（姓名/职务/任期/参会次数/出席率条/发表意见数）+ 年度履职明细（年度与董事筛选 + 分页）；
// 履职评价详情抽屉。数据出口：boardCoreApi.duty。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NSelect, NSpin, NTag } from 'naive-ui';
import dayjs from 'dayjs';
import AuditPage from '../components/AuditPage.vue';
import { boardCoreApi } from '../api/board-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { DirectorDuty, DutyRecord } from '../demo/ext/board-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditBoardDuty' });

const query = reactive({
  year: null as number | null,
  directorId: null as string | null,
  pageNum: 1,
  pageSize: 8
});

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
  return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

/** 按当前筛选导出董事履职明细 CSV */
async function exportRecords(): Promise<void> {
  try {
    const p = await boardCoreApi.duty.records({
      year: query.year,
      directorId: query.directorId,
      pageNum: 1,
      pageSize: 9999
    });
    if (!p.rows.length) {
      toastError('当前筛选无履职明细可导出');
      return;
    }
    const header = ['年度', '董事', '职务', '参会次数', '应参会次数', '出席率(%)', '发表意见数', '年度说明'];
    const lines = p.rows.map(r =>
      [
        r.year,
        r.directorName,
        r.role,
        r.attended,
        r.total,
        r.total ? Math.round((r.attended / r.total) * 100) : 0,
        r.opinions,
        r.remark
      ]
        .map(csvCell)
        .join(',')
    );
    downloadBlob(
      `董事履职明细-${dayjs().format('YYYYMMDD-HHmm')}.csv`,
      `\uFEFF${header.map(csvCell).join(',')}\n${lines.join('\n')}`,
      'text/csv;charset=utf-8'
    );
    toastOk(`已导出 ${p.rows.length} 条履职明细`);
  } catch (e) {
    toastError(e);
  }
}

interface DutyRow extends DutyRecord {
  directorName: string;
  role: string;
}

const loading = ref(false);
const err = ref('');
const directors = ref<DirectorDuty[]>([]);
const records = ref<DutyRow[]>([]);
const total = ref(0);

const currentYear = dayjs().year();
const yearOptions = computed(() =>
  [currentYear, currentYear - 1, currentYear - 2, currentYear - 3].map(y => ({ label: `${y} 年度`, value: y }))
);

const directorOptions = computed(() => directors.value.map(d => ({ label: `${d.name}（${d.role}）`, value: d.id })));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function attendanceRate(d: DirectorDuty): number {
  if (!d.meetingsTotal) return 0;
  return Math.round((d.meetingsAttended / d.meetingsTotal) * 100);
}

function rateColor(rate: number): string {
  if (rate >= 90) return 'var(--pv-success)';
  if (rate >= 75) return 'var(--pv-primary)';
  return 'var(--pv-warning)';
}

function evalTagType(level: string): 'success' | 'info' | 'warning' {
  if (level === '优秀') return 'success';
  if (level === '良好') return 'info';
  return 'warning';
}

const recordColumns = [
  { title: '年度', key: 'year', width: 80, render: (r: DutyRow) => h('span', { class: 'num' }, String(r.year)) },
  { title: '董事', key: 'directorName', minWidth: 100 },
  { title: '职务', key: 'role', minWidth: 120 },
  {
    title: '参会次数',
    key: 'attended',
    width: 110,
    render: (r: DutyRow) => h('span', { class: 'num' }, `${r.attended} / ${r.total}`)
  },
  {
    title: '出席率',
    key: 'rate',
    width: 100,
    render: (r: DutyRow) => h('span', { class: 'num' }, `${r.total ? Math.round((r.attended / r.total) * 100) : 0}%`)
  },
  {
    title: '发表意见',
    key: 'opinions',
    width: 90,
    render: (r: DutyRow) => h('span', { class: 'num' }, String(r.opinions))
  },
  { title: '年度说明', key: 'remark', minWidth: 220, ellipsis: { tooltip: true } }
];

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [dList, p] = await Promise.all([
      boardCoreApi.duty.directors(),
      boardCoreApi.duty.records({
        year: query.year,
        directorId: query.directorId,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      })
    ]);
    directors.value = dList;
    records.value = p.rows;
    total.value = p.total;
    if (!p.rows.length && p.total > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    directors.value = [];
    records.value = [];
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
  query.year = null;
  query.directorId = null;
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as DirectorDuty | null });

async function openDetail(item: DirectorDuty): Promise<void> {
  try {
    detail.item = await boardCoreApi.duty.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}
</script>

<template>
  <AuditPage title="董事履职记录" desc="董事出席会议、发表意见与履职评价情况归集，支撑董事会履职考核与专门委员会监督">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.directorId"
          size="small"
          placeholder="董事"
          clearable
          :options="directorOptions"
          style="width: 200px"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportRecords">导出履职明细（CSV）</NButton>
    </template>

    <div class="card">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && !directors.length" description="暂无董事履职档案" size="small" class="grid-empty" />
        <div v-else class="dir-grid">
          <button v-for="d in directors" :key="d.id" class="dir-card" @click="openDetail(d)">
            <div class="dir-top">
              <span class="dir-name">{{ d.name }}</span>
              <NTag size="tiny" :bordered="false" :type="evalTagType(d.evalLevel)">{{ d.evalLevel }}</NTag>
            </div>
            <div class="dir-role">{{ d.role }}</div>
            <div class="dir-term">任期：{{ d.term }}</div>
            <div class="dir-rate">
              <div class="bar-track">
                <div
                  class="bar-fill"
                  :style="{ width: `${attendanceRate(d)}%`, background: rateColor(attendanceRate(d)) }"
                />
              </div>
              <span class="bar-num">{{ attendanceRate(d) }}%</span>
            </div>
            <div class="dir-stats">
              <span>参会 {{ d.meetingsAttended }}/{{ d.meetingsTotal }}</span>
              <span>意见 {{ d.opinionCount }}</span>
              <span>评分 {{ d.evalScore }}</span>
            </div>
          </button>
        </div>
      </NSpin>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="rec-table"
          :columns="recordColumns"
          :data="records"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: DutyRow) => `${r.year}-${r.directorName}`"
        >
          <template #empty>
            <NEmpty description="暂无年度履职明细" size="small" />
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

    <!-- 履职评价详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="evalTagType(detail.item.evalLevel)">
              {{ detail.item.evalLevel }}
            </NTag>
            <span>{{ detail.item.role }}</span>
            <span>任期：{{ detail.item.term }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>参会次数</label>
            {{ detail.item.meetingsAttended }} / {{ detail.item.meetingsTotal }}
          </div>
          <div>
            <label>出席率</label>
            {{ attendanceRate(detail.item) }}%
          </div>
          <div>
            <label>发表意见</label>
            {{ detail.item.opinionCount }} 条
          </div>
        </div>

        <div class="d-block">
          <label>履职评价</label>
          <p>{{ detail.item.summary }}</p>
        </div>

        <div class="d-block">
          <label>分年度履职记录</label>
          <div v-for="r in detail.item.records" :key="r.year" class="rec-row">
            <div class="rec-top">
              <span class="rec-year">{{ r.year }}</span>
              <span class="rec-stat">参会 {{ r.attended }}/{{ r.total }} · 意见 {{ r.opinions }}</span>
            </div>
            <div class="rec-remark">{{ r.remark }}</div>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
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
  padding: 16px 20px;
  min-width: 0;
  margin-top: 12px;
}
.card:first-of-type {
  margin-top: 0;
}
.dir-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 16px;
}
.grid-empty {
  padding: 24px 0;
}
.dir-card {
  min-width: 0;
  padding: 16px;
  background: var(--pv-fill);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  text-align: left;
  cursor: pointer;
}
.dir-card:hover {
  border-color: var(--pv-primary);
}
.dir-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.dir-name {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.dir-role {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.dir-term {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dir-rate {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 0 8px;
}
.bar-track {
  flex: 1 1 auto;
  min-width: 60px;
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
  font-size: 12px;
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dir-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 11px;
  color: var(--pv-muted);
}
.rec-table {
  margin-top: 12px;
}
.rec-table :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.rec-table :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.rec-table :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.rec-table :deep(.num) {
  font-variant-numeric: tabular-nums;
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
  margin-top: 12px;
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
  flex-wrap: wrap;
  align-items: center;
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
.rec-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.rec-row:last-child {
  border-bottom: 0;
}
.rec-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.rec-year {
  font-weight: 600;
  color: var(--pv-text);
}
.rec-stat {
  font-size: 11px;
  color: var(--pv-muted);
}
.rec-remark {
  margin-top: 4px;
  font-size: 12px;
  color: var(--pv-text-2);
}
</style>
