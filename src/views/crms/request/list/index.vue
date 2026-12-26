<script setup lang="ts">
/**
 * 办工申请（请假 / 出差 / 借款 / 请示 / 拜访 五类申请单）
 *
 * 20261029-chenweihua：
 * 原型《请假申请》《出差申请》《借款申请》《工作请示》《客户拜访》是同一个页面的五个页签 ——
 * 同一个 URL、同一套工具栏，只有列和筛选项随页签变。所以这里做成一个页面 + 五个页签，
 * 而不是五个路由页。
 *
 * <p><b>列</b>：每页签的列都不一样（请假有「请假天数」、借款有「关联业务」、
 * 请示有「紧急状态」…），列定义统一放在 approval-fields.ts。
 *
 * <p><b>筛选项</b>：提交时间 / 该类型专属项 / 提交人员 / 审批状态，
 * 其中「提交时间」与「类型专属项」后端分页查询没有对应入参，只对当前页生效，
 * 页面顶部如实说明。
 *
 * <p><b>数据来源</b>：后端只有一张审批单表，五类申请共用，靠 bizType 区分；
 * 专有字段放在 form_data(jsonb) 里，键名由 approval-fields.ts 定死。
 *
 * 20261103-chenweihua（BP-03）：
 * ① 五张原型申请单页各自是一张独立页面（面包屑是「一级分类 › 请假申请」），
 *    所以这里按 `route.meta.applyKind` 定位类型：独立页进来就锁定一种类型、
 *    不显示页签；`/crms/request/list` 保留成「全部类型」的合并入口（老链接还能打开），
 *    菜单里放的是五张独立页。
 * ② 「详情」改成跳申请单详情独立页 —— 原型的详情是整页，不是弹窗。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDropdown, useDialog, useMessage } from 'naive-ui';
import { crmApprovalApi, revokeCrmApproval } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmApprovalFilterBar from '@/views/crms/components/CrmApprovalFilterBar.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import { CRM_APPLY_KIND_META, getApplyKindMeta } from '@/views/crms/components/approval-fields';
import {
  createEmptyApprovalFilters,
  formatFilterDate,
  getApprovalFilterRange,
  getApprovalFilterText
} from '@/views/crms/components/approval-filters';
import type { CrmApprovalFilterDef } from '@/views/crms/components/approval-filters';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import { REQUEST_PERMS } from '@/views/crms/request/perms';
import type { CrmApplyKind } from '@/views/crms/components/approval-fields';
import type { CrmSortField, CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import { crmScrollX } from '@/views/crms/utils/column';
import type { CrmApproval, CrmApprovalCmd } from '@/types/api/crms';
import RequestCreateModal from './components/RequestCreateModal.vue';
import { buildRequestColumns } from './requestColumns';

defineOptions({ name: 'CrmRequestList' });

const route = useRoute();
const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const authStore = useAuthStore();
const { hasAuth } = useAuth();
const userOptions = useCrmUserOptions();

const rows = ref<CrmApproval[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref(createEmptyApprovalFilters());
/** 排序状态：BP-03 起排序交给服务端（申请单专有列已提升成真实列） */
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

/**
 * 当前页签 / 当前申请类型。
 *
 * 20261103-chenweihua（BP-03）：独立页由路由自带类型（meta.applyKind），
 * 合并页由 URL 上的 query.applyType 决定 —— 解析顺序：meta → query。
 */
const activeKind = ref<CrmApplyKind>(resolveKind(route.meta.applyKind ?? route.query.applyType));

/** 是否是独立页（原型五张申请单页各一张）：独立页不显示页签 */
const isStandalone = computed(() => Boolean(route.meta.applyKind));

const meta = computed(() => getApplyKindMeta(activeKind.value));

/** 可排序字段：随申请类型变化（原型每一列表头都能排序） */
const REQUEST_SORT_FIELDS = computed<CrmSortField[]>(() => meta.value.sortFields);

function resolveKind(raw: unknown): CrmApplyKind {
  const value = typeof raw === 'string' ? raw : '';
  const found = CRM_APPLY_KIND_META.find(item => item.kind === value);
  return found ? found.kind : 'leave';
}

/** 审批状态筛选项 */
const statusOptions = [
  { label: '待审批', value: 'approving' },
  { label: '已通过', value: 'approved' },
  { label: '被否决', value: 'rejected' },
  { label: '被驳回', value: 'returned' },
  { label: '已撤销', value: 'revoked' }
];

/** 「更多操作」里展开出来的列筛选项（key） */
const expandedFilters = ref<string[]>([]);

/** 列头筛选项：提交时间 + 类型专属项 + 提交人员 + 审批状态 */
const filterFields = computed<CrmApprovalFilterDef[]>(() => [
  { key: 'applyTimeRange', label: '提交时间', control: 'dateRange' },
  ...meta.value.extraFilters,
  ...meta.value.moreFilters.filter(item => expandedFilters.value.includes(item.key)),
  { key: 'applicantId', label: '提交人员', control: 'person' },
  { key: 'status', label: '审批状态', control: 'select', options: statusOptions }
]);

const personOptions = computed(() => userOptions.options.value.map(item => ({ label: item.label, value: item.value })));

/**
 * 类型专属筛选 → 服务端入参。
 *
 * 20261103-chenweihua（BP-03）：申请单专有字段已提升成真实列，
 * 这些筛选位在服务端能真筛 —— 此前只能把当前这一页拉回来在浏览器内存里过滤，
 * 分页一多就漏数据（页面上写着「只对已加载的这一页生效」）。
 */
function applyKindFilterParams(): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  const defs = [...meta.value.extraFilters, ...meta.value.moreFilters];
  defs.forEach(item => {
    const value = getApprovalFilterText(filters.value, item.key);
    if (!value) return;
    if (item.key === 'leaveDays' || item.key === 'travelDays') {
      const days = Number(value);
      if (Number.isFinite(days)) params[item.key] = days;
      return;
    }
    params[item.key] = value;
  });
  return params;
}

/** 提交时间区间（服务端按申请时间过滤） */
const applyTimeStart = computed(() => {
  const range = getApprovalFilterRange(filters.value, 'applyTimeRange');
  return range ? formatFilterDate(range[0]) : '';
});

const applyTimeEnd = computed(() => {
  const range = getApprovalFilterRange(filters.value, 'applyTimeRange');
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
      orderBy: sortState.value.field || undefined,
      orderDirection: sortState.value.order,
      ...applyKindFilterParams()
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

/** 切页签：同时改 URL，改完重新取数（只有合并页有页签） */
function handleTabChange(key: string): void {
  const kind = resolveKind(key);
  activeKind.value = kind;
  filters.value = createEmptyApprovalFilters();
  expandedFilters.value = [];
  page.value = 1;
  router.replace({ path: '/crms/request/list', query: { applyType: kind } }).catch(() => undefined);
  loadData().catch(() => undefined);
}

/* 弹窗 */

const createShow = ref(false);
const submitting = ref(false);
/** 批量导入面板 */
const importShow = ref(false);

/** 提交新建申请 */
async function handleCreate(payload: CrmApprovalCmd): Promise<void> {
  submitting.value = true;
  try {
    await crmApprovalApi.create({
      ...payload,
      applicantId:
        authStore.userInfo.user?.userId != null ? String(authStore.userInfo.user.userId) : undefined,
      applicantName: authStore.userInfo.user?.nickName ?? authStore.userInfo.user?.userName
    });
    message.success('申请已提交');
    createShow.value = false;
    store.bump();
  } catch {
    // 20261029-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

/**
 * 打开详情：跳申请单详情独立页。
 *
 * 20261103-chenweihua（BP-03）：原型《请假申请详情 (待审批)》等十张详情页都是整页版式，
 * 不是弹窗 —— 这里跳独立页，弹窗版式随之撤下。
 */
function openDetail(row: CrmApproval): void {
  router.push({ path: `/crms/request/detail/${activeKind.value}`, query: { id: row.id } }).catch(() => undefined);
}

function handleRemove(row: CrmApproval): void {
  if (!hasAuth(REQUEST_PERMS.remove.code)) {
    message.warning('没有删除申请单的权限');
    return;
  }
  dialog.warning({
    title: '删除申请',
    content: '确认删除这条申请？删除后不可恢复。',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await revokeCrmApproval(row.id);
        message.success('申请已撤销');
        checkedRowKeys.value = [];
        store.bump();
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
      }
    }
  });
}

/**
 * 工具栏「导入」：打开共享的批量导入向导。
 *
 * 20261102-chenweihua（BP-06）：向导四步（上传 → 预览 → 入库 → 导入记录）全走真实接口；
 * 该域支不支持导入由后端声明（`GET /crm/import/modules`）——
 * 未接入的域「导入」按钮是禁用态并写清原因，不给点了没反应的死入口。
 */
function handleImport(): void {
  importShow.value = true;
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

const columns = computed(() =>
  buildRequestColumns(meta.value, {
    onDetail: row => openDetail(row),
    onRemove: row => handleRemove(row)
  })
);

/** 「更多操作」下拉：把收起来的列筛选项放出来（已展开的打勾） */
const moreFilterOptions = computed(() =>
  meta.value.moreFilters.map(item => ({
    label: expandedFilters.value.includes(item.key) ? `${item.label} ✓` : item.label,
    key: item.key,
    props: { class: 'crm-request__more-filter' }
  }))
);

/**
 * 「更多操作」下拉：把收起来的列筛选项展开到筛选行。
 *
 * 20261103-chenweihua（BP-03）：展开而不是直接塞一个值 ——
 * 这些筛选项里有文本型的（请假天数 / 请假原因 / 出差天数 / 出差原因 /
 * 请示内容 / 拜访客户），菜单里点一下没法填值，得在筛选行里输入。
 */
function handleMoreFilter(key: string): void {
  expandedFilters.value = expandedFilters.value.includes(key)
    ? expandedFilters.value.filter(item => item !== key)
    : [...expandedFilters.value, key];
}

const rowKey = (row: CrmApproval): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

/**
 * 排序状态变了就回服务端重查。
 *
 * 20261103-chenweihua（BP-03）：申请单专有列提升成真实列后排序可以交给服务端 ——
 * 页内重排只对当前一页有效，翻页后顺序就乱了。
 */
watch(
  () => `${sortState.value.field}|${sortState.value.order}`,
  () => loadData().catch(() => undefined)
);

/**
 * 路由变了就换类型重取数。
 *
 * 20261103-chenweihua（BP-03）：独立页之间切换（/crms/request/leave → /crms/request/travel）
 * 复用的是同一个组件实例，meta 会变 —— 只盯 query 会在换页时留下上一页的数据。
 */
watch(
  () => `${route.meta.applyKind ?? ''}|${route.query.applyType ?? ''}`,
  () => {
    const kind = resolveKind(route.meta.applyKind ?? route.query.applyType);
    if (kind === activeKind.value) return;
    activeKind.value = kind;
    filters.value = createEmptyApprovalFilters();
    expandedFilters.value = [];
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
    :title="isStandalone ? meta.label : '办工申请'"
    :description="isStandalone ? `${meta.label}的申请与审批。` : '请假、出差、借款、请示、拜访五类办公事务的申请与审批'"
  >
    <NTabs
      v-if="!isStandalone"
      :value="activeKind"
      type="line"
      class="crm-request__tabs"
      @update:value="handleTabChange"
    >
      <NTabPane v-for="item in CRM_APPLY_KIND_META" :key="item.kind" :name="item.kind">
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
    >
      <template #extra>
        <NDropdown
          v-if="moreFilterOptions.length"
          :options="moreFilterOptions"
          trigger="click"
          @select="key => handleMoreFilter(String(key))"
        >
          <NButton>更多操作 ▾</NButton>
        </NDropdown>
      </template>
    </CrmApprovalFilterBar>

    <CrmListToolbar
      module="approval"
      list="request"
      :sort-state="sortState"
      :sort-fields="REQUEST_SORT_FIELDS"
      :show-column-setting="false"
      :show-batch-edit="false"
      :show-follow-mode="false"
      :show-add="hasAuth(REQUEST_PERMS.add.code)"
      @update:sort-state="v => (sortState = v)"
      @add="createShow = true"
      @import="handleImport"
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

    <RequestCreateModal
      :show="createShow"
      :kind="activeKind"
      :submitting="submitting"
      :person-options="personOptions"
      @update:show="v => (createShow = v)"
      @submit="payload => handleCreate(payload)"
    />

    <CrmImportWizard :show="importShow" module="approval" @update:show="v => (importShow = v)" @imported="loadData" />
  </CrmPageShell>
</template>

<style scoped>
.crm-request__tabs {
  margin-bottom: 12px;
}
</style>
