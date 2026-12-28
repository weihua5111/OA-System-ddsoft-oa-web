<script setup lang="ts">
// 20261225-chenweihua：FE-W30-12 内控检查。
// 检查任务列表（任务名 / 检查对象 / 检查组 / 检查时间 / 发现问题数 / 状态；状态 + 年度 + 关键词筛选 + 分页）+
// 选中任务问题明细（问题 / 等级 / 整改状态）+ 详情抽屉 + 发起检查弹窗 + 登记问题操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import dayjs from 'dayjs';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcOpsApi } from '../api/grc-core-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayPage,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { InspectIssue, InspectStatus, InspectTask, IssueLevel, IssueStatus } from '../demo/ext/grc-core-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcInspect' });

const STATUS_MAP: Record<InspectStatus, string> = {
  PLANNING: '待启动',
  ONGOING: '进行中',
  DONE: '已完成'
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as InspectStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }));
const STATUS_TAG: Record<InspectStatus, 'default' | 'warning' | 'success'> = {
  PLANNING: 'default',
  ONGOING: 'warning',
  DONE: 'success'
};

const LEVEL_MAP: Record<IssueLevel, string> = { HIGH: '高', MEDIUM: '中', LOW: '低' };
const LEVEL_TAG: Record<IssueLevel, 'error' | 'warning' | 'info'> = { HIGH: 'error', MEDIUM: 'warning', LOW: 'info' };
const LEVEL_OPTIONS = (Object.keys(LEVEL_MAP) as IssueLevel[]).map(k => ({ label: LEVEL_MAP[k], value: k }));

const ISSUE_STATUS_MAP: Record<IssueStatus, string> = {
  OPEN: '待整改',
  RECTIFYING: '整改中',
  CLOSED: '已关闭'
};
const ISSUE_STATUS_TAG: Record<IssueStatus, 'default' | 'warning' | 'success'> = {
  OPEN: 'default',
  RECTIFYING: 'warning',
  CLOSED: 'success'
};

const loading = ref(false);
const err = ref('');
const rows = ref<InspectTask[]>([]);
const total = ref(0);
const selected = ref<InspectTask | null>(null);

const query = reactive({
  status: null as InspectStatus | null,
  year: null as number | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});
const yearOptions = ref<Array<{ label: string; value: number }>>([]);

async function loadYearOptions(): Promise<void> {
  try {
    const all = await grcOpsApi.inspect.page({ pageNum: 1, pageSize: 500 });
    // 检查任务无独立年度字段，年度筛选在演示库中按 time 文本匹配，选项同样从 time 派生
    const years = new Set<number>();
    (all.rows || []).forEach(t => {
      const m = /(20\d{2})/.exec(t.time || '');
      if (m) years.add(Number(m[1]));
    });
    yearOptions.value = [...years].sort((a, b) => b - a).map(y => ({ label: `${y} 年`, value: y }));
  } catch {
    // 年度筛选项为辅助能力，失败时保留空选项，不阻塞主列表
    yearOptions.value = [];
  }
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcOpsApi.inspect.page({
      status: query.status || undefined,
      year: query.year || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    const mergedPage = overlayPage('c01-inspect', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
    if (!selected.value && rows.value.length) selected.value = rows.value[0];
    if (selected.value) {
      const current = rows.value.find(t => t.id === selected.value!.id);
      selected.value = current ?? rows.value[0] ?? null;
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  load();
  loadYearOptions();
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.status = null;
  query.year = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

function pick(item: InspectTask): void {
  selected.value = item;
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as InspectTask | null });

const taskModal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: { name: '', target: '', team: '', time: '' }
});

async function openDetail(item: InspectTask): Promise<void> {
  try {
    const fetched = await grcOpsApi.inspect.detail(item.id);
    const [merged] = overlayList('c01-inspect', [fetched]);
    detail.item = merged ?? fetched;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

function persistTask(task: InspectTask): void {
  overlayUpsert('c01-inspect', task, true);
  if (selected.value?.id === task.id) selected.value = task;
  if (detail.item?.id === task.id) detail.item = task;
}

// ---------------- 任务编辑 / 删除 / 导出 ----------------

function openTaskEdit(item: InspectTask): void {
  taskModal.editId = item.id;
  taskModal.form = { name: item.name, target: item.target, team: item.team, time: item.time };
  taskModal.show = true;
}

async function removeTask(item: InspectTask): Promise<void> {
  overlayRemove('c01-inspect', item.id);
  addTrace(traceScope('grc-inspect', item.id), '删除检查任务', item.name);
  toastOk('检查任务已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  if (selected.value?.id === item.id) selected.value = null;
  await load();
}

const exportColumns: C01Column<InspectTask>[] = [
  { title: '编号', key: 'code' },
  { title: '任务名称', key: 'name' },
  { title: '检查对象', key: 'target' },
  { title: '检查组', key: 'team' },
  { title: '检查时间', key: 'time' },
  { title: '问题数', key: 'issues', format: t => String(t.issues.length) },
  { title: '状态', key: 'status', format: t => STATUS_MAP[t.status] }
];

async function exportTasks(): Promise<void> {
  try {
    const page = await grcOpsApi.inspect.page({
      status: query.status || undefined,
      year: query.year || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-inspect', page.rows || []);
    const count = exportCsv(`内控检查任务台账-${fileStamp()}`, exportColumns, exportRows);
    toastOk(`已按当前筛选导出 ${count} 条任务（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 任务流转 ----------------

async function startTask(item: InspectTask): Promise<void> {
  try {
    await grcOpsApi.inspect.advance(item.id, 'ONGOING');
    addTrace(traceScope('grc-inspect', item.id), '启动检查任务', item.name);
    toastOk('检查任务已启动并留痕');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

async function finishTask(item: InspectTask): Promise<void> {
  try {
    await grcOpsApi.inspect.advance(item.id, 'DONE');
    addTrace(traceScope('grc-inspect', item.id), '完成检查任务', item.name);
    toastOk('检查任务已完成并留痕');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 问题流转 / 编辑 / 删除 ----------------

async function advanceIssue(task: InspectTask, issue: InspectIssue, status: IssueStatus): Promise<void> {
  try {
    await grcOpsApi.inspect.issueAdvance(task.id, issue.id, status);
    addTrace(traceScope('grc-inspect', task.id), '问题状态流转', `${issue.id} → ${ISSUE_STATUS_MAP[status]}`);
    toastOk('问题状态已更新并留痕');
    await load();
    if (detail.item) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  }
}

const issueModal = reactive({
  show: false,
  saving: false,
  task: null as InspectTask | null,
  editId: '',
  form: { problem: '', level: 'MEDIUM' as IssueLevel }
});

function openIssueModal(task: InspectTask): void {
  issueModal.editId = '';
  issueModal.task = task;
  issueModal.form = { problem: '', level: 'MEDIUM' };
  issueModal.show = true;
}

function openIssueEdit(task: InspectTask, issue: InspectIssue): void {
  issueModal.editId = issue.id;
  issueModal.task = task;
  issueModal.form = { problem: issue.problem, level: issue.level };
  issueModal.show = true;
}

async function submitIssue(): Promise<void> {
  const task = issueModal.task;
  if (!task) return;
  if (!issueModal.form.problem.trim()) {
    toastError('请填写问题描述');
    return;
  }
  issueModal.saving = true;
  try {
    if (issueModal.editId) {
      const target = task.issues.find(i => i.id === issueModal.editId);
      if (!target) throw new Error('问题不存在或已被删除');
      target.problem = issueModal.form.problem.trim();
      target.level = issueModal.form.level;
      persistTask(task);
      addTrace(traceScope('grc-inspect', task.id), '编辑检查问题', target.id);
      toastOk('问题已更新（演示内存态，刷新复位）');
    } else {
      await grcOpsApi.inspect.registerIssue(task.id, issueModal.form);
      addTrace(traceScope('grc-inspect', task.id), '登记检查问题', issueModal.form.problem.trim());
      toastOk('问题已登记并留痕');
    }
    issueModal.show = false;
    await load();
    if (detail.item?.id === task.id) await openDetail(task);
  } catch (e) {
    toastError(e);
  } finally {
    issueModal.saving = false;
  }
}

function removeIssue(task: InspectTask, issue: InspectIssue): void {
  const idx = task.issues.findIndex(i => i.id === issue.id);
  if (idx < 0) return;
  task.issues.splice(idx, 1);
  persistTask(task);
  addTrace(traceScope('grc-inspect', task.id), '删除检查问题', issue.problem.slice(0, 40));
  toastOk('问题已删除（演示内存态，刷新复位）');
  load();
}

// ---------------- 发起 / 编辑检查 ----------------

/** 表单 time 为「起 至 止」字符串，日期区间选择器通过该计算属性双向代理 */
const taskTimeRange = computed<[string, string] | null>({
  get: () => {
    const m = /^(\d{4}-\d{2}-\d{2})\s*至\s*(\d{4}-\d{2}-\d{2})$/.exec(taskModal.form.time);
    return m ? ([m[1], m[2]] as [string, string]) : null;
  },
  set: (v: [string, string] | null) => {
    taskModal.form.time = v && v.length === 2 && v[0] && v[1] ? `${v[0]} 至 ${v[1]}` : '';
  }
});

function openTaskModal(): void {
  taskModal.editId = '';
  taskModal.form = {
    name: '',
    target: '',
    team: '',
    time: `${dayjs().format('YYYY-MM-DD')} 至 ${dayjs().add(14, 'day').format('YYYY-MM-DD')}`
  };
  taskModal.show = true;
}

async function submitTask(): Promise<void> {
  const f = taskModal.form;
  if (!f.name.trim()) {
    toastError('请填写任务名称');
    return;
  }
  if (!f.time.trim()) {
    toastError('请选择检查时间区间');
    return;
  }
  taskModal.saving = true;
  try {
    if (taskModal.editId) {
      const origin = rows.value.find(t => t.id === taskModal.editId) ?? detail.item;
      if (!origin) throw new Error('检查任务不存在或已被删除');
      const updated: InspectTask = {
        ...origin,
        name: f.name.trim(),
        target: f.target.trim(),
        team: f.team.trim(),
        time: f.time.trim()
      };
      persistTask(updated);
      addTrace(traceScope('grc-inspect', updated.id), '编辑检查任务', updated.name);
      toastOk('任务已更新（演示内存态，刷新复位）');
    } else {
      await grcOpsApi.inspect.create(f);
      addTrace(traceScope('grc-inspect', '*'), '发起检查任务', f.name.trim());
      toastOk('检查任务已发起');
    }
    taskModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    taskModal.saving = false;
  }
}

function taskRowClass(t: InspectTask): string {
  return selected.value && selected.value.id === t.id ? 'active-row' : '';
}

function taskRowProps(t: InspectTask): Record<string, unknown> {
  return {
    style: 'cursor: pointer;',
    onClick: () => pick(t)
  };
}

const taskColumns = [
  { title: '编号', key: 'code', width: 110, render: (t: InspectTask) => h('span', { class: 'mono' }, t.code) },
  {
    title: '任务名称',
    key: 'name',
    minWidth: 180,
    render: (t: InspectTask) =>
      h(
        'button',
        {
          class: 'link',
          type: 'button',
          onClick: (e: Event) => {
            e.stopPropagation();
            openDetail(t);
          }
        },
        () => t.name
      )
  },
  {
    title: '检查对象',
    key: 'target',
    width: 150,
    render: (t: InspectTask) => h('span', { class: 'ellipsis', title: t.target }, t.target)
  },
  {
    title: '检查组',
    key: 'team',
    width: 150,
    render: (t: InspectTask) => h('span', { class: 'ellipsis', title: t.team }, t.team)
  },
  { title: '检查时间', key: 'time', width: 130, render: (t: InspectTask) => h('span', { class: 'muted' }, t.time) },
  {
    title: '问题数',
    key: 'issueCount',
    width: 80,
    render: (t: InspectTask) => h('span', { class: 'num' }, String(t.issues.length))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (t: InspectTask) =>
      h(NTag, { size: 'tiny', bordered: false, type: STATUS_TAG[t.status] }, () => STATUS_MAP[t.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 252,
    fixed: 'right' as const,
    render: (t: InspectTask) =>
      h('div', { class: 'ops', onClick: (e: Event) => e.stopPropagation() }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(t) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openTaskEdit(t) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => startTask(t) },
          {
            trigger: () =>
              h(
                NButton,
                { text: true, type: 'primary', size: 'tiny', disabled: t.status !== 'PLANNING' },
                () => '启动'
              ),
            default: () => `确认启动检查任务「${t.name}」？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => finishTask(t) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'success', size: 'tiny', disabled: t.status === 'DONE' }, () => '完成'),
            default: () => `确认将检查任务「${t.name}」标记为已完成？`
          }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeTask(t) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除检查任务「${t.name}」？删除仅在当前演示会话生效。`
          }
        )
      ])
  }
];

const issueColumns = [
  { title: '问题描述', key: 'problem', minWidth: 160 },
  {
    title: '等级',
    key: 'level',
    width: 64,
    render: (issue: InspectIssue) =>
      h(NTag, { size: 'tiny', bordered: false, type: LEVEL_TAG[issue.level] }, () => LEVEL_MAP[issue.level])
  },
  {
    title: '整改状态',
    key: 'status',
    width: 88,
    render: (issue: InspectIssue) => ISSUE_STATUS_MAP[issue.status]
  },
  {
    title: '操作',
    key: 'ops',
    width: 96,
    render: (issue: InspectIssue) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'tiny',
            onClick: () => openIssueEdit(detail.item as InspectTask, issue)
          },
          () => '编辑'
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeIssue(detail.item as InspectTask, issue) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => '确认删除该检查问题？'
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="内控检查" desc="内控专项检查：检查任务、问题发现与整改跟踪，支持任务发起与问题登记">
    <PageAiAdvice page-key="grc/inspect" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 任务 / 对象 / 检查组"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportTasks">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openTaskModal">发起检查</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="two-col">
        <PanelCard title="检查任务" :extra="rangeText">
          <NDataTable
            class="dt task-dt"
            :columns="taskColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="1080"
            :row-key="(r: InspectTask) => r.id"
            :row-class-name="taskRowClass"
            :row-props="taskRowProps"
          >
            <template #empty>
              <NEmpty description="暂无符合条件的检查任务" size="small">
                <NButton size="tiny" type="primary" @click="openTaskModal">发起检查</NButton>
              </NEmpty>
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
        </PanelCard>

        <PanelCard
          :title="selected ? `${selected.name} · 问题明细` : '问题明细'"
          :extra="selected ? `共 ${selected.issues.length} 项` : ''"
        >
          <div v-if="selected" class="issue-head">
            <div class="muted">{{ selected.target }} · {{ selected.team }}</div>
            <NButton
              size="tiny"
              type="primary"
              :disabled="selected.status === 'DONE'"
              @click="openIssueModal(selected)"
            >
              登记问题
            </NButton>
          </div>
          <div v-if="selected && selected.issues.length" class="issue-list">
            <div v-for="issue in selected.issues" :key="issue.id" class="issue-row">
              <div class="issue-top">
                <NTag size="tiny" :bordered="false" :type="LEVEL_TAG[issue.level]">{{ LEVEL_MAP[issue.level] }}</NTag>
                <NTag size="tiny" :bordered="false" :type="ISSUE_STATUS_TAG[issue.status]">
                  {{ ISSUE_STATUS_MAP[issue.status] }}
                </NTag>
                <span class="issue-code mono">{{ issue.id }}</span>
              </div>
              <div class="issue-problem">{{ issue.problem }}</div>
              <div class="issue-ops">
                <NButton text type="primary" size="tiny" @click="openIssueEdit(selected, issue)">编辑</NButton>
                <NPopconfirm @positive-click="advanceIssue(selected, issue, 'RECTIFYING')">
                  <template #trigger>
                    <NButton text type="warning" size="tiny" :disabled="issue.status === 'CLOSED'">转整改中</NButton>
                  </template>
                  确认将该问题转入整改中？
                </NPopconfirm>
                <NPopconfirm @positive-click="advanceIssue(selected, issue, 'CLOSED')">
                  <template #trigger>
                    <NButton text type="success" size="tiny" :disabled="issue.status === 'CLOSED'">关闭</NButton>
                  </template>
                  确认关闭该问题？关闭后整改流程结束。
                </NPopconfirm>
                <NPopconfirm @positive-click="removeIssue(selected, issue)">
                  <template #trigger>
                    <NButton text type="error" size="tiny">删除</NButton>
                  </template>
                  确认删除该检查问题？
                </NPopconfirm>
              </div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无问题明细" size="small" /></div>
        </PanelCard>
      </div>
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
              {{ STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>{{ detail.item.time }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>编号</label>
            {{ detail.item.code }}
          </div>
          <div>
            <label>检查组</label>
            {{ detail.item.team }}
          </div>
          <div>
            <label>检查对象</label>
            {{ detail.item.target }}
          </div>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>发现问题（{{ detail.item.issues.length }}）</label>
            <NButton
              size="tiny"
              type="primary"
              ghost
              :disabled="detail.item.status === 'DONE'"
              @click="openIssueModal(detail.item)"
            >
              登记问题
            </NButton>
          </div>
          <NDataTable
            class="dt inner-dt"
            :columns="issueColumns"
            :data="detail.item.issues"
            :bordered="false"
            size="small"
            :pagination="false"
            :scroll-x="500"
            :row-key="(r: InspectIssue) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无问题，可点击右上角登记" size="small">
                <NButton
                  size="tiny"
                  type="primary"
                  :disabled="detail.item.status === 'DONE'"
                  @click="openIssueModal(detail.item)"
                >
                  登记问题
                </NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-inspect" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportTasks">导出 CSV</NButton>
            <NButton size="small" @click="openTaskEdit(detail.item)">编辑任务</NButton>
            <NPopconfirm v-if="detail.item.status === 'PLANNING'" @positive-click="startTask(detail.item)">
              <template #trigger>
                <NButton size="small" type="primary">启动</NButton>
              </template>
              确认启动该检查任务？
            </NPopconfirm>
            <NPopconfirm v-if="detail.item.status !== 'DONE'" @positive-click="finishTask(detail.item)">
              <template #trigger>
                <NButton size="small" type="success">完成</NButton>
              </template>
              确认将任务标记为已完成？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记 / 编辑问题 -->
    <NModal
      v-model:show="issueModal.show"
      preset="card"
      :title="issueModal.editId ? '编辑检查问题' : '登记检查问题'"
      style="width: 600px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            问题描述
            <i>*</i>
          </label>
          <NInput v-model:value="issueModal.form.problem" type="textarea" :rows="3" size="small" />
        </div>
        <div class="f-row">
          <label>问题等级</label>
          <NSelect v-model:value="issueModal.form.level" size="small" :options="LEVEL_OPTIONS" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="issueModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="issueModal.saving" @click="submitIssue">
            {{ issueModal.editId ? '保存' : '登记' }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 发起 / 编辑检查 -->
    <NModal
      v-model:show="taskModal.show"
      preset="card"
      :title="taskModal.editId ? '编辑检查任务' : '发起检查任务'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            任务名称
            <i>*</i>
          </label>
          <NInput v-model:value="taskModal.form.name" size="small" maxlength="120" />
        </div>
        <div class="f-row span2">
          <label>检查对象</label>
          <NInput v-model:value="taskModal.form.target" size="small" />
        </div>
        <div class="f-row">
          <label>检查组</label>
          <NInput v-model:value="taskModal.form.team" size="small" />
        </div>
        <div class="f-row span2">
          <label>检查时间区间</label>
          <NDatePicker
            v-model:formatted-value="taskTimeRange"
            type="daterange"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            style="width: 100%"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="taskModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="taskModal.saving" @click="submitTask">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.two-col {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(320px, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.tbl th {
  padding: 10px 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.tbl td {
  padding: 10px 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
  cursor: pointer;
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
}
.tbl tr.active td {
  background: var(--pv-primary-softer);
}
.inner-tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.inner-tbl th {
  padding: 8px;
  text-align: left;
  font-weight: 600;
  color: var(--pv-muted);
  white-space: nowrap;
}
.inner-tbl td {
  padding: 8px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.num {
  font-variant-numeric: tabular-nums;
}
.ellipsis {
  max-width: 160px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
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
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.muted {
  color: var(--pv-muted);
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
.issue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 12px;
}
.issue-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.issue-row {
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.issue-top {
  display: flex;
  align-items: center;
  gap: 8px;
}
.issue-code {
  margin-left: auto;
}
.issue-problem {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.5;
}
.issue-ops {
  display: flex;
  gap: 8px;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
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
/* 20261227-chenweihua：--pv-fill / --pv-primary-softer 为半透明色，叠加到不透明卡片底色上，避免固定列横向滚动透出下层内容 */
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.n-data-table-tr.active-row .n-data-table-td) {
  background: var(--pv-primary-softer);
}
.d-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}
.d-label-row label {
  margin: 0;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
</style>
