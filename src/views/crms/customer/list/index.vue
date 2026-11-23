<script setup lang="ts">
/**
 * 客户列表（结构级 1:1 对齐 Axure 原型《客户列表》/《高级筛选》）
 *
 * 20261026-chenweihua：这一页的结构逐项照原型抄，差异都写在这里：
 *
 * <p><b>数据范围（6 档）</b>：全部客户 / 我的客户 / 下属客户 / 重点客户 / 我协作的 / 下属协作的。
 * 20261123-chenweihua：原先是一层 NTabs 页签，现改为下拉选择（NSelect），
 * 通过筛选条的 prefix 插槽与「搜索客户名称」同处一行（位于搜索框左侧）；
 * 每档仍是「数据范围口径 + 客户分类」的组合，切换逻辑与页签时代完全一致。
 *
 * <p><b>筛选栏</b>：搜索关键词 / 客户状态 / 客户类型 / 客户星级 / 最后跟进(日期区间) / 查询 / 重置 / 高级筛选。
 * 原型把「客户来源 / 所属行业 / 所在城市」放进了高级筛选面板，
 * 主筛选行只留这五项 + 查询重置。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 / 新建任务 / 转移客户 / 移入公海 / 合并客户 / 批量编辑 / 跟进模式 / 排序 / 列设置。
 *
 * <p><b>默认 8 列</b>：客户名称 / 客户状态 / 客户星级 / 首联系人 / 手机号码 / 最后跟进 / 未跟进天数 / 操作。
 *
 * <p><b>行内动作</b>：跟进 / 编辑 / 置顶 / 删除。
 * 「置顶」后端没有对应字段（库里只有 is_key 重点客户），
 * 所以这一行只有 跟进 / 编辑 / 删除 —— 不给一个点了没反应的死按钮。
 *
 * 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶」接上真接口，
 * 行内顺序按原型是 跟进 / 编辑 / 置顶 / 删除。
 *
 * 「高级筛选」里的「首字母筛选 / 下次跟进时间 / 保护到期时间」等高级条件本轮未接后端。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmCustomerApi, moveCrmCustomerToPublic, setCrmCustomerKey } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import type { CrmScope } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import { crmSortQuery } from '@/views/crms/utils/sort';
import { useCrmTop } from '@/views/crms/utils/top';
import { useCrmBatchRemove } from '@/views/crms/utils/batch-remove';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmCardList from '@/views/crms/components/CrmCardList.vue';
import CrmCustomerFilterBar from '@/views/crms/customer/components/CrmCustomerFilterBar.vue';
import CrmCustomerFormModal from '@/views/crms/customer/components/CrmCustomerFormModal.vue';
import CrmCustomerTransferModal from '@/views/crms/customer/components/CrmCustomerTransferModal.vue';
import CrmCustomerBatchModal from '@/views/crms/customer/components/CrmCustomerBatchModal.vue';
import CrmCustomerMergeModal from '@/views/crms/customer/components/CrmCustomerMergeModal.vue';
import CrmTeamModal from '@/views/crms/components/CrmTeamModal.vue';
import CrmFollowupFormModal from '@/views/crms/followup/components/CrmFollowupFormModal.vue';
import {
  CUSTOMER_COLUMN_DEFS,
  CUSTOMER_COLUMN_SETTING_NOTE,
  CUSTOMER_COLUMN_SETTING_TITLE,
  CUSTOMER_DEFAULT_COLUMN_KEYS,
  CUSTOMER_SORT_FIELDS,
  buildCustomerColumns
} from '@/views/crms/customer/components/customerColumns';
import {
  buildCustomerQuery,
  createEmptyCustomerFilters,
  filterCustomerRowsOnCurrentPage,
  hasCurrentPageOnlyFilter
} from '@/views/crms/customer/components/customerFilters';
import { applyCrmColumnState, crmScrollX, loadCrmColumnState } from '@/views/crms/utils/column';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import { CUSTOMER_PERMS } from '@/views/crms/customer/perms';
import type { CrmColumnState } from '@/views/crms/utils/column';
import type { CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import type { CrmViewMode } from '@/views/crms/components/CrmViewSwitch.vue';
import type { CrmCustomer, CrmTeamMember } from '@/types/api/crms';
import type { CrmCustomerCategory } from '@/views/crms/customer/components/customerFilters';

defineOptions({ name: 'CrmCustomerList' });

const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth, hasRole } = useAuth();
const userOptions = useCrmUserOptions();

/**
 * 「全部」这一档只有超管能真的看到全量（契约 §2.2），
 * 普通用户拿到的仍是收敛后的数据 —— 与其给个名不副实的页签，不如不显示。
 */
const isSuper = hasRole(['superadmin', 'admin']);

const rows = ref<CrmCustomer[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref(createEmptyCustomerFilters());
/** 客户分类（重点 / 保护），与页签的数据范围切换是两回事 */
const category = ref<CrmCustomerCategory>('all');
/** 列设置状态：勾选集合 + 完整列顺序 */
const columnState = ref<CrmColumnState>(
  loadCrmColumnState('customer', 'list', {
    allKeys: CUSTOMER_DEFAULT_COLUMN_KEYS,
    visibleDefaults: CUSTOMER_DEFAULT_COLUMN_KEYS
  })
);
/** 排序状态（BP-02：排序字段与方向随列表查询发给服务端，服务端按列引用白名单排序） */
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });
/** 视图模式 */
const viewMode = ref<CrmViewMode>('list');
/** 跟进模式：写完跟进后把该客户排到最后 */
const followMode = ref(false);

const formShow = ref(false);
const editingCustomer = ref<CrmCustomer | null>(null);
const transferShow = ref(false);
const transferringCustomer = ref<CrmCustomer | null>(null);
const batchShow = ref(false);
const mergeShow = ref(false);
const followupShow = ref(false);
const followupTarget = ref<CrmCustomer | null>(null);
/** 协作人弹窗（底栏「添加协作」） */
const teamShow = ref(false);
const teamingCustomer = ref<CrmCustomer | null>(null);
/** 批量导入向导 */
const importShow = ref(false);

/** 列设置面板的标题与说明（原型《自定义显示列项》） */
const columnSettingTitle = CUSTOMER_COLUMN_SETTING_TITLE;
const columnSettingNote = CUSTOMER_COLUMN_SETTING_NOTE;

/**
 * 原型页签。
 *
 * 20261026-chenweihua：页签的值 = 「数据范围口径 + 客户分类」两者的组合，
 * 切页签要同时改这两个 —— 只改口径不改分类，「重点客户」页签就会带上全部客户。
 */
const CUSTOMER_TABS = computed(() => {
  const tabs = [
    { key: 'all', label: '全部客户', scope: 'all' as CrmScope, category: 'all' as CrmCustomerCategory },
    { key: 'mine', label: '我的客户', scope: 'mine' as CrmScope, category: 'all' as CrmCustomerCategory },
    { key: 'subordinate', label: '下属客户', scope: 'subordinate' as CrmScope, category: 'all' as CrmCustomerCategory },
    { key: 'key', label: '重点客户', scope: 'mine' as CrmScope, category: 'key' as CrmCustomerCategory },
    {
      key: 'collaborated',
      label: '我协作的',
      scope: 'collaborated' as CrmScope,
      category: 'all' as CrmCustomerCategory
    },
    {
      key: 'subordinate-collaborated',
      label: '下属协作的',
      scope: 'subordinate' as CrmScope,
      category: 'all' as CrmCustomerCategory
    }
  ];
  // 20261026-chenweihua：「全部客户」只有超管拿得到真全量，非超管显示这一档等于骗人
  return isSuper ? tabs : tabs.filter(tab => tab.key !== 'all');
});

/** 当前选中的数据范围档位（原页签 key，语义不变） */
const activeTab = ref('mine');

/**
 * 20261123-chenweihua：范围档位 → 下拉选项。
 * 页签改下拉后直接复用 CUSTOMER_TABS（含超管过滤），不另维护一份文案。
 */
const scopeOptions = computed(() => CUSTOMER_TABS.value.map(tab => ({ label: tab.label, value: tab.key })));

/**
 * 取数。
 *
 * 20261030-chenweihua（BP-02）：排序参数随查询一起发给服务端 —— 页内重排只能改这一页的先后，
 * 改不了「哪些记录该出现在这一页」，翻页后看到的还是没排序的全量数据。
 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmCustomerApi.page({
      ...buildCustomerQuery(filters.value, store.scope, category.value),
      ...crmSortQuery(sortState.value),
      // 20261123-chenweihua：分页参数必须随查询发出 —— 缺了它底栏翻页形同虚设，
      // 后端永远只回默认第一页。
      pageNum: page.value,
      pageSize: pageSize.value
    });
    // 20261027-chenweihua：下次跟进时间 / 首字母 / 归属人员多选后端没有入参，只对当前页过滤
    rows.value = filterCustomerRowsOnCurrentPage(res.rows, filters.value);
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

/** 任何写操作后 bump：store 版本号变化会触发本页和其它页面一起重取 */
function afterWrite(): void {
  checkedRowKeys.value = [];
  store.bump();
}

function handleSearch(): void {
  page.value = 1;
  store.setKeyword(filters.value.keyword);
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createEmptyCustomerFilters();
  page.value = 1;
  store.setKeyword('');
  loadData().catch(() => undefined);
}

/** 切换范围档位（原切页签逻辑）：同时改数据范围与客户分类 */
function handleTabChange(key: string): void {
  const tab = CUSTOMER_TABS.value.find(item => item.key === key);
  if (!tab) return;
  activeTab.value = key;
  store.setScope(tab.scope);
  category.value = tab.category;
  page.value = 1;
  loadData().catch(() => undefined);
}

function goDetail(id: string): void {
  router.push({ path: '/crms/customer/detail', query: { id } });
}

function openCreate(): void {
  editingCustomer.value = null;
  formShow.value = true;
}

function openEdit(row: CrmCustomer): void {
  editingCustomer.value = row;
  formShow.value = true;
}

function openTransfer(row: CrmCustomer): void {
  transferringCustomer.value = row;
  transferShow.value = true;
}

/** 工具栏上的「转移客户」：勾选一行才能转 */
function openTransferSelected(): void {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一位客户');
    return;
  }
  openTransfer(row);
}

/** 工具栏上的「移入公海」：勾选一行才能移 */
function handleToPublicSelected(): void {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一位客户');
    return;
  }
  handleToPublic(row);
}

function openBatch(): void {
  batchShow.value = true;
}

function openMerge(): void {
  if (checkedRowKeys.value.length < 2) {
    message.warning('合并客户需要勾选两位以上客户');
    return;
  }
  mergeShow.value = true;
}

function openFollowup(row: CrmCustomer): void {
  followupTarget.value = row;
  followupShow.value = true;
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

function handleRemove(row: CrmCustomer): void {
  dialog.warning({
    title: '删除客户',
    content: `确认删除客户「${row.customerName}」？删除后不可恢复。`,
    positiveText: '确认删除',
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

async function handleToggleKey(row: CrmCustomer): Promise<void> {
  try {
    await setCrmCustomerKey(row.id, !row.isKey);
    message.success(row.isKey ? '已取消重点客户' : '已设为重点客户');
    afterWrite();
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  }
}

/** 创建人 id → 姓名（用于「创建人员」列） */
const createByNames = computed(() => {
  const map: Record<string, string> = {};
  userOptions.options.value.forEach(item => {
    map[item.value] = item.name;
  });
  return map;
});

/**
 * 置顶动作（BP-14）。
 *
 * 20261105-chenweihua：行内「置顶」按钮与底栏「置顶记录」是同一个动作，
 * 逻辑放在 {@link useCrmTop} 里共用，各域只传域名与刷新回调。
 */
const topActions = useCrmTop({ domain: 'customer', label: '客户', onWrite: afterWrite });

const columns = computed(() =>
  applyCrmColumnState(
    buildCustomerColumns(
      {
        onDetail: row => goDetail(row.id),
        onEdit: hasAuth(CUSTOMER_PERMS.edit.code) ? row => openEdit(row) : undefined,
        onRemove: hasAuth(CUSTOMER_PERMS.remove.code) ? row => handleRemove(row) : undefined,
        onTransfer: hasAuth(CUSTOMER_PERMS.transfer.code) ? row => openTransfer(row) : undefined,
        onToPublic: hasAuth(CUSTOMER_PERMS.transfer.code) ? row => handleToPublic(row) : undefined,
        onToggleKey: hasAuth(CUSTOMER_PERMS.edit.code)
          ? row => {
              handleToggleKey(row).catch(() => undefined);
            }
          : undefined,
        onToggleTop: hasAuth(CUSTOMER_PERMS.edit.code) ? row => topActions.toggleTop(row) : undefined,
        onFollowup: hasAuth(CUSTOMER_PERMS.edit.code) ? row => openFollowup(row) : undefined
      },
      createByNames.value
    ),
    columnState.value,
    // 操作列固定显示：它是这一页的落点，藏起来用户会以为页面坏了
    ['actions']
  )
);

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  ...buildCustomerQuery(filters.value, store.scope, category.value)
}));

/** 导出列 = 当前可见列（不含操作列），表头文案与页面上看到的一致 */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return CUSTOMER_COLUMN_DEFS.filter(column => visible.has(column.key)).map(column => ({
    key: column.key,
    title: column.title
  }));
});

/** 待合并的客户：合并弹窗要的是客户对象，不是 id */
const mergeCandidates = computed(() => rows.value.filter(row => checkedRowKeys.value.includes(row.id)));

/** 勾选的客户对象（底栏批量动作按 id 找记录） */
const checkedCustomers = computed(() => rows.value.filter(row => checkedRowKeys.value.includes(row.id)));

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
 * 20261105-chenweihua：原型的底栏下拉是「添加协作 / 重点关注 / 置顶记录 / 删除记录」四项
 * （Axure 注释写明「至少需选择1条数据」）。这一页此前没有底栏下拉 ——
 * 现在补上，四项都是对勾选行生效的批量动作。
 */
const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  options.push({ label: '添加协作', key: 'collaborate' });
  if (hasAuth(CUSTOMER_PERMS.edit.code)) options.push({ label: '重点关注', key: 'key' });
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

/** 底栏「重点关注」：把勾选的客户设为重点 */
async function setSelectedAsKey(): Promise<void> {
  const targets = checkedCustomers.value;
  try {
    await targets.reduce<Promise<void>>(
      (chain, target) =>
        chain.then(async () => {
          await setCrmCustomerKey(target.id, true);
        }),
      Promise.resolve()
    );
    message.success(`已把 ${targets.length} 个客户设为重点客户`);
    afterWrite();
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  }
}

function handleMoreSelect(key: string): void {
  if (!checkedRowKeys.value.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  if (key === 'collaborate') {
    teamingCustomer.value = checkedCustomers.value[0] ?? null;
    teamShow.value = true;
    return;
  }
  if (key === 'key') {
    setSelectedAsKey().catch(() => undefined);
    return;
  }
  if (key === 'top') {
    // 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶记录」接上真接口。
    topActions.topSelected(checkedRowKeys.value);
    return;
  }
  batchRemove.removeSelected(checkedRowKeys.value);
}

/** 底栏「添加协作」提交：协作人整体回写客户的 team */
async function submitTeam(team: CrmTeamMember[]): Promise<void> {
  const target = teamingCustomer.value;
  if (!target) return;
  try {
    // 20261104-chenweihua：后端客户 update 必须带 customerName（要校验唯一性并写回该列），
    // 只传 id + team 会被判「客户名称不能为空」。
    await crmCustomerApi.update({ id: target.id, customerName: target.customerName, team });
    message.success('协作人已更新');
    teamShow.value = false;
    afterWrite();
  } catch {
    // 20261029-chenweihua：请求层已冒泡。
  }
}

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    // 20261030-chenweihua（BP-02）：排序交给服务端，改了排序就回服务端重查
    loadData().catch(() => undefined);
  }
);

onMounted(() => {
  // 关键词是列表页之间共享的（store 里的 keyword），进页面先接上
  filters.value = { ...createEmptyCustomerFilters(), keyword: store.keyword };
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="客户列表" description="线索转为客户后，跟进、商机、订单都挂在客户下面。">
    <!--
      20261123-chenweihua：列表页启用可折叠筛选条 —— 默认只露「客户名称」搜索 + 展开按钮，
      点展开才显示其余筛选条件；高级筛选面板行为不变。
      原一层 NTabs 页签改为下拉，经 prefix 插槽与筛选条同处一行（搜索框左侧），
      选项与切换逻辑复用原页签的 CUSTOMER_TABS / handleTabChange。
    -->
    <CrmCustomerFilterBar
      collapsible
      :filters="filters"
      :loading="loading"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    >
      <template #prefix>
        <NSelect
          :value="activeTab"
          :options="scopeOptions"
          class="crm-customer-list__scope"
          @update:value="v => handleTabChange(String(v))"
        />
      </template>
    </CrmCustomerFilterBar>

    <NAlert
      v-if="hasCurrentPageOnlyFilter(filters)"
      type="warning"
      :bordered="false"
      size="small"
      class="crm-customer-list__tip"
    >
      「下次跟进时间 / 首字母筛选 / 归属人员（多选）」后端分页查询没有对应入参，这三项当前只对已加载的这一页生效。
    </NAlert>

    <CrmListToolbar
      module="customer"
      :sort-state="sortState"
      list="list"
      :column-state="columnState"
      :query="exportQuery"
      :view-mode="viewMode"
      :export-columns="exportColumns"
      export-file-name="客户列表"
      :sort-fields="CUSTOMER_SORT_FIELDS"
      :column-defs="CUSTOMER_COLUMN_DEFS"
      :default-column-keys="CUSTOMER_DEFAULT_COLUMN_KEYS"
      :column-setting-title="columnSettingTitle"
      :column-setting-note="columnSettingNote"
      :column-setting-sortable="true"
      :batch-disabled="!checkedRowKeys.length"
      :follow-mode="followMode"
      :show-follow-mode="true"
      @update:sort-state="v => (sortState = v)"
      @update:column-state="v => (columnState = v)"
      @update:view-mode="v => (viewMode = v)"
      @add="openCreate"
      @import="handleImport"
      @batch-edit="openBatch"
      @follow-mode="followMode = !followMode"
    >
      <template #actions>
        <NButton :disabled="!checkedRowKeys.length" @click="openTransferSelected">转移客户</NButton>
        <NButton :disabled="!checkedRowKeys.length" @click="handleToPublicSelected">移入公海</NButton>
        <NButton :disabled="checkedRowKeys.length < 2" @click="openMerge">合并客户</NButton>
      </template>
      <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
    </CrmListToolbar>

    <NDataTable
      v-if="viewMode === 'list'"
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

    <CrmCardList
      v-else
      :rows="rows as unknown as Record<string, unknown>[]"
      :loading="loading"
      :checked-keys="checkedRowKeys"
      :row-key="row => String(row.id)"
      @update:checked-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #title="{ row }">
        <span class="crm-customer-list__card-title">{{ (row as unknown as CrmCustomer).customerName }}</span>
      </template>
      <template #default="{ row }">
        <NDivider />
        <p>状态：{{ (row as unknown as CrmCustomer).status }}</p>
        <p>星级：{{ (row as unknown as CrmCustomer).level }} 星</p>
        <p>首联系人：{{ (row as unknown as CrmCustomer).firstContactName || '—' }}</p>
        <p>手机号码：{{ (row as unknown as CrmCustomer).firstContactPhone || '—' }}</p>
      </template>
    </CrmCardList>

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

    <CrmCustomerFormModal
      :show="formShow"
      :customer="editingCustomer"
      @update:show="v => (formShow = v)"
      @saved="afterWrite"
    />
    <CrmCustomerTransferModal
      :show="transferShow"
      :customer="transferringCustomer"
      @update:show="v => (transferShow = v)"
      @saved="afterWrite"
    />
    <CrmCustomerBatchModal
      :show="batchShow"
      :ids="checkedRowKeys"
      @update:show="v => (batchShow = v)"
      @saved="afterWrite"
    />
    <CrmImportWizard :show="importShow" module="customer" @update:show="v => (importShow = v)" @imported="afterWrite" />

    <CrmCustomerMergeModal
      :show="mergeShow"
      :candidates="mergeCandidates"
      @update:show="v => (mergeShow = v)"
      @saved="afterWrite"
    />
    <CrmFollowupFormModal
      :show="followupShow"
      biz-type="customer"
      :biz-id="followupTarget?.id ?? ''"
      :biz-name="followupTarget?.customerName"
      @update:show="v => (followupShow = v)"
      @saved="afterWrite"
    />
    <CrmTeamModal
      :show="teamShow"
      :team="teamingCustomer?.team ?? []"
      :user-options="userOptions.options.value"
      :submitting="loading"
      @update:show="v => (teamShow = v)"
      @submit="submitTeam"
    />
  </CrmPageShell>
</template>

<style scoped>
/*
20261123-chenweihua：范围下拉。定宽保证最长文案「下属协作的」不截断。
插槽内容只带父组件 scope 属性，筛选条子组件的 `__line > * { flex-shrink: 0 }`
（编译后带子组件 data-v）命中不到它，所以不收缩要在这里自己声明。
*/
.crm-customer-list__scope {
  flex-shrink: 0;
  width: 132px;
}

.crm-customer-list__tip {
  margin-top: 8px;
  margin-bottom: 8px;
}

.crm-customer-list__card-title {
  font-weight: 600;
}
</style>
