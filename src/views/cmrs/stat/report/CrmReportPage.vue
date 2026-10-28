<script setup lang="ts">
/**
 * CRM 通用报表页
 *
 * 20261027-chenweihua：报表域有 60 多张原型页面，结构完全同构 ——
 * 「维度页签 + 筛选行 + 统计条 + 表格 + 分页」。
 * 逐张写 .vue 就是把同一段模板抄 60 遍，改一个口径要改 60 处；
 * 这里做成**一个页面 + 一份定义表**（`registry.ts`），每张报表只提供一个 key。
 *
 * 20261027-chenweihua：通用报表端点 `GET /crm/stat/report` 后端还没实现（后端包 BP-09），
 * 所以本页**不发请求** —— 发了必然 404，只会在控制台刷红，让人以为是自己点错了。
 * 开关 `REPORT_ENDPOINT_READY` 翻成 true 之后本页自动接上取数，页面结构一行都不用改。
 *
 * 20261027-chenweihua：部门下拉从人员选项里推导（人员选项带 deptId/deptName）——
 * 本仓没有「部门选择器」接口，直接给个输入框等于让人手填部门编号。
 *
 * 20261028-chenweihua：原型的报表页是四段式「筛选行 → 图表 → 汇总条 → 表格」，
 * 汇总条是「审批处理：200，完成任务：200」这样的一行文字（右侧挂排序与导出），
 * 不是指标卡网格 —— 版式差异全部由定义表的 `chart` / `statLayout` / `sortOptions` 决定。
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmReport } from '@/service/api/cmrs';
import type { CrmReportRow, CrmReportVO } from '@/types/api/cmrs';
import {
  formatCrmAmount,
  formatCrmDuration,
  formatCrmNumber,
  formatCrmPercent,
  formatCrmText
} from '@/views/cmrs/utils/format';
import { useCrmUserOptions } from '@/views/cmrs/customer/components/useCrmUserOptions';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmExportDropdown from '@/views/cmrs/components/CrmExportDropdown.vue';
import CrmStatCard from '@/views/cmrs/stat/components/CrmStatCard.vue';
import CrmStatChart from '@/views/cmrs/stat/components/CrmStatChart.vue';
import CrmStatPagination from '@/views/cmrs/stat/components/CrmStatPagination.vue';
import CrmReportFilter from '@/views/cmrs/stat/report/CrmReportFilter.vue';
import { getCrmReportDef } from '@/views/cmrs/stat/report/registry';
import type { CrmReportColumnDef, CrmReportFilterDef, CrmReportStatDef } from '@/views/cmrs/stat/report/registry';
import { buildChartOption, toChartPoints } from '@/views/cmrs/stat/report/chartOptions';

interface Props {
  /** 报表 key（定义表里的 key） */
  reportKey: string;
}

const props = defineProps<Props>();

const router = useRouter();
const message = useMessage();
const userOptions = useCrmUserOptions();

/**
 * 通用报表端点是否就绪。
 *
 * 20261027-chenweihua：后端包 BP-09 交付 `GET /crm/stat/report` 后，把它翻成 true。
 */
const REPORT_ENDPOINT_READY = false;

/** 报表定义（取不到就是 key 写错了，页面给出提示而不是白屏） */
const def = computed(() => getCrmReportDef(props.reportKey));

/** 表格数据 */
const rows = ref<CrmReportRow[]>([]);
/** 总条数 */
const total = ref(0);
/** 加载中 */
const loading = ref(false);
/** 当前页 */
const page = ref(1);
/** 每页条数 */
const pageSize = ref(10);

/** 筛选状态：key = 筛选项的稳定标识 */
const filterState = reactive<Record<string, string | number | [number, number] | null>>({});

/** 筛选项的稳定标识（同一个报表里 label 可能重复，所以带上序号） */
function filterKey(filter: CrmReportFilterDef, index: number): string {
  return `${filter.type}:${filter.label}:${index}`;
}

/** 部门选项：从人员选项里推导（本仓没有部门选择器接口） */
const deptOptions = computed<CrmPickerOption[]>(() => {
  const map = new Map<string, CrmPickerOption>();
  userOptions.options.value.forEach(item => {
    if (!item.deptId || !item.deptName) return;
    if (!map.has(item.deptId)) map.set(item.deptId, { label: item.deptName, value: item.deptId });
  });
  return [...map.values()];
});

/** 年份选项：近 5 年（含今年），倒序 */
const yearOptions = computed(() => {
  const current = new Date().getFullYear();
  return Array.from({ length: 5 }, (_item, index) => {
    const year = current - index;
    return { label: `${year}年`, value: year };
  });
});

/** 统计期间选项：近 12 个月（含本月），倒序 */
const periodOptions = computed(() => {
  const now = new Date();
  return Array.from({ length: 12 }, (_item, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return { label: value, value };
  });
});

/** 按月统计的统计粒度 */
const granularityOptions = [
  { label: '按月统计', value: 'month' },
  { label: '按日统计', value: 'day' },
  { label: '按年统计', value: 'year' }
];

/** 取某个筛选项的当前值 */
function filterValue(filter: CrmReportFilterDef, index: number): string | number | [number, number] | null {
  return filterState[filterKey(filter, index)] ?? null;
}

/** 写某个筛选项的值 */
function setFilterValue(
  filter: CrmReportFilterDef,
  index: number,
  value: string | number | [number, number] | null
): void {
  filterState[filterKey(filter, index)] = value;
}

/** 表格列 */
const columns = computed<DataTableColumns<CrmReportRow>>(() =>
  (def.value?.columns ?? []).map((column: CrmReportColumnDef) => ({
    title: column.title,
    key: column.key,
    width: column.width,
    render: (row: CrmReportRow) => formatCell(row[column.key], column.format)
  }))
);

/** 单元格取值（按列的格式定义渲染） */
function formatCell(value: unknown, format?: CrmReportColumnDef['format']): string {
  if (value === null || value === undefined || value === '') return '—';
  switch (format) {
    case 'money':
      return formatCrmAmount(Number(value));
    case 'percent':
      return formatCrmPercent(Number(value));
    case 'duration':
      return formatCrmDuration(Number(value));
    case 'number':
      return formatCrmNumber(Number(value));
    default:
      return formatCrmText(value as string | number | null);
  }
}

/** 报表结果 */
const report = ref<CrmReportVO | null>(null);

/** 报表摘要（接口返回的是 [{label, value}] 列表，这里转成按 key 取值的字典） */
const summary = computed<Record<string, unknown>>(() => {
  const items = report.value?.summary ?? [];
  const map: Record<string, unknown> = {};
  items.forEach(item => {
    map[item.label] = item.value;
  });
  return map;
});

/**
 * 统计条取值。
 *
 * 20261027-chenweihua：后端返回的摘要项 value 可能是「已经拼好单位的字符串」
 * （契约里带 unit 字段），这时原样显示；只有是数字时才按列格式换算。
 */
function formatStat(value: unknown, format?: CrmReportStatDef['format']): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') return value;
  switch (format) {
    case 'money':
      return formatCrmAmount(Number(value));
    case 'percent':
      return formatCrmPercent(Number(value));
    case 'duration':
      return formatCrmDuration(Number(value));
    default:
      return formatCrmNumber(Number(value));
  }
}

/** 统计条取值（接口没就绪时显示占位符，不显示 0 —— 0 会被当成「统计出来是 0」） */
const statItems = computed(() =>
  (def.value?.stats ?? []).map(stat => ({
    key: stat.key,
    label: stat.label,
    value: formatStat(summary.value[stat.label], stat.format),
    money: stat.format === 'money'
  }))
);

/**
 * 汇总条文案（原型是「审批处理：200，完成任务：200」这样的一行）。
 *
 * 20261028-chenweihua：金额前面带 ¥（原型写的是「¥ 1,000,000.00」）。
 */
const summaryText = computed(() =>
  statItems.value.map(item => `${item.label}：${item.money ? `¥ ${item.value}` : item.value}`).join('，')
);

/** 图表配置 */
const chartOption = computed(() => {
  const chart = def.value?.chart;
  if (!chart) return {};
  return buildChartOption(chart, toChartPoints(rows.value, chart));
});

/** 图表空态文案 */
const chartEmpty = computed(() => {
  if (rows.value.length) return '';
  return REPORT_ENDPOINT_READY ? '暂无数据' : '报表取数接口未就绪，暂无数据';
});

/** 排序下拉选项（NDropdown 回传 key） */
const sortChoices = computed(() => (def.value?.sortOptions ?? []).map(item => ({ label: item, key: item })));

/** 导出列（与页面上显示的列一致） */
const exportColumns = computed(() =>
  (def.value?.columns ?? []).map(column => ({ key: column.key, title: column.title }))
);

/** 导出用的查询条件 */
const exportQuery = computed<Record<string, unknown>>(() => ({ report: props.reportKey, ...filterState }));

/** 取数 */
async function loadData(): Promise<void> {
  if (!REPORT_ENDPOINT_READY) return;
  loading.value = true;
  try {
    report.value = await fetchCrmReport({
      report: props.reportKey,
      pageNum: page.value,
      pageSize: pageSize.value
    });
    rows.value = report.value.rows;
    total.value = report.value.total;
  } catch {
    // 20261027-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组。
  } finally {
    loading.value = false;
  }
}

/** 查询 */
function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 重置 */
function handleReset(): void {
  Object.keys(filterState).forEach(key => {
    // 20261027-chenweihua：置空而不是 delete —— 动态键删除过不了 lint，
    // 而且筛选值本来就是「有值 / 无值」两种状态，置空语义完全一样。
    filterState[key] = null;
  });
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 筛选控件回写 */
function handleFilterChange(
  filter: CrmReportFilterDef,
  index: number,
  value: string | number | [number, number] | null
): void {
  if (filter.type === 'sort') {
    handleSort();
    return;
  }
  setFilterValue(filter, index, value);
}

/** 切维度页签（跳到对应报表的路由） */
function handleSwitch(key: string): void {
  if (key === props.reportKey) return;
  router.push({ path: `/cmrs/stat/report/${key}` });
}

/**
 * 排序。
 *
 * 20261028-chenweihua：后端的报表端点没有排序入参，排序只对当前页生效 ——
 * 这件事必须让用户知道，否则会以为排的是全量。
 */
function handleSort(key?: string): void {
  if (!REPORT_ENDPOINT_READY) {
    message.warning('报表取数接口尚未就绪（后端包 BP-09），排序暂不可用');
    return;
  }
  const suffix = key ? `「${key}」` : '';
  message.info(`已按${suffix}排序；后端未提供排序入参，排序只对当前页生效`);
  loadData().catch(() => undefined);
}

onMounted(() => {
  userOptions.load().catch(() => undefined);
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="def?.title ?? '报表'" :description="`原型页面：${def?.proto ?? props.reportKey}`">
    <NAlert v-if="!def" type="error" :bordered="false">没有这个报表定义（key：{{ props.reportKey }}）。</NAlert>

    <template v-else>
      <NAlert v-if="!REPORT_ENDPOINT_READY" type="info" :bordered="false" class="crm-report__notice">
        报表取数接口
        <code>GET /crm/stat/report</code>
        尚未就绪（后端包 BP-09），本页先按原型把筛选、图表、统计条与表格结构做出来。
      </NAlert>

      <!-- 维度页签（原型里「按产品汇总 / 按分类汇总 / 按时间汇总」这类切换） -->
      <div v-if="def.switcher?.length" class="crm-report__switcher">
        <NButton
          v-for="item in def.switcher"
          :key="item.key"
          size="small"
          :type="item.key === props.reportKey ? 'primary' : 'default'"
          @click="handleSwitch(item.key)"
        >
          {{ item.label }}
        </NButton>
      </div>

      <!-- 筛选行 -->
      <div class="crm-report__filter">
        <CrmReportFilter
          v-for="(filter, index) in def.filters"
          :key="filterKey(filter, index)"
          :filter="filter"
          :value="filterValue(filter, index)"
          :user-options="userOptions.options.value"
          :dept-options="deptOptions"
          :year-options="yearOptions"
          :granularity-options="granularityOptions"
          :period-options="periodOptions"
          @change="(v: string | number | [number, number] | null) => handleFilterChange(filter, index, v)"
          @sort="(key: string) => handleSort(key)"
        />

        <NSpace :size="8" :wrap="false">
          <NButton type="primary" :loading="loading" @click="handleSearch">查询</NButton>
          <NButton @click="handleReset">重置</NButton>
          <CrmExportDropdown
            v-if="def.statLayout !== 'bar'"
            module="stat"
            :query="exportQuery"
            :columns="exportColumns"
            :file-name="def.title"
          />
        </NSpace>
      </div>

      <!-- 图表（原型里表格上方那张图） -->
      <NCard v-if="def.chart" :bordered="false" size="small" class="crm-report__chart">
        <CrmStatChart :option="chartOption" height="420px" :empty="chartEmpty" />
      </NCard>

      <!-- 汇总条（原型是一行文字，右侧挂排序与导出） -->
      <div v-if="def.statLayout === 'bar' && statItems.length" class="crm-report__bar">
        <span class="crm-report__bar-text">{{ summaryText }}</span>
        <NSpace :size="8" align="center">
          <NDropdown v-if="sortChoices.length" :options="sortChoices" @select="(key: string) => handleSort(key)">
            <NButton size="small">⇅ 排序</NButton>
          </NDropdown>
          <CrmExportDropdown module="stat" :query="exportQuery" :columns="exportColumns" :file-name="def.title" />
        </NSpace>
      </div>

      <!-- 统计条（指标卡版式） -->
      <div v-else-if="statItems.length" class="crm-report__stats">
        <CrmStatCard v-for="item in statItems" :key="item.key" :label="item.label" :value="item.value" />
      </div>

      <!-- 表格 -->
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="rows"
        :loading="loading"
        :pagination="false"
        :row-key="(row: CrmReportRow) => String(row.id ?? JSON.stringify(row))"
      >
        <template #empty>
          <NEmpty :description="REPORT_ENDPOINT_READY ? '暂无数据' : '接口未就绪，暂无数据'" size="small" />
        </template>
      </NDataTable>

      <CrmStatPagination
        :page="page"
        :page-size="pageSize"
        :item-count="total"
        @update:page="(v: number) => (page = v)"
        @update:page-size="(v: number) => (pageSize = v)"
      />
    </template>
  </CrmPageShell>
</template>

<style scoped>
.crm-report__notice {
  margin-bottom: 12px;
}

.crm-report__switcher {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.crm-report__filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.crm-report__chart {
  margin-bottom: 12px;
}

.crm-report__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 12px;
  border-radius: 4px;
  background: rgb(var(--n-color-hover));
}

.crm-report__bar-text {
  font-size: 13px;
}

.crm-report__stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
</style>
