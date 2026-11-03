<script setup lang="ts">
/**
 * 导入记录（结构级 1:1 对齐原型《导入记录》）
 *
 * 20261027-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：全部记录 / 我的记录 / 下属记录。
 *
 * <p><b>筛选行</b>：时间范围 / 操作人员 / 查询 / 重置。
 * 注意顺序 —— 原型截图里「时间范围」在左、「操作人员」在右，与通话记录那两页
 * （搜索关键词 / 时间范围 / 通话人员）不同，这里按截图摆。
 * 后端另外支持「导入模块 / 处理状态」，收进右端的「高级搜索」浮层。
 *
 * <p><b>工具栏</b>：原型这一页**没有工具栏行**，所以不渲染。
 *
 * <p><b>列</b>：操作人员 / 导入类型 / 数据条数 / 导入时间。
 *
 * <p><b>底栏</b>：原型这一页只有分页器，没有「全选 / 反选 / 更多操作」，
 * 表格也没有勾选列 —— 这里如实照抄。
 *
 * <p><b>与导入流程的关系</b>：BP-06 之后，导入记录就是导入流程的流水 ——
 * 每一行对应一次导入（哪个模块、导了多少条、成功几条、失败几条、什么时候导的）。
 * 导入本身由各业务模块的「导入」按钮发起，这一页是它的查询视图。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { crmImportRecordApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuthStore } from '@/store/modules/auth';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmImportRecord, CrmImportRecordQuery, CrmRecordStatus } from '@/types/api/crms';
import { CRM_RECORD_STATUS_LABEL } from '@/types/api/crms';
import {
  SCOPE_TABS,
  filterRowsByPersonName,
  filterRowsByScope,
  resolvePerson,
  resolveScope
} from '@/views/crms/utils/scope-filter';
import type { ScopeTabKey } from '@/views/crms/utils/scope-filter';
import { crmScrollX } from '@/views/crms/utils/column';
import { buildImportRecordColumns } from './importColumns';

defineOptions({ name: 'CrmImportRecordList' });

const store = useCrmStore();
const authStore = useAuthStore();

const rows = ref<CrmImportRecord[]>([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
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

/** 页签取数口径（导入记录有 creator_id，后端能精确过滤） */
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
function buildQuery(): CrmImportRecordQuery {
  const query: CrmImportRecordQuery = {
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
    const res = await crmImportRecordApi.page(buildQuery());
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
const displayRows = computed<CrmImportRecord[]>(() => {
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

/* ---------------- 列 ---------------- */

const baseColumns = computed(() => buildImportRecordColumns());

const { columns } = useCrmListColumns({
  baseColumns,
  module: 'import-record',
  list: 'list',
  fixedKeys: ['actions']
});

const rowKey = (row: CrmImportRecord): string => row.id;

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
  <CrmPageShell title="导入记录" description="各模块数据导入任务的流水，只读">
    <NTabs :value="activeTab" type="line" class="crm-import-record__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in SCOPE_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <div class="crm-import-record__filter-row crm-filter-row">
      <NSpace :size="8" align="center" :wrap="true">
        <NDatePicker
          :formatted-value="filters.dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-import-record__item crm-import-record__item--date"
          @update:formatted-value="v => (filters.dateRange = v)"
        />
        <NSelect
          :value="filters.personIds"
          :options="userOptions"
          multiple
          filterable
          clearable
          placeholder="操作人员"
          class="crm-import-record__item crm-import-record__item--person"
          @update:value="v => (filters.personIds = v)"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>

      <NPopover trigger="click" placement="bottom-end">
        <template #trigger>
          <NButton text type="primary" class="crm-import-record__advanced">高级搜索</NButton>
        </template>
        <div class="crm-import-record__advanced-panel">
          <NSpace :size="8" align="center" :wrap="true">
            <NInput
              :value="advanced.module"
              placeholder="导入模块"
              clearable
              class="crm-import-record__item"
              @update:value="v => (advanced.module = v)"
            />
            <NSelect
              :value="advanced.status"
              :options="statusOptions"
              clearable
              placeholder="处理状态"
              class="crm-import-record__item"
              @update:value="v => (advanced.status = v)"
            />
            <NButton type="primary" size="small" @click="handleSearch">确定</NButton>
          </NSpace>
        </div>
      </NPopover>
    </div>

    <NAlert v-if="scopePlan.note" type="warning" :bordered="false" size="small" class="crm-import-record__tip">
      {{ scopePlan.note }}
    </NAlert>
    <NAlert v-if="personPlan.note" type="warning" :bordered="false" size="small" class="crm-import-record__tip">
      {{ personPlan.note }}
    </NAlert>
    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-import-record__tip">
      人员下拉数据加载失败，「操作人员」筛选暂时无法选择。
    </NAlert>

    <NDataTable
      class="crm-import-record__table"
      size="small"
      :bordered="false"
      :columns="columns"
      :data="displayRows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
      remote
      :pagination="false"
    >
      <template #empty>
        <NEmpty description="暂无导入记录" size="small" />
      </template>
    </NDataTable>

    <!-- 原型这一页的底栏只有分页器，没有全选 / 反选 / 更多操作 -->
    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :show-select="false"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-import-record__tabs {
  margin-bottom: 12px;
}

.crm-import-record__filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-import-record__item {
  width: 160px;
}

.crm-import-record__item--date {
  width: 260px;
}

.crm-import-record__item--person {
  width: 200px;
}

.crm-import-record__advanced-panel {
  padding: 4px 2px;
}

.crm-import-record__tip {
  margin-bottom: 12px;
}
</style>
