<script setup lang="ts">
/**
 * Contract Post-Fulfill Management Tab Component
 *
 * Features:
 * 1. Acceptance Report - Auto-generate acceptance report template
 * 2. Settlement Summary - Final settlement amount, audit reconciliation
 * 3. Contract Evaluation - Satisfaction rating, multi-dimensional scoring
 * 4. Data Analysis - Execution statistics, cost-benefit analysis
 * 5. Ledger Management - Full contract data export
 * 6. Experience Summary - Best practices, lessons learned
 * 7. Renewal Reminder - Pre-expiry renewal reminder
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NModal,
  NProgress,
  NRate,
  NSpace,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  BulbOutline,
  CheckmarkCircleOutline,
  CloseCircleOutline,
  DocumentTextOutline,
  DownloadOutline,
  EyeOutline,
  StarOutline,
  TimeOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  acceptanceReport: null,
  settlement: null,
  evaluations: () => [],
  performanceAnalysis: null,
  experienceRecords: () => [],
  renewalReminder: null,
  editable: false
});

const emit = defineEmits<{
  (e: 'generateReport'): void;
  (e: 'submitSettlement', data: FinalSettlement): void;
  (e: 'audit', settlementId: string, status: AuditStatus, comment: string): void;
  (e: 'evaluate', data: Omit<SatisfactionEvaluation, 'id' | 'contractId' | 'createTime'>): void;
  (e: 'exportLedger', format: 'excel' | 'pdf' | 'csv'): void;
  (e: 'addExperience', data: Omit<ExperienceRecord, 'id' | 'contractId' | 'createTime'>): void;
  (e: 'deleteExperience', id: string): void;
  (e: 'toggleReminder', enabled: boolean): void;
  (e: 'renew', contractId: string): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

// ==================== Type Definitions ====================

/** Acceptance Result Type */
type AcceptanceResult = 'qualified' | 'unqualified' | 'pending';

/** Audit Status Type */
type AuditStatus = 'pending' | 'approved' | 'rejected';

/** Acceptance Report */
interface AcceptanceReport {
  id: string;
  contractId: string;
  reportNo: string;
  acceptanceDate: string;
  acceptanceResult: AcceptanceResult;
  conclusion?: string;
  signer: string;
  attachments?: Array<{ name: string; url: string }>;
}

/** Final Settlement */
interface FinalSettlement {
  id: string;
  contractId: string;
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  settlementDate: string;
  auditStatus: AuditStatus;
  auditComment?: string;
  auditRecords?: AuditRecord[];
}

/** Audit Record */
interface AuditRecord {
  id: string;
  auditor: string;
  auditTime: string;
  status: AuditStatus;
  comment?: string;
}

/** Satisfaction Evaluation */
interface SatisfactionEvaluation {
  id: string;
  contractId: string;
  evaluator: string;
  overallScore: number;
  qualityScore: number;
  deliveryScore: number;
  serviceScore: number;
  comment?: string;
  createTime: string;
}

/** Performance Analysis */
interface PerformanceAnalysis {
  plannedDuration: number;
  actualDuration: number;
  plannedCost: number;
  actualCost: number;
  profitMargin: number;
  qualityRating: string;
  deviationRate: number;
}

/** Experience Record */
interface ExperienceRecord {
  id: string;
  contractId: string;
  type: 'best_practice' | 'lesson_learned';
  title: string;
  content: string;
  impact: 'positive' | 'negative';
  createTime: string;
  creator: string;
}

/** Renewal Reminder */
interface RenewalReminder {
  id: string;
  contractId: string;
  expiryDate: string;
  reminderDays: number;
  status: 'pending' | 'renewed' | 'expired';
  isEnabled: boolean;
}

// ==================== Constants ====================

/** Acceptance Result Map */
const ACCEPTANCE_RESULT_MAP: Record<
  AcceptanceResult,
  { label: string; type: 'success' | 'error' | 'warning'; color: string }
> = {
  qualified: { label: 'Qualified', type: 'success', color: '#67c23a' },
  unqualified: { label: 'Unqualified', type: 'error', color: '#f56c6c' },
  pending: { label: 'Pending', type: 'warning', color: '#e6a23c' }
};

/** Audit Status Map */
const AUDIT_STATUS_MAP: Record<AuditStatus, { label: string; type: 'default' | 'success' | 'error' | 'warning' }> = {
  pending: { label: 'Pending Review', type: 'warning' },
  approved: { label: 'Approved', type: 'success' },
  rejected: { label: 'Rejected', type: 'error' }
};

/** Experience Type Map */
const EXPERIENCE_TYPE_MAP = {
  best_practice: { label: 'Best Practice', color: '#67c23a', icon: 'checkmark' },
  lesson_learned: { label: 'Lesson Learned', color: '#f56c6c', icon: 'close' }
};

/** Renewal Status Map */
const RENEWAL_STATUS_MAP: Record<
  RenewanceReminder['status'],
  { label: string; type: 'default' | 'success' | 'error' | 'warning' }
> = {
  pending: { label: 'Awaiting Renewal', type: 'warning' },
  renewed: { label: 'Renewed', type: 'success' },
  expired: { label: 'Expired', type: 'error' }
};

// ==================== Props & Emits ====================

interface Props {
  /** Contract ID */
  contractId: string;
  /** Acceptance Report Data */
  acceptanceReport?: AcceptanceReport | null;
  /** Settlement Data */
  settlement?: FinalSettlement | null;
  /** Evaluation List */
  evaluations?: SatisfactionEvaluation[];
  /** Performance Analysis Data */
  performanceAnalysis?: PerformanceAnalysis | null;
  /** Experience Records */
  experienceRecords?: ExperienceRecord[];
  /** Renewal Reminder Data */
  renewalReminder?: RenewalReminder | null;
  /** Is Editable */
  editable?: boolean;
}

// ==================== Reactive Data ====================

const message = useMessage();

/** Active Tab */
const activeTab = ref<string>('acceptance');

/** Drawer States */
const reportDrawerVisible = ref(false);
const evaluationDrawerVisible = ref(false);
const experienceDrawerVisible = ref(false);
const experienceType = ref<'best_practice' | 'lesson_learned'>('best_practice');

/** Evaluation Form */
const evaluationFormRef = ref();
const evaluationForm = reactive({
  overallScore: 5,
  qualityScore: 5,
  deliveryScore: 5,
  serviceScore: 5,
  comment: ''
});

/** Experience Form */
const experienceFormRef = ref();
const experienceForm = reactive({
  type: 'best_practice' as 'best_practice' | 'lesson_learned',
  title: '',
  content: '',
  impact: 'positive' as 'positive' | 'negative'
});

/** Evaluation Rules */
const evaluationRules = {
  overallScore: [
    { required: true, type: 'number', min: 1, message: 'Please rate overall satisfaction', trigger: 'blur' }
  ]
};

// ==================== Computed Properties ====================

/** Summary Statistics */
const summaryStats = computed(() => {
  const acceptanceResult = props.acceptanceReport?.acceptanceResult || 'pending';
  const auditStatus = props.settlement?.auditStatus || 'pending';
  const avgScore =
    props.evaluations.length > 0
      ? props.evaluations.reduce((sum, e) => sum + e.overallScore, 0) / props.evaluations.length
      : 0;
  const renewalStatus = props.renewalReminder?.status || 'pending';

  return {
    acceptanceResult,
    auditStatus,
    avgScore: Math.round(avgScore * 10) / 10,
    renewalStatus
  };
});

/** Settlement Summary */
const settlementSummary = computed(() => {
  if (!props.settlement) {
    return { totalAmount: 0, paidAmount: 0, pendingAmount: 0, paymentRate: 0 };
  }
  const paymentRate =
    props.settlement.totalAmount > 0
      ? Math.round((props.settlement.paidAmount / props.settlement.totalAmount) * 100)
      : 0;
  return {
    totalAmount: props.settlement.totalAmount,
    paidAmount: props.settlement.paidAmount,
    pendingAmount: props.settlement.pendingAmount,
    paymentRate
  };
});

/** Performance Summary */
const performanceSummary = computed(() => {
  if (!props.performanceAnalysis) {
    return { durationDeviation: 0, costDeviation: 0, overallHealth: 0 };
  }
  const durationDeviation =
    props.performanceAnalysis.plannedDuration > 0
      ? Math.round(
          ((props.performanceAnalysis.actualDuration - props.performanceAnalysis.plannedDuration) /
            props.performanceAnalysis.plannedDuration) *
            100
        )
      : 0;
  const costDeviation =
    props.performanceAnalysis.plannedCost > 0
      ? Math.round(
          ((props.performanceAnalysis.actualCost - props.performanceAnalysis.plannedCost) /
            props.performanceAnalysis.plannedCost) *
            100
        )
      : 0;
  const overallHealth = 100 - Math.abs(durationDeviation) - Math.abs(costDeviation);

  return {
    durationDeviation,
    costDeviation,
    overallHealth: Math.max(0, Math.min(100, overallHealth))
  };
});

/** Experience Statistics */
const experienceStats = computed(() => {
  const bestPractices = props.experienceRecords.filter(r => r.type === 'best_practice').length;
  const lessonsLearned = props.experienceRecords.filter(r => r.type === 'lesson_learned').length;
  return { bestPractices, lessonsLearned, total: props.experienceRecords.length };
});

/** Days Until Expiry */
const daysUntilExpiry = computed(() => {
  if (!props.renewalReminder) return null;
  const expiry = new Date(props.renewalReminder.expiryDate);
  const now = new Date();
  const diff = expiry.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
});

// ==================== Table Columns ====================

/** Evaluation Table Columns */
const evaluationColumns = computed<DataTableColumns<SatisfactionEvaluation>>(() => [
  {
    title: 'Evaluator',
    key: 'evaluator',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Overall Score',
    key: 'overallScore',
    width: 150,
    render(row) {
      return h(NRate, {
        value: row.overallScore,
        readonly: true,
        size: 'small'
      });
    }
  },
  {
    title: 'Quality',
    key: 'qualityScore',
    width: 80,
    align: 'center',
    render(row) {
      return h(NTag, { type: 'info', size: 'small', round: true }, { default: () => row.qualityScore });
    }
  },
  {
    title: 'Delivery',
    key: 'deliveryScore',
    width: 80,
    align: 'center',
    render(row) {
      return h(NTag, { type: 'info', size: 'small', round: true }, { default: () => row.deliveryScore });
    }
  },
  {
    title: 'Service',
    key: 'serviceScore',
    width: 80,
    align: 'center',
    render(row) {
      return h(NTag, { type: 'info', size: 'small', round: true }, { default: () => row.serviceScore });
    }
  },
  {
    title: 'Comment',
    key: 'comment',
    ellipsis: { tooltip: true },
    render(row) {
      return row.comment || '-';
    }
  },
  {
    title: 'Date',
    key: 'createTime',
    width: 140,
    render(row) {
      return row.createTime.substring(0, 10);
    }
  }
]);

/** Audit Records Columns */
const auditRecordColumns = computed<DataTableColumns<AuditRecord>>(() => [
  {
    title: 'Auditor',
    key: 'auditor',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Audit Time',
    key: 'auditTime',
    width: 160,
    render(row) {
      return row.auditTime.substring(0, 16);
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 120,
    align: 'center',
    render(row) {
      const info = AUDIT_STATUS_MAP[row.status];
      return h(NTag, { type: info.type, size: 'small', round: true }, { default: () => info.label });
    }
  },
  {
    title: 'Comment',
    key: 'comment',
    ellipsis: { tooltip: true },
    render(row) {
      return row.comment || '-';
    }
  }
]);

/** Experience Columns */
const experienceColumns = computed<DataTableColumns<ExperienceRecord>>(() => [
  {
    title: 'Type',
    key: 'type',
    width: 130,
    render(row) {
      const info = EXPERIENCE_TYPE_MAP[row.type];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          color: { color: `${info.color}20`, textColor: info.color }
        },
        { default: () => info.label }
      );
    }
  },
  {
    title: 'Title',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Content',
    key: 'content',
    ellipsis: { tooltip: true }
  },
  {
    title: 'Creator',
    key: 'creator',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Date',
    key: 'createTime',
    width: 120,
    render(row) {
      return row.createTime.substring(0, 10);
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                text: true,
                type: 'error',
                onClick: () => handleDeleteExperience(row.id)
              },
              {
                default: () => 'Delete',
                icon: () => h(NIcon, { component: TrashOutline, size: 14 })
              }
            )
          ]
        }
      );
    }
  }
]);

// ==================== Methods ====================

/** Generate Acceptance Report */
function handleGenerateReport() {
  emit('generateReport');
  message.success('Report generation started');
}

/** View Report Details */
function handleViewReport() {
  reportDrawerVisible.value = true;
}

/** Open Evaluation Form */
function openEvaluationDrawer() {
  evaluationForm.overallScore = 5;
  evaluationForm.qualityScore = 5;
  evaluationForm.deliveryScore = 5;
  evaluationForm.serviceScore = 5;
  evaluationForm.comment = '';
  evaluationDrawerVisible.value = true;
}

/** Submit Evaluation */
function handleSubmitEvaluation() {
  evaluationFormRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('Please complete all required fields');
      return;
    }
    emit('evaluate', { ...evaluationForm });
    evaluationDrawerVisible.value = false;
    message.success('Evaluation submitted successfully');
  });
}

/** Open Experience Form */
function openExperienceDrawer(type: 'best_practice' | 'lesson_learned') {
  experienceType.value = type;
  experienceForm.type = type;
  experienceForm.title = '';
  experienceForm.content = '';
  experienceForm.impact = type === 'best_practice' ? 'positive' : 'negative';
  experienceDrawerVisible.value = true;
}

/** Submit Experience */
function handleSubmitExperience() {
  experienceFormRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('Please complete all required fields');
      return;
    }
    emit('addExperience', { ...experienceForm });
    experienceDrawerVisible.value = false;
    message.success('Experience record added successfully');
  });
}

/** Delete Experience */
function handleDeleteExperience(id: string) {
  emit('deleteExperience', id);
  message.success('Experience record deleted');
}

/** Export Ledger */
function handleExportLedger(format: 'excel' | 'pdf' | 'csv') {
  emit('exportLedger', format);
  message.success(`Exporting ledger as ${format.toUpperCase()}...`);
}

/** Toggle Reminder */
function handleToggleReminder(enabled: boolean) {
  emit('toggleReminder', enabled);
  message.success(`Reminder ${enabled ? 'enabled' : 'disabled'}`);
}

/** Handle Renewal */
function handleRenew() {
  emit('renew', props.contractId);
  message.success('Renewal process initiated');
}

/** Calculate Days Until Expiry Text */
function getExpiryText(): string {
  if (daysUntilExpiry.value === null) return '';
  if (daysUntilExpiry.value < 0) return `Expired ${Math.abs(daysUntilExpiry.value)} days ago`;
  if (daysUntilExpiry.value === 0) return 'Expires today';
  if (daysUntilExpiry.value <= 30) return `Expires in ${daysUntilExpiry.value} days`;
  return `Expires in ${daysUntilExpiry.value} days`;
}

/** Get Expiry Alert Type */
function getExpiryAlertType(): 'warning' | 'error' | 'info' {
  if (daysUntilExpiry.value === null) return 'info';
  if (daysUntilExpiry.value < 0) return 'error';
  if (daysUntilExpiry.value <= 30) return 'warning';
  return 'info';
}
</script>

<template>
  <div class="contract-post-fulfill-tab">
    <!-- Summary Cards -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card">
          <NStatistic label="Acceptance Result">
            <template #default>
              <NSpace align="center" :size="8">
                <NIcon
                  :component="
                    summaryStats.acceptanceResult === 'qualified'
                      ? CheckmarkCircleOutline
                      : summaryStats.acceptanceResult === 'unqualified'
                        ? CloseCircleOutline
                        : TimeOutline
                  "
                  :size="20"
                  :style="{ color: ACCEPTANCE_RESULT_MAP[summaryStats.acceptanceResult].color }"
                  aria-hidden="true"
                />
                <NText :style="{ color: ACCEPTANCE_RESULT_MAP[summaryStats.acceptanceResult].color }">
                  {{ ACCEPTANCE_RESULT_MAP[summaryStats.acceptanceResult].label }}
                </NText>
              </NSpace>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card">
          <NStatistic label="Settlement Status">
            <template #default>
              <NSpace align="center" :size="8">
                <NTag :type="AUDIT_STATUS_MAP[summaryStats.auditStatus].type" size="small" round>
                  {{ AUDIT_STATUS_MAP[summaryStats.auditStatus].label }}
                </NTag>
                <NText depth="3">{{ settlementSummary.paymentRate }}% Paid</NText>
              </NSpace>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card">
          <NStatistic label="Avg. Satisfaction">
            <template #default>
              <NSpace align="center" :size="8">
                <NRate :value="summaryStats.avgScore" readonly size="small" />
                <NText>({{ summaryStats.evaluations?.length || 0 }})</NText>
              </NSpace>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card">
          <NStatistic label="Renewal Status">
            <template #default>
              <NSpace align="center" :size="8">
                <NTag :type="RENEWAL_STATUS_MAP[summaryStats.renewalStatus].type" size="small" round>
                  {{ RENEWAL_STATUS_MAP[summaryStats.renewalStatus].label }}
                </NTag>
                <NText v-if="daysUntilExpiry !== null" depth="3" :style="{ fontSize: '12px' }">
                  {{ getExpiryText() }}
                </NText>
              </NSpace>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Renewal Alert -->
    <NAlert
      v-if="renewalReminder && daysUntilExpiry !== null && daysUntilExpiry <= 60"
      :type="getExpiryAlertType()"
      :bordered="false"
      style="margin-top: 16px"
    >
      <template v-if="daysUntilExpiry <= 30" #icon>
        <NIcon :component="TimeOutline" :size="20" aria-hidden="true" />
      </template>
      <template #header>Renewal Reminder</template>
      {{ getExpiryText() }}
      <template v-if="editable">
        <NButton
          v-if="!renewalReminder.isEnabled"
          type="primary"
          size="small"
          style="margin-left: 16px"
          @click="handleToggleReminder(true)"
        >
          Enable Reminder
        </NButton>
        <NButton v-else type="warning" size="small" style="margin-left: 16px" @click="handleRenew">Renew Now</NButton>
      </template>
    </NAlert>

    <!-- Tabs Content -->
    <NCard :bordered="false" style="margin-top: 16px">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- Acceptance Report Tab -->
        <NTabPane name="acceptance" tab="Acceptance Report">
          <div class="tab-content">
            <div class="content-header">
              <NText depth="3">Acceptance Report Management</NText>
              <NButton v-if="editable" type="primary" @click="handleGenerateReport">
                <template #icon>
                  <NIcon :component="DocumentTextOutline" aria-hidden="true" />
                </template>
                Generate Report
              </NButton>
            </div>

            <NEmpty v-if="!acceptanceReport" description="No acceptance report generated yet">
              <template #extra>
                <NButton type="primary" @click="handleGenerateReport">Generate First Report</NButton>
              </template>
            </NEmpty>

            <div v-else class="report-container">
              <NDescriptions :column="2" label-placement="left" bordered size="small">
                <NDescriptionsItem label="Report No.">
                  {{ acceptanceReport.reportNo }}
                </NDescriptionsItem>
                <NDescriptionsItem label="Acceptance Date">
                  {{ acceptanceReport.acceptanceDate }}
                </NDescriptionsItem>
                <NDescriptionsItem label="Result">
                  <NTag :type="ACCEPTANCE_RESULT_MAP[acceptanceReport.acceptanceResult].type" round>
                    {{ ACCEPTANCE_RESULT_MAP[acceptanceReport.acceptanceResult].label }}
                  </NTag>
                </NDescriptionsItem>
                <NDescriptionsItem label="Signer">
                  {{ acceptanceReport.signer }}
                </NDescriptionsItem>
                <NDescriptionsItem label="Conclusion" :span="2">
                  {{ acceptanceReport.conclusion || '-' }}
                </NDescriptionsItem>
              </NDescriptions>

              <NDivider />
              <NText depth="3" style="margin-bottom: 12px; display: block">Attachments</NText>
              <NSpace v-if="acceptanceReport.attachments?.length">
                <NTag v-for="att in acceptanceReport.attachments" :key="att.url" closable>
                  {{ att.name }}
                </NTag>
              </NSpace>
              <NEmpty v-else description="No attachments" size="small" />

              <div class="report-actions">
                <NButton @click="handleViewReport">
                  <template #icon>
                    <NIcon :component="EyeOutline" aria-hidden="true" />
                  </template>
                  View Full Report
                </NButton>
              </div>
            </div>
          </div>
        </NTabPane>

        <!-- Settlement Summary Tab -->
        <NTabPane name="settlement" tab="Settlement Summary">
          <div class="tab-content">
            <div class="content-header">
              <NText depth="3">Final Settlement & Audit</NText>
            </div>

            <NEmpty v-if="!settlement" description="No settlement data available">
              <template #extra>
                <NText depth="3">Settlement will be available after contract execution</NText>
              </template>
            </NEmpty>

            <div v-else class="settlement-container">
              <NGrid :cols="3" :x-gap="16" :y-gap="16" style="margin-bottom: 16px">
                <NGi>
                  <NCard size="small" class="settlement-card">
                    <NStatistic label="Total Amount">
                      <template #prefix>¥</template>
                      {{ formatNumber(settlement.totalAmount) }}
                    </NStatistic>
                  </NCard>
                </NGi>
                <NGi>
                  <NCard size="small" class="settlement-card settlement-card--paid">
                    <NStatistic label="Paid Amount">
                      <template #prefix>¥</template>
                      {{ formatNumber(settlement.paidAmount) }}
                    </NStatistic>
                  </NCard>
                </NGi>
                <NGi>
                  <NCard size="small" class="settlement-card settlement-card--pending">
                    <NStatistic label="Pending Amount">
                      <template #prefix>¥</template>
                      {{ formatNumber(settlement.pendingAmount) }}
                    </NStatistic>
                  </NCard>
                </NGi>
              </NGrid>

              <NProgress
                type="line"
                :percentage="settlementSummary.paymentRate"
                :height="24"
                :border-radius="4"
                :fill-border-radius="4"
                status="success"
                :show-indicator="true"
              >
                <template #default>Payment Progress: {{ settlementSummary.paymentRate }}%</template>
              </NProgress>

              <NDivider />

              <div class="audit-section">
                <NText depth="3" style="margin-bottom: 12px; display: block">Audit Records</NText>
                <NDataTable
                  :columns="auditRecordColumns"
                  :data="settlement.auditRecords || []"
                  :pagination="false"
                  size="small"
                  striped
                />
                <NEmpty v-if="!settlement.auditRecords?.length" description="No audit records" size="small" />
              </div>

              <NAlert v-if="settlement.auditComment" type="info" :bordered="false" style="margin-top: 16px">
                Latest Audit Comment: {{ settlement.auditComment }}
              </NAlert>
            </div>
          </div>
        </NTabPane>

        <!-- Contract Evaluation Tab -->
        <NTabPane name="evaluation" tab="Contract Evaluation">
          <div class="tab-content">
            <div class="content-header">
              <NText depth="3">Satisfaction Evaluation</NText>
              <NButton v-if="editable" type="primary" @click="openEvaluationDrawer">
                <template #icon>
                  <NIcon :component="StarOutline" aria-hidden="true" />
                </template>
                Add Evaluation
              </NButton>
            </div>

            <NEmpty v-if="!evaluations.length" description="No evaluations yet">
              <template #extra>
                <NButton type="primary" @click="openEvaluationDrawer">Add First Evaluation</NButton>
              </template>
            </NEmpty>

            <div v-else class="evaluation-container">
              <NDataTable
                :columns="evaluationColumns"
                :data="evaluations"
                :pagination="{ pageSize: 5 }"
                size="small"
                striped
              />
            </div>
          </div>
        </NTabPane>

        <!-- Data Analysis Tab -->
        <NTabPane name="analysis" tab="Data Analysis">
          <div class="tab-content">
            <div class="content-header">
              <NText depth="3">Performance Analysis & Statistics</NText>
            </div>

            <NEmpty v-if="!performanceAnalysis" description="No analysis data available">
              <template #extra>
                <NText depth="3">Analysis will be available after contract execution</NText>
              </template>
            </NEmpty>

            <div v-else class="analysis-container">
              <NGrid :cols="2" :x-gap="24" :y-gap="16">
                <NGi>
                  <NCard title="Duration Analysis" :bordered="false">
                    <NGrid :cols="2" :x-gap="16">
                      <NGi>
                        <NStatistic label="Planned Duration">
                          <template #suffix>days</template>
                          {{ performanceAnalysis.plannedDuration }}
                        </NStatistic>
                      </NGi>
                      <NGi>
                        <NStatistic label="Actual Duration">
                          <template #suffix>days</template>
                          {{ performanceAnalysis.actualDuration }}
                        </NStatistic>
                      </NGi>
                    </NGrid>
                    <NProgress
                      type="line"
                      :percentage="
                        Math.min(100, (performanceAnalysis.actualDuration / performanceAnalysis.plannedDuration) * 100)
                      "
                      :height="16"
                      status="success"
                      style="margin-top: 16px"
                    />
                    <NText depth="3" style="margin-top: 8px; display: block">
                      Deviation: {{ performanceSummary.durationDeviation >= 0 ? '+' : ''
                      }}{{ performanceSummary.durationDeviation }}%
                    </NText>
                  </NCard>
                </NGi>

                <NGi>
                  <NCard title="Cost Analysis" :bordered="false">
                    <NGrid :cols="2" :x-gap="16">
                      <NGi>
                        <NStatistic label="Planned Cost">
                          <template #prefix>¥</template>
                          {{ formatNumber(performanceAnalysis.plannedCost) }}
                        </NStatistic>
                      </NGi>
                      <NGi>
                        <NStatistic label="Actual Cost">
                          <template #prefix>¥</template>
                          {{ formatNumber(performanceAnalysis.actualCost) }}
                        </NStatistic>
                      </NGi>
                    </NGrid>
                    <NProgress
                      type="line"
                      :percentage="
                        Math.min(100, (performanceAnalysis.actualCost / performanceAnalysis.plannedCost) * 100)
                      "
                      :height="16"
                      :status="performanceSummary.costDeviation <= 0 ? 'success' : 'warning'"
                      style="margin-top: 16px"
                    />
                    <NText depth="3" style="margin-top: 8px; display: block">
                      Deviation: {{ performanceSummary.costDeviation >= 0 ? '+' : ''
                      }}{{ performanceSummary.costDeviation }}%
                    </NText>
                  </NCard>
                </NGi>

                <NGi>
                  <NCard title="Profit Margin" :bordered="false">
                    <NStatistic :value="performanceAnalysis.profitMargin" :precision="2" suffix="%">
                      <template #label>Net Profit Margin</template>
                    </NStatistic>
                    <NProgress
                      type="line"
                      :percentage="Math.min(100, performanceAnalysis.profitMargin)"
                      :height="16"
                      status="success"
                      style="margin-top: 16px"
                    />
                  </NCard>
                </NGi>

                <NGi>
                  <NCard title="Overall Health Score" :bordered="false">
                    <NStatistic :value="performanceSummary.overallHealth" suffix="%">
                      <template #label>Contract Health Index</template>
                    </NStatistic>
                    <NProgress
                      type="line"
                      :percentage="performanceSummary.overallHealth"
                      :height="16"
                      :status="
                        performanceSummary.overallHealth >= 80
                          ? 'success'
                          : performanceSummary.overallHealth >= 60
                            ? 'warning'
                            : 'error'
                      "
                      style="margin-top: 16px"
                    />
                  </NCard>
                </NGi>
              </NGrid>

              <NCard title="Quality Rating" :bordered="false" style="margin-top: 16px">
                <NSpace align="center" :size="16">
                  <NRate :value="parseInt(performanceAnalysis.qualityRating)" readonly />
                  <NText>{{ performanceAnalysis.qualityRating }}/5 Quality Rating</NText>
                </NSpace>
              </NCard>
            </div>
          </div>
        </NTabPane>

        <!-- Ledger Management Tab -->
        <NTabPane name="ledger" tab="Ledger Export">
          <div class="tab-content">
            <div class="content-header">
              <NText depth="3">Contract Ledger Export</NText>
              <NSpace>
                <NButton @click="handleExportLedger('excel')">
                  <template #icon>
                    <NIcon :component="DownloadOutline" aria-hidden="true" />
                  </template>
                  Export Excel
                </NButton>
                <NButton @click="handleExportLedger('pdf')">
                  <template #icon>
                    <NIcon :component="DownloadOutline" aria-hidden="true" />
                  </template>
                  Export PDF
                </NButton>
                <NButton @click="handleExportLedger('csv')">
                  <template #icon>
                    <NIcon :component="DownloadOutline" aria-hidden="true" />
                  </template>
                  Export CSV
                </NButton>
              </NSpace>
            </div>

            <NCard title="Data Summary" :bordered="false" style="margin-top: 16px">
              <NDescriptions :column="3" label-placement="left" bordered size="small">
                <NDescriptionsItem label="Contract ID">{{ contractId }}</NDescriptionsItem>
                <NDescriptionsItem label="Acceptance Status">
                  {{ acceptanceReport ? ACCEPTANCE_RESULT_MAP[acceptanceReport.acceptanceResult].label : 'N/A' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="Settlement Status">
                  {{ settlement ? AUDIT_STATUS_MAP[settlement.auditStatus].label : 'N/A' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="Total Amount">
                  ¥{{ formatNumber(settlement?.totalAmount || 0) }}
                </NDescriptionsItem>
                <NDescriptionsItem label="Evaluation Count">{{ evaluations.length }}</NDescriptionsItem>
                <NDescriptionsItem label="Experience Records">{{ experienceRecords.length }}</NDescriptionsItem>
              </NDescriptions>
            </NCard>

            <NAlert type="info" :bordered="false" style="margin-top: 16px">
              The ledger export includes all contract data: basic info, change records, settlement details, evaluations,
              and performance analysis.
            </NAlert>
          </div>
        </NTabPane>

        <!-- Experience Summary Tab -->
        <NTabPane name="experience" tab="Experience Summary">
          <div class="tab-content">
            <div class="content-header">
              <NSpace>
                <NText depth="3">Best Practices & Lessons Learned</NText>
                <NTag type="success" size="small">{{ experienceStats.bestPractices }} Best Practices</NTag>
                <NTag type="error" size="small">{{ experienceStats.lessonsLearned }} Lessons</NTag>
              </NSpace>
              <NSpace v-if="editable">
                <NButton type="success" @click="openExperienceDrawer('best_practice')">
                  <template #icon>
                    <NIcon :component="BulbOutline" aria-hidden="true" />
                  </template>
                  Add Best Practice
                </NButton>
                <NButton type="warning" @click="openExperienceDrawer('lesson_learned')">
                  <template #icon>
                    <NIcon :component="BulbOutline" aria-hidden="true" />
                  </template>
                  Add Lesson Learned
                </NButton>
              </NSpace>
            </div>

            <NEmpty v-if="!experienceRecords.length" description="No experience records yet">
              <template #extra>
                <NSpace>
                  <NButton type="success" @click="openExperienceDrawer('best_practice')">Add Best Practice</NButton>
                  <NButton type="warning" @click="openExperienceDrawer('lesson_learned')">Add Lesson Learned</NButton>
                </NSpace>
              </template>
            </NEmpty>

            <div v-else class="experience-container">
              <NDataTable
                :columns="experienceColumns"
                :data="experienceRecords"
                :pagination="{ pageSize: 10 }"
                size="small"
                striped
              />
            </div>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- Evaluation Drawer -->
    <NDrawer v-model:show="evaluationDrawerVisible" :width="480">
      <NDrawerContent title="Add Evaluation" closable>
        <NForm ref="evaluationFormRef" :model="evaluationForm" :rules="evaluationRules" label-placement="top">
          <NFormItem label="Overall Satisfaction" path="overallScore">
            <NRate v-model:value="evaluationForm.overallScore" />
          </NFormItem>

          <NFormItem label="Quality Score">
            <NRate v-model:value="evaluationForm.qualityScore" />
          </NFormItem>

          <NFormItem label="Delivery Score">
            <NRate v-model:value="evaluationForm.deliveryScore" />
          </NFormItem>

          <NFormItem label="Service Score">
            <NRate v-model:value="evaluationForm.serviceScore" />
          </NFormItem>

          <NFormItem label="Comments">
            <NInput
              v-model:value="evaluationForm.comment"
              type="textarea"
              placeholder="Please enter your comments"
              :rows="4"
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="evaluationDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmitEvaluation">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Experience Drawer -->
    <NDrawer v-model:show="experienceDrawerVisible" :width="560">
      <NDrawerContent :title="experienceType === 'best_practice' ? 'Add Best Practice' : 'Add Lesson Learned'" closable>
        <NForm
          ref="experienceFormRef"
          :model="experienceForm"
          :rules="{
            title: [{ required: true, message: 'Please enter title', trigger: 'blur' }],
            content: [{ required: true, message: 'Please enter content', trigger: 'blur' }]
          }"
          label-placement="top"
        >
          <NFormItem label="Title" path="title">
            <NInput v-model:value="experienceForm.title" placeholder="Please enter title" maxlength="100" show-count />
          </NFormItem>

          <NFormItem label="Content" path="content">
            <NInput
              v-model:value="experienceForm.content"
              type="textarea"
              placeholder="Please describe in detail"
              :rows="6"
              maxlength="2000"
              show-count
            />
          </NFormItem>

          <NFormItem label="Impact">
            <NSpace>
              <NTag :type="experienceForm.impact === 'positive' ? 'success' : 'error'" round>
                {{ experienceForm.impact === 'positive' ? 'Positive Impact' : 'Negative Impact' }}
              </NTag>
            </NSpace>
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="experienceDrawerVisible = false">Cancel</NButton>
            <NButton type="primary" @click="handleSubmitExperience">Submit</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-post-fulfill-tab {
  padding: 16px;
}

/* Stats Grid */
.stats-grid {
  margin-bottom: 0;
}

.stat-card {
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

/* Tab Content */
.tab-content {
  padding: 16px 0;
}

.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

/* Report Container */
.report-container {
  padding: 8px 0;
}

.report-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

/* Settlement Cards */
.settlement-card {
  text-align: center;
}

.settlement-card--paid {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

.settlement-card--pending {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

.audit-section {
  margin-top: 16px;
}

/* Evaluation Container */
.evaluation-container {
  padding: 8px 0;
}

/* Analysis Container */
.analysis-container {
  padding: 8px 0;
}

/* Experience Container */
.experience-container {
  padding: 8px 0;
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 22px;
  font-weight: 600;
}

:deep(.n-descriptions-table) {
  margin-top: 8px;
}

:deep(.n-tabs-tab) {
  padding: 12px 16px;
}
</style>
