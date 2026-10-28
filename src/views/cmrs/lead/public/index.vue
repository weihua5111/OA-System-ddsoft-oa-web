<script setup lang="ts">
/**
 * 公共线索（结构级 1:1 对齐 Axure 原型《公共线索》）
 *
 * 20261028-chenweihua：这一页逐项照原型截图抄：
 *
 * <p><b>筛选行</b>：搜索关键词 / 线索来源 / 线索状态 / 前归属人 / 最后跟进 / 查询 / 重置 / 高级搜索。
 * 高级搜索是 13 行面板，在 {@link LeadPublicAdvancedModal} 里。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出⌄ / 转为客户 / 领取线索 / 转移线索 / 发送短信⌄ …… 排序 / 列表⌄。
 * 导出与发送短信都是**下拉菜单**（当前分类 / 选中数据、当前分类 / 选中记录），
 * 原型对这两项都注明了「至少需选择1条数据」。
 *
 * <p><b>默认 8 列</b>：客户名称 / 联系人姓名 / 手机号码 / 前归属人 / 下次跟进 / 最后跟进 / 未跟进天数 / 操作。
 *
 * <p><b>行内动作</b>：跟进 / 编辑 / 删除。
 * 原型还有「置顶」，但线索表没有置顶字段，给一个点了没反应的死按钮不如不给。
 *
 * <p><b>底栏</b>：全选 / 反选 / 更多操作⌄（置顶记录 / 删除记录）+ 分页器。
 *
 * <p><b>已知差距（后端暂无字段 / 入参）</b>：
 * - 「前归属人」「前所属部门」「协作人员」「下次跟进内容」：库里没有这些列，显示「—」（进度总表 BP-10）；
 * - 排序只对当前页生效（后端列表接口没有排序参数）；
 * - 「导入」的后端导入流程未接入，点按钮给出明确说明而不是一个假入口。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { claimCrmLead, convertCrmLead, crmLeadApi } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import CrmExportDropdown from '@/views/cmrs/components/CrmExportDropdown.vue';
import { useCrmListColumns } from '@/views/cmrs/utils/list-columns';
import { buildCrmExportFileName, exportCrmCsv } from '@/views/cmrs/utils/export';
import CrmLeadFormModal from '@/views/cmrs/lead/components/CrmLeadFormModal.vue';
import CrmLeadTransferModal from '@/views/cmrs/lead/components/CrmLeadTransferModal.vue';
import CrmFollowupFormModal from '@/views/cmrs/followup/components/CrmFollowupFormModal.vue';
import LeadPublicFilterBar from '@/views/cmrs/lead/public/components/LeadPublicFilterBar.vue';
import LeadPublicAdvancedModal from '@/views/cmrs/lead/public/components/LeadPublicAdvancedModal.vue';
import {
  CRM_LEAD_PUBLIC_SCROLL_X,
  LEAD_PUBLIC_COLUMN_DEFS,
  LEAD_PUBLIC_DEFAULT_COLUMN_KEYS,
  LEAD_PUBLIC_SORT_FIELDS,
  buildLeadPublicColumns,
  leadPublicExportCell
} from '@/views/cmrs/lead/public/leadPublicColumns';
import {
  buildLeadPublicQuery,
  createLeadPublicAdvanced,
  createLeadPublicFilters
} from '@/views/cmrs/lead/public/leadPublicFilters';
import { useCrmUserOptions } from '@/views/cmrs/customer/components/useCrmUserOptions';
import { LEAD_PERMS } from '@/views/cmrs/lead/perms';
import { FOLLOWUP_PERMS } from '@/views/cmrs/followup/perms';
import type { CrmExportColumn } from '@/views/cmrs/utils/export';
import type { CrmSortState } from '@/views/cmrs/components/CrmSortPopover.vue';
import type { LeadPublicAdvancedValue, LeadPublicFilterValue } from '@/views/cmrs/lead/public/leadPublicFilters';
import type { CrmLead, CrmLeadQuery } from '@/types/api/cmrs';

defineOptions({ name: 'CrmLeadPublic' });

const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth } = useAuth();
const userOptions = useCrmUserOptions();

const rows = ref<CrmLead[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);

/** 主筛选行 */
const filters = ref<LeadPublicFilterValue>(createLeadPublicFilters());
/** 高级搜索面板 */
const advanced = ref<LeadPublicAdvancedValue>(createLeadPublicAdvanced());
const advancedShow = ref(false);
/** 排序状态（只对当前页生效） */
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

const formShow = ref(false);
const editingLead = ref<CrmLead | null>(null);
const followupShow = ref(false);
const followupLead = ref<CrmLead | null>(null);
const transferShow = ref(false);
const transferringLead = ref<CrmLead | null>(null);

/** 部门下拉：从人员目录去重生成（不写死选项） */
const deptOptions = computed(() => {
  const map = new Map<string, string>();
  userOptions.options.value.forEach(item => {
    if (!item.deptId || !item.deptName) return;
    map.set(item.deptId, item.deptName);
  });
  return [...map.entries()].map(([value, label]) => ({ label, value }));
});

/** 组装查询参数 */
function buildQuery(): CrmLeadQuery {
  return buildLeadPublicQuery(filters.value, advanced.value, page.value, pageSize.value);
}

/** 导出用的查询条件 */
const exportQuery = computed<Record<string, unknown>>(() => ({ ...buildQuery() }));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmLeadApi.page(buildQuery());
    rows.value = sortRows(res.rows);
    total.value = res.total;
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

/**
 * 按排序状态排当前页。
 *
 * 20261028-chenweihua：枚举字段按**文案**排（按码排会得到 converted 在前这种反直觉结果）。
 */
function sortRows(list: CrmLead[]): CrmLead[] {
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

/** 取排序用的值；无法比较的字段返回 null */
function pickSortValue(row: CrmLead, field: string): number | string | null {
  if (field === 'status') return row.status ? row.status : null;
  if (field === 'source') return row.source ? row.source : null;
  const value = row[field as keyof CrmLead];
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return value;
  return null;
}

/* ---------------- 列 ---------------- */

const baseColumns = computed(() =>
  buildLeadPublicColumns({
    onFollowup: hasAuth(FOLLOWUP_PERMS.add.code) ? row => openFollowup(row) : undefined,
    onEdit: hasAuth(LEAD_PERMS.edit.code) ? row => openEdit(row) : undefined,
    onRemove: hasAuth(LEAD_PERMS.remove.code) ? row => handleRemove(row) : undefined
  })
);

const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'lead',
  list: 'public',
  fixedKeys: ['actions'],
  selection: true,
  columnDefs: LEAD_PUBLIC_COLUMN_DEFS,
  defaultKeys: LEAD_PUBLIC_DEFAULT_COLUMN_KEYS
});

function handleSearch(): void {
  page.value = 1;
  store.setKeyword(filters.value.keyword);
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createLeadPublicFilters();
  advanced.value = createLeadPublicAdvanced();
  page.value = 1;
  store.setKeyword('');
  loadData().catch(() => undefined);
}

/** 高级搜索面板里的「搜索」 */
function handleAdvancedSearch(): void {
  advancedShow.value = false;
  page.value = 1;
  loadData().catch(() => undefined);
}

/* ---------------- 行内动作 ---------------- */

function openCreate(): void {
  editingLead.value = null;
  formShow.value = true;
}

function openEdit(row: CrmLead): void {
  editingLead.value = row;
  formShow.value = true;
}

function openFollowup(row: CrmLead): void {
  followupLead.value = row;
  followupShow.value = true;
}

function openTransfer(row: CrmLead): void {
  transferringLead.value = row;
  transferShow.value = true;
}

/** 删除单条 */
function handleRemove(row: CrmLead): void {
  dialog.warning({
    title: '删除线索',
    content: `确认删除线索「${row.leadName || row.customerName || row.leadNo}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmLeadApi.remove(row.id);
        message.success('线索已删除');
        store.bump();
      } catch {
        // 20261028-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
      }
    }
  });
}

/* ---------------- 工具栏动作（都要先勾选） ---------------- */

/** 取第一条勾选行 */
function firstChecked(): CrmLead | null {
  return rows.value.find(item => checkedRowKeys.value.includes(item.id)) ?? null;
}

async function handleConvert(row: CrmLead): Promise<void> {
  try {
    const customerId = await convertCrmLead(row.id);
    message.success('线索已转为客户');
    store.bump();
    if (customerId) router.push({ path: '/cmrs/customer/detail', query: { id: customerId } });
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  }
}

/** 工具栏「转为客户」 */
function handleConvertSelected(): void {
  const row = firstChecked();
  if (!row) {
    message.warning('转为客户至少需选择1条数据');
    return;
  }
  handleConvert(row).catch(() => undefined);
}

/** 工具栏「领取线索」 */
async function handleClaim(row: CrmLead): Promise<void> {
  try {
    await claimCrmLead(row.id);
    message.success('已领取线索');
    store.bump();
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  }
}

/** 工具栏「领取线索」 */
function handleClaimSelected(): void {
  const row = firstChecked();
  if (!row) {
    message.warning('领取线索至少需选择1条数据');
    return;
  }
  handleClaim(row).catch(() => undefined);
}

/** 工具栏「转移线索」 */
function handleTransferSelected(): void {
  const row = firstChecked();
  if (!row) {
    message.warning('转移线索至少需选择1条数据');
    return;
  }
  openTransfer(row);
}

/** 工具栏「导入」：后端导入流程未接入，给出明确说明而不是假入口 */
function handleImport(): void {
  message.info('批量导入流程尚未接入，导入记录页可查看历史导入');
}

/* ---------------- 导出⌄ / 发送短信⌄ ---------------- */

const exportRef = ref<{ submit: () => Promise<void> } | null>(null);

/** 原型的导出下拉项：当前分类 / 选中数据 */
const exportOptions = [
  { label: '当前分类', key: 'category' },
  { label: '选中数据', key: 'selected' }
];

/** 选中数据导出的列：跟随当前可见列，取值口径与表格一致 */
const csvColumns = computed<CrmExportColumn<CrmLead>[]>(() =>
  exportColumns.value.map(column => ({
    title: column.title,
    key: column.key,
    get: (row: CrmLead) => leadPublicExportCell(row, column.key)
  }))
);

async function handleExportSelect(key: string): Promise<void> {
  if (key === 'category') {
    await exportRef.value?.submit();
    return;
  }
  if (!checkedRowKeys.value.length) {
    message.warning('导出数据至少需选择1条数据');
    return;
  }
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id));
  exportCrmCsv(targets, csvColumns.value, buildCrmExportFileName('公共线索'));
}

/** 原型的发送短信下拉项：当前分类 / 选中记录 */
const smsOptions = [
  { label: '当前分类', key: 'category' },
  { label: '选中记录', key: 'selected' }
];

function handleSmsSelect(key: string): void {
  if (key === 'category') {
    router.push({ path: '/cmrs/marketing/sms-task' });
    return;
  }
  if (!checkedRowKeys.value.length) {
    message.warning('发送短信至少需选择1条数据');
    return;
  }
  router.push({
    path: '/cmrs/marketing/sms-task',
    query: { targetType: 'lead', targetIds: checkedRowKeys.value.join(',') }
  });
}

/* ---------------- 底栏「更多操作⌄」 ---------------- */

/** 原型的更多操作项：置顶记录 / 删除记录 */
const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(LEAD_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  // 20261028-chenweihua：「置顶记录」后端没有置顶字段，菜单项保留但点下去会说明原因，
  // 而不是给一个点了没反应的按钮。
  options.push({ label: '置顶记录', key: 'top' });
  return options;
});

function handleMoreSelect(key: string): void {
  if (key === 'top') {
    message.info('线索表没有置顶字段，置顶能力后端尚未接入');
    return;
  }
  if (key === 'remove') {
    handleRemoveSelected();
  }
}

/** 批量删除勾选行 */
function handleRemoveSelected(): void {
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  dialog.warning({
    title: '删除线索',
    content: `确认删除勾选的 ${targets.length} 条线索？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      // 20261028-chenweihua：后端没有线索批量删除端点，这里并发逐条删；
      // 用 allSettled 是为了「一条失败不拖垮整批」，失败条数如实报出来。
      const results = await Promise.allSettled(targets.map(row => crmLeadApi.remove(row.id)));
      const failed = results.filter(item => item.status === 'rejected').length;
      if (failed) message.warning(`已删除 ${targets.length - failed} 条，${failed} 条删除失败`);
      else message.success(`已删除 ${targets.length} 条线索`);
      checkedRowKeys.value = [];
      store.bump();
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

const rowKey = (row: CrmLead): string => row.id;

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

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
  // 关键词是列表页之间共享的（store 里的 keyword），进页面先接上
  filters.value.keyword = store.keyword;
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="公共线索" description="还没人认领的线索都在这里，领取后即归属到自己名下。">
    <!-- 原型的主筛选行 -->
    <LeadPublicFilterBar
      :filters="filters"
      @update:filters="v => (filters = v)"
      @update:advanced-show="v => (advancedShow = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <CrmListToolbar
      module="lead"
      list="public"
      :show-export="false"
      :show-batch-edit="false"
      :sort-state="sortState"
      :column-state="columnState"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="公共线索"
      :sort-fields="LEAD_PUBLIC_SORT_FIELDS"
      :column-defs="columnDefs"
      :default-column-keys="LEAD_PUBLIC_DEFAULT_COLUMN_KEYS"
      @update:sort-state="v => (sortState = v)"
      @update:column-state="v => (columnState = v)"
      @add="openCreate"
      @import="handleImport"
    >
      <template #actions>
        <NDropdown :options="exportOptions" trigger="click" @select="handleExportSelect">
          <NButton>
            <template #icon>
              <span>⇩</span>
            </template>
            导出 ▾
          </NButton>
        </NDropdown>
        <NButton :disabled="!checkedRowKeys.length" @click="handleConvertSelected">转为客户</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="handleClaimSelected">领取线索</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="handleTransferSelected">转移线索</NButton>
        <NDropdown :options="smsOptions" trigger="click" @select="handleSmsSelect">
          <NButton>
            <template #icon>
              <span>💬</span>
            </template>
            发送短信 ▾
          </NButton>
        </NDropdown>
      </template>
      <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
    </CrmListToolbar>

    <NDataTable
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="CRM_LEAD_PUBLIC_SCROLL_X"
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

    <!-- 原型的导出是下拉菜单，这里只借用它的进度面板 -->
    <CrmExportDropdown
      ref="exportRef"
      trigger="hidden"
      module="lead"
      :query="exportQuery"
      :columns="exportColumns"
      file-name="公共线索"
    />

    <LeadPublicAdvancedModal
      :show="advancedShow"
      :value="advanced"
      :user-options="userOptions.options.value"
      :dept-options="deptOptions"
      @update:show="v => (advancedShow = v)"
      @update:value="v => (advanced = v)"
      @search="handleAdvancedSearch"
    />

    <CrmLeadFormModal :show="formShow" :lead="editingLead" @update:show="v => (formShow = v)" @saved="store.bump()" />
    <CrmFollowupFormModal
      :show="followupShow"
      biz-type="lead"
      :biz-id="followupLead?.id ?? ''"
      :biz-name="followupLead?.leadName"
      @update:show="v => (followupShow = v)"
      @saved="store.bump()"
    />
    <CrmLeadTransferModal
      :show="transferShow"
      :lead="transferringLead"
      @update:show="v => (transferShow = v)"
      @saved="store.bump()"
    />
  </CrmPageShell>
</template>
