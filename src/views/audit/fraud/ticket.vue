<script setup lang="ts">
// 20261225-chenweihua：FE-W07-05 举报办理工作台。
// 统计卡（待受理/初核/立案/调查中/已办结/超期）+ 状态/分类/紧急度筛选 + 分页列表；
// 受理、退回、分办为内存操作，详情跳转举报件详情页。数据出口：fraudCoreApi.ticket。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import PanelCard from '../components/PanelCard.vue';
import { fraudCoreApi } from '../api/fraud-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C07';
import type { FraudTicket, TicketStatus, TicketUrgency } from '../demo/ext/fraud-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'FraudTicket' });

// B 批：工单台账内存态编辑/删除宿主（列 render 先于下方定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);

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

// B 批：工单基础信息内存态编辑字段（受理/分办/推进/退回仍走既有流转）
const gapBFields: GapBField[] = [
  { key: 'code', label: '工单编号', required: true },
  { key: 'category', label: '举报分类', required: true },
  { key: 'targetName', label: '举报对象', required: true },
  { key: 'targetUnit', label: '事发单位' },
  { key: 'handler', label: '承办人' },
  { key: 'dept', label: '承办部门' },
  { key: 'deadline', label: '办理时限', placeholder: 'YYYY-MM-DD' },
  {
    key: 'urgency',
    label: '紧急度',
    type: 'select',
    options: URGENCY_OPTIONS
  },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: STATUS_OPTIONS
  },
  { key: 'matter', label: '举报事项', type: 'textarea', span: 2 }
];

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

// ---------------- C07：阶段推进 / 导出 ----------------

const ADVANCE_LABEL: Partial<Record<TicketStatus, string>> = {
  ACCEPTED: '转初核',
  INITIAL: '立案',
  FILED: '转调查',
  INVESTIGATING: '提交反馈',
  FEEDBACK: '办结'
};

async function advanceTicket(t: FraudTicket): Promise<void> {
  try {
    const next = await fraudCoreApi.ticket.advance(t.id);
    toastOk(`工单已推进至「${STATUS_MAP[next].label}」，流转记录已追加`);
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  }
}

async function exportTickets(): Promise<void> {
  try {
    const page = await fraudCoreApi.ticket.page({
      status: query.status,
      category: query.category,
      urgency: query.urgency,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选条件下没有可导出的工单');
      return;
    }
    downloadCsv(
      `举报工单台账_${fileStamp()}.csv`,
      [
        '工单编号',
        '查询码',
        '举报分类',
        '被举报对象',
        '事发单位',
        '举报事项',
        '紧急度',
        '状态',
        '承办人',
        '承办部门',
        '受理日期',
        '办理时限',
        '是否超期',
        '调查结论',
        '反馈意见'
      ],
      page.rows.map(t => [
        t.code,
        t.queryCode,
        t.category,
        t.targetName,
        t.targetUnit,
        t.matter,
        URGENCY_MAP[t.urgency].label,
        STATUS_MAP[t.status].label,
        t.handler,
        t.dept,
        t.acceptDate,
        t.deadline,
        t.overdue ? '是' : '否',
        t.conclusion,
        t.feedback
      ])
    );
    toastOk(`已导出 ${page.rows.length} 条工单（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 工单表格列 ----------------

const ticketColumns: DataTableColumns<FraudTicket> = [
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
    width: 372,
    fixed: 'right',
    render: (t: FraudTicket) => {
      const terminal = t.status === 'CLOSED' || t.status === 'REJECTED';
      const advanceLabel = ADVANCE_LABEL[t.status];
      const needConclusion = t.status === 'INVESTIGATING' && !t.conclusion.trim();
      let advanceNode = null;
      if (advanceLabel) {
        if (needConclusion) {
          advanceNode = h(
            NButton,
            { text: true, type: 'warning', size: 'tiny', onClick: () => goDetail(t) },
            () => '登记结论'
          );
        } else {
          advanceNode = h(
            NPopconfirm,
            { onPositiveClick: () => advanceTicket(t) },
            {
              trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => advanceLabel),
              default: () => `确认将工单「${t.code}」推进到下一办理环节？流转将写入时间线。`
            }
          );
        }
      }
      return h('div', { class: 'gapb-ops-cell' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => goDetail(t) }, () => '详情'),
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => gapBHost.value?.openEdit(t) },
          () => '编辑'
        ),
        t.status === 'PENDING'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAccept(t) }, () => '受理')
          : null,
        advanceNode,
        !terminal
          ? h(NButton, { text: true, type: 'warning', size: 'tiny', onClick: () => openAssign(t) }, () => '分办')
          : null,
        !terminal
          ? h(NButton, { text: true, type: 'error', size: 'tiny', onClick: () => openReject(t) }, () => '退回')
          : null,
        h(GapBConfirmButton, {
          text: '删除',
          type: 'error',
          size: 'tiny',
          title: `确认从当前页面移除工单「${t.code}」？仅删除前端内存态展示，刷新后恢复；正式举报件须按保密与档案规定办理，不得物理删除。`,
          onConfirm: () => gapBHost.value?.remove(t)
        })
      ]);
    }
  }
];
</script>

<template>
  <AuditPage
    title="举报办理工作台"
    desc="举报线索受理、初核、立案与调查跟踪；举报人信息按保密要求脱敏展示，仅授权角色可见明细"
  >
    <PageAiAdvice page-key="fraud/ticket" />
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
      <NButton size="small" @click="exportTickets">导出 CSV</NButton>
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
          <NEmpty description="当前筛选下暂无举报工单" size="small">
            <template #extra>
              <NButton size="small" type="primary" @click="router.push('/audit/portal/report')">
                前往举报门户登记线索
              </NButton>
            </template>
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

    <!-- B 批：编辑 / 删除工单（内存态，刷新复位；流转仍走既有弹窗） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="rows"
      v-model:total="total"
      :fields="gapBFields"
      id-prefix="FRAUD"
      title="举报工单"
      edit-title="编辑工单基础信息（演示）"
    />
  </AuditPage>
</template>

<style scoped>
.gapb-ops-cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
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
