<script setup lang="ts">
/**
 * 客户数据分析
 *
 * 20261026-chenweihua：
 * - 维度参数在后端是自由字符串（契约 §4.6 的 dimension），没有字典可下拉，
 *   所以做成可输入的下拉并预置几个常见口径 —— 后端只认自己那套维度名，
 *   填了它不认的值会返回空分组，提示文案把这件事说清楚，不让用户以为是没数据；
 * - 占比与完成率一律走公共格式化口径，避免同一个百分比在不同页面出现两种写法。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmCustomerStat } from '@/service/api/cmrs';
import { useAuth } from '@/hooks/business/auth';
import type { CrmCustomerStatVO } from '@/types/api/cmrs';
import { formatCrmAmount, formatCrmNumber, formatCrmPercent } from '@/views/cmrs/utils/format';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import { STAT_PERMS } from '@/views/cmrs/stat/perms';
import CrmBarList from '@/views/cmrs/stat/components/CrmBarList.vue';
import CrmStatCard from '@/views/cmrs/stat/components/CrmStatCard.vue';
import CrmStatPagination from '@/views/cmrs/stat/components/CrmStatPagination.vue';
import type { CrmBarItem } from '@/views/cmrs/stat/components/crmBar';

defineOptions({ name: 'CrmStatCustomer' });

/** 常见维度：只是输入建议，后端不认的维度会返回空分组 */
const DIMENSION_PRESETS = [
  { label: '客户来源', value: 'source' },
  { label: '客户行业', value: 'industry' },
  { label: '所在城市', value: 'city' },
  { label: '客户级别', value: 'level' },
  { label: '客户状态', value: 'status' }
];

const rows = ref<CrmCustomerStatVO[]>([]);
const loading = ref(false);
const dimension = ref<string | null>(null);
const page = ref(1);
const pageSize = ref(10);

const { hasAuth } = useAuth();

/** 无查看权限与「没有数据」必须分开显示：前者是权限问题，后者是业务事实 */
const canView = computed(() => hasAuth(STAT_PERMS.view.code));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchCrmCustomerStat({ dimension: dimension.value });
    page.value = 1;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

/** 分组数 */
const groupCount = computed(() => rows.value.length);

/** 新增客户合计 */
const totalNew = computed(() => rows.value.reduce((acc, row) => acc + row.newCount, 0));

/** 成交金额合计 */
const totalDeal = computed(() => rows.value.reduce((acc, row) => acc + row.dealAmount, 0));

/** 占比最高的分组 */
const topGroup = computed(() => {
  if (!rows.value.length) return null;
  return rows.value.reduce((max, row) => (row.newRatio > max.newRatio ? row : max), rows.value[0]);
});

/** 新增客户横条 */
const barItems = computed<CrmBarItem[]>(() =>
  rows.value.map(row => ({
    label: row.groupName,
    value: row.newCount,
    text: `${formatCrmNumber(row.newCount)} 个 · 占比 ${formatCrmPercent(row.newRatio)}`,
    sub: `跟进 ${formatCrmNumber(row.followupCount)} 次 · 成交 ${formatCrmAmount(row.dealAmount)}`
  }))
);

/** 前端分页切片 */
const pageRows = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

const columns: DataTableColumns<CrmCustomerStatVO> = [
  { title: '维度', key: 'dimension', width: 130 },
  { title: '分组', key: 'groupName', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '新增数', key: 'newCount', width: 100, align: 'right', render: row => formatCrmNumber(row.newCount) },
  { title: '占比', key: 'newRatio', width: 100, align: 'right', render: row => formatCrmPercent(row.newRatio) },
  {
    title: '跟进次数',
    key: 'followupCount',
    width: 110,
    align: 'right',
    render: row => formatCrmNumber(row.followupCount)
  },
  { title: '成交金额', key: 'dealAmount', width: 150, align: 'right', render: row => formatCrmAmount(row.dealAmount) }
];

const rowKey = (row: CrmCustomerStatVO): string => `${row.dimension}-${row.groupName}`;

function handlePageChange(next: number): void {
  page.value = next;
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
}

onMounted(() => loadData().catch(() => undefined));
</script>

<template>
  <CrmPageShell title="客户数据分析" description="按维度看客户的新增、跟进与成交">
    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看统计数据的权限（{{ STAT_PERMS.view.code }}）。
    </NAlert>
    <template v-else>
      <NSpace :size="8" align="center" class="crm-stat-customer__filter">
        <NSelect
          :value="dimension"
          tag
          filterable
          :options="DIMENSION_PRESETS"
          clearable
          placeholder="分析维度（留空为后端默认）"
          class="crm-stat-customer__dimension"
          @update:value="v => (dimension = v)"
        />
        <NButton type="primary" :loading="loading" @click="loadData">查询</NButton>
        <NText depth="3" class="crm-stat-customer__hint">维度名以后端支持的为准，填了不认的值会返回空分组。</NText>
      </NSpace>

      <div class="crm-stat-customer__cards">
        <CrmStatCard label="分组数" :value="formatCrmNumber(groupCount)" hint="当前维度下的分组个数" />
        <CrmStatCard label="新增客户" :value="formatCrmNumber(totalNew)" accent="primary" hint="各分组新增数合计" />
        <CrmStatCard
          label="占比最高"
          :value="topGroup ? topGroup.groupName : '—'"
          :hint="topGroup ? `占比 ${formatCrmPercent(topGroup.newRatio)}` : '暂无数据'"
          accent="success"
        />
        <CrmStatCard label="成交金额" :value="formatCrmAmount(totalDeal)" accent="warning" hint="各分组成交金额合计" />
      </div>

      <NCard title="新增客户分布" :bordered="false" size="small" class="crm-stat-customer__chart">
        <CrmBarList v-if="barItems.length" :items="barItems" />
        <NEmpty v-else-if="!loading" description="暂无客户分析数据" size="small" />
      </NCard>

      <NDataTable
        class="crm-stat-customer__table"
        size="small"
        :bordered="false"
        :columns="columns"
        :data="pageRows"
        :loading="loading"
        :pagination="false"
        :row-key="rowKey"
      >
        <template #empty>
          <NEmpty description="暂无客户分析数据" size="small" />
        </template>
      </NDataTable>

      <CrmStatPagination
        :page="page"
        :page-size="pageSize"
        :item-count="rows.length"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </template>
  </CrmPageShell>
</template>

<style scoped>
.crm-stat-customer__filter {
  margin-bottom: 12px;
}

.crm-stat-customer__dimension {
  width: 220px;
}

.crm-stat-customer__hint {
  font-size: 12px;
}

.crm-stat-customer__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.crm-stat-customer__chart {
  margin-bottom: 12px;
}
</style>
