<script setup lang="ts">
// 20261225-chenweihua：FE-W18-01 数据治理审计。
// 数据域清单 + 质量规则检查结果（完整性/准确性/一致性/及时性评分条，数据域/结果筛选 + 分页）；
// 问题明细抽屉；「发起检查」内存操作。数据出口：govDataAiApi.dataCheck。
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
import { govDataAiApi } from '../api/gov-data-ai-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  type DataDomain,
  type DataQualityCheck,
  QUALITY_DIMENSION_MAP,
  QUALITY_RESULT_MAP,
  QUALITY_RESULT_OPTIONS,
  type QualityResult,
  RISK_LEVEL_MAP
} from '../demo/ext/gov-data-ai';

defineOptions({ name: 'AuditGovData' });

const loading = ref(false);
const err = ref('');
const domains = ref<DataDomain[]>([]);
const rows = ref<DataQualityCheck[]>([]);
const allRows = ref<DataQualityCheck[]>([]);
const total = ref(0);

const query = reactive({
  domainId: null as string | null,
  result: null as QualityResult | null,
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

const domainOptions = computed(() => domains.value.map(d => ({ label: d.name, value: d.id })));

const domainName = (id: string) => domains.value.find(d => d.id === id)?.name || id;

const stats = computed(() => {
  // 顶部统计卡为全量口径，不能只统计当前分页
  const checks = allRows.value;
  const avg = checks.length ? Math.round(checks.reduce((s, c) => s + c.score, 0) / checks.length) : 0;
  const weak = checks.filter(c => c.result !== 'PASS').length;
  return { domainCount: domains.value.length, ruleCount: checks.length, weak, avg };
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [domainList, page, allPage] = await Promise.all([
      govDataAiApi.dataDomain.list(),
      govDataAiApi.dataCheck.page({
        domainId: query.domainId || undefined,
        result: query.result || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      govDataAiApi.dataCheck.page({ pageNum: 1, pageSize: 500 })
    ]);
    domains.value = domainList || [];
    rows.value = page.rows || [];
    total.value = page.total || 0;
    allRows.value = allPage.rows || [];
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
  query.domainId = null;
  query.result = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

async function launchCheck(): Promise<void> {
  try {
    await govDataAiApi.dataCheck.launch();
    toastOk('已发起新一轮数据质量检查');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const detail = reactive({ show: false, item: null as DataQualityCheck | null });

async function openDetail(item: DataQualityCheck): Promise<void> {
  try {
    detail.item = await govDataAiApi.dataCheck.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function resultTagType(result: QualityResult): 'success' | 'warning' | 'error' {
  if (result === 'PASS') return 'success';
  if (result === 'WARN') return 'warning';
  return 'error';
}

function scoreBarClass(score: number): string {
  if (score >= 90) return 'ok';
  if (score >= 80) return 'warn';
  return 'bad';
}

const columns = [
  { title: '编号', key: 'code', width: 100, render: (r: DataQualityCheck) => h('span', { class: 'mono' }, r.code) },
  {
    title: '规则名称',
    key: 'ruleName',
    minWidth: 180,
    render: (r: DataQualityCheck) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.ruleName),
        h('div', { class: 'sub-text', title: r.detail }, r.detail)
      ])
  },
  { title: '数据域', key: 'domainId', minWidth: 120, render: (r: DataQualityCheck) => domainName(r.domainId) },
  { title: '维度', key: 'dimension', width: 100, render: (r: DataQualityCheck) => QUALITY_DIMENSION_MAP[r.dimension] },
  {
    title: '评分',
    key: 'score',
    width: 150,
    render: (r: DataQualityCheck) => [
      h('div', { class: 'bar' }, [
        h('div', { class: ['bar-fill', scoreBarClass(r.score)], style: { width: `${r.score}%` } })
      ]),
      h('span', { class: 'bar-num' }, String(r.score))
    ]
  },
  {
    title: '结果',
    key: 'result',
    width: 90,
    render: (r: DataQualityCheck) =>
      h(NTag, { size: 'small', bordered: false, type: resultTagType(r.result) }, () => QUALITY_RESULT_MAP[r.result])
  },
  {
    title: '检查时间',
    key: 'checkedAt',
    width: 130,
    render: (r: DataQualityCheck) => h('span', { class: 'nowrap' }, r.checkedAt)
  },
  {
    title: '问题',
    key: 'issueCount',
    width: 70,
    render: (r: DataQualityCheck) => h('span', { class: 'nowrap' }, String(r.issueCount))
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: DataQualityCheck) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage
    title="数据治理审计"
    desc="数据域清单与质量规则检查结果：完整性 / 准确性 / 一致性 / 及时性维度评分与问题明细"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.domainId"
          size="small"
          placeholder="数据域"
          clearable
          :options="domainOptions"
          style="width: 180px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.result"
          size="small"
          placeholder="检查结果"
          clearable
          :options="QUALITY_RESULT_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="规则名 / 编号 / 负责人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NPopconfirm @positive-click="launchCheck">
        <template #trigger>
          <NButton size="small" type="primary">发起检查</NButton>
        </template>
        确认立即发起新一轮全量数据质量检查？检查结果将覆盖当前评分。
      </NPopconfirm>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.domainCount }}</span>
        <span class="stat-label">数据域</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.ruleCount }}</span>
        <span class="stat-label">检查规则</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.weak }}</span>
        <span class="stat-label">关注 / 不通过</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avg }}</span>
        <span class="stat-label">平均得分</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <div class="card">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: DataQualityCheck) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无数据质量检查记录" size="small" />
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
          <div class="d-name">{{ detail.item.ruleName }}</div>
          <div class="d-meta">
            <NTag
              size="small"
              :bordered="false"
              :type="detail.item.result === 'PASS' ? 'success' : detail.item.result === 'WARN' ? 'warning' : 'error'"
            >
              {{ QUALITY_RESULT_MAP[detail.item.result] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ QUALITY_DIMENSION_MAP[detail.item.dimension] }}</span>
            <span>数据域：{{ domainName(detail.item.domainId) }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>评分</label>
            {{ detail.item.score }} 分
          </div>
          <div>
            <label>检查时间</label>
            {{ detail.item.checkedAt }}
          </div>
          <div>
            <label>负责人</label>
            {{ detail.item.ownerName }}
          </div>
        </div>

        <div class="d-block">
          <label>检查口径</label>
          <p>{{ detail.item.detail || '-' }}</p>
        </div>

        <div class="d-block">
          <label>问题明细（{{ detail.item.issues.length }}）</label>
          <div v-if="detail.item.issues.length" class="issue-list">
            <div v-for="issue in detail.item.issues" :key="issue.id" class="issue-row">
              <NTag
                size="small"
                :bordered="false"
                :type="issue.severity === 'HIGH' ? 'error' : issue.severity === 'MEDIUM' ? 'warning' : 'info'"
              >
                {{ RISK_LEVEL_MAP[issue.severity] }}
              </NTag>
              <div>
                <div class="issue-title">{{ issue.title }}</div>
                <div class="issue-desc">{{ issue.desc }}</div>
              </div>
            </div>
          </div>
          <NEmpty v-else description="本轮未发现问题" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>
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
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 300px;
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
.dt :deep(.nowrap) {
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
.issue-list {
  display: flex;
  flex-direction: column;
}
.issue-row {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue-row:last-child {
  border-bottom: 0;
}
.issue-title {
  font-size: 12px;
  color: var(--pv-text);
}
.issue-desc {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
</style>
