<script setup lang="ts">
/**
 * 合同风险预警Tab组件
 *
 * 功能说明：
 * 1. 风险统计卡片 - 展示风险概览
 * 2. 风险清单 - 风险登记、评估、跟踪
 * 3. 风险分布 - 柱条展示各类别风险
 * 4. 风险趋势 - 折线表格展示风险变化
 * 5. 历史案例 - 风险案例库辅助识别（暂无数据时空态展示）
 *
 * 20261106-chenweihua 对接后端重构版：
 * - 本地 8 类型与 4 张映射表删除，统一走 types.ts 的 import type / import 值；
 * - 阈值推导（LEVEL_EXTREME_THRESHOLD=20/15/10）随本地 computed 一并删除，
 *   level/riskValue 一律由后端服务端推导，页面直接渲染 row.levelName；
 * - props 不再作为数据来源，父层只传 contractId，组件内 watch + 并行拉取
 *   list/stats/distribution/trend；
 * - 删掉 add/resolve/detail/refresh 四个 emit，改组件内直调 api.ts；
 * - 责任人 NSelect（空 options 存量缺陷）改项目标准 UserSelector。
 */
import { computed, h, ref, watch } from 'vue';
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
import type { DataTableColumns, SelectOption } from 'naive-ui';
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
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { RiskCategory, RiskDistributionItem, RiskFormData, RiskItem, RiskStats, RiskTrendItem } from '../../types';
// 注意：等级文本一律渲染服务端下发的 levelName / statusName（前端不做等级映射），
// 本文件只需要等级颜色表与类别/状态映射（RISK_LEVEL_COLORS / RISK_CATEGORY_MAP / RISK_STATUS_MAP）。
import { RISK_CATEGORY_MAP, RISK_LEVEL_COLORS, RISK_STATUS_MAP } from '../../types';
import { fetchRiskDistribution, fetchRiskList, fetchRiskStats, fetchRiskTrend, resolveRisk, saveRisk } from '../../api';

// ==================== Props ====================

// 20261106-chenweihua props 不再作为数据来源：删除 list/stats/distribution/trend/loading
// 五个数据型 prop，父层只传 contractId。canAdd 是权限位，保持可选并默认 true，
// 与 ContractTaskTab 的 editable 同一处理方式，缺省不弹「Missing required prop」告警。
interface Props {
  /** 合同ID */
  contractId: string;
  /** 是否可添加风险 */
  canAdd?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  canAdd: true
});

const message = useMessage();

// ==================== 响应式数据 ====================

/** 风险列表 */
const list = ref<RiskItem[]>([]);
/** 风险统计 */
const stats = ref<RiskStats>({
  totalRisks: 0,
  highRisks: 0,
  mediumRisks: 0,
  lowRisks: 0,
  extremeRisks: 0,
  resolvedRisks: 0,
  handlingRisks: 0
});
/** 风险分布 */
const distribution = ref<RiskDistributionItem[]>([]);
/** 风险趋势 */
const trend = ref<RiskTrendItem[]>([]);
/** 加载状态 */
const loading = ref(false);

// ==================== 计算属性 ====================

/** 风险解决率 */
const resolveRate = computed(() => {
  if (stats.value.totalRisks === 0) return 0;
  return (stats.value.resolvedRisks / stats.value.totalRisks) * 100;
});

// 计算属性 - 替换模板中的toFixed方法调用
const resolveRateDisplay = computed(() => `${resolveRate.value.toFixed(1)}%`);
const formatPercentage = (item: { percentage: number }) => `${item.percentage.toFixed(1)}%`;

/** 处理中风险数量（后端 handlingRisks 口径 = status='handling'） */
const handlingCount = computed(() => stats.value.handlingRisks);

/** 风险类别选项：由后端权威映射 RISK_CATEGORY_MAP 派生，不再本地维护硬编码选项 */
const categoryOptions = computed<SelectOption[]>(() =>
  (Object.keys(RISK_CATEGORY_MAP) as RiskCategory[]).map(value => ({
    label: RISK_CATEGORY_MAP[value].label,
    value
  }))
);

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
    // 20261106-chenweihua 等级文本不再由前端映射，纯展示服务端下发的 levelName
    render(row) {
      const color = RISK_LEVEL_COLORS[row.level] || '#666';
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color}20`, color }
        },
        { default: () => row.levelName || row.level }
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
          type: info.type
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

/** 表单验证规则（level 不再校验：等级由服务端按 riskValue 阈值推导，前端不输入） */
const formRules = {
  title: {
    required: true,
    message: '请输入风险标题',
    trigger: ['blur', 'input']
  },
  category: {
    required: true,
    type: 'string' as const,
    message: '请选择风险类别',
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

/** 风险值实时预览（纯乘法；等级由服务端推导，不在此判定） */
const computedRiskValue = computed(() => {
  return addFormData.value.probability * addFormData.value.impact;
});

// ==================== 数据加载 ====================

/**
 * 统一加载入口：并行拉取列表/统计/分布/趋势。
 * 20261106-chenweihua watch(() => props.contractId) 是唯一触发口（含 immediate），
 * 不依赖父层透传任何数据 prop。
 */
async function load() {
  if (!props.contractId) return;
  loading.value = true;
  try {
    const [listRes, statsRes, distRes, trendRes] = await Promise.all([
      fetchRiskList(props.contractId),
      fetchRiskStats(props.contractId),
      fetchRiskDistribution(props.contractId),
      fetchRiskTrend(props.contractId)
    ]);
    if (listRes.code === '0') list.value = listRes.data;
    else message.error(listRes.message);
    if (statsRes.code === '0') stats.value = statsRes.data;
    else message.error(statsRes.message);
    if (distRes.code === '0')
      distribution.value = distRes.data.map(item => ({
        category: item.category,
        categoryName: RISK_CATEGORY_MAP[item.category]?.label ?? item.category,
        count: item.count,
        percentage: item.percentage
      }));
    else message.error(distRes.message);
    if (trendRes.code === '0') trend.value = trendRes.data;
    else message.error(trendRes.message);
  } finally {
    loading.value = false;
  }
}

watch(() => props.contractId, load, { immediate: true });

// ==================== 方法 ====================

/** 打开详情抽屉 */
function handleDetail(item: RiskItem) {
  currentRisk.value = item;
  detailDrawerVisible.value = true;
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

/** 提交添加：直调后端 saveRisk，等级不提交（服务端推导） */
async function handleSubmitAdd() {
  const formRef = addFormRef.value as { validate?: (cb?: (errors?: unknown) => void) => void } | undefined;
  formRef?.validate?.(async errors => {
    if (errors) return;
    addFormLoading.value = true;
    try {
      const res = await saveRisk({
        contractId: props.contractId,
        title: addFormData.value.title,
        category: addFormData.value.category,
        probability: addFormData.value.probability,
        impact: addFormData.value.impact,
        description: addFormData.value.description,
        response: addFormData.value.response,
        handlerId: addFormData.value.handlerId,
        dueDate: addFormData.value.dueDate ? toBackendDate(addFormData.value.dueDate) : null,
        remark: addFormData.value.remark
      });
      if (res.code === '0') {
        message.success('风险添加成功');
        closeAddDrawer();
        await load();
      } else {
        message.error(res.message);
      }
    } finally {
      addFormLoading.value = false;
    }
  });
}

/** 标记已解决：直调后端 resolveRisk */
async function handleResolve(item: RiskItem) {
  const res = await resolveRisk(item.id);
  if (res.code === '0') {
    message.success('已标记为已解决');
    await load();
  } else {
    message.error(res.message);
  }
}

/** 刷新数据 */
function handleRefresh() {
  load();
}

// ==================== 责任人选择（UserSelector） ====================

const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 打开人员选择器（放抽屉外实例，z-index 抬到 2000 避免被抽屉盖住） */
function openUserSelector() {
  const cur = addFormData.value.handlerId
    ? [{ id: addFormData.value.handlerId, name: addFormData.value.handlerName || '' }]
    : [];
  userSelectorRef.value?.show(cur as Array<{ id: number | string; name: string }>);
}

/** 人员选择器确认：回填责任人 id/name */
function handleUserConfirm(users: Array<{ id: number | string; name: string; photo?: string; dept?: string }>) {
  const user = users[0];
  if (!user) return;
  addFormData.value.handlerId = user.id;
  addFormData.value.handlerName = user.name;
}

// ==================== 日期工具 ====================

/**
 * 毫秒时间戳 -> 后端要的 'yyyy-MM-dd'
 * 20261105-chenweihua 用本地时间取年月日并补零，不能用 toISOString()：
 * 那是 UTC，东八区 0 点到 8 点之间会少一天，且带 Z 后缀会被后端判 400。
 */
function toBackendDate(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 格式化日期 */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  return dateStr.substring(0, 10);
}

/** 风险标签样式 */
function getRiskTagStyle(level: RiskItem['level']): Record<string, string> {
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
            <div class="stat-label">处理中</div>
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
                    {{ item.categoryName || RISK_CATEGORY_MAP[item.category]?.label || item.category }}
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
              <NTag size="medium" :type="RISK_STATUS_MAP[currentRisk.status]?.type || 'default'">
                {{ currentRisk.statusName }}
              </NTag>
            </div>
          </div>

          <!-- 风险评估 -->
          <NDescriptions label-placement="left" :column="1" bordered size="small" class="risk-descriptions">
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
            <NSelect v-model:value="addFormData.category" :options="categoryOptions" placeholder="选择风险类别" />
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
              <span class="risk-value-number" style="color: #0088fe">
                {{ computedRiskValue }}
              </span>
              <span class="risk-formula">({{ addFormData.probability }} x {{ addFormData.impact }})</span>
              <span class="risk-formula">提交后由系统自动定级</span>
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
            <NSpace style="width: 100%">
              <NInput
                :value="addFormData.handlerName"
                readonly
                placeholder="点击选择责任人"
                @click="openUserSelector"
              />
              <NButton
                v-if="addFormData.handlerId"
                size="small"
                @click="
                  addFormData.handlerId = null;
                  addFormData.handlerName = '';
                "
              >
                清除
              </NButton>
            </NSpace>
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

    <!--
      人员选择器：放在抽屉之外。UserSelector 内部是 NModal，嵌进 NDrawerContent 会形成
      遮罩套遮罩，关闭时焦点与滚动锁互相打架；z-index 抬到 2000 避免被抽屉盖住。
    -->
    <UserSelector ref="userSelectorRef" :limit="1" :z-index="2000" @confirm="handleUserConfirm" />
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
  color: var(--text-2);
  margin-bottom: 4px;
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-1);
}

.stat-value.danger {
  color: #f56c6c;
}

.stat-value.warning {
  color: #e6a23c;
}

.stat-value.info {
  color: rgb(var(--primary-color));
}

.stat-value.success {
  color: #67c23a;
}

.stat-sub {
  font-size: 11px;
  color: var(--text-3);
  margin-top: 2px;
}

.stat-icon {
  opacity: 0.6;
}

.stat-total .stat-icon {
  color: rgb(var(--primary-color));
}

.stat-extreme .stat-icon {
  color: #f56c6c;
}

.stat-high .stat-icon {
  color: #e6a23c;
}

.stat-medium .stat-icon {
  color: rgb(var(--primary-color));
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
  color: var(--text-1);
}

.distribution-percent {
  color: var(--text-3);
  font-size: 13px;
}

.distribution-bar {
  height: 8px;
  background: var(--fill-3);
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
  color: var(--text-2);
  font-size: 13px;
}

.trend-row {
  display: flex;
  padding: 12px;
  border-bottom: 1px solid var(--line-color);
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
  color: var(--text-1);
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
  color: var(--text-1);
  margin: 16px 0 12px 0;
  padding-left: 8px;
  border-left: 3px solid rgb(var(--primary-color));
}

/* 添加表单 */
.slider-container {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.slider-label {
  font-size: 12px;
  color: var(--text-3);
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
  color: var(--text-3);
}
</style>
