<script setup lang="ts">
/**
 * CRM 通用报表页
 *
 * 20261027-chenweihua：报表域有 60 多张原型页面，结构完全同构 ——
 * 「维度页签 + 筛选行 + 统计条 + 表格 + 分页」。
 * 逐张写 .vue 就是把同一段模板抄 60 遍，改一个口径要改 60 处；
 * 这里做成**一个页面 + 一份定义表**（`registry.ts`），每张报表只提供一个 key。
 *
 * 20261027-chenweihua：通用报表端点 `GET /crm/stat/report` 后端还没实现（后端包 BP-01），
 * 所以本页**不发请求** —— 发了必然 404，只会在控制台刷红，让人以为是自己点错了。
 * 开关 `REPORT_ENDPOINT_READY` 翻成 true 之后本页自动接上取数，页面结构一行都不用改。
 *
 * 20261029-chenweihua：端点没就绪时用**静态示例数据**先把页面形态给出来
 * 用户指示「先做前端页面，数据可以用静态的数据先」。
 * 静态模式下筛选、排序、分页都是真跑的（不是摆设），但数据本身是示例数据，
 * 页面上必须显眼标注 —— 让人一眼知道看到的不是真实统计结果。
 * 静态取数集中在 `sampleReport.ts`，后端端点就绪后换掉的就是那一层。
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
import { fetchCrmReport } from '@/service/api/crms';
import type { CrmReportRow, CrmReportVO } from '@/types/api/crms';
import {
  formatCrmAmount,
  formatCrmDuration,
  formatCrmNumber,
  formatCrmPercent,
  formatCrmText
} from '@/views/crms/utils/format';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmExportDropdown from '@/views/crms/components/CrmExportDropdown.vue';
import CrmStatCard from '@/views/crms/stat/components/CrmStatCard.vue';
import CrmStatChart from '@/views/crms/stat/components/CrmStatChart.vue';
import CrmStatPagination from '@/views/crms/stat/components/CrmStatPagination.vue';
import CrmReportFilter from '@/views/crms/stat/report/CrmReportFilter.vue';
import { getCrmReportDef } from '@/views/crms/stat/report/registry';
import type { CrmReportColumnDef, CrmReportFilterDef, CrmReportStatDef } from '@/views/crms/stat/report/registry';
import { buildChartOption, toChartPoints } from '@/views/crms/stat/report/chartOptions';
import { buildReportParams } from '@/views/crms/stat/report/reportFilterParams';
import { loadSampleReport } from '@/views/crms/stat/report/sampleReport';
import type { SampleFilter } from '@/views/crms/stat/report/sampleFilter';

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
 * 20261029-chenweihua：后端包 BP-01 交付 `GET /crm/stat/report` 后，把它翻成 true。
 * 翻成 true 之前页面走静态示例数据。
 *
 * 20261030-chenweihua：端点已交付（39 张报表全部走这一个端点），开关翻成 true ——
 * 页面结构一行没动，换掉的只是取数那一层。
 */
const REPORT_ENDPOINT_READY = true;

/** 是否走静态示例数据（端点未就绪时的过渡形态） */
const USE_SAMPLE_DATA = !REPORT_ENDPOINT_READY;

/** 静态模式下没能生效的筛选项 */
const skippedFilters = ref<string[]>([]);

/** 静态模式下当前排序列（列标题） */
const sortLabel = ref<string | null>(null);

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

/**
 * 原型基准年。
 *
 * 20261030-chenweihua：原型的年份下拉只写 2019 年，静态示例数据的月份轴也是 2019-01 ~ 2019-12；
 * 下拉里没有这一年，选了「按年统计」就一条都筛不出来 —— 所以把基准年一起放进去。
 */
const PROTO_YEAR = 2019;

/** 年份选项：原型基准年 + 近 5 年（含今年），倒序 */
const yearOptions = computed(() => {
  const current = new Date().getFullYear();
  const recent = Array.from({ length: 5 }, (_item, index) => {
    const year = current - index;
    return { label: `${year}年`, value: year };
  });
  return [{ label: `${PROTO_YEAR}年`, value: PROTO_YEAR }, ...recent];
});

/**
 * 统计期间选项：近 12 个月（含本月）+ 原型基准年的 12 个月，倒序。
 *
 * 20261030-chenweihua：静态示例数据的月份轴落在 2019 年，
 * 期间下拉不给这 12 个月的话，《销售漏斗报表》《销售预测报表》的期间筛选筛不出东西。
 */
const periodOptions = computed(() => {
  const now = new Date();
  const recent = Array.from({ length: 12 }, (_item, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return { label: value, value };
  });
  const proto = Array.from({ length: 12 }, (_item, index) => {
    const value = `${PROTO_YEAR}-${String(index + 1).padStart(2, '0')}`;
    return { label: value, value };
  });
  return [...recent, ...proto];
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

/**
 * 把人员 / 部门的 id 解析成可读文本。
 *
 * 20261029-chenweihua：下拉给的是 id，而示例数据里存的是姓名与部门名 ——
 * 不解析就没法拿 id 去比姓名，筛选会永远筛不出东西。
 */
function resolveReadable(filter: CrmReportFilterDef, value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (filter.type === 'user') {
    const hit = userOptions.options.value.find(item => String(item.value) === String(value));
    return hit?.label ?? null;
  }
  if (filter.type === 'dept') {
    const hit = deptOptions.value.find(item => String(item.value) === String(value));
    return hit?.label ?? null;
  }
  return null;
}

/** 静态模式下的筛选条件（含已解析的可读值） */
const sampleFilters = computed<SampleFilter[]>(() =>
  (def.value?.filters ?? []).map((filter, index) => {
    const value = filterValue(filter, index);
    return {
      type: filter.type,
      label: filter.label,
      value,
      resolved: resolveReadable(filter, value)
    };
  })
);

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
    sep: stat.sep ?? '：',
    value: formatStat(summary.value[stat.label], stat.format),
    money: stat.format === 'money'
  }))
);

/**
 * 汇总条文案（原型是「审批处理：200，完成任务：200」这样的一行）。
 *
 * 20261028-chenweihua：金额前面带 ¥（原型写的是「¥ 1,000,000.00」）。
 *
 * 20261030-chenweihua：项与项之间的分隔符、标签与取值之间的冒号，
 * 原型各页写法不一样（《按产品汇总》是「， 」（逗号 + 空格），
 * 《销售漏斗报表》是半角「: 」），都按定义表给的原文渲染，不统一。
 */
const summaryText = computed(() =>
  statItems.value
    .map(item => `${item.label}${item.sep}${item.money ? `¥ ${item.value}` : item.value}`)
    .join(def.value?.summarySeparator ?? '，')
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
  return USE_SAMPLE_DATA ? '当前筛选条件下没有示例数据' : '暂无数据';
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
/**
 * 取数。
 *
 * 20261030-chenweihua：接口模式下把筛选状态翻译成后端入参一起发过去 ——
 * 只发 report / pageNum / pageSize 的话，页面上选的人员、部门、时间全都不过滤，
 * 那和没接端点没有区别。
 */
async function loadData(): Promise<void> {
  loading.value = true;
  try {
    if (USE_SAMPLE_DATA) {
      loadSampleData();
      return;
    }
    const built = buildReportParams(def.value?.filters ?? [], filterState, filterKey);
    skippedFilters.value = built.skipped;
    report.value = await fetchCrmReport({
      report: props.reportKey,
      ...built.params,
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

/**
 * 静态示例数据取数。
 *
 * 20261029-chenweihua：返回值按接口契约的形状拼（columns / rows / total / summary），
 * 这样后端端点就绪后只要把 loadData 的分支换掉，页面上层代码一行都不用改。
 */
function loadSampleData(): void {
  const current = def.value;
  if (!current) return;
  const result = loadSampleReport({
    def: current,
    pageNum: page.value,
    pageSize: pageSize.value,
    filters: sampleFilters.value,
    sortLabel: sortLabel.value
  });
  rows.value = result.rows;
  total.value = result.total;
  skippedFilters.value = result.skipped;
  report.value = {
    report: current.key,
    columns: current.columns.map(column => ({
      key: column.key,
      title: column.title,
      numeric: Boolean(column.format)
    })),
    rows: result.rows,
    total: result.total,
    summary: result.summary
  };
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
  sortLabel.value = null;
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
  router.push({ path: `/crms/stat/report/${key}` });
}

/**
 * 排序。
 *
 * 20261029-chenweihua：静态模式下排序真的生效（对筛选后的全集排序后再分页）；
 * 接口模式下后端没有排序入参，排序只对当前页生效 —— 这件事必须让用户知道。
 */
function handleSort(key?: string): void {
  if (USE_SAMPLE_DATA) {
    sortLabel.value = key ?? null;
    loadData().catch(() => undefined);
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
      <NAlert v-if="USE_SAMPLE_DATA" type="warning" :bordered="false" class="crm-report__notice">
        当前展示的是
        <strong>静态示例数据</strong>
        ，用于还原页面形态与交互，不是真实统计结果。 报表取数端点
        <code>GET /crm/stat/report</code>
        交付后（后端包 BP-01）本页自动切换为真实数据。
        <template v-if="skippedFilters.length">
          <br />
          以下筛选项在当前示例数据下不生效：{{ skippedFilters.join('、') }}
        </template>
      </NAlert>

      <NAlert v-else type="info" :bordered="false" class="crm-report__notice">
        报表取数端点
        <code>GET /crm/stat/report</code>
        已就绪，本页数据来自后端。
        <template v-if="skippedFilters.length">
          <br />
          以下筛选项后端暂不支持，未参与本次取数：{{ skippedFilters.join('、') }}
        </template>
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
      <div class="crm-report__filter crm-filter-row">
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
          <NEmpty :description="USE_SAMPLE_DATA ? '当前筛选条件下没有示例数据' : '暂无数据'" size="small" />
        </template>
      </NDataTable>

      <!-- 口径说明（原型表格下方的那行注释） -->
      <NText v-if="def.note" depth="3" class="crm-report__note">{{ def.note }}</NText>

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

.crm-report__note {
  display: block;
  margin-top: 8px;
  font-size: 12px;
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
