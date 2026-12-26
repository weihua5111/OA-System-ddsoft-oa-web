<script setup lang="ts">
// 20261115-mavis：供应商投标中心（待办、可投标标段、我的报名、我的保证金、我的投标与澄清事项）。
// 依赖：demo/procurement-portal.ts（supplierTodos / openLotsFor / supplierRegistrations / supplierDeposits / supplierBids）、demo/identity.ts（currentIdentity / identitiesOf）、demo/procurement.ts（状态字典）；被依赖：路由 /procurement/workbench/bid。
// 约束：只展示本主体数据与预算区间，不出现其他投标人报价、限价与废标原因；状态一律映射中文。
import { type ComponentPublicInstance, computed, h } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  openLotsFor,
  supplierBids,
  supplierDeposits,
  supplierRegistrations,
  supplierTodos
} from '../../demo/procurement-portal';
import type {
  OpenLotView,
  SupplierBidView,
  SupplierDepositView,
  SupplierRegistrationView
} from '../../demo/procurement-portal';
import { currentIdentity, identitiesOf } from '../../demo/identity';
import {
  bidStatusLabel,
  depositMethodLabel,
  depositStatusLabel,
  registrationStatusLabel
} from '../../demo/procurement';
import PqSiteShell from '../components/PqSiteShell.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from '../../components/useFitPageSize';

defineOptions({ name: 'PqSiteWorkbenchBid' });

type TagType = 'default' | 'info' | 'success' | 'warning' | 'error';

const router = useRouter();

const partyId = computed(() => identitiesOf(currentIdentity.value)[0]?.partyId ?? '');

const todos = computed(() => supplierTodos(partyId.value));
const lots = computed(() => openLotsFor(partyId.value));
const registrations = computed(() => supplierRegistrations(partyId.value));
const deposits = computed(() => supplierDeposits(partyId.value));
const bids = computed(() => supplierBids(partyId.value));
// 20261226-chenweihua：四张表每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableARaw, pagination: paginationA } = useFitPageSize({
  fallback: 10,
  count: () => lots.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableA = (el: Element | ComponentPublicInstance | null): void => {
  setTableARaw(el as unknown as Parameters<typeof setTableARaw>[0]);
};
const { setTable: setTableBRaw, pagination: paginationB } = useFitPageSize({
  fallback: 10,
  count: () => registrations.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableB = (el: Element | ComponentPublicInstance | null): void => {
  setTableBRaw(el as unknown as Parameters<typeof setTableBRaw>[0]);
};
const { setTable: setTableCRaw, pagination: paginationC } = useFitPageSize({
  fallback: 10,
  count: () => deposits.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableC = (el: Element | ComponentPublicInstance | null): void => {
  setTableCRaw(el as unknown as Parameters<typeof setTableCRaw>[0]);
};
const { setTable: setTableDRaw, pagination: paginationD } = useFitPageSize({
  fallback: 10,
  count: () => bids.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableD = (el: Element | ComponentPublicInstance | null): void => {
  setTableDRaw(el as unknown as Parameters<typeof setTableDRaw>[0]);
};

/** 未答复的澄清事项 */
const clarifications = computed(() =>
  bids.value.flatMap(b =>
    b.clarifications
      .filter(c => !c.answer)
      .map(c => ({ bidId: b.bidId, projectName: b.projectName, lotTitle: b.lotTitle, ...c }))
  )
);

function fmtDate(value?: string): string {
  return value ? value.slice(0, 10) : '—';
}

function registrationTag(status: string): TagType {
  if (status === 'qualified') return 'success';
  if (status === 'rejected') return 'error';
  if (status === 'qualifying') return 'warning';
  return 'info';
}

function depositTag(status: string): TagType {
  if (status === 'verified') return 'success';
  if (status === 'forfeited') return 'error';
  if (status === 'paid') return 'warning';
  return 'default';
}

function bidTag(status: string): TagType {
  if (status === 'submitted' || status === 'opened') return 'success';
  if (status === 'disqualified' || status === 'rejected') return 'error';
  if (status === 'withdrawn') return 'warning';
  return 'info';
}

function goApply(lotId: string): void {
  router.push(`/procurement/apply/${lotId}`);
}

function lotRowKey(row: OpenLotView): string {
  return row.lotId;
}

const lotColumns = computed<DataTableColumns<OpenLotView>>(() => [
  { title: '项目', key: 'projectName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '标段', key: 'lotTitle', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '品类', key: 'categoryName', minWidth: 100 },
  { title: '预算区间', key: 'budgetHint', minWidth: 132 },
  { title: '报名截止', key: 'registerDeadline', minWidth: 120, render: row => fmtDate(row.registerDeadline) },
  { title: '投标截止', key: 'bidDeadline', minWidth: 120, render: row => fmtDate(row.bidDeadline) },
  {
    title: '报名状态',
    key: 'registered',
    minWidth: 132,
    render: row => {
      if (row.registered) return h(NTag, { size: 'small', type: 'info', bordered: false }, () => '已报名');
      if (!row.eligible) {
        return h(NTag, { size: 'small', type: 'warning', bordered: false }, () => row.ineligibleReason || '不可报名');
      }
      return h(NTag, { size: 'small', type: 'success', bordered: false }, () => '可报名');
    }
  },
  {
    title: '操作',
    key: 'actions',
    minWidth: 132,
    fixed: 'right',
    render: row => {
      if (row.registered) {
        return h(NButton, { size: 'small', tertiary: true, onClick: () => goApply(row.lotId) }, () => '报名与投标');
      }
      return h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          tertiary: true,
          disabled: !row.eligible,
          onClick: () => goApply(row.lotId)
        },
        () => '去报名'
      );
    }
  }
]);

const registrationColumns = computed<DataTableColumns<SupplierRegistrationView>>(() => [
  { title: '项目', key: 'projectName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '标段', key: 'lotTitle', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '报名时间', key: 'appliedAt', minWidth: 120, render: row => fmtDate(row.appliedAt) },
  { title: '报名方式', key: 'channel', minWidth: 100 },
  {
    title: '报名状态',
    key: 'status',
    minWidth: 120,
    render: row =>
      h(
        NTag,
        { size: 'small', type: registrationTag(row.status), bordered: false },
        () => registrationStatusLabel[row.status as keyof typeof registrationStatusLabel] || row.status
      )
  },
  {
    title: '保证金',
    key: 'depositStatus',
    minWidth: 120,
    render: row =>
      h(
        NTag,
        { size: 'small', type: depositTag(row.depositStatus), bordered: false },
        () => depositStatusLabel[row.depositStatus as keyof typeof depositStatusLabel] || row.depositStatus
      )
  }
]);

const depositColumns = computed<DataTableColumns<SupplierDepositView>>(() => [
  { title: '保证金编号', key: 'depositId', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '项目', key: 'projectName', minWidth: 160, ellipsis: { tooltip: true } },
  {
    title: '缴款方式',
    key: 'method',
    minWidth: 110,
    render: row => depositMethodLabel[row.method as keyof typeof depositMethodLabel] || row.method
  },
  { title: '金额', key: 'amount', minWidth: 110, render: row => `${row.amount.toFixed(2)} 万元` },
  {
    title: '状态',
    key: 'status',
    minWidth: 110,
    render: row =>
      h(
        NTag,
        { size: 'small', type: depositTag(row.status), bordered: false },
        () => depositStatusLabel[row.status as keyof typeof depositStatusLabel] || row.status
      )
  },
  { title: '缴纳时间', key: 'paidAt', minWidth: 120, render: row => fmtDate(row.paidAt) },
  { title: '退还期限', key: 'refundDueAt', minWidth: 120, render: row => fmtDate(row.refundDueAt) }
]);

const bidColumns = computed<DataTableColumns<SupplierBidView>>(() => [
  { title: '项目', key: 'projectName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '标段', key: 'lotTitle', minWidth: 132, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    minWidth: 110,
    render: row =>
      h(
        NTag,
        { size: 'small', type: bidTag(row.status), bordered: false },
        () => bidStatusLabel[row.status as keyof typeof bidStatusLabel] || row.status
      )
  },
  { title: '版本', key: 'version', minWidth: 80 },
  { title: '递交时间', key: 'submittedAt', minWidth: 120, render: row => fmtDate(row.submittedAt) },
  { title: '技术标', key: 'techFile', minWidth: 132, ellipsis: { tooltip: true } },
  { title: '澄清轮次', key: 'clarifications', minWidth: 100, render: row => `${row.clarifications.length} 轮` }
]);
</script>

<template>
  <PqSiteShell>
    <div class="page">
      <header class="head">
        <h1>投标中心</h1>
        <p>报名、保证金与投标文件在同一个工作台办理，标段信息以采购公告为准</p>
      </header>

      <section class="panel">
        <div class="panel-head">
          <h2>我的待办</h2>
          <span class="count">{{ todos.length }} 项</span>
        </div>
        <div v-if="todos.length" class="todo-list">
          <div v-for="t in todos" :key="t.id" class="todo">
            <div class="todo-main">
              <span class="todo-title">{{ t.title }}</span>
              <span class="todo-meta">截止 {{ fmtDate(t.dueAt) }}</span>
            </div>
            <NButton size="small" type="primary" tertiary @click="router.push(t.link)">去处理</NButton>
          </div>
        </div>
        <NEmpty v-else description="没有待处理的投标事项" class="empty" />
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>可投标标段</h2>
          <span class="count">预算以区间提示，限价不在对外页面披露</span>
        </div>
        <NDataTable
          :ref="setTableA"
          :columns="lotColumns"
          :data="lots"
          :row-key="lotRowKey"
          :bordered="false"
          size="small"
          :max-height="560"
          :pagination="paginationA"
        >
          <template #empty>
            <NEmpty description="暂无可参与的标段" />
          </template>
        </NDataTable>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>我的报名</h2>
        </div>
        <NDataTable
          :ref="setTableB"
          :columns="registrationColumns"
          :data="registrations"
          :row-key="(row: SupplierRegistrationView) => row.registrationId"
          :bordered="false"
          size="small"
          :max-height="560"
          :pagination="paginationB"
        >
          <template #empty>
            <NEmpty description="暂无报名记录" />
          </template>
        </NDataTable>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>我的保证金</h2>
        </div>
        <NDataTable
          :ref="setTableC"
          :columns="depositColumns"
          :data="deposits"
          :row-key="(row: SupplierDepositView) => row.depositId"
          :bordered="false"
          size="small"
          :max-height="560"
          :pagination="paginationC"
        >
          <template #empty>
            <NEmpty description="暂无保证金记录" />
          </template>
        </NDataTable>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>我的投标</h2>
        </div>
        <NDataTable
          :ref="setTableD"
          :columns="bidColumns"
          :data="bids"
          :row-key="(row: SupplierBidView) => row.bidId"
          :bordered="false"
          size="small"
          :max-height="560"
          :pagination="paginationD"
        >
          <template #empty>
            <NEmpty description="暂无投标记录" />
          </template>
        </NDataTable>
      </section>

      <section class="panel">
        <div class="panel-head">
          <h2>待答复澄清</h2>
          <span class="count">{{ clarifications.length }} 项</span>
        </div>
        <div v-if="clarifications.length" class="clar-list">
          <div v-for="c in clarifications" :key="`${c.bidId}-${c.round}`" class="clar">
            <div class="clar-main">
              <span class="clar-title">{{ c.question }}</span>
              <span class="clar-meta">{{ c.projectName }} · {{ c.lotTitle }} · 第 {{ c.round }} 轮</span>
            </div>
            <NTag size="small" :bordered="false" type="warning">截止 {{ fmtDate(c.deadline) }}</NTag>
          </div>
        </div>
        <NEmpty v-else description="暂无待答复澄清" class="empty" />
      </section>
    </div>
  </PqSiteShell>
</template>

<style scoped>
.page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 20261115-chenweihua：页头标题与说明改一行显示（基线对齐），窄屏放不下时整段换行 */
.head {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.head h1 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--pv-text);
}
.head p {
  margin: 0;
  font-size: 13px;
  color: var(--pv-muted);
}
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 10px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.count {
  font-size: 12px;
  color: var(--pv-muted);
}
.todo-list {
  display: flex;
  flex-direction: column;
}
.todo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.todo:last-child {
  border-bottom: 0;
}
.todo-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.todo-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.todo-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-faint);
}
.clar-list {
  display: flex;
  flex-direction: column;
}
.clar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.clar:last-child {
  border-bottom: 0;
}
.clar-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.clar-title {
  font-size: 13px;
  color: var(--pv-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.clar-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--pv-faint);
}
.empty {
  padding: 24px 0;
}
</style>
