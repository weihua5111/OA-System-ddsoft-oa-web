<script setup lang="ts">
// 20261225-chenweihua：FE-W13-07 境外审计。
// 境外机构台账筛选（国别 / 状态 / 关键词）+ 资料清单提交率 + 问题导入明细抽屉 + 发起资料收集操作。
// 数据出口：specialItInvApi.overseas。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { specialItInvApi } from '../api/special-it-inv-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { OVS_STATUS_MAP, OVS_STATUS_OPTIONS, type OverseasEntity, type OvsStatus } from '../demo/ext/special-it-inv';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialOverseas' });

const loading = ref(false);
const err = ref('');
const rows = ref<OverseasEntity[]>([]);

const query = reactive({
  country: null as string | null,
  status: null as OvsStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const countryOptions = computed(() => [...new Set(rows.value.map(r => r.country))].map(c => ({ label: c, value: c })));

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.country && i.country !== query.country) return false;
    if (query.status && i.status !== query.status) return false;
    if (text && ![i.orgName, i.country, i.bizType, i.code].some(v => v.toLowerCase().includes(text))) return false;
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
  collecting: rows.value.filter(i => i.status === 'COLLECTING').length,
  reviewing: rows.value.filter(i => i.status === 'REVIEWING').length,
  issues: rows.value.reduce((s, i) => s + i.issueCount, 0)
}));

function statusTagType(status: OvsStatus): 'default' | 'info' | 'warning' | 'success' {
  if (status === 'COLLECTING') return 'info';
  if (status === 'REVIEWING') return 'warning';
  if (status === 'CLOSED') return 'success';
  return 'default';
}

function levelTagType(level: 'HIGH' | 'MID' | 'LOW'): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}

function issueStatusText(status: 'OPEN' | 'FIXING' | 'CLOSED'): string {
  if (status === 'OPEN') return '待整改';
  if (status === 'FIXING') return '整改中';
  return '已闭环';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await specialItInvApi.overseas.page({ pageNum: 1, pageSize: 500 });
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
  query.country = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as OverseasEntity | null });

async function openDetail(item: OverseasEntity): Promise<void> {
  try {
    detail.item = await specialItInvApi.overseas.detail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function collect(item: OverseasEntity): Promise<void> {
  try {
    await specialItInvApi.overseas.collect(item.id);
    toastOk('资料收集任务已发起');
    await load();
  } catch (e) {
    toastError(e);
  }
}

const overseasColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: OverseasEntity) => h('span', { class: 'mono' }, r.code) },
  {
    title: '境外机构 / 国别',
    key: 'orgName',
    minWidth: 180,
    render: (r: OverseasEntity) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.orgName),
        h('div', { class: 'sub-text' }, r.country)
      ])
  },
  { title: '业务类型', key: 'bizType', width: 120 },
  {
    title: '资料提交率',
    key: 'submitRate',
    width: 150,
    render: (r: OverseasEntity) =>
      h('div', { class: 'score-line' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${r.submitRate}%` } })]),
        h('span', { class: 'score-num' }, `${r.submitRate}%`)
      ])
  },
  {
    title: '问题数',
    key: 'issueCount',
    width: 80,
    render: (r: OverseasEntity) => h('span', { class: 'nowrap num' }, String(r.issueCount))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: OverseasEntity) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => OVS_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: OverseasEntity) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'warning', size: 'tiny', disabled: r.status === 'CLOSED', onClick: () => collect(r) },
          () => '发起收集'
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="境外审计" desc="境外机构经营合规、资料归集与境外问题整改跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.country"
          size="small"
          placeholder="国别"
          clearable
          :options="countryOptions"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="审计状态"
          clearable
          :options="OVS_STATUS_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="机构 / 国别 / 业务类型"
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
        <span class="kpi-label">境外机构</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.collecting }}</span>
        <span class="kpi-label">资料收集中</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.reviewing }}</span>
        <span class="kpi-label">审核中</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.issues }}</span>
        <span class="kpi-label">境外问题</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="overseasColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: OverseasEntity) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无境外机构台账" size="small" />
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

    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.orgName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ OVS_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.country }} · {{ detail.item.bizType }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>主审人员</label>
            {{ detail.item.owner }}
          </div>
          <div>
            <label>资料提交率</label>
            {{ detail.item.submitRate }}%
          </div>
          <div>
            <label>问题数</label>
            {{ detail.item.issueCount }} 项
          </div>
        </div>

        <div class="d-block">
          <label>资料提交进度</label>
          <div class="bar-track bar-lg">
            <div class="bar-fill" :style="{ width: `${detail.item.submitRate}%` }" />
          </div>
          <div class="score-note">{{ detail.item.note }}</div>
        </div>

        <div class="d-block">
          <label>问题导入明细</label>
          <div v-if="detail.item.issues.length" class="issue-list">
            <div v-for="issue in detail.item.issues" :key="issue.id" class="issue-row">
              <div class="issue-head">
                <span class="issue-title">{{ issue.title }}</span>
                <NTag size="small" :bordered="false" :type="levelTagType(issue.level)">
                  {{ issue.level === 'HIGH' ? '高' : issue.level === 'MID' ? '中' : '低' }}
                </NTag>
              </div>
              <div class="issue-meta">
                <span>责任人 {{ issue.owner }}</span>
                <NTag
                  size="tiny"
                  :bordered="false"
                  :type="issue.status === 'CLOSED' ? 'success' : issue.status === 'FIXING' ? 'warning' : 'info'"
                >
                  {{ issueStatusText(issue.status) }}
                </NTag>
              </div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无导入问题" size="small" /></div>
        </div>

        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton
              size="small"
              type="primary"
              :disabled="detail.item.status === 'CLOSED'"
              @click="collect(detail.item)"
            >
              发起资料收集
            </NButton>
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
.bar-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-lg {
  height: 8px;
  margin: 8px 0;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.score-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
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
.issue-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.issue-row {
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}
.issue-title {
  color: var(--pv-text);
}
.issue-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
