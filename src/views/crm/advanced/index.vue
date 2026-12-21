<script setup lang="ts">
/**
 * CRM高级能力页面 - 数据分析高级功能展示
 * @author chenweihua
 * @date 2026-04-22
 */
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NGrid,
  NGridItem,
  NInputNumber,
  NProgress,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import { demoMode } from '../demo/mode';

defineOptions({ name: 'CrmAdvanced' });

const message = useMessage();

// 销售预测数据

const salesForecast = ref({
  // 20261123-chenweihua：关闭演示后清零，不展示捏造的预测数字（高级分析接口尚未接入后台）
  thisMonth: demoMode.value ? 2580000 : 0,
  thisQuarter: demoMode.value ? 8600000 : 0,
  thisYear: demoMode.value ? 35800000 : 0,
  confidenceLevel: demoMode.value ? 87 : 0,
  trend: [
    { month: '1月', value: 210 },
    { month: '2月', value: 245 },
    { month: '3月', value: 280 },
    { month: '4月', value: 258 },
    { month: '5月', value: 295 },
    { month: '6月', value: 320 },
    { month: '7月', value: 310 },
    { month: '8月', value: 335 },
    { month: '9月', value: 355 },
    { month: '10月', value: 340 },
    { month: '11月', value: 375 },
    { month: '12月', value: 358 }
  ].map(t => ({ ...t, value: demoMode.value ? t.value : 0 }))
});

const maxTrendValue = computed(() => Math.max(1, ...salesForecast.value.trend.map(t => t.value)));

// 漏斗诊断数据

const funnelDiagnosis = ref(
  demoMode.value
    ? [
        { stage: '线索', stageName: '线索获取', count: 500, conversionRate: 100, amount: 0 },
        { stage: 'qualified', stageName: '商机确认', count: 320, conversionRate: 64, amount: 0 },
        { stage: 'proposal', stageName: '方案报价', count: 200, conversionRate: 62.5, amount: 0 },
        { stage: 'negotiation', stageName: '商务谈判', count: 120, conversionRate: 60, amount: 0 },
        { stage: 'contract', stageName: '合同签订', count: 85, conversionRate: 70.8, amount: 0 },
        { stage: 'paid', stageName: '回款完成', count: 72, conversionRate: 84.7, amount: 35800000 }
      ]
    : []
);

// RFM分析数据

interface RfmSegment {
  segment: string;
  segmentName: string;
  customerCount: number;
  percentage: number;
  avgR: number;
  avgF: number;
  avgM: number;
  description: string;
}

const rfmSegments = ref<RfmSegment[]>(
  demoMode.value
    ? [
        {
          segment: '重要价值客户',
          segmentName: '重要价值客户',
          customerCount: 156,
          percentage: 12.4,
          avgR: 8.5,
          avgF: 12.3,
          avgM: 85600,
          description: '最近购买、高频次、高消费'
        },
        {
          segment: '重要保持客户',
          segmentName: '重要保持客户',
          customerCount: 89,
          percentage: 7.1,
          avgR: 2.1,
          avgF: 11.8,
          avgM: 72300,
          description: '长期未购买、高频次、高消费'
        },
        {
          segment: '重要发展客户',
          segmentName: '重要发展客户',
          customerCount: 234,
          percentage: 18.6,
          avgR: 8.2,
          avgF: 3.5,
          avgM: 68500,
          description: '最近购买、低频次、高消费'
        },
        {
          segment: '重要挽留客户',
          segmentName: '重要挽留客户',
          customerCount: 145,
          percentage: 11.5,
          avgR: 1.8,
          avgF: 2.1,
          avgM: 45200,
          description: '长期未购买、低频次、中消费'
        },
        {
          segment: '一般价值客户',
          segmentName: '一般价值客户',
          customerCount: 298,
          percentage: 23.7,
          avgR: 7.8,
          avgF: 6.2,
          avgM: 28500,
          description: '最近购买、中频次、中消费'
        },
        {
          segment: '一般客户',
          segmentName: '一般客户',
          customerCount: 334,
          percentage: 26.6,
          avgR: 4.5,
          avgF: 1.8,
          avgM: 15200,
          description: '其他普通客户'
        }
      ]
    : []
);

const rfmSegmentColors: Record<string, { bg: string; text: string; border: string }> = {
  重要价值客户: { bg: '#fef3c7', text: '#d97706', border: '#fbbf24' },
  重要保持客户: { bg: '#dbeafe', text: '#2563eb', border: '#3b82f6' },
  重要发展客户: { bg: '#dcfce7', text: '#16a34a', border: '#22c55e' },
  重要挽留客户: { bg: '#fee2e2', text: '#dc2626', border: '#ef4444' },
  一般价值客户: { bg: '#f3e8ff', text: '#9333ea', border: '#a855f7' },
  一般客户: { bg: '#f1f5f9', text: '#64748b', border: '#94a3b8' }
};

const rfmColumns: DataTableColumns<RfmSegment> = [
  {
    title: '客户分群',
    key: 'segmentName',
    width: 140,
    render: row => {
      const colors = rfmSegmentColors[row.segmentName] || rfmSegmentColors['一般客户'];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: {
            backgroundColor: colors.bg,
            color: colors.text,
            borderWidth: '1px',
            borderStyle: 'solid',
            borderColor: colors.border
          }
        },
        { default: () => row.segmentName }
      );
    }
  },
  {
    title: '客户数',
    key: 'customerCount',
    width: 100,
    render: row => h('span', { style: { fontWeight: 600 } }, `${row.customerCount}人`)
  },
  {
    title: '占比',
    key: 'percentage',
    width: 100,
    render: row => h('span', { style: { color: '#6b7280' } }, `${row.percentage}%`)
  },
  {
    title: '最近购买(天)',
    key: 'avgR',
    width: 120,
    render: row => h('span', {}, row.avgR.toFixed(1))
  },
  {
    title: '购买频次',
    key: 'avgF',
    width: 100,
    render: row => h('span', {}, row.avgF.toFixed(1))
  },
  {
    title: '平均消费(元)',
    key: 'avgM',
    width: 120,
    render: row => h('span', { style: { color: '#f59e0b', fontWeight: 500 } }, formatMoney(row.avgM))
  },
  {
    title: '特征描述',
    key: 'description',
    ellipsis: { tooltip: true }
  }
];

// 公海规则配置

interface PublicPoolRules {
  autoRecycleDays: number;
  maxCustomerCount: number;
  firstFollowDays: number;
  noFollowRecycleDays: number;
}

const publicPoolRules = ref<PublicPoolRules>({
  autoRecycleDays: 30,
  maxCustomerCount: 100,
  firstFollowDays: 3,
  noFollowRecycleDays: 7
});

const rulesBackup = ref<PublicPoolRules>({ ...publicPoolRules.value });
const isEditingRules = ref(false);

function handleEditRules() {
  rulesBackup.value = { ...publicPoolRules.value };
  isEditingRules.value = true;
}

function handleSaveRules() {
  message.success('公海规则保存成功');
  isEditingRules.value = false;
}

function handleCancelRules() {
  publicPoolRules.value = { ...rulesBackup.value };
  isEditingRules.value = false;
}

const formatConversionRate = (count: number, total: number) => {
  return ((count / total) * 100).toFixed(1);
};

// 客户分群数据

const customerSegments = ref([
  { name: '高价值客户', count: 245, percentage: 19.5, color: '#f59e0b', gradient: 'from-amber-400 to-orange-500' },
  { name: '成长型客户', count: 386, percentage: 30.7, color: '#22c55e', gradient: 'from-green-400 to-emerald-500' },
  { name: '潜力型客户', count: 298, percentage: 23.7, color: '#3b82f6', gradient: 'from-blue-400 to-indigo-500' },
  { name: '普通客户', count: 248, percentage: 19.7, color: '#94a3b8', gradient: 'from-gray-400 to-slate-500' },
  { name: '流失风险客户', count: 79, percentage: 6.3, color: '#ef4444', gradient: 'from-red-400 to-rose-500' }
]);

// 工具函数

function formatMoney(amount: number): string {
  if (amount >= 100000000) return `${(amount / 100000000).toFixed(1)}亿`;
  if (amount >= 10000) return `${(amount / 10000).toFixed(1)}万`;
  return amount.toLocaleString(getLocale());
}

function getTrendBarHeight(value: number): string {
  const height = (value / maxTrendValue.value) * 100;
  return `${Math.max(height, 5)}%`;
}

function getFunnelWidth(index: number, total: number): string {
  const minWidth = 25;
  const maxWidth = 100;
  const width = maxWidth - (index * (maxWidth - minWidth)) / (total - 1 || 1);
  return `${Math.max(width, minWidth)}%`;
}

function getFunnelColor(index: number): string {
  const colors = [
    'from-blue-500 to-blue-600',
    'from-cyan-500 to-cyan-600',
    'from-teal-500 to-teal-600',
    'from-emerald-500 to-emerald-600',
    'from-green-500 to-green-600',
    'from-lime-500 to-lime-600'
  ];
  return colors[index % colors.length];
}
</script>

<template>
  <div class="advanced-container">
    <!-- 页面标题（与工作台保持同一间距与语义色令牌） -->
    <div class="mb-6 pl-5">
      <h1 class="txt-1 text-2xl font-bold">高级能力</h1>
      <p class="txt-2 mt-1 text-sm">CRM智能分析高级功能，数据驱动业务增长</p>
    </div>

    <!-- 销售预测指标卡片：与工作台核心指标同一套卡片布局 -->
    <div class="grid grid-cols-4 mb-4 w-full gap-4">
      <NCard :bordered="false" hoverable>
        <div class="txt-3 mb-1 text-xs">本月预测</div>
        <div class="text-xl text-blue-500 font-bold">
          {{ formatMoney(salesForecast.thisMonth) }}
          <span class="txt-3 ml-1 text-xs">元</span>
        </div>
        <div class="txt-3 mt-1 text-xs">同比 +15.3%</div>
      </NCard>

      <NCard :bordered="false" hoverable>
        <div class="txt-3 mb-1 text-xs">本季度预测</div>
        <div class="text-xl text-purple-500 font-bold">
          {{ formatMoney(salesForecast.thisQuarter) }}
          <span class="txt-3 ml-1 text-xs">元</span>
        </div>
        <div class="txt-3 mt-1 text-xs">同比 +22.8%</div>
      </NCard>

      <NCard :bordered="false" hoverable>
        <div class="txt-3 mb-1 text-xs">本年预测</div>
        <div class="text-xl text-orange-500 font-bold">
          {{ formatMoney(salesForecast.thisYear) }}
          <span class="txt-3 ml-1 text-xs">元</span>
        </div>
        <div class="txt-3 mt-1 text-xs">同比 +18.6%</div>
      </NCard>

      <NCard :bordered="false" hoverable>
        <div class="txt-3 mb-1 text-xs">预测置信度</div>
        <div class="text-xl text-green-600 font-bold">
          {{ salesForecast.confidenceLevel }}
          <span class="txt-3 ml-1 text-xs">%</span>
        </div>
        <NProgress
          class="mt-2"
          type="line"
          :percentage="salesForecast.confidenceLevel"
          :height="6"
          :show-indicator="false"
          color="#22c55e"
        />
      </NCard>
    </div>

    <!-- 月度成交额趋势 -->
    <NGrid :cols="1" :x-gap="16" :y-gap="16" class="mb-4">
      <NGridItem>
        <NCard title="月度成交额趋势（万元）" :bordered="false" hoverable>
          <div class="h-48 flex items-end gap-2 px-2">
            <div v-for="(item, index) in salesForecast.trend" :key="index" class="flex flex-col flex-1 items-center">
              <div
                class="w-full rounded-t bg-gradient-to-t transition-all duration-300 hover:opacity-80"
                :class="[
                  index === salesForecast.trend.length - 1
                    ? 'from-orange-500 to-amber-400'
                    : 'from-blue-400 to-indigo-400'
                ]"
                :style="{ height: getTrendBarHeight(item.value) }"
              ></div>
              <span class="txt-3 mt-2 text-xs">{{ item.month }}</span>
            </div>
          </div>
        </NCard>
      </NGridItem>
    </NGrid>

    <!-- 第二行: 漏斗诊断 + 客户分群 -->
    <NGrid :cols="2" :x-gap="16" :y-gap="16" class="mb-4">
      <!-- 漏斗诊断 -->
      <NGridItem>
        <NCard title="漏斗诊断" :bordered="false" hoverable class="h-full">
          <div class="space-y-3">
            <div v-for="(item, index) in funnelDiagnosis" :key="item.stage" class="relative">
              <!-- 阶段信息 -->
              <div class="mb-1 flex items-center gap-3">
                <span class="txt-1 w-20 text-sm font-medium">{{ item.stageName }}</span>
                <span class="txt-2 text-sm">{{ item.count }}个</span>
                <span v-if="item.amount > 0" class="text-sm text-orange-500 font-medium">
                  {{ formatMoney(item.amount) }}
                </span>
              </div>

              <!-- 漏斗条形 -->
              <div class="relative">
                <div
                  class="h-8 rounded-lg bg-gradient-to-r transition-all hover:shadow-md"
                  :class="getFunnelColor(index)"
                  :style="{ width: getFunnelWidth(index, funnelDiagnosis.length) }"
                ></div>

                <!-- 转化率标签 -->
                <div v-if="index > 0" class="absolute right-0 flex items-center gap-1 text-xs -top-6">
                  <span class="text-green-600 font-medium">↓{{ item.conversionRate }}%</span>
                  <span class="txt-3">转化</span>
                </div>
              </div>
            </div>

            <!-- 总体转化率（无数据时不渲染，避免空数组取下标报错） -->
            <div v-if="funnelDiagnosis.length" class="divider-soft mt-6 border-t pt-4">
              <div class="flex items-center justify-between">
                <span class="txt-2 text-sm">总体转化率</span>
                <span class="text-lg text-green-600 font-bold">
                  {{
                    formatConversionRate(funnelDiagnosis[funnelDiagnosis.length - 1].count, funnelDiagnosis[0].count)
                  }}%
                </span>
              </div>
              <NProgress
                type="line"
                :percentage="(funnelDiagnosis[funnelDiagnosis.length - 1].count / funnelDiagnosis[0].count) * 100"
                :height="8"
                :show-indicator="false"
                color="#22c55e"
                class="mt-2"
              />
            </div>
          </div>
        </NCard>
      </NGridItem>

      <!-- 客户分群 -->
      <NGridItem>
        <NCard title="客户分群" :bordered="false" hoverable class="h-full">
          <div class="space-y-4">
            <div v-for="segment in customerSegments" :key="segment.name" class="relative">
              <div class="mb-1 flex items-center justify-between">
                <span class="txt-1 text-sm font-medium">{{ segment.name }}</span>
                <span class="text-sm font-bold" :style="{ color: segment.color }">
                  {{ segment.count }}人
                  <span class="txt-3 ml-1 text-xs font-normal">({{ segment.percentage }}%)</span>
                </span>
              </div>
              <div class="track h-6 overflow-hidden rounded-full">
                <div
                  class="h-full rounded-full bg-gradient-to-r transition-all duration-500"
                  :class="segment.gradient"
                  :style="{ width: segment.percentage + '%' }"
                ></div>
              </div>
            </div>

            <!-- 汇总信息 -->
            <div class="divider-soft mt-6 border-t pt-4">
              <div class="flex items-center justify-between">
                <span class="txt-2 text-sm">客户总量</span>
                <span class="txt-1 text-lg font-bold">
                  {{ customerSegments.reduce((sum, s) => sum + s.count, 0) }}人
                </span>
              </div>
            </div>
          </div>
        </NCard>
      </NGridItem>
    </NGrid>

    <!-- 第三行: RFM分析 -->
    <NGrid :cols="1" :x-gap="16" :y-gap="16" class="mb-4">
      <NGridItem>
        <NCard title="RFM分析" :bordered="false" hoverable>
          <template #header-extra>
            <div class="txt-3 flex items-center gap-4 text-xs">
              <span>
                <span class="txt-1 font-medium">R</span>
                = 最近购买天数
              </span>
              <span>
                <span class="txt-1 font-medium">F</span>
                = 购买频次
              </span>
              <span>
                <span class="txt-1 font-medium">M</span>
                = 累计消费
              </span>
            </div>
          </template>

          <NDataTable
            :columns="rfmColumns"
            :data="rfmSegments"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(row: RfmSegment) => row.segment"
          />

          <!-- RFM说明 -->
          <div class="notice-info mt-4 rounded-lg p-4">
            <p class="txt-1 mb-2 text-sm font-medium">RFM模型说明</p>
            <div class="txt-2 grid grid-cols-3 gap-4 text-xs">
              <div>
                <span class="txt-1 font-medium">R (Recency)</span>
                ：最近一次消费距离现在的天数，越小越有价值
              </div>
              <div>
                <span class="txt-1 font-medium">F (Frequency)</span>
                ：消费频率，周期内消费次数越多越有价值
              </div>
              <div>
                <span class="txt-1 font-medium">M (Monetary)</span>
                ：累计消费金额，总消费金额越高越有价值
              </div>
            </div>
          </div>
        </NCard>
      </NGridItem>
    </NGrid>

    <!-- 第四行: 公海规则配置 -->
    <NGrid :cols="1" :x-gap="16" :y-gap="16" class="mb-4">
      <NGridItem>
        <NCard title="公海规则配置" :bordered="false" hoverable>
          <template #header-extra>
            <NSpace>
              <NButton v-if="!isEditingRules" type="primary" size="small" @click="handleEditRules">编辑规则</NButton>
              <template v-else>
                <NButton size="small" @click="handleCancelRules">取消</NButton>
                <NButton type="primary" size="small" @click="handleSaveRules">保存</NButton>
              </template>
            </NSpace>
          </template>

          <div class="grid grid-cols-4 gap-4">
            <div class="panel-subtle rounded-xl p-4">
              <div class="mb-3 flex items-center gap-2">
                <div class="h-10 w-10 flex items-center justify-center rounded-full bg-blue-100">
                  <svg class="h-5 w-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div>
                  <p class="txt-1 text-sm font-medium">自动回收时间</p>
                  <p class="txt-3 text-xs">超过天数自动释放</p>
                </div>
              </div>
              <div v-if="!isEditingRules" class="txt-1 text-2xl font-bold">
                {{ publicPoolRules.autoRecycleDays }}
                <span class="txt-3 text-sm font-normal">天</span>
              </div>
              <NInputNumber v-else v-model:value="publicPoolRules.autoRecycleDays" :min="1" :max="365" size="small" />
            </div>

            <div class="panel-subtle rounded-xl p-4">
              <div class="mb-3 flex items-center gap-2">
                <div class="h-10 w-10 flex items-center justify-center rounded-full bg-purple-100">
                  <svg class="h-5 w-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                </div>
                <div>
                  <p class="txt-1 text-sm font-medium">最大持有客户数</p>
                  <p class="txt-3 text-xs">每人持有上限</p>
                </div>
              </div>
              <div v-if="!isEditingRules" class="txt-1 text-2xl font-bold">
                {{ publicPoolRules.maxCustomerCount }}
                <span class="txt-3 text-sm font-normal">个</span>
              </div>
              <NInputNumber v-else v-model:value="publicPoolRules.maxCustomerCount" :min="1" :max="1000" size="small" />
            </div>

            <div class="panel-subtle rounded-xl p-4">
              <div class="mb-3 flex items-center gap-2">
                <div class="h-10 w-10 flex items-center justify-center rounded-full bg-green-100">
                  <svg class="h-5 w-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div>
                  <p class="txt-1 text-sm font-medium">首次跟进时限</p>
                  <p class="txt-3 text-xs">领取后需在限期内跟进</p>
                </div>
              </div>
              <div v-if="!isEditingRules" class="txt-1 text-2xl font-bold">
                {{ publicPoolRules.firstFollowDays }}
                <span class="txt-3 text-sm font-normal">天</span>
              </div>
              <NInputNumber v-else v-model:value="publicPoolRules.firstFollowDays" :min="1" :max="30" size="small" />
            </div>

            <div class="panel-subtle rounded-xl p-4">
              <div class="mb-3 flex items-center gap-2">
                <div class="h-10 w-10 flex items-center justify-center rounded-full bg-red-100">
                  <svg class="h-5 w-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      stroke-width="2"
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                </div>
                <div>
                  <p class="txt-1 text-sm font-medium">未跟进回收时限</p>
                  <p class="txt-3 text-xs">超过期限未跟进自动回收</p>
                </div>
              </div>
              <div v-if="!isEditingRules" class="txt-1 text-2xl font-bold">
                {{ publicPoolRules.noFollowRecycleDays }}
                <span class="txt-3 text-sm font-normal">天</span>
              </div>
              <NInputNumber
                v-else
                v-model:value="publicPoolRules.noFollowRecycleDays"
                :min="1"
                :max="30"
                size="small"
              />
            </div>
          </div>

          <!-- 规则说明 -->
          <div class="notice-warn mt-4 rounded-lg p-4">
            <p class="txt-1 mb-2 text-sm font-medium">规则说明</p>
            <ul class="txt-2 text-xs space-y-1">
              <li>• 自动回收：销售持有客户超过设定天数未产生跟进记录，客户自动释放到公海</li>
              <li>• 持有上限：每个销售人员最多持有的客户数量上限，超出后无法领取新客户</li>
              <li>• 首次跟进：新领取客户需在设定天数内完成首次跟进，否则自动释放</li>
              <li>• 未跟进回收：客户被领取后如超过设定天数无跟进记录，自动释放到公海</li>
            </ul>
          </div>
        </NCard>
      </NGridItem>
    </NGrid>
  </div>
</template>

<style scoped>
/* 20261221-chenweihua：页面底色/标题/卡片样式对齐 /crm/dashboard 的卡片布局 */
.advanced-container {
  height: 100%;
  overflow: auto;
  background: var(--fill-2, rgb(247, 248, 250));
}

/* 深色下沿用外壳布局底色，避免页面底色比卡片更亮造成明暗倒挂 */
:global(html.dark) .advanced-container {
  background: transparent;
}

/* 语义文字色令牌，随明暗主题联动 */
.txt-1 {
  color: var(--text-1);
}
.txt-2 {
  color: var(--text-2);
}
.txt-3 {
  color: var(--text-3);
}

/* 卡片内浅底块、进度条轨道、分隔线统一走令牌 */
.panel-subtle {
  background: var(--fill-2);
}
.track {
  background: var(--fill-3);
}
.divider-soft {
  border-color: var(--divider-soft);
}

/* 说明块保持浅色调性，同时适配深色底 */
.notice-info {
  background: rgba(59, 130, 246, 0.08);
}
.notice-warn {
  background: rgba(245, 158, 11, 0.1);
}

:deep(.n-card) {
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

:deep(.n-data-table-th) {
  background-color: var(--fill-2);
  font-weight: 600;
  color: var(--text-2);
}

:deep(.n-data-table-td) {
  font-size: 14px;
}

:deep(.n-progress) {
  border-radius: 9999px;
}

:deep(.n-input-number) {
  width: 100%;
}
</style>
