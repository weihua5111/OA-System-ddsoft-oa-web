<script setup lang="ts">
// 20261225-chenweihua：FE-W07-05 举报办理工作台。
// 统计卡（待受理/初核/立案/调查中/已办结/超期）+ 状态/分类/紧急度筛选 + 分页列表；
// 受理、退回、分办为内存操作，详情跳转举报件详情页。数据出口：fraudCoreApi.ticket。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NModal, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudCoreApi } from '../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { FraudTicket, TicketStatus, TicketUrgency } from '../demo/ext/fraud-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'FraudTicket' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const rows = ref<FraudTicket[]>([]);
const total = ref(0);
const categories = ref<string[]>([]);
const stats = reactive({ pending: 0, initial: 0, filed: 0, investigating: 0, closed: 0, overdue: 0 });

const query = reactive({
  status: null as TicketStatus | null,
  category: null as string | null,
  urgency: null as TicketUrgency | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const STATUS_MAP: Record<TicketStatus, { label: string; type: 'default' | 'info' | 'warning' | 'success' | 'error' }> =
  {
    PENDING: { label: '待受理', type: 'default' },
    ACCEPTED: { label: '已受理', type: 'info' },
    INITIAL: { label: '初核中', type: 'warning' },
    FILED: { label: '已立案', type: 'info' },
    INVESTIGATING: { label: '调查中', type: 'warning' },
    FEEDBACK: { label: '已反馈', type: 'success' },
    CLOSED: { label: '已办结', type: 'success' },
    REJECTED: { label: '已退回', type: 'error' }
  };
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as TicketStatus[]).map(v => ({
  label: STATUS_MAP[v].label,
  value: v
}));

const URGENCY_MAP: Record<TicketUrgency, { label: string; type: 'default' | 'warning' | 'error' }> = {
  URGENT: { label: '紧急', type: 'error' },
  NORMAL: { label: '普通', type: 'warning' },
  ROUTINE: { label: '常规', type: 'default' }
};
const URGENCY_OPTIONS = (Object.keys(URGENCY_MAP) as TicketUrgency[]).map(v => ({
  label: URGENCY_MAP[v].label,
  value: v
}));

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
    const page = await fraudCoreApi.ticket.page({
      status: query.status,
      category: query.category,
      urgency: query.urgency,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadStats(): Promise<void> {
  const s = await fraudCoreApi.ticket.stats();
  Object.assign(stats, s);
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.status = null;
  query.category = null;
  query.urgency = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  categories.value = await fraudCoreApi.ticket.categories();
  await Promise.all([load(), loadStats()]);
});

function goDetail(row: FraudTicket): void {
  router.push(`/audit/fraud/ticket/${row.code}`);
}

// ---------------- 受理 / 退回 / 分办 ----------------

const acceptModal = reactive({ show: false, saving: false, id: '', handler: '', dept: '' });
const rejectModal = reactive({ show: false, saving: false, id: '', note: '' });
const assignModal = reactive({ show: false, saving: false, id: '', handler: '', dept: '' });

function openAccept(row: FraudTicket): void {
  acceptModal.id = row.id;
  acceptModal.handler = row.handler === '待分派' ? '' : row.handler;
  acceptModal.dept = row.dept;
  acceptModal.show = true;
}

async function submitAccept(): Promise<void> {
  if (!acceptModal.handler.trim()) {
    toastError('请填写承办人');
    return;
  }
  acceptModal.saving = true;
  try {
    await fraudCoreApi.ticket.accept(acceptModal.id, acceptModal.handler, acceptModal.dept);
    toastOk('举报已受理');
    acceptModal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    acceptModal.saving = false;
  }
}

function openReject(row: FraudTicket): void {
  rejectModal.id = row.id;
  rejectModal.note = '';
  rejectModal.show = true;
}

async function submitReject(): Promise<void> {
  if (!rejectModal.note.trim()) {
    toastError('请填写退回理由');
    return;
  }
  rejectModal.saving = true;
  try {
    await fraudCoreApi.ticket.reject(rejectModal.id, rejectModal.note);
    toastOk('已退回线索');
    rejectModal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    rejectModal.saving = false;
  }
}

function openAssign(row: FraudTicket): void {
  assignModal.id = row.id;
  assignModal.handler = row.handler;
  assignModal.dept = row.dept;
  assignModal.show = true;
}

async function submitAssign(): Promise<void> {
  if (!assignModal.handler.trim()) {
    toastError('请填写承办人');
    return;
  }
  assignModal.saving = true;
  try {
    await fraudCoreApi.ticket.assign(assignModal.id, assignModal.handler, assignModal.dept);
    toastOk('已重新分办');
    assignModal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    assignModal.saving = false;
  }
}

// ---------------- 工单表格列 ----------------

const ticketColumns = [
  { title: '编号', key: 'code', width: 110, render: (t: FraudTicket) => h('span', { class: 'mono' }, t.code) },
  {
    title: '举报分类 / 对象',
    key: 'category',
    render: (t: FraudTicket) =>
      h('div', {}, [
        h('button', { class: 'link', onClick: () => goDetail(t) }, t.category),
        h('div', { class: 'cell-sub' }, t.targetName)
      ])
  },
  { title: '事发单位', key: 'targetUnit', render: (t: FraudTicket) => t.targetUnit },
  {
    title: '紧急度',
    key: 'urgency',
    width: 90,
    render: (t: FraudTicket) =>
      h(NTag, { size: 'tiny', bordered: false, type: URGENCY_MAP[t.urgency].type }, () => URGENCY_MAP[t.urgency].label)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (t: FraudTicket) =>
      h(NTag, { size: 'small', bordered: false, type: STATUS_MAP[t.status].type }, () => STATUS_MAP[t.status].label)
  },
  { title: '承办人', key: 'handler', width: 110, render: (t: FraudTicket) => t.handler },
  {
    title: '办理时限',
    key: 'deadline',
    width: 110,
    render: (t: FraudTicket) =>
      h('div', {}, [
        h('div', { class: 'num' }, t.deadline),
        t.overdue ? h(NTag, { size: 'tiny', type: 'error', bordered: false }, () => '已超期') : null
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 210,
    render: (t: FraudTicket) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goDetail(t) }, () => '查看详情'),
        t.status === 'PENDING'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAccept(t) }, () => '受理')
          : null,
        t.status !== 'CLOSED' && t.status !== 'REJECTED'
          ? h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openAssign(t) }, () => '分办')
          : null,
        t.status !== 'CLOSED' && t.status !== 'REJECTED'
          ? h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openReject(t) }, () => '退回')
          : null
      ])
  }
];
</script>

<template>
  <AuditPage
    title="举报办理工作台"
    desc="举报线索受理、初核、立案与调查跟踪；举报人信息按保密要求脱敏展示，仅授权角色可见明细"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="办理状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="举报分类"
          clearable
          :options="categories.map(c => ({ label: c, value: c }))"
          style="width: 150px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.urgency"
          size="small"
          placeholder="紧急度"
          clearable
          :options="URGENCY_OPTIONS"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 对象 / 单位 / 承办人"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div class="secrecy-bar">保密提醒：工单涉及人员与线索信息仅限承办范围内使用，严禁对外泄露或截留举报人信息。</div>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.pending }}</span>
        <span class="stat-label">待受理</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.initial }}</span>
        <span class="stat-label">初核中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.filed }}</span>
        <span class="stat-label">已立案</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.investigating }}</span>
        <span class="stat-label">调查中</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.closed }}</span>
        <span class="stat-label">已办结</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.overdue }}</span>
        <span class="stat-label">超期工单</span>
      </div>
    </div>

    <PanelCard title="工单清单">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <NDataTable
        class="dt"
        :columns="ticketColumns"
        :data="rows"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="r => r.id"
      >
        <template #empty>
          <NEmpty description="暂无举报工单" size="small" />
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

    <!-- 受理 -->
    <NModal v-model:show="acceptModal.show" preset="card" title="受理举报工单" style="width: 560px">
      <div class="form-grid">
        <div class="f-row">
          <label>承办部门</label>
          <NInput v-model:value="acceptModal.dept" size="small" placeholder="承办部门" />
        </div>
        <div class="f-row">
          <label>
            承办人
            <i>*</i>
          </label>
          <NInput v-model:value="acceptModal.handler" size="small" placeholder="承办人姓名" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="acceptModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="acceptModal.saving" @click="submitAccept">确认受理</NButton>
        </div>
      </template>
    </NModal>

    <!-- 退回 -->
    <NModal v-model:show="rejectModal.show" preset="card" title="退回举报线索" style="width: 560px">
      <div class="f-row span2">
        <label>
          退回理由
          <i>*</i>
        </label>
        <NInput v-model:value="rejectModal.note" type="textarea" size="small" :rows="3" maxlength="300" />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="rejectModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="rejectModal.saving" @click="submitReject">确认退回</NButton>
        </div>
      </template>
    </NModal>

    <!-- 分办 -->
    <NModal v-model:show="assignModal.show" preset="card" title="重新分办工单" style="width: 560px">
      <div class="form-grid">
        <div class="f-row">
          <label>承办部门</label>
          <NInput v-model:value="assignModal.dept" size="small" placeholder="承办部门" />
        </div>
        <div class="f-row">
          <label>
            承办人
            <i>*</i>
          </label>
          <NInput v-model:value="assignModal.handler" size="small" placeholder="承办人姓名" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="assignModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="assignModal.saving" @click="submitAssign">确认分办</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.secrecy-bar {
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  font-size: 12px;
  color: var(--pv-text-2);
}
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
  margin-bottom: 12px;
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
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.cell-sub) {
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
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
