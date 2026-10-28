<script setup lang="ts">
/**
 * 公海客户 / 垃圾客户（两页共用）
 *
 * 20261027-chenweihua：这两页在原型里几乎是同一张表 ——
 * 筛选行（搜索关键词 / 客户类型 / 客户状态 / 客户星级 / 最后跟进）、
 * 工具栏（导入 / 导出 / 转移客户 / 合并客户 / 批量编辑 / 领取或移入公海 / 发送短信 /
 * 公海规则说明 / 高级筛选 / 全选 / 反选 / 更多操作 / 排序 / 列表）、
 * 列（客户名称 / 客户状态 / 星级 / 首联系人 / 手机号码 / 最后跟进 / 前归属人 / 操作）、
 * 行内（跟进 / 编辑 / 置顶 / 删除）。
 * 差别只有两处：公海能「领取」，垃圾能「移入公海」；公海规则说明的表里客户类型文案也不同。
 * 所以做成一个组件 + 两个入口页（public / trash），避免两页各写一遍再走样。
 *
 * 20261027-chenweihua：「置顶」后端没有对应字段（库里只有 is_key 重点客户），
 * 与客户列表一致，本轮不做，列在已知差距里。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { claimCrmCustomer, crmCustomerApi, moveCrmCustomerToPublic } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import {
  buildCustomerQuery,
  createEmptyCustomerFilters,
  filterCustomerRowsOnCurrentPage,
  hasCurrentPageOnlyFilter
} from '@/views/cmrs/customer/components/customerFilters';
import { CRM_CUSTOMER_SCROLL_X, buildPublicCustomerColumns } from '@/views/cmrs/customer/components/customerColumns';
import CrmCustomerFilterBar from '@/views/cmrs/customer/components/CrmCustomerFilterBar.vue';
import CrmCustomerMergeModal from '@/views/cmrs/customer/components/CrmCustomerMergeModal.vue';
import CrmCustomerTransferModal from '@/views/cmrs/customer/components/CrmCustomerTransferModal.vue';
import CrmPublicRuleModal from '@/views/cmrs/customer/components/CrmPublicRuleModal.vue';
import CrmFollowupFormModal from '@/views/cmrs/followup/components/CrmFollowupFormModal.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/cmrs/utils/list-columns';
import { CUSTOMER_PERMS } from '@/views/cmrs/customer/perms';
import type { CrmCustomer } from '@/types/api/cmrs';

interface Props {
  /** 页面形态：public 公海 / trash 垃圾 */
  mode: 'public' | 'trash';
}

const props = defineProps<Props>();

const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth } = useAuth();

/** 页面标题 */
const title = computed(() => (props.mode === 'public' ? '公海客户' : '垃圾客户'));

/** 页面说明 */
const description = computed(() =>
  props.mode === 'public'
    ? '无人认领的客户都在这里，领取后即归属到自己名下。'
    : '已作废的客户保留在这里，可随时移回公海。'
);

/** 列设置面板用的存储名（公海与垃圾各存一份） */
const poolList = computed(() => (props.mode === 'public' ? 'public' : 'trash'));

const rows = ref<CrmCustomer[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref(createEmptyCustomerFilters());

const transferShow = ref(false);
const transferringCustomer = ref<CrmCustomer | null>(null);
const mergeShow = ref(false);
const ruleShow = ref(false);
const followupShow = ref(false);
const followupTarget = ref<CrmCustomer | null>(null);

/** 筛选栏实例（工具栏「高级筛选」按钮要能打开筛选栏里的高级面板） */
const filterBarRef = ref<InstanceType<typeof CrmCustomerFilterBar> | null>(null);

/** 勾选的客户对象（合并弹窗要按 id 找到具体记录） */
const checkedCustomers = computed(() => rows.value.filter(row => checkedRowKeys.value.includes(row.id)));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const query = buildCustomerQuery(filters.value, store.scope);
    // 20261027-chenweihua：公海按 is_public 过滤是后端已有的条件；
    // 垃圾客户没有对应的标记（库里只有 is_public / is_key / protect_flag），
    // 这一页只能取全量并在页面上写明 —— 假装是垃圾客户列表比不显示更糟。
    if (props.mode === 'public') query.isPublic = true;
    const res = await crmCustomerApi.page(query);
    // 20261027-chenweihua：下次跟进时间 / 首字母 / 归属人员多选后端没有入参，只对当前页过滤
    rows.value = filterCustomerRowsOnCurrentPage(res.rows, filters.value);
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 写操作后刷新 */
function afterWrite(): void {
  store.bump();
  loadData().catch(() => undefined);
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createEmptyCustomerFilters();
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 工具栏「导入」：后端导入流程接口本轮不具备，给出明确说明而不是一个假入口 */
function handleImport(): void {
  message.info('批量导入流程尚未接入，导入记录页可查看历史导入');
}

/** 领取客户（公海）：确认后领取 */
function handleClaim(row: CrmCustomer): void {
  dialog.warning({
    title: '领取客户',
    content: `是否确认领取所选择的客户？领取后若干天未跟进/成交，客户将自动放回公海。`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await claimCrmCustomer(row.id);
        message.success(`已领取客户「${row.customerName}」`);
        afterWrite();
      } catch {
        // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
      }
    }
  });
}

/** 移入公海（垃圾客户） */
function handleToPublic(row: CrmCustomer): void {
  dialog.warning({
    title: '移入公海',
    content: `确认把客户「${row.customerName}」移入公海？移入后其他同事可领取该客户。`,
    positiveText: '确认移入',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await moveCrmCustomerToPublic(row.id);
        message.success('客户已移入公海');
        afterWrite();
      } catch {
        // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
      }
    }
  });
}

/** 工具栏「领取客户」：勾选一行才能领取 */
function handleClaimSelected(): void {
  const row = checkedCustomers.value[0];
  if (!row) {
    message.warning('请先勾选一位客户');
    return;
  }
  handleClaim(row);
}

/** 工具栏「移入公海」：勾选一行才能移 */
function handleToPublicSelected(): void {
  const row = checkedCustomers.value[0];
  if (!row) {
    message.warning('请先勾选一位客户');
    return;
  }
  handleToPublic(row);
}

/** 工具栏「转移客户」：勾选一行才能转移 */
function openTransferSelected(): void {
  const row = checkedCustomers.value[0];
  if (!row) {
    message.warning('请先勾选一位客户');
    return;
  }
  transferringCustomer.value = row;
  transferShow.value = true;
}

/** 工具栏「合并客户」：至少勾两位 */
function openMerge(): void {
  if (checkedCustomers.value.length < 2) {
    message.warning('请至少勾选两位客户');
    return;
  }
  mergeShow.value = true;
}

/** 行内「跟进」 */
function openFollowup(row: CrmCustomer): void {
  followupTarget.value = row;
  followupShow.value = true;
}

/** 行内「编辑」：公海/垃圾里的客户已无归属，编辑只改基本资料 */
function openEdit(row: CrmCustomer): void {
  router.push({ path: '/cmrs/customer/detail', query: { id: row.id } });
}

/** 行内「删除」 */
function handleRemove(row: CrmCustomer): void {
  dialog.warning({
    title: '删除客户',
    content: `是否确定删除客户「${row.customerName}」？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmCustomerApi.remove(row.id);
        message.success('客户已删除');
        afterWrite();
      } catch {
        // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
      }
    }
  });
}

const baseColumns = computed(() =>
  buildPublicCustomerColumns({
    onDetail: row => router.push({ path: '/cmrs/customer/detail', query: { id: row.id } }),
    onEdit: hasAuth(CUSTOMER_PERMS.edit.code) ? row => openEdit(row) : undefined,
    onRemove: hasAuth(CUSTOMER_PERMS.remove.code) ? row => handleRemove(row) : undefined,
    onTransfer: hasAuth(CUSTOMER_PERMS.transfer.code) ? () => openTransferSelected() : undefined,
    onFollowup: hasAuth(CUSTOMER_PERMS.edit.code) ? row => openFollowup(row) : undefined
  })
);

/**
 * 列设置接线：把基础列接上「勾选 + 拖拽排序 + 导出列」。
 * 20261027-chenweihua：这一页的列定义只有一份（baseColumns），
 * 列设置面板、表格列序、导出列都从它推导，避免三处各写一遍对不上。
 */
const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'customer',
  list: poolList.value,
  // 20261027-chenweihua：原型工具栏有「全选 / 反选」，且合并客户要勾两位 ——
  // 没有勾选列这两个动作永远选不中行。
  selection: true
});

const rowKey = (row: CrmCustomer): string => row.id;

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 底栏「全选」：勾选当前页全部行 */
function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

/** 底栏「反选」：在当前页的行之间取反 */
function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  filters.value = { ...filters.value, keyword: store.keyword };
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="title" :description="description">
    <NAlert v-if="mode === 'trash'" type="warning" :bordered="false" class="crm-pool__notice">
      库里还没有「垃圾客户」标记（只有 公海 / 重点 / 保护期 三个标记）， 本页当前列出的是全部客户；垃圾客户标记随后端包
      BP-10 一并交付。
    </NAlert>

    <CrmCustomerFilterBar
      ref="filterBarRef"
      :filters="filters"
      :loading="loading"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <NAlert
      v-if="hasCurrentPageOnlyFilter(filters)"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-pool__tip"
    >
      「下次跟进时间 / 首字母筛选 / 归属人员（多选）」后端分页查询没有对应入参，这三项当前只对已加载的这一页生效。
    </NAlert>

    <CrmListToolbar
      module="customer"
      :list="mode === 'public' ? 'public' : 'trash'"
      :query="filters"
      :export-columns="exportColumns"
      :export-file-name="title"
      :column-defs="columnDefs"
      :column-state="columnState"
      :show-add="false"
      :show-follow-mode="false"
      :show-view-switch="false"
      :sort-fields="[]"
      @import="handleImport"
      @update:column-state="v => (columnState = v)"
    >
      <template #actions>
        <NButton @click="filterBarRef?.openAdvanced()">高级筛选</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="openTransferSelected">转移客户</NButton>
        <NButton :disabled="checkedRowKeys.length < 2" @click="openMerge">合并客户</NButton>
        <NButton v-if="mode === 'public'" :disabled="!checkedRowKeys.length" @click="handleClaimSelected">
          领取客户
        </NButton>
        <NButton v-else :disabled="!checkedRowKeys.length" @click="handleToPublicSelected">移入公海</NButton>
        <NButton @click="ruleShow = true">公海规则说明</NButton>
      </template>
      <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
    </CrmListToolbar>

    <NDataTable
      :columns="columns as DataTableColumns<CrmCustomer>"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="CRM_CUSTOMER_SCROLL_X"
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

    <CrmCustomerTransferModal
      :show="transferShow"
      :customer="transferringCustomer"
      @update:show="v => (transferShow = v)"
      @saved="afterWrite"
    />
    <CrmCustomerMergeModal
      :show="mergeShow"
      :candidates="checkedCustomers"
      @update:show="v => (mergeShow = v)"
      @saved="afterWrite"
    />
    <CrmPublicRuleModal :show="ruleShow" :mode="mode" @update:show="v => (ruleShow = v)" />
    <CrmFollowupFormModal
      :show="followupShow"
      biz-type="customer"
      :biz-id="followupTarget?.id ?? ''"
      :biz-name="followupTarget?.customerName"
      @update:show="v => (followupShow = v)"
      @saved="afterWrite"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-pool__notice {
  margin-bottom: 12px;
}

.crm-pool__tip {
  margin-bottom: 8px;
}
</style>
