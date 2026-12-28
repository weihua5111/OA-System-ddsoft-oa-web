<script setup lang="ts">
// 20261225-chenweihua：FE-W30-02 内控年度计划。
// 年度计划列表（编号 / 事项 / 牵头部门 / 起止 / 进度 / 状态；年度 + 状态 + 关键词筛选 + 分页）+
// 里程碑条 + 详情抽屉 + 新增计划弹窗 + 进度更新。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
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
import { grcMainApi } from '../api/grc-core-main-ext-api';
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
import type { GrcPlan, MilestoneStatus, PlanStatus } from '../demo/ext/grc-core-main';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditGrcPlan' });

const PLAN_STATUS_MAP: Record<PlanStatus, string> = {
  PLANNING: '计划中',
  IN_PROGRESS: '进行中',
  DONE: '已完成',
  OVERDUE: '已逾期'
};
const PLAN_STATUS_OPTIONS = (Object.keys(PLAN_STATUS_MAP) as PlanStatus[]).map(k => ({
  label: PLAN_STATUS_MAP[k],
  value: k
}));
const statusTag = (s: PlanStatus): 'success' | 'warning' | 'error' | 'default' | 'info' => {
  if (s === 'DONE') return 'success';
  if (s === 'IN_PROGRESS') return 'info';
  if (s === 'OVERDUE') return 'error';
  return 'warning';
};
const MS_STATUS_MAP = { DONE: '已完成', IN_PROGRESS: '进行中', PENDING: '待启动', OVERDUE: '已逾期' } as const;
const msTag = (s: string): 'success' | 'warning' | 'error' | 'default' => {
  if (s === 'DONE') return 'success';
  if (s === 'IN_PROGRESS') return 'warning';
  if (s === 'OVERDUE') return 'error';
  return 'default';
};

const loading = ref(false);
const err = ref('');
const rows = ref<GrcPlan[]>([]);
const total = ref(0);
const all = ref<GrcPlan[]>([]);

const query = reactive({
  year: null as number | null,
  status: null as PlanStatus | null,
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
const yearOptions = computed(() =>
  [...new Set(all.value.map(p => p.year))].sort((a, b) => b - a).map(y => ({ label: `${y} 年`, value: y }))
);
const stats = computed(() => ({
  total: all.value.length,
  doing: all.value.filter(p => p.status === 'IN_PROGRESS').length,
  done: all.value.filter(p => p.status === 'DONE').length,
  overdue: all.value.filter(p => p.status === 'OVERDUE').length
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcMainApi.plan.page({
      year: query.year || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    const mergedPage = overlayPage('c01-plan', page.rows || [], page.total || 0);
    rows.value = mergedPage.rows;
    total.value = mergedPage.total;
    const allPage = await grcMainApi.plan.page({ pageNum: 1, pageSize: 500 });
    all.value = overlayList('c01-plan', allPage.rows || []);
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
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
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as GrcPlan | null });
const flowTarget = ref<PlanStatus | null>(null);

async function openDetail(item: GrcPlan): Promise<void> {
  try {
    const fetched = await grcMainApi.plan.detail(item.id);
    const [merged] = overlayList('c01-plan', [fetched]);
    detail.item = merged ?? fetched;
    flowTarget.value = null;
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑计划 ----------------

const currentYear = dayjs().year();

const modal = reactive({
  show: false,
  saving: false,
  editId: '',
  form: {
    year: currentYear,
    title: '',
    ownerDept: '',
    ownerName: '',
    startDate: `${currentYear}-01-01`,
    endDate: `${currentYear}-12-31`,
    remark: ''
  }
});

function openCreate(): void {
  const y = dayjs().year();
  modal.editId = '';
  modal.form = {
    year: y,
    title: '',
    ownerDept: '',
    ownerName: '',
    startDate: `${y}-01-01`,
    endDate: `${y}-12-31`,
    remark: ''
  };
  modal.show = true;
}

function openEdit(item: GrcPlan): void {
  modal.editId = item.id;
  modal.form = {
    year: item.year,
    title: item.title,
    ownerDept: item.ownerDept,
    ownerName: item.ownerName,
    startDate: item.startDate,
    endDate: item.endDate,
    remark: item.remark
  };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  const f = modal.form;
  if (!f.title.trim()) {
    toastError('请填写计划事项名称');
    return;
  }
  if (!f.ownerDept.trim()) {
    toastError('请填写牵头部门');
    return;
  }
  if (!Number.isInteger(f.year) || f.year < 2000 || f.year > 2100) {
    toastError('请填写合法的计划年度（2000-2100）');
    return;
  }
  if (!f.startDate || !f.endDate) {
    toastError('请选择计划起止日期');
    return;
  }
  if (dayjs(f.endDate).isBefore(dayjs(f.startDate), 'day')) {
    toastError('结束日期不能早于开始日期');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editId) {
      const origin = all.value.find(p => p.id === modal.editId) ?? detail.item;
      if (!origin) throw new Error('计划不存在或已被删除');
      const updated: GrcPlan = {
        ...origin,
        year: f.year,
        title: f.title.trim(),
        ownerDept: f.ownerDept.trim(),
        ownerName: f.ownerName.trim(),
        startDate: f.startDate,
        endDate: f.endDate,
        remark: f.remark.trim()
      };
      overlayUpsert('c01-plan', updated, true);
      addTrace(traceScope('grc-plan', updated.id), '编辑年度计划', `${updated.code} ${updated.title}`);
      toastOk('计划已更新（演示内存态，刷新复位）');
      if (detail.item?.id === updated.id) detail.item = updated;
    } else {
      await grcMainApi.plan.create({ ...f, year: f.year });
      addTrace(traceScope('grc-plan', '*'), '新增年度计划', `${f.year} 年度 ${f.title}`);
      toastOk('计划已创建');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 删除 / 状态流转 ----------------

async function removePlan(item: GrcPlan): Promise<void> {
  overlayRemove('c01-plan', item.id);
  addTrace(traceScope('grc-plan', item.id), '删除年度计划', `${item.code} ${item.title}`);
  toastOk('计划已删除（演示内存态，刷新复位）');
  if (detail.item?.id === item.id) detail.show = false;
  await load();
}

// ---------------- 批量勾选删除 ----------------

const checkedKeys = ref<string[]>([]);
const batchRemoving = ref(false);

async function batchRemove(): Promise<void> {
  const ids = [...checkedKeys.value];
  if (!ids.length || batchRemoving.value) return;
  batchRemoving.value = true;
  let removed = 0;
  let skipped = 0;
  try {
    for (const id of ids) {
      const row = rows.value.find(r => r.id === id);
      if (row) {
        overlayRemove('c01-plan', id);
        addTrace(traceScope('grc-plan', id), '批量删除年度计划', `${row.code} ${row.title}`);
        removed += 1;
      } else {
        skipped += 1;
      }
    }
    checkedKeys.value = [];
    toastOk(
      `批量删除完成：成功 ${removed} 条${skipped ? `，跳过 ${skipped} 条（当前列表未找到）` : ''}（演示内存态，刷新复位）`
    );
    await load();
  } finally {
    batchRemoving.value = false;
  }
}

/** 合法状态流转：计划中→进行中/逾期；进行中→完成/逾期；逾期→进行中/完成；完成终态 */
const FLOW_MAP: Record<PlanStatus, PlanStatus[]> = {
  PLANNING: ['IN_PROGRESS', 'OVERDUE'],
  IN_PROGRESS: ['DONE', 'OVERDUE'],
  OVERDUE: ['IN_PROGRESS', 'DONE'],
  DONE: []
};

const flowOptions = computed(() =>
  detail.item ? FLOW_MAP[detail.item.status].map(s => ({ label: `流转为「${PLAN_STATUS_MAP[s]}」`, value: s })) : []
);

function canFlow(item: GrcPlan): boolean {
  return FLOW_MAP[item.status].length > 0;
}

/** 状态流转时的进度联动：完成=100；从计划中首次进入进行中给 10%；其余保持 */
function flowProgress(item: GrcPlan, target: PlanStatus): number {
  if (target === 'DONE') return 100;
  if (target === 'IN_PROGRESS' && item.progress === 0) return 10;
  return item.progress;
}

async function submitFlow(): Promise<void> {
  const item = detail.item;
  const target = flowTarget.value;
  if (!item || !target) {
    toastError('请选择目标状态');
    return;
  }
  if (!FLOW_MAP[item.status].includes(target)) {
    toastError(`非法流转：${PLAN_STATUS_MAP[item.status]} 不能变更为 ${PLAN_STATUS_MAP[target]}`);
    return;
  }
  const updated: GrcPlan = {
    ...item,
    status: target,
    progress: flowProgress(item, target)
  };
  overlayUpsert('c01-plan', updated, true);
  addTrace(
    traceScope('grc-plan', item.id),
    '状态流转',
    `${PLAN_STATUS_MAP[item.status]} → ${PLAN_STATUS_MAP[target]}；进度 ${updated.progress}%`
  );
  detail.item = updated;
  flowTarget.value = null;
  toastOk('状态已流转并留痕');
  await load();
}

// ---------------- 里程碑维护（子表） ----------------

const msModal = reactive({
  show: false,
  saving: false,
  editIndex: -1,
  form: { name: '', planDate: '', status: 'PENDING' as MilestoneStatus }
});

const msStatusOptions = (Object.keys(MS_STATUS_MAP) as MilestoneStatus[]).map(v => ({
  label: MS_STATUS_MAP[v],
  value: v
}));

function openMsCreate(): void {
  msModal.editIndex = -1;
  msModal.form = { name: '', planDate: dayjs().format('YYYY-MM-DD'), status: 'PENDING' };
  msModal.show = true;
}

function openMsEdit(index: number): void {
  const m = detail.item?.milestones[index];
  if (!m) return;
  msModal.editIndex = index;
  msModal.form = { name: m.name, planDate: m.planDate, status: m.status };
  msModal.show = true;
}

function persistMilestones(): void {
  if (!detail.item) return;
  overlayUpsert('c01-plan', detail.item, true);
  addTrace(traceScope('grc-plan', detail.item.id), '维护里程碑', `当前 ${detail.item.milestones.length} 个里程碑`);
}

function submitMs(): void {
  const item = detail.item;
  if (!item) return;
  if (!msModal.form.name.trim()) {
    toastError('请填写里程碑名称');
    return;
  }
  if (!msModal.form.planDate) {
    toastError('请选择计划日期');
    return;
  }
  const ms = { name: msModal.form.name.trim(), planDate: msModal.form.planDate, status: msModal.form.status };
  if (msModal.editIndex >= 0) item.milestones.splice(msModal.editIndex, 1, ms);
  else item.milestones.push(ms);
  persistMilestones();
  msModal.show = false;
  toastOk('里程碑已保存');
}

function removeMs(index: number): void {
  const item = detail.item;
  if (!item) return;
  const [removed] = item.milestones.splice(index, 1);
  persistMilestones();
  toastOk(`里程碑「${removed?.name ?? ''}」已删除`);
}

// ---------------- 导出 ----------------

const exportColumns: C01Column<GrcPlan>[] = [
  { title: '编号', key: 'code' },
  { title: '年度', key: 'year' },
  { title: '计划事项', key: 'title' },
  { title: '牵头部门', key: 'ownerDept' },
  { title: '责任人', key: 'ownerName' },
  { title: '开始日期', key: 'startDate' },
  { title: '结束日期', key: 'endDate' },
  { title: '进度(%)', key: 'progress' },
  { title: '状态', key: 'status', format: p => PLAN_STATUS_MAP[p.status] },
  { title: '备注', key: 'remark' }
];

async function exportPlans(): Promise<void> {
  try {
    const page = await grcMainApi.plan.page({
      year: query.year || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: 500
    });
    const exportRows = overlayList('c01-plan', page.rows || []);
    const count = exportCsv(`内控年度计划台账-${fileStamp()}`, exportColumns, exportRows);
    addTrace(traceScope('grc-plan', '*'), '导出计划台账 CSV', `导出 ${count} 条`);
    toastOk(`已按当前筛选导出 ${count} 条计划（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 进度更新 ----------------

const progressModal = reactive({ show: false, saving: false, id: '', progress: 0 });

function openProgress(item: GrcPlan): void {
  progressModal.id = item.id;
  progressModal.progress = item.progress;
  progressModal.show = true;
}

async function submitProgress(): Promise<void> {
  const v = Number(progressModal.progress);
  if (Number.isNaN(v) || v < 0 || v > 100) {
    toastError('进度需为 0-100 的数字');
    return;
  }
  progressModal.saving = true;
  try {
    await grcMainApi.plan.updateProgress(progressModal.id, v);
    addTrace(traceScope('grc-plan', progressModal.id), '更新进度', `完成进度调整为 ${v}%`);
    toastOk('进度已更新并留痕');
    progressModal.show = false;
    await load();
    if (detail.item?.id === progressModal.id) {
      const [merged] = overlayList('c01-plan', [{ ...detail.item, progress: v }]);
      if (merged) detail.item = merged;
    }
  } catch (e) {
    toastError(e);
  } finally {
    progressModal.saving = false;
  }
}

const columns = [
  { type: 'selection' as const },
  { title: '编号', key: 'code', width: 100, render: (p: GrcPlan) => h('span', { class: 'mono' }, p.code) },
  {
    title: '计划事项',
    key: 'title',
    minWidth: 200,
    render: (p: GrcPlan) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(p) }, () => p.title),
        h('div', { class: 'sub-text' }, p.remark)
      ])
  },
  { title: '牵头部门', key: 'ownerDept', width: 130 },
  { title: '责任人', key: 'ownerName', width: 90 },
  {
    title: '计划起止',
    key: 'dateRange',
    width: 150,
    render: (p: GrcPlan) => h('span', { class: 'muted' }, `${p.startDate} 至 ${p.endDate}`)
  },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render: (p: GrcPlan) =>
      h('div', { class: 'bar-row' }, [
        h('div', { class: 'bar-track' }, [h('div', { class: 'bar-fill', style: { width: `${p.progress}%` } })]),
        h('span', { class: 'bar-num' }, `${p.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (p: GrcPlan) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTag(p.status) }, () => PLAN_STATUS_MAP[p.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 230,
    fixed: 'right' as const,
    render: (p: GrcPlan) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(p) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(p) }, () => '编辑'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openProgress(p) }, () => '进度'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removePlan(p) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除计划「${p.title}」？删除仅在当前演示会话生效，刷新后复位。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="内控年度计划"
    desc="年度内控计划事项、牵头部门、里程碑与进度跟踪，覆盖制度修订、风险评估、测试与整改等专项"
  >
    <PageAiAdvice page-key="grc/plan" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="PLAN_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 事项 / 部门 / 责任人"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportPlans">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增计划</NButton>
    </template>

    <NSpin :show="loading">
      <div class="stats">
        <div class="stat-card">
          <span class="stat-num">{{ stats.total }}</span>
          <span class="stat-label">计划总数</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.doing }}</span>
          <span class="stat-label">进行中</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.done }}</span>
          <span class="stat-label">已完成</span>
        </div>
        <div class="stat-card">
          <span class="stat-num">{{ stats.overdue }}</span>
          <span class="stat-label">已逾期</span>
        </div>
      </div>

      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <PanelCard title="" :extra="rangeText">
        <div class="batch-bar">
          <NPopconfirm @positive-click="batchRemove">
            <template #trigger>
              <NButton size="small" type="error" ghost :disabled="!checkedKeys.length" :loading="batchRemoving">
                批量删除
                <template v-if="checkedKeys.length">（已选 {{ checkedKeys.length }} 项）</template>
              </NButton>
            </template>
            确认删除勾选的 {{ checkedKeys.length }} 项年度计划？删除后演示内存态刷新复位。
          </NPopconfirm>
          <span v-if="checkedKeys.length" class="batch-hint">仅删除当前勾选行，勾选状态在删除后清空</span>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :scroll-x="1280"
          :row-key="(r: GrcPlan) => r.id"
          :checked-row-keys="checkedKeys"
          @update:checked-row-keys="(keys: Array<string | number>) => (checkedKeys = keys.map(String))"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的计划事项" size="small">
              <NButton size="tiny" type="primary" @click="openCreate">新增年度计划</NButton>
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
    </NSpin>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.title }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTag(detail.item.status)">
              {{ PLAN_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
            <span>{{ detail.item.year }} 年度</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>牵头部门</label>
            {{ detail.item.ownerDept }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>计划周期</label>
            {{ detail.item.startDate }} 至 {{ detail.item.endDate }}
          </div>
        </div>
        <div class="d-block">
          <label>当前进度</label>
          <div class="bar-row">
            <div class="bar-track"><div class="bar-fill" :style="{ width: `${detail.item.progress}%` }" /></div>
            <span class="bar-num">{{ detail.item.progress }}%</span>
          </div>
        </div>
        <div class="d-block">
          <div class="d-label-row">
            <label>里程碑（{{ detail.item.milestones.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openMsCreate">新增里程碑</NButton>
          </div>
          <div class="ms-list">
            <div v-for="(m, i) in detail.item.milestones" :key="`${m.name}-${i}`" class="ms-item">
              <span class="ms-dot" :class="m.status" />
              <div class="ms-main">
                <div class="ms-name">{{ m.name }}</div>
                <div class="muted">{{ m.planDate }}</div>
              </div>
              <NTag size="tiny" :bordered="false" :type="msTag(m.status)">{{ MS_STATUS_MAP[m.status] }}</NTag>
              <NButton text type="primary" size="tiny" @click="openMsEdit(i)">编辑</NButton>
              <NPopconfirm @positive-click="removeMs(i)">
                <template #trigger>
                  <NButton text type="error" size="tiny">删除</NButton>
                </template>
                确认删除里程碑「{{ m.name }}」？
              </NPopconfirm>
            </div>
          </div>
          <NEmpty v-if="!detail.item.milestones.length" description="暂无里程碑，点击右上角新增" size="small">
            <NButton size="tiny" type="primary" @click="openMsCreate">新增里程碑</NButton>
          </NEmpty>
        </div>
        <div class="d-block">
          <label>备注</label>
          <p>{{ detail.item.remark || '-' }}</p>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.item.id" entity="grc-plan" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" @click="exportPlans">导出台账</NButton>
            <NButton size="small" @click="openEdit(detail.item)">编辑</NButton>
            <NButton size="small" @click="openProgress(detail.item)">更新进度</NButton>
            <NSelect
              v-model:value="flowTarget"
              size="small"
              :options="flowOptions"
              :disabled="!canFlow(detail.item)"
              :placeholder="canFlow(detail.item) ? '状态流转' : '已完成，终态不可流转'"
              style="width: 170px"
            />
            <NPopconfirm v-if="flowTarget" @positive-click="submitFlow">
              <template #trigger>
                <NButton size="small" type="warning">确认流转</NButton>
              </template>
              确认将计划状态流转为所选状态？非法流转将被阻断并提示。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑计划 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑年度计划' : '新增年度计划'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>年度</label>
          <NInputNumber
            v-model:value="modal.form.year"
            size="small"
            :min="2000"
            :max="2100"
            :show-button="false"
            placeholder="如 2026"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>牵头部门</label>
          <NInput v-model:value="modal.form.ownerDept" size="small" placeholder="如：内控合规部" />
        </div>
        <div class="f-row span2">
          <label>
            计划事项
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.title" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="modal.form.ownerName" size="small" />
        </div>
        <div class="f-row" />
        <div class="f-row">
          <label>开始日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.startDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            placeholder="开始日期"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>结束日期</label>
          <NDatePicker
            v-model:formatted-value="modal.form.endDate"
            type="date"
            value-format="yyyy-MM-dd"
            size="small"
            clearable
            placeholder="结束日期"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="modal.form.remark" type="textarea" :rows="2" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 进度更新 -->
    <NModal v-model:show="progressModal.show" preset="card" title="更新计划进度" style="width: 420px">
      <div class="form-block">
        <label>完成进度（0-100）</label>
        <NInputNumber
          v-model:value="progressModal.progress"
          size="small"
          :min="0"
          :max="100"
          :show-button="false"
          placeholder="0-100"
          style="width: 100%"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="progressModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="progressModal.saving" @click="submitProgress">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 里程碑新增 / 编辑 -->
    <NModal
      v-model:show="msModal.show"
      preset="card"
      :title="msModal.editIndex >= 0 ? '编辑里程碑' : '新增里程碑'"
      style="width: 460px"
    >
      <div class="form-block">
        <label>
          里程碑名称
          <i>*</i>
        </label>
        <NInput v-model:value="msModal.form.name" size="small" placeholder="如 完成内控缺陷整改测试" maxlength="60" />
        <label>
          计划日期
          <i>*</i>
        </label>
        <NDatePicker
          v-model:formatted-value="msModal.form.planDate"
          type="date"
          value-format="yyyy-MM-dd"
          size="small"
          style="width: 100%"
        />
        <label>状态</label>
        <NSelect v-model:value="msModal.form.status" size="small" :options="msStatusOptions" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="msModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitMs">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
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
}
.tbl tbody tr:last-child td {
  border-bottom: 0;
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
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 300px;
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
.bar-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.bar-track {
  flex: 1 1 auto;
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
.bar-num {
  flex: 0 0 42px;
  font-size: 12px;
  color: var(--pv-text-2);
  text-align: right;
  font-variant-numeric: tabular-nums;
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
.batch-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.batch-hint {
  font-size: 12px;
  color: var(--pv-muted);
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
}
.ms-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ms-item {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ms-dot {
  flex: 0 0 8px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--pv-muted);
}
.ms-dot.DONE {
  background: var(--pv-success);
}
.ms-dot.IN_PROGRESS {
  background: var(--pv-warning);
}
.ms-dot.OVERDUE {
  background: var(--pv-error);
}
.ms-main {
  flex: 1 1 auto;
  min-width: 0;
}
.ms-name {
  font-size: 12px;
  color: var(--pv-text);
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
.form-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.form-block label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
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
.form-block label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
}
</style>
