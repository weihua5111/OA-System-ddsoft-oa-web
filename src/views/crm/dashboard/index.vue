<script setup lang="ts">
/**
 * CRM工作台 - 仪表盘
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref } from 'vue';
import { defineComponent, h } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NEmpty,
  NGrid,
  NGridItem,
  NIcon,
  NSpace,
  NTag,
  NText
} from 'naive-ui';
import {
  BarChartOutline,
  CallOutline,
  CaretDownOutline,
  ChevronBackOutline,
  ChevronForwardOutline,
  DocumentTextOutline,
  FileTrayOutline,
  PersonAddOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import { fetchDashboardStats, fetchSalesFunnel, fetchSalesRanking } from '../api';
import type { CrmDashboardStats, CrmSalesFunnel, CrmSalesRanking } from '../types';
import SalesFunnelChart from './components/SalesFunnelChart.vue';
import MiniTrendChart from './components/MiniTrendChart.vue';

defineOptions({ name: 'CrmDashboard' });

// ==================== 状态定义 ====================

const loading = ref(false);
const stats = ref<CrmDashboardStats | null>(null);
const funnel = ref<CrmSalesFunnel[]>([]);
const ranking = ref<CrmSalesRanking[]>([]);
const showSecondRow = ref(false);

// 收支对比数据（mock）
const incomeData = [
  { date: '05-18', value: 80000 },
  { date: '05-19', value: 120000 },
  { date: '05-20', value: 95000 },
  { date: '05-21', value: 150000 },
  { date: '05-22', value: 110000 },
  { date: '05-23', value: 180000 },
  { date: '05-24', value: 130000 }
];
const expenseData = [
  { date: '05-18', value: 50000 },
  { date: '05-19', value: 75000 },
  { date: '05-20', value: 60000 },
  { date: '05-21', value: 90000 },
  { date: '05-22', value: 70000 },
  { date: '05-23', value: 110000 },
  { date: '05-24', value: 85000 }
];
const pendingData = [
  { date: '05-18', value: 2800000 },
  { date: '05-19', value: 3100000 },
  { date: '05-20', value: 2900000 },
  { date: '05-21', value: 3400000 },
  { date: '05-22', value: 3200000 },
  { date: '05-23', value: 3570000 },
  { date: '05-24', value: 3400000 }
];
const conversionData = [
  { date: '05-18', value: 8 },
  { date: '05-19', value: 12 },
  { date: '05-20', value: 10 },
  { date: '05-21', value: 15 },
  { date: '05-22', value: 11 },
  { date: '05-23', value: 18 },
  { date: '05-24', value: 14 }
];

// 迷你趋势图数据（mock最近7天数据）
const trendData = ref({
  followups: {
    label: '本月跟进',
    unit: '次',
    value: computed(() => stats.value?.followupsThisMonth || 0),
    series: [
      {
        name: '跟进趋势',
        color: '#22c55e',
        data: [
          { date: '05-18', value: 3 },
          { date: '05-19', value: 5 },
          { date: '05-20', value: 2 },
          { date: '05-21', value: 7 },
          { date: '05-22', value: 4 },
          { date: '05-23', value: 6 },
          { date: '05-24', value: 5 }
        ]
      }
    ]
  },
  opportunities: {
    label: '本月商机',
    unit: '个',
    value: computed(() => stats.value?.newOpportunities || 0),
    series: [
      {
        name: '商机趋势',
        color: '#f97316',
        data: [
          { date: '05-18', value: 1 },
          { date: '05-19', value: 3 },
          { date: '05-20', value: 2 },
          { date: '05-21', value: 4 },
          { date: '05-22', value: 2 },
          { date: '05-23', value: 5 },
          { date: '05-24', value: 3 }
        ]
      }
    ]
  },
  activeCustomers: {
    label: '本月活跃客户',
    unit: '个',
    value: computed(() => stats.value?.activeCustomers || 0),
    series: [
      {
        name: '活跃趋势',
        color: '#a855f7',
        data: [
          { date: '05-18', value: 18 },
          { date: '05-19', value: 22 },
          { date: '05-20', value: 20 },
          { date: '05-21', value: 25 },
          { date: '05-22', value: 23 },
          { date: '05-23', value: 28 },
          { date: '05-24', value: 24 }
        ]
      }
    ]
  },
  contracts: {
    label: '本月签约',
    unit: '份',
    value: computed(() => stats.value?.contractsThisMonth || 0),
    series: [
      {
        name: '签约趋势',
        color: '#3b82f6',
        data: [
          { date: '05-18', value: 0 },
          { date: '05-19', value: 1 },
          { date: '05-20', value: 0 },
          { date: '05-21', value: 2 },
          { date: '05-22', value: 1 },
          { date: '05-23', value: 0 },
          { date: '05-24', value: 1 }
        ]
      }
    ]
  },
  contractAmount: {
    label: '签约金额',
    unit: '元',
    value: computed(() => stats.value?.contractAmount || 0),
    format: formatCurrency,
    series: [
      {
        name: '金额趋势',
        color: '#06b6d4',
        data: [
          { date: '05-18', value: 15000 },
          { date: '05-19', value: 28000 },
          { date: '05-20', value: 12000 },
          { date: '05-21', value: 45000 },
          { date: '05-22', value: 22000 },
          { date: '05-23', value: 35000 },
          { date: '05-24', value: 18000 }
        ]
      }
    ]
  },
  totalRevenue: {
    label: '本月收入',
    unit: '元',
    value: computed(() => stats.value?.revenueThisMonth || 0),
    format: formatCurrency,
    series: [
      {
        name: '收入趋势',
        color: '#10b981',
        data: [
          { date: '05-18', value: 80000 },
          { date: '05-19', value: 120000 },
          { date: '05-20', value: 95000 },
          { date: '05-21', value: 150000 },
          { date: '05-22', value: 110000 },
          { date: '05-23', value: 180000 },
          { date: '05-24', value: 130000 }
        ]
      }
    ]
  },
  customers: {
    label: '客户总数',
    unit: '个',
    value: computed(() => stats.value?.totalCustomers || 0),
    series: [
      {
        name: '客户趋势',
        color: '#ec4899',
        data: [
          { date: '05-18', value: 65 },
          { date: '05-19', value: 68 },
          { date: '05-20', value: 70 },
          { date: '05-21', value: 72 },
          { date: '05-22', value: 75 },
          { date: '05-23', value: 78 },
          { date: '05-24', value: 80 }
        ]
      }
    ]
  }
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

// ==================== 销售排行表格列 ====================

const rankingColumns: DataTableColumns<CrmSalesRanking> = [
  {
    title: '排名',
    key: 'rank',
    width: 60,
    render(row) {
      let color = '#94a3b8';
      if (row.rank === 1) color = '#fbbf24';
      else if (row.rank === 2) color = '#9ca3af';
      else if (row.rank === 3) color = '#cd7f32';
      return h(
        'div',
        {
          class: 'flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold text-white',
          style: { backgroundColor: color }
        },
        row.rank
      );
    }
  },
  {
    title: '销售人员',
    key: 'ownerName',
    width: 130,
    render(row) {
      return h('div', { class: 'flex items-center gap-2' }, [
        h(
          NAvatar,
          { size: 'small', round: true, style: { backgroundColor: '#667eea' } },
          { default: () => row.ownerName.charAt(0) }
        ),
        h('span', null, row.ownerName)
      ]);
    }
  },
  {
    title: '团队',
    key: 'teamName',
    width: 170
  },
  {
    title: '成交额',
    key: 'dealAmount',
    width: 110,
    sorter: (a, b) => a.dealAmount - b.dealAmount,
    render(row) {
      return h('span', { class: 'font-medium text-orange-600' }, formatCurrency(row.dealAmount));
    }
  },
  {
    title: '成交数',
    key: 'dealCount',
    width: 80,
    sorter: (a, b) => a.dealCount - b.dealCount
  },
  {
    title: '新客户',
    key: 'newCustomers',
    width: 80,
    sorter: (a, b) => a.newCustomers - b.newCustomers
  }
];

// ==================== 待办事项 ====================

const todoList = ref([
  { id: 1, title: '跟进北京华盛科技合同签订', type: 'contract', priority: 'high', deadline: '2026-04-23' },
  { id: 2, title: '拜访深圳前海创新科技集团', type: 'visit', priority: 'medium', deadline: '2026-04-24' },
  { id: 3, title: '完成季度销售报告', type: 'report', priority: 'low', deadline: '2026-04-25' },
  { id: 4, title: '处理上海鼎新发票申请', type: 'invoice', priority: 'medium', deadline: '2026-04-23' }
]);

const priorityColors: Record<string, string> = {
  high: '#ef4444',
  medium: '#f59e0b',
  low: '#3b82f6'
};

const priorityLabels: Record<string, string> = {
  high: '紧急',
  medium: '普通',
  low: '低'
};

// ==================== 月历视图 ====================

const calendarCurrentDate = ref(new Date());

const calendarYear = computed(() => calendarCurrentDate.value.getFullYear());
const calendarMonth = computed(() => calendarCurrentDate.value.getMonth() + 1);

const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

const calendarDays = computed(() => {
  const year = calendarYear.value;
  const month = calendarMonth.value;
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const startDay = firstDay.getDay();
  const totalDays = lastDay.getDate();

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const days: Array<{
    day: number;
    isCurrentMonth: boolean;
    isToday: boolean;
    hasTodo: boolean;
    dateStr: string;
  }> = [];

  const prevMonthLastDay = new Date(year, month - 1, 0).getDate();
  for (let i = startDay - 1; i >= 0; i--) {
    const d = prevMonthLastDay - i;
    const dateStr = `${year}-${String(month - 1 <= 0 ? 12 : month - 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    days.push({ day: d, isCurrentMonth: false, isToday: dateStr === todayStr, hasTodo: false, dateStr });
  }

  for (let i = 1; i <= totalDays; i++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    days.push({ day: i, isCurrentMonth: true, isToday: dateStr === todayStr, hasTodo: checkHasTodo(dateStr), dateStr });
  }

  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    const dateStr = `${year}-${String(month + 1 > 12 ? 1 : month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    days.push({ day: i, isCurrentMonth: false, isToday: dateStr === todayStr, hasTodo: false, dateStr });
  }

  return days;
});

function checkHasTodo(dateStr: string): boolean {
  return todoList.value.some(t => t.deadline === dateStr);
}

function prevCalendarMonth() {
  const d = new Date(calendarCurrentDate.value);
  d.setMonth(d.getMonth() - 1);
  calendarCurrentDate.value = d;
}

function nextCalendarMonth() {
  const d = new Date(calendarCurrentDate.value);
  d.setMonth(d.getMonth() + 1);
  calendarCurrentDate.value = d;
}

// ==================== 快捷操作 ====================

function handleAction(action: string) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // 这里可以添加具体的操作逻辑
}

// ==================== 数据加载 ====================

async function loadData() {
  loading.value = true;
  try {
    const [statsRes, funnelRes, rankingRes] = await Promise.all([
      fetchDashboardStats(),
      fetchSalesFunnel(),
      fetchSalesRanking()
    ]);
    stats.value = statsRes.data;
    funnel.value = funnelRes.data;
    ranking.value = rankingRes.data;
  } finally {
    loading.value = false;
  }
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="dashboard-container">
    <div class="!p-0">
      <!-- 页面标题 + 快捷按钮 -->
      <div class="mb-6 flex items-center justify-between">
        <!-- 20261123-chenweihua：标题加 20px 左间距，与下方卡片内边距对齐 -->
        <div class="pl-5">
          <h1 class="txt-1 text-2xl font-bold">CRM工作台</h1>
          <p class="txt-2 mt-1 text-sm">欢迎回来，今天有 {{ todoList.length }} 项待办事项</p>
        </div>
        <div class="flex items-center gap-3">
          <NButton type="primary" size="small" round @click="handleAction('addCustomer')">
            <template #icon><NIcon :component="PersonAddOutline" aria-hidden="true" /></template>
            新建客户
          </NButton>
          <NButton type="info" size="small" round @click="handleAction('addFollowup')">
            <template #icon><NIcon :component="CallOutline" aria-hidden="true" /></template>
            新建跟进
          </NButton>
          <NButton type="warning" size="small" round @click="handleAction('addOpportunity')">
            <template #icon><NIcon :component="DocumentTextOutline" aria-hidden="true" /></template>
            新建商机
          </NButton>
          <NButton type="success" size="small" round @click="handleAction('addContract')">
            <template #icon><NIcon :component="FileTrayOutline" aria-hidden="true" /></template>
            新建合同
          </NButton>
          <NButton type="default" size="small" round @click="handleAction('viewReport')">
            <template #icon><NIcon :component="BarChartOutline" aria-hidden="true" /></template>
            数据报表
          </NButton>
        </div>
      </div>

      <!-- 核心指标 -->
      <div class="grid mb-4 w-full" style="grid-template-columns: repeat(6, 1fr); gap: 16px">
        <NCard :bordered="false" hoverable>
          <div class="txt-3 mb-1 text-xs">客户总数</div>
          <div class="text-xl text-pink-500 font-bold">
            {{ stats?.totalCustomers || 0 }}
            <span class="txt-3 ml-1 text-xs">个</span>
          </div>
          <div class="txt-3 mt-1 text-xs">+{{ stats?.newCustomersThisMonth || 0 }} 本月新增</div>
          <MiniTrendChart :series="trendData.customers.series" :loading="loading" :height="60" />
        </NCard>

        <NCard :bordered="false" hoverable>
          <div class="txt-3 mb-1 text-xs">本月收入</div>
          <div class="text-xl text-green-600 font-bold">
            {{ formatCurrency(stats?.revenueThisMonth || 0) }}
            <span class="txt-3 ml-1 text-xs">元</span>
          </div>
          <div class="mt-1 text-xs">
            <span class="text-green-600">+12.5%</span>
            <span class="txt-3 ml-1">环比增长</span>
          </div>
          <MiniTrendChart
            :series="[{ name: '收入', color: '#22c55e', data: incomeData }]"
            :loading="loading"
            :height="60"
          />
        </NCard>

        <NCard :bordered="false" hoverable>
          <div class="txt-3 mb-1 text-xs">本月支出</div>
          <div class="text-xl text-red-500 font-bold">
            {{ formatCurrency((stats?.revenueThisMonth || 0) * 0.6) }}
            <span class="txt-3 ml-1 text-xs">元</span>
          </div>
          <div class="mt-1 text-xs">
            <span class="text-red-500">-8.3%</span>
            <span class="txt-3 ml-1">环比下降</span>
          </div>
          <MiniTrendChart
            :series="[{ name: '支出', color: '#f87171', data: expenseData }]"
            :loading="loading"
            :height="60"
          />
        </NCard>

        <NCard :bordered="false" hoverable>
          <div class="txt-3 mb-1 text-xs">本月待回款</div>
          <div class="text-xl text-orange-500 font-bold">
            {{ formatCurrency(stats?.pendingAmount || 0) }}
            <span class="txt-3 ml-1 text-xs">元</span>
          </div>
          <div class="mt-1 text-xs">
            <span class="text-red-500">{{ formatCurrency(stats?.overdueAmount || 0) }}</span>
            <span class="txt-3 ml-1">逾期金额</span>
          </div>
          <MiniTrendChart
            :series="[{ name: '回款', color: '#f97316', data: pendingData }]"
            :loading="loading"
            :height="60"
          />
        </NCard>

        <NCard :bordered="false" hoverable>
          <div class="txt-3 mb-1 text-xs">本月商机转化率</div>
          <div class="text-xl text-blue-500 font-bold">
            {{ stats?.conversionRate || 0 }}
            <span class="txt-3 ml-1 text-xs">%</span>
          </div>
          <div class="mt-1 text-xs">
            <span class="text-green-600">成交 {{ stats?.wonOpportunities || 0 }}</span>
            <span class="txt-3 ml-1">/ 流失 {{ stats?.lostOpportunities || 0 }}</span>
          </div>
          <MiniTrendChart
            :series="[{ name: '转化', color: '#3b82f6', data: conversionData }]"
            :loading="loading"
            :height="60"
          />
        </NCard>

        <NCard :bordered="false" hoverable>
          <div class="txt-3 mb-1 text-xs">本月收支对比</div>
          <div class="text-xl text-cyan-500 font-bold">
            {{ formatCurrency(stats?.revenueThisMonth || 0) }}
            <span class="txt-3 ml-1 text-xs">元</span>
          </div>
          <div class="mt-1 text-xs">
            <span class="text-green-600">收入</span>
            <span class="txt-3 ml-1">vs</span>
            <span class="ml-1 text-red-500">支出</span>
          </div>
          <MiniTrendChart
            :series="[
              { name: '收入', color: '#22c55e', data: incomeData },
              { name: '支出', color: '#f87171', data: expenseData }
            ]"
            :loading="loading"
            :height="60"
          />
        </NCard>
      </div>

      <!-- 展开按钮 -->
      <div class="mb-4 flex justify-center">
        <NButton text type="primary" size="small" @click="showSecondRow = !showSecondRow">
          <template #icon>
            <NIcon
              :component="CaretDownOutline"
              :class="{ 'rotate-180': showSecondRow }"
              class="transition-transform duration-300"
              aria-hidden="true"
            />
          </template>
          {{ showSecondRow ? '收起' : '展开' }}趋势统计
        </NButton>
      </div>

      <!-- 趋势统计图 -->
      <Transition name="slide-down">
        <div
          v-if="showSecondRow"
          class="second-row-grid grid mb-4"
          style="grid-template-columns: repeat(5, 1fr); gap: 16px"
        >
          <NCard :bordered="false" hoverable>
            <div class="txt-3 mb-1 text-xs">{{ trendData.followups.label }}</div>
            <div class="text-xl text-green-600 font-bold">
              {{ stats?.followupsThisMonth || 0 }}
              <span class="txt-3 ml-1 text-xs">次</span>
            </div>
            <MiniTrendChart :series="trendData.followups.series" :loading="loading" :height="60" />
          </NCard>

          <NCard :bordered="false" hoverable>
            <div class="txt-3 mb-1 text-xs">{{ trendData.opportunities.label }}</div>
            <div class="text-xl text-orange-500 font-bold">
              {{ stats?.newOpportunities || 0 }}
              <span class="txt-3 ml-1 text-xs">个</span>
            </div>
            <MiniTrendChart :series="trendData.opportunities.series" :loading="loading" :height="60" />
          </NCard>

          <NCard :bordered="false" hoverable>
            <div class="txt-3 mb-1 text-xs">本月活跃客户</div>
            <div class="text-xl text-purple-500 font-bold">
              {{ stats?.activeCustomers || 0 }}
              <span class="txt-3 ml-1 text-xs">个</span>
            </div>
            <MiniTrendChart :series="trendData.activeCustomers.series" :loading="loading" :height="60" />
          </NCard>

          <NCard :bordered="false" hoverable>
            <div class="txt-3 mb-1 text-xs">本月新增合同</div>
            <div class="text-xl text-blue-500 font-bold">
              {{ stats?.newContractsThisMonth || 0 }}
              <span class="txt-3 ml-1 text-xs">份</span>
            </div>
            <MiniTrendChart
              :series="[{ name: '新合同', color: '#3b82f6', data: incomeData }]"
              :loading="loading"
              :height="60"
            />
          </NCard>

          <NCard :bordered="false" hoverable>
            <div class="txt-3 mb-1 text-xs">本月线索数</div>
            <div class="text-xl text-pink-500 font-bold">
              {{ stats?.totalCustomers || 0 }}
              <span class="txt-3 ml-1 text-xs">个</span>
            </div>
            <div class="txt-3 mt-1 text-xs">待转化 {{ stats?.newCustomersThisMonth || 0 }} 个</div>
            <MiniTrendChart :series="trendData.customers.series" :loading="loading" :height="50" />
          </NCard>
        </div>
      </Transition>

      <!-- 销售漏斗和待办事项 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="16" class="mb-4">
        <!-- 销售漏斗 - 占1格 -->
        <NGridItem>
          <NCard title="销售漏斗" :bordered="false" class="funnel-card h-[400px]">
            <SalesFunnelChart :data="funnel" :loading="loading" />
          </NCard>
        </NGridItem>

        <!-- 待办日历 + 待办事项 - 占2格，左右布局 -->
        <NGridItem :span="2">
          <NCard :bordered="false" class="h-[400px]" content-class="!p-0">
            <template #header>
              <div class="flex items-center gap-3">
                <span>待办事项</span>
                <NTag size="small" type="error" round>{{ todoList.length }}</NTag>
              </div>
            </template>
            <template #header-extra>
              <NButton text type="primary" size="small">查看全部</NButton>
            </template>
            <div class="h-full flex">
              <!-- 月历视图 - 左侧，日历宽度加倍 -->
              <div class="mini-calendar w-[300px] shrink-0 border-r pl-2 pr-3">
                <div class="calendar-header">
                  <NButton text size="tiny" class="!px-1" @click="prevCalendarMonth">
                    <template #icon><NIcon :component="ChevronBackOutline" aria-hidden="true" /></template>
                  </NButton>
                  <span class="calendar-title">{{ calendarYear }}年{{ calendarMonth }}月</span>
                  <NButton text size="tiny" class="!px-1" @click="nextCalendarMonth">
                    <template #icon><NIcon :component="ChevronForwardOutline" aria-hidden="true" /></template>
                  </NButton>
                </div>
                <div class="week-header">
                  <span v-for="d in weekDays" :key="d" class="week-day">{{ d }}</span>
                </div>
                <div class="calendar-grid">
                  <div
                    v-for="(dayInfo, idx) in calendarDays"
                    :key="idx"
                    class="calendar-day"
                    :class="{
                      'other-month': !dayInfo.isCurrentMonth,
                      today: dayInfo.isToday,
                      'has-todo': dayInfo.hasTodo
                    }"
                  >
                    <span class="day-number">{{ dayInfo.day }}</span>
                    <span v-if="dayInfo.hasTodo && dayInfo.isCurrentMonth" class="todo-dot"></span>
                  </div>
                </div>
              </div>
              <!-- 待办列表 - 右侧 -->
              <div class="flex-1 overflow-auto py-2 pl-3 pr-3">
                <div class="space-y-2">
                  <div
                    v-for="todo in todoList"
                    :key="todo.id"
                    class="todo-row flex cursor-pointer items-center justify-between rounded-lg p-2 transition"
                  >
                    <div class="min-w-0 flex items-center gap-2">
                      <div
                        class="h-8 w-1 shrink-0 rounded-full"
                        :style="{ backgroundColor: priorityColors[todo.priority] }"
                      ></div>
                      <div class="min-w-0">
                        <div class="txt-1 truncate text-sm font-medium">{{ todo.title }}</div>
                        <div class="txt-3 text-xs">截止: {{ todo.deadline }}</div>
                      </div>
                    </div>
                    <NTag
                      size="tiny"
                      :bordered="false"
                      :style="{
                        backgroundColor: priorityColors[todo.priority] + '15',
                        color: priorityColors[todo.priority]
                      }"
                      class="shrink-0"
                    >
                      {{ priorityLabels[todo.priority] }}
                    </NTag>
                  </div>
                  <NEmpty v-if="!todoList.length" description="暂无待办" size="small" />
                </div>
              </div>
            </div>
          </NCard>
        </NGridItem>
      </NGrid>

      <!-- 销售排行和活跃客户动态 -->
      <NGrid :cols="2" :x-gap="16" :y-gap="16" class="mb-4">
        <!-- 销售排行 -->
        <NGridItem>
          <NCard title="销售排行" :bordered="false" class="h-[400px]">
            <NDataTable
              :columns="rankingColumns"
              :data="ranking.slice(0, 6)"
              :loading="loading"
              :bordered="false"
              :pagination="false"
              size="small"
              :single-line="false"
            />
          </NCard>
        </NGridItem>

        <!-- 活跃客户动态 -->
        <NGridItem>
          <NCard title="活跃客户动态" :bordered="false" class="h-[400px]">
            <template #header-extra>
              <NButton text type="primary" size="small">查看全部</NButton>
            </template>
            <div class="space-y-3">
              <div v-for="i in 5" :key="i" class="feed-row flex items-center gap-3 rounded-lg p-2 transition">
                <NAvatar :size="36" round style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)">
                  {{ ['北', '上', '深', '广', '杭'][i - 1] }}
                </NAvatar>
                <div class="flex-1">
                  <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                      <span class="txt-1 font-medium">
                        {{ ['北京华盛科技', '上海鼎新信息', '深圳前海创新', '广州云智数据', '杭州数字未来'][i - 1] }}
                      </span>
                      <span class="txt-3 text-xs">
                        {{ ['刚刚完成合同签订', '提交了报价申请', '有新跟进记录', '项目已启动', '商务谈判中'][i - 1] }}
                      </span>
                    </div>
                    <span class="txt-3 shrink-0 text-xs">
                      {{ ['5分钟前', '10分钟前', '30分钟前', '1小时前', '2小时前'][i - 1] }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </NCard>
        </NGridItem>
      </NGrid>
    </div>
  </div>
</template>

<style scoped>
.dashboard-container {
  height: 100%;
  overflow: auto;
  background: var(--fill-2, rgb(247, 248, 250));
}

/* 20261123-chenweihua：深色适配——暗色下 --fill-2（58,58,60）比卡片底色还亮，
   会出现「背景亮、卡片暗」的倒挂；改为透明露出外壳的布局底（--pv-layout），随主题联动 */
:global(html.dark) .dashboard-container {
  background: transparent;
}

/* 20261123-chenweihua：深色适配——原模板里硬编码的浅灰原子类
   （text-gray-800/500/400、bg-gray-50、hover:bg-gray-100/50）收敛到全局语义令牌，
   html.dark 下由 global.css 自动切换暗色取值，亮色取值与原灰阶一致 */
.txt-1 {
  color: var(--text-1);
}
.txt-2 {
  color: var(--text-2);
}
.txt-3 {
  color: var(--text-3);
}
.todo-row {
  background: var(--fill-2);
}
.todo-row:hover {
  background: var(--fill-3);
}
.feed-row:hover {
  background: var(--fill-2);
}

/* 展开收起动画 */
:global(.slide-down-enter-active),
:global(.slide-down-leave-active) {
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  overflow: hidden;
}
:global(.slide-down-enter-from),
:global(.slide-down-leave-to) {
  opacity: 0;
  transform: translateY(-8px);
}

:deep(.n-card) {
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

:deep(.n-card .n-card__content) {
  height: calc(100% - 40px);
  display: flex;
  flex-direction: column;
}

/* ==================== 核心指标 + 趋势统计卡片 ==================== */
:deep(.grid.mb-4 .n-card) {
  height: 168px;
  overflow: hidden;
}

:deep(.grid.mb-4 .n-card .relative) {
  flex: 1;
  min-height: 0;
}

/* ==================== 销售漏斗卡片 ==================== */
/* 20261123-chenweihua：NCard 本身是 flex 纵向布局，这里让内容区吃掉
   卡片剩余高度（flex:1 + min-height:0），图表组件 h-full 撑满内容区，
   修复图表固定高度超出卡片导致 canvas 溢出、形似"多余卡片"的问题 */
:deep(.funnel-card .n-card-content) {
  flex: 1;
  min-height: 0;
}

:deep(.n-card .n-data-table) {
  flex: 1;
  overflow: auto;
}

:deep(.n-card .space-y-3) {
  flex: 1;
  overflow: auto;
}

:deep(.n-statistic .n-statistic-value) {
  font-weight: 600;
}

/* ==================== 迷你月历样式 ==================== */
.mini-calendar {
  user-select: none;
  /* 20261123-chenweihua：右侧分隔线原为 border-gray-100（浅灰专用），改走令牌随明暗切换 */
  border-right-color: var(--divider-soft);
}

.mini-calendar .calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}

.mini-calendar .calendar-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.mini-calendar .week-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin-bottom: 4px;
}

.mini-calendar .week-day {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--text-3);
  height: 32px;
}

.mini-calendar .week-day:first-child,
.mini-calendar .week-day:last-child {
  color: #d03050;
}

.mini-calendar .calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 1px;
}

.mini-calendar .calendar-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 36px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s;
  position: relative;
}

.mini-calendar .calendar-day:hover {
  background: var(--fill-3);
}

.mini-calendar .calendar-day.other-month .day-number {
  color: var(--text-4);
}

.mini-calendar .calendar-day.today {
  background: #0088fe15;
}

.mini-calendar .calendar-day.today .day-number {
  color: rgb(var(--primary-color));
  font-weight: 600;
}

.mini-calendar .calendar-day .day-number {
  font-size: 12px;
  color: var(--text-1);
  line-height: 1;
}

.mini-calendar .todo-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #ef4444;
  position: absolute;
  bottom: 4px;
}

.mini-calendar .calendar-day.today .todo-dot {
  background: #ef4444;
}
</style>
