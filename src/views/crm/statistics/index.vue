<script setup lang="ts">
/**
 * CRM数据分析页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref } from 'vue';
import { h } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NEmpty,
  NGrid,
  NGridItem,
  NProgress,
  NSelect,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { fetchStatistics } from '../api';

// 导入h

defineOptions({ name: 'CrmStatistics' });

// ==================== 状态定义 ====================

const loading = ref(false);
const activeTab = ref('overview');
const dateRange = ref<[number, number] | null>(null);

// 统计数据
const stats = ref<any>({
  trend: [],
  byIndustry: [],
  bySource: []
});

// ==================== 工具函数 ====================

function formatCurrency(value: number): string {
  if (value >= 100000000) {
    return `${(value / 100000000).toFixed(2)}亿`;
  }
  if (value >= 10000) {
    return `${(value / 10000).toFixed(2)}万`;
  }
  return value.toLocaleString(getLocale());
}

// ==================== 数据加载 ====================

async function loadData() {
  loading.value = true;
  try {
    const res = await fetchStatistics({});
    stats.value = res.data;
  } finally {
    loading.value = false;
  }
}

// ==================== 表格列 ====================

const sourceColumns: DataTableColumns<any> = [
  { title: '来源渠道', key: 'source', width: 150 },
  {
    title: '客户数',
    key: 'count',
    width: 100,
    sorter: (a: any, b: any) => a.count - b.count
  },
  {
    title: '成交额',
    key: 'amount',
    width: 120,
    render: (row: any) => formatCurrency(row.amount),
    sorter: (a: any, b: any) => a.amount - b.amount
  },
  {
    title: '占比',
    key: 'rate',
    width: 150,
    render: (row: any) => {
      const total = stats.value.bySource?.reduce((sum: number, item: any) => sum + item.amount, 0) || 1;
      const rate = Math.round((row.amount / total) * 100);
      return h('div', { class: 'w-full pr-4' }, [
        h('div', { class: 'flex justify-between text-xs mb-1' }, [
          h('span', null, `${rate}%`),
          h('span', { class: 'text-gray-400' }, formatCurrency(row.amount))
        ]),
        h(NProgress, {
          type: 'line',
          percentage: rate,
          color: '#3b82f6',
          railColor: '#e5e7eb',
          showIndicator: false,
          height: 6,
          borderRadius: '3px'
        })
      ]);
    }
  }
];

const industryColumns: DataTableColumns<any> = [
  { title: '行业', key: 'industry', width: 120 },
  {
    title: '客户数',
    key: 'count',
    width: 100,
    sorter: (a: any, b: any) => a.count - b.count
  },
  {
    title: '成交额',
    key: 'amount',
    width: 120,
    render: (row: any) => formatCurrency(row.amount),
    sorter: (a: any, b: any) => a.amount - b.amount
  }
];

// ==================== 图表数据 ====================

const trendChartData = computed(() => {
  return (
    stats.value.trend?.map((item: any) => ({
      month: item.month,
      revenue: item.revenue / 10000,
      customers: item.customers,
      contracts: item.contracts
    })) || []
  );
});

// 柱状图数据
const barChartData = computed(() => {
  const industries = stats.value.byIndustry || [];
  return industries.map((item: any) => ({
    industry: item.industry,
    count: item.count,
    amount: item.amount / 10000
  }));
});

// ==================== 生命周期 ====================

onMounted(() => {
  loadData();
});

const formatRevenue = (value: number) => {
  return value.toFixed(0);
};
</script>

<template>
  <div class="statistics-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          数据分析
          <span class="ml-2 text-sm text-gray-500 font-normal">全面了解CRM业务数据，发现增长机会</span>
        </h1>
      </div>

      <!-- 筛选条件 -->
      <NCard class="mb-4">
        <div class="flex items-center gap-4">
          <NDatePicker
            v-model:value="dateRange"
            type="daterange"
            clearable
            placeholder="选择日期范围"
            style="width: 260px"
          />
          <NSelect
            :options="[
              { label: '本月', value: 'month' },
              { label: '本季度', value: 'quarter' },
              { label: '本年', value: 'year' }
            ]"
            placeholder="时间粒度"
            style="width: 120px"
          />
          <NSelect
            :options="[
              { label: '全部', value: 'all' },
              { label: '张三', value: 'owner_001' },
              { label: '李四', value: 'owner_002' },
              { label: '王五', value: 'owner_003' }
            ]"
            placeholder="负责人"
            clearable
            style="width: 120px"
          />
          <NButton type="primary">查询</NButton>
          <NButton>重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" ghost>
            <template #icon>
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />
              </svg>
            </template>
            导出报表
          </NButton>
        </div>
      </NCard>

      <!-- 核心指标 -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
        <NGridItem>
          <NCard class="!border-l-4 !border-l-blue-500" :bordered="false" hoverable>
            <NStatistic label="客户总数" :value="80">
              <template #suffix>
                <span class="ml-1 text-xs text-gray-400">个</span>
              </template>
            </NStatistic>
            <div class="mt-2 flex items-center text-xs">
              <span class="text-green-600">+12</span>
              <span class="ml-1 text-gray-400">较上月</span>
            </div>
          </NCard>
        </NGridItem>

        <NGridItem>
          <NCard class="!border-l-4 !border-l-green-500" :bordered="false" hoverable>
            <NStatistic label="成交总额" :value="formatCurrency(25800000)">
              <template #suffix>
                <span class="ml-1 text-xs text-gray-400">元</span>
              </template>
            </NStatistic>
            <div class="mt-2 flex items-center text-xs">
              <span class="text-green-600">+18.5%</span>
              <span class="ml-1 text-gray-400">较上月</span>
            </div>
          </NCard>
        </NGridItem>

        <NGridItem>
          <NCard class="!border-l-4 !border-l-orange-500" :bordered="false" hoverable>
            <NStatistic label="合同数量" :value="42">
              <template #suffix>
                <span class="ml-1 text-xs text-gray-400">份</span>
              </template>
            </NStatistic>
            <div class="mt-2 flex items-center text-xs">
              <span class="text-green-600">+8</span>
              <span class="ml-1 text-gray-400">较上月</span>
            </div>
          </NCard>
        </NGridItem>

        <NGridItem>
          <NCard class="!border-l-4 !border-l-purple-500" :bordered="false" hoverable>
            <NStatistic label="平均客单价" :value="formatCurrency(322500)">
              <template #suffix>
                <span class="ml-1 text-xs text-gray-400">元</span>
              </template>
            </NStatistic>
            <div class="mt-2 flex items-center text-xs">
              <span class="text-red-500">-5.2%</span>
              <span class="ml-1 text-gray-400">较上月</span>
            </div>
          </NCard>
        </NGridItem>
      </NGrid>

      <!-- 图表区域 -->
      <NTabs v-model:value="activeTab" type="line" class="mb-4">
        <NTabPane name="overview" tab="总览">
          <!-- 趋势图 -->
          <NCard title="业绩趋势" class="mb-4">
            <div class="h-80 flex items-center justify-center rounded bg-gray-50">
              <div class="text-center">
                <div class="mb-2 text-gray-500">业绩趋势图表</div>
                <div class="flex justify-center gap-4">
                  <div v-for="item in trendChartData" :key="item.month" class="text-center">
                    <div class="text-sm font-medium">{{ item.month }}</div>
                    <div class="text-lg text-blue-600 font-bold">{{ formatRevenue(item.revenue) }}万</div>
                    <div
                      class="mx-auto mt-2 h-32 w-8 rounded bg-blue-100"
                      :style="{ height: Math.min(item.revenue / 5, 128) + 'px' }"
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </NCard>

          <!-- 行业分布和来源分布 -->
          <NGrid :cols="2" :x-gap="16" :y-gap="16">
            <NGridItem>
              <NCard title="行业分布">
                <NDataTable
                  :columns="industryColumns"
                  :data="barChartData"
                  :bordered="false"
                  :pagination="false"
                  size="small"
                />
              </NCard>
            </NGridItem>

            <NGridItem>
              <NCard title="客户来源">
                <NDataTable
                  :columns="sourceColumns"
                  :data="stats.bySource || []"
                  :bordered="false"
                  :pagination="false"
                  size="small"
                />
              </NCard>
            </NGridItem>
          </NGrid>
        </NTabPane>

        <NTabPane name="customer" tab="客户分析">
          <NGrid :cols="3" :x-gap="16" :y-gap="16">
            <NGridItem>
              <NCard title="客户等级分布">
                <div class="space-y-4">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class="h-3 w-3 rounded-full bg-red-500"></div>
                      <span>A级客户</span>
                    </div>
                    <span class="font-bold">15个</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class="h-3 w-3 rounded-full bg-orange-500"></div>
                      <span>B级客户</span>
                    </div>
                    <span class="font-bold">25个</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class="h-3 w-3 rounded-full bg-blue-500"></div>
                      <span>C级客户</span>
                    </div>
                    <span class="font-bold">30个</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class="h-3 w-3 rounded-full bg-gray-400"></div>
                      <span>D级客户</span>
                    </div>
                    <span class="font-bold">10个</span>
                  </div>
                </div>
              </NCard>
            </NGridItem>

            <NGridItem>
              <NCard title="客户状态分布">
                <div class="space-y-4">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class="h-3 w-3 rounded-full bg-blue-500"></div>
                      <span>潜在客户</span>
                    </div>
                    <span class="font-bold">20个</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class="h-3 w-3 rounded-full bg-green-500"></div>
                      <span>活跃客户</span>
                    </div>
                    <span class="font-bold">45个</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class="h-3 w-3 rounded-full bg-orange-500"></div>
                      <span>不活跃</span>
                    </div>
                    <span class="font-bold">10个</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <div class="h-3 w-3 rounded-full bg-red-500"></div>
                      <span>已流失</span>
                    </div>
                    <span class="font-bold">5个</span>
                  </div>
                </div>
              </NCard>
            </NGridItem>

            <NGridItem>
              <NCard title="地域分布">
                <div class="space-y-4">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <span>华东地区</span>
                    </div>
                    <span class="font-bold">28个</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <span>华南地区</span>
                    </div>
                    <span class="font-bold">22个</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <span>华北地区</span>
                    </div>
                    <span class="font-bold">18个</span>
                  </div>
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <span>其他地区</span>
                    </div>
                    <span class="font-bold">12个</span>
                  </div>
                </div>
              </NCard>
            </NGridItem>
          </NGrid>
        </NTabPane>

        <NTabPane name="sales" tab="销售分析">
          <NGrid :cols="2" :x-gap="16" :y-gap="16">
            <NGridItem>
              <NCard title="销售漏斗">
                <div class="py-4 space-y-4">
                  <div>
                    <div class="mb-1 flex justify-between text-sm">
                      <span>线索</span>
                      <span class="font-bold">500</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="100"
                      color="#3b82f6"
                      rail-color="#e5e7eb"
                      :height="16"
                      :border-radius="8"
                    />
                  </div>
                  <div>
                    <div class="mb-1 flex justify-between text-sm">
                      <span>需求确认</span>
                      <span class="font-bold">280 (56%)</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="56"
                      color="#6366f1"
                      rail-color="#e5e7eb"
                      :height="16"
                      :border-radius="8"
                    />
                  </div>
                  <div>
                    <div class="mb-1 flex justify-between text-sm">
                      <span>方案制定</span>
                      <span class="font-bold">150 (54%)</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="54"
                      color="#8b5cf6"
                      rail-color="#e5e7eb"
                      :height="16"
                      :border-radius="8"
                    />
                  </div>
                  <div>
                    <div class="mb-1 flex justify-between text-sm">
                      <span>商务谈判</span>
                      <span class="font-bold">80 (53%)</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="53"
                      color="#d946ef"
                      rail-color="#e5e7eb"
                      :height="16"
                      :border-radius="8"
                    />
                  </div>
                  <div>
                    <div class="mb-1 flex justify-between text-sm">
                      <span>合同签订</span>
                      <span class="font-bold">45 (56%)</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="56"
                      color="#ec4899"
                      rail-color="#e5e7eb"
                      :height="16"
                      :border-radius="8"
                    />
                  </div>
                  <div>
                    <div class="mb-1 flex justify-between text-sm">
                      <span>成交</span>
                      <span class="text-green-600 font-bold">30 (67%)</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="67"
                      color="#22c55e"
                      rail-color="#e5e7eb"
                      :height="16"
                      :border-radius="8"
                    />
                  </div>
                </div>
              </NCard>
            </NGridItem>

            <NGridItem>
              <NCard title="转化率统计">
                <div class="py-4 space-y-6">
                  <div class="text-center">
                    <div class="text-4xl text-blue-600 font-bold">6%</div>
                    <div class="text-sm text-gray-500">整体转化率</div>
                  </div>
                  <div class="grid grid-cols-2 gap-4">
                    <div class="rounded-lg bg-gray-50 p-4 text-center">
                      <div class="text-2xl text-green-600 font-bold">10.7%</div>
                      <div class="text-xs text-gray-500">线索→成交</div>
                    </div>
                    <div class="rounded-lg bg-gray-50 p-4 text-center">
                      <div class="text-2xl text-purple-600 font-bold">33.3%</div>
                      <div class="text-xs text-gray-500">商机→成交</div>
                    </div>
                    <div class="rounded-lg bg-gray-50 p-4 text-center">
                      <div class="text-2xl text-orange-600 font-bold">66.7%</div>
                      <div class="text-xs text-gray-500">谈判→成交</div>
                    </div>
                    <div class="rounded-lg bg-gray-50 p-4 text-center">
                      <div class="text-2xl text-blue-600 font-bold">93.3%</div>
                      <div class="text-xs text-gray-500">合同→回款</div>
                    </div>
                  </div>
                </div>
              </NCard>
            </NGridItem>
          </NGrid>
        </NTabPane>
      </NTabs>
    </div>
  </div>
</template>

<style scoped>
.statistics-container {
  height: 100%;
  overflow: auto;
  background: #f5f6f8;
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-statistic .n-statistic-value) {
  font-weight: 600;
}
</style>
