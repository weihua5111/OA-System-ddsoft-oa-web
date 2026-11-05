<script setup lang="ts">
/**
 * 合同风险预警Tab组件
 *
 * 功能说明：
 * 1. 风险统计卡片 - 展示风险概览
 * 2. 风险清单 - 风险登记、评估、跟踪
 * 3. 风险分布 - 饼图展示各类别风险
 * 4. 风险趋势 - 折线图展示风险变化
 * 5. 历史案例 - 历史风险案例列表
 */
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectBaseOption, SelectOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AddOutline,
  AlertCircleOutline,
  CheckmarkCircleOutline,
  RefreshOutline,
  TimeOutline,
  TrendingUpOutline,
  WarningOutline
} from '@vicons/ionicons5';

// ==================== 类型定义 ====================

/** 风险等级 */
type RiskLevel = 'low' | 'medium' | 'high' | 'extreme';

/** 风险类别 */
type RiskCategory = 'amount' | 'period' | 'compliance' | 'performance' | 'credit';

/** 风险状态 */
type RiskStatus = 'identified' | 'assessed' | 'handling' | 'resolved' | 'accepted';

/** 风险项 */
interface RiskItem {
  id: string;
  title: string;
  category: RiskCategory;
  categoryName: string;
  level: RiskLevel;
  levelName: string;
  probability: number;
  impact: number;
  riskValue: number;
  status: RiskStatus;
  statusName: string;
  description?: string;
  response?: string;
  handlerId?: number;
  handlerName?: string;
  dueDate?: string;
  resolveDate?: string;
  createTime: string;
}

/** 风险统计数据 */
interface RiskStats {
  totalRisks: number;
  highRisks: number;
  mediumRisks: number;
  lowRisks: number;
  extremeRisks: number;
  resolvedRisks: number;
  handlingRisks: number;
}

/** 风险表单数据 */
interface RiskFormData {
  title: string;
  category: RiskCategory | null;
  level: RiskLevel | null;
  probability: number;
  impact: number;
  description: string;
  response: string;
  handlerId: number | null;
  dueDate: number | null;
  remark: string;
}

/** 风险分布项 */
interface RiskDistributionItem {
  category: RiskCategory;
  categoryName: string;
  count: number;
  percentage: number;
}

/** 风险趋势项 */
interface RiskTrendItem {
  month: string;
  newRisks: number;
  resolvedRisks: number;
  totalRisks: number;
}

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  stats: () => ({
    totalRisks: 0,
    highRisks: 0,
    mediumRisks: 0,
    lowRisks: 0,
    extremeRisks: 0,
    resolvedRisks: 0,
    handlingRisks: 0
  }),
  distribution: () => [],
  trend: () => [],
  loading: false,
  canAdd: true
});

const emit = defineEmits<{
  (e: 'add', data: RiskFormData): void;
  (e: 'resolve', item: RiskItem): void;
  (e: 'detail', item: RiskItem): void;
  (e: 'refresh'): void;
}>();

// ==================== 常量定义 ====================

/** 风险等级颜色映射 */
const RISK_LEVEL_COLORS: Record<RiskLevel, string> = {
  extreme: '#f56c6c',
  high: '#e6a23c',
  medium: '#0088fe',
  low: '#67c23a'
};

/** 风险等级映射 */
const RISK_LEVEL_MAP: Record<RiskLevel, { label: string; color: string }> = {
  extreme: { label: '极高', color: '#f56c6c' },
  high: { label: '高', color: '#e6a23c' },
  medium: { label: '中', color: '#0088fe' },
  low: { label: '低', color: '#67c23a' }
};

/** 风险类别映射 */
const RISK_CATEGORY_MAP: Record<RiskCategory, { label: string; color: string }> = {
  amount: { label: '金额风险', color: '#e6a23c' },
  period: { label: '履约风险', color: '#0088fe' },
  compliance: { label: '合规风险', color: '#f56c6c' },
  performance: { label: '履约风险', color: '#9b59b6' },
  credit: { label: '信用风险', color: '#2ecc71' }
};

/** 风险状态映射 */
const RISK_STATUS_MAP: Record<
  RiskStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  identified: { label: '已识别', type: 'info' },
  assessed: { label: '已评估', type: 'warning' },
  handling: { label: '处理中', type: 'processing' as unknown as 'default' },
  resolved: { label: '已解决', type: 'success' },
  accepted: { label: '已接受', type: 'default' }
};

/** 风险类别选项 */
const CATEGORY_OPTIONS: SelectOption[] = [
  { label: '金额风险', value: 'amount' },
  { label: '履约风险', value: 'period' },
  { label: '合规风险', value: 'compliance' },
  { label: '履约风险', value: 'performance' },
  { label: '信用风险', value: 'credit' }
];

/** 风险等级选项 */
const LEVEL_OPTIONS: SelectOption[] = [
  { label: '极高', value: 'extreme' },
  { label: '高', value: 'high' },
  { label: '中', value: 'medium' },
  { label: '低', value: 'low' }
];

// ==================== Props & Emits ====================

// 20261105-chenweihua list/stats/distribution/trend 由「必填」改为「可选」，消除控制台
// [Vue warn]: Missing required prop 存量告警（联调实测：合同详情 26 个 Tab 遍历共 28 条）。
// 根因：detail/index.vue 用通用 <component :is> 渲染所有 Tab，只透传 contractId，这些字段父层永远不传。
// Vue 报警的判据是 required && isAbsent —— 只看「属性有没有被传入」，不看值
// （取证 node_modules/@vue/runtime-core/dist/runtime-core.cjs.js:5247），
// 所以下方 withDefaults 已经给了默认值也压不掉这条告警，只能把声明改成可选。
// 默认值一个都不动 => 未传时的取值与改前完全一致，渲染行为零变化。
interface Props {
  /** 合同ID */
  contractId: string;
  /** 风险列表（父层未传，默认空列表） */
  list?: RiskItem[];
  /** 风险统计（父层未传，默认全 0） */
  stats?: RiskStats;
  /** 风险分布（父层未传，默认空列表） */
  distribution?: RiskDistributionItem[];
  /** 风险趋势（父层未传，默认空列表） */
  trend?: RiskTrendItem[];
  /** 加载状态 */
  loading?: boolean;
  /** 是否可添加风险 */
  canAdd?: boolean;
}

const message = useMessage();

// 计算属性 - 替换模板中的toFixed方法调用
const resolveRateDisplay = computed(() => `${resolveRate.value.toFixed(1)}%`);
const formatPercentage = (item: { percentage: number }) => `${item.percentage.toFixed(1)}%`;

// ==================== 计算属性 ====================

/** 风险值计算 */
function calculateRiskValue(probability: number, impact: number): number {
  return probability * impact;
}

/** 风险值等级判定 */
function getRiskLevelByValue(riskValue: number): RiskLevel {
  if (riskValue >= 20) return 'extreme';
  if (riskValue >= 15) return 'high';
  if (riskValue >= 10) return 'medium';
  return 'low';
}

/** 处理中风险数量 */
const handlingCount = computed(() => {
  return props.list.filter(item => item.status === 'handling' || item.status === 'assessed').length;
});

/** 风险解决率 */
const resolveRate = computed(() => {
  if (props.stats.totalRisks === 0) return 0;
  return (props.stats.resolvedRisks / props.stats.totalRisks) * 100;
});

// ==================== 表格列定义 ====================

const columns: DataTableColumns<RiskItem> = [
  {
    title: '风险标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '风险类别',
    key: 'categoryName',
    width: 100,
    align: 'center',
    render(row) {
      const info = RISK_CATEGORY_MAP[row.category] || { label: row.category, color: '#666' };
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${info.color}20`, color: info.color }
        },
        { default: () => info.label }
      );
    }
  },
  {
    title: '风险等级',
    key: 'levelName',
    width: 90,
    align: 'center',
    render(row) {
      const info = RISK_LEVEL_MAP[row.level] || { label: row.level, color: '#666' };
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${info.color}20`, color: info.color }
        },
        { default: () => info.label }
      );
    }
  },
  {
    title: '风险值',
    key: 'riskValue',
    width: 90,
    align: 'center',
    render(row) {
      const color = RISK_LEVEL_COLORS[row.level] || '#666';
      return h('span', { style: { fontWeight: 600, color } }, String(row.riskValue));
    }
  },
  {
    title: '可能性',
    key: 'probability',
    width: 80,
    align: 'center',
    render(row) {
      return h('span', {}, `${row.probability}/5`);
    }
  },
  {
    title: '影响程度',
    key: 'impact',
    width: 90,
    align: 'center',
    render(row) {
      return h('span', {}, `${row.impact}/5`);
    }
  },
  {
    title: '处理状态',
    key: 'statusName',
    width: 90,
    align: 'center',
    render(row) {
      const info = RISK_STATUS_MAP[row.status] || { label: row.status, type: 'default' as const };
      return h(
        NTag,
        {
          size: 'small',
          type: info.type === 'processing' ? 'warning' : info.type
        },
        { default: () => info.label }
      );
    }
  },
  {
    title: '责任人',
    key: 'handlerName',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      return row.handlerName || '-';
    }
  },
  {
    title: '截止日期',
    key: 'dueDate',
    width: 110,
    render(row) {
      return row.dueDate ? row.dueDate.substring(0, 10) : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render(row) {
      const actions: Array<ReturnType<typeof h>> = [];

      // 查看详情
      actions.push(
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            text: true,
            onClick: () => handleDetail(row)
          },
          { default: () => '详情' }
        )
      );

      // 解决（仅处理中或已评估状态）
      if (row.status === 'handling' || row.status === 'assessed') {
        actions.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleResolve(row)
            },
            {
              trigger: () => h(NButton, { size: 'small', type: 'success', text: true }, { default: () => '解决' }),
              default: () => '确定标记为已解决？'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
];

// ==================== 抽屉状态 ====================

/** 详情抽屉 */
const detailDrawerVisible = ref(false);
const currentRisk = ref<RiskItem | null>(null);

/** 添加风险抽屉 */
const addDrawerVisible = ref(false);
const addFormRef = ref();
const addFormLoading = ref(false);

/** 添加表单数据 */
const addFormData = ref<RiskFormData>({
  title: '',
  category: null,
  level: null,
  probability: 3,
  impact: 3,
  description: '',
  response: '',
  handlerId: null,
  dueDate: null,
  remark: ''
});

/** 表单验证规则 */
const formRules = {
  title: {
    required: true,
    message: '请输入风险标题',
    trigger: ['blur', 'input']
  },
  category: {
    required: true,
    type: 'number' as const,
    message: '请选择风险类别',
    trigger: ['blur', 'change']
  },
  level: {
    required: true,
    type: 'number' as const,
    message: '请选择风险等级',
    trigger: ['blur', 'change']
  },
  probability: {
    required: true,
    type: 'number' as const,
    message: '请评估可能性',
    trigger: ['blur', 'change']
  },
  impact: {
    required: true,
    type: 'number' as const,
    message: '请评估影响程度',
    trigger: ['blur', 'change']
  }
};

// ==================== 计算表单风险值 ====================

const computedRiskValue = computed(() => {
  return calculateRiskValue(addFormData.value.probability, addFormData.value.impact);
});

const computedRiskLevel = computed((): RiskLevel => {
  return getRiskLevelByValue(computedRiskValue.value);
});

// ==================== 方法 ====================

/** 打开详情抽屉 */
function handleDetail(item: RiskItem) {
  currentRisk.value = item;
  detailDrawerVisible.value = true;
  emit('detail', item);
}

/** 关闭详情抽屉 */
function closeDetailDrawer() {
  detailDrawerVisible.value = false;
  currentRisk.value = null;
}

/** 打开添加抽屉 */
function openAddDrawer() {
  addFormData.value = {
    title: '',
    category: null,
    level: null,
    probability: 3,
    impact: 3,
    description: '',
    response: '',
    handlerId: null,
    dueDate: null,
    remark: ''
  };
  addDrawerVisible.value = true;
}

/** 关闭添加抽屉 */
function closeAddDrawer() {
  addDrawerVisible.value = false;
}

/** 提交添加 */
async function handleSubmitAdd() {
  addFormLoading.value = true;

  try {
    const formData: RiskFormData = {
      ...addFormData.value,
      level: computedRiskLevel.value
    };
    emit('add', formData);
    message.success('风险添加成功');
    closeAddDrawer();
  } catch (error) {
    message.error('添加失败');
  } finally {
    addFormLoading.value = false;
  }
}

/** 标记已解决 */
function handleResolve(item: RiskItem) {
  emit('resolve', item);
  message.success('已标记为已解决');
}

/** 刷新数据 */
function handleRefresh() {
  emit('refresh');
}

/** 格式化日期 */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  return dateStr.substring(0, 10);
}

/** 风险标签样式 */
function getRiskTagStyle(level: RiskLevel): Record<string, string> {
  const color = RISK_LEVEL_COLORS[level] || '#666';
  return {
    backgroundColor: `${color}20`,
    color,
    borderRadius: '4px'
  };
}
</script>

<template>
  <div class="contract-risk-tab">
    <!-- 风险统计卡片 -->
    <NGrid :cols="6" :x-gap="12" :y-gap="12" class="stats-grid">
      <NGi>
        <NCard class="stat-card stat-total">
          <div class="stat-content">
            <div class="stat-label">风险总数</div>
            <div class="stat-value">{{ stats.totalRisks }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="AlertCircleOutline" :size="28" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-extreme">
          <div class="stat-content">
            <div class="stat-label">极高风险</div>
            <div class="stat-value danger">{{ stats.extremeRisks }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="WarningOutline" :size="28" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-high">
          <div class="stat-content">
            <div class="stat-label">高风险</div>
            <div class="stat-value warning">{{ stats.highRisks }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="AlertCircleOutline" :size="28" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-medium">
          <div class="stat-content">
            <div class="stat-label">中风险</div>
            <div class="stat-value info">{{ stats.mediumRisks }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="TimeOutline" :size="28" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-handling">
          <div class="stat-content">
            <div class="stat-label">待处理</div>
            <div class="stat-value warning">{{ handlingCount }}</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="TrendingUpOutline" :size="28" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>

      <NGi>
        <NCard class="stat-card stat-resolved">
          <div class="stat-content">
            <div class="stat-label">已解决</div>
            <div class="stat-value success">{{ stats.resolvedRisks }}</div>
            <div class="stat-sub">{{ resolveRateDisplay }}解决率</div>
          </div>
          <div class="stat-icon">
            <NIcon :component="CheckmarkCircleOutline" :size="28" aria-hidden="true" />
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 操作栏 -->
    <div class="action-bar">
      <div class="action-left">
        <NText depth="3">共 {{ list.length }} 条风险记录</NText>
      </div>
      <div class="action-right">
        <NButton size="small" @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton v-if="canAdd" size="small" type="primary" @click="openAddDrawer">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          添加风险
        </NButton>
      </div>
    </div>

    <!-- 风险Tab页 -->
    <NCard :bordered="false" class="list-card">
      <NTabs type="line" animated>
        <!-- 风险清单 -->
        <NTabPane name="list" tab="风险清单">
          <NSpin :show="loading">
            <NDataTable
              :columns="columns"
              :data="list"
              :pagination="false"
              :row-key="(row: RiskItem) => row.id"
              striped
              size="small"
            />
            <NEmpty v-if="list.length === 0 && !loading" description="暂无风险记录" />
          </NSpin>
        </NTabPane>

        <!-- 风险分布 -->
        <NTabPane name="distribution" tab="风险分布">
          <div class="chart-container">
            <NEmpty v-if="distribution.length === 0" description="暂无分布数据" />
            <div v-else class="distribution-list">
              <div v-for="item in distribution" :key="item.category" class="distribution-item">
                <div class="distribution-info">
                  <NTag
                    size="small"
                    :style="{
                      backgroundColor: RISK_CATEGORY_MAP[item.category]?.color + '20',
                      color: RISK_CATEGORY_MAP[item.category]?.color
                    }"
                  >
                    {{ item.categoryName }}
                  </NTag>
                  <span class="distribution-count">{{ item.count }}项</span>
                  <span class="distribution-percent">{{ formatPercentage(item) }}</span>
                </div>
                <div class="distribution-bar">
                  <div
                    class="distribution-bar-fill"
                    :style="{
                      width: item.percentage + '%',
                      backgroundColor: RISK_CATEGORY_MAP[item.category]?.color
                    }"
                  />
                </div>
              </div>
            </div>
          </div>
        </NTabPane>

        <!-- 风险趋势 -->
        <NTabPane name="trend" tab="风险趋势">
          <div class="chart-container">
            <NEmpty v-if="trend.length === 0" description="暂无趋势数据" />
            <div v-else class="trend-list">
              <div class="trend-header">
                <span class="trend-col">月份</span>
                <span class="trend-col">新增风险</span>
                <span class="trend-col">已解决</span>
                <span class="trend-col">累计风险</span>
              </div>
              <div v-for="item in trend" :key="item.month" class="trend-row">
                <span class="trend-col">{{ item.month }}</span>
                <span class="trend-col trend-new">+{{ item.newRisks }}</span>
                <span class="trend-col trend-resolved">-{{ item.resolvedRisks }}</span>
                <span class="trend-col">{{ item.totalRisks }}</span>
              </div>
            </div>
          </div>
        </NTabPane>

        <!-- 历史案例 -->
        <NTabPane name="history" tab="历史案例">
          <div class="chart-container">
            <NEmpty description="暂无历史案例" />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 详情抽屉 -->
    <NDrawer
      v-model:show="detailDrawerVisible"
      :width="520"
      placement="right"
      @update:show="(val: boolean) => !val && closeDetailDrawer()"
    >
      <NDrawerContent title="风险详情" closable>
        <template v-if="currentRisk">
          <!-- 风险概览 -->
          <div class="risk-overview">
            <h3 class="risk-title">{{ currentRisk.title }}</h3>
            <div class="risk-badges">
              <NTag :style="getRiskTagStyle(currentRisk.level)" size="medium">
                {{ currentRisk.levelName }}
              </NTag>
              <NTag size="medium" :bordered="false" type="info">
                {{ currentRisk.categoryName }}
              </NTag>
              <NTag
                size="medium"
                :type="
                  RISK_STATUS_MAP[currentRisk.status]?.type === 'processing'
                    ? 'warning'
                    : RISK_STATUS_MAP[currentRisk.status]?.type
                "
              >
                {{ currentRisk.statusName }}
              </NTag>
            </div>
          </div>

          <!-- 风险评估 -->
          <NDescriptions label-placement="left" column="1" bordered size="small" class="risk-descriptions">
            <NDescriptionsItem label="风险值">
              <span :style="{ color: RISK_LEVEL_COLORS[currentRisk.level], fontWeight: 600 }">
                {{ currentRisk.riskValue }}
              </span>
              ({{ currentRisk.probability }} x {{ currentRisk.impact }})
            </NDescriptionsItem>
            <NDescriptionsItem label="可能性">{{ currentRisk.probability }}/5</NDescriptionsItem>
            <NDescriptionsItem label="影响程度">{{ currentRisk.impact }}/5</NDescriptionsItem>
            <NDescriptionsItem label="责任人">{{ currentRisk.handlerName || '-' }}</NDescriptionsItem>
            <NDescriptionsItem label="截止日期">{{ formatDate(currentRisk.dueDate) }}</NDescriptionsItem>
            <NDescriptionsItem label="解决日期">{{ formatDate(currentRisk.resolveDate) }}</NDescriptionsItem>
            <NDescriptionsItem label="创建时间">{{ formatDate(currentRisk.createTime) }}</NDescriptionsItem>
          </NDescriptions>

          <!-- 风险描述 -->
          <template v-if="currentRisk.description">
            <h4 class="section-title">风险描述</h4>
            <NInput :value="currentRisk.description" type="textarea" readonly :rows="3" />
          </template>

          <!-- 应对方案 -->
          <template v-if="currentRisk.response">
            <h4 class="section-title">应对方案</h4>
            <NInput :value="currentRisk.response" type="textarea" readonly :rows="3" />
          </template>
        </template>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="closeDetailDrawer">关闭</NButton>
            <NPopconfirm
              v-if="currentRisk?.status === 'handling' || currentRisk?.status === 'assessed'"
              @positive-click="
                () => {
                  handleResolve(currentRisk!);
                  closeDetailDrawer();
                }
              "
            >
              <NButton type="success">标记已解决</NButton>
              确定标记为已解决？
            </NPopconfirm>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 添加风险抽屉 -->
    <NDrawer
      v-model:show="addDrawerVisible"
      :width="480"
      placement="right"
      @update:show="(val: boolean) => !val && closeAddDrawer()"
    >
      <NDrawerContent title="添加风险" closable>
        <NForm
          ref="addFormRef"
          :model="addFormData"
          :rules="formRules"
          label-placement="left"
          label-width="90"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="风险标题" path="title">
            <NInput v-model:value="addFormData.title" placeholder="请输入风险标题" maxlength="100" show-count />
          </NFormItem>

          <NFormItem label="风险类别" path="category">
            <NSelect v-model:value="addFormData.category" :options="CATEGORY_OPTIONS" placeholder="选择风险类别" />
          </NFormItem>

          <NFormItem label="可能性评估">
            <div class="slider-container">
              <NInputNumber
                v-model:value="addFormData.probability"
                :min="1"
                :max="5"
                :show-button="false"
                style="width: 100%"
              />
              <span class="slider-label">1-5分，越高越可能发生</span>
            </div>
          </NFormItem>

          <NFormItem label="影响程度">
            <div class="slider-container">
              <NInputNumber
                v-model:value="addFormData.impact"
                :min="1"
                :max="5"
                :show-button="false"
                style="width: 100%"
              />
              <span class="slider-label">1-5分，越高影响越大</span>
            </div>
          </NFormItem>

          <NFormItem label="风险评估值">
            <div class="risk-value-display">
              <span class="risk-value-number" :style="{ color: RISK_LEVEL_COLORS[computedRiskLevel] }">
                {{ computedRiskValue }}
              </span>
              <NTag :style="getRiskTagStyle(computedRiskLevel)" size="small">
                {{ RISK_LEVEL_MAP[computedRiskLevel].label }}
              </NTag>
              <span class="risk-formula">({{ addFormData.probability }} x {{ addFormData.impact }})</span>
            </div>
          </NFormItem>

          <NFormItem label="风险描述">
            <NInput
              v-model:value="addFormData.description"
              type="textarea"
              placeholder="请输入风险详细描述"
              :rows="3"
            />
          </NFormItem>

          <NFormItem label="应对方案">
            <NInput v-model:value="addFormData.response" type="textarea" placeholder="请输入应对方案" :rows="3" />
          </NFormItem>

          <NFormItem label="责任人">
            <NSelect v-model:value="addFormData.handlerId" placeholder="选择责任人" clearable filterable />
          </NFormItem>

          <NFormItem label="截止日期">
            <NDatePicker
              v-model:value="addFormData.dueDate"
              type="date"
              placeholder="选择截止日期"
              style="width: 100%"
              clearable
            />
          </NFormItem>

          <NFormItem label="备注">
            <NInput v-model:value="addFormData.remark" type="textarea" placeholder="请输入备注信息" :rows="2" />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="closeAddDrawer">取消</NButton>
            <NButton type="primary" :loading="addFormLoading" @click="handleSubmitAdd">提交</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-risk-tab {
  padding: 16px;
}

/* 统计卡片样式 */
.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  position: relative;
  overflow: hidden;
}

.stat-card :deep(.n-card__content) {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
}

.stat-content {
  flex: 1;
}

.stat-label {
  font-size: 12px;
  color: #666;
  margin-bottom: 4px;
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  color: #333;
}

.stat-value.danger {
  color: #f56c6c;
}

.stat-value.warning {
  color: #e6a23c;
}

.stat-value.info {
  color: #0088fe;
}

.stat-value.success {
  color: #67c23a;
}

.stat-sub {
  font-size: 11px;
  color: #999;
  margin-top: 2px;
}

.stat-icon {
  opacity: 0.6;
}

.stat-total .stat-icon {
  color: #0088fe;
}

.stat-extreme .stat-icon {
  color: #f56c6c;
}

.stat-high .stat-icon {
  color: #e6a23c;
}

.stat-medium .stat-icon {
  color: #0088fe;
}

.stat-handling .stat-icon {
  color: #e6a23c;
}

.stat-resolved .stat-icon {
  color: #67c23a;
}

/* 操作栏 */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

.action-left {
  font-size: 13px;
}

.action-right {
  display: flex;
  gap: 8px;
}

/* 列表卡片 */
.list-card {
  border-radius: 8px;
}

/* 图表容器 */
.chart-container {
  padding: 16px 0;
  min-height: 300px;
}

/* 风险分布 */
.distribution-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.distribution-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.distribution-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.distribution-count {
  font-weight: 500;
  color: #333;
}

.distribution-percent {
  color: #999;
  font-size: 13px;
}

.distribution-bar {
  height: 8px;
  background: #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
}

.distribution-bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}

/* 风险趋势 */
.trend-list {
  display: flex;
  flex-direction: column;
}

.trend-header {
  display: flex;
  padding: 8px 12px;
  background: var(--surface-bg-color);
  border-radius: 4px;
  font-weight: 500;
  color: #666;
  font-size: 13px;
}

.trend-row {
  display: flex;
  padding: 12px;
  border-bottom: 1px solid #f0f0f0;
  font-size: 14px;
}

.trend-row:last-child {
  border-bottom: none;
}

.trend-col {
  flex: 1;
  text-align: center;
}

.trend-col:first-child {
  text-align: left;
  flex: 1.2;
}

.trend-new {
  color: #f56c6c;
  font-weight: 500;
}

.trend-resolved {
  color: #67c23a;
  font-weight: 500;
}

/* 详情抽屉 */
.risk-overview {
  margin-bottom: 20px;
}

.risk-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
  margin: 0 0 12px 0;
}

.risk-badges {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.risk-descriptions {
  margin-bottom: 16px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 16px 0 12px 0;
  padding-left: 8px;
  border-left: 3px solid #0088fe;
}

/* 添加表单 */
.slider-container {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.slider-label {
  font-size: 12px;
  color: #999;
}

.risk-value-display {
  display: flex;
  align-items: center;
  gap: 12px;
}

.risk-value-number {
  font-size: 24px;
  font-weight: 700;
}

.risk-formula {
  font-size: 12px;
  color: #999;
}
</style>
