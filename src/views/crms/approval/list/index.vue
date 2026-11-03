<script setup lang="ts">
/**
 * 审批管理（九类审批单列表）
 *
 * 20261029-chenweihua：
 * 原型里九张审批列表页（请假 / 出差 / 借款 / 请示 / 拜访 / 回款 / 退款 / 报销 / 订单）
 * 是**同一套版式、九套列** —— 工具栏、筛选行、底栏完全一样，只有表格的列不同。
 * 所以这里做成一个页面 + URL 上的 bizType 切换，而不是九个路由页。
 *
 * <p><b>行内只有「详情」</b>：原型的审批列表行内就一个「详情」，
 * 审批通过 / 审批否决 / 驳回审批 三个动作在**详情页**上（原型《请假申请详情 (待审批)》）。
 *
 * <p><b>没有「添加」按钮</b>：审批单是由各业务单据发起审批时自动生成的，
 * 审批列表页不提供新建入口 —— 原型里也没有。
 *
 * 20261103-chenweihua（BP-03）：
 * ① 九张原型审批页各自是一张**独立页面**，所以这里按 `route.meta.bizType` 定位类型：
 *    独立页进来就锁定一种类型、不显示页签；`/crms/approval/list` 保留成
 *    「全部类型」的合并入口（老链接还能打开），菜单里放的是九张独立页。
 * ② 「详情」改成**跳页面**（原型就是跳页面）：
 *    办公五类跳申请单详情页，回款/退款/报销/订单跳各自的业务单据详情页。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { crmApprovalApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmApprovalFilterBar from '@/views/crms/components/CrmApprovalFilterBar.vue';
import {
  createEmptyApprovalFilters,
  formatFilterDate,
  getApprovalFilterRange,
  getApprovalFilterText
} from '@/views/crms/components/approval-filters';
import type { CrmApprovalFilterDef } from '@/views/crms/components/approval-filters';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import { CRM_APPROVAL_LIST_META, getApprovalListMeta } from '@/views/crms/approval/list/approvalMeta';
import { buildApprovalColumns } from '@/views/crms/approval/list/approvalColumns';
import { APPROVAL_PERMS } from '@/views/crms/approval/perms';
import { crmScrollX } from '@/views/crms/utils/column';
import type { CrmApproval } from '@/types/api/crms';

defineOptions({ name: 'CrmApprovalList' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const store = useCrmStore();
const { hasAuth } = useAuth();
const userOptions = useCrmUserOptions();

const rows = ref<CrmApproval[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref(createEmptyApprovalFilters());

/**
 * 当前审批单类型。
 *
 * 20261103-chenweihua（BP-03）：独立页由路由自带类型（meta.bizType），
 * 合并页由 URL 上的 query.bizType 决定 —— 解析顺序：meta → query。
 */
const bizType = ref(resolveBizType(route.meta.bizType ?? route.query.bizType));

/** 是否是独立页（原型九张审批页各一张）：独立页不显示页签 */
const isStandalone = computed(() => Boolean(route.meta.bizType));

const meta = computed(() => getApprovalListMeta(bizType.value));

function resolveBizType(raw: unknown): string {
  const value = typeof raw === 'string' ? raw : '';
  const found = CRM_APPROVAL_LIST_META.find(item => item.bizType === value);
  return found ? found.bizType : 'order';
}

/** 审批类型筛选项（文案用审批列表页的那一套） */
const statusOptions = [
  { label: '等待审批', value: 'approving' },
  { label: '审批通过', value: 'approved' },
  { label: '审批否决', value: 'rejected' },
  { label: '驳回审批', value: 'returned' },
  { label: '已撤销', value: 'revoked' }
];

/** 列头筛选项：审批类型 / 提交时间 / 审批时间 / 提交人员 */
const filterFields = computed<CrmApprovalFilterDef[]>(() => [
  { key: 'status', label: '审批类型', control: 'select', options: statusOptions },
  { key: 'applyTimeRange', label: '提交时间', control: 'dateRange' },
  { key: 'approveTimeRange', label: '审批时间', control: 'dateRange' },
  { key: 'applicantId', label: '提交人员', control: 'person' }
]);

const personOptions = computed(() => userOptions.options.value.map(item => ({ label: item.label, value: item.value })));

/** 部门 id → 部门名：审批单只存了 deptId，部门名要从人员目录反查 */
const deptNames = computed<Record<string, string>>(() => {
  const map: Record<string, string> = {};
  userOptions.options.value.forEach(item => {
    if (item.deptId && item.deptName) map[item.deptId] = item.deptName;
  });
  return map;
});

/** 提交时间区间（服务端按申请时间过滤） */
const applyTimeStart = computed(() => {
  const range = getApprovalFilterRange(filters.value, 'applyTimeRange');
  return range ? formatFilterDate(range[0]) : '';
});

const applyTimeEnd = computed(() => {
  const range = getApprovalFilterRange(filters.value, 'applyTimeRange');
  return range ? formatFilterDate(range[1]) : '';
});

/** 审批时间区间（服务端按审批时间过滤，BP-03 补的筛选位） */
const approveTimeStart = computed(() => {
  const range = getApprovalFilterRange(filters.value, 'approveTimeRange');
  return range ? formatFilterDate(range[0]) : '';
});

const approveTimeEnd = computed(() => {
  const range = getApprovalFilterRange(filters.value, 'approveTimeRange');
  return range ? formatFilterDate(range[1]) : '';
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmApprovalApi.page({
      pageNum: page.value,
      pageSize: pageSize.value,
      keyword: filters.value.keyword.trim() || undefined,
      bizType: meta.value.bizType,
      status: (getApprovalFilterText(filters.value, 'status') || undefined) as CrmApproval['status'] | undefined,
      applicantId: getApprovalFilterText(filters.value, 'applicantId') || undefined,
      dateStart: applyTimeStart.value || undefined,
      dateEnd: applyTimeEnd.value || undefined,
      approveDateStart: approveTimeStart.value || undefined,
      approveDateEnd: approveTimeEnd.value || undefined
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261029-chenweihua：请求层已把失败冒到全局提示；这里保留原列表，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createEmptyApprovalFilters();
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 切审批单类型：改 URL + 重新取数（只有合并页有页签） */
function handleBizTypeChange(value: string | number | boolean): void {
  const next = resolveBizType(String(value));
  bizType.value = next;
  filters.value = createEmptyApprovalFilters();
  page.value = 1;
  router.replace({ path: '/crms/approval/list', query: { bizType: next } }).catch(() => undefined);
  loadData().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/* ---------------- 详情 ---------------- */

/** 业务单据类型的审批，详情在各自的单据详情页里（原型就是这么跳的） */
const BIZ_DETAIL_PATH: Record<string, string> = {
  payment: '/crms/finance/payment/detail',
  refund: '/crms/finance/refund/detail',
  reimbursement: '/crms/finance/reimbursement/detail',
  order: '/crms/order/detail'
};

/**
 * 打开详情。
 *
 * 20261103-chenweihua（BP-03）：办公五类跳申请单详情独立页，
 * 四类业务单据跳各自的单据详情页 —— 原型的审批页行内「详情」都是跳页，不是弹窗。
 */
function openDetail(row: CrmApproval): void {
  if (!hasAuth(APPROVAL_PERMS.query.code)) {
    message.warning('没有查看审批单的权限');
    return;
  }
  const applyKind = meta.value.applyKind;
  if (applyKind) {
    router.push({ path: `/crms/request/detail/${applyKind}`, query: { id: row.id } }).catch(() => undefined);
    return;
  }
  const path = BIZ_DETAIL_PATH[meta.value.bizType];
  if (!path || !row.bizId) {
    // 20261103-chenweihua：没有关联单据就如实说明，不给一个打不开的详情页。
    message.warning('这张审批单没有关联业务单据，无法查看详情');
    return;
  }
  router.push({ path, query: { id: row.bizId } }).catch(() => undefined);
}

const columns = computed(() =>
  buildApprovalColumns(
    meta.value,
    {
      onDetail: row => openDetail(row)
    },
    deptNames.value
  )
);

const rowKey = (row: CrmApproval): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

/**
 * 路由变了就换类型重取数。
 *
 * 20261103-chenweihua（BP-03）：独立页之间切换（/crms/approval/leave → /crms/approval/travel）
 * 复用的是同一个组件实例，meta 会变 —— 只盯 query 会在换页时留下上一页的数据。
 */
watch(
  () => `${route.meta.bizType ?? ''}|${route.query.bizType ?? ''}`,
  () => {
    const next = resolveBizType(route.meta.bizType ?? route.query.bizType);
    if (next === bizType.value) return;
    bizType.value = next;
    filters.value = createEmptyApprovalFilters();
    page.value = 1;
    loadData().catch(() => undefined);
  }
);

onMounted(() => {
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell
    :title="isStandalone ? meta.label : '审批管理'"
    :description="`${meta.label}：单据提交审批后的待办与已办记录。`"
  >
    <NTabs
      v-if="!isStandalone"
      :value="bizType"
      type="line"
      class="crm-approval-list__tabs"
      @update:value="handleBizTypeChange"
    >
      <NTabPane v-for="item in CRM_APPROVAL_LIST_META" :key="item.bizType" :name="item.bizType">
        <template #tab>{{ item.label }}</template>
      </NTabPane>
    </NTabs>

    <CrmApprovalFilterBar
      :filters="filters"
      :fields="filterFields"
      :person-options="personOptions"
      :loading="loading"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <CrmListToolbar
      module="approval"
      list="approval"
      :show-add="false"
      :show-import="false"
      :show-column-setting="false"
      :show-batch-edit="false"
      :show-follow-mode="false"
    >
      <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
    </CrmListToolbar>

    <NDataTable
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
      remote
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    />

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :selected-count="checkedRowKeys.length"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @select-all="handleSelectAll"
      @invert="handleInvert"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-approval-list__tabs {
  margin-bottom: 12px;
}
</style>
