<script setup lang="ts">
/**
 * 短信记录（结构级 1:1 对齐原型《短信记录_1》）
 *
 * 20261027-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：全部记录 / 我的记录 / 下属记录。
 *
 * <p><b>筛选行</b>：搜索关键词 / 时间范围 / 发送人员 / 查询 / 重置。
 * 后端另外支持「关联业务 / 发送状态」，收进右端的「高级搜索」浮层。
 *
 * <p><b>工具栏</b>：只有「导出⌄」（Axure 注释写明下拉项是 当前分类 / 选中数据，
 * 并注明「导出数据至少需选择1条数据」）。原型这一页没有「排序 / 列表」。
 *
 * <p><b>底栏</b>：全选 / 反选 / 更多操作⌄（下拉项「删除记录」）+ 分页器。
 *
 * <p><b>列</b>：发送人员 / 发送时间 / 接收对象 / 接收号码 / 短信内容 / 操作（删除）。
 *
 * <p><b>已知差距**：
 * - 「接收对象」原型是接收人姓名，后端短信记录表没有该字段，显示关联业务名称；
 * - 「当前分类」走后端全量导出任务；「选中数据」后端导出任务只接受筛选条件、
 *   不接受 id 集合，所以选中数据在前端导出成 CSV（只导勾选的那些行）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { crmSmsRecordApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import { buildCrmExportFileName, exportCrmCsv } from '@/views/crms/utils/export';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmBizType, CrmSmsRecord, CrmSmsRecordQuery, CrmSmsSendStatus } from '@/types/api/crms';
import { CRM_BIZ_TYPE_LABEL, CRM_SMS_SEND_STATUS_LABEL } from '@/types/api/crms';
import { RECORD_PERMS } from '@/views/crms/record/perms';
import {
  SCOPE_TABS,
  filterRowsByPersonName,
  filterRowsByScope,
  resolvePerson,
  resolveScope
} from '@/views/crms/utils/scope-filter';
import type { ScopeTabKey } from '@/views/crms/utils/scope-filter';
import { crmScrollX } from '@/views/crms/utils/column';
import { SMS_RECORD_CSV_COLUMNS, buildSmsRecordColumns } from './smsColumns';

defineOptions({ name: 'CrmSmsRecordList' });

const store = useCrmStore();
const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();
const { hasAuth } = useAuth();

const rows = ref<CrmSmsRecord[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const optionFailed = ref(false);

/** 当前页签 */
const activeTab = ref<ScopeTabKey>('all');
/** 主筛选行（原型三个条件） */
const filters = ref({
  keyword: '',
  contentKeyword: '',
  dateRange: null as [string, string] | null,
  personIds: [] as string[]
});
/** 高级搜索浮层 */
const advanced = ref({
  bizType: null as CrmBizType | null,
  status: null as CrmSmsSendStatus | null
});

const bizTypeOptions = buildCrmOptions(CRM_BIZ_TYPE_LABEL);
const statusOptions = buildCrmOptions(CRM_SMS_SEND_STATUS_LABEL);

/** 当前登录人 id */
const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? '' : String(userId);
});

/** 当前登录人部门 id（人员目录里反查；登录态里没有部门字段） */
const currentDeptId = computed(() => {
  const me = userOptions.value.find(item => item.value === currentUserId.value);
  return me?.deptId ?? '';
});

/** 已选人员（多选） */
const selectedPersons = computed<CrmPickerOption[]>(() =>
  filters.value.personIds
    .map(id => userOptions.value.find(item => item.value === id))
    .filter((item): item is CrmPickerOption => Boolean(item))
);

/** 页签取数口径（短信记录有 creator_id，后端能精确过滤） */
const scopePlan = computed(() =>
  resolveScope(activeTab.value, {
    currentUserId: currentUserId.value,
    currentDeptId: currentDeptId.value,
    supportsCreatorId: true
  })
);

/** 人员多选取数口径 */
const personPlan = computed(() => resolvePerson(selectedPersons.value, true));

/** 组装查询条件 */
function buildQuery(): CrmSmsRecordQuery {
  const query: CrmSmsRecordQuery = {
    pageNum: page.value,
    pageSize: pageSize.value,
    keyword: filters.value.keyword.trim() || undefined,
    bizType: advanced.value.bizType ?? undefined,
    status: advanced.value.status ?? undefined,
    dateStart: filters.value.dateRange ? filters.value.dateRange[0] : undefined,
    dateEnd: filters.value.dateRange ? filters.value.dateRange[1] : undefined
  };
  // 页签口径优先；用户显式选了人时以用户选的为准
  const creatorId = personPlan.value.creatorId ?? scopePlan.value.creatorId;
  if (creatorId) query.creatorId = creatorId;
  if (scopePlan.value.deptId) query.deptId = scopePlan.value.deptId;
  return query;
}

/** 导出用的筛选条件 */
const exportQuery = computed<Record<string, unknown>>(() => {
  const query = buildQuery();
  return {
    keyword: query.keyword,
    bizType: query.bizType,
    status: query.status,
    creatorId: query.creatorId,
    deptId: query.deptId,
    dateStart: query.dateStart,
    dateEnd: query.dateEnd
  };
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmSmsRecordApi.page(buildQuery());
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  try {
    userOptions.value = await fetchCrmUserOptions();
  } catch {
    // 20261027-chenweihua：失败已冒泡，不塞空数组假装「没有可选人员」。
    optionFailed.value = true;
  }
}

/** 表格真正展示的行（多选人员时后端表达不了，落在前端） */
const displayRows = computed<CrmSmsRecord[]>(() => {
  let list = rows.value;
  // 20261030-chenweihua：「内容关键词」后端没有入参，只对已加载的这一页生效
  const contentKeyword = filters.value.contentKeyword.trim();
  if (contentKeyword) {
    list = list.filter(row => (row.content ?? '').includes(contentKeyword));
  }
  if (scopePlan.value.clientOnly) {
    list = filterRowsByScope(list, activeTab.value, {
      getters: { userId: row => row.creatorId, deptId: row => row.deptId },
      currentUserId: currentUserId.value,
      currentDeptId: currentDeptId.value
    });
  }
  if (personPlan.value.clientNames.length) {
    list = filterRowsByPersonName(list, personPlan.value.clientNames, row => row.creatorName);
  }
  return list;
});

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = { keyword: '', contentKeyword: '', dateRange: null, personIds: [] };
  advanced.value = { bizType: null, status: null };
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleTabChange(value: string): void {
  activeTab.value = value as ScopeTabKey;
  checkedRowKeys.value = [];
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

/* ---------------- 删除 ---------------- */

function handleRemove(row: CrmSmsRecord): void {
  dialog.warning({
    title: '删除短信记录',
    content: '确认删除这条短信记录？删除为逻辑删除。',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmSmsRecordApi.remove(row.id);
        message.success('已删除短信记录');
        store.bump();
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

async function handleRemoveSelected(): Promise<void> {
  const targets = displayRows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  dialog.warning({
    title: '删除短信记录',
    content: `确认删除勾选的 ${targets.length} 条短信记录？删除为逻辑删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const results = await Promise.allSettled(targets.map(row => crmSmsRecordApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 条，${failed} 条失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 条短信记录`);
        }
        checkedRowKeys.value = [];
        store.bump();
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(RECORD_PERMS.sms.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function handleMoreSelect(key: string): void {
  if (key === 'remove') {
    handleRemoveSelected().catch(() => undefined);
  }
}

/* ---------------- 导出⌄（当前分类 / 选中数据） ---------------- */

const exportRef = ref<{ submit: () => Promise<void> } | null>(null);

const exportMenuOptions = [
  { label: '当前分类', key: 'category' },
  { label: '选中数据', key: 'selected' }
];

async function handleExportSelect(key: string): Promise<void> {
  if (key === 'category') {
    await exportRef.value?.submit();
    return;
  }
  if (!checkedRowKeys.value.length) {
    message.warning('导出数据至少需选择1条数据');
    return;
  }
  const targets = displayRows.value.filter(row => checkedRowKeys.value.includes(row.id));
  exportCrmCsv(targets, SMS_RECORD_CSV_COLUMNS, buildCrmExportFileName('短信记录'));
}

/* ---------------- 全选 / 反选 ---------------- */

function handleSelectAll(): void {
  checkedRowKeys.value = displayRows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = displayRows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/* ---------------- 列 ---------------- */

const baseColumns = computed(() => buildSmsRecordColumns({ onRemove: handleRemove }));

const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'sms-record',
  list: 'list',
  fixedKeys: ['actions'],
  selection: true
});

const rowKey = (row: CrmSmsRecord): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

onMounted(() => {
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="短信记录" description="短信发送的明细与发送状态，只读">
    <NTabs :value="activeTab" type="line" class="crm-sms-record__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in SCOPE_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <div class="crm-sms-record__filter-row crm-filter-row">
      <NSpace :size="8" align="center" :wrap="true">
        <NInput
          :value="filters.keyword"
          placeholder="搜索关键词"
          clearable
          class="crm-sms-record__item crm-sms-record__item--wide"
          @update:value="v => (filters.keyword = v)"
          @keyup:enter="handleSearch"
        />
        <NInput
          :value="filters.contentKeyword"
          placeholder="内容关键词"
          clearable
          class="crm-sms-record__item"
          @update:value="v => (filters.contentKeyword = v)"
          @keyup:enter="handleSearch"
        />
        <NDatePicker
          :formatted-value="filters.dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-sms-record__item crm-sms-record__item--date"
          @update:formatted-value="v => (filters.dateRange = v)"
        />
        <NSelect
          :value="filters.personIds"
          :options="userOptions"
          multiple
          filterable
          clearable
          placeholder="发送人员"
          class="crm-sms-record__item crm-sms-record__item--person"
          @update:value="v => (filters.personIds = v)"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>

      <NPopover trigger="click" placement="bottom-end">
        <template #trigger>
          <NButton text type="primary" class="crm-sms-record__advanced">高级搜索</NButton>
        </template>
        <div class="crm-sms-record__advanced-panel">
          <NSpace :size="8" align="center" :wrap="true">
            <NSelect
              :value="advanced.bizType"
              :options="bizTypeOptions"
              clearable
              placeholder="关联业务"
              class="crm-sms-record__item"
              @update:value="v => (advanced.bizType = v)"
            />
            <NSelect
              :value="advanced.status"
              :options="statusOptions"
              clearable
              placeholder="发送状态"
              class="crm-sms-record__item"
              @update:value="v => (advanced.status = v)"
            />
            <NButton type="primary" size="small" @click="handleSearch">确定</NButton>
          </NSpace>
        </div>
      </NPopover>
    </div>

    <NAlert v-if="scopePlan.note" type="warning" :bordered="false" size="small" class="crm-sms-record__tip">
      {{ scopePlan.note }}
    </NAlert>
    <NAlert v-if="personPlan.note" type="warning" :bordered="false" size="small" class="crm-sms-record__tip">
      {{ personPlan.note }}
    </NAlert>
    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-sms-record__tip">
      人员下拉数据加载失败，「发送人员」筛选暂时无法选择。
    </NAlert>

    <CrmListToolbar
      module="sms-record"
      list="list"
      :column-state="columnState"
      :export-columns="exportColumns"
      export-file-name="短信记录"
      :column-defs="columnDefs"
      :show-add="false"
      :show-import="false"
      :show-export="false"
      :show-sort="false"
      :show-column-setting="false"
      :show-batch-edit="false"
      :show-view-switch="false"
      @update:column-state="v => (columnState = v)"
    >
      <template #actions>
        <NDropdown :options="exportMenuOptions" trigger="click" @select="handleExportSelect">
          <NButton>导出 ▾</NButton>
        </NDropdown>
      </template>
    </CrmListToolbar>

    <NDataTable
      class="crm-sms-record__table"
      size="small"
      :bordered="false"
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="displayRows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
      remote
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #empty>
        <NEmpty description="暂无短信记录" size="small" />
      </template>
    </NDataTable>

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

    <CrmExportDropdown
      ref="exportRef"
      trigger="hidden"
      module="sms-record"
      :query="exportQuery"
      :columns="exportColumns"
      file-name="短信记录"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-sms-record__tabs {
  margin-bottom: 12px;
}

.crm-sms-record__filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-sms-record__item {
  width: 160px;
}

.crm-sms-record__item--wide {
  width: 220px;
}

.crm-sms-record__item--date {
  width: 260px;
}

.crm-sms-record__item--person {
  width: 200px;
}

.crm-sms-record__advanced-panel {
  padding: 4px 2px;
}

.crm-sms-record__tip {
  margin-bottom: 12px;
}
</style>
