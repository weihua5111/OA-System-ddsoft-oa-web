<script setup lang="ts">
/**
 * 合同相对方管理Tab组件
 *
 * 功能说明：
 * 1. 相对方信息卡片 - 展示基本信息与信用评分
 * 2. 基本信息Tab - 相对方详细信息
 * 3. 资质证书Tab - 营业执照、资质证书管理
 * 4. 历史合作Tab - 合作合同列表与金额统计
 * 5. 信用记录Tab - 信用评分历史与风险事件
 * 6. 合作评价Tab - 满意度评价历史
 */
import { computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NProgress,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectBaseOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  BusinessOutline,
  CallOutline,
  CardOutline,
  CheckmarkCircleOutline,
  LocationOutline,
  MailOutline,
  PersonOutline,
  RefreshOutline,
  RibbonOutline,
  StarOutline,
  ThumbsDownOutline,
  ThumbsUpOutline,
  TimeOutline,
  TrendingUpOutline,
  WarningOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// ==================== 类型定义 ====================

/** 相对方类型 */
type CounterpartyType = 'customer' | 'supplier' | 'partner';

/** 相对方等级 */
type CounterpartyLevel = 'A' | 'B' | 'C';

/** 信用等级 */
type CreditLevel = 'excellent' | 'good' | 'fair' | 'poor';

/** 合作状态 */
type CooperationStatus = 'in_progress' | 'completed' | 'terminated' | 'pending';

/** 资质证书 */
interface Qualification {
  id: string;
  name: string;
  type: string;
  expireDate: string;
  issueDate: string;
  url: string;
  status: 'valid' | 'expiring' | 'expired';
}

/** 相对方 */
interface Counterparty {
  id: string;
  name: string;
  type: CounterpartyType;
  typeName: string;
  level: CounterpartyLevel;
  levelName: string;
  creditLevel: CreditLevel;
  creditScore: number;
  creditLevelName: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  address: string;
  businessLicense: string;
  businessLicenseUrl: string;
  qualifications: Qualification[];
  contractCount: number;
  totalAmount: number;
  avgSatisfaction: number;
  lastCooperationDate: string;
  remark: string;
}

/** 合作记录 */
interface CooperationRecord {
  id: string;
  contractNo: string;
  contractName: string;
  amount: number;
  signDate: string;
  endDate: string;
  status: CooperationStatus;
  statusName: string;
  performanceScore: number;
  remark: string;
}

/** 合作统计 */
interface CooperationStats {
  totalContracts: number;
  totalAmount: number;
  avgAmount: number;
  completedContracts: number;
  inProgressContracts: number;
}

/** 信用记录 */
interface CreditRecord {
  id: string;
  date: string;
  score: number;
  level: CreditLevel;
  levelName: string;
  change: number;
  reason: string;
  evaluator: string;
}

/** 风险事件 */
interface RiskEvent {
  id: string;
  title: string;
  type: string;
  level: CounterpartyLevel;
  levelName: string;
  date: string;
  description: string;
  handlingResult: string;
  status: 'resolved' | 'handling' | 'accepted';
  statusName: string;
}

/** 评价记录 */
interface EvaluationRecord {
  id: string;
  contractId: string;
  contractName: string;
  date: string;
  score: number;
  qualityScore: number;
  deliveryScore: number;
  serviceScore: number;
  comment: string;
  evaluator: string;
  reply: string;
  replyDate: string;
}

const props = withDefaults(defineProps<Props>(), {
  counterparty: null,
  cooperationRecords: () => [],
  cooperationStats: () => ({
    totalContracts: 0,
    totalAmount: 0,
    avgAmount: 0,
    completedContracts: 0,
    inProgressContracts: 0
  }),
  creditRecords: () => [],
  riskEvents: () => [],
  evaluationRecords: () => [],
  loading: false,
  canEdit: true
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'viewContract', record: CooperationRecord): void;
  (e: 'viewRisk', event: RiskEvent): void;
  (e: 'evaluate', record: EvaluationRecord): void;
}>();

// ==================== 常量定义 ====================

/** 相对方类型映射 */
const COUNTERPARTY_TYPE_MAP: Record<CounterpartyType, { label: string; color: string }> = {
  customer: { label: '客户', color: '#0088fe' },
  supplier: { label: '供应商', color: '#67c23a' },
  partner: { label: '合作伙伴', color: '#9b59b6' }
};

/** 相对方等级映射 */
const COUNTERPARTY_LEVEL_MAP: Record<CounterpartyLevel, { label: string; color: string }> = {
  A: { label: 'A级（优质）', color: '#67c23a' },
  B: { label: 'B级（良好）', color: '#0088fe' },
  C: { label: 'C级（一般）', color: '#e6a23c' }
};

/** 信用等级映射 */
const CREDIT_LEVEL_MAP: Record<CreditLevel, { label: string; color: string; minScore: number }> = {
  excellent: { label: '优秀', color: '#67c23a', minScore: 90 },
  good: { label: '良好', color: '#0088fe', minScore: 75 },
  fair: { label: '一般', color: '#e6a23c', minScore: 60 },
  poor: { label: '较差', color: '#f56c6c', minScore: 0 }
};

/** 合作状态映射 */
const COOPERATION_STATUS_MAP: Record<
  CooperationStatus,
  { label: string; type: 'success' | 'info' | 'warning' | 'error' }
> = {
  in_progress: { label: '进行中', type: 'info' },
  completed: { label: '已完成', type: 'success' },
  terminated: { label: '已终止', type: 'error' },
  pending: { label: '待开始', type: 'warning' }
};

/** 资质状态映射 */
const QUALIFICATION_STATUS_MAP: Record<
  'valid' | 'expiring' | 'expired',
  { label: string; type: 'success' | 'warning' | 'error' }
> = {
  valid: { label: '有效', type: 'success' },
  expiring: { label: '即将到期', type: 'warning' },
  expired: { label: '已过期', type: 'error' }
};

// ==================== Props & Emits ====================

// 20261105-chenweihua 以下六个 prop 由「必填」改为「可选」，消除控制台
// [Vue warn]: Missing required prop 存量告警（联调实测：合同详情 26 个 Tab 遍历共 28 条）。
// 根因：detail/index.vue 用通用 <component :is> 渲染所有 Tab，只透传 contractId，这些字段父层永远不传。
// Vue 报警的判据是 required && isAbsent —— 只看「属性有没有被传入」，不看值
// （取证 node_modules/@vue/runtime-core/dist/runtime-core.cjs.js:5247），
// 所以下方 withDefaults 已经给了默认值也压不掉这条告警，只能把声明改成可选。
// 默认值一个都不动 => 未传时的取值与改前完全一致，渲染行为零变化。
interface Props {
  /** 合同ID */
  contractId: string;
  /** 相对方信息（父层未传，默认 null，模板已有空值分支） */
  counterparty?: Counterparty | null;
  /** 合作记录列表（父层未传，默认空列表） */
  cooperationRecords?: CooperationRecord[];
  /** 合作统计（父层未传，默认全 0） */
  cooperationStats?: CooperationStats;
  /** 信用记录列表（父层未传，默认空列表） */
  creditRecords?: CreditRecord[];
  /** 风险事件列表（父层未传，默认空列表） */
  riskEvents?: RiskEvent[];
  /** 评价记录列表（父层未传，默认空列表） */
  evaluationRecords?: EvaluationRecord[];
  /** 加载状态 */
  loading?: boolean;
  /** 是否可编辑 */
  canEdit?: boolean;
}

const message = useMessage();

// ==================== 计算属性 ====================

/** 信用评分颜色 */
const creditScoreColor = computed(() => {
  if (!props.counterparty) return '#666';
  const { creditLevel } = props.counterparty;
  return CREDIT_LEVEL_MAP[creditLevel]?.color || '#666';
});

/** 即将到期的资质 */
const expiringQualifications = computed(() => {
  if (!props.counterparty) return [];
  return props.counterparty.qualifications.filter(q => q.status === 'expiring');
});

/** 已过期的资质 */
const expiredQualifications = computed(() => {
  if (!props.counterparty) return [];
  return props.counterparty.qualifications.filter(q => q.status === 'expired');
});

/** 满意度星级显示 */
const satisfactionStars = computed(() => {
  if (!props.counterparty) return 0;
  return Math.round(props.counterparty.avgSatisfaction / 20);
});

// ==================== 表格列定义 ====================

/** 合作记录表格列 */
const cooperationColumns: DataTableColumns<CooperationRecord> = [
  {
    title: '合同编号',
    key: 'contractNo',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同名称',
    key: 'contractName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '合同金额',
    key: 'amount',
    width: 120,
    align: 'right',
    render(row) {
      return `¥${row.amount.toLocaleString(getLocale())}`;
    }
  },
  {
    title: '签订日期',
    key: 'signDate',
    width: 110,
    render(row) {
      return row.signDate.substring(0, 10);
    }
  },
  {
    title: '结束日期',
    key: 'endDate',
    width: 110,
    render(row) {
      return row.endDate ? row.endDate.substring(0, 10) : '-';
    }
  },
  {
    title: '状态',
    key: 'statusName',
    width: 90,
    align: 'center',
    render(row) {
      const info = COOPERATION_STATUS_MAP[row.status];
      return h(
        NTag,
        {
          size: 'small',
          type: info?.type || 'default'
        },
        { default: () => info?.label || row.status }
      );
    }
  },
  {
    title: '履约评分',
    key: 'performanceScore',
    width: 90,
    align: 'center',
    render(row) {
      const color = row.performanceScore >= 90 ? '#67c23a' : row.performanceScore >= 75 ? '#0088fe' : '#e6a23c';
      return h('span', { style: { color, fontWeight: 600 } }, String(row.performanceScore));
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    fixed: 'right',
    render(row) {
      return h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          text: true,
          onClick: () => handleViewContract(row)
        },
        { default: () => '查看' }
      );
    }
  }
];

/** 信用记录表格列 */
const creditColumns: DataTableColumns<CreditRecord> = [
  {
    title: '评估日期',
    key: 'date',
    width: 110,
    render(row) {
      return row.date.substring(0, 10);
    }
  },
  {
    title: '信用评分',
    key: 'score',
    width: 100,
    align: 'center',
    render(row) {
      const color = CREDIT_LEVEL_MAP[row.level]?.color || '#666';
      return h('span', { style: { color, fontWeight: 600, fontSize: '16px' } }, String(row.score));
    }
  },
  {
    title: '信用等级',
    key: 'levelName',
    width: 90,
    align: 'center',
    render(row) {
      const info = CREDIT_LEVEL_MAP[row.level];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${info?.color}20`, color: info?.color }
        },
        { default: () => info?.label || row.level }
      );
    }
  },
  {
    title: '评分变化',
    key: 'change',
    width: 90,
    align: 'center',
    render(row) {
      if (row.change === 0) {
        return h('span', { style: { color: '#999' } }, '-');
      }
      const color = row.change > 0 ? '#67c23a' : '#f56c6c';
      const prefix = row.change > 0 ? '+' : '';
      return h('span', { style: { color, fontWeight: 500 } }, `${prefix}${row.change}`);
    }
  },
  {
    title: '评估依据',
    key: 'reason',
    ellipsis: { tooltip: true }
  },
  {
    title: '评估人',
    key: 'evaluator',
    width: 100
  }
];

/** 风险事件表格列 */
const riskColumns: DataTableColumns<RiskEvent> = [
  {
    title: '事件标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '风险类型',
    key: 'type',
    width: 100,
    align: 'center'
  },
  {
    title: '风险等级',
    key: 'levelName',
    width: 90,
    align: 'center',
    render(row) {
      const info = COUNTERPARTY_LEVEL_MAP[row.level];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${info?.color}20`, color: info?.color }
        },
        { default: () => info?.label || row.level }
      );
    }
  },
  {
    title: '发生日期',
    key: 'date',
    width: 110,
    render(row) {
      return row.date.substring(0, 10);
    }
  },
  {
    title: '处理状态',
    key: 'statusName',
    width: 90,
    align: 'center',
    render(row) {
      const typeMap: Record<string, 'success' | 'warning' | 'error'> = {
        resolved: 'success',
        handling: 'warning',
        accepted: 'error'
      };
      return h(
        NTag,
        {
          size: 'small',
          type: typeMap[row.status] || 'default'
        },
        { default: () => row.statusName }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    fixed: 'right',
    render(row) {
      return h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          text: true,
          onClick: () => handleViewRisk(row)
        },
        { default: () => '详情' }
      );
    }
  }
];

/** 评价记录表格列 */
const evaluationColumns: DataTableColumns<EvaluationRecord> = [
  {
    title: '评价日期',
    key: 'date',
    width: 110,
    render(row) {
      return row.date.substring(0, 10);
    }
  },
  {
    title: '关联合同',
    key: 'contractName',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '综合评分',
    key: 'score',
    width: 90,
    align: 'center',
    render(row) {
      const color = row.score >= 90 ? '#67c23a' : row.score >= 75 ? '#0088fe' : '#e6a23c';
      return h('span', { style: { color, fontWeight: 600, fontSize: '16px' } }, String(row.score));
    }
  },
  {
    title: '质量评分',
    key: 'qualityScore',
    width: 90,
    align: 'center',
    render(row) {
      return h('span', {}, `${row.qualityScore}/100`);
    }
  },
  {
    title: '交付评分',
    key: 'deliveryScore',
    width: 90,
    align: 'center',
    render(row) {
      return h('span', {}, `${row.deliveryScore}/100`);
    }
  },
  {
    title: '服务评分',
    key: 'serviceScore',
    width: 90,
    align: 'center',
    render(row) {
      return h('span', {}, `${row.serviceScore}/100`);
    }
  },
  {
    title: '评价人',
    key: 'evaluator',
    width: 100
  },
  {
    title: '是否回复',
    key: 'hasReply',
    width: 90,
    align: 'center',
    render(row) {
      return row.reply ? h(NIcon, { component: CheckmarkCircleOutline, color: '#67c23a' }) : '-';
    }
  }
];

// ==================== 详情抽屉状态 ====================

/** 合作记录详情抽屉 */
const cooperationDrawerVisible = ref(false);
const currentCooperation = ref<CooperationRecord | null>(null);

/** 风险事件详情抽屉 */
const riskDrawerVisible = ref(false);
const currentRisk = ref<RiskEvent | null>(null);

// ==================== 方法 ====================

/** 刷新数据 */
function handleRefresh() {
  emit('refresh');
}

/** 查看合作记录详情 */
function handleViewContract(record: CooperationRecord) {
  currentCooperation.value = record;
  cooperationDrawerVisible.value = true;
  emit('viewContract', record);
}

/** 关闭合作记录抽屉 */
function closeCooperationDrawer() {
  cooperationDrawerVisible.value = false;
  currentCooperation.value = null;
}

/** 查看风险事件详情 */
function handleViewRisk(event: RiskEvent) {
  currentRisk.value = event;
  riskDrawerVisible.value = true;
  emit('viewRisk', event);
}

/** 关闭风险事件抽屉 */
function closeRiskDrawer() {
  riskDrawerVisible.value = false;
  currentRisk.value = null;
}

/** 格式化金额 */
function formatAmount(amount: number): string {
  return `¥${amount.toLocaleString(getLocale())}`;
}

/** 格式化日期 */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  return dateStr.substring(0, 10);
}

/** 资质状态样式 */
function getQualificationTagType(status: 'valid' | 'expiring' | 'expired'): 'success' | 'warning' | 'error' {
  const typeMap: Record<string, 'success' | 'warning' | 'error'> = {
    valid: 'success',
    expiring: 'warning',
    expired: 'error'
  };
  return typeMap[status] || 'default';
}
</script>

<template>
  <div class="contract-counterparty-tab">
    <!-- 相对方信息卡片 -->
    <NGrid v-if="counterparty" :cols="3" :x-gap="12" :y-gap="12" class="info-grid">
      <!-- 基本信息卡片 -->
      <NGi>
        <NCard class="info-card" :bordered="false">
          <div class="info-header">
            <div class="info-avatar">
              <NIcon :component="BusinessOutline" :size="32" aria-hidden="true" />
            </div>
            <div class="info-title">
              <h3>{{ counterparty.name }}</h3>
              <div class="info-badges">
                <NTag
                  size="small"
                  :style="{
                    backgroundColor: COUNTERPARTY_TYPE_MAP[counterparty.type]?.color + '20',
                    color: COUNTERPARTY_TYPE_MAP[counterparty.type]?.color
                  }"
                >
                  {{ counterparty.typeName }}
                </NTag>
                <NTag
                  size="small"
                  :style="{
                    backgroundColor: COUNTERPARTY_LEVEL_MAP[counterparty.level]?.color + '20',
                    color: COUNTERPARTY_LEVEL_MAP[counterparty.level]?.color
                  }"
                >
                  {{ counterparty.levelName }}
                </NTag>
              </div>
            </div>
          </div>
          <div class="info-detail">
            <div class="info-item">
              <NIcon :component="PersonOutline" :size="16" aria-hidden="true" />
              <span>{{ counterparty.contactPerson }}</span>
            </div>
            <div class="info-item">
              <NIcon :component="CallOutline" :size="16" aria-hidden="true" />
              <span>{{ counterparty.contactPhone }}</span>
            </div>
            <div class="info-item">
              <NIcon :component="MailOutline" :size="16" aria-hidden="true" />
              <span>{{ counterparty.contactEmail || '-' }}</span>
            </div>
            <div class="info-item">
              <NIcon :component="LocationOutline" :size="16" aria-hidden="true" />
              <span>{{ counterparty.address || '-' }}</span>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 信用评分卡片 -->
      <NGi>
        <NCard class="credit-card" :bordered="false">
          <div class="credit-header">
            <div class="credit-title">
              <NIcon :component="StarOutline" :size="20" aria-hidden="true" />
              <span>信用评分</span>
            </div>
            <NTag size="small" :style="{ backgroundColor: creditScoreColor + '20', color: creditScoreColor }">
              {{ counterparty.creditLevelName }}
            </NTag>
          </div>
          <div class="credit-score">
            <span class="score-number" :style="{ color: creditScoreColor }">
              {{ counterparty.creditScore }}
            </span>
            <span class="score-label">/ 100</span>
          </div>
          <NProgress
            type="line"
            :percentage="counterparty.creditScore"
            :color="creditScoreColor"
            rail-color="#f0f0f0"
            :height="8"
            :show-indicator="false"
          />
        </NCard>
      </NGi>

      <!-- 合作统计卡片 -->
      <NGi>
        <NCard class="stats-card" :bordered="false">
          <div class="stats-header">
            <NIcon :component="TrendingUpOutline" :size="20" aria-hidden="true" />
            <span>合作概况</span>
          </div>
          <div class="stats-grid-inner">
            <div class="stat-item">
              <span class="stat-value">{{ cooperationStats.totalContracts }}</span>
              <span class="stat-label">合作合同</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ formatAmount(cooperationStats.totalAmount) }}</span>
              <span class="stat-label">累计金额</span>
            </div>
            <div class="stat-item">
              <span class="stat-value">{{ satisfactionStars }}</span>
              <span class="stat-label">满意度</span>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 无数据提示 -->
    <NEmpty v-if="!counterparty && !loading" description="暂无相对方信息" class="empty-tip" />

    <!-- 加载状态 -->
    <NSpin :show="loading">
      <!-- 相对方Tabs -->
      <NCard v-if="counterparty" :bordered="false" class="tabs-card">
        <NTabs type="line" animated>
          <!-- 基本信息 -->
          <NTabPane name="basic" tab="基本信息">
            <NDescriptions label-placement="left" :column="2" bordered size="small" class="detail-descriptions">
              <NDescriptionsItem label="相对方名称">{{ counterparty.name }}</NDescriptionsItem>
              <NDescriptionsItem label="相对方类型">{{ counterparty.typeName }}</NDescriptionsItem>
              <NDescriptionsItem label="相对方等级">{{ counterparty.levelName }}</NDescriptionsItem>
              <NDescriptionsItem label="信用等级">{{ counterparty.creditLevelName }}</NDescriptionsItem>
              <NDescriptionsItem label="信用评分">{{ counterparty.creditScore }}</NDescriptionsItem>
              <NDescriptionsItem label="合作合同数">{{ counterparty.contractCount }}</NDescriptionsItem>
              <NDescriptionsItem label="累计合作金额">{{ formatAmount(counterparty.totalAmount) }}</NDescriptionsItem>
              <NDescriptionsItem label="平均满意度">{{ counterparty.avgSatisfaction }}%</NDescriptionsItem>
              <NDescriptionsItem label="联系人">{{ counterparty.contactPerson }}</NDescriptionsItem>
              <NDescriptionsItem label="联系电话">{{ counterparty.contactPhone }}</NDescriptionsItem>
              <NDescriptionsItem label="电子邮箱">{{ counterparty.contactEmail || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="最近合作">{{ formatDate(counterparty.lastCooperationDate) }}</NDescriptionsItem>
              <NDescriptionsItem label="地址" :span="2">{{ counterparty.address || '-' }}</NDescriptionsItem>
              <NDescriptionsItem label="备注" :span="2">{{ counterparty.remark || '-' }}</NDescriptionsItem>
            </NDescriptions>
          </NTabPane>

          <!-- 资质证书 -->
          <NTabPane name="qualification" tab="资质证书">
            <!-- 证照提醒 -->
            <div
              v-if="expiringQualifications.length > 0 || expiredQualifications.length > 0"
              class="qualification-alerts"
            >
              <div v-if="expiringQualifications.length > 0" class="alert-item alert-warning">
                <NIcon :component="WarningOutline" :size="18" aria-hidden="true" />
                <span>有 {{ expiringQualifications.length }} 项资质即将到期</span>
              </div>
              <div v-if="expiredQualifications.length > 0" class="alert-item alert-danger">
                <NIcon :component="WarningOutline" :size="18" aria-hidden="true" />
                <span>有 {{ expiredQualifications.length }} 项资质已过期</span>
              </div>
            </div>

            <!-- 营业执照 -->
            <div v-if="counterparty.businessLicenseUrl" class="license-section">
              <h4 class="section-title">
                <NIcon :component="CardOutline" :size="18" aria-hidden="true" />
                营业执照
              </h4>
              <div class="license-preview">
                <NImage :src="counterparty.businessLicenseUrl" width="200" height="140" object-fit="cover" />
                <div class="license-info">
                  <p class="license-number">{{ counterparty.businessLicense }}</p>
                </div>
              </div>
            </div>

            <!-- 资质证书列表 -->
            <div class="qualification-list">
              <h4 class="section-title">
                <NIcon :component="RibbonOutline" :size="18" aria-hidden="true" />
                资质证书
              </h4>
              <div v-if="counterparty.qualifications.length === 0" class="empty-list">
                <NEmpty description="暂无资质证书" size="small" />
              </div>
              <div v-else class="qualification-cards">
                <div v-for="item in counterparty.qualifications" :key="item.id" class="qualification-card">
                  <div class="qualification-header">
                    <span class="qualification-name">{{ item.name }}</span>
                    <NTag :type="getQualificationTagType(item.status)" size="small">
                      {{ QUALIFICATION_STATUS_MAP[item.status].label }}
                    </NTag>
                  </div>
                  <div class="qualification-detail">
                    <p>类型：{{ item.type }}</p>
                    <p>发证日期：{{ formatDate(item.issueDate) }}</p>
                    <p>到期日期：{{ formatDate(item.expireDate) }}</p>
                  </div>
                  <NImageGroup v-if="item.url">
                    <NImage :src="item.url" width="60" height="60" object-fit="cover" />
                  </NImageGroup>
                </div>
              </div>
            </div>
          </NTabPane>

          <!-- 历史合作 -->
          <NTabPane name="cooperation" tab="历史合作">
            <!-- 合作统计 -->
            <NGrid :cols="4" :x-gap="12" class="coop-stats">
              <NGi>
                <div class="coop-stat-item">
                  <span class="coop-stat-value">{{ cooperationStats.totalContracts }}</span>
                  <span class="coop-stat-label">合作合同数</span>
                </div>
              </NGi>
              <NGi>
                <div class="coop-stat-item">
                  <span class="coop-stat-value">{{ formatAmount(cooperationStats.totalAmount) }}</span>
                  <span class="coop-stat-label">累计金额</span>
                </div>
              </NGi>
              <NGi>
                <div class="coop-stat-item">
                  <span class="coop-stat-value">{{ formatAmount(cooperationStats.avgAmount) }}</span>
                  <span class="coop-stat-label">平均金额</span>
                </div>
              </NGi>
              <NGi>
                <div class="coop-stat-item">
                  <span class="coop-stat-value">{{ cooperationStats.completedContracts }}</span>
                  <span class="coop-stat-label">已完成</span>
                </div>
              </NGi>
            </NGrid>

            <!-- 合作记录表格 -->
            <NDataTable
              :columns="cooperationColumns"
              :data="cooperationRecords"
              :pagination="false"
              :row-key="(row: CooperationRecord) => row.id"
              striped
              size="small"
            />
            <NEmpty v-if="cooperationRecords.length === 0" description="暂无合作记录" />
          </NTabPane>

          <!-- 信用记录 -->
          <NTabPane name="credit" tab="信用记录">
            <div class="credit-overview">
              <div class="credit-score-display">
                <div class="current-score">
                  <span class="score-num" :style="{ color: creditScoreColor }">{{ counterparty?.creditScore }}</span>
                  <span class="score-unit">分</span>
                </div>
                <NTag :style="{ backgroundColor: creditScoreColor + '20', color: creditScoreColor }">
                  {{ counterparty?.creditLevelName }}
                </NTag>
              </div>
            </div>

            <h4 class="subsection-title">
              <NIcon :component="TimeOutline" :size="16" aria-hidden="true" />
              信用评分历史
            </h4>
            <NDataTable
              :columns="creditColumns"
              :data="creditRecords"
              :pagination="false"
              :row-key="(row: CreditRecord) => row.id"
              striped
              size="small"
            />
            <NEmpty v-if="creditRecords.length === 0" description="暂无信用记录" size="small" />

            <h4 class="subsection-title">
              <NIcon :component="WarningOutline" :size="16" aria-hidden="true" />
              历史风险事件
            </h4>
            <NDataTable
              :columns="riskColumns"
              :data="riskEvents"
              :pagination="false"
              :row-key="(row: RiskEvent) => row.id"
              striped
              size="small"
            />
            <NEmpty v-if="riskEvents.length === 0" description="暂无风险事件" size="small" />
          </NTabPane>

          <!-- 合作评价 -->
          <NTabPane name="evaluation" tab="合作评价">
            <div class="evaluation-overview">
              <div class="satisfaction-display">
                <div class="satisfaction-stars">
                  <NIcon
                    v-for="i in 5"
                    :key="i"
                    :component="i <= satisfactionStars ? ThumbsUpOutline : ThumbsDownOutline"
                    :size="24"
                    :color="i <= satisfactionStars ? '#f0ad4e' : '#d0d0d0'"
                    aria-hidden="true"
                  />
                </div>
                <span class="satisfaction-score">{{ counterparty?.avgSatisfaction }}%</span>
                <span class="satisfaction-label">综合满意度</span>
              </div>
            </div>

            <NDataTable
              :columns="evaluationColumns"
              :data="evaluationRecords"
              :pagination="false"
              :row-key="(row: EvaluationRecord) => row.id"
              striped
              size="small"
            />
            <NEmpty v-if="evaluationRecords.length === 0" description="暂无评价记录" />
          </NTabPane>
        </NTabs>
      </NCard>
    </NSpin>

    <!-- 操作栏 -->
    <div v-if="counterparty" class="action-bar">
      <NText depth="3">相对方ID：{{ counterparty.id }}</NText>
      <NButton size="small" @click="handleRefresh">
        <template #icon>
          <NIcon :component="RefreshOutline" aria-hidden="true" />
        </template>
        刷新
      </NButton>
    </div>

    <!-- 合作记录详情抽屉 -->
    <NDrawer
      v-model:show="cooperationDrawerVisible"
      :width="520"
      placement="right"
      @update:show="(val: boolean) => !val && closeCooperationDrawer()"
    >
      <NDrawerContent title="合作记录详情" closable>
        <template v-if="currentCooperation">
          <NDescriptions label-placement="left" column="1" bordered size="small">
            <NDescriptionsItem label="合同编号">{{ currentCooperation.contractNo }}</NDescriptionsItem>
            <NDescriptionsItem label="合同名称">{{ currentCooperation.contractName }}</NDescriptionsItem>
            <NDescriptionsItem label="合同金额">{{ formatAmount(currentCooperation.amount) }}</NDescriptionsItem>
            <NDescriptionsItem label="签订日期">{{ formatDate(currentCooperation.signDate) }}</NDescriptionsItem>
            <NDescriptionsItem label="结束日期">{{ formatDate(currentCooperation.endDate) }}</NDescriptionsItem>
            <NDescriptionsItem label="合作状态">
              <NTag :type="COOPERATION_STATUS_MAP[currentCooperation.status]?.type">
                {{ currentCooperation.statusName }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="履约评分">
              <span
                :style="{ color: currentCooperation.performanceScore >= 90 ? '#67c23a' : '#e6a23c', fontWeight: 600 }"
              >
                {{ currentCooperation.performanceScore }}
              </span>
            </NDescriptionsItem>
            <NDescriptionsItem label="备注">{{ currentCooperation.remark || '-' }}</NDescriptionsItem>
          </NDescriptions>
        </template>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="closeCooperationDrawer">关闭</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 风险事件详情抽屉 -->
    <NDrawer
      v-model:show="riskDrawerVisible"
      :width="520"
      placement="right"
      @update:show="(val: boolean) => !val && closeRiskDrawer()"
    >
      <NDrawerContent title="风险事件详情" closable>
        <template v-if="currentRisk">
          <div class="risk-detail-header">
            <h3>{{ currentRisk.title }}</h3>
            <div class="risk-badges">
              <NTag>{{ currentRisk.type }}</NTag>
              <NTag
                :style="{
                  backgroundColor: COUNTERPARTY_LEVEL_MAP[currentRisk.level]?.color + '20',
                  color: COUNTERPARTY_LEVEL_MAP[currentRisk.level]?.color
                }"
              >
                {{ currentRisk.levelName }}
              </NTag>
              <NTag
                :type="
                  currentRisk.status === 'resolved'
                    ? 'success'
                    : currentRisk.status === 'handling'
                      ? 'warning'
                      : 'error'
                "
              >
                {{ currentRisk.statusName }}
              </NTag>
            </div>
          </div>
          <NDescriptions label-placement="left" column="1" bordered size="small">
            <NDescriptionsItem label="发生日期">{{ formatDate(currentRisk.date) }}</NDescriptionsItem>
            <NDescriptionsItem label="风险描述">{{ currentRisk.description }}</NDescriptionsItem>
            <NDescriptionsItem label="处理结果">{{ currentRisk.handlingResult || '-' }}</NDescriptionsItem>
          </NDescriptions>
        </template>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="closeRiskDrawer">关闭</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-counterparty-tab {
  padding: 16px;
}

/* 顶部信息卡片 */
.info-grid {
  margin-bottom: 16px;
}

.info-card {
  height: 100%;
}

.info-header {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.info-avatar {
  width: 48px;
  height: 48px;
  background: #0088fe20;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgb(var(--primary-color));
}

.info-title h3 {
  margin: 0 0 8px 0;
  font-size: 16px;
  font-weight: 600;
}

.info-badges {
  display: flex;
  gap: 8px;
}

.info-detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}

/* 信用评分卡片 */
.credit-card {
  height: 100%;
}

.credit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.credit-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--text-2);
}

.credit-score {
  margin-bottom: 12px;
}

.score-number {
  font-size: 36px;
  font-weight: 700;
}

.score-label {
  font-size: 14px;
  color: var(--text-3);
}

/* 合作统计卡片 */
.stats-card {
  height: 100%;
}

.stats-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: var(--text-2);
  margin-bottom: 16px;
}

.stats-grid-inner {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.stat-item {
  text-align: center;
}

.stat-value {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
}

/* Tabs卡片 */
.tabs-card {
  border-radius: 8px;
}

/* 详情描述列表 */
.detail-descriptions {
  margin-top: 16px;
}

/* 资质证书 */
.qualification-alerts {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.alert-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 13px;
}

.alert-warning {
  background: #e6a23c20;
  color: #e6a23c;
}

.alert-danger {
  background: #f56c6c20;
  color: #f56c6c;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin: 20px 0 12px 0;
  padding-left: 8px;
  border-left: 3px solid rgb(var(--primary-color));
}

.subsection-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin: 24px 0 12px 0;
}

/* 营业执照 */
.license-section {
  margin-bottom: 16px;
}

.license-preview {
  display: flex;
  gap: 16px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.license-info {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.license-number {
  margin: 0;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

/* 资质证书列表 */
.qualification-list {
  margin-top: 16px;
}

.empty-list {
  padding: 24px 0;
}

.qualification-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}

.qualification-card {
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.qualification-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.qualification-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.qualification-detail {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.qualification-detail p {
  margin: 0;
  font-size: 12px;
  color: var(--text-2);
}

/* 历史合作 */
.coop-stats {
  margin-bottom: 16px;
}

.coop-stat-item {
  padding: 16px;
  background: var(--surface-bg-color);
  border-radius: 8px;
  text-align: center;
}

.coop-stat-value {
  display: block;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.coop-stat-label {
  font-size: 12px;
  color: var(--text-3);
}

/* 信用记录 */
.credit-overview {
  padding: 20px;
  background: var(--surface-bg-color);
  border-radius: 8px;
  margin-bottom: 16px;
}

.credit-score-display {
  display: flex;
  align-items: center;
  gap: 16px;
}

.current-score {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.score-num {
  font-size: 48px;
  font-weight: 700;
}

.score-unit {
  font-size: 18px;
  color: var(--text-3);
}

/* 合作评价 */
.evaluation-overview {
  padding: 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
  text-align: center;
  margin-bottom: 16px;
}

.satisfaction-stars {
  display: flex;
  justify-content: center;
  gap: 8px;
  margin-bottom: 12px;
}

.satisfaction-score {
  font-size: 36px;
  font-weight: 700;
  display: block;
}

.satisfaction-label {
  font-size: 14px;
  opacity: 0.8;
}

/* 操作栏 */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  padding: 0 4px;
}

/* 空提示 */
.empty-tip {
  margin: 60px 0;
}

/* 抽屉内风险详情 */
.risk-detail-header {
  margin-bottom: 20px;
}

.risk-detail-header h3 {
  margin: 0 0 12px 0;
  font-size: 18px;
  font-weight: 600;
}

.risk-badges {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
