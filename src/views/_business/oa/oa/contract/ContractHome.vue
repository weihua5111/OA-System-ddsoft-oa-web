<script setup lang="ts">
/**
 * 合同首页/仪表盘
 *
 * 功能：
 * 1. 合同金额统计卡片（待收款、已收款、应付、已付）
 * 2. 合同数量统计（我新建的合同、抄送我的合同、我参与的合同等）
 * 3. 合同分类列表（待办合同、履约中合同、即将过期合同、风险合同）
 * 4. 收付款/到期/事项提醒
 * 5. 合同健康度指标
 * 6. 年度合同量图表
 *
 * @author chenweihua
 * @version 1.0.0
 */
import { computed, h, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDropdown,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NPopover,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
// 说明：NTagType 并非 naive-ui 导出的类型，改用 NTag 的 type prop 合法联合类型做断言
import dayjs from 'dayjs';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  ChevronForwardOutline,
  CreateOutline,
  DocumentTextOutline,
  EllipsisHorizontalOutline,
  PeopleOutline,
  TimeOutline,
  WarningOutline
} from '@vicons/ionicons5';

// 引入API和类型
import {
  CONTRACT_STATUS_MAP,
  type Contract,
  type ContractHealthStat,
  type ContractHomeStat,
  type ContractMoneyStat,
  type ContractStatus,
  type ContractYearStat,
  fetchContractHealthStat,
  fetchContractHomeStat,
  fetchContractList,
  fetchContractMoneyStat,
  fetchContractYearStat
} from '@/service/api/oa';
import { getLocale } from '@/utils/format';

// NDropdownItem 在 naive-ui 2.45 不存在，下拉项用 options 数组；此处原本也并未使用，故删除该无效导入
// Props定义
interface Props {
  mode?: 'home' | 'detail';
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'home'
});

// Emits定义
const emit = defineEmits<{
  (e: 'view', id: string): void;
  (e: 'edit', id: string): void;
}>();

// 消息实例
const message = useMessage();

// 状态定义

/** 加载状态 */
const loading = ref(false);

/** 季度列表 */
const quarterList = [
  { id: 1, name: '第一季度' },
  { id: 2, name: '第二季度' },
  { id: 3, name: '第三季度' },
  { id: 4, name: '第四季度' }
];

/** 年份列表 */
const yearList = computed(() => {
  const currentYear = dayjs().year();
  const years: string[] = [];
  for (let i = currentYear - 2; i <= currentYear + 1; i++) {
    years.push(String(i));
  }
  return years;
});

/** 当前选中季度 */
const currentQuarter = ref(1);

/** 当前选中年份 */
const currentYear = ref(dayjs().year().toString());

/** 合同首页统计 */
const homeStat = ref<ContractHomeStat>({
  myCreate: 0,
  caosong: 0,
  canyu: 0,
  jiangdaoqi: 0,
  fengxian: 0,
  guidang: 0
});

/** 合同金额统计 */
const moneyStat = ref<ContractMoneyStat>({
  daishou: 0,
  yishou: 0,
  daifu: 0,
  yifu: 0,
  quarter: 1
});

/** 合同健康度指标 */
const healthStat = ref<ContractHealthStat[]>([]);

/** 年度合同量统计 */
const yearStat = ref<ContractYearStat>({
  year: '',
  month: []
});

/** 合同统计列表 */
const contractStatList = computed(() => [
  { id: 1, name: '我新建的合同', total: homeStat.value.myCreate, icon: CreateOutline, color: '#1890FF' },
  { id: 2, name: '抄送我的合同', total: homeStat.value.caosong, icon: PeopleOutline, color: '#722ED1' },
  { id: 3, name: '我参与的合同', total: homeStat.value.canyu, icon: DocumentTextOutline, color: '#52C41A' },
  { id: 4, name: '即将到期的合同', total: homeStat.value.jiangdaoqi, icon: TimeOutline, color: '#FA8C16' },
  { id: 5, name: '风险合同', total: homeStat.value.fengxian, icon: WarningOutline, color: '#F5222D' },
  { id: 6, name: '归档合同', total: homeStat.value.guidang, icon: CheckmarkCircleOutline, color: '#8C8C8C' }
]);

/** 合同列表数据 */
const contractList = ref<Contract[]>([]);

/** 当前Tab */
const currentTab = ref('pending');

/** 提醒Tab */
const currentRemindTab = ref('payment');

/** 表格加载状态 */
const tableLoading = ref(false);

/** 图表Canvas引用 */
let chartCanvas: HTMLCanvasElement | null = null;

// 表格列定义

/** 待办合同列表列 */
const pendingColumns: DataTableColumns<Contract> = [
  {
    title: '合同名称',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => h('strong', row.title || row.name)
  },
  {
    title: '合同分类',
    key: 'typeName',
    width: 100,
    render: row => {
      const typeMap: Record<number, string> = { 1: '正式合同', 2: '临时合同', 3: '编外合同' };
      return typeMap[row.type] || '-';
    }
  },
  {
    title: '合同金额',
    key: 'contractMoney',
    width: 120,
    render: row => `¥${(row.contractMoney || row.amount || 0).toLocaleString(getLocale())}`
  },
  {
    title: '负责人',
    key: 'principalName',
    width: 80,
    render: row => row.principalName || '-'
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row => {
      const config = CONTRACT_STATUS_MAP[row.status] || { label: row.status, color: 'default' };
      // NTagType 在 naive-ui 中不存在，改用其 type prop 的合法联合类型做断言
      return h(
        NTag,
        { type: config.color as 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error', size: 'small' },
        { default: () => config.label }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: row =>
      h(
        NButton,
        {
          size: 'tiny',
          type: 'primary',
          quaternary: true,
          onClick: (e: Event) => {
            e.stopPropagation();
            handleView(row);
          }
        },
        { default: () => '查看' }
      )
  }
];

// 计算属性

/** 健康度指标配置 */
const healthConfig = computed(() => [
  { name: '收款合同履约率', color: '#1890FF' },
  { name: '收款合同回款率', color: '#52C41A' },
  { name: '收款合同逾期占比', color: '#FA8C16' },
  { name: '付款合同履约率', color: '#722ED1' },
  { name: '采购合同健康度', color: '#13C2C2' },
  { name: '付款合同逾期占比', color: '#F5222D' }
]);

/** 季度选择选项 */
const quarterOptions = computed(() => quarterList.map(q => ({ label: q.name, value: q.id })));

/** 年份选择选项 */
const yearOptions = computed(() => yearList.value.map(y => ({ label: `${y}年`, value: y })));

// 方法定义

/**
 * 加载合同首页统计数据
 */
async function loadHomeStat() {
  try {
    const { data, error } = await fetchContractHomeStat();
    if (error || !data) {
      // 失败时使用默认值
      homeStat.value = {
        myCreate: 0,
        caosong: 0,
        canyu: 0,
        jiangdaoqi: 0,
        fengxian: 0,
        guidang: 0
      };
      return;
    }
    homeStat.value = data;
  } catch (error) {
    console.error('加载首页统计失败:', error);
    // 使用默认值
    homeStat.value = {
      myCreate: 0,
      caosong: 0,
      canyu: 0,
      jiangdaoqi: 0,
      fengxian: 0,
      guidang: 0
    };
  }
}

/**
 * 加载合同金额统计
 */
async function loadMoneyStat() {
  try {
    const { data, error } = await fetchContractMoneyStat({ quarter: currentQuarter.value });
    if (error || !data) {
      moneyStat.value = {
        daishou: 0,
        yishou: 0,
        daifu: 0,
        yifu: 0,
        quarter: currentQuarter.value
      };
      return;
    }
    moneyStat.value = data;
    currentQuarter.value = data.quarter;
  } catch (error) {
    console.error('加载金额统计失败:', error);
    moneyStat.value = {
      daishou: 0,
      yishou: 0,
      daifu: 0,
      yifu: 0,
      quarter: currentQuarter.value
    };
  }
}

/**
 * 加载合同健康度指标
 */
async function loadHealthStat() {
  try {
    const { data, error } = await fetchContractHealthStat({
      year: currentYear.value,
      quarter: currentQuarter.value
    });
    healthStat.value = error || !data ? [] : data;
  } catch (error) {
    console.error('加载健康度统计失败:', error);
    healthStat.value = [];
  }
}

/**
 * 加载年度合同量统计
 */
async function loadYearStat() {
  try {
    const { data, error } = await fetchContractYearStat({ year: currentYear.value });
    if (error || !data) {
      yearStat.value = {
        year: currentYear.value,
        month: Array(12).fill(0)
      };
      return;
    }
    yearStat.value = data;
    currentYear.value = data.year;
    // 等待DOM更新后渲染图表
    await nextTick();
    renderChart();
  } catch (error) {
    console.error('加载年度统计失败:', error);
    yearStat.value = {
      year: currentYear.value,
      month: Array(12).fill(0)
    };
  }
}

/**
 * 加载合同列表
 */
async function loadContractListData() {
  tableLoading.value = true;
  try {
    const params: Record<string, unknown> = {
      pageNo: 1,
      pageSize: 5
    };

    // 根据Tab设置状态筛选
    switch (currentTab.value) {
      case 'pending':
        params.status = 'draft';
        break;
      case 'executing':
        params.status = 'signed';
        break;
      case 'expiring':
        params.status = 'expired';
        break;
      case 'risk':
        params.status = 'terminated';
        break;
    }

    const { data, error } = await fetchContractList(params);
    contractList.value = error || !data ? [] : data.list;
  } catch (error) {
    console.error('加载合同列表失败:', error);
    contractList.value = [];
  } finally {
    tableLoading.value = false;
  }
}

/**
 * 渲染年度合同量图表
 */
function renderChart() {
  const chartDom = document.getElementById('contractYearChart') as HTMLCanvasElement | null;
  if (!chartDom) return;

  const ctx = chartDom.getContext('2d');
  if (!ctx) return;

  const width = chartDom.width;
  const height = chartDom.height;
  const padding = 40;
  const barWidth = (width - padding * 2) / 12;
  const maxValue = Math.max(...yearStat.value.month, 1);

  // 清空画布
  ctx.clearRect(0, 0, width, height);

  // 绘制背景
  ctx.fillStyle = '#fafafa';
  ctx.fillRect(0, 0, width, height);

  // 绘制标题
  ctx.fillStyle = '#333';
  ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${currentYear.value}年月度合同量统计`, width / 2, 25);

  // 绘制网格线
  ctx.strokeStyle = '#E4E7ED';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 5; i++) {
    const y = padding + ((height - padding * 2 - 20) / 5) * i;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  // 绘制柱状图
  yearStat.value.month.forEach((value, index) => {
    const barHeight = (value / maxValue) * (height - padding * 2 - 30);
    const x = padding + index * barWidth + barWidth * 0.1;
    const y = height - padding - barHeight;

    // 渐变填充
    const gradient = ctx.createLinearGradient(x, y, x, height - padding);
    gradient.addColorStop(0, '#3398DB');
    gradient.addColorStop(1, '#87CEEB');

    ctx.fillStyle = gradient;
    // 圆角矩形
    const radius = 4;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + barWidth * 0.8 - radius, y);
    ctx.quadraticCurveTo(x + barWidth * 0.8, y, x + barWidth * 0.8, y + radius);
    ctx.lineTo(x + barWidth * 0.8, height - padding - radius);
    ctx.quadraticCurveTo(x + barWidth * 0.8, height - padding, x + barWidth * 0.8 - radius, height - padding);
    ctx.lineTo(x + radius, height - padding);
    ctx.quadraticCurveTo(x, height - padding, x, height - padding - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.fill();

    // 绘制月份标签
    ctx.fillStyle = '#666';
    ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${index + 1}月`, x + barWidth * 0.4, height - padding + 18);

    // 绘制数值
    if (value > 0) {
      ctx.fillStyle = '#333';
      ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(value.toString(), x + barWidth * 0.4, y - 5);
    }
  });

  // 绘制Y轴
  ctx.strokeStyle = '#ccc';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padding, padding);
  ctx.lineTo(padding, height - padding);
  ctx.stroke();
}

/**
 * 季度选择变化
 */
function handleQuarterChange(quarter: number) {
  currentQuarter.value = quarter;
  loadMoneyStat();
  loadHealthStat();
}

/**
 * 年份选择变化
 */
function handleYearChange(year: string) {
  currentYear.value = year;
  loadYearStat();
  loadHealthStat();
}

/**
 * Tab切换
 */
function handleTabChange(tab: string) {
  currentTab.value = tab;
  loadContractListData();
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  loading.value = true;
  try {
    await Promise.all([loadHomeStat(), loadMoneyStat(), loadHealthStat(), loadYearStat(), loadContractListData()]);
    message.success('刷新成功');
  } finally {
    loading.value = false;
  }
}

/**
 * 查看合同详情
 */
function handleView(contract: Contract) {
  emit('view', contract.id);
}

/**
 * 格式化金额
 */
function formatMoney(amount: number | undefined): string {
  if (amount === undefined || amount === null) return '0.00';
  return amount.toLocaleString(getLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * 查看更多合同
 */
function handleViewMore() {
  // 导航到列表页面
}

// 生命周期

onMounted(async () => {
  loading.value = true;
  try {
    await Promise.all([loadHomeStat(), loadMoneyStat(), loadHealthStat(), loadYearStat(), loadContractListData()]);
  } finally {
    loading.value = false;
  }
});

// 组件卸载前清理
onBeforeUnmount(() => {
  chartCanvas = null;
});
</script>

<template>
  <div class="contract-home-container">
    <!-- 加载状态 -->
    <NSpin :show="loading">
      <template #description>
        <span style="color: #999; font-size: 14px">加载中...</span>
      </template>

      <!-- 合同金额统计卡片 -->
      <NGrid :cols="8" :x-gap="12" class="money-stats-grid">
        <NGi :span="2">
          <NCard class="money-card" :content-style="{ padding: '12px' }">
            <div class="money-card-content">
              <div class="money-left">
                <div class="money-value" style="color: #e33c64">
                  <span class="currency">¥</span>
                  <span class="amount">{{ formatMoney(moneyStat.daishou) }}</span>
                </div>
                <div class="money-label">合同待收款</div>
              </div>
            </div>
            <template #header-extra>
              <NSelect
                :value="currentQuarter"
                :options="quarterOptions"
                size="small"
                style="width: 100px"
                @update:value="handleQuarterChange"
              />
            </template>
          </NCard>
        </NGi>
        <NGi :span="2">
          <NCard class="money-card" :content-style="{ padding: '12px' }">
            <div class="money-card-content">
              <div class="money-value" style="color: #00a744">
                <span class="currency">¥</span>
                <span class="amount">{{ formatMoney(moneyStat.yishou) }}</span>
              </div>
              <div class="money-label">合同已收款</div>
            </div>
          </NCard>
        </NGi>
        <NGi :span="2">
          <NCard class="money-card" :content-style="{ padding: '12px' }">
            <div class="money-card-content">
              <div class="money-value" style="color: #0079ff">
                <span class="currency">¥</span>
                <span class="amount">{{ formatMoney(moneyStat.daifu) }}</span>
              </div>
              <div class="money-label">合同应付</div>
            </div>
          </NCard>
        </NGi>
        <NGi :span="2">
          <NCard class="money-card" :content-style="{ padding: '12px' }">
            <div class="money-card-content">
              <div class="money-value" style="color: #1890ff">
                <span class="currency">¥</span>
                <span class="amount">{{ formatMoney(moneyStat.yifu) }}</span>
              </div>
              <div class="money-label">合同已付</div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 合同统计卡片 -->
      <NGrid :cols="6" :x-gap="12" class="stats-grid">
        <NGi v-for="item in contractStatList" :key="item.id">
          <NCard class="stat-card" hoverable>
            <div class="stat-card-content">
              <div class="stat-icon" :style="{ background: item.color }">
                <NIcon :component="item.icon" :size="20" aria-hidden="true" />
              </div>
              <div class="stat-info">
                <div class="stat-value" :style="{ color: item.color }">
                  {{ item.total }}
                </div>
                <div class="stat-name">{{ item.name }}</div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 主内容区域 -->
      <NGrid :cols="3" :x-gap="12" class="main-grid">
        <!-- 合同列表区域 -->
        <NGi :span="2">
          <NCard class="contract-list-card">
            <template #header>
              <NTabs v-model:value="currentTab" size="small" @update:value="handleTabChange">
                <NTabPane name="pending" :tab="`待办合同 (${homeStat.myCreate || 0})`" />
                <NTabPane name="executing" :tab="`履约中合同 (${homeStat.canyu || 0})`" />
                <NTabPane name="expiring" :tab="`即将过期 (${homeStat.jiangdaoqi || 0})`" />
                <NTabPane name="risk" :tab="`风险合同 (${homeStat.fengxian || 0})`" />
              </NTabs>
            </template>
            <template #header-extra>
              <NButton text type="primary" size="small" @click="handleViewMore">
                查看更多
                <template #icon>
                  <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
                </template>
              </NButton>
            </template>

            <NDataTable
              :columns="pendingColumns"
              :data="contractList"
              :loading="tableLoading"
              :pagination="false"
              :row-key="(row: Contract) => row.id"
              :scroll-x="600"
              size="small"
            />

            <template #footer>
              <div style="text-align: center; padding: 8px 0">
                <NButton text type="primary" size="small" @click="handleViewMore">查看全部合同</NButton>
              </div>
            </template>
          </NCard>
        </NGi>

        <!-- 提醒区域 -->
        <NGi>
          <NCard class="remind-card">
            <template #header>
              <NTabs v-model:value="currentRemindTab" size="small">
                <NTabPane name="payment" :tab="`收付款 (${homeStat.jiangdaoqi || 0})`" />
                <NTabPane name="expire" tab="到期提醒" />
                <NTabPane name="matter" tab="事项提醒" />
              </NTabs>
            </template>
            <template #header-extra>
              <NIcon
                :component="EllipsisHorizontalOutline"
                :size="20"
                style="cursor: pointer; color: #ccc"
                aria-hidden="true"
              />
            </template>

            <!-- 收付款提醒 -->
            <div v-if="currentRemindTab === 'payment'" class="remind-list">
              <NAlert v-if="homeStat.jiangdaoqi > 0" type="warning" :show-icon="false">
                <template #header>
                  <div class="alert-title">
                    <NIcon :component="WarningOutline" color="#fa8c16" aria-hidden="true" />
                    <span>{{ homeStat.jiangdaoqi }} 份合同即将到期</span>
                  </div>
                </template>
                请及时处理即将到期的合同
              </NAlert>

              <NAlert v-if="homeStat.fengxian > 0" type="error" :show-icon="false" style="margin-top: 8px">
                <template #header>
                  <div class="alert-title">
                    <NIcon :component="AlertCircleOutline" color="#f5222d" aria-hidden="true" />
                    <span>{{ homeStat.fengxian }} 份合同存在风险</span>
                  </div>
                </template>
                请关注合同执行情况
              </NAlert>

              <NEmpty
                v-if="homeStat.jiangdaoqi === 0 && homeStat.fengxian === 0"
                description="暂无收付款提醒"
                size="small"
              />
            </div>

            <!-- 到期提醒 -->
            <div v-else-if="currentRemindTab === 'expire'" class="remind-list">
              <NEmpty description="暂无到期提醒" size="small" />
            </div>

            <!-- 事项提醒 -->
            <div v-else class="remind-list">
              <NEmpty description="暂无事项提醒" size="small" />
            </div>
          </NCard>

          <!-- 合同分类入口 -->
          <NCard title="合同分类入口" size="small" class="category-card" style="margin-top: 12px">
            <NGrid :cols="2" :x-gap="8" :y-gap="8">
              <NGi>
                <div class="category-item" @click="() => {}">
                  <NIcon :component="DocumentTextOutline" :size="18" color="#1890FF" aria-hidden="true" />
                  <span>收入合同</span>
                </div>
              </NGi>
              <NGi>
                <div class="category-item" @click="() => {}">
                  <NIcon :component="DocumentTextOutline" :size="18" color="#52C41A" aria-hidden="true" />
                  <span>支出合同</span>
                </div>
              </NGi>
              <NGi>
                <div class="category-item" @click="() => {}">
                  <NIcon :component="DocumentTextOutline" :size="18" color="#722ED1" aria-hidden="true" />
                  <span>劳动合同</span>
                </div>
              </NGi>
              <NGi>
                <div class="category-item" @click="() => {}">
                  <NIcon :component="DocumentTextOutline" :size="18" color="#FA8C16" aria-hidden="true" />
                  <span>采购合同</span>
                </div>
              </NGi>
            </NGrid>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 底部统计区域 -->
      <NGrid :cols="2" :x-gap="12" class="bottom-grid">
        <!-- 合同健康度指标 -->
        <NGi>
          <NCard title="合同健康度指标" size="small">
            <template #header-extra>
              <NSpace>
                <NSelect
                  :value="currentYear"
                  :options="yearOptions"
                  size="small"
                  style="width: 90px"
                  @update:value="handleYearChange"
                />
                <NSelect
                  :value="currentQuarter"
                  :options="quarterOptions"
                  size="small"
                  style="width: 100px"
                  @update:value="handleQuarterChange"
                />
              </NSpace>
            </template>

            <NGrid :cols="3" :x-gap="16" :y-gap="20">
              <NGi v-for="(item, index) in healthConfig" :key="item.name">
                <div class="health-item">
                  <NProgress
                    type="circle"
                    :percentage="healthStat[index]?.num || 0"
                    :color="item.color"
                    :indicator-text-color="item.color"
                    :stroke-width="8"
                    :size="70"
                  >
                    <span :style="{ color: item.color, fontSize: '12px', fontWeight: 600 }">
                      {{ healthStat[index]?.num || 0 }}%
                    </span>
                  </NProgress>
                  <div class="health-label">{{ item.name }}</div>
                </div>
              </NGi>
            </NGrid>
          </NCard>
        </NGi>

        <!-- 年度合同量 -->
        <NGi>
          <NCard title="年度合同量" size="small">
            <template #header-extra>
              <NSelect
                :value="currentYear"
                :options="yearOptions"
                size="small"
                style="width: 90px"
                @update:value="handleYearChange"
              />
            </template>

            <canvas id="contractYearChart" width="500" height="200" class="chart-canvas" />
          </NCard>
        </NGi>
      </NGrid>
    </NSpin>
  </div>
</template>

<style scoped>
.contract-home-container {
  padding: 16px;
  min-height: 100%;
}

/* 金额统计卡片 */
.money-stats-grid {
  margin-bottom: 12px;
}

.money-card {
  border-radius: 8px;
  background: linear-gradient(135deg, #ffffff 0%, #fafafa 100%);
}

.money-card-content {
  display: flex;
  align-items: center;
  justify-content: center;
}

.money-left {
  text-align: center;
}

.money-value {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
}

.money-value .currency {
  font-size: 14px;
  margin-right: 2px;
}

.money-value .amount {
  font-family: var(--font-sans);
}

.money-label {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
}

/* 合同统计卡片 */
.stats-grid {
  margin-bottom: 12px;
}

.stat-card {
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  border-radius: 8px;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-card-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.2;
}

.stat-name {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 2px;
}

/* 主内容区域 */
.main-grid {
  margin-bottom: 12px;
}

.contract-list-card {
  border-radius: 8px;
}

.remind-card {
  border-radius: 8px;
  min-height: 320px;
}

/* 提醒列表 */
.remind-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.alert-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

/* 分类入口卡片 */
.category-card {
  border-radius: 8px;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  font-size: 13px;
}

.category-item:hover {
  background: var(--fill-3);
  transform: translateX(2px);
}

/* 底部统计区域 */
.bottom-grid {
  margin-bottom: 12px;
}

.bottom-grid .n-card {
  border-radius: 8px;
}

.health-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.health-label {
  font-size: 12px;
  color: var(--text-2);
  text-align: center;
}

.chart-canvas {
  width: 100%;
  height: 200px;
}

/* 响应式 */
@media (max-width: 1200px) {
  .money-stats-grid {
    flex-wrap: wrap;
  }

  .money-stats-grid > :deep(.n-gi) {
    flex: 0 0 50%;
  }

  .main-grid > :deep(.n-gi) {
    flex: 0 0 100%;
  }

  .bottom-grid > :deep(.n-gi) {
    flex: 0 0 100%;
  }
}
</style>
