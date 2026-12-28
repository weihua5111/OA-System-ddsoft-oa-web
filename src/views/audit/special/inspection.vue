<script setup lang="ts">
// 20261225-chenweihua：FE-W13-08 迎检管理。
// 检查任务列表筛选（检查方 / 状态 / 关键词）+ 资料清单（责任人 / 状态 / 到期）+ 问题清单与整改进度条；详情抽屉。
// 数据出口：specialItInvApi.inspection。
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
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { c10SpecialItInvApi, specialItInvApi } from '../api/special-it-inv-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { createTraceMap, exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import {
  INSPECTOR_MAP,
  INSPECTOR_OPTIONS,
  INSP_STATUS_MAP,
  INSP_STATUS_OPTIONS,
  type InspDoc,
  type InspInspector,
  type InspStatus,
  type InspectionTask
} from '../demo/ext/special-it-inv';
import SpecialMethodPanel from './parts/SpecialMethodPanel.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditSpecialInspection' });

const trails = createTraceMap();

const INSP_NEXT: Record<InspStatus, { value: InspStatus; label: string }[]> = {
  NOT_STARTED: [{ value: 'PREPARING', label: '启动准备' }],
  PREPARING: [{ value: 'ONGOING', label: '进入迎检' }],
  ONGOING: [{ value: 'CLOSED', label: '检查结束' }],
  CLOSED: []
};

function dateToStr(ts: number | null): string {
  if (!ts) return '';
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function strToTs(s: string): number | null {
  if (!s) return null;
  const t = new Date(`${s}T00:00:00`).getTime();
  return Number.isNaN(t) ? null : t;
}

const loading = ref(false);
const loadError = ref('');
const rows = ref<InspectionTask[]>([]);

const query = reactive({
  inspector: null as InspInspector | null,
  status: null as InspStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() => {
  const text = query.keyword.trim().toLowerCase();
  return rows.value.filter(i => {
    if (query.inspector && i.inspector !== query.inspector) return false;
    if (query.status && i.status !== query.status) return false;
    if (text && ![i.theme, i.code, i.owner].some(v => v.toLowerCase().includes(text))) return false;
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
  issues: rows.value.reduce((s, i) => s + i.issueCount, 0),
  avgProgress: rows.value.length
    ? Math.round(rows.value.reduce((s, i) => s + i.remediationProgress, 0) / rows.value.length)
    : 0
}));

function statusTagType(status: InspStatus): 'default' | 'info' | 'warning' | 'success' {
  if (status === 'ONGOING') return 'info';
  if (status === 'PREPARING') return 'warning';
  if (status === 'CLOSED') return 'success';
  return 'default';
}

function docTagType(status: 'READY' | 'PENDING' | 'OVERDUE'): 'success' | 'warning' | 'error' {
  if (status === 'READY') return 'success';
  if (status === 'PENDING') return 'warning';
  return 'error';
}

function docStatusText(status: 'READY' | 'PENDING' | 'OVERDUE'): string {
  if (status === 'READY') return '就绪';
  if (status === 'PENDING') return '待准备';
  return '已逾期';
}

async function load(): Promise<void> {
  loading.value = true;
  loadError.value = '';
  try {
    const page = await specialItInvApi.inspection.page({ pageNum: 1, pageSize: 500 });
    rows.value = page.rows || [];
  } catch (e) {
    loadError.value = errText(e);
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
  query.inspector = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

const detail = reactive({ show: false, item: null as InspectionTask | null });

async function openDetail(item: InspectionTask): Promise<void> {
  try {
    detail.item = await specialItInvApi.inspection.detail(item.id);
    detail.show = true;
  } catch (err) {
    toastError(err);
  }
}

async function refreshDetail(id: string): Promise<void> {
  if (detail.show && detail.item?.id === id) detail.item = await specialItInvApi.inspection.detail(id);
}

// ---------------- 任务维护 ----------------

const formModal = reactive({
  show: false,
  saving: false,
  editingId: '',
  form: {
    code: '',
    inspector: 'AUDIT_OFFICE' as InspInspector,
    theme: '',
    startTs: null as number | null,
    endTs: null as number | null,
    owner: '',
    note: ''
  }
});

function openCreate(): void {
  formModal.editingId = '';
  formModal.form = { code: '', inspector: 'AUDIT_OFFICE', theme: '', startTs: null, endTs: null, owner: '', note: '' };
  formModal.show = true;
}

function openEdit(r: InspectionTask): void {
  formModal.editingId = r.id;
  formModal.form = {
    code: r.code,
    inspector: r.inspector,
    theme: r.theme,
    startTs: strToTs(r.startDate),
    endTs: strToTs(r.endDate),
    owner: r.owner,
    note: r.note
  };
  formModal.show = true;
}

async function submitForm(): Promise<void> {
  const f = formModal.form;
  const startDate = dateToStr(f.startTs);
  const endDate = dateToStr(f.endTs);
  const msg = requireFields([
    { label: '检查主题', value: f.theme },
    { label: '开始日期', value: startDate },
    { label: '结束日期', value: endDate }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (endDate < startDate) {
    toastError('结束日期不能早于开始日期');
    return;
  }
  formModal.saving = true;
  try {
    const cmd = {
      code: f.code,
      inspector: f.inspector,
      theme: f.theme,
      startDate,
      endDate,
      owner: f.owner,
      note: f.note
    };
    if (formModal.editingId) {
      await c10SpecialItInvApi.inspection.update(formModal.editingId, cmd);
      trails.push(formModal.editingId, '编辑检查任务', { note: f.theme });
      toastOk('任务已更新');
      await refreshDetail(formModal.editingId);
    } else {
      const id = await c10SpecialItInvApi.inspection.create(cmd);
      trails.ensure(id, [{ time: '', operator: '当前用户', action: '新增检查任务', note: f.theme }]);
      toastOk('检查任务已新增（演示内存态，刷新复位）');
    }
    formModal.show = false;
    await load();
  } catch (err) {
    toastError(err);
  } finally {
    formModal.saving = false;
  }
}

async function removeRow(r: InspectionTask): Promise<void> {
  try {
    await c10SpecialItInvApi.inspection.remove(r.id);
    toastOk(`任务 ${r.code} 已删除`);
    if (detail.item?.id === r.id) detail.show = false;
    await load();
  } catch (err) {
    toastError(err);
  }
}

async function changeStatus(r: InspectionTask, status: InspStatus): Promise<void> {
  try {
    await c10SpecialItInvApi.inspection.status(r.id, status);
    trails.push(r.id, `状态流转为${INSP_STATUS_MAP[status]}`);
    toastOk(`状态已更新为${INSP_STATUS_MAP[status]}`);
    await load();
    await refreshDetail(r.id);
  } catch (err) {
    toastError(err);
  }
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空');
    return;
  }
  exportTableCsv(
    `迎检任务台账-${fileStamp()}.csv`,
    [
      { title: '编号', key: 'code' },
      { title: '检查方', render: (r: InspectionTask) => INSPECTOR_MAP[r.inspector] },
      { title: '检查主题', key: 'theme' },
      { title: '开始日期', key: 'startDate' },
      { title: '结束日期', key: 'endDate' },
      { title: '资料数', render: (r: InspectionTask) => r.docs.length },
      { title: '问题数', key: 'issueCount' },
      { title: '整改进度(%)', key: 'remediationProgress' },
      { title: '状态', render: (r: InspectionTask) => INSP_STATUS_MAP[r.status] },
      { title: '责任人', key: 'owner' },
      { title: '备注', key: 'note' }
    ],
    filtered.value
  );
  toastOk(`已导出 ${filtered.value.length} 个检查任务（CSV）`);
}

// ---------------- 资料清单子表 ----------------

const docModal = reactive({
  show: false,
  saving: false,
  taskId: '',
  index: -1,
  form: { name: '', owner: '', dueTs: null as number | null, status: 'PENDING' as InspDoc['status'] }
});

function openDocCreate(t: InspectionTask): void {
  docModal.taskId = t.id;
  docModal.index = -1;
  docModal.form = { name: '', owner: t.owner, dueTs: null, status: 'PENDING' };
  docModal.show = true;
}

function openDocEdit(t: InspectionTask, index: number): void {
  const d = t.docs[index];
  docModal.taskId = t.id;
  docModal.index = index;
  docModal.form = { name: d.name, owner: d.owner, dueTs: strToTs(d.dueDate), status: d.status };
  docModal.show = true;
}

async function submitDoc(): Promise<void> {
  const f = docModal.form;
  if (!f.name.trim()) {
    toastError('请填写资料名称');
    return;
  }
  const doc: InspDoc = { name: f.name.trim(), owner: f.owner.trim(), dueDate: dateToStr(f.dueTs), status: f.status };
  docModal.saving = true;
  try {
    if (docModal.index >= 0) {
      await c10SpecialItInvApi.inspection.docUpdate(docModal.taskId, docModal.index, doc);
      trails.push(docModal.taskId, '编辑资料项', { note: doc.name });
    } else {
      await c10SpecialItInvApi.inspection.docAdd(docModal.taskId, doc);
      trails.push(docModal.taskId, '新增资料项', { note: doc.name });
    }
    toastOk('资料项已保存');
    docModal.show = false;
    await load();
    await refreshDetail(docModal.taskId);
  } catch (err) {
    toastError(err);
  } finally {
    docModal.saving = false;
  }
}

async function removeDoc(t: InspectionTask, index: number): Promise<void> {
  try {
    await c10SpecialItInvApi.inspection.docRemove(t.id, index);
    trails.push(t.id, '删除资料项', { note: t.docs[index]?.name });
    toastOk('资料项已删除');
    await load();
    await refreshDetail(t.id);
  } catch (err) {
    toastError(err);
  }
}

// ---------------- 整改进度 ----------------

const progressModal = reactive({ show: false, saving: false, taskId: '', progress: 0, issueCount: 0 });

function openProgress(t: InspectionTask): void {
  progressModal.taskId = t.id;
  progressModal.progress = t.remediationProgress;
  progressModal.issueCount = t.issueCount;
  progressModal.show = true;
}

async function submitProgress(): Promise<void> {
  if (progressModal.progress == null || progressModal.progress < 0 || progressModal.progress > 100) {
    toastError('整改进度须为 0-100');
    return;
  }
  progressModal.saving = true;
  try {
    await c10SpecialItInvApi.inspection.progress(
      progressModal.taskId,
      progressModal.progress,
      progressModal.issueCount
    );
    trails.push(progressModal.taskId, '更新整改进度', {
      note: `进度 ${progressModal.progress}%，问题 ${progressModal.issueCount} 项`
    });
    toastOk('整改进度已更新');
    progressModal.show = false;
    await load();
    await refreshDetail(progressModal.taskId);
  } catch (err) {
    toastError(err);
  } finally {
    progressModal.saving = false;
  }
}

const inspectionColumns = [
  {
    title: '检查主题 / 检查方',
    key: 'theme',
    minWidth: 200,
    render: (r: InspectionTask) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.theme),
        h('div', { class: 'sub-text' }, `${INSPECTOR_MAP[r.inspector]} · ${r.code}`)
      ])
  },
  {
    title: '检查时间',
    key: 'dateRange',
    width: 180,
    render: (r: InspectionTask) => h('span', { class: 'nowrap' }, `${r.startDate} ~ ${r.endDate}`)
  },
  {
    title: '资料清单',
    key: 'docs',
    width: 90,
    render: (r: InspectionTask) => h('span', { class: 'nowrap num' }, `${r.docs.length} 项`)
  },
  {
    title: '问题数',
    key: 'issueCount',
    width: 80,
    render: (r: InspectionTask) => h('span', { class: 'nowrap num' }, String(r.issueCount))
  },
  {
    title: '整改进度',
    key: 'remediationProgress',
    width: 150,
    render: (r: InspectionTask) =>
      h('div', { class: 'score-line' }, [
        h('div', { class: 'bar-track' }, [
          h('div', { class: 'bar-fill', style: { width: `${r.remediationProgress}%` } })
        ]),
        h('span', { class: 'score-num' }, `${r.remediationProgress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: InspectionTask) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => INSP_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 260,
    fixed: 'right' as const,
    render: (r: InspectionTask) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status !== 'CLOSED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑')
          : null,
        r.status !== 'CLOSED'
          ? h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => openProgress(r) }, () => '进度')
          : null,
        ...INSP_NEXT[r.status].map(a =>
          h(
            NPopconfirm,
            { onPositiveClick: () => changeStatus(r, a.value) },
            {
              trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => a.label),
              default: () => `确认流转为「${INSP_STATUS_MAP[a.value]}」？非法流转将被阻断。`
            }
          )
        ),
        r.status !== 'CLOSED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(r) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除任务 ${r.code}？仅作用于演示内存态。`
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="迎检管理" desc="外部检查任务对接、资料归集、问题导入与整改进度跟踪">
    <PageAiAdvice page-key="special/inspection" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.inspector"
          size="small"
          placeholder="检查方"
          clearable
          :options="INSPECTOR_OPTIONS"
          class="w-130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="任务状态"
          clearable
          :options="INSP_STATUS_OPTIONS"
          class="w-120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="检查主题 / 编号"
          clearable
          class="w-240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增检查任务</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.total }}</span>
        <span class="kpi-label">检查任务</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.ongoing }}</span>
        <span class="kpi-label">迎检中</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.issues }}</span>
        <span class="kpi-label">检查问题</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ stats.avgProgress }}%</span>
        <span class="kpi-label">平均整改进度</span>
      </div>
    </div>

    <div v-if="loadError" class="err">加载失败：{{ loadError }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="inspectionColumns"
          :data="pageRows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: InspectionTask) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无检查任务，可新增迎检任务" size="small">
              <NButton size="small" type="primary" @click="openCreate">新增检查任务</NButton>
            </NEmpty>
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
          <div class="d-name">{{ detail.item.theme }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ INSP_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span>检查方 {{ INSPECTOR_MAP[detail.item.inspector] }}</span>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>检查时间</label>
            {{ detail.item.startDate }} ~ {{ detail.item.endDate }}
          </div>
          <div>
            <label>问题数</label>
            {{ detail.item.issueCount }} 项
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.owner }}
          </div>
        </div>

        <div class="d-block">
          <label>
            整改进度
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="tiny"
              quaternary
              type="primary"
              @click="openProgress(detail.item)"
            >
              更新进度
            </NButton>
          </label>
          <div class="bar-track bar-lg">
            <div class="bar-fill" :style="{ width: `${detail.item.remediationProgress}%` }" />
          </div>
          <div class="score-note">
            问题 {{ detail.item.issueCount }} 项 · 进度 {{ detail.item.remediationProgress }}%
          </div>
        </div>

        <div class="d-block">
          <label>
            资料清单（{{ detail.item.docs.length }}）
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="tiny"
              quaternary
              type="primary"
              @click="openDocCreate(detail.item)"
            >
              新增资料
            </NButton>
          </label>
          <div v-for="(doc, idx) in detail.item.docs" :key="`${doc.name}-${idx}`" class="doc-row">
            <div class="doc-main">
              <span class="doc-name">{{ doc.name }}</span>
              <span class="doc-owner">责任人 {{ doc.owner }} · 到期 {{ doc.dueDate || '未设' }}</span>
            </div>
            <div class="doc-side">
              <NTag size="small" :bordered="false" :type="docTagType(doc.status)">{{ docStatusText(doc.status) }}</NTag>
              <span v-if="detail.item.status !== 'CLOSED'" class="doc-ops">
                <NButton size="tiny" text type="primary" @click="openDocEdit(detail.item!, idx)">编辑</NButton>
                <NPopconfirm @positive-click="removeDoc(detail.item!, idx)">
                  <template #trigger>
                    <NButton size="tiny" text type="error">删除</NButton>
                  </template>
                  确认删除该资料项？
                </NPopconfirm>
              </span>
            </div>
          </div>
          <NEmpty v-if="!detail.item.docs.length" description="暂无资料清单，可新增迎检资料" size="small">
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="tiny"
              type="primary"
              @click="openDocCreate(detail.item)"
            >
              新增资料
            </NButton>
          </NEmpty>
        </div>

        <div class="d-block">
          <label>备注说明</label>
          <p>{{ detail.item.note || '—' }}</p>
        </div>

        <div class="d-block">
          <label>操作轨迹（演示内存态）</label>
          <ul class="trace-list">
            <li v-for="(t, i) in trails.map[detail.item.id] || []" :key="i">
              <span class="trace-time">{{ t.time }}</span>
              <span class="trace-action">{{ t.action }}</span>
              <span class="trace-meta">
                {{ t.operator }}
                <template v-if="t.note">· {{ t.note }}</template>
              </span>
            </li>
            <li v-if="!(trails.map[detail.item.id] || []).length" class="trace-empty">暂无写操作轨迹</li>
          </ul>
        </div>

        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton v-if="detail.item.status !== 'CLOSED'" size="small" type="primary" @click="openEdit(detail.item!)">
              编辑任务
            </NButton>
            <NButton
              v-if="detail.item.status !== 'CLOSED'"
              size="small"
              type="info"
              @click="openProgress(detail.item!)"
            >
              更新进度
            </NButton>
            <NPopconfirm
              v-for="a in INSP_NEXT[detail.item.status]"
              :key="a.value"
              @positive-click="changeStatus(detail.item!, a.value)"
            >
              <template #trigger>
                <NButton size="small" type="warning">{{ a.label }}</NButton>
              </template>
              确认流转为「{{ INSP_STATUS_MAP[a.value] }}」？
            </NPopconfirm>
            <NPopconfirm
              v-if="detail.item.status !== 'CLOSED'"
              :positive-button-props="{ type: 'error' }"
              @positive-click="removeRow(detail.item!)"
            >
              <template #trigger>
                <NButton size="small" type="error" ghost>删除</NButton>
              </template>
              确认删除该检查任务？仅作用于演示内存态。
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="formModal.show"
      preset="card"
      :title="formModal.editingId ? '编辑检查任务' : '新增检查任务'"
      class="w-600px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>任务编号</label>
          <NInput v-model:value="formModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>检查方</label>
          <NSelect v-model:value="formModal.form.inspector" size="small" :options="INSPECTOR_OPTIONS" />
        </div>
        <div class="f-row span2">
          <label>
            检查主题
            <i>*</i>
          </label>
          <NInput v-model:value="formModal.form.theme" size="small" />
        </div>
        <div class="f-row">
          <label>
            开始日期
            <i>*</i>
          </label>
          <NDatePicker v-model:value="formModal.form.startTs" type="date" size="small" clearable class="w-full" />
        </div>
        <div class="f-row">
          <label>
            结束日期
            <i>*</i>
          </label>
          <NDatePicker v-model:value="formModal.form.endTs" type="date" size="small" clearable class="w-full" />
        </div>
        <div class="f-row span2">
          <label>责任人</label>
          <NInput v-model:value="formModal.form.owner" size="small" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="formModal.form.note" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="formModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="formModal.saving" @click="submitForm">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="docModal.show"
      preset="card"
      :title="docModal.index >= 0 ? '编辑资料项' : '新增资料项'"
      class="w-520px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            资料名称
            <i>*</i>
          </label>
          <NInput v-model:value="docModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="docModal.form.owner" size="small" />
        </div>
        <div class="f-row">
          <label>到期日期</label>
          <NDatePicker v-model:value="docModal.form.dueTs" type="date" size="small" clearable class="w-full" />
        </div>
        <div class="f-row span2">
          <label>准备状态</label>
          <NSelect
            v-model:value="docModal.form.status"
            size="small"
            :options="[
              { label: '待准备', value: 'PENDING' },
              { label: '就绪', value: 'READY' },
              { label: '已逾期', value: 'OVERDUE' }
            ]"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="docModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="docModal.saving" @click="submitDoc">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="progressModal.show" preset="card" title="更新整改进度" class="w-460px">
      <div class="form-grid single">
        <div class="f-row">
          <label>进度(%)</label>
          <NInputNumber v-model:value="progressModal.progress" size="small" :min="0" :max="100" class="w-full" />
        </div>
        <div class="f-row">
          <label>问题数</label>
          <NInputNumber v-model:value="progressModal.issueCount" size="small" :min="0" class="w-full" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="progressModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="progressModal.saving" @click="submitProgress">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="special/inspection" />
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
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.doc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.doc-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.doc-name {
  font-size: 12px;
  color: var(--pv-text);
}
.doc-owner {
  font-size: 11px;
  color: var(--pv-muted);
}
.doc-side {
  display: flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
}
.doc-due {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.doc-ops {
  display: inline-flex;
  gap: 8px;
}
.score-note {
  margin-top: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.drawer-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.form-grid.single {
  grid-template-columns: 1fr;
}
.f-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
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
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  padding: 6px 8px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.trace-time {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.trace-action {
  color: var(--pv-text);
  font-weight: 600;
}
.trace-empty {
  justify-content: center;
}
</style>
