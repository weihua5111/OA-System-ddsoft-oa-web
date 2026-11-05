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
 * 差别只有两处：公海按 is_public 过滤、垃圾客户按 is_trash 过滤；
 * 垃圾客户页多一个「移入公海」动作（把作废的客户放回公海池）。
 * 所以做成一个组件 + 两个入口页（public / trash），避免两页各写一遍再走样。
 *
 * 20261027-chenweihua：「置顶」后端没有对应字段（库里只有 is_key 重点客户），
 * 与客户列表一致，本轮不做，列在已知差距里。
 *
 * 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶」接上真接口，
 * 行内顺序按原型是 跟进 / 编辑 / 置顶 / 删除。
 *
 * 20261103-chenweihua（BP-10）：垃圾客户页此前取的是**全量客户**并挂了一条告警
 * （库里没有「垃圾客户」标记）。后端补了 is_trash 标记后，
 * 本页真的只列垃圾客户，告警撤掉。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { claimCrmCustomer, crmCustomerApi, moveCrmCustomerToPublic } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import { useCrmTop } from '@/views/crms/utils/top';
import { useCrmBatchRemove } from '@/views/crms/utils/batch-remove';
import {
  buildCustomerQuery,
  createEmptyCustomerFilters,
  filterCustomerRowsOnCurrentPage,
  hasCurrentPageOnlyFilter
} from '@/views/crms/customer/components/customerFilters';
import {
  CUSTOMER_COLUMN_SETTING_NOTE,
  CUSTOMER_COLUMN_SETTING_TITLE,
  buildPublicCustomerColumns
} from '@/views/crms/customer/components/customerColumns';
import CrmCustomerFilterBar from '@/views/crms/customer/components/CrmCustomerFilterBar.vue';
import CrmCustomerMergeModal from '@/views/crms/customer/components/CrmCustomerMergeModal.vue';
import CrmCustomerTransferModal from '@/views/crms/customer/components/CrmCustomerTransferModal.vue';
import CrmPublicRuleModal from '@/views/crms/customer/components/CrmPublicRuleModal.vue';
import CrmFollowupFormModal from '@/views/crms/followup/components/CrmFollowupFormModal.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import { CUSTOMER_PERMS } from '@/views/crms/customer/perms';
import { crmScrollX } from '@/views/crms/utils/column';
import type { CrmCustomer } from '@/types/api/crms';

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
/** 批量导入向导 */
const importShow = ref(false);

/** 列设置面板的标题与说明（原型《自定义显示列项》） */
const columnSettingTitle = CUSTOMER_COLUMN_SETTING_TITLE;
const columnSettingNote = CUSTOMER_COLUMN_SETTING_NOTE;
const followupTarget = ref<CrmCustomer | null>(null);

/** 筛选栏实例（工具栏「高级筛选」按钮要能打开筛选栏里的高级面板） */
const filterBarRef = ref<InstanceType<typeof CrmCustomerFilterBar> | null>(null);

/** 勾选的客户对象（合并弹窗要按 id 找到具体记录） */
const checkedCustomers = computed(() => rows.value.filter(row => checkedRowKeys.value.includes(row.id)));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const query = buildCustomerQuery(filters.value, store.scope);
    // 20261103-chenweihua（BP-10）：两个池各按自己的标记过滤 ——
    // 公海看 is_public='1'，垃圾客户看 is_trash='1'（后端为垃圾池新增的独立标记）。
    // 此前垃圾客户页取的是全量客户，页面上挂着一句「本页当前列出的是全部客户」，
    // 看着像功能没做完 —— 现在它真的只列垃圾客户。
    if (props.mode === 'public') {
      query.isPublic = true;
    } else {
      query.isTrash = true;
    }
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

/**
 * 工具栏「导入」：打开共享的批量导入向导。
 *
 * 20261102-chenweihua（BP-06）：向导四步（上传 → 预览 → 入库 → 导入记录）全走真实接口；
 * 该域**支不支持**导入由后端声明（`GET /crm/import/modules`）——
 * 未接入的域「导入」按钮是禁用态并写清原因，不给点了没反应的死入口。
 */
function handleImport(): void {
  importShow.value = true;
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
  router.push({ path: '/crms/customer/detail', query: { id: row.id } });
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

/**
 * 置顶动作（BP-14）。
 *
 * 20261105-chenweihua：行内「置顶」按钮与底栏「置顶记录」是同一个动作，
 * 逻辑放在 {@link useCrmTop} 里共用。
 */
const topActions = useCrmTop({ domain: 'customer', label: '客户', onWrite: afterWrite });

const baseColumns = computed(() =>
  buildPublicCustomerColumns({
    onDetail: row => router.push({ path: '/crms/customer/detail', query: { id: row.id } }),
    onEdit: hasAuth(CUSTOMER_PERMS.edit.code) ? row => openEdit(row) : undefined,
    onRemove: hasAuth(CUSTOMER_PERMS.remove.code) ? row => handleRemove(row) : undefined,
    onTransfer: hasAuth(CUSTOMER_PERMS.transfer.code) ? () => openTransferSelected() : undefined,
    onToggleTop: hasAuth(CUSTOMER_PERMS.edit.code) ? row => topActions.toggleTop(row) : undefined,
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

/**
 * 底栏「更多操作⌄」（BP-14）。
 *
 * 20261105-chenweihua：原型的底栏下拉是「置顶记录 / 删除记录」两项
 * （Axure 注释写明「至少需选择1条数据」）。这一页此前没有底栏下拉 —— 现在补上。
 */
const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(CUSTOMER_PERMS.edit.code)) options.push({ label: '置顶记录', key: 'top' });
  if (hasAuth(CUSTOMER_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

/** 批量删除勾选行 */
const batchRemove = useCrmBatchRemove({
  domain: 'customer',
  label: '客户',
  removeOne: id => crmCustomerApi.remove(id),
  onWrite: afterWrite
});

function handleMoreSelect(key: string): void {
  if (key === 'top') {
    // 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶记录」接上真接口。
    topActions.topSelected(checkedRowKeys.value);
    return;
  }
  batchRemove.removeSelected(checkedRowKeys.value);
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
      :column-setting-title="columnSettingTitle"
      :column-setting-note="columnSettingNote"
      :column-setting-sortable="true"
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
        <NButton :disabled="!checkedRowKeys.length" @click="handleClaimSelected">领取客户</NButton>
        <NButton v-if="mode === 'trash'" :disabled="!checkedRowKeys.length" @click="handleToPublicSelected">
          移入公海
        </NButton>
        <NButton @click="ruleShow = true">公海规则说明</NButton>
      </template>
      <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
    </CrmListToolbar>

    <NDataTable
      :columns="columns as DataTableColumns<CrmCustomer>"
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
    >
      <template #actions>
        <NDropdown :options="moreOptions" trigger="click" @select="handleMoreSelect">
          <NButton size="small">更多操作 ▾</NButton>
        </NDropdown>
      </template>
    </CrmListFooter>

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

    <CrmImportWizard :show="importShow" module="customer" @update:show="v => (importShow = v)" @imported="afterWrite" />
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
.crm-pool__tip {
  margin-bottom: 8px;
}
</style>
