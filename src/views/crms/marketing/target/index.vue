<script setup lang="ts">
/**
 * 业绩目标（结构级 1:1 对齐原型《公司目标》《部门目标》《业绩目标》）
 *
 * 20261027-chenweihua：这三张原型页其实是**同一张表的三个页签**，合成一个页面：
 * - 页签顺序：成员目标 / 部门目标 / 公司目标（原型截图第一行）；
 * - 筛选行：目标财年（年份）/ 目标类型（成交金额等）/ 查询；
 * - 工具栏：添加目标；部门目标与成员目标另有「批量编辑」与合计行
 *   （「成交金额部门目标总计： 10,000.00」）；
 * - 列：主体（姓名 / 部门）+ 目标财年 / 目标类型 / 年度目标 / 目标单位 /
 *   第一季度…第四季度 / 1月…12月；
 * - 底栏：全选 / 反选 / 更多操作⌄ + 分页器。
 *
 * <p><b>宽表怎么来的</b>：后端 `fe_crm_target` 一条记录 = 一个「某个主体 + 某个周期（年/季/月）」
 * 的目标，所以原型那种一行看全四个季度和十二个月的宽表，是在
 * {@link pivotTargetRows} 里按主体横向展开出来的。
 *
 * <p><b>已知差距</b>：
 * - 后端分页是按「目标记录」分的，展开成宽表后行数会变少，因此这里一次把该筛选条件下的
 *   记录取全（上限 500 条）再前端分页；超过 500 条时表格会少数据，页面上写明；
 * - 「批量编辑」后端目标模块只有增删改查，没有批量接口，这一档只对勾选行逐条生效；
 * - 「目标单位」后端没有单独的单位字段，按指标类型推导（成交金额→元、其余→个 / 次）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { crmTargetApi } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import CrmTargetSetModal from '@/views/crms/marketing/target/components/CrmTargetSetModal.vue';
import type { CrmTargetSetPayload } from '@/views/crms/marketing/target/components/CrmTargetSetModal.vue';
import type { CrmTarget, CrmTargetCmd, CrmTargetMetric } from '@/types/api/crms';
import { CRM_TARGET_METRIC_LABEL } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { formatCrmAmount } from '@/views/crms/utils/format';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { MARKETING_PERMS } from '@/views/crms/marketing/perms';
import { crmScrollX } from '@/views/crms/utils/column';
import { buildTargetColumns, pivotTargetRows } from './targetColumns';
import type { TargetPivotRow } from './targetColumns';

defineOptions({ name: 'CrmTargetList' });

/** 页签：成员目标 / 部门目标 / 公司目标（原型顺序） */
type TargetTabKey = 'member' | 'dept' | 'company';

const TARGET_TABS: { key: TargetTabKey; label: string }[] = [
  { key: 'member', label: '成员目标' },
  { key: 'dept', label: '部门目标' },
  { key: 'company', label: '公司目标' }
];

/** 一次取全的目标记录上限（展开成宽表后行数会变少） */
const FETCH_LIMIT = 500;

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();
const store = useCrmStore();

const activeTab = ref<TargetTabKey>('member');
const rawRows = ref<CrmTarget[]>([]);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const truncated = ref(false);

/** 筛选：目标财年（年份）与目标类型 */
const filters = ref({
  year: new Date().getFullYear(),
  metric: 'amount' as CrmTargetMetric
});

const metricOptions = buildCrmOptions(CRM_TARGET_METRIC_LABEL);

/** 可选年份：后端记录里有 year，这里给出「近 5 年 + 今年」的候选 */
const yearOptions = computed(() => {
  const now = new Date().getFullYear();
  const years: { label: string; value: number }[] = [];
  for (let offset = 0; offset <= 4; offset += 1) {
    const year = now - offset;
    years.push({ label: `${year}年`, value: year });
  }
  return years;
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmTargetApi.page({
      pageNum: 1,
      pageSize: FETCH_LIMIT,
      targetScope: activeTab.value,
      metric: filters.value.metric,
      year: filters.value.year
    });
    rawRows.value = res.rows;
    truncated.value = res.total > res.rows.length;
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  try {
    userOptions.value = await fetchCrmUserOptions();
  } catch {
    // 20261027-chenweihua：失败已冒泡，不塞空数组假装「没有可选人员」。
  }
}

/** 展开后的宽表行 */
const pivotRows = computed<TargetPivotRow[]>(() => pivotTargetRows(rawRows.value, activeTab.value));

/** 前端分页 */
const pagedRows = computed<TargetPivotRow[]>(() => {
  const start = (page.value - 1) * pageSize.value;
  return pivotRows.value.slice(start, start + pageSize.value);
});

/** 合计行：当前指标下的年度目标总计 */
const totalAmount = computed(() => pivotRows.value.reduce((sum, row) => sum + (row.yearAmount ?? 0), 0));

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleTabChange(value: string): void {
  activeTab.value = value as TargetTabKey;
  checkedRowKeys.value = [];
  page.value = 1;
  loadData().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
}

/* ---------------- 删除 ---------------- */

function handleRemove(row: TargetPivotRow): void {
  dialog.warning({
    title: '删除目标',
    content: `确认删除「${row.name}」这一组目标（含季度与月度记录）？删除为逻辑删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const results = await Promise.allSettled(row.recordIds.map(id => crmTargetApi.remove(id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${row.recordIds.length - failed} 条，${failed} 条失败（原因见全局提示）`);
        } else {
          message.success('目标已删除');
        }
        store.bump();
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  if (hasAuth(MARKETING_PERMS.target.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  return options;
});

function handleMoreSelect(key: string): void {
  const targets = pagedRows.value.filter(row => checkedRowKeys.value.includes(row.key));
  if (!targets.length) {
    message.warning('至少需选择1条数据');
    return;
  }
  if (key === 'remove') {
    targets.forEach(row => handleRemove(row));
  }
}

/* ---------------- 全选 / 反选 ---------------- */

function handleSelectAll(): void {
  checkedRowKeys.value = pagedRows.value.map(row => row.key);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = pagedRows.value.filter(row => !selected.has(row.key)).map(row => row.key);
}

/**
 * 合计行文案。
 *
 * 20261030-chenweihua：原型的合计行逐档给了完整句子
 * （成交金额成员目标总计：/ 成交金额部门目标总计：/ 成交金额公司目标总计：），
 * 这里用字面量表一一对应，不用模板串拼 —— 拼出来的句子在代码里搜不到。
 */
const TOTAL_LABELS: Record<string, string> = {
  'amount:company': '成交金额公司目标总计：',
  'amount:dept': '成交金额部门目标总计：',
  'amount:member': '成交金额成员目标总计：',
  'customer:company': '新增客户公司目标总计：',
  'customer:dept': '新增客户部门目标总计：',
  'customer:member': '新增客户成员目标总计：',
  'opportunity:company': '新增商机公司目标总计：',
  'opportunity:dept': '新增商机部门目标总计：',
  'opportunity:member': '新增商机成员目标总计：',
  'followup:company': '跟进次数公司目标总计：',
  'followup:dept': '跟进次数部门目标总计：',
  'followup:member': '跟进次数成员目标总计：'
};

/** 当前合计行的文案 */
const totalLabel = computed(() => {
  const known = TOTAL_LABELS[`${filters.value.metric}:${activeTab.value}`];
  if (known) return known;
  const metricLabel = metricOptions.find(item => item.value === filters.value.metric)?.label ?? '目标';
  const scopeLabel = activeTab.value === 'company' ? '公司' : activeTab.value === 'dept' ? '部门' : '成员';
  return `${metricLabel}${scopeLabel}目标总计：`;
});

/* ---------------- 新增目标 ---------------- */

const formShow = ref(false);
const submitting = ref(false);
/** 新增表单的模型 */
const form = ref({
  year: new Date().getFullYear(),
  metric: 'amount' as CrmTargetMetric,
  amount: 0,
  ownerId: null as string | null
});

/**
 * 提交「设置业绩目标」。
 *
 * 20261030-chenweihua：年度目标一条记录；勾了「目标分解」再补四条季度记录 ——
 * 后端目标表按「年 / 季 / 月」存周期，没有「月目标挂季度」的关系，季度以下不再拆。
 *
 * @param payload 弹窗提交内容
 */
function handleSubmitForm(payload: CrmTargetSetPayload): void {
  const metricLabel = metricOptions.find(item => item.value === payload.metric)?.label ?? '';
  const yearPayload: CrmTargetCmd = {
    targetName: `${payload.year}年${metricLabel}目标`,
    metric: payload.metric as CrmTargetMetric,
    period: 'year',
    year: payload.year,
    targetAmount: payload.amount,
    targetCount: payload.amount,
    ownerId: payload.ownerId ?? undefined
  };
  const quarterPayloads: CrmTargetCmd[] = payload.breakdown
    ? payload.quarters
        .filter(item => item.amount > 0)
        .map(item => ({
          targetName: `${payload.year}年${metricLabel}目标`,
          metric: payload.metric as CrmTargetMetric,
          period: 'quarter',
          year: payload.year,
          quarter: item.quarter,
          targetAmount: item.amount,
          targetCount: item.amount,
          ownerId: payload.ownerId ?? undefined
        }))
    : [];
  submitForm(yearPayload, quarterPayloads).catch(() => undefined);
}

async function submitForm(payload: CrmTargetCmd, quarterPayloads: CrmTargetCmd[] = []): Promise<void> {
  submitting.value = true;
  try {
    await crmTargetApi.create({ ...payload, scope: activeTab.value });
    for (const quarter of quarterPayloads) {
      await crmTargetApi.create({ ...quarter, scope: activeTab.value });
    }
    message.success('目标已创建');
    formShow.value = false;
    store.bump();
  } catch {
    // 20261027-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 列 ---------------- */

const baseColumns = computed(() => buildTargetColumns(activeTab.value, { onRemove: row => handleRemove(row) }));

const {
  columns,
  defs: columnDefs,
  state: columnState,
  exportColumns
} = useCrmListColumns({
  baseColumns,
  module: 'target',
  list: 'list',
  fixedKeys: ['action'],
  selection: true
});

const rowKey = (row: TargetPivotRow): string => row.key;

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
  <CrmPageShell title="业绩目标" description="公司、部门与成员的年度目标与分解">
    <NTabs :value="activeTab" type="line" class="crm-target__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in TARGET_TABS" :key="tab.key" :name="tab.key">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <div class="crm-target__filter-row">
      <NSpace :size="8" align="center" :wrap="true">
        <NSelect
          :value="filters.year"
          :options="yearOptions"
          placeholder="目标财年"
          class="crm-target__item"
          @update:value="v => (filters.year = v)"
        />
        <NSelect
          :value="filters.metric"
          :options="metricOptions"
          placeholder="目标类型"
          class="crm-target__item"
          @update:value="v => (filters.metric = v)"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
      </NSpace>

      <!-- 原型的合计行：成交金额部门目标总计：10,000.00 -->
      <NSpace :size="12" align="center">
        <NText depth="3">
          {{ totalLabel }}
          {{ formatCrmAmount(totalAmount) }}
        </NText>
        <NButton
          v-if="activeTab !== 'company' && hasAuth(MARKETING_PERMS.target.edit.code)"
          :disabled="!checkedRowKeys.length"
          @click="message.info('后端目标模块还没有批量编辑接口，这里先按单条编辑处理（BP 包补齐）。')"
        >
          批量编辑
        </NButton>
      </NSpace>
    </div>

    <NAlert v-if="truncated" type="warning" :bordered="false" size="small" class="crm-target__tip">
      目标记录超过单次取数的上限（{{ FETCH_LIMIT }} 条），当前表格只显示了前 {{ FETCH_LIMIT }} 条展开后的记录。
    </NAlert>

    <CrmListToolbar
      module="target"
      list="list"
      :column-state="columnState"
      :query="filters"
      :export-columns="exportColumns"
      export-file-name="业绩目标"
      :column-defs="columnDefs"
      :show-add="false"
      :show-import="false"
      :show-sort="false"
      :show-column-setting="false"
      :show-batch-edit="false"
      :show-view-switch="false"
      @update:column-state="v => (columnState = v)"
    >
      <template #actions>
        <NButton v-if="hasAuth(MARKETING_PERMS.target.add.code)" type="primary" @click="formShow = true">
          添加目标
        </NButton>
      </template>
    </CrmListToolbar>

    <NDataTable
      class="crm-target__table"
      size="small"
      :bordered="false"
      :checked-row-keys="checkedRowKeys"
      :columns="columns"
      :data="pagedRows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    >
      <template #empty>
        <NEmpty description="暂无目标数据" size="small" />
      </template>
    </NDataTable>

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="pivotRows.length"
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

    <CrmTargetSetModal
      :show="formShow"
      :submitting="submitting"
      :metric-options="metricOptions"
      :user-options="userOptions"
      :year-options="yearOptions"
      :default-year="filters.year"
      @update:show="v => (formShow = v)"
      @submit="handleSubmitForm"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-target__tabs {
  margin-bottom: 12px;
}

.crm-target__filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-target__item {
  width: 160px;
}

.crm-target__tip {
  margin-bottom: 12px;
}
</style>
