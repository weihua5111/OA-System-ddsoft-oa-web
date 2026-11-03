<script setup lang="ts">
/**
 * 销售过程统计
 *
 * 20261026-chenweihua：
 * - 数据来源是契约 §4.6 的 /crm/stat/funnel（阶段 / 数量 / 金额 / 转化率），
 *   它本身就是「销售过程」的口径 —— 阶段与转化率就是过程指标，本页不再另找接口；
 * - 漏斗用 CSS 横条画而不是引图表库：这里要的就是几条带标签的横条，
 *   为它装一套图表运行时不划算，CSS 条还能跟着暗色主题走；
 * - 统计接口返回全量数组、没有分页参数，分页在前端做。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { fetchCrmFunnel } from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmFunnelVO } from '@/types/api/crms';
import { formatCrmAmount, formatCrmNumber, formatCrmPercent } from '@/views/crms/utils/format';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import { STAT_PERMS } from '@/views/crms/stat/perms';
import CrmBarList from '@/views/crms/stat/components/CrmBarList.vue';
import CrmStatCard from '@/views/crms/stat/components/CrmStatCard.vue';
import CrmStatPagination from '@/views/crms/stat/components/CrmStatPagination.vue';
import type { CrmBarItem } from '@/views/crms/stat/components/crmBar';

defineOptions({ name: 'CrmStatProcess' });

const rows = ref<CrmFunnelVO[]>([]);
const loading = ref(false);
const dateRange = ref<[string, string] | null>(null);
const page = ref(1);
const pageSize = ref(10);

const { hasAuth } = useAuth();

/** 无查看权限与「没有数据」必须分开显示：前者是权限问题，后者是业务事实 */
const canView = computed(() => hasAuth(STAT_PERMS.view.code));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchCrmFunnel({
      dateStart: dateRange.value ? dateRange.value[0] : null,
      dateEnd: dateRange.value ? dateRange.value[1] : null
    });
    page.value = 1;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空数组，
    // 免得把「查询失败」显示成「没有数据」。
  } finally {
    loading.value = false;
  }
}

/** 商机总数 */
const totalCount = computed(() => rows.value.reduce((acc, row) => acc + row.count, 0));

/** 商机总金额 */
const totalAmount = computed(() => rows.value.reduce((acc, row) => acc + row.amount, 0));

/** 平均转化率：按商机数加权，避免各阶段数量悬殊时被小阶段带偏 */
const avgConversion = computed(() => {
  if (!totalCount.value) return 0;
  const weighted = rows.value.reduce((acc, row) => acc + row.conversionRate * row.count, 0);
  return weighted / totalCount.value;
});

/** 赢单金额：漏斗里赢单阶段那一档的金额 */
const winAmount = computed(() =>
  rows.value.filter(row => row.stage === 'won').reduce((acc, row) => acc + row.amount, 0)
);

/** 漏斗横条 */
const barItems = computed<CrmBarItem[]>(() =>
  rows.value.map(row => ({
    label: row.label,
    value: row.count,
    text: `${formatCrmNumber(row.count)} 个 · ${formatCrmAmount(row.amount)}`,
    sub: `转化率 ${formatCrmPercent(row.conversionRate)}`
  }))
);

/** 前端分页切片 */
const pageRows = computed(() => rows.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value));

const columns: DataTableColumns<CrmFunnelVO> = [
  { title: '销售阶段', key: 'label', width: 140 },
  { title: '商机数', key: 'count', width: 110, align: 'right', render: row => formatCrmNumber(row.count) },
  { title: '金额', key: 'amount', width: 140, align: 'right', render: row => formatCrmAmount(row.amount) },
  {
    title: '转化率',
    key: 'conversionRate',
    width: 110,
    align: 'right',
    render: row => formatCrmPercent(row.conversionRate)
  }
];

const rowKey = (row: CrmFunnelVO): string => row.stage;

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
  <CrmPageShell title="销售过程统计" description="各销售阶段的商机数量、金额与转化率">
    <NAlert v-if="!canView" type="warning" :bordered="false">
      当前账号没有查看统计数据的权限（{{ STAT_PERMS.view.code }}）。
    </NAlert>
    <template v-else>
      <NSpace :size="8" align="center" class="crm-stat-process__filter">
        <NDatePicker
          :formatted-value="dateRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-stat-process__date"
          @update:formatted-value="v => (dateRange = v)"
        />
        <NButton type="primary" :loading="loading" @click="loadData">查询</NButton>
      </NSpace>

      <div class="crm-stat-process__cards">
        <CrmStatCard label="商机总数" :value="formatCrmNumber(totalCount)" hint="漏斗各阶段合计" />
        <CrmStatCard label="商机金额" :value="formatCrmAmount(totalAmount)" accent="primary" hint="各阶段金额合计" />
        <CrmStatCard label="平均转化率" :value="formatCrmPercent(avgConversion)" accent="success" hint="按商机数加权" />
        <CrmStatCard label="赢单金额" :value="formatCrmAmount(winAmount)" accent="success" hint="赢单阶段金额" />
      </div>

      <NCard title="阶段漏斗" :bordered="false" size="small" class="crm-stat-process__chart">
        <CrmBarList v-if="barItems.length" :items="barItems" />
        <NEmpty v-else-if="!loading" description="暂无漏斗数据" size="small" />
      </NCard>

      <NDataTable
        class="crm-stat-process__table"
        size="small"
        :bordered="false"
        :columns="columns"
        :data="pageRows"
        :loading="loading"
        :pagination="false"
        :row-key="rowKey"
      >
        <template #empty>
          <NEmpty description="暂无统计数据" size="small" />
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
.crm-stat-process__filter {
  margin-bottom: 12px;
}

.crm-stat-process__date {
  width: 260px;
}

.crm-stat-process__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}

.crm-stat-process__chart {
  margin-bottom: 12px;
}
</style>
