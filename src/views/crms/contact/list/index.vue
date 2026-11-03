<script setup lang="ts">
/**
 * 联系人列表（结构级 1:1 对齐 Axure 原型《联系人列表》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄：
 *
 * <p><b>页签（一层 5 个）</b>：全部联系人 / 我的联系人 / 下属的联系人 / 我协作的 / 下属协作的。
 * 早先的版本把范围选择放在页面右上角的单选按钮组里（我的 / 下属 / 我协作的），
 * 与原型的页签位置和数量都对不上。
 *
 * <p><b>筛选栏</b>：搜索关键词 / 最后跟进(日期区间) / 联系人生日(日期区间) / 角色 / 最后联系(日期区间) / 查询 / 重置 / 高级搜索。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 / 发送短信 / 全选 / 反选 / 排序 / 列表(视图) / 更多操作。
 *
 * <p><b>默认 8 列</b>：联系人姓名 / 关联客户 / 手机号码 / 生日 / 角色 / 部门职务 / 最后联系 / 操作。
 *
 * <p><b>行内动作</b>：拨打 / 短信 / 编辑 / 删除（原型就这四个）。
 * 「写新跟进 / 添加商机」不是原型行内动作，放到工具栏的「更多操作」里给勾选行用。
 *
 * <p><b>已知差距</b>：
 * ② 「最后跟进」筛的是**所属客户**的最后跟进时间（跟进记录挂在客户 / 线索 / 商机 / 订单上，联系人名下没有跟进流水），
 *    后端按这个口径解析（后端包 BP-08）；
 * ③ 高级搜索面板里的「尊称 / 创建人员 / 选择地区」暂无数据源，页面上已写明。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { crmContactApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmCardList from '@/views/crms/components/CrmCardList.vue';
import { applyCrmColumnState, crmScrollX, crmSelectionColumn, loadCrmColumnState } from '@/views/crms/utils/column';
import CrmContactFilterBar from '@/views/crms/contact/components/CrmContactFilterBar.vue';
import CrmContactFormModal from '@/views/crms/contact/components/CrmContactFormModal.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import CrmFollowupFormModal from '@/views/crms/followup/components/CrmFollowupFormModal.vue';
import {
  CONTACT_COLUMN_DEFS,
  CONTACT_DEFAULT_COLUMN_KEYS,
  CONTACT_PROTOTYPE_SAMPLE,
  CONTACT_SORT_FIELDS,
  buildContactColumns
} from '@/views/crms/contact/components/contactColumns';
import { createEmptyContactFilters, toContactQuery } from '@/views/crms/contact/components/contactFilters';
import { CONTACT_PERMS } from '@/views/crms/contact/perms';
import { FOLLOWUP_PERMS } from '@/views/crms/followup/perms';
import { toCrmDataScope } from '@/views/crms/utils/crm-scope';
import { crmSortQuery } from '@/views/crms/utils/sort';
import type { CrmColumnState } from '@/views/crms/utils/column';
import type { CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import type { CrmViewMode } from '@/views/crms/components/CrmViewSwitch.vue';
import type { CrmContact, CrmContactQuery, CrmDataScope } from '@/types/api/crms';

defineOptions({ name: 'CrmContactList' });

const router = useRouter();
const dialog = useDialog();
const message = useMessage();
const store = useCrmStore();
const { hasAuth, hasRole } = useAuth();

const rows = ref<CrmContact[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref(createEmptyContactFilters());
/** 列设置状态：勾选集合 + 完整列顺序 */
const columnState = ref<CrmColumnState>(
  loadCrmColumnState('contact', 'list', {
    allKeys: CONTACT_DEFAULT_COLUMN_KEYS,
    visibleDefaults: CONTACT_DEFAULT_COLUMN_KEYS
  })
);
/** 排序状态（BP-02：排序字段与方向随列表查询发给服务端，服务端按列引用白名单排序） */
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });
/** 视图模式 */
const viewMode = ref<CrmViewMode>('list');

const formShow = ref(false);
const editingContact = ref<CrmContact | null>(null);
const followupShow = ref(false);
const followupContact = ref<CrmContact | null>(null);

/**
 * 「全部联系人」只有超管拿得到真全量，非超管显示这一档等于骗人。
 */
const isSuper = hasRole(['superadmin', 'admin']);

/**
 * 原型页签。
 *
 * 20261027-chenweihua：页签的值 = 数据范围口径，
 * 「下属协作的」在契约里没有并集口径，与「下属的联系人」同样按本部门可见处理。
 */
const CONTACT_TABS = computed(() => {
  const tabs = [
    { key: 'all', label: '全部联系人', scope: 'all' as CrmDataScope },
    { key: 'mine', label: '我的联系人', scope: 'mine' as CrmDataScope },
    { key: 'subordinate', label: '下属的联系人', scope: 'subordinate' as CrmDataScope },
    { key: 'collaborated', label: '我协作的', scope: 'collaborated' as CrmDataScope },
    { key: 'subordinate-collaborated', label: '下属协作的', scope: 'subordinate' as CrmDataScope }
  ];
  return isSuper ? tabs : tabs.filter(tab => tab.key !== 'all');
});

/** 当前页签 */
const activeTab = ref('mine');

/** 组装联系人查询参数 */
function buildContactQuery(): CrmContactQuery {
  const query = toContactQuery(filters.value);
  const tab = CONTACT_TABS.value.find(item => item.key === activeTab.value);
  const scope = toCrmDataScope(tab?.scope ?? 'mine');
  if (scope) query.scope = scope;
  return query;
}

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => ({ ...buildContactQuery() }));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmContactApi.page({
      ...buildContactQuery(),
      ...crmSortQuery(sortState.value)
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

function handleSearch(): void {
  page.value = 1;
  store.setKeyword(filters.value.keyword);
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createEmptyContactFilters();
  page.value = 1;
  store.setKeyword('');
  loadData().catch(() => undefined);
}

/** 切页签 */
function handleTabChange(key: string): void {
  activeTab.value = key;
  page.value = 1;
  loadData().catch(() => undefined);
}

function openCreate(): void {
  editingContact.value = null;
  formShow.value = true;
}

function openEdit(row: CrmContact): void {
  editingContact.value = row;
  formShow.value = true;
}

function openFollowup(row: CrmContact): void {
  if (!row.customerId) {
    message.warning('该联系人没有关联客户，无法写跟进');
    return;
  }
  followupContact.value = row;
  followupShow.value = true;
}

function handleCall(row: CrmContact): void {
  if (!row.phone) {
    message.warning('该联系人没有登记手机号');
    return;
  }
  window.location.href = `tel:${row.phone}`;
}

function goSms(row: CrmContact): void {
  router.push({
    path: '/crms/marketing/sms-task',
    query: { targetType: 'contact', targetIds: row.id }
  });
}

/** 添加商机：跳到商机页并带上客户与联系人，由商机页预填 */
function goOpportunity(row: CrmContact): void {
  router.push({
    path: '/crms/opportunity/list',
    query: { customerId: row.customerId ?? '', contactId: row.id }
  });
}

function handleRemove(row: CrmContact): void {
  dialog.warning({
    title: '删除联系人',
    content: `确认删除联系人「${row.contactName}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmContactApi.remove(row.id);
        message.success('联系人已删除');
        afterWrite();
      } catch {
        // 20261027-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
      }
    }
  });
}

/** 批量导入向导的显示状态 */
const importShow = ref(false);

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

/** 任何写操作后 bump：store 版本号变化会触发本页和其它页面一起重取 */
function afterWrite(): void {
  checkedRowKeys.value = [];
  store.bump();
}

/** 取第一行勾选项；没有勾选时给出提示并返回 null */
function firstChecked(): CrmContact | null {
  const row = rows.value.find(item => checkedRowKeys.value.includes(item.id));
  if (!row) {
    message.warning('请先勾选一位联系人');
    return null;
  }
  return row;
}

/** 工具栏「发送短信」：勾选一行才能发 */
function goSmsSelected(): void {
  const row = firstChecked();
  if (row) goSms(row);
}

/** 工具栏「更多操作 · 写跟进」：勾选一行才能写 */
function followupSelected(): void {
  const row = firstChecked();
  if (row) openFollowup(row);
}

/** 工具栏「更多操作 · 添加商机」：勾选一行才能加 */
function opportunitySelected(): void {
  const row = firstChecked();
  if (row) goOpportunity(row);
}

/** 工具栏「全选」：选中当前页全部行 */
function selectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

/** 工具栏「反选」：当前页已选的取消、未选的选中 */
function invertSelection(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/**
 * 行内动作严格按原型：拨打 / 短信 / 编辑 / 删除。
 *
 * 20261027-chenweihua：「写新跟进 / 添加商机」不是原型的行内动作，
 * 放到工具栏的「更多操作」里给勾选行用，避免行内按钮过多把列撑爆。
 */
const baseColumns = computed(() =>
  buildContactColumns({
    onCall: row => handleCall(row),
    onSms: row => goSms(row),
    onEdit: hasAuth(CONTACT_PERMS.edit.code) ? row => openEdit(row) : undefined,
    onRemove: hasAuth(CONTACT_PERMS.remove.code) ? row => handleRemove(row) : undefined
  })
);

/**
 * 套用列设置后的表格列（操作列固定显示，不参与列设置）。
 * 20261027-chenweihua：前面加勾选列 —— 原型工具栏有「全选 / 反选」，
 * 页面上按勾选写跟进的批量动作靠它驱动，没有勾选列就是死按钮。
 */
const columns = computed(() =>
  applyCrmColumnState([crmSelectionColumn(), ...baseColumns.value], columnState.value, ['actions'])
);

/** 导出列 = 当前可见列（不含操作列），表头文案与页面上看到的一致 */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return CONTACT_COLUMN_DEFS.filter(column => visible.has(column.key)).map(column => ({
    key: column.key,
    title: column.title
  }));
});

/**
 * 「更多操作」下拉项。
 *
 * 20261027-chenweihua：写跟进走的是跟进域的权限点（crm:followup:add），
 * 联系人页拿的是跟进域的权限码 —— 没有这个权限的人不该看到「写跟进」入口。
 */
const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(FOLLOWUP_PERMS.add.code)) options.push({ label: '写跟进', key: 'followup' });
  options.push({ label: '添加商机', key: 'opportunity' });
  return options;
});

function handleMore(key: string): void {
  if (key === 'followup') {
    followupSelected();
    return;
  }
  opportunitySelected();
}

const rowKey = (row: CrmContact): string => row.id;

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

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    // 20261030-chenweihua（BP-02）：排序交给服务端，改了排序就回服务端重查
    loadData().catch(() => undefined);
  }
);

onMounted(() => {
  // 关键词是列表页之间共享的（store 里的 keyword），进页面先接上
  filters.value = { ...createEmptyContactFilters(), keyword: store.keyword };
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="联系人列表" description="联系人是客户的门面：手机、微信、职位决定你能不能约到人。">
    <!-- 原型的一层页签 -->
    <NTabs :value="activeTab" type="line" class="crm-contact-list__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in CONTACT_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <!-- 原型的主筛选行 -->
    <CrmContactFilterBar
      :filters="filters"
      :loading="loading"
      @update:filters="v => (filters = v)"
      @search="handleSearch"
      @reset="handleReset"
    />

    <CrmListToolbar
      :sort-state="sortState"
      module="contact"
      :column-state="columnState"
      list="list"
      :view-mode="viewMode"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="联系人列表"
      :sort-fields="CONTACT_SORT_FIELDS"
      :column-defs="CONTACT_COLUMN_DEFS"
      :default-column-keys="CONTACT_DEFAULT_COLUMN_KEYS"
      :show-batch-edit="false"
      :batch-disabled="!checkedRowKeys.length"
      @update:sort-state="v => (sortState = v)"
      @update:column-state="v => (columnState = v)"
      @update:view-mode="v => (viewMode = v)"
      @add="openCreate"
      @import="handleImport"
    >
      <template #actions>
        <NButton :disabled="!checkedRowKeys.length" @click="goSmsSelected">发送短信</NButton>
        <NButton @click="selectAll">全选</NButton>
        <NButton @click="invertSelection">反选</NButton>
        <NDropdown :options="moreOptions" @select="handleMore">
          <NButton>更多操作</NButton>
        </NDropdown>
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
    >
      <template #empty>
        <NEmpty description="暂无联系人" size="small">
          <div class="crm-contact-list__sample">
            <NText depth="3">原型示例（仅供对照，不是真实数据）：</NText>
            <div v-for="line in CONTACT_PROTOTYPE_SAMPLE" :key="line" class="crm-contact-list__sample-row">
              {{ line }}
            </div>
          </div>
        </NEmpty>
      </template>
    </NDataTable>

    <CrmCardList
      v-else
      :rows="rows as unknown as Record<string, unknown>[]"
      :loading="loading"
      :checked-keys="checkedRowKeys"
      :row-key="row => String(row.id)"
      @update:checked-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #title="{ row }">
        <span class="crm-contact-list__card-title">{{ (row as unknown as CrmContact).contactName }}</span>
      </template>
      <template #default="{ row }">
        <NDivider />
        <p>关联客户：{{ (row as unknown as CrmContact).customerName || '—' }}</p>
        <p>手机号码：{{ (row as unknown as CrmContact).phone || '—' }}</p>
        <p>角色：{{ (row as unknown as CrmContact).role || '—' }}</p>
        <p>最后联系：{{ (row as unknown as CrmContact).lastContactTime || '—' }}</p>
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
    />

    <CrmContactFormModal
      :show="formShow"
      :contact="editingContact"
      @update:show="v => (formShow = v)"
      @saved="afterWrite"
    />
    <CrmFollowupFormModal
      :show="followupShow"
      biz-type="customer"
      :biz-id="followupContact?.customerId ?? ''"
      :biz-name="followupContact?.contactName"
      @update:show="v => (followupShow = v)"
      @saved="afterWrite"
    />
    <CrmImportWizard :show="importShow" module="contact" @update:show="v => (importShow = v)" @imported="afterWrite" />
  </CrmPageShell>
</template>

<style scoped>
.crm-contact-list__tabs {
  margin-bottom: 12px;
}

.crm-contact-list__card-title {
  font-weight: 600;
}
</style>
