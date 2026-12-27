<script setup lang="ts">
// 20261225-chenweihua：FE-W13-02 工程审计。
// 项目库筛选（状态 / 关键词）+ 全过程节点链（立项→决算）+ 超概算预警（超 10% 红色）+ 委外协审列表；详情抽屉。
// 数据出口：specialCoreApi.eng。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { specialCoreApi } from '../api/special-core-ext-api';
import { errText, toastError } from '../feedback';
import { ENG_STATUS_MAP, ENG_STATUS_OPTIONS, type EngProject, type EngStatus } from '../demo/ext/special-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialEng' });

const loading = ref(false);
const err = ref('');
const rows = ref<EngProject[]>([]);

const query = reactive({
  status: null as EngStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.status && i.status !== query.status) return false;
    if (text && ![i.name, i.code, i.location, i.owner].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  });
});

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const pageRows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});

const stats = computed(() => ({
  total: rows.value.length,
  ongoing: rows.value.filter(i => i.status === 'ONGOING').length,
  overBudget: rows.value.filter(i => i.overPct > 10).length,
  reviewers: rows.value.reduce((s, i) => s + i.reviewers.length, 0)
}));

function statusTagType(status: EngStatus): 'default' | 'info' | 'success' | 'warning' {
  if (status === 'ONGOING') return 'info';
  if (status === 'SETTLED') return 'warning';
  if (status === 'FINALED') return 'success';
  return 'default';
}

function overTagType(pct: number): 'error' | 'warning' | 'success' {
  if (pct > 10) return 'error';
  if (pct > 0) return 'warning';
  return 'success';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await specialCoreApi.eng.page({ pageNum: 1, pageSize: 500 });
    rows.value = page.rows || [];
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as EngProject | null });

async function openDetail(item: EngProject): Promise<void> {
  try {
    detail.item = await specialCoreApi.eng.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function nodeStatusClass(status: 'DONE' | 'DOING' | 'PENDING'): string {
  if (status === 'DONE') return 'node-done';
  if (status === 'DOING') return 'node-doing';
  return 'node-pending';
}

const engColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: EngProject) => h('span', { class: 'mono' }, r.code) },
  {
    title: '项目名称 / 地点',
    key: 'name',
    minWidth: 180,
    render: (r: EngProject) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.location)
      ])
  },
  {
    title: '投资额（万元）',
    key: 'investWan',
    width: 130,
    render: (r: EngProject) => h('span', { class: 'nowrap num' }, r.investWan.toLocaleString())
  },
  {
    title: '形象进度',
    key: 'progress',
    width: 150,
    render: (r: EngProject) =>
      h('div', { class: 'score-line' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${r.progress}%` } })]),
        h('span', { class: 'score-num' }, `${r.progress}%`)
      ])
  },
  {
    title: '概算 / 实际（万元）',
    key: 'budgetWan',
    width: 170,
    render: (r: EngProject) =>
      h('span', { class: 'nowrap num' }, `${r.budgetWan.toLocaleString()} / ${r.actualWan.toLocaleString()}`)
  },
  {
    title: '超概算',
    key: 'overPct',
    width: 100,
    render: (r: EngProject) =>
      h(NTag, { size: 'small', bordered: false, type: overTagType(r.overPct) }, () =>
        r.overPct > 0 ? `+${r.overPct}%` : `${r.overPct}%`
      )
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: EngProject) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => ENG_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: EngProject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ])
  }
];
</script>

<template>
  <AuditPage title="工程审计" desc="工程项目全过程节点核查、概算偏差预警与委外协审跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="项目状态"
          clearable
          :options="ENG_STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目名 / 编号 / 地点"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">工程项目</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.ongoing }}</span>
        <span class="kpi-label">在建项目</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.overBudget }}</span>
        <span class="kpi-label">超概算超 10%</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.reviewers }}</span>
        <span class="kpi-label">委外协审机构</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="engColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: EngProject) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无工程项目" size="small" />
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">共 {{ filtered.length }} 条</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="query.pageNum -= 1">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="query.pageNum += 1">下一页</NButton>
      </div>
    </div>

    <NDrawer v-model:show="detail.show" :width="720" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ ENG_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.location }}</span>
          </div>
        </div>

        <div v-if="detail.item.overPct > 10" class="warn-banner">
          超概算预警：实际造价较概算超 {{ detail.item.overPct }}%（超过 10% 红线），需核查变更与结算依据。
        </div>

        <div class="d-grid">
          <div>
            <label>投资额（万元）</label>
            {{ detail.item.investWan.toLocaleString() }}
          </div>
          <div>
            <label>概算（万元）</label>
            {{ detail.item.budgetWan.toLocaleString() }}
          </div>
          <div>
            <label>实际（万元）</label>
            {{ detail.item.actualWan.toLocaleString() }}
          </div>
        </div>

        <div class="d-block">
          <label>全过程节点链</label>
          <div class="node-chain">
            <div
              v-for="node in detail.item.nodes"
              :key="node.name"
              class="node-item"
              :class="nodeStatusClass(node.status)"
            >
              <span class="node-dot" />
              <span class="node-name">{{ node.name }}</span>
              <span class="node-date">{{ node.date || '—' }}</span>
            </div>
          </div>
        </div>

        <div class="d-block">
          <label>委外协审机构</label>
          <div v-if="detail.item.reviewers.length" class="reviewer-list">
            <div v-for="rv in detail.item.reviewers" :key="rv.org" class="reviewer-row">
              <div class="reviewer-head">
                <span class="reviewer-org">{{ rv.org }}</span>
                <span class="reviewer-amount">{{ rv.contractWan }} 万元 · 进度 {{ rv.progress }}%</span>
              </div>
              <div class="reviewer-scope">{{ rv.scope }}</div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无委外协审机构" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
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
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
.dt :deep(.score-line) {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.dt :deep(.bar-track) {
  flex: 1;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
  min-width: 60px;
}
.dt :deep(.bar-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.score-num) {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.empty {
  padding: 20px;
  text-align: center;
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
.warn-banner {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
  margin-bottom: 12px;
}
.node-chain {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.node-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  min-width: 88px;
}
.node-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}
.node-done .node-dot {
  background: var(--pv-success);
}
.node-doing .node-dot {
  background: var(--pv-primary);
}
.node-pending .node-dot {
  background: var(--pv-faint);
}
.node-name {
  font-size: 12px;
  color: var(--pv-text);
}
.node-date {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.reviewer-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.reviewer-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.reviewer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
}
.reviewer-org {
  color: var(--pv-text);
}
.reviewer-amount {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.reviewer-scope {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
</style>
