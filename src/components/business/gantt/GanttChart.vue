<script setup lang="ts">
/**
 * 甘特图封装组件
 * @description 基于 @svar-ui/vue-gantt 封装，按需懒加载，不影响首屏性能
 * @usage 供任务、项目、日程、OKR 等模块复用
 *
 * 性能说明：
 * - 使用 defineAsyncComponent 动态导入，只有组件被实际渲染时才加载甘特图库
 * - 甘特图库体积较大（~500KB gzip），懒加载确保首页访问不受影响
 * - 首次进入甘特图页面时会有短暂加载，之后缓存复用
 */
import { computed, defineAsyncComponent, h } from 'vue';
import { NSpin } from 'naive-ui';
// 引入甘特图样式（随组件懒加载，不影响首屏）
import '@svar-ui/vue-gantt/style.css';
import type { GanttChartEmits, GanttChartProps, GanttColumn, GanttLink, GanttScale, GanttTask } from './types';

// ========== Props ==========
const props = withDefaults(defineProps<GanttChartProps>(), {
  links: () => [],
  scales: undefined,
  columns: undefined,
  theme: 'willow',
  height: 500,
  showToolbar: false,
  readonly: false,
  loading: false
});

// ========== Emits ==========
const emit = defineEmits<GanttChartEmits>();

/**
 * 加载占位：本项目是 runtime-only 构建（不带模板编译器），
 * 早先用 `{ template: '<div…><NSpin/></div>', components: { NSpin } }` 的写法
 * 在浏览器里只会拿到一条警告并渲染空白，加载中根本看不到转圈，改成 h() 渲染函数。
 */
const SpinCenter = () =>
  h(NSpin, { size: 'large', style: 'height:100%;display:flex;align-items:center;justify-content:center' });

// ========== 动态导入甘特图组件（懒加载核心） ==========
// 这样写的好处：打包时会把 @svar-ui/vue-gantt 单独拆成一个 chunk，
// 只有当 GanttChart 组件被实际渲染时才会下载这个 chunk
const Gantt = defineAsyncComponent({
  loader: async () => {
    const mod = await import('@svar-ui/vue-gantt');
    return mod.Gantt;
  },
  // 加载中显示
  loadingComponent: SpinCenter,
  delay: 200 // 200ms 内加载完不显示 loading
});

const Willow = defineAsyncComponent({
  loader: async () => {
    const mod = await import('@svar-ui/vue-gantt');
    return mod.Willow;
  }
});

const WillowDark = defineAsyncComponent({
  loader: async () => {
    const mod = await import('@svar-ui/vue-gantt');
    return mod.WillowDark;
  }
});

// ========== 默认时间刻度 ==========
const defaultScales = computed<GanttScale[]>(() => [
  { unit: 'month', step: 1, format: '%Y年%m月' },
  { unit: 'day', step: 1, format: '%d' }
]);

// ========== 默认表格列 ==========
const defaultColumns = computed<GanttColumn[]>(() => [
  { id: 'text', header: '任务名称', width: 200, editor: 'text' },
  { id: 'start', header: '开始日期', width: 120, editor: 'datepicker' },
  { id: 'end', header: '结束日期', width: 120, editor: 'datepicker' },
  { id: 'progress', header: '进度', width: 80, editor: 'none' }
]);

// ========== 计算属性 ==========
const scaleConfig = computed(() => props.scales || defaultScales.value);
const columnConfig = computed(() => props.columns || defaultColumns.value);
const containerStyle = computed(() => ({
  height: typeof props.height === 'number' ? `${props.height}px` : props.height,
  width: '100%'
}));

// ========== 事件转发 ==========
function handleTaskUpdate(task: GanttTask) {
  emit('task-update', task);
}
function handleTaskAdd(task: GanttTask) {
  emit('task-add', task);
}
function handleTaskDelete(task: GanttTask) {
  emit('task-delete', task);
}
function handleLinkUpdate(link: GanttLink) {
  emit('link-update', link);
}
function handleLinkDelete(link: GanttLink) {
  emit('link-delete', link);
}
function handleTaskClick(task: GanttTask) {
  emit('task-click', task);
}
</script>

<template>
  <div class="gantt-chart-container" :style="containerStyle">
    <NSpin :show="loading" size="large">
      <Willow v-if="theme === 'willow'">
        <Gantt
          :tasks="tasks"
          :links="links"
          :scales="scaleConfig"
          :columns="columnConfig"
          :readonly="readonly"
          @task-update="handleTaskUpdate"
          @task-add="handleTaskAdd"
          @task-delete="handleTaskDelete"
          @link-update="handleLinkUpdate"
          @link-delete="handleLinkDelete"
          @task-click="handleTaskClick"
        />
      </Willow>
      <WillowDark v-else>
        <Gantt
          :tasks="tasks"
          :links="links"
          :scales="scaleConfig"
          :columns="columnConfig"
          :readonly="readonly"
          @task-update="handleTaskUpdate"
          @task-add="handleTaskAdd"
          @task-delete="handleTaskDelete"
          @link-update="handleLinkUpdate"
          @link-delete="handleLinkDelete"
          @task-click="handleTaskClick"
        />
      </WillowDark>
    </NSpin>
  </div>
</template>

<style scoped>
.gantt-chart-container {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  background: var(--surface-bg-color);
}

/* 确保甘特图占满容器 */
.gantt-chart-container :deep(.wx-gantt),
.gantt-chart-container :deep(.gantt-container) {
  width: 100%;
  height: 100%;
}
</style>
