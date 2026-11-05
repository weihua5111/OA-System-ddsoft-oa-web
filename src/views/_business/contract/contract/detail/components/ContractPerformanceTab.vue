<script setup lang="ts">
/**
 * Contract Performance Management Tab Component
 *
 * Features:
 * 1. Performance Plan - Milestone management
 * 2. Performance Progress - Gantt chart, progress percentage
 * 3. Performance Records - Detailed timeline of each performance action
 * 4. Performance Evaluation - Multi-dimensional scoring, evaluation history
 * 5. Performance Monitoring - Alerts, overdue reminders, trend analysis
 * 6. Warranty Management - Warranty period, expiry reminders
 * 7. Acceptance Management - Acceptance criteria, applications, results
 * 8. KPI Achievement - Visual charts
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NBadge,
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
  NModal,
  NProgress,
  NRate,
  NSpace,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AddOutline,
  AlertCircleOutline,
  CheckmarkCircleOutline,
  TimeOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';

// ==================== Type Definitions ====================

/** Milestone Status */
type MilestoneStatus = 'pending' | 'in_progress' | 'completed' | 'overdue';

/** Performance Record Type */
type RecordType = 'progress' | 'evaluation' | 'issue' | 'milestone';

/** Evaluation Dimension */
interface EvaluationScore {
  dimension: string;
  score: number;
  maxScore: number;
}

/** Milestone */
interface Milestone {
  id: string;
  name: string;
  planDate: string;
  actualDate?: string;
  status: MilestoneStatus;
  progress: number;
  description?: string;
  weight?: number;
}

/** Performance Record */
interface PerformanceRecord {
  id: string;
  content: string;
  operator: string;
  operateTime: string;
  type: RecordType;
  milestoneId?: string;
}

/** Evaluation Record */
interface EvaluationRecord {
  id: string;
  evaluator: string;
  evaluateTime: string;
  totalScore: number;
  maxScore: number;
  dimensions: EvaluationScore[];
  comment?: string;
}

/** Acceptance Item */
interface AcceptanceItem {
  id: string;
  name: string;
  standard: string;
  status: 'pending' | 'passed' | 'failed' | 'not_applicable';
  result?: string;
  checkTime?: string;
}

/** Warranty Info */
interface WarrantyInfo {
  startDate: string;
  endDate: string;
  isExpired: boolean;
  daysRemaining: number;
  reminderLevel: 'normal' | 'warning' | 'critical';
}

/** KPI Data */
interface KpiData {
  label: string;
  value: number;
  target: number;
  unit: string;
}

/** Performance Stats */
interface PerformanceStats {
  totalMilestones: number;
  completedMilestones: number;
  overdueMilestones: number;
  inProgressMilestones: number;
  avgProgress: number;
  qualityScore: number;
}

const props = withDefaults(defineProps<Props>(), {
  milestones: () => [],
  records: () => [],
  evaluations: () => [],
  acceptances: () => [],
  kpis: () => [],
  editable: false,
  stats: () => ({
    totalMilestones: 0,
    completedMilestones: 0,
    overdueMilestones: 0,
    inProgressMilestones: 0,
    avgProgress: 0,
    qualityScore: 0
  })
});

const emit = defineEmits<{
  (e: 'addMilestone'): void;
  (e: 'viewMilestone', milestone: Milestone): void;
  (e: 'addRecord', data: { content: string; type: RecordType }): void;
  (e: 'evaluate'): void;
  (e: 'applyAcceptance'): void;
  (e: 'extendWarranty'): void;
}>();

// ==================== Constants ====================

/** Milestone Status Map */
const MILESTONE_STATUS_MAP: Record<MilestoneStatus, { label: string; color: string; bgColor: string }> = {
  pending: { label: 'Pending', color: '#909399', bgColor: 'rgba(144, 147, 153, 0.1)' },
  in_progress: { label: 'In Progress', color: '#0088fe', bgColor: 'rgba(0, 136, 254, 0.1)' },
  completed: { label: 'Completed', color: '#67c23a', bgColor: 'rgba(103, 194, 58, 0.1)' },
  overdue: { label: 'Overdue', color: '#f56c6c', bgColor: 'rgba(245, 108, 108, 0.1)' }
};

/** Record Type Map */
const RECORD_TYPE_MAP: Record<RecordType, { label: string; color: string }> = {
  progress: { label: 'Progress', color: '#0088fe' },
  evaluation: { label: 'Evaluation', color: '#e6a23c' },
  issue: { label: 'Issue', color: '#f56c6c' },
  milestone: { label: 'Milestone', color: '#67c23a' }
};

/** Acceptance Status Map */
const ACCEPTANCE_STATUS_MAP: Record<
  AcceptanceItem['status'],
  { label: string; type: 'default' | 'success' | 'error' | 'warning' }
> = {
  pending: { label: 'Pending', type: 'warning' },
  passed: { label: 'Passed', type: 'success' },
  failed: { label: 'Failed', type: 'error' },
  not_applicable: { label: 'N/A', type: 'default' }
};

// ==================== Props & Emits ====================

interface Props {
  /** Contract ID */
  contractId: string;
  /** Milestones data */
  milestones?: Milestone[];
  /** Performance records */
  records?: PerformanceRecord[];
  /** Evaluation records */
  evaluations?: EvaluationRecord[];
  /** Acceptance items */
  acceptances?: AcceptanceItem[];
  /** Warranty info */
  warranty?: WarrantyInfo;
  /** KPI data */
  kpis?: KpiData[];
  /** Performance statistics */
  stats?: PerformanceStats;
  /** Is editable */
  editable?: boolean;
}

// ==================== Reactive Data ====================

const message = useMessage();
const activeTab = ref('gantt');
const showEvaluationModal = ref(false);
const showAcceptanceModal = ref(false);

// ==================== Computed Properties ====================

/** Timeline range for Gantt chart */
const timelineRange = computed(() => {
  if (props.milestones.length === 0) {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 6, 0);
    return { start, end };
  }

  const dates = props.milestones.map(m => new Date(m.planDate));
  const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
  const maxDate = new Date(Math.max(...dates.map(d => d.getTime())));

  minDate.setDate(minDate.getDate() - 7);
  maxDate.setDate(maxDate.getDate() + 30);

  return { start: minDate, end: maxDate };
});

/** Total days in timeline */
const totalDays = computed(() => {
  const diff = timelineRange.value.end.getTime() - timelineRange.value.start.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
});

/** Gantt chart milestones with position */
const ganttMilestones = computed(() => {
  return props.milestones.map(m => {
    const planDate = new Date(m.planDate);
    const startOffset = Math.max(
      0,
      Math.floor((planDate.getTime() - timelineRange.value.start.getTime()) / (1000 * 60 * 60 * 24))
    );
    const duration = 14;
    const left = (startOffset / totalDays.value) * 100;
    const width = (duration / totalDays.value) * 100;

    return {
      ...m,
      left: `${left}%`,
      width: `${width}%`
    };
  });
});

/** Current month labels for timeline */
const monthLabels = computed(() => {
  const labels: { label: string; position: number }[] = [];
  const current = new Date(timelineRange.value.start);
  current.setDate(1);

  while (current <= timelineRange.value.end) {
    const offset = Math.max(0, (current.getTime() - timelineRange.value.start.getTime()) / (1000 * 60 * 60 * 24));
    const position = (offset / totalDays.value) * 100;

    if (position >= 0 && position <= 100) {
      labels.push({
        label: `${current.getMonth() + 1}/${current.getFullYear()}`,
        position
      });
    }

    current.setMonth(current.getMonth() + 1);
  }

  return labels;
});

/** Overall progress */
const overallProgress = computed(() => {
  if (props.milestones.length === 0) return 0;
  const total = props.milestones.reduce((sum, m) => sum + m.progress * (m.weight || 1), 0);
  const totalWeight = props.milestones.reduce((sum, m) => sum + (m.weight || 1), 0);
  return totalWeight > 0 ? Math.round(total / totalWeight) : 0;
});

/** Latest evaluation */
const latestEvaluation = computed(() => {
  if (props.evaluations.length === 0) return null;
  return props.evaluations.reduce((latest, e) =>
    new Date(e.evaluateTime) > new Date(latest.evaluateTime) ? e : latest
  );
});

/** Radar chart data */
const radarData = computed(() => {
  if (!latestEvaluation.value) return [];
  return latestEvaluation.value.dimensions.map(d => ({
    dimension: d.dimension,
    score: (d.score / d.maxScore) * 100
  }));
});

// ==================== Table Columns ====================

const milestoneColumns = computed<DataTableColumns<Milestone>>(() => [
  {
    title: 'Milestone',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Plan Date',
    key: 'planDate',
    width: 120,
    render(row) {
      return row.planDate.substring(0, 10);
    }
  },
  {
    title: 'Actual Date',
    key: 'actualDate',
    width: 120,
    render(row) {
      return row.actualDate ? row.actualDate.substring(0, 10) : '-';
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 110,
    align: 'center',
    render(row) {
      const statusInfo = MILESTONE_STATUS_MAP[row.status];
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          color: { color: statusInfo.bgColor, textColor: statusInfo.color }
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Progress',
    key: 'progress',
    width: 150,
    render(row) {
      return h(NProgress, {
        type: 'line',
        percentage: row.progress,
        showIndicator: false,
        height: 8,
        color: MILESTONE_STATUS_MAP[row.status].color,
        railColor: '#e8e8e8'
      });
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 120,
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
                type: 'primary',
                text: true,
                onClick: () => handleViewMilestone(row)
              },
              {
                default: () => 'View'
              }
            )
          ]
        }
      );
    }
  }
]);

const acceptanceColumns = computed<DataTableColumns<AcceptanceItem>>(() => [
  {
    title: 'Item',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Standard',
    key: 'standard',
    width: 250,
    ellipsis: { tooltip: true }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = ACCEPTANCE_STATUS_MAP[row.status];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small'
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Result',
    key: 'result',
    width: 150,
    ellipsis: { tooltip: true },
    render(row) {
      return row.result || '-';
    }
  },
  {
    title: 'Check Time',
    key: 'checkTime',
    width: 140,
    render(row) {
      return row.checkTime ? row.checkTime.substring(0, 16) : '-';
    }
  }
]);

// ==================== Methods ====================

/** View milestone detail */
function handleViewMilestone(milestone: Milestone) {
  emit('viewMilestone', milestone);
}

/** Add new milestone */
function handleAddMilestone() {
  emit('addMilestone');
}

/** Calculate position on timeline */
function getPositionPercentage(date: string | Date): number {
  const d = new Date(date);
  const diff = d.getTime() - timelineRange.value.start.getTime();
  return Math.max(0, Math.min(100, (diff / (1000 * 60 * 60 * 24) / totalDays.value) * 100));
}

/** Format date for display */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '-';
  return dateStr.substring(0, 10);
}

/** Get warranty status */
function getWarrantyStatus() {
  if (!props.warranty) return null;
  const { isExpired, daysRemaining, reminderLevel } = props.warranty;

  if (isExpired) {
    return { type: 'error', message: 'Warranty has expired' };
  }

  if (reminderLevel === 'critical') {
    return { type: 'error', message: `Warranty expires in ${daysRemaining} days - CRITICAL` };
  }

  if (reminderLevel === 'warning') {
    return { type: 'warning', message: `Warranty expires in ${daysRemaining} days` };
  }

  return { type: 'info', message: `${daysRemaining} days remaining` };
}

/** Get KPI color */
function getKpiColor(value: number, target: number): string {
  const ratio = value / target;
  if (ratio >= 1) return '#67c23a';
  if (ratio >= 0.8) return '#e6a23c';
  return '#f56c6c';
}

/** Get progress color */
function getProgressColor(progress: number): string {
  if (progress >= 100) return '#67c23a';
  if (progress >= 50) return '#0088fe';
  if (progress >= 25) return '#e6a23c';
  return '#909399';
}

// 计算属性 - 替换模板中的filter方法调用
const passedAcceptanceCount = computed(() => props.acceptances.filter(a => a.status === 'passed').length);

// 计算属性 - 替换模板中的toFixed方法调用
const qualityScoreDisplay = computed(() => props.stats.qualityScore.toFixed(1));
const achievementRateDisplay = computed(() =>
  (((props.latestEvaluation?.totalScore || 0) / (props.latestEvaluation?.maxScore || 1)) * 100).toFixed(0)
);
const kpiValueDisplay = computed(() => (kpi: KpiData) => kpi.value.toFixed(1));
</script>

<template>
  <div class="contract-performance-tab">
    <!-- Statistics Cards -->
    <NGrid :cols="5" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--total">
          <NStatistic label="Total Milestones">
            <template #suffix>
              <span class="stat-suffix">items</span>
            </template>
          </NStatistic>
          <div class="stat-value">
            {{ stats.totalMilestones }}
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--completed">
          <NStatistic label="Completed">
            <template #prefix>
              <NIcon :component="CheckmarkCircleOutline" :size="18" aria-hidden="true" />
            </template>
          </NStatistic>
          <div class="stat-value stat-value--success">
            {{ stats.completedMilestones }}
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--progress">
          <NStatistic label="In Progress">
            <template #prefix>
              <NIcon :component="TimeOutline" :size="18" aria-hidden="true" />
            </template>
          </NStatistic>
          <div class="stat-value stat-value--primary">
            {{ stats.inProgressMilestones }}
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--overdue">
          <NStatistic label="Overdue">
            <template #prefix>
              <NIcon :component="AlertCircleOutline" :size="18" aria-hidden="true" />
            </template>
          </NStatistic>
          <div class="stat-value stat-value--danger">
            {{ stats.overdueMilestones }}
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--quality">
          <NStatistic label="Overall Progress">
            <template #suffix>
              <span class="stat-suffix">%</span>
            </template>
          </NStatistic>
          <div class="stat-value" :style="{ color: getProgressColor(overallProgress) }">{{ overallProgress }}%</div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Gantt Chart Section -->
    <NCard title="Performance Timeline" :bordered="false" class="gantt-card">
      <template #header-extra>
        <NSpace>
          <NTag v-if="stats.qualityScore > 0" type="success" size="small">
            Quality Score: {{ qualityScoreDisplay }}
          </NTag>
          <NButton v-if="editable" type="primary" size="small" @click="handleAddMilestone">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            Add Milestone
          </NButton>
        </NSpace>
      </template>

      <!-- Gantt Chart -->
      <div class="gantt-container">
        <!-- Timeline Header -->
        <div class="gantt-header">
          <div class="gantt-labels">
            <div class="gantt-label gantt-label--header">Milestone</div>
            <div v-for="m in milestones" :key="m.id" class="gantt-label">
              {{ m.name }}
            </div>
          </div>
          <div class="gantt-timeline">
            <!-- Month labels -->
            <div class="timeline-months">
              <div
                v-for="month in monthLabels"
                :key="month.label"
                class="timeline-month"
                :style="{ left: `${month.position}%` }"
              >
                {{ month.label }}
              </div>
            </div>
            <!-- Grid lines -->
            <div class="timeline-grid">
              <div v-for="i in 12" :key="i" class="timeline-line" :style="{ left: `${(i - 1) * 8.33}%` }" />
            </div>
          </div>
        </div>

        <!-- Gantt Bars -->
        <div class="gantt-body">
          <div class="gantt-rows">
            <div v-for="m in milestones" :key="m.id" class="gantt-row">
              <div class="gantt-progress" :style="{ width: `${m.progress}%` }">
                <NTag
                  size="tiny"
                  :bordered="false"
                  :color="{
                    color: MILESTONE_STATUS_MAP[m.status].bgColor,
                    textColor: MILESTONE_STATUS_MAP[m.status].color
                  }"
                >
                  {{ m.progress }}%
                </NTag>
              </div>
            </div>
          </div>
          <div class="gantt-bars">
            <div
              v-for="m in ganttMilestones"
              :key="m.id"
              class="gantt-bar"
              :class="`gantt-bar--${m.status}`"
              :style="{ left: m.left, width: m.width }"
              :title="`${m.name}: ${m.progress}%`"
            >
              <div class="gantt-bar-inner" />
            </div>
          </div>
        </div>

        <!-- Legend -->
        <div class="gantt-legend">
          <div class="legend-item">
            <span class="legend-color legend-color--completed" />
            <span>Completed</span>
          </div>
          <div class="legend-item">
            <span class="legend-color legend-color--in_progress" />
            <span>In Progress</span>
          </div>
          <div class="legend-item">
            <span class="legend-color legend-color--pending" />
            <span>Pending</span>
          </div>
          <div class="legend-item">
            <span class="legend-color legend-color--overdue" />
            <span>Overdue</span>
          </div>
        </div>
      </div>

      <NEmpty v-if="milestones.length === 0" description="No milestones configured" />
    </NCard>

    <!-- Detail Tabs -->
    <NCard :bordered="false" class="detail-card">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- Performance Records Tab -->
        <NTabPane name="records" tab="Performance Records">
          <div class="records-container">
            <div class="records-header">
              <NAlert type="info" :show-icon="false" :bordered="false">Total {{ records.length }} records</NAlert>
            </div>

            <NTimeline v-if="records.length > 0" class="records-timeline">
              <NTimelineItem
                v-for="record in records"
                :key="record.id"
                :type="RECORD_TYPE_MAP[record.type].color"
                :title="RECORD_TYPE_MAP[record.type].label"
                :content="record.content"
              >
                <template #header>
                  <div class="record-header">
                    <NTag
                      size="small"
                      :color="{
                        color: RECORD_TYPE_MAP[record.type].color + '20',
                        textColor: RECORD_TYPE_MAP[record.type].color
                      }"
                    >
                      {{ RECORD_TYPE_MAP[record.type].label }}
                    </NTag>
                    <span class="record-content">{{ record.content }}</span>
                  </div>
                </template>
                <template #footer>
                  <div class="record-footer">
                    <span class="record-operator">{{ record.operator }}</span>
                    <span class="record-time">{{ record.operateTime }}</span>
                  </div>
                </template>
              </NTimelineItem>
            </NTimeline>

            <NEmpty v-else description="No performance records" />
          </div>
        </NTabPane>

        <!-- Evaluation Tab -->
        <NTabPane name="evaluation" tab="Evaluation">
          <div class="evaluation-container">
            <!-- Latest Evaluation Summary -->
            <NCard v-if="latestEvaluation" title="Latest Evaluation" :bordered="false" class="evaluation-summary">
              <NGrid :cols="3" :x-gap="24" :y-gap="16">
                <NGi>
                  <div class="eval-score">
                    <span class="eval-score__value">{{ latestEvaluation.totalScore }}</span>
                    <span class="eval-score__max">/{{ latestEvaluation.maxScore }}</span>
                  </div>
                  <div class="eval-label">Total Score</div>
                </NGi>
                <NGi>
                  <div class="eval-score">
                    <span class="eval-score__value">{{ achievementRateDisplay }}</span>
                    <span class="eval-score__max">%</span>
                  </div>
                  <div class="eval-label">Achievement Rate</div>
                </NGi>
                <NGi>
                  <div class="eval-score">
                    <span class="eval-score__value">{{ latestEvaluation.evaluator }}</span>
                  </div>
                  <div class="eval-label">Evaluator</div>
                </NGi>
              </NGrid>

              <!-- Dimension Scores -->
              <div class="dimension-scores">
                <div v-for="dim in latestEvaluation.dimensions" :key="dim.dimension" class="dimension-item">
                  <div class="dimension-info">
                    <span class="dimension-name">{{ dim.dimension }}</span>
                    <span class="dimension-score">{{ dim.score }}/{{ dim.maxScore }}</span>
                  </div>
                  <NProgress
                    type="line"
                    :percentage="(dim.score / dim.maxScore) * 100"
                    :height="12"
                    :show-indicator="false"
                    :color="getProgressColor((dim.score / dim.maxScore) * 100)"
                    rail-color="#e8e8e8"
                  />
                </div>
              </div>

              <div v-if="latestEvaluation.comment" class="eval-comment">
                <strong>Comment:</strong>
                {{ latestEvaluation.comment }}
              </div>
            </NCard>

            <NEmpty v-else description="No evaluation records" />

            <!-- Evaluation History -->
            <NCard title="Evaluation History" :bordered="false" class="eval-history">
              <NDataTable
                :columns="[
                  { title: 'Evaluator', key: 'evaluator', width: 120 },
                  { title: 'Time', key: 'evaluateTime', width: 160, render: row => row.evaluateTime.substring(0, 16) },
                  {
                    title: 'Total Score',
                    key: 'totalScore',
                    width: 120,
                    render: row => `${row.totalScore}/${row.maxScore}`
                  },
                  {
                    title: 'Rate',
                    key: 'rate',
                    width: 150,
                    render: row =>
                      h(NProgress, {
                        type: 'line',
                        percentage: (row.totalScore / row.maxScore) * 100,
                        height: 8,
                        showIndicator: false
                      })
                  },
                  { title: 'Comment', key: 'comment', ellipsis: { tooltip: true } }
                ]"
                :data="evaluations"
                :pagination="false"
                size="small"
                :row-key="(row: EvaluationRecord) => row.id"
              />
            </NCard>

            <div class="eval-actions">
              <NButton v-if="editable" type="primary" @click="showEvaluationModal = true">New Evaluation</NButton>
            </div>
          </div>
        </NTabPane>

        <!-- Acceptance Tab -->
        <NTabPane name="acceptance" tab="Acceptance">
          <div class="acceptance-container">
            <div class="acceptance-header">
              <NAlert type="info" :show-icon="false" :bordered="false">
                {{ passedAcceptanceCount }}/{{ acceptances.length }} items passed
              </NAlert>
              <NButton v-if="editable" type="primary" size="small" @click="emit('applyAcceptance')">
                Apply for Acceptance
              </NButton>
            </div>

            <NDataTable
              :columns="acceptanceColumns"
              :data="acceptances"
              :pagination="false"
              size="small"
              :row-key="(row: AcceptanceItem) => row.id"
              :scroll-x="800"
            />

            <NEmpty v-if="acceptances.length === 0" description="No acceptance items configured" />
          </div>
        </NTabPane>

        <!-- Warranty Tab -->
        <NTabPane name="warranty" tab="Warranty">
          <div class="warranty-container">
            <NCard v-if="warranty" :bordered="false">
              <NAlert
                v-if="getWarrantyStatus()"
                :type="getWarrantyStatus()?.type as 'info' | 'warning' | 'error'"
                :bordered="false"
                style="margin-bottom: 16px"
              >
                {{ getWarrantyStatus()?.message }}
              </NAlert>

              <NGrid :cols="2" :x-gap="24" :y-gap="16">
                <NGi>
                  <NDescriptions label-placement="top" :column="1">
                    <NDescriptionsItem label="Warranty Start Date">
                      {{ formatDate(warranty.startDate) }}
                    </NDescriptionsItem>
                    <NDescriptionsItem label="Warranty End Date">
                      {{ formatDate(warranty.endDate) }}
                    </NDescriptionsItem>
                  </NDescriptions>
                </NGi>
                <NGi>
                  <div class="warranty-status">
                    <div class="warranty-days">
                      <span class="warranty-days__value">{{ warranty.isExpired ? 0 : warranty.daysRemaining }}</span>
                      <span class="warranty-days__label">days {{ warranty.isExpired ? 'expired' : 'remaining' }}</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="warranty.isExpired ? 100 : (warranty.daysRemaining / 365) * 100"
                      :height="20"
                      :color="warranty.isExpired ? '#f56c6c' : warranty.daysRemaining < 30 ? '#e6a23c' : '#67c23a'"
                      :indicator-text-color="warranty.isExpired ? '#fff' : undefined"
                    />
                  </div>
                </NGi>
              </NGrid>

              <div class="warranty-actions">
                <NButton v-if="editable" type="warning" @click="emit('extendWarranty')">Extend Warranty</NButton>
              </div>
            </NCard>

            <NEmpty v-else description="No warranty information" />
          </div>
        </NTabPane>

        <!-- KPI Tab -->
        <NTabPane name="kpi" tab="KPI Achievement">
          <div class="kpi-container">
            <NGrid :cols="3" :x-gap="16" :y-gap="16">
              <NGi v-for="kpi in kpis" :key="kpi.label">
                <NCard size="small" :bordered="false" class="kpi-card">
                  <div class="kpi-header">
                    <span class="kpi-label">{{ kpi.label }}</span>
                    <NIcon
                      :component="TrendingUpOutline"
                      :size="16"
                      :color="getKpiColor(kpi.value, kpi.target)"
                      aria-hidden="true"
                    />
                  </div>
                  <div class="kpi-body">
                    <span class="kpi-value" :style="{ color: getKpiColor(kpi.value, kpi.target) }">
                      {{ kpiValueDisplay(kpi) }}
                    </span>
                    <span class="kpi-separator">/</span>
                    <span class="kpi-target">{{ kpi.target }}{{ kpi.unit }}</span>
                  </div>
                  <NProgress
                    type="line"
                    :percentage="Math.min(100, (kpi.value / kpi.target) * 100)"
                    :height="8"
                    :show-indicator="false"
                    :color="getKpiColor(kpi.value, kpi.target)"
                    rail-color="#e8e8e8"
                  />
                </NCard>
              </NGi>
            </NGrid>

            <NEmpty v-if="kpis.length === 0" description="No KPI data configured" />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.contract-performance-tab {
  padding: 16px;
}

/* Stats Grid */
.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  text-align: center;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  margin-top: 8px;
}

.stat-value--success {
  color: #67c23a;
}

.stat-value--primary {
  color: #0088fe;
}

.stat-value--danger {
  color: #f56c6c;
}

.stat-suffix {
  font-size: 12px;
  color: #666;
}

.stat-card--total {
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e7eb 100%);
  border-left: 3px solid #909399;
}

.stat-card--completed {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

.stat-card--progress {
  background: linear-gradient(135deg, #e8f4fd 0%, #d0e8fc 100%);
  border-left: 3px solid #0088fe;
}

.stat-card--overdue {
  background: linear-gradient(135deg, #fce8e8 0%, #f5c6c6 100%);
  border-left: 3px solid #f56c6c;
}

.stat-card--quality {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

/* Gantt Card */
.gantt-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.gantt-container {
  overflow-x: auto;
}

.gantt-header {
  display: flex;
  border-bottom: 1px solid #e8e8e8;
  padding-bottom: 8px;
  margin-bottom: 8px;
}

.gantt-labels {
  flex-shrink: 0;
  width: 180px;
}

.gantt-label {
  height: 36px;
  display: flex;
  align-items: center;
  font-size: 13px;
  color: #333;
  padding-right: 12px;
}

.gantt-label--header {
  font-weight: 600;
  color: #666;
}

.gantt-timeline {
  flex: 1;
  min-width: 600px;
  position: relative;
}

.timeline-months {
  position: relative;
  height: 24px;
}

.timeline-month {
  position: absolute;
  font-size: 12px;
  color: #666;
  transform: translateX(-50%);
}

.timeline-grid {
  position: relative;
  height: 24px;
}

.timeline-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--hover-bg-color);
}

.gantt-body {
  display: flex;
}

.gantt-rows {
  flex-shrink: 0;
  width: 180px;
}

.gantt-row {
  height: 36px;
  display: flex;
  align-items: center;
  padding-right: 12px;
}

.gantt-progress {
  display: flex;
  align-items: center;
}

.gantt-bars {
  flex: 1;
  min-width: 600px;
  position: relative;
  height: calc(100% - 8px);
}

.gantt-bar {
  position: absolute;
  height: 24px;
  top: 4px;
  border-radius: 4px;
  cursor: pointer;
  transition: transform 0.2s ease;
}

.gantt-bar:hover {
  transform: scaleY(1.2);
}

.gantt-bar-inner {
  width: 100%;
  height: 100%;
  border-radius: 4px;
}

.gantt-bar--completed .gantt-bar-inner {
  background: linear-gradient(90deg, #67c23a 0%, #8bc34a 100%);
}

.gantt-bar--in_progress .gantt-bar-inner {
  background: linear-gradient(90deg, #0088fe 0%, #4fc3f7 100%);
}

.gantt-bar--pending .gantt-bar-inner {
  background: linear-gradient(90deg, #909399 0%, #b0b0b0 100%);
}

.gantt-bar--overdue .gantt-bar-inner {
  background: linear-gradient(90deg, #f56c6c 0%, #ff8a80 100%);
}

.gantt-legend {
  display: flex;
  gap: 24px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #e8e8e8;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #666;
}

.legend-color {
  width: 16px;
  height: 10px;
  border-radius: 2px;
}

.legend-color--completed {
  background: linear-gradient(90deg, #67c23a 0%, #8bc34a 100%);
}

.legend-color--in_progress {
  background: linear-gradient(90deg, #0088fe 0%, #4fc3f7 100%);
}

.legend-color--pending {
  background: linear-gradient(90deg, #909399 0%, #b0b0b0 100%);
}

.legend-color--overdue {
  background: linear-gradient(90deg, #f56c6c 0%, #ff8a80 100%);
}

/* Detail Card */
.detail-card {
  border-radius: 8px;
}

/* Records Tab */
.records-container {
  padding: 8px 0;
}

.records-header {
  margin-bottom: 16px;
}

.record-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.record-content {
  font-size: 14px;
  color: #333;
}

.record-footer {
  display: flex;
  gap: 16px;
  font-size: 12px;
  color: #999;
}

.record-operator {
  font-weight: 500;
}

/* Evaluation Tab */
.evaluation-container {
  padding: 8px 0;
}

.evaluation-summary {
  margin-bottom: 16px;
  background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
  border: 1px solid #bae6fd;
}

.eval-score {
  text-align: center;
}

.eval-score__value {
  font-size: 36px;
  font-weight: 700;
  color: #0088fe;
}

.eval-score__max {
  font-size: 18px;
  color: #999;
}

.eval-label {
  text-align: center;
  font-size: 12px;
  color: #666;
  margin-top: 4px;
}

.dimension-scores {
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.dimension-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dimension-info {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
}

.dimension-name {
  color: #333;
}

.dimension-score {
  color: #666;
  font-weight: 500;
}

.eval-comment {
  margin-top: 16px;
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  font-size: 13px;
  color: #666;
}

.eval-history {
  margin-top: 16px;
}

.eval-actions {
  margin-top: 16px;
  text-align: center;
}

/* Acceptance Tab */
.acceptance-container {
  padding: 8px 0;
}

.acceptance-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

/* Warranty Tab */
.warranty-container {
  padding: 8px 0;
}

.warranty-status {
  padding: 16px;
  background: #f9fafb;
  border-radius: 8px;
}

.warranty-days {
  text-align: center;
  margin-bottom: 16px;
}

.warranty-days__value {
  font-size: 48px;
  font-weight: 700;
  color: #0088fe;
}

.warranty-days__label {
  font-size: 14px;
  color: #666;
  margin-left: 8px;
}

.warranty-actions {
  margin-top: 24px;
  text-align: center;
}

/* KPI Tab */
.kpi-container {
  padding: 8px 0;
}

.kpi-card {
  border-radius: 8px;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.kpi-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.kpi-label {
  font-size: 14px;
  color: #666;
  font-weight: 500;
}

.kpi-body {
  display: flex;
  align-items: baseline;
  margin-bottom: 8px;
}

.kpi-value {
  font-size: 28px;
  font-weight: 700;
}

.kpi-separator {
  font-size: 16px;
  color: #999;
  margin: 0 4px;
}

.kpi-target {
  font-size: 14px;
  color: #999;
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 20px;
  font-weight: 600;
}

:deep(.n-timeline-item__header) {
  margin-bottom: 4px;
}
</style>
