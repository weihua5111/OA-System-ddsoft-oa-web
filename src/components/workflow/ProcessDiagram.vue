/** * ProcessDiagram - 流程图组件 * * 功能: * 1. 显示流程进度图 * 2. 高亮当前步骤 * 3. 显示已完成和待处理步骤 * 4.
SVG渲染 */
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { NEmpty, NSpin, NTooltip, useMessage } from 'naive-ui';
import type { FlowStep, StepStatus } from '@/service/api/workflow/types';

/** 运行时步骤对象可能携带旧字段 stepId/stepName（服务端类型仅声明 id/name），本地交叉补齐读取面 */
type DiagramFlowStep = FlowStep & { stepId?: string; stepName?: string };

const props = withDefaults(defineProps<Props>(), {
  steps: () => [],
  currentStepId: '',
  definitionId: '',
  showDetails: true,
  direction: 'horizontal',
  height: 200,
  loading: false
});

const emit = defineEmits<{
  (e: 'nodeClick', step: FlowStep): void;
  (e: 'refresh'): void;
}>();

defineOptions({ name: 'ProcessDiagram' });

interface DiagramNode {
  id: string;
  name: string;
  status: StepStatus;
  assigneeName?: string;
  startTime?: string;
  endTime?: string;
  opinion?: string;
  index: number;
}

interface Props {
  /** 步骤列表 */
  steps?: DiagramFlowStep[];
  /** 当前步骤ID */
  currentStepId?: string;
  /** 流程定义ID */
  definitionId?: string;
  /** 是否显示节点详情 */
  showDetails?: boolean;
  /** 布局方向 */
  direction?: 'horizontal' | 'vertical';
  /** 高度 */
  height?: string | number;
  /** 加载状态 */
  loading?: boolean;
}

const message = useMessage();

// 内部状态
const svgRef = ref<SVGSVGElement | null>(null);

// 步骤节点尺寸
const nodeWidth = 120;
const nodeHeight = 60;
const nodeGap = 60;
const lineLength = 40;

// 状态颜色
const statusColors: Record<StepStatus, { bg: string; border: string; text: string }> = {
  pending: { bg: '#f5f5f5', border: '#d9d9d9', text: '#8c8c8c' },
  current: { bg: '#e6f7ff', border: '#1890ff', text: '#1890ff' },
  completed: { bg: '#f6ffed', border: '#52c41a', text: '#52c41a' },
  rejected: { bg: '#fff2e8', border: '#ff4d4f', text: '#ff4d4f' },
  skipped: { bg: '#fff7e6', border: '#faad14', text: '#faad14' },
  // 服务端 StepStatus 还包含 process/wait/finish 三个别名，补齐 Record 完整性，视觉沿用近似状态
  process: { bg: '#e6f7ff', border: '#1890ff', text: '#1890ff' },
  wait: { bg: '#f5f5f5', border: '#d9d9d9', text: '#8c8c8c' },
  finish: { bg: '#f6ffed', border: '#52c41a', text: '#52c41a' }
};

// 状态图标
const statusIcons: Record<StepStatus, string> = {
  pending: 'material-symbols:radio-button-unchecked',
  current: 'material-symbols:radio-button-checked',
  completed: 'material-symbols:check-circle',
  rejected: 'material-symbols:cancel',
  skipped: 'material-symbols:skip-next',
  process: 'material-symbols:radio-button-checked',
  wait: 'material-symbols:radio-button-unchecked',
  finish: 'material-symbols:check-circle'
};

// 状态文本
const statusText: Record<StepStatus, string> = {
  pending: '待处理',
  current: '进行中',
  completed: '已完成',
  rejected: '已驳回',
  skipped: '已跳过',
  process: '进行中',
  wait: '未到达',
  finish: '已办'
};

// 转换步骤数据为节点
const nodes = computed<DiagramNode[]>(() => {
  return props.steps.map((step, index) => ({
    id: step.stepId || step.id,
    name: step.name || step.stepName || `步骤 ${index + 1}`,
    status: getNodeStatus(step, index),
    assigneeName: step.assigneeName,
    startTime: step.startTime,
    endTime: step.endTime,
    opinion: step.opinion,
    index
  }));
});

// 获取节点状态
function getNodeStatus(step: DiagramFlowStep, index: number): StepStatus {
  if (step.status) return step.status;

  // 根据当前步骤ID判断
  if (props.currentStepId) {
    if (step.stepId === props.currentStepId || step.id === props.currentStepId) {
      return 'current';
    }
    // 找到当前步骤的索引
    const currentIndex = props.steps.findIndex(s => s.stepId === props.currentStepId || s.id === props.currentStepId);
    if (currentIndex !== -1 && index < currentIndex) {
      return 'completed';
    }
  }

  return 'pending';
}

// 计算SVG尺寸
const svgSize = computed(() => {
  const count = nodes.value.length;
  if (count === 0) return { width: 400, height: 200 };

  if (props.direction === 'horizontal') {
    const width = count * nodeWidth + (count - 1) * (lineLength + nodeGap) + 40;
    const height = nodeHeight + 80;
    return { width, height };
  }
  const width = nodeWidth + 40;
  const height = count * nodeHeight + (count - 1) * (lineLength + nodeGap) + 40;
  return { width, height };
});

// 计算节点位置
function getNodePosition(index: number): { x: number; y: number } {
  if (props.direction === 'horizontal') {
    return {
      x: 20 + index * (nodeWidth + lineLength + nodeGap),
      y: 20
    };
  }
  return {
    x: 20,
    y: 20 + index * (nodeHeight + lineLength + nodeGap)
  };
}

// 获取连线端点
function getLinePoints(index: number): { x1: number; y1: number; x2: number; y2: number } {
  const pos = getNodePosition(index);
  const nextPos = getNodePosition(index + 1);

  if (props.direction === 'horizontal') {
    return {
      x1: pos.x + nodeWidth,
      y1: pos.y + nodeHeight / 2,
      x2: nextPos.x,
      y2: nextPos.y + nodeHeight / 2
    };
  }
  return {
    x1: pos.x + nodeWidth / 2,
    y1: pos.y + nodeHeight,
    x2: nextPos.x + nodeWidth / 2,
    y2: nextPos.y
  };
}

// 获取节点颜色
function getNodeColor(node: DiagramNode) {
  return statusColors[node.status];
}

// 获取箭头多边形的点坐标
function getArrowPoints(index: number): string {
  const linePoints = getLinePoints(index);
  const arrowSize = 8;

  if (props.direction === 'horizontal') {
    const x = linePoints.x2;
    const y = linePoints.y2;
    return `${x},${y - arrowSize} ${x - arrowSize * 1.5},${y - arrowSize / 2} ${x - arrowSize * 1.5},${y + arrowSize / 2}`;
  }
  const x = linePoints.x2;
  const y = linePoints.y2;
  return `${x - arrowSize},${y} ${x - arrowSize / 2},${y - arrowSize * 1.5} ${x + arrowSize / 2},${y - arrowSize * 1.5}`;
}

// 点击节点
function handleNodeClick(node: DiagramNode) {
  const step = props.steps.find(s => s.stepId === node.id || s.id === node.id);
  if (step) {
    emit('nodeClick', step);
  }
}

// 格式化日期
function formatDate(dateStr?: string): string {
  if (!dateStr) return '-';
  try {
    const date = new Date(dateStr);
    return `${date.getMonth() + 1}/${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  } catch {
    return dateStr;
  }
}

// 暴露方法
defineExpose({
  refresh: () => emit('refresh'),
  getArrowPoints,
  getNodeStatus,
  getNodePosition,
  getLinePoints,
  getNodeColor
});
</script>

<template>
  <div class="process-diagram" :style="{ height: typeof height === 'number' ? `${height}px` : height }">
    <NSpin :show="loading">
      <div v-if="nodes.length > 0" class="diagram-wrapper">
        <svg
          ref="svgRef"
          :width="svgSize.width"
          :height="svgSize.height"
          :viewBox="`0 0 ${svgSize.width} ${svgSize.height}`"
          class="diagram-svg"
        >
          <!-- 连线 -->
          <g class="lines">
            <template v-for="(node, index) in nodes" :key="`line-${node.id}`">
              <g v-if="index < nodes.length - 1">
                <!-- 线段 -->
                <line
                  :x1="getLinePoints(index).x1"
                  :y1="getLinePoints(index).y1"
                  :x2="getLinePoints(index).x2 - (direction === 'horizontal' ? 30 : 0)"
                  :y2="getLinePoints(index).y2"
                  :stroke="statusColors[nodes[index + 1].status].border"
                  stroke-width="2"
                  :stroke-dasharray="nodes[index + 1].status === 'pending' ? '5,5' : 'none'"
                />
                <!-- 箭头 -->
                <polygon :points="getArrowPoints(index)" :fill="statusColors[nodes[index + 1].status].border" />
              </g>
            </template>
          </g>

          <!-- 节点 -->
          <g class="nodes">
            <g
              v-for="node in nodes"
              :key="node.id"
              :transform="`translate(${getNodePosition(node.index).x}, ${getNodePosition(node.index).y})`"
              class="node"
              :class="[`status-${node.status}`]"
              @click="handleNodeClick(node)"
            >
              <!-- 节点背景 -->
              <rect
                width="120"
                height="60"
                rx="6"
                :fill="getNodeColor(node).bg"
                :stroke="getNodeColor(node).border"
                stroke-width="2"
                class="node-bg"
              />

              <!-- 当前步骤高亮动画 -->
              <rect
                v-if="node.status === 'current'"
                width="120"
                height="60"
                rx="6"
                fill="none"
                :stroke="getNodeColor(node).border"
                stroke-width="2"
                class="node-highlight"
              />

              <!-- 状态图标 -->
              <text x="15" y="35" class="node-icon" :fill="getNodeColor(node).text">
                {{ node.index + 1 }}
              </text>

              <!-- 节点名称 -->
              <text x="35" y="28" class="node-name" :fill="getNodeColor(node).text">
                {{ node.name.length > 8 ? node.name.substring(0, 8) + '...' : node.name }}
              </text>

              <!-- 办理人 -->
              <text x="35" y="46" class="node-assignee" fill="#8c8c8c">
                {{ node.assigneeName || '待分配' }}
              </text>
            </g>
          </g>
        </svg>

        <!-- 详情面板 -->
        <div v-if="showDetails && nodes.length > 0" class="details-panel">
          <div
            v-for="node in nodes"
            :key="`detail-${node.id}`"
            class="detail-item"
            :class="{ active: node.status === 'current' }"
            role="button"
            tabindex="0"
            @click="handleNodeClick(node)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="detail-header">
              <span class="detail-index">{{ node.index + 1 }}</span>
              <span class="detail-name">{{ node.name }}</span>
              <NTooltip>
                <template #trigger>
                  <span class="detail-status" :style="{ color: getNodeColor(node).text }">
                    <Icon :icon="statusIcons[node.status]" aria-hidden="true" />
                    {{ statusText[node.status] }}
                  </span>
                </template>
                {{ node.assigneeName || '待分配' }}
              </NTooltip>
            </div>
            <div v-if="node.opinion" class="detail-opinion">
              {{ node.opinion }}
            </div>
            <div class="detail-time">
              <span>{{ formatDate(node.startTime) }}</span>
              <span v-if="node.endTime">→ {{ formatDate(node.endTime) }}</span>
            </div>
          </div>
        </div>
      </div>

      <NEmpty v-else-if="!loading" description="暂无流程步骤" />
    </NSpin>
  </div>
</template>

<style scoped>
.process-diagram {
  width: 100%;
  overflow: auto;
  padding: 16px;
}

.diagram-wrapper {
  display: flex;
  gap: 24px;
}

.diagram-svg {
  flex-shrink: 0;
}

.node {
  cursor: pointer;
  transition: transform 0.2s;
}

.node:hover {
  transform: translateY(-2px);
}

.node-bg {
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.node:hover .node-bg {
  filter: brightness(0.95);
}

.node-icon {
  font-size: 16px;
  font-weight: bold;
}

.node-name {
  font-size: 13px;
  font-weight: 500;
}

.node-assignee {
  font-size: 11px;
}

.node-highlight {
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
  100% {
    opacity: 1;
  }
}

.details-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 200px;
}

.detail-item {
  padding: 12px;
  background: var(--rich-table-header-bg);
  border-radius: 8px;
  border-left: 3px solid var(--n-border-color);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.detail-item:hover {
  background: var(--n-color-pressed);
}

.detail-item.active {
  border-left-color: var(--n-primary-color);
  background: var(--n-primary-color-supplimentary);
}

.detail-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.detail-index {
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--n-primary-color);
  color: white;
  border-radius: 50%;
  font-size: 12px;
  font-weight: bold;
}

.detail-name {
  flex: 1;
  font-size: 13px;
  font-weight: 500;
}

.detail-status {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}

.detail-opinion {
  font-size: 12px;
  color: var(--n-text-color-2);
  margin: 4px 0;
  padding-left: 28px;
}

.detail-time {
  font-size: 11px;
  color: var(--n-text-color-3);
  padding-left: 28px;
}
</style>
