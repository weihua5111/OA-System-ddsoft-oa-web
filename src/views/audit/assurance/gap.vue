<script setup lang="ts">
// 20261225-chenweihua：FE-W16-05 保证缺口分析。
// 缺口列表（风险领域 / 现有覆盖 / 缺口描述 / 风险等级 / 建议责任部门），等级 / 领域 / 状态筛选 + 分页；
// 纯 CSS 缺口热力小矩阵；生成补充计划操作；详情抽屉关联问题互链。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { assuranceCoreApi } from '../api/assurance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { GapItem, GapLevel, GapStatus } from '../demo/ext/assurance-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAssuranceGap' });

const LEVEL_MAP: Record<GapLevel, string> = { HIGH: '高风险', MEDIUM: '中风险', LOW: '低风险' };
const LEVEL_TAG: Record<GapLevel, 'error' | 'warning' | 'info'> = { HIGH: 'error', MEDIUM: 'warning', LOW: 'info' };
const STATUS_MAP: Record<GapStatus, string> = { OPEN: '待补充', PLANNED: '已纳入计划', CLOSED: '已补全' };
const STATUS_TAG: Record<GapStatus, 'warning' | 'info' | 'success'> = {
  OPEN: 'warning',
  PLANNED: 'info',
  CLOSED: 'success'
};

const LEVELS: GapLevel[] = ['HIGH', 'MEDIUM', 'LOW'];

const loading = ref(false);
const err = ref('');
const allRows = ref<GapItem[]>([]);
const total = ref(0);

const query = reactive({
  riskLevel: null as string | null,
  domain: null as string | null,
  status: null as string | null,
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

const rows = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return allRows.value.slice(start, start + query.pageSize);
});

const domainOptions = computed(() => [...new Set(allRows.value.map(g => g.domain))].map(d => ({ label: d, value: d })));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    allRows.value = await assuranceCoreApi.gap.list({
      riskLevel: query.riskLevel,
      domain: query.domain,
      status: query.status,
      keyword: query.keyword.trim()
    });
    total.value = allRows.value.length;
  } catch (e) {
    err.value = errText(e);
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
  query.riskLevel = null;
  query.domain = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// 热力矩阵：领域 × 等级计数
const heatDomains = computed(() => [...new Set(allRows.value.map(g => g.domain))]);
function heatCount(domain: string, level: GapLevel): number {
  return allRows.value.filter(g => g.domain === domain && g.riskLevel === level).length;
}

async function planGap(g: GapItem): Promise<void> {
  try {
    await assuranceCoreApi.gap.plan(g.id);
    toastOk('已生成补充计划，缺口状态更新为已纳入计划');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情 ----------------

const router = useRouter();
const detail = reactive({ show: false, item: null as GapItem | null });

function openDetail(g: GapItem): void {
  detail.item = g;
  detail.show = true;
}

function goIssue(code: string): void {
  if (code && code !== '—') router.push(`/audit/issue/detail/${code}`);
}

// ---------------- 表格列 ----------------

const gapColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: GapItem) => h('span', { class: 'mono' }, r.code) },
  {
    title: '风险领域与缺口描述',
    key: 'gapDesc',
    minWidth: 240,
    render: (r: GapItem) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.gapDesc),
        h('div', { class: 'sub-text' }, `现有覆盖：${r.existingCoverage}`)
      ])
  },
  {
    title: '等级',
    key: 'riskLevel',
    width: 100,
    render: (r: GapItem) =>
      h(NTag, { size: 'small', bordered: false, type: LEVEL_TAG[r.riskLevel] }, () => LEVEL_MAP[r.riskLevel])
  },
  { title: '建议责任部门', key: 'suggestDept', width: 130 },
  {
    title: '状态',
    key: 'status',
    width: 120,
    render: (r: GapItem) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[r.status] }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: GapItem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status === 'OPEN'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => planGap(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '生成补充计划'),
                default: () => '确认基于该缺口生成审计补充计划？生成后缺口状态更新为「已纳入计划」。'
              }
            )
          : null
      ])
  }
];

const heatRows = computed(() =>
  heatDomains.value.map(domain => ({
    domain,
    HIGH: heatCount(domain, 'HIGH'),
    MEDIUM: heatCount(domain, 'MEDIUM'),
    LOW: heatCount(domain, 'LOW')
  }))
);

const heatColumns = [
  {
    title: '风险领域',
    key: 'domain',
    minWidth: 160,
    render: (r: { domain: string }) => h('span', { class: 'heat-domain' }, r.domain)
  },
  ...LEVELS.map(l => ({
    title: LEVEL_MAP[l],
    key: l,
    width: 90,
    align: 'center' as const,
    titleAlign: 'center' as const,
    render: (r: Record<GapLevel, number | string> & { domain: string }) => {
      const count = r[l] as number;
      return h('span', { class: ['heat-cell', `heat-${l}`, { dim: count === 0 }] }, String(count));
    }
  }))
];
</script>

<template>
  <AuditPage title="保证缺口分析" desc="三道防线监督覆盖缺口：风险等级、现有覆盖与建议责任部门，缺口纳入后续补充计划">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.riskLevel"
          size="small"
          placeholder="风险等级"
          clearable
          :options="LEVELS.map(l => ({ label: LEVEL_MAP[l], value: l }))"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.domain"
          size="small"
          placeholder="风险领域"
          clearable
          :options="domainOptions"
          style="width: 160px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="(Object.keys(STATUS_MAP) as GapStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }))"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 责任人"
          clearable
          style="width: 180px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <div class="heat-head">缺口分布（领域 × 等级）</div>
      <NDataTable
        class="dt heat-dt"
        :columns="heatColumns"
        :data="heatRows"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="r => r.domain"
      >
        <template #empty>
          <NEmpty description="暂无缺口分布" size="small" />
        </template>
      </NDataTable>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="gapColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无保证缺口" size="small" />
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

    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.code} · ${detail.item.domain}`" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="LEVEL_TAG[detail.item.riskLevel]">
            {{ LEVEL_MAP[detail.item.riskLevel] }}
          </NTag>
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
            {{ STATUS_MAP[detail.item.status] }}
          </NTag>
          <span>来源：{{ detail.item.source }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>建议责任部门</label>
            {{ detail.item.suggestDept }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>更新时间</label>
            {{ detail.item.updatedAt }}
          </div>
        </div>
        <div class="d-block">
          <label>现有覆盖</label>
          <p>{{ detail.item.existingCoverage }}</p>
        </div>
        <div class="d-block">
          <label>缺口描述</label>
          <p>{{ detail.item.gapDesc }}</p>
        </div>
        <div class="d-block">
          <label>关联问题</label>
          <button v-if="detail.item.relatedIssue !== '—'" class="link" @click="goIssue(detail.item.relatedIssue)">
            {{ detail.item.relatedIssue }}
          </button>
          <NEmpty v-else description="暂无关联问题" size="small" />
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
}
.heat-head {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 12px;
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
.dt :deep(.sub-text) {
  margin-top: 2px;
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
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.heat-domain) {
  color: var(--pv-text-2);
}
.dt :deep(.heat-cell) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 24px;
  border-radius: var(--pv-radius-sm);
  font-variant-numeric: tabular-nums;
}
.dt :deep(.heat-cell.dim) {
  color: var(--pv-faint);
  background: transparent;
}
.dt :deep(.heat-cell.heat-HIGH:not(.dim)) {
  background: rgb(var(--pv-error-color) / 0.16);
  color: var(--pv-error);
}
.dt :deep(.heat-cell.heat-MEDIUM:not(.dim)) {
  background: rgb(var(--pv-warning-color) / 0.16);
  color: var(--pv-warning);
}
.dt :deep(.heat-cell.heat-LOW:not(.dim)) {
  background: rgb(var(--pv-info-color) / 0.16);
  color: var(--pv-info);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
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
  gap: 8px;
  white-space: nowrap;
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
  margin-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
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
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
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
  margin-top: 12px;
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
