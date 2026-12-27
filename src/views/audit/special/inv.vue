<script setup lang="ts">
// 20261225-chenweihua：FE-W13-06 投资项目后评价。
// 被投项目列表筛选（投后年度 / 关键词）+ 指标计算卡（IRR / NPV / 回收期 / EVA，目标 vs 实际，偏差 >10% 标红）+ 详情抽屉与重新计算。
// 数据出口：specialItInvApi.inv。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { specialItInvApi } from '../api/special-it-inv-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { InvIndicator, InvProject } from '../demo/ext/special-it-inv';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialInv' });

const loading = ref(false);
const err = ref('');
const rows = ref<InvProject[]>([]);

const query = reactive({ postYear: null as number | null, keyword: '', pageNum: 1, pageSize: 8 });

const yearOptions = [
  { label: '2025 年度', value: 2025 },
  { label: '2026 年度', value: 2026 }
];

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.postYear && i.postYear !== query.postYear) return false;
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
  highDev: rows.value.filter(p => p.indicators.some(x => Math.abs(x.deviationPct) > 10)).length,
  findings: rows.value.reduce((s, p) => s + p.findings, 0)
}));

function devTagType(ind: InvIndicator): 'error' | 'success' {
  return Math.abs(ind.deviationPct) > 10 ? 'error' : 'success';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await specialItInvApi.inv.page({ pageNum: 1, pageSize: 500 });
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
  query.postYear = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as InvProject | null });

async function openDetail(item: InvProject): Promise<void> {
  try {
    detail.item = await specialItInvApi.inv.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function recalc(item: InvProject): Promise<void> {
  try {
    const updated = await specialItInvApi.inv.recalc(item.id);
    toastOk('指标已重新计算');
    detail.item = updated;
    await load();
  } catch (e) {
    toastError(e);
  }
}

function indicatorValue(ind: InvIndicator): string {
  return `${ind.actual}${ind.unit}`;
}

const invColumns = [
  {
    title: '项目名称 / 地点',
    key: 'name',
    minWidth: 180,
    render: (r: InvProject) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, r.location)
      ])
  },
  {
    title: '投资额（万元）',
    key: 'investWan',
    width: 130,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, r.investWan.toLocaleString())
  },
  {
    title: '投后年度',
    key: 'postYear',
    width: 90,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, String(r.postYear))
  },
  {
    title: 'IRR',
    key: 'irr',
    width: 80,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, `${r.indicators[0]?.actual ?? ''}%`)
  },
  {
    title: 'NPV（万元）',
    key: 'npv',
    width: 110,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, `${r.indicators[1]?.actual ?? ''}`)
  },
  {
    title: '回收期（年）',
    key: 'payback',
    width: 100,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, `${r.indicators[2]?.actual ?? ''}`)
  },
  {
    title: 'EVA（万元）',
    key: 'eva',
    width: 110,
    render: (r: InvProject) => h('span', { class: 'nowrap num' }, `${r.indicators[3]?.actual ?? ''}`)
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: InvProject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => recalc(r) }, () => '重新计算')
      ])
  }
];
</script>

<template>
  <AuditPage title="投资后评价" desc="被投项目指标目标对比、偏差归因与投后履职评价">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.postYear"
          size="small"
          placeholder="投后年度"
          clearable
          :options="yearOptions"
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
        <span class="kpi-label">被投项目</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.highDev }}</span>
        <span class="kpi-label">指标偏差超 10%</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.findings }}</span>
        <span class="kpi-label">评价发现问题</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="invColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: InvProject) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无被投项目" size="small" />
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

    <NDrawer v-model:show="detail.show" :width="640" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.location }}</span>
            <span>投后年度 {{ detail.item.postYear }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>投资额（万元）</label>
            {{ detail.item.investWan.toLocaleString() }}
          </div>
          <div>
            <label>评价发现问题</label>
            {{ detail.item.findings }} 项
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
        </div>

        <div class="d-block">
          <label>指标计算（目标 vs 实际）</label>
          <div v-for="ind in detail.item.indicators" :key="ind.key" class="ind-row">
            <div class="ind-head">
              <span>{{ ind.name }}（{{ ind.unit }}）</span>
              <NTag size="small" :bordered="false" :type="devTagType(ind)">
                偏差 {{ ind.deviationPct > 0 ? '+' : '' }}{{ ind.deviationPct }}%
              </NTag>
            </div>
            <div class="ind-values">
              <span>目标 {{ ind.target }}</span>
              <span>实际 {{ indicatorValue(ind) }}</span>
            </div>
            <div class="bar-track">
              <div
                class="bar-fill"
                :class="{ 'bar-error': Math.abs(ind.deviationPct) > 10 }"
                :style="{ width: `${Math.min(100, Math.abs(ind.deviationPct) * 5)}%` }"
              />
            </div>
          </div>
          <NEmpty v-if="!detail.item.indicators.length" description="暂无指标计算结果" size="small" />
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="recalc(detail.item)">重新计算</NButton>
          </div>
        </template>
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
.ind-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.ind-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text);
}
.ind-values {
  display: flex;
  gap: 16px;
  margin: 4px 0;
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.bar-error {
  background: var(--pv-error);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
