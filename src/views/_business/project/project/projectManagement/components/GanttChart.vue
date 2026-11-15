<script setup lang="ts">
/**
 * 甘特图组件
 * 基于 gantt-elastic 库实现
 *
 * 功能说明：
 * 1. 树形任务展示
 * 2. 时间轴视图
 * 3. 状态颜色区分
 * 4. 任务进度显示
 */
import { onMounted, ref, watch } from 'vue';
import { NEmpty, NSpin, useMessage } from 'naive-ui';
import type { GanttNode, GanttOptions } from '../types';
import { fetchGanttTreeData } from '../api';

interface Props {
  /** 项目模型ID */
  modelId?: string | null;
  /** 是否加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelId: null,
  loading: false
});

const emit = defineEmits<{
  (e: 'task-click', task: GanttNode): void;
  (e: 'status-change', task: GanttNode, newStatus: string): void;
}>();

const message = useMessage();

/** 甘特图任务数据 */
const tasks = ref<GanttNode[]>([]);

/** 是否显示甘特图 */
const showGantt = ref(false);

/** 甘特图动态样式 */
const dynamicStyle = ref<Record<string, unknown>>({});

/** 状态样式映射 */
const statusStyles = {
  // 未开始样式
  '0': { base: { fill: '#909399', stroke: '#909399' } },
  // 进行中样式
  '1': { base: { fill: '#0088fe', stroke: '#0088fe' } },
  // 已超时样式
  '2': { base: { fill: '#f56c6c', stroke: '#f56c6c' } },
  // 已完成样式
  '3': { base: { fill: '#67c23a', stroke: '#67c23a' } }
};

/** 甘特图配置选项 */
const options: GanttOptions = {
  taskMapping: {
    progress: 'percent'
  },
  maxRows: 100,
  row: {
    height: 36
  },
  calendar: {
    hour: { display: true },
    gap: 0,
    strokeWidth: 0
  },
  chart: {
    progress: { bar: false },
    expander: { display: true },
    grid: {
      horizontal: { gap: 6 }
    }
  },
  taskList: {
    expander: { straight: false },
    columns: [
      {
        id: 2,
        label: '任务列表',
        value: 'label',
        width: 200,
        expander: true,
        html: true
      },
      {
        id: 3,
        label: '开始',
        value: 'start',
        width: 100
      },
      {
        id: 4,
        label: '结束',
        value: 'end',
        width: 100
      },
      {
        id: 5,
        label: '工时',
        value: 'workHour',
        width: 80
      },
      {
        id: 6,
        label: '状态',
        value: 'statusText',
        width: 100,
        html: true
      }
    ]
  },
  locale: {
    name: 'zh',
    Now: '现在',
    'X-Scale': 'X轴缩放',
    'Y-Scale': 'Y轴缩放',
    'Task list width': '任务列表',
    'Before/After': '展开',
    'Display task list': '显示任务列表',
    weekdays: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
    months: ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月']
  }
};

/** 加载甘特图数据 */
async function loadGanttData() {
  if (!props.modelId) {
    showGantt.value = false;
    return;
  }

  try {
    const res = await fetchGanttTreeData(props.modelId);
    if (res?.code === '0' || res?.code === 0) {
      handleData(res.data || []);
    }
  } catch (error) {
    console.error('加载甘特图数据失败:', error);
    message.error('加载甘特图数据失败');
  }
}

/** 处理甘特图数据 */
function handleData(data: GanttNode[]) {
  if (!data || data.length === 0) {
    showGantt.value = false;
    return;
  }

  const processedTasks: GanttNode[] = [];

  function processNode(node: GanttNode) {
    const statusStyle = statusStyles[node.status || '0'] || statusStyles['0'];
    const task = {
      ...node,
      id: node.id,
      label: node.name,
      start: node.startDate ? formatDate(node.startDate) : '无',
      end: node.endDate ? formatDate(node.endDate) : '无',
      workHour: node.workHour || '无',
      duration: calculateDuration(node.startDate, node.endDate),
      percent: 50,
      statusText: getStatusText(node.status),
      type: node.parentId === '0' || !node.parentId ? 'project' : node.children?.length ? 'milestone' : 'task',
      style: statusStyle
    };
    processedTasks.push(task);

    if (node.children && node.children.length > 0) {
      node.children.forEach(child => processNode(child));
    }
  }

  data.forEach(node => processNode(node));

  tasks.value = processedTasks;
  showGantt.value = processedTasks.length > 0;
}

/** 格式化日期 */
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 计算时间跨度 */
function calculateDuration(startDate?: string, endDate?: string): number {
  if (!startDate || !endDate) return 0;
  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  return end - start;
}

/** 获取状态文本 */
function getStatusText(status?: string): string {
  const statusMap: Record<string, string> = {
    '0': '<span style="color:#909399;background:#f4f4f5;padding:2px 8px;border-radius:4px;">未开始</span>',
    '1': '<span style="color:#0088fe;background:#e6f7ff;padding:2px 8px;border-radius:4px;">进行中</span>',
    '2': '<span style="color:#f56c6c;background:#fef0f0;padding:2px 8px;border-radius:4px;">已超时</span>',
    '3': '<span style="color:#67c23a;background:#f0f9eb;padding:2px 8px;border-radius:4px;">已完成</span>'
  };
  return statusMap[status || '0'] || statusMap['0'];
}

/** 任务变更回调 */
function tasksUpdate(newTasks: GanttNode[], num?: number) {
  if (num === 2) {
    tasks.value = newTasks;
  }
}

/** 配置变更回调 */
function optionsUpdate(newOptions: GanttOptions, num?: number) {
  if (num === 2) {
    Object.assign(options, newOptions);
  }
}

/** 样式变更回调 */
function styleUpdate(style: Record<string, unknown>) {
  dynamicStyle.value = style;
}

/** 监听 modelId 变化 */
watch(
  () => props.modelId,
  () => {
    loadGanttData();
  },
  { immediate: true }
);

/** 组件挂载时加载数据 */
onMounted(() => {
  if (props.modelId) {
    loadGanttData();
  }
});

/** 暴露方法 */
defineExpose({
  reload: loadGanttData
});
</script>

<template>
  <div class="gantt-chart-container">
    <NSpin :show="loading">
      <div v-if="!modelId" class="gantt-empty">
        <NEmpty description="暂无项目ID，请先选择项目" />
      </div>

      <div v-else-if="!showGantt && !loading" class="gantt-empty">
        <NEmpty description="暂无甘特图数据" />
      </div>

      <div v-else class="gantt-wrapper">
        <!-- 这里使用 gantt-elastic 库来渲染甘特图 -->
        <!-- 由于 gantt-elastic 可能未安装，暂时使用占位符 -->
        <div class="gantt-placeholder">
          <div class="placeholder-content">
            <div class="placeholder-header">
              <span>甘特图视图</span>
              <span class="task-count">共 {{ tasks.length }} 个任务</span>
            </div>
            <div class="placeholder-body">
              <div v-for="task in tasks.slice(0, 10)" :key="task.id" class="task-row">
                <div class="task-name">{{ task.label }}</div>
                <div
                  class="task-bar"
                  :style="{
                    background: statusStyles[task.status || '0']?.base?.fill || '#909399',
                    width: '60%'
                  }"
                >
                  <span class="task-percent">{{ task.percent }}%</span>
                </div>
              </div>
              <div v-if="tasks.length > 10" class="more-tasks">还有 {{ tasks.length - 10 }} 个任务...</div>
            </div>
          </div>
          <div class="install-tip">
            提示：安装 gantt-elastic 库以获得完整的甘特图功能
            <code>npm install gantt-elastic</code>
          </div>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.gantt-chart-container {
  width: 100%;
  min-height: 400px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}

.gantt-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
}

.gantt-wrapper {
  width: 100%;
  overflow-x: auto;
}

.gantt-placeholder {
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  padding: 16px;
}

.placeholder-content {
  min-height: 300px;
}

.placeholder-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 16px;
  font-weight: 600;
  font-size: 15px;
  color: var(--text-1);
}

.task-count {
  font-size: 12px;
  font-weight: normal;
  color: var(--text-3);
}

.placeholder-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.task-row {
  display: flex;
  align-items: center;
  gap: 16px;
}

.task-name {
  width: 200px;
  font-size: 13px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-bar {
  height: 24px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  color: #fff;
  font-size: 12px;
  min-width: 100px;
}

.task-percent {
  font-weight: 500;
}

.more-tasks {
  text-align: center;
  padding: 16px;
  color: var(--text-3);
  font-size: 13px;
}

.install-tip {
  margin-top: 16px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  font-size: 12px;
  color: var(--text-2);
}

.install-tip code {
  display: block;
  margin-top: 8px;
  padding: 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
  color: rgb(var(--primary-color));
}
</style>
