<script setup lang="ts">
/**
 * 合同全生命周期Tab组件
 *
 * 功能说明：
 * 1. 阶段进度指示器 - 5个阶段圆点 + 连接线展示整体进度
 * 2. 时间轴视图 - 每个阶段的关键节点里程碑
 * 3. 阶段详情 - 点击查看各阶段详细信息
 * 4. 异常标记 - 延期/变更/风险等异常事件标注
 * 5. 文档汇聚 - 该阶段相关的所有文档
 */
import { computed, h, ref } from 'vue';
// 20261105-chenweihua 本文件用 h(NIcon, { component: DocumentTextOutline }) 手工建 VNode，
// 属于脚本层引用，未导入即 ReferenceError，不是「图标不显示」那么简单。
import {
  NAlert,
  NBadge,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NImageGroup,
  NPopconfirm,
  NProgress,
  NScrollbar,
  NSelect,
  NSpace,
  NTag,
  NText,
  NTimeline,
  NTimelineItem,
  NTooltip,
  useMessage
} from 'naive-ui';
import {
  AlertCircleOutline,
  ArchiveOutline,
  AttachOutline,
  CashOutline,
  CheckmarkCircleOutline,
  ChevronForwardOutline,
  CloudDownloadOutline,
  CreateOutline,
  DocumentTextOutline,
  EyeOutline,
  TimeOutline,
  TrendingUpOutline,
  WarningOutline
} from '@vicons/ionicons5';

// ==================== 类型定义 ====================

/** 生命周期阶段枚举 */
type LifecycleStage =
  | 'pre_sign' // 签订前
  | 'signing' // 签订中
  | 'executing' // 执行中
  | 'performance' // 履行中
  | 'archived'; // 已归档

/** 阶段状态 */
type StageStatus = 'pending' | 'in_progress' | 'completed' | 'exception';

/** 异常类型 */
type AnomalyType = 'delay' | 'change' | 'risk' | 'dispute';

/** 生命周期事件 */
interface LifecycleEvent {
  /** 事件ID */
  id: string;
  /** 事件标题 */
  title: string;
  /** 事件描述 */
  description: string;
  /** 事件类型 */
  type: 'milestone' | 'document' | 'approval' | 'payment' | 'modification' | 'anomaly';
  /** 异常类型（如果是异常事件） */
  anomalyType?: AnomalyType;
  /** 发生时间 */
  occurTime: string;
  /** 状态 */
  status: 'pending' | 'completed' | 'cancelled';
  /** 操作人 */
  operator?: string;
  /** 相关文档 */
  documents?: DocumentInfo[];
  /** 关联金额（可选） */
  amount?: number;
  /** 备注 */
  remark?: string;
}

/** 文档信息 */
interface DocumentInfo {
  /** 文档ID */
  id: string;
  /** 文档名称 */
  name: string;
  /** 文档类型 */
  type: string;
  /** 文档URL */
  url: string;
  /** 缩略图URL */
  thumbnailUrl?: string;
  /** 上传时间 */
  uploadTime: string;
  /** 上传人 */
  uploader: string;
  /** 文件大小 */
  size?: number;
}

/** 阶段配置 */
interface StageConfig {
  /** 阶段编码 */
  code: LifecycleStage;
  /** 阶段名称 */
  name: string;
  /** 阶段图标 */
  icon: typeof TimeOutline;
  /** 描述 */
  description: string;
}

/** 阶段数据 */
interface StageData {
  /** 阶段编码 */
  code: LifecycleStage;
  /** 阶段状态 */
  status: StageStatus;
  /** 开始时间 */
  startTime?: string;
  /** 完成时间 */
  completeTime?: string;
  /** 事件列表 */
  events: LifecycleEvent[];
  /** 文档列表 */
  documents: DocumentInfo[];
  /** 异常标记 */
  anomalyCount: number;
  /** 异常详情 */
  anomalies: AnomalyInfo[];
}

/** 异常详情 */
interface AnomalyInfo {
  /** 异常ID */
  id: string;
  /** 异常类型 */
  type: AnomalyType;
  /** 异常标题 */
  title: string;
  /** 异常描述 */
  description: string;
  /** 发生时间 */
  occurTime: string;
  /** 严重程度 */
  severity: 'low' | 'medium' | 'high' | 'critical';
  /** 处理状态 */
  handleStatus: 'pending' | 'handling' | 'resolved';
  /** 处理说明 */
  handlingNote?: string;
}

const props = withDefaults(defineProps<Props>(), {
  lifecycleData: () => [],
  currentStage: 'pre_sign',
  overallProgress: 0,
  loading: false
});

const emit = defineEmits<{
  /** 查看阶段详情 */
  viewStageDetail: [stage: LifecycleStage];
  /** 查看文档 */
  viewDocument: [doc: DocumentInfo];
  /** 查看异常 */
  viewAnomaly: [anomaly: AnomalyInfo];
  /** 刷新数据 */
  refresh: [];
}>();

// ==================== 常量定义 ====================

/** 阶段配置列表 */
const STAGE_CONFIGS: StageConfig[] = [
  {
    code: 'pre_sign',
    name: '签订前',
    icon: TimeOutline,
    description: '合同起草、审核、谈判阶段'
  },
  {
    code: 'signing',
    name: '签订中',
    icon: CreateOutline,
    description: '合同签署、盖章阶段'
  },
  {
    code: 'executing',
    name: '执行中',
    icon: TrendingUpOutline,
    description: '合同履行、执行阶段'
  },
  {
    code: 'performance',
    name: '履行中',
    icon: CashOutline,
    description: '款项收付、义务履行阶段'
  },
  {
    code: 'archived',
    name: '已归档',
    icon: ArchiveOutline,
    description: '合同归档、存档阶段'
  }
];

/** 阶段状态映射 */
const STAGE_STATUS_MAP: Record<
  StageStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error'; color: string }
> = {
  pending: { label: '待开始', type: 'default', color: '#909399' },
  in_progress: { label: '进行中', type: 'info', color: '#0088fe' },
  completed: { label: '已完成', type: 'success', color: '#67c23a' },
  exception: { label: '异常', type: 'error', color: '#f56c6c' }
};

/** 异常类型映射 */
const ANOMALY_TYPE_MAP: Record<AnomalyType, { label: string; color: string; icon: typeof WarningOutline }> = {
  delay: { label: '延期', color: '#e6a23c', icon: TimeOutline },
  change: { label: '变更', color: '#9b59b6', icon: CreateOutline },
  risk: { label: '风险', color: '#f56c6c', icon: AlertCircleOutline },
  dispute: { label: '争议', color: '#f56c6c', icon: WarningOutline }
};

/** 事件类型映射 */
const EVENT_TYPE_MAP: Record<LifecycleEvent['type'], { label: string; color: string }> = {
  milestone: { label: '里程碑', color: '#0088fe' },
  document: { label: '文档', color: '#67c23a' },
  approval: { label: '审批', color: '#9b59b6' },
  payment: { label: '付款', color: '#e6a23c' },
  modification: { label: '变更', color: '#f56c6c' },
  anomaly: { label: '异常', color: '#f56c6c' }
};

// ==================== Props & Emits ====================

interface Props {
  /** 合同ID */
  contractId: string;
  /** 生命周期数据 */
  lifecycleData?: StageData[];
  /** 当前阶段 */
  currentStage?: LifecycleStage;
  /** 整体进度 */
  overallProgress?: number;
  /** 是否加载中 */
  loading?: boolean;
}

// ==================== 响应式数据 ====================

const message = useMessage();
const activeStage = ref<LifecycleStage | null>(null);
const drawerVisible = ref(false);
const selectedStage = ref<StageData | null>(null);
const selectedEvent = ref<LifecycleEvent | null>(null);
const eventDetailVisible = ref(false);

/** 阶段进度计算 */
const stageProgress = computed(() => {
  const stageOrder: LifecycleStage[] = ['pre_sign', 'signing', 'executing', 'performance', 'archived'];
  const currentIndex = stageOrder.indexOf(props.currentStage);
  return ((currentIndex + 1) / stageOrder.length) * 100;
});

/** 获取阶段配置 */
function getStageConfig(code: LifecycleStage): StageConfig | undefined {
  return STAGE_CONFIGS.find(s => s.code === code);
}

/** 获取阶段状态配置 */
function getStageStatusConfig(status: StageStatus) {
  return STAGE_STATUS_MAP[status];
}

/** 获取异常类型配置 */
function getAnomalyTypeConfig(type: AnomalyType) {
  return ANOMALY_TYPE_MAP[type];
}

/** 获取事件类型配置 */
function getEventTypeConfig(type: LifecycleEvent['type']) {
  return EVENT_TYPE_MAP[type];
}

/** 根据阶段获取数据 */
function getStageData(code: LifecycleStage): StageData | undefined {
  return props.lifecycleData.find(s => s.code === code);
}

/** 阶段是否已完成 */
function isStageCompleted(code: LifecycleStage): boolean {
  const stageOrder: LifecycleStage[] = ['pre_sign', 'signing', 'executing', 'performance', 'archived'];
  const currentIndex = stageOrder.indexOf(props.currentStage);
  const stageIndex = stageOrder.indexOf(code);
  return stageIndex <= currentIndex;
}

/** 阶段是否正在进行 */
function isStageActive(code: LifecycleStage): boolean {
  return code === props.currentStage;
}

// ==================== 事件处理 ====================

/** 查看阶段详情 */
function handleViewStageDetail(stage: StageData) {
  selectedStage.value = stage;
  activeStage.value = stage.code;
  drawerVisible.value = true;
  emit('viewStageDetail', stage.code);
}

/** 查看事件详情 */
function handleViewEventDetail(event: LifecycleEvent) {
  selectedEvent.value = event;
  eventDetailVisible.value = true;
}

/** 查看文档 */
function handleViewDocument(doc: DocumentInfo) {
  emit('viewDocument', doc);
}

/** 查看异常 */
function handleViewAnomaly(anomaly: AnomalyInfo) {
  emit('viewAnomaly', anomaly);
}

/** 下载文档 */
function handleDownloadDocument(doc: DocumentInfo) {
  message.success(`开始下载: ${doc.name}`);
  // 实际下载逻辑
}

/** 刷新数据 */
function handleRefresh() {
  emit('refresh');
}

// ==================== 渲染函数 ====================

/** 渲染阶段进度点 */
function renderStageProgressItem(config: StageConfig, index: number) {
  const stageData = getStageData(config.code);
  const status = stageData?.status ?? (isStageCompleted(config.code) ? 'completed' : 'pending');
  const statusConfig = getStageStatusConfig(status as StageStatus);
  const isCompleted = isStageCompleted(config.code);
  const isCurrent = isStageActive(config.code);
  const hasAnomaly = (stageData?.anomalyCount ?? 0) > 0;

  const stageDotChildren: ReturnType<typeof h>[] = [];
  if (hasAnomaly) {
    stageDotChildren.push(
      h(
        NBadge,
        {
          value: stageData?.anomalyCount,
          type: 'error',
          class: 'anomaly-badge'
        },
        () => h(NIcon, { component: config.icon })
      )
    );
  } else {
    stageDotChildren.push(h(NIcon, { component: config.icon }));
  }

  const children: ReturnType<typeof h>[] = [
    // 阶段圆点
    h(
      'div',
      {
        class: ['stage-dot', `stage-dot--${status}`, { 'stage-dot--current': isCurrent }],
        style: { backgroundColor: statusConfig.color }
      },
      stageDotChildren
    ),
    // 阶段名称
    h('div', { class: 'stage-name' }, config.name)
    // 连接线（最后一个不需要）
  ];

  if (isCompleted && !isCurrent) {
    children.push(h('div', { class: 'stage-check' }, [h(NIcon, { component: CheckmarkCircleOutline, size: 12 })]));
  }

  if (index < STAGE_CONFIGS.length - 1) {
    children.push(
      h('div', {
        class: ['stage-line', { 'stage-line--completed': isStageCompleted(STAGE_CONFIGS[index + 1]?.code) }]
      })
    );
  }

  return h('div', { class: 'stage-progress-item' }, children);
}

/** 渲染时间轴事件项 */
function renderTimelineEvent(event: LifecycleEvent) {
  const typeConfig = getEventTypeConfig(event.type);
  const isAnomaly = event.type === 'anomaly' && event.anomalyType;
  const anomalyConfig = isAnomaly ? getAnomalyTypeConfig(event.anomalyType!) : null;

  const contentChildren: ReturnType<typeof h>[] = [
    h('div', { class: 'event-content' }, [
      // 类型标签
      h(
        NTag,
        {
          size: 'small',
          type: isAnomaly ? 'error' : 'info',
          bordered: false
        },
        () => (isAnomaly && anomalyConfig ? anomalyConfig.label : typeConfig.label)
      ),
      // 描述
      h('p', { class: 'event-description' }, event.description),
      // 操作人和文档
      h(NSpace, { size: 12, class: 'event-meta' }, () => {
        const metaChildren: ReturnType<typeof h>[] = [];
        if (event.operator) {
          metaChildren.push(h('span', { class: 'event-operator' }, `操作人: ${event.operator}`));
        }
        if ((event.documents?.length ?? 0) > 0) {
          // 20261105-chenweihua NTooltip 的两个插槽必须叫 trigger / default 且都写成函数：
          // 原先写的 { tooltip: ... } 不是 NTooltip 的插槽名，触发元素又被当成 h() 的第 4 个参数
          // （h 只有 type/props/children 三个业务参数，第 4 个是 patchFlag）而被丢弃，
          // 结果 trigger 插槽为空 —— 联调实测每渲染一次抛一条
          // [naive/getFirstSlotVNode]: slot[trigger] is empty，并连带抛
          // [vueuc/follower]: slot[default] should have exactly one child，tooltip 也完全不显示。
          metaChildren.push(
            h(NTooltip, null, {
              trigger: () =>
                h(
                  NButton,
                  {
                    text: true,
                    size: 'small',
                    onClick: () => handleViewEventDetail(event)
                  },
                  () => [h(NIcon, { component: AttachOutline }), h('span', {}, `(${event.documents?.length})`)]
                ),
              default: () => event.documents?.map(d => d.name).join(', ')
            })
          );
        }
        return metaChildren;
      }),
      // 操作按钮
      h(NSpace, { size: 8, class: 'event-actions' }, () => [
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            onClick: () => handleViewEventDetail(event)
          },
          () => [h(NIcon, { component: EyeOutline }), h('span', {}, '详情')]
        )
      ])
    ])
  ];

  return h(NTimelineItem, {
    key: event.id,
    time: event.occurTime,
    title: event.title,
    type: event.status === 'completed' ? 'success' : 'default',
    content: contentChildren
  });
}

/** 渲染文档卡片 */
function renderDocumentCard(doc: DocumentInfo) {
  const children: ReturnType<typeof h>[] = [
    // 缩略图或图标
  ];

  if (doc.thumbnailUrl) {
    children.push(
      h(NImage, {
        src: doc.thumbnailUrl,
        width: 120,
        height: 80,
        objectFit: 'cover'
      })
    );
  } else {
    children.push(h('div', { class: 'document-icon' }, [h(NIcon, { component: DocumentTextOutline, size: 32 })]));
  }

  // 文档信息
  children.push(
    h('div', { class: 'document-info' }, [
      h('div', { class: 'document-name', title: doc.name }, doc.name),
      h('div', { class: 'document-meta' }, [h('span', {}, doc.uploader), h('span', {}, doc.uploadTime)])
    ])
  );

  // 操作按钮
  children.push(
    h(NSpace, { size: 4, class: 'document-actions' }, () => [
      // 20261105-chenweihua 同上：改成 { trigger, default } 两个函数插槽，原先 tooltip 名写错 + 触发元素丢失
      h(NTooltip, null, {
        trigger: () =>
          h(
            NButton,
            {
              size: 'tiny',
              circle: true,
              quaternary: true,
              onClick: () => handleViewDocument(doc)
            },
            () => h(NIcon, { component: EyeOutline })
          ),
        default: () => '预览'
      }),
      h(NTooltip, null, {
        trigger: () =>
          h(
            NButton,
            {
              size: 'tiny',
              circle: true,
              quaternary: true,
              onClick: () => handleDownloadDocument(doc)
            },
            () => h(NIcon, { component: CloudDownloadOutline })
          ),
        default: () => '下载'
      })
    ])
  );

  return h(
    'div',
    {
      key: doc.id,
      class: 'document-card'
    },
    children
  );
}

// ==================== 生命周期 ====================

// 初始化
function init() {
  // 初始化逻辑
}

const formatPercent = (value: number) => {
  return Math.round(value);
};
</script>

<template>
  <div class="contract-lifecycle-tab">
    <!-- 阶段进度指示器 -->
    <NCard title="合同生命周期" size="small" :bordered="false" class="progress-card">
      <template #header-extra>
        <NSpace>
          <NText depth="3">{{ formatPercent(overallProgress) }}%</NText>
          <NProgress
            type="line"
            :percentage="overallProgress"
            :show-indicator="false"
            :height="4"
            :border-radius="2"
            style="width: 100px"
          />
          <NButton size="tiny" quaternary circle @click="handleRefresh">
            <template #icon>
              <NIcon :component="TrendingUpOutline" aria-hidden="true" />
            </template>
          </NButton>
        </NSpace>
      </template>

      <!-- 阶段进度条 -->
      <div class="stage-progress">
        <div v-for="(stage, index) in STAGE_CONFIGS" :key="stage.code" class="stage-progress-item">
          <!-- 阶段圆点 -->
          <div
            class="stage-dot"
            :class="[
              `stage-dot--${getStageData(stage.code)?.status ?? (isStageCompleted(stage.code) ? 'completed' : 'pending')}`,
              { 'stage-dot--current': isStageActive(stage.code) }
            ]"
            :style="{
              backgroundColor: getStageStatusConfig(
                getStageData(stage.code)?.status ??
                  ((isStageCompleted(stage.code) ? 'completed' : 'pending') as StageStatus)
              ).color
            }"
          >
            <NTooltip>
              <!--
 20261105-chenweihua 触发元素必须放进 #trigger：原先图标和浮层内容平铺在默认插槽里，
                   NTooltip 取不到 trigger，每渲染一个阶段节点就抛一条 slot[trigger] is empty
                   （联调实测「全生命周期」Tab 共 5 条），且 tooltip 完全弹不出来。 
-->
              <template #trigger>
                <NIcon :component="stage.icon" aria-hidden="true" />
              </template>
              <div>
                <div>{{ stage.name }}</div>
                <div v-if="getStageData(stage.code)" class="tooltip-status">
                  {{ getStageStatusConfig(getStageData(stage.code)!.status).label }}
                </div>
                <div v-if="getStageData(stage.code)?.anomalyCount" class="tooltip-anomaly">
                  <NIcon :component="AlertCircleOutline" aria-hidden="true" />
                  {{ getStageData(stage.code)?.anomalyCount }} 个异常
                </div>
              </div>
            </NTooltip>
            <!-- 完成勾选 -->
            <div v-if="isStageCompleted(stage.code) && !isStageActive(stage.code)" class="stage-check">
              <NIcon :component="CheckmarkCircleOutline" :size="12" aria-hidden="true" />
            </div>
            <!-- 异常标记 -->
            <NBadge
              v-if="getStageData(stage.code)?.anomalyCount"
              :value="getStageData(stage.code)?.anomalyCount"
              :max="99"
              type="error"
              class="anomaly-badge"
            />
          </div>
          <!-- 阶段名称 -->
          <div class="stage-name">{{ stage.name }}</div>
          <!-- 连接线 -->
          <div
            v-if="index < STAGE_CONFIGS.length - 1"
            class="stage-line"
            :class="[{ 'stage-line--completed': isStageCompleted(STAGE_CONFIGS[index + 1]?.code) }]"
          />
        </div>
      </div>
    </NCard>

    <!-- 阶段详情列表 -->
    <NCard size="small" :bordered="false" class="stages-card">
      <NSpace vertical :size="16">
        <template v-for="stage in STAGE_CONFIGS" :key="stage.code">
          <NCard
            size="small"
            class="stage-detail-card"
            :class="[{ 'stage-detail-card--active': isStageActive(stage.code) }]"
            hoverable
            @click="
              handleViewStageDetail(
                getStageData(stage.code) || {
                  code: stage.code,
                  status: 'pending',
                  events: [],
                  documents: [],
                  anomalyCount: 0,
                  anomalies: []
                }
              )
            "
          >
            <NGrid :cols="3" :x-gap="16" :y-gap="12">
              <!-- 阶段基本信息 -->
              <NGi>
                <div class="stage-header">
                  <div
                    class="stage-icon"
                    :style="{
                      backgroundColor: getStageStatusConfig(
                        getStageData(stage.code)?.status ?? ('pending' as StageStatus)
                      ).color
                    }"
                  >
                    <NIcon :component="stage.icon" aria-hidden="true" />
                  </div>
                  <div class="stage-info">
                    <div class="stage-title">
                      {{ stage.name }}
                      <NTag
                        v-if="getStageData(stage.code)"
                        size="small"
                        :type="getStageStatusConfig(getStageData(stage.code)!.status).type"
                      >
                        {{ getStageStatusConfig(getStageData(stage.code)!.status).label }}
                      </NTag>
                    </div>
                    <div class="stage-desc">{{ stage.description }}</div>
                  </div>
                </div>
              </NGi>

              <!-- 事件统计 -->
              <NGi>
                <div class="stage-stats">
                  <div class="stat-item">
                    <NIcon :component="DocumentTextOutline" aria-hidden="true" />
                    <span>{{ getStageData(stage.code)?.events.length ?? 0 }} 个事件</span>
                  </div>
                  <div class="stat-item">
                    <NIcon :component="AttachOutline" aria-hidden="true" />
                    <span>{{ getStageData(stage.code)?.documents.length ?? 0 }} 个文档</span>
                  </div>
                </div>
              </NGi>

              <!-- 操作 -->
              <NGi>
                <div class="stage-actions">
                  <NAlert v-if="getStageData(stage.code)?.anomalyCount" type="error" size="small" :show-icon="false">
                    <NIcon :component="AlertCircleOutline" aria-hidden="true" />
                    {{ getStageData(stage.code)?.anomalyCount }} 个异常待处理
                  </NAlert>
                  <NButton size="small" type="primary" quaternary>
                    <template #icon>
                      <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
                    </template>
                    查看详情
                  </NButton>
                </div>
              </NGi>
            </NGrid>
          </NCard>
        </template>

        <!-- 空状态 -->
        <NEmpty v-if="lifecycleData.length === 0" description="暂无生命周期数据">
          <template #extra>
            <NButton size="small" @click="handleRefresh">刷新数据</NButton>
          </template>
        </NEmpty>
      </NSpace>
    </NCard>

    <!-- 阶段详情抽屉 -->
    <NDrawer
      v-model:show="drawerVisible"
      :width="600"
      placement="right"
      :title="selectedStage ? getStageConfig(selectedStage.code)?.name + ' - 阶段详情' : '阶段详情'"
    >
      <NDrawerContent>
        <template #header>
          <NSpace align="center">
            <NIcon
              v-if="selectedStage"
              :component="getStageConfig(selectedStage.code)?.icon"
              :size="20"
              aria-hidden="true"
            />
            <span>{{ selectedStage ? getStageConfig(selectedStage.code)?.name : '' }}</span>
            <NTag v-if="selectedStage" size="small" :type="getStageStatusConfig(selectedStage.status).type">
              {{ getStageStatusConfig(selectedStage.status).label }}
            </NTag>
          </NSpace>
        </template>

        <NScrollbar v-if="selectedStage" style="max-height: calc(100vh - 120px)">
          <NSpace vertical :size="20">
            <!-- 阶段信息 -->
            <NCard size="small" title="阶段信息">
              <NDescriptions :column="2" label-placement="left" size="small">
                <NDescriptionsItem label="开始时间">
                  {{ selectedStage.startTime || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="完成时间">
                  {{ selectedStage.completeTime || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="事件数量">
                  {{ selectedStage.events.length }}
                </NDescriptionsItem>
                <NDescriptionsItem label="文档数量">
                  {{ selectedStage.documents.length }}
                </NDescriptionsItem>
              </NDescriptions>
            </NCard>

            <!-- 异常警告 -->
            <NAlert
              v-if="selectedStage.anomalyCount > 0"
              type="error"
              :title="`${selectedStage.anomalyCount} 个异常`"
              :bordered="false"
            >
              <NSpace vertical :size="8">
                <div v-for="anomaly in selectedStage.anomalies" :key="anomaly.id" class="anomaly-item">
                  <NSpace align="center">
                    <NIcon
                      :component="getAnomalyTypeConfig(anomaly.type).icon"
                      :color="getAnomalyTypeConfig(anomaly.type).color"
                      aria-hidden="true"
                    />
                    <span class="anomaly-title">{{ anomaly.title }}</span>
                    <NTag size="tiny" :type="anomaly.handleStatus === 'resolved' ? 'success' : 'error'">
                      {{ anomaly.handleStatus === 'resolved' ? '已解决' : '待处理' }}
                    </NTag>
                  </NSpace>
                </div>
              </NSpace>
            </NAlert>

            <!-- 时间轴事件 -->
            <NCard size="small" title="事件记录">
              <NTimeline v-if="selectedStage.events.length > 0">
                <NTimelineItem
                  v-for="event in selectedStage.events"
                  :key="event.id"
                  :time="event.occurTime"
                  :title="event.title"
                  :type="event.status === 'completed' ? 'success' : 'default'"
                >
                  <template #header>
                    <NSpace align="center" :size="8">
                      <span>{{ event.title }}</span>
                      <NTag size="tiny" :type="event.type === 'anomaly' ? 'error' : 'info'">
                        {{ getEventTypeConfig(event.type).label }}
                      </NTag>
                    </NSpace>
                  </template>
                  <div class="event-content">
                    <p class="event-description">{{ event.description }}</p>
                    <NSpace v-if="event.operator" :size="12" class="event-meta">
                      <span>操作人: {{ event.operator }}</span>
                    </NSpace>
                    <NSpace align="center" :size="8">
                      <NButton size="tiny" quaternary @click="handleViewEventDetail(event)">
                        <template #icon>
                          <NIcon :component="EyeOutline" aria-hidden="true" />
                        </template>
                        详情
                      </NButton>
                    </NSpace>
                  </div>
                </NTimelineItem>
              </NTimeline>
              <NEmpty v-else description="暂无事件记录" size="small" />
            </NCard>

            <!-- 文档列表 -->
            <NCard size="small" title="相关文档">
              <NSpace v-if="selectedStage.documents.length > 0" :size="12" wrap>
                <div v-for="doc in selectedStage.documents" :key="doc.id" class="document-card">
                  <div class="document-thumb">
                    <NImage v-if="doc.thumbnailUrl" :src="doc.thumbnailUrl" width="80" height="60" object-fit="cover" />
                    <div v-else class="document-icon">
                      <NIcon :component="DocumentTextOutline" :size="24" aria-hidden="true" />
                    </div>
                  </div>
                  <div class="document-info">
                    <div class="document-name" :title="doc.name">{{ doc.name }}</div>
                    <div class="document-meta">{{ doc.uploader }}</div>
                  </div>
                  <NSpace :size="4" class="document-actions">
                    <NTooltip>
                      <template #trigger>
                        <NButton size="tiny" circle quaternary @click="handleViewDocument(doc)">
                          <NIcon :component="EyeOutline" aria-hidden="true" />
                        </NButton>
                      </template>
                      <span>预览</span>
                    </NTooltip>
                    <NTooltip>
                      <template #trigger>
                        <NButton size="tiny" circle quaternary @click="handleDownloadDocument(doc)">
                          <NIcon :component="CloudDownloadOutline" aria-hidden="true" />
                        </NButton>
                      </template>
                      <span>下载</span>
                    </NTooltip>
                  </NSpace>
                </div>
              </NSpace>
              <NEmpty v-else description="暂无文档" size="small" />
            </NCard>
          </NSpace>
        </NScrollbar>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">关闭</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-lifecycle-tab {
  padding: 0;
}

/* 进度卡片 */
.progress-card {
  margin-bottom: 16px;
}

.progress-card :deep(.n-card-header) {
  padding-bottom: 8px;
}

/* 阶段进度条 */
.stage-progress {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 16px 0;
  position: relative;
}

.stage-progress-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  flex: 1;
}

/* 阶段圆点 */
.stage-dot {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 18px;
  position: relative;
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
  z-index: 1;
}

.stage-dot:hover {
  transform: scale(1.1);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.stage-dot--pending {
  background-color: #909399 !important;
}

.stage-dot--in_progress {
  background-color: rgb(var(--primary-color)) !important;
}

.stage-dot--completed {
  background-color: #67c23a !important;
}

.stage-dot--exception {
  background-color: #f56c6c !important;
}

.stage-dot--current {
  box-shadow: 0 0 0 4px rgba(0, 136, 254, 0.2);
}

/* 完成勾选 */
.stage-check {
  position: absolute;
  bottom: -2px;
  right: -2px;
  width: 16px;
  height: 16px;
  background-color: rgb(var(--container-bg-color));
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #67c23a;
}

/* 异常标记 */
.anomaly-badge {
  position: absolute;
  top: -4px;
  right: -4px;
}

/* 阶段名称 */
.stage-name {
  margin-top: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--n-text-color);
  text-align: center;
}

/* 连接线 */
.stage-line {
  position: absolute;
  top: 20px;
  left: calc(50% + 20px);
  width: calc(100% - 40px);
  height: 2px;
  background-color: #e0e0e0;
  z-index: 0;
}

.stage-line--completed {
  background-color: #67c23a;
}

/* Tooltip样式 */
.tooltip-status {
  font-size: 12px;
  color: var(--text-3);
}

.tooltip-anomaly {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #f56c6c;
  margin-top: 4px;
}

/* 阶段详情卡片 */
.stages-card {
  margin-top: 16px;
}

.stage-detail-card {
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}

.stage-detail-card:hover {
  border-color: var(--n-primary-color);
}

.stage-detail-card--active {
  border-color: var(--n-primary-color);
  background-color: rgba(0, 136, 254, 0.04);
}

.stage-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stage-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 20px;
}

.stage-info {
  flex: 1;
}

.stage-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 15px;
}

.stage-desc {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

.stage-stats {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: 100%;
  justify-content: center;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}

.stat-item .n-icon {
  color: var(--text-3);
}

.stage-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  gap: 8px;
  height: 100%;
}

/* 异常项 */
.anomaly-item {
  padding: 8px;
  background-color: rgba(245, 108, 108, 0.1);
  border-radius: 4px;
}

.anomaly-title {
  font-weight: 500;
}

/* 事件内容 */
.event-content {
  margin-top: 8px;
}

.event-description {
  margin: 0;
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
}

.event-meta {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-3);
}

/* 文档卡片 */
.document-card {
  width: 180px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  overflow: hidden;
  background-color: var(--hover-bg-color);
  transition:
    border-color 0.2s,
    box-shadow 0.2s;
}

.document-card:hover {
  border-color: var(--n-primary-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.document-thumb {
  width: 100%;
  height: 60px;
  background-color: var(--hover-bg-color);
  display: flex;
  align-items: center;
  justify-content: center;
}

.document-icon {
  color: var(--text-3);
}

.document-info {
  padding: 8px;
}

.document-name {
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.document-meta {
  font-size: 11px;
  color: var(--text-3);
  margin-top: 2px;
}

.document-actions {
  padding: 0 8px 8px;
  justify-content: center;
}
</style>
