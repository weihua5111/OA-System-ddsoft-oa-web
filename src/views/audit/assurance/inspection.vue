<script setup lang="ts">
// 20261225-chenweihua：FE-W16-08 检查与督查。
// 检查任务列表（任务名 / 类型 / 牵头部门 / 对象 / 时间 / 状态 / 进度），类型 / 状态 / 关键词筛选 + 分页；
// 检查发现与督办单（状态、限期、进度条）；详情抽屉；发起督办操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { assuranceOpsApi } from '../api/assurance-ops-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { InspectionStatus, InspectionTask, InspectionType } from '../demo/ext/assurance-ops';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAssuranceInspection' });

const TYPE_MAP: Record<InspectionType, string> = {
  SPECIAL: '专项检查',
  ROUTINE: '常规督查',
  JOINT: '联合检查',
  REVIEW: '回头看'
};
const STATUS_MAP: Record<InspectionStatus, string> = { PLANNED: '计划中', DOING: '进行中', DONE: '已完成' };
const STATUS_TAG: Record<InspectionStatus, 'default' | 'info' | 'success'> = {
  PLANNED: 'default',
  DOING: 'info',
  DONE: 'success'
};

const ORDER_MAP = { URGENT: '督办中', ONGOING: '整改中', DONE: '已办结' } as const;
const ORDER_TAG = { URGENT: 'error', ONGOING: 'warning', DONE: 'success' } as const;

const loading = ref(false);
const err = ref('');
const rows = ref<InspectionTask[]>([]);
const total = ref(0);

const query = reactive({
  type: null as string | null,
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

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await assuranceOpsApi.inspection.page({
      type: query.type,
      status: query.status,
      keyword: query.keyword.trim(),
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows;
    total.value = page.total;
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
  query.type = null;
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as InspectionTask | null });

async function openDetail(t: InspectionTask): Promise<void> {
  try {
    detail.item = await assuranceOpsApi.inspection.get(t.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

async function orderDone(task: InspectionTask, orderId: string): Promise<void> {
  try {
    await assuranceOpsApi.inspection.orderDone(task.id, orderId);
    toastOk('督办单已办结');
    await openDetail(task);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发起督办 ----------------

const modal = reactive({
  show: false,
  saving: false,
  id: '',
  topic: '',
  owner: '',
  deadline: ''
});

function openOrder(t: InspectionTask): void {
  modal.id = t.id;
  modal.topic = '';
  modal.owner = '';
  modal.deadline = '';
  modal.show = true;
}

async function submitOrder(): Promise<void> {
  if (!modal.topic.trim()) {
    toastError('请填写督办事项');
    return;
  }
  if (!modal.owner.trim()) {
    toastError('请填写责任人');
    return;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(modal.deadline)) {
    toastError('请选择办理截止日期');
    return;
  }
  modal.saving = true;
  try {
    await assuranceOpsApi.inspection.orderAdd(modal.id, {
      topic: modal.topic.trim(),
      owner: modal.owner.trim(),
      deadline: modal.deadline
    });
    toastOk('督办单已发起，督办信息已留痕');
    modal.show = false;
    await load();
    if (detail.item && detail.item.id === modal.id) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

const taskColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: InspectionTask) => h('span', { class: 'mono' }, r.code) },
  {
    title: '检查任务',
    key: 'name',
    minWidth: 220,
    render: (r: InspectionTask) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, `牵头：${r.leadDept} · 责任人 ${r.owner}`)
      ])
  },
  { title: '类型', key: 'type', width: 100, render: (r: InspectionTask) => TYPE_MAP[r.type] },
  {
    title: '检查对象',
    key: 'target',
    width: 150,
    ellipsis: { tooltip: true },
    render: (r: InspectionTask) => h('span', { class: 'ellipsis', title: r.target }, r.target)
  },
  {
    title: '计划时间',
    key: 'dateRange',
    width: 150,
    render: (r: InspectionTask) => h('span', { class: 'nowrap' }, `${r.startDate} ~ ${r.endDate}`)
  },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render: (r: InspectionTask) =>
      h('div', { class: 'prog-cell' }, [
        h('div', { class: 'prog-track' }, [h('div', { class: 'prog-fill', style: { width: `${r.progress}%` } })]),
        h('span', { class: 'prog-num' }, `${r.progress}%`)
      ])
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: InspectionTask) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_TAG[r.status] }, () => STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 140,
    render: (r: InspectionTask) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openOrder(r) }, () => '发起督办')
      ])
  }
];
</script>

<template>
  <AuditPage title="检查与督查" desc="专项检查、常规督查、联合检查与回头看任务进度，检查发现督办单跟踪">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="检查类型"
          clearable
          :options="(Object.keys(TYPE_MAP) as InspectionType[]).map(k => ({ label: TYPE_MAP[k], value: k }))"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="(Object.keys(STATUS_MAP) as InspectionStatus[]).map(k => ({ label: STATUS_MAP[k], value: k }))"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="任务编号 / 名称 / 对象"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="taskColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无检查任务" size="small" />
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

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.code} · ${detail.item.name}`" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="STATUS_TAG[detail.item.status]">
            {{ STATUS_MAP[detail.item.status] }}
          </NTag>
          <NTag size="small" :bordered="false" type="info">{{ TYPE_MAP[detail.item.type] }}</NTag>
          <span>牵头：{{ detail.item.leadDept }}</span>
        </div>
        <div class="d-grid">
          <div>
            <label>检查对象</label>
            {{ detail.item.target }}
          </div>
          <div>
            <label>计划时间</label>
            {{ detail.item.startDate }} ~ {{ detail.item.endDate }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.owner }}
          </div>
        </div>
        <div class="d-block">
          <label>整体进度</label>
          <div class="prog-cell wide">
            <div class="prog-track"><div class="prog-fill" :style="{ width: `${detail.item.progress}%` }" /></div>
            <span class="prog-num">{{ detail.item.progress }}%</span>
          </div>
        </div>
        <div class="d-block">
          <label>督办单（{{ detail.item.orders.length }}）</label>
          <div v-if="detail.item.orders.length" class="order-list">
            <div v-for="o in detail.item.orders" :key="o.id" class="order-row">
              <div class="order-head">
                <span>{{ o.topic }}</span>
                <NTag size="tiny" :bordered="false" :type="ORDER_TAG[o.status]">{{ ORDER_MAP[o.status] }}</NTag>
              </div>
              <div class="sub-text">责任人：{{ o.owner }} · 限期：{{ o.deadline }}</div>
              <NPopconfirm v-if="o.status !== 'DONE'" @positive-click="orderDone(detail.item!, o.id)">
                <template #trigger>
                  <NButton text type="success" size="tiny">办结</NButton>
                </template>
                确认该督办单已完成整改并办结？办结后状态不可回退。
              </NPopconfirm>
            </div>
          </div>
          <div v-else><NEmpty description="暂无督办单" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="modal.show" preset="card" title="发起督办" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            督办事项
            <i>*</i>
          </label>
          <NInput v-model:value="modal.topic" type="textarea" size="small" :rows="3" />
        </div>
        <div class="f-row">
          <label>
            责任人<i>*</i>
          </label>
          <NInput v-model:value="modal.owner" size="small" />
        </div>
        <div class="f-row">
          <label>
            办理截止<i>*</i>
          </label>
          <input v-model="modal.deadline" type="date" class="date-native" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submitOrder">发起督办</NButton>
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
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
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
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.ellipsis) {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 160px;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.prog-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dt :deep(.prog-track) {
  flex: 1;
  height: 8px;
  background: rgb(var(--base-text-color) / 0.1);
  border-radius: var(--pv-radius-sm);
  min-width: 80px;
}
.dt :deep(.prog-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.prog-num) {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  min-width: 36px;
  text-align: right;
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
.nowrap {
  white-space: nowrap;
}
.ellipsis {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 160px;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.prog-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.prog-cell.wide {
  margin-top: 6px;
}
.prog-track {
  flex: 1;
  height: 8px;
  background: rgb(var(--base-text-color) / 0.1);
  border-radius: var(--pv-radius-sm);
  min-width: 80px;
}
.prog-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.prog-num {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  min-width: 36px;
  text-align: right;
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
  margin-bottom: 6px;
  color: var(--pv-muted);
}
.order-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.order-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.order-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text);
  margin-bottom: 6px;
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
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
