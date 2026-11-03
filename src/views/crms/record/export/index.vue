<script setup lang="ts">
/**
 * 导出记录（结构级 1:1 对齐原型《导出记录》）
 *
 * 20261027-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：全部记录 / 我的记录 / 下属记录。
 *
 * <p><b>筛选行</b>：时间范围 / 操作人员 / 查询 / 重置（顺序按截图：时间范围在左）。
 * 后端另外支持「导出模块 / 处理状态」，收进右端的「高级搜索」浮层。
 *
 * <p><b>工具栏</b>：原型这一页**没有工具栏行**，所以不渲染。
 *
 * <p><b>列</b>：操作人员 / 导出类型 / 数据条数 / 导出时间 / 操作（下载 · 删除）。
 *
 * <p><b>底栏</b>：全选 / 反选 / 更多操作⌄（下拉项「删除记录」）+ 分页器。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { crmExportRecordApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmExportRecord, CrmExportRecordQuery, CrmRecordStatus } from '@/types/api/crms';
import { CRM_RECORD_STATUS_LABEL } from '@/types/api/crms';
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
import { buildExportRecordColumns } from './exportColumns';

defineOptions({ name: 'CrmExportRecordList' });

const store = useCrmStore();
const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();
const { hasAuth } = useAuth();

const rows = ref<CrmExportRecord[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const optionFailed = ref(false);

/** 当前页签 */
const activeTab = ref<ScopeTabKey>('all');
/** 主筛选行（原型两个条件，顺序按截图：时间范围 → 操作人员） */
const filters = ref({
  dateRange: null as [string, string] | null,
  personIds: [] as string[]
});
/** 高级搜索浮层 */
const advanced = ref({
  module: null as string | null,
  status: null as CrmRecordStatus | null
});

const statusOptions = buildCrmOptions(CRM_RECORD_STATUS_LABEL);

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

/** 页签取数口径（导出记录有 creator_id，后端能精确过滤） */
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
function buildQuery(): CrmExportRecordQuery {
  const query: CrmExportRecordQuery = {
    pageNum: page.value,
    pageSize: pageSize.value,
    module: advanced.value.module ?? undefined,
    status: advanced.value.status ?? undefined,
    dateStart: filters.value.dateRange ? filters.value.dateRange[0] : undefined,
    dateEnd: filters.value.dateRange ? filters.value.dateRange[1] : undefined
  };
  const creatorId = personPlan.value.creatorId ?? scopePlan.value.creatorId;
  if (creatorId) query.creatorId = creatorId;
  if (scopePlan.value.deptId) query.deptId = scopePlan.value.deptId;
  return query;
}

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmExportRecordApi.page(buildQuery());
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
const displayRows = computed<CrmExportRecord[]>(() => {
  let list = rows.value;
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
  filters.value = { dateRange: null, personIds: [] };
  advanced.value = { module: null, status: null };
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

function handleRemove(row: CrmExportRecord): void {
  dialog.warning({
    title: '删除导出记录',
    content: '确认删除这条导出记录？删除为逻辑删除。',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmExportRecordApi.remove(row.id);
        message.success('已删除导出记录');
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
    title: '删除导出记录',
    content: `确认删除勾选的 ${targets.length} 条导出记录？删除为逻辑删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const results = await Promise.allSettled(targets.map(row => crmExportRecordApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 条，${failed} 条失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 条导出记录`);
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
  if (hasAuth(RECORD_PERMS.exportRecord.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function handleMoreSelect(key: string): void {
  if (key === 'remove') {
    handleRemoveSelected().catch(() => undefined);
  }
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

const baseColumns = computed(() => buildExportRecordColumns({ onRemove: handleRemove }));

const { columns } = useCrmListColumns({
  baseColumns,
  module: 'export-record',
  list: 'list',
  fixedKeys: ['actions'],
  selection: true
});

const rowKey = (row: CrmExportRecord): string => row.id;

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
  <CrmPageShell title="导出记录" description="各模块导出任务的结果与文件下载，只读">
    <NTabs :value="activeTab" type="line" class="crm-export-record__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in SCOPE_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <div class="crm-export-record__filter-row crm-filter-row">
      <NSpace :size="8" align="center" :wrap="true">
        <NDatePicker
          :formatted-value="filters.dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-export-record__item crm-export-record__item--date"
          @update:formatted-value="v => (filters.dateRange = v)"
        />
        <NSelect
          :value="filters.personIds"
          :options="userOptions"
          multiple
          filterable
          clearable
          placeholder="操作人员"
          class="crm-export-record__item crm-export-record__item--person"
          @update:value="v => (filters.personIds = v)"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>

      <NPopover trigger="click" placement="bottom-end">
        <template #trigger>
          <NButton text type="primary" class="crm-export-record__advanced">高级搜索</NButton>
        </template>
        <div class="crm-export-record__advanced-panel">
          <NSpace :size="8" align="center" :wrap="true">
            <NInput
              :value="advanced.module"
              placeholder="导出模块"
              clearable
              class="crm-export-record__item"
              @update:value="v => (advanced.module = v)"
            />
            <NSelect
              :value="advanced.status"
              :options="statusOptions"
              clearable
              placeholder="处理状态"
              class="crm-export-record__item"
              @update:value="v => (advanced.status = v)"
            />
            <NButton type="primary" size="small" @click="handleSearch">确定</NButton>
          </NSpace>
        </div>
      </NPopover>
    </div>

    <NAlert v-if="scopePlan.note" type="warning" :bordered="false" size="small" class="crm-export-record__tip">
      {{ scopePlan.note }}
    </NAlert>
    <NAlert v-if="personPlan.note" type="warning" :bordered="false" size="small" class="crm-export-record__tip">
      {{ personPlan.note }}
    </NAlert>
    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-export-record__tip">
      人员下拉数据加载失败，「操作人员」筛选暂时无法选择。
    </NAlert>

    <NDataTable
      class="crm-export-record__table"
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
        <NEmpty description="暂无导出记录" size="small" />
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
  </CrmPageShell>
</template>

<style scoped>
.crm-export-record__tabs {
  margin-bottom: 12px;
}

.crm-export-record__filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-export-record__item {
  width: 160px;
}

.crm-export-record__item--date {
  width: 260px;
}

.crm-export-record__item--person {
  width: 200px;
}

.crm-export-record__advanced-panel {
  padding: 4px 2px;
}

.crm-export-record__tip {
  margin-bottom: 12px;
}
</style>
