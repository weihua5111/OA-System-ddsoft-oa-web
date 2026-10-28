<script setup lang="ts">
/**
 * 工单管理（结构级 1:1 对齐原型《工单管理》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄：
 *
 * <p><b>页签（一层 4 个）</b>：全部工单 / 我发起的 / 我处理的 / 抄送给我的。
 * 原型的顺序是「全部工单」在最前（不是「我的」在最前）——
 * 早先的版本把页签顺序写反了，这里按截图更正。
 *
 * <p><b>筛选行</b>：搜索关键词 / 工单状态 / 工单类型 / 紧急程度 / 等待时间 / 查询 / 重置 / 高级搜索。
 * 高级搜索面板有 12 个条件，在 {@link CrmWorkOrderAdvancedSearchModal} 里。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出⌄ / 分配工单 …… 排序 / 列表⌄。
 *
 * <p><b>底栏</b>：全选 / 反选 / 更多操作⌄（删除记录）…… 分页器。
 *
 * <p><b>列</b>：工单编号 / 工单标题 / 工单类型 / 处理人员 / 发起时间 / 工单状态 / 紧急程度 / 操作。
 *
 * <p><b>行内动作</b>：详情 / 删除（待处理的工单后端不允许删除，这一行不给删除入口）。
 *
 * <p><b>已知差距（后端暂无字段/入参）</b>：
 * - 「等待时间」「处理时间」「处理部门」三个筛选位保留但禁用；
 * - 「评论记录」「处理部门」两列固定显示「—」，且不进导出列；
 * - 「抄送给我的」页签与「分配工单」的「只对待处理工单可用」由前端判定，
 *   后端目前没有抄送人字段（BP 包）；
 * - 排序只能对当前页生效（后端列表接口没有排序入参）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmContactApi, crmWorkOrderApi, transferCrmWorkOrder } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/cmrs/utils/list-columns';
import type { CrmSortField, CrmSortState } from '@/views/cmrs/components/CrmSortPopover.vue';
import type { CrmWorkOrder, CrmWorkOrderCmd } from '@/types/api/cmrs';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import { WORK_ORDER_PERMS } from '@/views/cmrs/work-order/perms';
import {
  WORK_ORDER_PRIORITY_OPTIONS,
  WORK_ORDER_STATUS_OPTIONS,
  WORK_ORDER_TYPE_OPTIONS,
  WORK_ORDER_WAIT_TIME_OPTIONS
} from '@/views/cmrs/work-order/components/workOrderDict';
import type { WorkOrderContactOption } from '@/views/cmrs/work-order/components/workOrderDict';
import WorkOrderAssignModal from '@/views/cmrs/work-order/components/WorkOrderAssignModal.vue';
import { buildWorkOrderQuery, createWorkOrderFilters } from './workOrderFilters';
import type { WorkOrderFilterValue } from './workOrderFilters';
import WorkOrderFormModal from './components/WorkOrderFormModal.vue';
import CrmWorkOrderAdvancedSearchModal from './components/CrmWorkOrderAdvancedSearchModal.vue';
import {
  CRM_WORK_ORDER_SCROLL_X,
  WORK_ORDER_COLUMN_DEFS,
  WORK_ORDER_DEFAULT_COLUMN_KEYS,
  WORK_ORDER_FIXED_COLUMN_KEYS,
  WORK_ORDER_NON_EXPORT_COLUMN_KEYS,
  buildWorkOrderColumns
} from './workOrderColumns';

defineOptions({ name: 'CrmWorkOrderList' });

/** 可排序字段（Axure 注释「排序选项」里前端有的那几项） */
const WORK_ORDER_SORT_FIELDS: CrmSortField[] = [
  { key: 'orderNo', label: '工单编号' },
  { key: 'title', label: '工单标题' },
  { key: 'orderType', label: '工单类型' },
  { key: 'handlerName', label: '处理人员' },
  { key: 'createTime', label: '发起时间' },
  { key: 'status', label: '工单状态' },
  { key: 'priority', label: '紧急程度' },
  { key: 'creatorName', label: '发起人员' },
  { key: 'finishTime', label: '处理时间' }
];

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const store = useCrmStore();
const authStore = useAuthStore();

const rows = ref<CrmWorkOrder[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<WorkOrderFilterValue>(createWorkOrderFilters());
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });
const activeTab = ref('all');

const customerOptions = ref<CrmPickerOption[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const contactOptions = ref<WorkOrderContactOption[]>([]);
const customerLoading = ref(false);
const optionFailed = ref(false);
const advancedShow = ref(false);

const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? '' : String(userId);
});

/** 部门下拉：从人员目录去重生成（不写死选项） */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (!item.deptId || !item.deptName) return;
    map.set(String(item.deptId), item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/** 部门 id → 部门名（表格「发起部门」列用；后端只存了 dept_id） */
const deptNameById = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (!item.deptId || !item.deptName) return;
    map.set(String(item.deptId), item.deptName);
  });
  return map;
});

/* ---------------- 取数 ---------------- */

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmWorkOrderApi.page(
      buildWorkOrderQuery(
        filters.value,
        { pageNum: page.value, pageSize: pageSize.value },
        { userId: currentUserId.value }
      )
    );
    rows.value = sortRows(res.rows);
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  customerLoading.value = true;
  try {
    customerOptions.value = await fetchCrmCustomerOptions();
  } catch {
    optionFailed.value = true;
  } finally {
    customerLoading.value = false;
  }
  try {
    userOptions.value = await fetchCrmUserOptions();
  } catch {
    optionFailed.value = true;
  }
  try {
    const contacts = await crmContactApi.list({});
    contactOptions.value = contacts.map(item => ({
      label: item.contactName,
      value: item.id,
      name: item.contactName,
      customerId: item.customerId ?? ''
    }));
  } catch {
    optionFailed.value = true;
  }
}

/** 按排序状态排当前页（后端列表接口没有排序入参） */
function sortRows(list: CrmWorkOrder[]): CrmWorkOrder[] {
  if (!sortState.value.field) return list;
  const field = sortState.value.field;
  const direction = sortState.value.order === 'asc' ? 1 : -1;
  return [...list].sort((left, right) => {
    const a = pickSortValue(left, field);
    const b = pickSortValue(right, field);
    if (a === b) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return a > b ? direction : -direction;
  });
}

function pickSortValue(row: CrmWorkOrder, field: string): number | string | null {
  const value = row[field as keyof CrmWorkOrder];
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return value;
  return null;
}

/* ---------------- 筛选与页签 ---------------- */

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createWorkOrderFilters();
  filters.value.category = categoryOfTab(activeTab.value);
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleAdvancedSearch(next: WorkOrderFilterValue): void {
  filters.value = next;
  handleSearch();
}

/** 页签 key → 工单分类 */
function categoryOfTab(key: string): WorkOrderFilterValue['category'] {
  if (key === 'created') return 'created';
  if (key === 'handled') return 'handled';
  if (key === 'cc') return 'cc';
  return 'all';
}

function handleTabChange(key: string): void {
  activeTab.value = key;
  filters.value = { ...filters.value, category: categoryOfTab(key) };
  page.value = 1;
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

/* ---------------- 表单弹窗 ---------------- */

const formShow = ref(false);
const editingWorkOrder = ref<CrmWorkOrder | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingWorkOrder.value = null;
  formShow.value = true;
}

async function submitForm(payload: CrmWorkOrderCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmWorkOrderApi.update(payload);
      message.success('工单已更新');
    } else {
      await crmWorkOrderApi.create(payload);
      message.success('工单已创建');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmWorkOrder): void {
  dialog.warning({
    title: '删除工单',
    content: `确认删除工单「${row.title}」？删除为逻辑删除，列表不再展示。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmWorkOrderApi.remove(row.id);
        message.success('工单已删除');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 分配工单 ---------------- */

const assignShow = ref(false);

/** 勾选行里待处理的那几张（Axure 注释：只有待处理中的工单可以分配） */
const assignTargets = computed(() =>
  rows.value.filter(row => checkedRowKeys.value.includes(row.id) && row.status === 'pending')
);

function openAssign(): void {
  if (!assignTargets.value.length) {
    message.warning('请勾选一张待处理的工单再分配');
    return;
  }
  assignShow.value = true;
}

async function submitAssign(payload: { handlerId: string; remark: string }): Promise<void> {
  const targets = assignTargets.value;
  if (!targets.length) return;
  submitting.value = true;
  try {
    const option = userOptions.value.find(item => item.value === payload.handlerId);
    // 20261027-chenweihua：并发提交而不是循环里 await ——
    // 循环里 await 会让第 N 张要等前 N-1 张跑完，用户以为页面卡住了。
    const results = await Promise.allSettled(
      targets.map(target =>
        transferCrmWorkOrder(target.id, {
          handlerId: payload.handlerId,
          handlerName: option?.name ?? option?.label,
          remark: payload.remark
        })
      )
    );
    const failed = results.filter(result => result.status === 'rejected').length;
    if (failed) {
      message.warning(`已分配 ${targets.length - failed} 张，${failed} 张失败（原因见全局提示）`);
    } else {
      message.success(`已分配 ${targets.length} 张工单`);
    }
    assignShow.value = false;
    checkedRowKeys.value = [];
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 更多操作（勾选行生效） ---------------- */

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(WORK_ORDER_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function handleMoreSelect(key: string): void {
  if (key !== 'remove') return;
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择 1 条数据');
    return;
  }
  const removable = targets.filter(row => row.status !== 'pending');
  if (!removable.length) {
    message.warning('待处理的工单不允许删除');
    return;
  }
  dialog.warning({
    title: '删除工单',
    content: `确认删除勾选的 ${removable.length} 张工单？删除为逻辑删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const results = await Promise.allSettled(removable.map(row => crmWorkOrderApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${removable.length - failed} 张，${failed} 张失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${removable.length} 张工单`);
        }
        checkedRowKeys.value = [];
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 全选 / 反选 ---------------- */

function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/* ---------------- 列 ---------------- */

function goDetail(id: string): void {
  router.push({ path: '/cmrs/work-order/detail', query: { id } });
}

const baseColumns = computed(() =>
  buildWorkOrderColumns(
    {
      onDetail: row => goDetail(row.id),
      onRemove: hasAuth(WORK_ORDER_PERMS.remove.code) ? row => handleRemove(row) : undefined
    },
    { deptNameById: deptNameById.value }
  )
);

const {
  columns,
  defs: columnDefs,
  state: columnState
} = useCrmListColumns({
  baseColumns,
  module: 'work-order',
  list: 'list',
  defaultKeys: WORK_ORDER_DEFAULT_COLUMN_KEYS,
  fixedKeys: WORK_ORDER_FIXED_COLUMN_KEYS,
  selection: true
});

/** 导出列：去掉后端还没有的列 */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return columnDefs.value
    .filter(def => visible.has(def.key) && !WORK_ORDER_NON_EXPORT_COLUMN_KEYS.includes(def.key))
    .map(def => ({ key: def.key, title: def.title }));
});

const rowKey = (row: CrmWorkOrder): string => row.id;

/** 导出用的查询条件 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  ...buildWorkOrderQuery(filters.value, { pageNum: 1, pageSize: 10 }, { userId: currentUserId.value })
}));

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    rows.value = sortRows(rows.value);
  }
);

onMounted(() => {
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="工单管理" description="客户问题与售后请求的处理台；分配与完结都要求工单处于待处理状态">
    <!-- 原型的一层页签：全部工单 / 我发起的 / 我处理的 / 抄送给我的 -->
    <NTabs :value="activeTab" type="line" class="crm-work-order__tabs" @update:value="handleTabChange">
      <NTabPane name="all" tab="全部工单" />
      <NTabPane name="created" tab="我发起的" />
      <NTabPane name="handled" tab="我处理的" />
      <NTabPane name="cc" tab="抄送给我的" />
    </NTabs>

    <div class="crm-work-order__filter-row">
      <NSpace :size="8" align="center" :wrap="true">
        <NInput
          :value="filters.keyword"
          placeholder="搜索关键词"
          clearable
          class="crm-work-order__item"
          @update:value="v => (filters.keyword = v)"
          @keyup:enter="handleSearch"
        />
        <NSelect
          :value="filters.status"
          :options="WORK_ORDER_STATUS_OPTIONS"
          clearable
          placeholder="工单状态"
          class="crm-work-order__item"
          @update:value="v => (filters.status = v)"
        />
        <NSelect
          :value="filters.orderType"
          :options="WORK_ORDER_TYPE_OPTIONS"
          clearable
          placeholder="工单类型"
          class="crm-work-order__item"
          @update:value="v => (filters.orderType = v)"
        />
        <NSelect
          :value="filters.priority"
          :options="WORK_ORDER_PRIORITY_OPTIONS"
          clearable
          placeholder="紧急程度"
          class="crm-work-order__item"
          @update:value="v => (filters.priority = v)"
        />
        <NSelect
          :value="filters.waitHours"
          :options="WORK_ORDER_WAIT_TIME_OPTIONS"
          disabled
          clearable
          placeholder="等待时间"
          class="crm-work-order__item"
          @update:value="v => (filters.waitHours = v)"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
      <NButton text type="primary" class="crm-work-order__advanced" @click="advancedShow = true">高级搜索</NButton>
    </div>

    <NAlert type="info" :bordered="false" size="small" class="crm-work-order__tip">
      标灰的「等待时间」与表格里的「评论记录 / 处理部门」两列，后端当前没有对应字段或查询入参（随 BP 包补齐），
      当前显示为「—」，不是漏做。排序只对当前页生效。
    </NAlert>

    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-work-order__tip">
      客户 / 人员 / 联系人下拉数据加载失败，筛选与表单中的关联项暂时无法选择。
    </NAlert>

    <CrmListToolbar
      :column-state="columnState"
      :sort-state="sortState"
      module="work-order"
      list="list"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="工单管理"
      :column-defs="WORK_ORDER_COLUMN_DEFS"
      :default-column-keys="WORK_ORDER_DEFAULT_COLUMN_KEYS"
      :sort-fields="WORK_ORDER_SORT_FIELDS"
      :show-batch-edit="false"
      :show-view-switch="false"
      @update:column-state="v => (columnState = v)"
      @update:sort-state="v => (sortState = v)"
      @add="openCreate"
      @import="message.info('批量导入流程尚未接入，导入记录页可查看历史导入')"
    >
      <template #actions>
        <NButton :disabled="!assignTargets.length" @click="openAssign">分配工单</NButton>
      </template>
    </CrmListToolbar>

    <NDataTable
      :checked-row-keys="checkedRowKeys"
      :columns="columns as DataTableColumns<CrmWorkOrder>"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="CRM_WORK_ORDER_SCROLL_X"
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
          <NButton size="small">
            更多操作
            <template #icon>
              <span>▾</span>
            </template>
          </NButton>
        </NDropdown>
      </template>
    </CrmListFooter>

    <CrmWorkOrderAdvancedSearchModal
      :show="advancedShow"
      :filters="filters"
      :user-options="userOptions"
      :dept-options="deptOptions"
      @update:show="v => (advancedShow = v)"
      @search="handleAdvancedSearch"
      @reset="handleReset"
    />

    <WorkOrderFormModal
      :show="formShow"
      :work-order="editingWorkOrder"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :contact-options="contactOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />

    <WorkOrderAssignModal
      :show="assignShow"
      :targets="assignTargets"
      :user-options="userOptions"
      :submitting="submitting"
      @update:show="v => (assignShow = v)"
      @submit="submitAssign"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-work-order__tabs {
  margin-bottom: 12px;
}

.crm-work-order__filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-work-order__item {
  width: 160px;
}

.crm-work-order__advanced {
  white-space: nowrap;
}

.crm-work-order__tip {
  margin-bottom: 12px;
}
</style>
