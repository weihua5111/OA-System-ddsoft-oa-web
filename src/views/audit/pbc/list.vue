<script setup lang="ts">
// 20261225-chenweihua：G2-PBC 审计方视角资料需求清单。
// 项目 / 状态 / 关键词筛选；分页；新建需求、催办、退回重提、确认接收；详情抽屉；跳转被审计单位填报门户。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { findingReportApi } from '../api/finding-report-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { PBC_STATUS_MAP } from '../demo/ext/finding-report';
import type { PbcRequest, PbcStatus } from '../demo/ext/finding-report';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditPbcList' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<PbcRequest[]>([]);
const total = ref(0);

const query = reactive({
  projectId: '',
  status: null as string | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const FALLBACK_PROJECT_OPTIONS = [
  { label: '2026 年度财务收支审计（PRJ-2026-01）', value: 'PRJ-2026-01' },
  { label: '采购招标专项审计（PRJ-2026-02）', value: 'PRJ-2026-02' },
  { label: '内控管理体系审计（PRJ-2026-03）', value: 'PRJ-2026-03' }
];

// 项目选项以演示数据中实际出现的项目为准，静态三项仅作首屏兜底
const projectOptions = computed(() => {
  const map = new Map<string, string>();
  FALLBACK_PROJECT_OPTIONS.forEach(o => map.set(o.value, o.label));
  rows.value.forEach(r => map.set(r.projectId, r.projectName || r.projectId));
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

const statusOptions = Object.entries(PBC_STATUS_MAP).map(([value, label]) => ({ label, value }));

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

function statusTagType(s: PbcStatus): 'info' | 'warning' | 'success' | 'error' | 'default' {
  if (s === 'CONFIRMED') return 'success';
  if (s === 'SUBMITTED') return 'info';
  if (s === 'RETURNED') return 'warning';
  if (s === 'OVERDUE') return 'error';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await findingReportApi.pbc.page({
      projectId: query.projectId || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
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
  query.projectId = '';
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 新建需求 ----------------

const modal = reactive({
  show: false,
  saving: false,
  form: {
    projectId: '',
    portalUnit: '',
    dept: '',
    contact: '',
    name: '',
    requiredDate: '',
    note: ''
  }
});

function openCreate(): void {
  modal.form = {
    projectId: projectOptions.value[0]?.value || '',
    portalUnit: '',
    dept: '',
    contact: '',
    name: '',
    requiredDate: '',
    note: ''
  };
  modal.show = true;
}

async function submitCreate(): Promise<void> {
  if (!modal.form.projectId) {
    toastError('请选择所属项目');
    return;
  }
  if (!modal.form.portalUnit.trim()) {
    toastError('请填写被审计单位');
    return;
  }
  if (!modal.form.dept.trim()) {
    toastError('请填写需求部门');
    return;
  }
  if (!modal.form.contact.trim()) {
    toastError('请填写对接人');
    return;
  }
  if (!modal.form.name.trim()) {
    toastError('请填写资料名称');
    return;
  }
  if (!modal.form.requiredDate) {
    toastError('请选择要求提交日');
    return;
  }
  modal.saving = true;
  try {
    await findingReportApi.pbc.create(modal.form);
    toastOk('需求已创建');
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

// ---------------- 退回 ----------------

const returnModal = reactive({ show: false, saving: false, id: '', reason: '' });

function openReturn(row: PbcRequest): void {
  returnModal.id = row.id;
  returnModal.reason = '';
  returnModal.show = true;
}

async function submitReturn(): Promise<void> {
  if (!returnModal.reason.trim()) {
    toastError('请填写退回原因');
    return;
  }
  returnModal.saving = true;
  try {
    await findingReportApi.pbc.return(returnModal.id, returnModal.reason.trim());
    toastOk('已退回重提，退回原因已留痕');
    returnModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    returnModal.saving = false;
  }
}

// ---------------- 业务动作 ----------------

async function urge(row: PbcRequest): Promise<void> {
  try {
    await findingReportApi.pbc.urge(row.id);
    toastOk('已发送催办通知');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function confirm(row: PbcRequest): Promise<void> {
  try {
    await findingReportApi.pbc.confirm(row.id);
    toastOk('已确认接收');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as PbcRequest | null });

async function openDetail(row: PbcRequest): Promise<void> {
  try {
    detail.item = await findingReportApi.pbc.get(row.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '需求编号', key: 'id', width: 150, render: (row: PbcRequest) => h('span', { class: 'mono' }, row.id) },
  {
    title: '资料名称',
    key: 'name',
    minWidth: 200,
    render: (row: PbcRequest) =>
      h('div', [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(row) }, () => row.name),
        row.note ? h('div', { class: 'sub-text', title: row.note }, row.note) : null
      ])
  },
  { title: '所属项目', key: 'projectName', width: 150, ellipsis: { tooltip: true } },
  {
    title: '需求部门 / 对接人',
    key: 'dept',
    width: 120,
    render: (row: PbcRequest) => h('div', [row.dept, h('div', { class: 'sub-text' }, row.contact)])
  },
  { title: '要求提交日', key: 'requiredDate', width: 100 },
  { title: '实际提交日', key: 'actualDate', width: 100, render: (row: PbcRequest) => row.actualDate || '-' },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: PbcRequest) =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(row.status) }, () => PBC_STATUS_MAP[row.status])
  },
  { title: '附件', key: 'attachCount', width: 70, render: (row: PbcRequest) => h('span', { class: 'num' }, row.attachCount) },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    render: (row: PbcRequest) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(row) }, () => '详情'),
        row.status !== 'CONFIRMED' && row.status !== 'SUBMITTED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => urge(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '催办'),
                default: () => `向「${row.portalUnit} · ${row.contact}」发送催办通知？`
              }
            )
          : null,
        row.status === 'SUBMITTED'
          ? h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openReturn(row) }, () => '退回')
          : null,
        row.status === 'SUBMITTED' || row.status === 'RETURNED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => confirm(row) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '确认接收'),
                default: () => '确认已收到该资料并登记接收？接收后状态更新为已确认。'
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <AuditPage title="PBC 资料需求清单" desc="审计方向被审计单位调取资料（PBC）的需求台账：提交状态、对接人与附件情况">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.projectId"
          size="small"
          placeholder="所属项目"
          clearable
          :options="projectOptions"
          style="width: 280px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="statusOptions"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="资料名称 / 部门 / 对接人 / 单位"
          clearable
          style="width: 240px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="router.push('/audit/portal/pbc')">打开被审计单位填报门户</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" type="primary" @click="openCreate">新建需求</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(row: PbcRequest) => row.id"
        >
          <template #empty>
            <NEmpty description="暂无 PBC 需求" size="small" />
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

    <!-- 新建需求 -->
    <NDrawer v-model:show="modal.show" :width="640" placement="right">
      <NDrawerContent title="新建 PBC 资料需求" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>所属项目<i>*</i></label>
            <NSelect v-model:value="modal.form.projectId" size="small" :options="projectOptions" placeholder="请选择项目" />
          </div>
          <div class="f-row">
            <label>被审计单位<i>*</i></label>
            <NInput v-model:value="modal.form.portalUnit" size="small" placeholder="如：华南区域分公司" />
          </div>
          <div class="f-row">
            <label>需求部门<i>*</i></label>
            <NInput v-model:value="modal.form.dept" size="small" />
          </div>
          <div class="f-row">
            <label>对接人<i>*</i></label>
            <NInput v-model:value="modal.form.contact" size="small" />
          </div>
          <div class="f-row">
            <label>要求提交日<i>*</i></label>
            <input v-model="modal.form.requiredDate" type="date" class="date-native" />
          </div>
          <div class="f-row span2">
            <label>资料名称<i>*</i></label>
            <NInput v-model:value="modal.form.name" size="small" maxlength="120" placeholder="如：银行账户对账单及余额调节表" />
          </div>
          <div class="f-row span2">
            <label>备注</label>
            <NInput v-model:value="modal.form.note" type="textarea" size="small" :rows="2" />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="modal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="modal.saving" @click="submitCreate">保存</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 退回 -->
    <NDrawer v-model:show="returnModal.show" :width="480" placement="right">
      <NDrawerContent title="退回重提" closable>
        <div class="f-row span2">
          <label>退回原因</label>
          <NInput
            v-model:value="returnModal.reason"
            type="textarea"
            size="small"
            :rows="4"
            placeholder="说明资料缺失、不完整或不符合要求的具体事项"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="returnModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="returnModal.saving" @click="submitReturn">确认退回</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 详情 -->
    <NDrawer v-model:show="detail.show" :width="560" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.name }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ PBC_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.id }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>所属项目</label>
            {{ detail.item.projectName }}
          </div>
          <div>
            <label>被审计单位</label>
            {{ detail.item.portalUnit }}
          </div>
          <div>
            <label>需求部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>对接人</label>
            {{ detail.item.contact }}
          </div>
          <div>
            <label>要求提交日</label>
            {{ detail.item.requiredDate }}
          </div>
          <div>
            <label>实际提交日</label>
            {{ detail.item.actualDate || '-' }}
          </div>
        </div>
        <div v-if="detail.item.note" class="d-block">
          <label>备注</label>
          <p>{{ detail.item.note }}</p>
        </div>
        <div v-if="detail.item.returnReason" class="d-block">
          <label>退回原因</label>
          <p>{{ detail.item.returnReason }}</p>
        </div>
        <div v-if="detail.item.fillNote" class="d-block">
          <label>填报说明</label>
          <p>{{ detail.item.fillNote }}</p>
        </div>
        <div class="d-block">
          <label>附件数量</label>
          <p>{{ detail.item.attachCount }} 份</p>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.date-native {
  width: 100%;
  height: 28px;
  padding: 0 10px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  color: var(--pv-text);
  font-size: 12px;
  box-sizing: border-box;
}
.date-native:focus {
  outline: none;
  border-color: var(--pv-primary);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
  margin-left: 2px;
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
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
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
.dt :deep(.ellipsis) {
  max-width: 220px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 220px;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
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
</style>
