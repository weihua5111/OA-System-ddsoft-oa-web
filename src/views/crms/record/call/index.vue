<script setup lang="ts">
/**
 * 通话记录（结构级 1:1 对齐原型《通话记录_1》）
 *
 * 20261027-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：全部记录 / 我的记录 / 下属记录（原型截图第一行，顺序照抄）。
 *
 * <p><b>筛选行</b>：搜索关键词 / 时间范围 / 通话人员 / 查询 / 重置
 * （原型的「通话人员」「时间范围」两个条件在 Axure 里没有坐标，是折叠在高级搜索里的，
 * 但截图上它们与「搜索关键词」并排排在筛选行，所以按截图摆）。
 * 后端另外还支持「关联业务 / 呼叫类型 / 接通状态」三个条件，原型筛选行上放不下，
 * 收进右端的「高级搜索」浮层，不占主筛选行的位置。
 *
 * <p><b>工具栏</b>：只有「下载⌄」（Axure 注释写明下拉项是 下载全部 / 下载所选，
 * 并注明「下载文件至少需选择1条数据」）。原型这一页没有「排序 / 列表」。
 *
 * <p><b>底栏</b>：全选 / 反选 / 更多操作⌄（下拉项「删除记录」）+ 分页器。
 *
 * <p><b>列</b>：通话人员 / 呼叫时间 / 呼叫类型 / 呼叫对象 / 呼叫号码 / 通话时长 / 操作（播放 · 下载 · 删除）。
 *
 * <p><b>已知差距（后端缺字段 / 缺入参）**：
 * - 「我的记录 / 下属记录」与「通话人员」筛选：后端通话记录表没有 owner_id，
 *   CallRecordQuery.ownerId 也不参与过滤，只有 dept_id 生效而记录里存的是「通话人」的部门。
 *   所以这三处口径当前只能在前端对**已加载的这一页**做过滤，页面上写明；
 * - 「呼叫对象」原型是被叫人姓名，后端没有该字段，显示关联业务名称；
 * - 「播放 / 下载」后端只给录音地址字符串，没有专门的播放 / 下载接口，两者都指向这个地址。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { crmCallRecordApi } from '@/service/api/crms';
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
import type { CrmBizType, CrmCallRecord, CrmCallRecordQuery, CrmCallStatus } from '@/types/api/crms';
import { CRM_BIZ_TYPE_LABEL, CRM_CALL_STATUS_LABEL } from '@/types/api/crms';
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
import { CALL_RECORD_CSV_COLUMNS, buildCallRecordColumns } from './callColumns';

defineOptions({ name: 'CrmCallRecordList' });

const store = useCrmStore();
const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();
const { hasAuth } = useAuth();

const rows = ref<CrmCallRecord[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const optionFailed = ref(false);

/** 当前页签 */
const activeTab = ref<ScopeTabKey>('all');
/** 筛选模型（主筛选行只放原型有的三个条件） */
const filters = ref({
  keyword: '',
  dateRange: null as [string, string] | null,
  personIds: [] as string[]
});
/** 高级搜索浮层里的三个后端条件 */
const advanced = ref({
  bizType: null as CrmBizType | null,
  status: null as CrmCallStatus | null
});

const bizTypeOptions = buildCrmOptions(CRM_BIZ_TYPE_LABEL);
const statusOptions = buildCrmOptions(CRM_CALL_STATUS_LABEL);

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

/** 页签取数口径 */
const scopePlan = computed(() =>
  resolveScope(activeTab.value, {
    currentUserId: currentUserId.value,
    currentDeptId: currentDeptId.value,
    supportsCreatorId: false
  })
);

/** 人员多选取数口径 */
const personPlan = computed(() => resolvePerson(selectedPersons.value, false));

/** 组装查询条件 */
function buildQuery(): CrmCallRecordQuery {
  return {
    pageNum: page.value,
    pageSize: pageSize.value,
    keyword: filters.value.keyword.trim() || undefined,
    bizType: advanced.value.bizType ?? undefined,
    status: advanced.value.status ?? undefined,
    dateStart: filters.value.dateRange ? filters.value.dateRange[0] : undefined,
    dateEnd: filters.value.dateRange ? filters.value.dateRange[1] : undefined
  };
}

/** 导出用的筛选条件（不带分页，导的是整个筛选结果） */
const exportQuery = computed<Record<string, unknown>>(() => {
  const query = buildQuery();
  return {
    keyword: query.keyword,
    bizType: query.bizType,
    status: query.status,
    dateStart: query.dateStart,
    dateEnd: query.dateEnd
  };
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmCallRecordApi.page(buildQuery());
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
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

/**
 * 表格真正展示的行。
 *
 * 20261027-chenweihua：后端没有「操作人」入参，「我的记录 / 下属记录 / 通话人员」
 * 三个口径只能落在前端 —— 只过滤已加载的这一页，并在页面上写明。
 */
const displayRows = computed<CrmCallRecord[]>(() => {
  let list = rows.value;
  if (scopePlan.value.clientOnly) {
    list = filterRowsByScope(list, activeTab.value, {
      getters: { userId: row => row.callerId, deptId: row => row.deptId },
      currentUserId: currentUserId.value,
      currentDeptId: currentDeptId.value
    });
  }
  if (personPlan.value.clientNames.length) {
    list = filterRowsByPersonName(list, personPlan.value.clientNames, row => row.callerName);
  }
  return list;
});

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = { keyword: '', dateRange: null, personIds: [] };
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

/** 删除一行 */
function handleRemove(row: CrmCallRecord): void {
  dialog.warning({
    title: '删除通话记录',
    content: `确认删除 ${row.callerName ?? '该'} 的这条通话记录？删除为逻辑删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmCallRecordApi.remove(row.id);
        message.success('已删除通话记录');
        store.bump();
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 删除勾选行 */
async function handleRemoveSelected(): Promise<void> {
  const targets = displayRows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  dialog.warning({
    title: '删除通话记录',
    content: `确认删除勾选的 ${targets.length} 条通话记录？删除为逻辑删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const results = await Promise.allSettled(targets.map(row => crmCallRecordApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 条，${failed} 条失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 条通话记录`);
        }
        checkedRowKeys.value = [];
        store.bump();
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

/** 更多操作⌄ */
const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(RECORD_PERMS.call.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function handleMoreSelect(key: string): void {
  if (key === 'remove') {
    handleRemoveSelected().catch(() => undefined);
  }
}

/* ---------------- 下载⌄（下载全部 / 下载所选） ---------------- */

const exportRef = ref<{ submit: () => Promise<void> } | null>(null);

const downloadOptions = [
  { label: '下载全部', key: 'all' },
  { label: '下载所选', key: 'selected' }
];

async function handleDownloadSelect(key: string): Promise<void> {
  if (key === 'all') {
    await exportRef.value?.submit();
    return;
  }
  if (!checkedRowKeys.value.length) {
    message.warning('下载文件至少需选择1条数据');
    return;
  }
  const targets = displayRows.value.filter(row => checkedRowKeys.value.includes(row.id));
  exportCrmCsv(targets, CALL_RECORD_CSV_COLUMNS, buildCrmExportFileName('通话记录'));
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

const baseColumns = computed(() => buildCallRecordColumns({ onRemove: handleRemove }));

const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'call-record',
  list: 'list',
  fixedKeys: ['actions'],
  selection: true
});

const rowKey = (row: CrmCallRecord): string => row.id;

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
  <CrmPageShell title="通话记录" description="呼入呼出的通话明细与接通情况，只读">
    <!-- 原型的一层页签：全部记录 / 我的记录 / 下属记录 -->
    <NTabs :value="activeTab" type="line" class="crm-call-record__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in SCOPE_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <div class="crm-call-record__filter-row crm-filter-row">
      <NSpace :size="8" align="center" :wrap="true">
        <NInput
          :value="filters.keyword"
          placeholder="搜索关键词"
          clearable
          class="crm-call-record__item crm-call-record__item--wide"
          @update:value="v => (filters.keyword = v)"
          @keyup:enter="handleSearch"
        />
        <NDatePicker
          :formatted-value="filters.dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-call-record__item crm-call-record__item--date"
          @update:formatted-value="v => (filters.dateRange = v)"
        />
        <NSelect
          :value="filters.personIds"
          :options="userOptions"
          multiple
          filterable
          clearable
          placeholder="通话人员"
          class="crm-call-record__item crm-call-record__item--person"
          @update:value="v => (filters.personIds = v)"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>

      <!-- 原型筛选行只放三个条件，后端另外支持的三个收在这个浮层里 -->
      <NPopover trigger="click" placement="bottom-end">
        <template #trigger>
          <NButton text type="primary" class="crm-call-record__advanced">高级搜索</NButton>
        </template>
        <div class="crm-call-record__advanced-panel">
          <NSpace :size="8" align="center" :wrap="true">
            <NSelect
              :value="advanced.bizType"
              :options="bizTypeOptions"
              clearable
              placeholder="关联业务"
              class="crm-call-record__item"
              @update:value="v => (advanced.bizType = v)"
            />
            <NSelect
              :value="advanced.status"
              :options="statusOptions"
              clearable
              placeholder="接通状态"
              class="crm-call-record__item"
              @update:value="v => (advanced.status = v)"
            />
            <NButton type="primary" size="small" @click="handleSearch">确定</NButton>
          </NSpace>
        </div>
      </NPopover>
    </div>

    <NAlert v-if="scopePlan.note" type="warning" :bordered="false" size="small" class="crm-call-record__tip">
      {{ scopePlan.note }}
    </NAlert>
    <NAlert v-if="personPlan.note" type="warning" :bordered="false" size="small" class="crm-call-record__tip">
      {{ personPlan.note }}
    </NAlert>
    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-call-record__tip">
      人员下拉数据加载失败，「通话人员」筛选暂时无法选择。
    </NAlert>

    <CrmListToolbar
      module="call-record"
      list="list"
      :column-state="columnState"
      :export-columns="exportColumns"
      export-file-name="通话记录"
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
        <NDropdown :options="downloadOptions" trigger="click" @select="handleDownloadSelect">
          <NButton>下载 ▾</NButton>
        </NDropdown>
      </template>
    </CrmListToolbar>

    <NDataTable
      class="crm-call-record__table"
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
        <NEmpty description="暂无通话记录" size="small" />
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

    <!-- 原型的导出是下拉菜单（下载全部 / 下载所选），这里只借用它的进度面板 -->
    <CrmExportDropdown
      ref="exportRef"
      trigger="hidden"
      module="call-record"
      :query="exportQuery"
      :columns="exportColumns"
      file-name="通话记录"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-call-record__tabs {
  margin-bottom: 12px;
}

.crm-call-record__filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-call-record__item {
  width: 160px;
}

.crm-call-record__item--wide {
  width: 220px;
}

.crm-call-record__item--date {
  width: 260px;
}

.crm-call-record__item--person {
  width: 200px;
}

.crm-call-record__advanced-panel {
  padding: 4px 2px;
}

.crm-call-record__tip {
  margin-bottom: 12px;
}
</style>
