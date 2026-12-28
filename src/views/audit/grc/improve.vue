<script setup lang="ts">
// 20261225-chenweihua：FE-W31-11 GRC 持续改进。
// 改进项清单（来源 / 状态 + 分页）+ 看板统计卡 + 详情抽屉 + 登记改进项弹窗 + 推进状态操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { grcArchExtendApi } from '../api/grc-arch-extend-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import {
  C01TraceTimeline,
  addTrace,
  exportCsv,
  fileStamp,
  overlayList,
  overlayRemove,
  overlayUpsert,
  traceScope
} from '../demo/ext/depth-C01';
import type { C01Column } from '../demo/ext/depth-C01';
import type { ImproveItem, ImprovePriority, ImproveSource, ImproveStatus } from '../demo/ext/grc-arch-extend';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  IMPROVE_PRIORITY_MAP,
  IMPROVE_SOURCE_MAP,
  IMPROVE_SOURCE_OPTIONS,
  IMPROVE_STATUS_MAP,
  IMPROVE_STATUS_OPTIONS
} from '../demo/ext/grc-arch-extend';

defineOptions({ name: 'AuditGrcImprove' });

const loading = ref(false);
const err = ref('');
const rows = ref<ImproveItem[]>([]);

const query = reactive({
  source: null as ImproveSource | null,
  status: null as ImproveStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const filtered = computed(() =>
  rows.value.filter(i => {
    if (query.source && i.source !== query.source) return false;
    if (query.status && i.status !== query.status) return false;
    const text = query.keyword.trim().toLowerCase();
    if (text && ![i.name, i.dept, i.ownerName, i.code].some(v => v.toLowerCase().includes(text))) return false;
    return true;
  })
);

const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / query.pageSize)));
const paged = computed(() => {
  const start = (query.pageNum - 1) * query.pageSize;
  return filtered.value.slice(start, start + query.pageSize);
});
const rangeText = computed(() => {
  if (!filtered.value.length) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(filtered.value.length, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${filtered.value.length} 条`;
});

const stats = computed(() => ({
  total: rows.value.length,
  open: rows.value.filter(i => i.status === 'OPEN').length,
  doing: rows.value.filter(i => i.status === 'DOING').length,
  closed: rows.value.filter(i => i.status === 'CLOSED').length,
  high: rows.value.filter(i => i.priority === 'HIGH').length
}));

const sourceTag: Record<ImproveSource, 'info' | 'warning' | 'success' | 'default'> = {
  REVIEW: 'info',
  ASSESS: 'warning',
  AUDIT: 'success',
  SELFCHECK: 'default'
};
const priorityTag: Record<ImprovePriority, 'error' | 'warning' | 'default'> = {
  HIGH: 'error',
  MEDIUM: 'warning',
  LOW: 'default'
};
const statusTag: Record<ImproveStatus, 'warning' | 'info' | 'success'> = {
  OPEN: 'warning',
  DOING: 'info',
  CLOSED: 'success'
};

const PRIORITY_OPTIONS = (Object.keys(IMPROVE_PRIORITY_MAP) as ImprovePriority[]).map(k => ({
  label: IMPROVE_PRIORITY_MAP[k],
  value: k
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await grcArchExtendApi.improve.page({ pageNum: 1, pageSize: 100 });
    rows.value = overlayList('c01-improve', page.rows || []);
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

function search(): void {
  query.pageNum = 1;
}

function reset(): void {
  query.source = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
}

onMounted(load);

// ---------------- 详情抽屉 ----------------

const detailShow = ref(false);
const detail = ref<ImproveItem | null>(null);

async function openDetail(item: ImproveItem): Promise<void> {
  try {
    const fetched = await grcArchExtendApi.improve.detail(item.id);
    const [merged] = overlayList('c01-improve', [fetched]);
    detail.value = merged ?? fetched;
    detailShow.value = true;
  } catch (e) {
    toastError(e);
  }
}

async function advance(id: string, progress: number): Promise<void> {
  try {
    await grcArchExtendApi.improve.advance(id, progress);
    addTrace(traceScope('grc-improve', id), progress >= 100 ? '改进项闭环' : '推进改进进度', `进度更新至 ${progress}%`);
    toastOk(progress >= 100 ? '改进项已闭环' : '进度已更新');
    await load();
    if (detail.value) {
      const fetched = await grcArchExtendApi.improve.detail(detail.value.id);
      const [merged] = overlayList('c01-improve', [fetched]);
      detail.value = merged ?? fetched;
    }
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 编辑 / 删除 / 导出 ----------------

const editModal = reactive({
  show: false,
  editId: '',
  form: {
    name: '',
    source: 'SELFCHECK' as ImproveSource,
    dept: '',
    ownerName: '',
    priority: 'MEDIUM' as ImprovePriority,
    status: 'OPEN' as ImproveStatus,
    progress: 0,
    plan: ''
  }
});

function openEdit(item: ImproveItem): void {
  editModal.editId = item.id;
  editModal.form = {
    name: item.name,
    source: item.source,
    dept: item.dept,
    ownerName: item.ownerName,
    priority: item.priority,
    status: item.status,
    progress: item.progress,
    plan: item.plan
  };
  editModal.show = true;
}

function submitEdit(): void {
  const origin = rows.value.find(r => r.id === editModal.editId) ?? detail.value;
  if (!origin) return;
  const f = editModal.form;
  if (!f.name.trim()) {
    toastError('请填写改进项名称');
    return;
  }
  if (f.progress === null || f.progress < 0 || f.progress > 100) {
    toastError('进度需为 0-100');
    return;
  }
  const updated: ImproveItem = {
    ...origin,
    name: f.name.trim(),
    source: f.source,
    dept: f.dept.trim(),
    ownerName: f.ownerName.trim(),
    priority: f.priority,
    status: f.status,
    progress: Number(f.progress),
    plan: f.plan.trim()
  };
  overlayUpsert('c01-improve', updated, true);
  addTrace(
    traceScope('grc-improve', updated.id),
    '编辑改进项',
    `${updated.name}（${IMPROVE_STATUS_MAP[updated.status]} / ${updated.progress}%）`
  );
  if (detail.value?.id === updated.id) detail.value = updated;
  editModal.show = false;
  toastOk('改进项已更新（演示内存态，刷新复位）');
  load();
}

async function removeItem(item: ImproveItem): Promise<void> {
  overlayRemove('c01-improve', item.id);
  addTrace(traceScope('grc-improve', item.id), '删除改进项', item.name);
  toastOk('改进项已删除（演示内存态，刷新复位）');
  if (detail.value?.id === item.id) detailShow.value = false;
  await load();
}

const exportColumns: C01Column<ImproveItem>[] = [
  { title: '编号', key: 'code' },
  { title: '改进项', key: 'name' },
  { title: '来源', key: 'source', format: r => IMPROVE_SOURCE_MAP[r.source] },
  { title: '责任部门', key: 'dept' },
  { title: '责任人', key: 'ownerName' },
  { title: '优先级', key: 'priority', format: r => IMPROVE_PRIORITY_MAP[r.priority] },
  { title: '进度%', key: 'progress' },
  { title: '状态', key: 'status', format: r => IMPROVE_STATUS_MAP[r.status] },
  { title: '改进计划', key: 'plan' },
  { title: '登记日期', key: 'createdAt' }
];

function exportImprove(): void {
  const count = exportCsv(`GRC持续改进台账-${fileStamp()}`, exportColumns, filtered.value);
  addTrace(traceScope('grc-improve', '*'), '导出改进项 CSV', `${count} 条（当前筛选）`);
  toastOk(`已按当前筛选导出 ${count} 条改进项（CSV）`);
}

// ---------------- 登记改进项 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: { name: '', source: 'SELFCHECK' as ImproveSource, dept: '', priority: 'MEDIUM' as ImprovePriority, plan: '' }
});

function openCreate(): void {
  modal.form = { name: '', source: 'SELFCHECK', dept: '', priority: 'MEDIUM', plan: '' };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写改进项名称');
    return;
  }
  modal.saving = true;
  try {
    await grcArchExtendApi.improve.create({
      name: modal.form.name.trim(),
      source: modal.form.source,
      dept: modal.form.dept.trim(),
      priority: modal.form.priority,
      plan: modal.form.plan.trim()
    });
    toastOk('改进项已登记');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 80, render: (item: ImproveItem) => h('span', { class: 'mono' }, item.code) },
  {
    title: '改进项',
    key: 'name',
    minWidth: 180,
    render: (item: ImproveItem) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(item) }, () => item.name)
  },
  {
    title: '来源',
    key: 'source',
    width: 110,
    render: (item: ImproveItem) =>
      h(NTag, { size: 'small', bordered: false, type: sourceTag[item.source] }, () => IMPROVE_SOURCE_MAP[item.source])
  },
  { title: '责任部门', key: 'dept', width: 120 },
  {
    title: '优先级',
    key: 'priority',
    width: 90,
    render: (item: ImproveItem) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: priorityTag[item.priority] },
        () => IMPROVE_PRIORITY_MAP[item.priority]
      )
  },
  {
    title: '进度',
    key: 'progress',
    width: 130,
    render: (item: ImproveItem) =>
      h('div', { class: 'prog-row' }, [
        h('div', { class: 'prog-bar' }, [h('span', { class: 'prog-fill', style: { width: `${item.progress}%` } })]),
        h('span', { class: 'num' }, `${item.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (item: ImproveItem) =>
      h(NTag, { size: 'small', bordered: false, type: statusTag[item.status] }, () => IMPROVE_STATUS_MAP[item.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    fixed: 'right' as const,
    render: (item: ImproveItem) =>
      h('div', { class: 'row-ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(item) }, () => '详情'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(item) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeItem(item) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除改进项「${item.name}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="GRC 持续改进" desc="管理评审、成熟度评估、审计发现与自查问题形成的改进项及其推进闭环跟踪">
    <PageAiAdvice page-key="grc/improve" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.source"
          size="small"
          placeholder="来源"
          clearable
          :options="IMPROVE_SOURCE_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="IMPROVE_STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="改进项 / 部门 / 责任人"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportImprove">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">登记改进项</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div class="kpi-row">
        <div class="kpi-item">
          <span class="kpi-num">{{ stats.total }}</span>
          <span class="kpi-label">改进项总数</span>
        </div>
        <div class="kpi-item">
          <span class="kpi-num">{{ stats.open }}</span>
          <span class="kpi-label">待推进</span>
        </div>
        <div class="kpi-item">
          <span class="kpi-num">{{ stats.doing }}</span>
          <span class="kpi-label">推进中</span>
        </div>
        <div class="kpi-item">
          <span class="kpi-num">{{ stats.closed }}</span>
          <span class="kpi-label">已闭环</span>
        </div>
        <div class="kpi-item">
          <span class="kpi-num">{{ stats.high }}</span>
          <span class="kpi-label">高优先级</span>
        </div>
      </div>

      <PanelCard title="改进项清单" :extra="`共 ${filtered.length} 项`">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="paged"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: ImproveItem) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无改进项记录" size="small" />
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), search())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), search())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <NDrawer v-model:show="detailShow" :width="600" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="sourceTag[detail.source]">
              {{ IMPROVE_SOURCE_MAP[detail.source] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="priorityTag[detail.priority]">
              {{ IMPROVE_PRIORITY_MAP[detail.priority] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTag[detail.status]">
              {{ IMPROVE_STATUS_MAP[detail.status] }}
            </NTag>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>责任部门</label>
            {{ detail.dept }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.ownerName }}
          </div>
          <div>
            <label>登记日期</label>
            {{ detail.createdAt }}
          </div>
        </div>

        <div class="d-block">
          <label>改进计划</label>
          <p>{{ detail.plan || '—' }}</p>
        </div>
        <div class="d-block">
          <label>当前进度</label>
          <div class="prog-row">
            <div class="prog-bar">
              <span class="prog-fill" :style="{ width: detail.progress + '%' }"></span>
            </div>
            <span class="num">{{ detail.progress }}%</span>
          </div>
        </div>

        <div v-if="detail.status !== 'CLOSED'" class="d-actions">
          <NPopconfirm @positive-click="advance(detail.id, Math.min(100, detail.progress + 25))">
            <template #trigger>
              <NButton size="small" type="primary">推进 25%</NButton>
            </template>
            确认将改进项进度推进 25%？
          </NPopconfirm>
          <NPopconfirm @positive-click="advance(detail.id, 100)">
            <template #trigger>
              <NButton size="small" type="success">闭环</NButton>
            </template>
            确认改进项已完成并闭环？
          </NPopconfirm>
        </div>
        <div class="d-block">
          <label>本会话操作留痕</label>
          <C01TraceTimeline :id="detail.id" entity="grc-improve" />
        </div>
        <template #footer>
          <div class="drawer-foot">
            <NButton size="small" @click="detailShow = false">关闭</NButton>
            <NButton size="small" @click="exportImprove">导出</NButton>
            <NButton size="small" type="primary" @click="openEdit(detail)">编辑改进项</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="editModal.show" preset="card" title="编辑改进项" :style="{ width: '600px' }">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            改进项名称
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>来源</label>
          <NSelect v-model:value="editModal.form.source" size="small" :options="IMPROVE_SOURCE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>优先级</label>
          <NSelect v-model:value="editModal.form.priority" size="small" :options="PRIORITY_OPTIONS" />
        </div>
        <div class="f-row">
          <label>责任部门</label>
          <NInput v-model:value="editModal.form.dept" size="small" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="editModal.form.ownerName" size="small" />
        </div>
        <div class="f-row">
          <label>状态</label>
          <NSelect v-model:value="editModal.form.status" size="small" :options="IMPROVE_STATUS_OPTIONS" />
        </div>
        <div class="f-row">
          <label>进度（0-100）</label>
          <NInputNumber
            v-model:value="editModal.form.progress"
            size="small"
            :min="0"
            :max="100"
            :precision="0"
            style="width: 100%"
          />
        </div>
        <div class="f-row span2">
          <label>改进计划</label>
          <NInput v-model:value="editModal.form.plan" type="textarea" :rows="3" size="small" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitEdit">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="modal.show" preset="card" :style="{ width: '520px' }" title="登记改进项">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            改进项名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>
            来源
            <i>*</i>
          </label>
          <NSelect v-model:value="modal.form.source" size="small" :options="IMPROVE_SOURCE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            优先级
            <i>*</i>
          </label>
          <NSelect
            v-model:value="modal.form.priority"
            size="small"
            :options="Object.entries(IMPROVE_PRIORITY_MAP).map(([k, v]) => ({ label: v, value: k }))"
          />
        </div>
        <div class="f-row">
          <label>责任部门</label>
          <NInput v-model:value="modal.form.dept" size="small" placeholder="如：风险管理部" />
        </div>
        <div class="f-row span2">
          <label>改进计划</label>
          <NInput v-model:value="modal.form.plan" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 16px;
}
.kpi-item {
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
.row-ops {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.drawer-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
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
.tbl .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.prog-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.prog-bar {
  flex: 1;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.prog-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.num {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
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
  line-height: 1.6;
  white-space: pre-wrap;
}
.d-actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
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
</style>
