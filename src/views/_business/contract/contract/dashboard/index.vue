<script setup lang="ts">
/**
 * 合同首页仪表盘
 *
 * 功能说明：
 * 1. 收款统计卡片
 * 2. 合同量图表（柱状图）
 * 3. 健康度指标
 * 4. 快捷入口
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NGi,
  NGrid,
  NIcon,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import { DocumentTextOutline, ListOutline, RefreshOutline } from '@vicons/ionicons5';
import { CONTRACT_TYPE_MAP } from '../types';
import type {
  ContractDashboardStatistics,
  ContractDetail,
  ContractStatistics,
  ContractType,
  HealthIndicator as HealthIndicatorType,
  YearContractData
} from '../types';
import {
  fetchContractDashboard,
  fetchContractListWithPage,
  fetchContractPrice,
  fetchHealthIndicator,
  fetchYearContractCount
} from '../api';
import { ContractChart, HealthIndicator, StatsCards } from './components';

const router = useRouter();
const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 统计数据 */
const dashboardStats = ref<ContractDashboardStatistics | null>(null);
const priceStats = ref<ContractStatistics | null>(null);
const healthIndicators = ref<HealthIndicatorType[]>([]);
const yearContractData = ref<YearContractData | null>(null);

/** 季度选项 */
const quarterOptions = [
  { id: 1, name: '第一季度' },
  { id: 2, name: '第二季度' },
  { id: 3, name: '第三季度' },
  { id: 4, name: '第四季度' }
];

/** 当前选中的季度 */
const currentQuarter = ref<number>(1);

/** 年份选项 */
const yearOptions = computed(() => {
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let i = currentYear - 2; i <= currentYear + 1; i++) {
    years.push({ label: `${i}年`, value: i.toString() });
  }
  return years;
});

/** 当前选中的年份 */
const currentYear = ref<string>(new Date().getFullYear().toString());

/** 待办合同列表 */
const todoContractList = ref<ContractDetail[]>([]);

/** 金额展示：千分位 + 两位小数（后端金额可能是字符串，统一 Number 收口） */
function formatMoney(value?: number | string): string {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? `￥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : '-';
}

/** 表格列定义 */
const columns: DataTableColumns<ContractDetail> = [
  {
    title: '合同名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同分类',
    key: 'type',
    width: 100,
    ellipsis: { tooltip: true },
    // 后端下发枚举值，页面展示中文分类名
    render: row => CONTRACT_TYPE_MAP[row.type as ContractType]?.label || '-'
  },
  {
    title: '合同金额',
    key: 'contractMoney',
    width: 120,
    align: 'right',
    ellipsis: { tooltip: true },
    render: row => formatMoney(row.contractMoney ?? row.amount)
  }
];

/**
 * 20261107-chenweihua-首页合同表格加载真实数据
 *
 * 原先 todoContractList 恒为空数组，页面永远只有「无数据」。
 * 这里复用合同列表页同一分页接口取最近 5 条；失败只清空表格，不影响其它统计区。
 */
async function loadTodoContractList() {
  try {
    const res = await fetchContractListWithPage({ pageNo: 1, pageSize: 5 });
    todoContractList.value = res?.code === '0' || res?.code === 0 ? res.data?.list || [] : [];
  } catch (error) {
    console.error('加载首页合同列表失败:', error);
    todoContractList.value = [];
  }
}

/** 加载合同首页数据 */
async function loadDashboardData() {
  loading.value = true;

  try {
    const [dashboardRes, priceRes, yearRes, healthRes] = await Promise.all([
      fetchContractDashboard(),
      fetchContractPrice(currentQuarter.value),
      fetchYearContractCount(currentYear.value),
      fetchHealthIndicator(currentYear.value),
      loadTodoContractList()
    ]);

    if (dashboardRes?.code === '0' || dashboardRes?.code === 0) {
      dashboardStats.value = dashboardRes.data;
    }

    if (priceRes?.code === '0' || priceRes?.code === 0) {
      priceStats.value = priceRes.data;
      // 价格统计接口额外回传 quarter，共享 ContractStatistics 未声明，视图侧交叉补全
      const priceData = priceRes.data as (ContractStatistics & { quarter?: number }) | undefined;
      currentQuarter.value = priceData?.quarter || 1;
    }

    if (yearRes?.code === '0' || yearRes?.code === 0) {
      yearContractData.value = yearRes.data;
    }

    if (healthRes?.code === '0' || healthRes?.code === 0) {
      healthIndicators.value = healthRes.data || [];
    }
  } catch (error) {
    console.error('加载合同首页数据失败:', error);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/** 刷新数据 */
async function handleRefresh() {
  await loadDashboardData();
  message.success('刷新成功');
}

/** 季度变化 */
async function handleQuarterChange(quarter: number) {
  currentQuarter.value = quarter;
  try {
    const res = await fetchContractPrice(quarter);
    if (res?.code === '0' || res?.code === 0) {
      priceStats.value = res.data;
    }
  } catch (error) {
    console.error('加载季度数据失败:', error);
  }
}

/** 年份变化 */
async function handleYearChange(year: string) {
  currentYear.value = year;
  try {
    const [yearRes, healthRes] = await Promise.all([fetchYearContractCount(year), fetchHealthIndicator(year)]);

    if (yearRes?.code === '0' || yearRes?.code === 0) {
      yearContractData.value = yearRes.data;
    }

    if (healthRes?.code === '0' || healthRes?.code === 0) {
      healthIndicators.value = healthRes.data || [];
    }
  } catch (error) {
    console.error('加载年度数据失败:', error);
  }
}

/** 统计卡片点击：统一进合同管理列表页 */
function handleCardClick(type: string) {
  router.push({ name: 'oa_contract_list', query: { filter: type } });
}

/** 打开合同管理列表页（右上角「合同管理」按钮使用） */
function goToContractList() {
  router.push({ name: 'oa_contract_list' });
}

/**
 * 20261108-chenweihua：首页表格行点击进该行合同详情。
 * 原先整行点击统一跳合同管理列表页，用户点合同名称/分类/金额后落在列表，
 * 与合同列表页的整行点击行为不一致；这里改为携带该行 id 进详情页。
 * 右上角「合同管理」按钮仍保留跳列表，不受影响。
 */
function goToContractDetail(row: ContractDetail) {
  router.push({ name: 'contract_contract_detail', query: { id: row.id } });
}

/**
 * 表格行属性：Naive UI 的 NDataTable 没有 row-click 事件，
 * 行点击必须通过 row-props 注入 onClick（原写法点了没反应）。
 */
function rowProps(row: ContractDetail) {
  return {
    style: 'cursor: pointer;',
    onClick: () => goToContractDetail(row)
  };
}

/** 跳转新建合同（20261105-chenweihua：'addcontract' 路由名不存在，改走已注册的 oa_contract_add） */
function goToAddContract() {
  router.push({ name: 'oa_contract_add', query: { type: 'add' } });
}

onMounted(() => {
  loadDashboardData();
});
</script>

<template>
  <div class="contract-dashboard-page">
    <NSpin :show="loading">
      <!-- 顶部统计卡片 -->
      <StatsCards
        :my-create="dashboardStats?.myCreate"
        :caosong="dashboardStats?.caosong"
        :canyu="dashboardStats?.canyu"
        :expiring-soon="dashboardStats?.expiringSoon"
        :at-risk="dashboardStats?.atRisk"
        :archived="dashboardStats?.archived"
        @card-click="handleCardClick"
      />

      <!-- 主要内容区：待办合同列表占满整行 -->
      <NGrid :cols="1" :x-gap="16" :y-gap="16" style="margin-bottom: 16px">
        <!-- 待办合同列表 -->
        <NGi>
          <NCard :bordered="false" class="todo-card">
            <template #header>
              <div class="todo-header">
                <NTabs type="line" :tabs-padding="10" class="todo-tabs">
                  <NTabPane name="todo" tab="待办合同">
                    <template #tab>
                      <span class="tab-with-badge">
                        待办合同
                        <NTag size="tiny" type="error" round>{{ dashboardStats?.canyu || 0 }}</NTag>
                      </span>
                    </template>
                  </NTabPane>
                  <NTabPane name="processing" tab="履约中合同">
                    <template #tab>
                      <span class="tab-with-badge">
                        履约中合同
                        <NTag size="tiny" type="warning" round>{{ dashboardStats?.expiringSoon || 0 }}</NTag>
                      </span>
                    </template>
                  </NTabPane>
                  <NTabPane name="expiring" tab="即将过期">
                    <template #tab>
                      <span class="tab-with-badge">
                        即将过期
                        <NTag size="tiny" type="info" round>{{ dashboardStats?.expiringSoon || 0 }}</NTag>
                      </span>
                    </template>
                  </NTabPane>
                  <NTabPane name="risk" tab="风险合同">
                    <template #tab>
                      <span class="tab-with-badge">
                        风险合同
                        <NTag size="tiny" type="error" round>{{ dashboardStats?.atRisk || 0 }}</NTag>
                      </span>
                    </template>
                  </NTabPane>
                </NTabs>
                <NSpace :size="8">
                  <!-- 合同管理：与新建/刷新同放右侧，进入合同列表页 -->
                  <NButton size="small" @click="goToContractList">
                    <template #icon>
                      <NIcon :component="ListOutline" aria-hidden="true" />
                    </template>
                    合同管理
                  </NButton>
                  <NButton type="primary" size="small" @click="goToAddContract">
                    <template #icon>
                      <NIcon :component="DocumentTextOutline" aria-hidden="true" />
                    </template>
                    新建合同
                  </NButton>
                  <NButton size="small" @click="handleRefresh">
                    <template #icon>
                      <NIcon :component="RefreshOutline" aria-hidden="true" />
                    </template>
                    刷新
                  </NButton>
                </NSpace>
              </div>
            </template>

            <NDataTable
              :columns="columns"
              :data="todoContractList"
              :pagination="false"
              :loading="loading"
              size="small"
              :row-key="(row: ContractDetail) => row.id || row.contractNo || ''"
              :row-props="rowProps"
            />
          </NCard>
        </NGi>
      </NGrid>

      <!-- 底部图表区：收付款统计 + 年度合同量 + 健康度指标 三列并排 -->
      <!-- responsive 仅接受 'screen' | 'self'，原 :responsive="false" 为非法值（运行时按默认处理），故移除 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="16" item-responsive style="margin-bottom: 16px">
        <!-- 收付款统计 -->
        <NGi>
          <NCard :bordered="false" class="bottom-card price-card">
            <template #header>
              <div class="card-header">
                <span>收付款统计</span>
                <NSelect
                  v-model:value="currentQuarter"
                  :options="quarterOptions"
                  size="small"
                  style="width: 120px"
                  label-field="name"
                  value-field="id"
                  @update:value="handleQuarterChange"
                />
              </div>
            </template>

            <div class="price-content">
              <div class="price-row">
                <div class="price-item">
                  <div class="price-label">合同待收款</div>
                  <div class="price-value" style="color: #e33c64">￥{{ priceStats?.daishou || 0 }}</div>
                </div>
                <div class="price-item">
                  <div class="price-label">合同已收款</div>
                  <div class="price-value" style="color: #e33c64">￥{{ priceStats?.yishou || 0 }}</div>
                </div>
              </div>
              <div class="price-divider"></div>
              <div class="price-row">
                <div class="price-item">
                  <div class="price-label">合同应付</div>
                  <div class="price-value" style="color: #0079ff">￥{{ priceStats?.yingfu || 0 }}</div>
                </div>
                <div class="price-item">
                  <div class="price-label">合同已付</div>
                  <div class="price-value" style="color: #0079ff">￥{{ priceStats?.yifu || 0 }}</div>
                </div>
              </div>
            </div>
          </NCard>
        </NGi>

        <!-- 年度合同量图表 -->
        <NGi>
          <NCard :bordered="false" class="bottom-card" title="年度合同量">
            <template #header-extra>
              <NSelect
                v-model:value="currentYear"
                :options="yearOptions"
                size="small"
                style="width: 100px"
                @update:value="handleYearChange"
              />
            </template>
            <ContractChart :year="yearContractData?.year" :month-data="yearContractData?.month || []" />
          </NCard>
        </NGi>

        <!-- 健康度指标 -->
        <NGi>
          <NCard :bordered="false" class="bottom-card" title="合同健康度指标">
            <template #header-extra>
              <NSelect
                v-model:value="currentYear"
                :options="yearOptions"
                size="small"
                style="width: 100px"
                @update:value="handleYearChange"
              />
            </template>
            <HealthIndicator :indicators="healthIndicators" />
          </NCard>
        </NGi>
      </NGrid>
    </NSpin>
  </div>
</template>

<style scoped>
.contract-dashboard-page {
  /* 20261108-chenweihua:页面四周间距由布局层 page-host（p-16px）统一注入，
     根元素不再自带 16px，避免内外两层留白叠加 */
  padding: 0;
  margin: 0;
  min-height: 100%;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.price-card {
  height: 100%;
}

.price-content {
  padding: 8px 0;
}

.price-row {
  display: flex;
  justify-content: space-around;
  padding: 12px 0;
}

.price-item {
  text-align: center;
}

.price-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.price-value {
  font-size: 20px;
  font-weight: 700;
}

.price-divider {
  height: 1px;
  background: var(--hover-bg-color);
  margin: 8px 0;
}

.card-footer-actions {
  display: flex;
  justify-content: center;
  gap: 12px;
}

.tab-with-badge {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* 待办卡片 header：tabs 左 + 按钮右（20261105-chenweihua） */
.todo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  /* 20261108：头部上下不再留白，由 NCard 的 header 内边距统一控制 */
  padding: 0;
}

/* 20261108：待办卡片收紧内边距——header 上下 0、左右 6px，内容区左右 8px（表格更贴边） */
.todo-card :deep(.n-card-header) {
  padding: 0 6px;
}

.todo-card :deep(.n-card-content) {
  padding-left: 8px;
  padding-right: 8px;
}

.todo-tabs {
  flex: 1;
}

/* tabs 去掉下边框线（20261105-chenweihua） */
.todo-tabs :deep(.n-tabs-nav) {
  border-bottom: none;
}

.todo-card {
  /* 20261107-chenweihua-原 300px 空卡片过高，按需求收缩 1/3 */
  /* 20261108：改回更高的固定高度 400px，表格区域更宽裕 */
  height: 400px;
}

/* 底部三个卡片等高 + 高度压缩（20261105-chenweihua） */
.bottom-card {
  height: 260px;
  display: flex;
  flex-direction: column;
}

.bottom-card :deep(.n-card__content) {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-data-table-tr) {
  cursor: pointer;
}
</style>
