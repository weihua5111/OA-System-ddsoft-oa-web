<script setup lang="ts">
// 20261225-chenweihua：FE-W18-06 IT 治理审计。
// IT 战略与治理清单（规划/组织/指标/投入）+ IT 项目组合（状态/关键词筛选 + 分页）+ 治理问题列表；项目详情抽屉。
// 数据出口：govItEsgApi.itGov。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { govItEsgApi } from '../api/gov-it-esg-ext-api';
import { errText, toastError } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  IT_GOV_DIMENSION_MAP,
  IT_PROJECT_STATUS_MAP,
  IT_PROJECT_STATUS_OPTIONS,
  type ItGovernanceItem,
  type ItIssue,
  type ItProject,
  type ItProjectStatus,
  RISK_LEVEL_MAP
} from '../demo/ext/gov-it-esg';

defineOptions({ name: 'AuditGovIt' });

const loading = ref(false);
const err = ref('');
const govItems = ref<ItGovernanceItem[]>([]);
const projects = ref<ItProject[]>([]);
const issues = ref<ItIssue[]>([]);
const total = ref(0);

const query = reactive({
  status: null as ItProjectStatus | null,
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

const govStatusMap: Record<string, { text: string; type: 'success' | 'warning' | 'info' }> = {
  ACTIVE: { text: '已落实', type: 'success' },
  REVIEW: { text: '核查中', type: 'info' },
  GAP: { text: '存在差距', type: 'warning' }
};

const issueStatusMap: Record<string, { text: string; type: 'warning' | 'info' | 'success' }> = {
  OPEN: { text: '待整改', type: 'warning' },
  FIXING: { text: '整改中', type: 'info' },
  CLOSED: { text: '已闭环', type: 'success' }
};

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [govList, projPage, issueList] = await Promise.all([
      govItEsgApi.itGov.list(),
      govItEsgApi.itGov.projectPage({
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      govItEsgApi.itGov.issues()
    ]);
    govItems.value = govList || [];
    projects.value = projPage.rows || [];
    total.value = projPage.total || 0;
    issues.value = issueList || [];
  } catch (e) {
    err.value = errText(e);
    projects.value = [];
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
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as ItProject | null });

async function openDetail(item: ItProject): Promise<void> {
  try {
    detail.item = item;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function projectStatusType(status: ItProjectStatus): 'success' | 'warning' | 'info' {
  if (status === 'DONE') return 'success';
  if (status === 'PAUSED') return 'warning';
  return 'info';
}

const govColumns = [
  { title: '编号', key: 'code', width: 100, render: (r: ItGovernanceItem) => h('span', { class: 'mono' }, r.code) },
  {
    title: '治理事项',
    key: 'item',
    minWidth: 160,
    render: (r: ItGovernanceItem) => h('span', { class: 'cell-name' }, r.item)
  },
  { title: '维度', key: 'dimension', width: 110, render: (r: ItGovernanceItem) => IT_GOV_DIMENSION_MAP[r.dimension] },
  {
    title: '口径说明',
    key: 'content',
    minWidth: 240,
    render: (r: ItGovernanceItem) => h('span', { class: 'ellipsis', title: r.content }, r.content)
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: ItGovernanceItem) =>
      h(NTag, { size: 'small', bordered: false, type: govStatusMap[r.status].type }, () => govStatusMap[r.status].text)
  }
];

const projectColumns = [
  { title: '编号', key: 'code', width: 100, render: (r: ItProject) => h('span', { class: 'mono' }, r.code) },
  {
    title: '项目名称',
    key: 'name',
    minWidth: 180,
    render: (r: ItProject) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text', title: r.desc }, r.desc)
      ])
  },
  {
    title: '预算（万元）',
    key: 'budgetWan',
    width: 110,
    render: (r: ItProject) => h('span', { class: 'nowrap' }, r.budgetWan.toLocaleString())
  },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render: (r: ItProject) => [
      h('div', { class: 'bar' }, [h('div', { class: 'bar-fill', style: { width: `${r.progress}%` } })]),
      h('span', { class: 'bar-num' }, `${r.progress}%`)
    ]
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: ItProject) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: projectStatusType(r.status) },
        () => IT_PROJECT_STATUS_MAP[r.status]
      )
  },
  { title: '负责人', key: 'ownerName', width: 100 },
  {
    title: '启动时间',
    key: 'startAt',
    width: 100,
    render: (r: ItProject) => h('span', { class: 'nowrap' }, r.startAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: ItProject) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="IT 治理审计" desc="IT 战略规划、组织架构、指标体系与投入占比；IT 项目组合进度与治理问题跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="项目状态"
          clearable
          :options="IT_PROJECT_STATUS_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目名 / 编号 / 负责人"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <NSpin :show="loading">
      <div class="card">
        <div class="card-head">
          <span class="card-title">IT 战略与治理清单</span>
          <span class="card-extra">共 {{ govItems.length }} 项治理事项</span>
        </div>
        <NDataTable
          class="dt"
          :columns="govColumns"
          :data="govItems"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ItGovernanceItem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无 IT 治理事项" size="small" />
          </template>
        </NDataTable>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">IT 项目组合</span>
        </div>
        <NDataTable
          class="dt"
          :columns="projectColumns"
          :data="projects"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ItProject) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无 IT 项目" size="small" />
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

      <div class="card">
        <div class="card-head">
          <span class="card-title">IT 治理问题（{{ issues.length }}）</span>
        </div>
        <div class="issue-list">
          <div v-for="issue in issues" :key="issue.id" class="issue-row">
            <NTag
              size="small"
              :bordered="false"
              :type="issue.level === 'HIGH' ? 'error' : issue.level === 'MEDIUM' ? 'warning' : 'info'"
            >
              {{ RISK_LEVEL_MAP[issue.level] }}
            </NTag>
            <div class="issue-main">
              <div class="issue-title">{{ issue.title }}</div>
              <div class="issue-desc">责任部门：{{ issue.owner }}</div>
            </div>
            <NTag size="small" :bordered="false" :type="issueStatusMap[issue.status].type">
              {{ issueStatusMap[issue.status].text }}
            </NTag>
          </div>
          <NEmpty v-if="!issues.length" description="暂无治理问题" size="small" />
        </div>
      </div>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag
              size="small"
              :bordered="false"
              :type="detail.item.status === 'DONE' ? 'success' : detail.item.status === 'PAUSED' ? 'warning' : 'info'"
            >
              {{ IT_PROJECT_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>预算（万元）</label>
            {{ detail.item.budgetWan.toLocaleString() }}
          </div>
          <div>
            <label>进度</label>
            {{ detail.item.progress }}%
          </div>
          <div>
            <label>启动时间</label>
            {{ detail.item.startAt }}
          </div>
        </div>
        <div class="d-block">
          <label>负责人</label>
          <p>{{ detail.item.ownerName }}</p>
        </div>
        <div class="d-block">
          <label>项目说明</label>
          <p>{{ detail.item.desc || '-' }}</p>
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
  padding: 12px 16px 16px;
  min-width: 0;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.card-extra {
  font-size: 12px;
  color: var(--pv-muted);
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
.dt :deep(.cell-name) {
  color: var(--pv-text);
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
  max-width: 260px;
}
.dt :deep(.ellipsis) {
  display: block;
  max-width: 300px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.nowrap) {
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
  background: var(--pv-primary);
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
.issue-list {
  display: flex;
  flex-direction: column;
}
.issue-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue-row:last-child {
  border-bottom: 0;
}
.issue-main {
  flex: 1;
  min-width: 0;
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
