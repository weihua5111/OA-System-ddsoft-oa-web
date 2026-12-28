<script setup lang="ts">
// 20261225-chenweihua：FE-W18-06 IT 治理审计。
// IT 战略与治理清单（规划/组织/指标/投入）+ IT 项目组合（状态/关键词筛选 + 分页）+ 治理问题列表；项目详情抽屉。
// 数据出口：govItEsgApi.itGov。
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
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import AuditPage from '../components/AuditPage.vue';
import { govItEsgApi } from '../api/gov-it-esg-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import AuditFilterBar from '../components/AuditFilterBar.vue';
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
  todayText
} from '../demo/ext/depth-C11';
import {
  IT_GOV_DIMENSION_MAP,
  IT_PROJECT_STATUS_MAP,
  IT_PROJECT_STATUS_OPTIONS,
  type ItGovernanceItem,
  type ItIssue,
  type ItProject,
  type ItProjectStatus,
  RISK_LEVEL_MAP,
  RISK_LEVEL_OPTIONS
} from '../demo/ext/gov-it-esg';

defineOptions({ name: 'AuditGovIt' });

type ProjectDetail = ItProject & { traces?: C11Trace[] };
const P_KEY = 'c11-gov-it-project';
const G_KEY = 'c11-gov-it-gov';
const I_KEY = 'c11-gov-it-issue';
const PROJECT_FLOW: Record<ItProjectStatus, ItProjectStatus | null> = { ONGOING: 'PAUSED', PAUSED: 'DONE', DONE: null };
const PROJECT_NEXT: Record<ItProjectStatus, string> = { ONGOING: '暂缓', PAUSED: '完成', DONE: '已完成' };
const ISSUE_FLOW: Record<ItIssue['status'], ItIssue['status'] | null> = {
  OPEN: 'FIXING',
  FIXING: 'CLOSED',
  CLOSED: null
};
const ISSUE_TEXT: Record<ItIssue['status'], string> = { OPEN: '待整改', FIXING: '整改中', CLOSED: '已闭环' };
const GOV_STATUS_OPTIONS = [
  { label: '已落实', value: 'ACTIVE' },
  { label: '核查中', value: 'REVIEW' },
  { label: '存在差距', value: 'GAP' }
];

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
    govItems.value = applyOverlay(G_KEY, govList || []);
    projects.value = applyOverlay(P_KEY, projPage.rows || []);
    total.value = projPage.total || 0;
    issues.value = applyOverlay(I_KEY, issueList || []);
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

const detail = reactive({ show: false, item: null as ProjectDetail | null });

async function openDetail(item: ItProject): Promise<void> {
  try {
    detail.item = overlayMergeDetail(P_KEY, item);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 导出 ----------------

function exportProjects(): void {
  const columns: C11ExportColumn<ItProject>[] = [
    { title: '编号', key: 'code' },
    { title: '项目名称', key: 'name' },
    { title: '预算(万元)', key: 'budgetWan' },
    { title: '进度%', key: 'progress' },
    { title: '状态', format: r => IT_PROJECT_STATUS_MAP[r.status] },
    { title: '负责人', key: 'ownerName' },
    { title: '启动时间', key: 'startAt' }
  ];
  exportRowsCsv({ fileBase: 'IT项目组合', title: 'IT 治理审计-项目组合', columns, rows: projects.value });
  toastOk(`已导出 ${projects.value.length} 个项目（CSV）`);
}
function exportGov(): void {
  exportRowsCsv({
    fileBase: 'IT治理事项',
    title: 'IT 战略与治理清单',
    columns: [
      { title: '编号', key: 'code' },
      { title: '治理事项', key: 'item' },
      { title: '维度', format: r => IT_GOV_DIMENSION_MAP[r.dimension] },
      { title: '口径', key: 'content' },
      { title: '负责人', key: 'ownerName' },
      { title: '状态', format: r => govStatusMap[r.status].text }
    ],
    rows: govItems.value
  });
  toastOk(`已导出 ${govItems.value.length} 项治理事项（CSV）`);
}
function exportIssues(): void {
  exportRowsCsv({
    fileBase: 'IT治理问题',
    title: 'IT 治理问题清单',
    columns: [
      { title: '问题', key: 'title' },
      { title: '等级', format: r => RISK_LEVEL_MAP[r.level] },
      { title: '责任部门', key: 'owner' },
      { title: '状态', format: r => ISSUE_TEXT[r.status] }
    ],
    rows: issues.value
  });
  toastOk(`已导出 ${issues.value.length} 个问题（CSV）`);
}

// ---------------- 项目新增/编辑/删除/流转 ----------------

const projectFields: C11Field[] = [
  { key: 'name', label: '项目名称', required: true, span: true, maxlength: 80 },
  { key: 'budgetWan', label: '预算(万元)', type: 'number', min: 0 },
  { key: 'progress', label: '进度%', type: 'number', min: 0, max: 100 },
  { key: 'status', label: '状态', type: 'select', options: IT_PROJECT_STATUS_OPTIONS },
  { key: 'ownerName', label: '负责人', required: true },
  { key: 'startAt', label: '启动日期', type: 'date' },
  { key: 'desc', label: '项目说明', type: 'textarea', span: true }
];
const pModal = reactive({
  show: false,
  saving: false,
  mode: 'create' as 'create' | 'edit',
  id: '',
  form: {} as Record<string, unknown>
});

function openProjectCreate(): void {
  pModal.mode = 'create';
  pModal.id = '';
  pModal.form = {
    name: '',
    budgetWan: 0,
    progress: 0,
    status: 'ONGOING',
    ownerName: '',
    startAt: todayText(),
    desc: ''
  };
  pModal.show = true;
}
function openProjectEdit(r: ItProject): void {
  pModal.mode = 'edit';
  pModal.id = r.id;
  pModal.form = {
    name: r.name,
    budgetWan: r.budgetWan,
    progress: r.progress,
    status: r.status,
    ownerName: r.ownerName,
    startAt: r.startAt,
    desc: r.desc
  };
  pModal.show = true;
}
async function submitProject(): Promise<void> {
  const f = pModal.form;
  pModal.saving = true;
  try {
    if (pModal.mode === 'create') {
      const row: ItProject = {
        id: nextId('ITP'),
        code: `ITP-${Date.now().toString().slice(-6)}`,
        name: String(f.name),
        budgetWan: Number(f.budgetWan) || 0,
        progress: Number(f.progress) || 0,
        status: f.status as ItProjectStatus,
        ownerName: String(f.ownerName),
        startAt: String(f.startAt || todayText()),
        desc: String(f.desc || '')
      };
      overlayCreate(P_KEY, row, { action: '新增IT项目', detail: row.name });
      toastOk('项目已新增（演示内存态，刷新还原）');
    } else {
      overlayUpdate(P_KEY, pModal.id, { patch: { ...f }, action: '编辑IT项目', detail: String(f.name) });
      toastOk('项目已保存（演示内存态）');
    }
    pModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    pModal.saving = false;
  }
}
async function removeProject(r: ItProject): Promise<void> {
  overlayRemove(P_KEY, r.id, { action: '删除IT项目', detail: r.name });
  toastOk('已删除（演示内存态）');
  if (detail.item?.id === r.id) detail.show = false;
  await load();
}
async function transitionProject(r: ItProject): Promise<void> {
  const next = PROJECT_FLOW[r.status];
  if (!next) {
    toastError('项目已完成，无可流转');
    return;
  }
  overlayUpdate(P_KEY, r.id, {
    patch: { status: next },
    action: '项目状态流转',
    detail: `${r.name}：${IT_PROJECT_STATUS_MAP[r.status]} → ${IT_PROJECT_STATUS_MAP[next]}`
  });
  toastOk(`已流转为「${IT_PROJECT_STATUS_MAP[next]}」`);
  if (detail.item?.id === r.id) detail.item = { ...detail.item, status: next };
  await load();
}

// ---------------- 治理事项状态维护 / 删除 ----------------

async function changeGovStatus(r: ItGovernanceItem, status: ItGovernanceItem['status']): Promise<void> {
  if (r.status === status) return;
  overlayUpdate(G_KEY, r.id, {
    patch: { status, updatedAt: todayText() },
    action: '治理事项状态变更',
    detail: `${r.item}：${govStatusMap[r.status].text} → ${govStatusMap[status].text}`
  });
  toastOk('治理事项状态已更新');
  await load();
}
async function removeGov(r: ItGovernanceItem): Promise<void> {
  overlayRemove(G_KEY, r.id, { action: '删除治理事项', detail: r.item });
  toastOk('已删除（演示内存态）');
  await load();
}

// ---------------- 治理问题：新增 / 流转 / 删除 ----------------

const iModal = reactive({ show: false, title: '', owner: '', level: 'MEDIUM' as ItIssue['level'] });
function openIssueCreate(): void {
  iModal.title = '';
  iModal.owner = '';
  iModal.level = 'MEDIUM';
  iModal.show = true;
}
async function addIssue(): Promise<void> {
  if (!iModal.title.trim()) {
    toastError('请填写问题标题');
    return;
  }
  const issue: ItIssue = {
    id: nextId('ITI'),
    title: iModal.title.trim(),
    owner: iModal.owner.trim() || '信息化管理部',
    level: iModal.level,
    status: 'OPEN'
  };
  overlayCreate(I_KEY, issue, { action: '新增IT治理问题', detail: issue.title });
  iModal.show = false;
  toastOk('问题已登记（演示内存态）');
  await load();
}
async function advanceIssue(r: ItIssue): Promise<void> {
  const next = ISSUE_FLOW[r.status];
  if (!next) {
    toastError('问题已闭环');
    return;
  }
  overlayUpdate(I_KEY, r.id, {
    patch: { status: next },
    action: '问题整改流转',
    detail: `${r.title}：${ISSUE_TEXT[r.status]} → ${ISSUE_TEXT[next]}`
  });
  toastOk(`已流转为「${ISSUE_TEXT[next]}」`);
  await load();
}
async function removeIssue(r: ItIssue): Promise<void> {
  overlayRemove(I_KEY, r.id, { action: '删除IT治理问题', detail: r.title });
  toastOk('已删除（演示内存态）');
  await load();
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
    width: 150,
    render: (r: ItGovernanceItem) =>
      h(NSelect, {
        size: 'tiny',
        value: r.status,
        options: GOV_STATUS_OPTIONS,
        style: 'width:110px',
        'onUpdate:value': (v: ItGovernanceItem['status']) => changeGovStatus(r, v)
      })
  },
  {
    title: '操作',
    key: 'ops',
    width: 70,
    render: (r: ItGovernanceItem) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeGov(r) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
          default: () => `确认删除治理事项「${r.item}」？演示态刷新后还原。`
        }
      )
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
    width: 220,
    render: (r: ItProject) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openProjectEdit(r) }, () => '编辑'),
        h(
          NButton,
          {
            text: true,
            type: 'warning',
            size: 'tiny',
            disabled: !PROJECT_FLOW[r.status],
            onClick: () => transitionProject(r)
          },
          () => PROJECT_NEXT[r.status]
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeProject(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除项目「${r.name}」？演示态刷新后还原。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="IT 治理审计" desc="IT 战略规划、组织架构、指标体系与投入占比；IT 项目组合进度与治理问题跟踪">
    <PageAiAdvice page-key="governance/it" />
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
      <NButton size="small" @click="exportProjects">导出项目 CSV</NButton>
      <NButton size="small" type="primary" @click="openProjectCreate">新增 IT 项目</NButton>
    </template>

    <NSpin :show="loading">
      <div class="card">
        <div class="card-head">
          <span class="card-title">IT 战略与治理清单</span>
          <span class="card-extra">
            共 {{ govItems.length }} 项治理事项
            <NButton size="tiny" style="margin-left: 8px" @click="exportGov">导出 CSV</NButton>
          </span>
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
          <NButton size="tiny" @click="exportProjects">导出 CSV</NButton>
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
          <span>
            <NButton size="tiny" style="margin-right: 8px" @click="exportIssues">导出 CSV</NButton>
            <NButton size="tiny" type="primary" @click="openIssueCreate">新增问题</NButton>
          </span>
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
            <NButton v-if="ISSUE_FLOW[issue.status]" text type="primary" size="tiny" @click="advanceIssue(issue)">
              {{ issue.status === 'OPEN' ? '开始整改' : '闭环' }}
            </NButton>
            <NPopconfirm @positive-click="removeIssue(issue)">
              <template #trigger>
                <NButton text type="error" size="tiny">删除</NButton>
              </template>
              确认删除该治理问题？
            </NPopconfirm>
          </div>
          <NEmpty v-if="!issues.length" description="暂无治理问题，可点击「新增问题」登记" size="small" />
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
        <div class="d-block">
          <label>操作轨迹（{{ detail.item.traces?.length || 0 }}）</label>
          <C11TraceList :traces="detail.item.traces || []" />
        </div>
        <template #footer>
          <div style="display: flex; justify-content: flex-end; gap: 8px">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" @click="openProjectEdit(detail.item!)">编辑项目</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <C11FormModal
      v-model:show="pModal.show"
      :title="pModal.mode === 'create' ? '新增 IT 项目' : '编辑 IT 项目'"
      :fields="projectFields"
      :model="pModal.form"
      :saving="pModal.saving"
      @save="submitProject"
    />

    <NModal v-model:show="iModal.show" preset="card" :style="{ width: '460px' }" title="新增 IT 治理问题">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            问题标题
            <i>*</i>
          </label>
          <NInput v-model:value="iModal.title" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>责任部门</label>
          <NInput v-model:value="iModal.owner" size="small" />
        </div>
        <div class="f-row">
          <label>风险等级</label>
          <NSelect v-model:value="iModal.level" size="small" :options="RISK_LEVEL_OPTIONS" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="iModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="addIssue">登记</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="governance/it" />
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
