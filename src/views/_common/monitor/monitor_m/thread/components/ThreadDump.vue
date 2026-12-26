<script setup lang="ts">
/**
 * 线程堆栈组件 - Thread Dump
 *
 * 功能：
 * 1. 显示线程堆栈信息
 * 2. 搜索过滤堆栈
 * 3. 导出线程dump
 * 4. 查看完整dump文本
 */
import { computed, defineOptions, onMounted, onUnmounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NEmpty,
  NInput,
  NModal,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import type { TagProps } from 'naive-ui';
import { CopyOutline, DownloadOutline, RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import {
  type ThreadInfo,
  type ThreadStackInfo,
  type ThreadState,
  fetchHotThreads,
  fetchThreadDump,
  fetchThreadStack,
  threadStateMap
} from '@/service/api/monitor/thread';
import * as echarts from '@/utils/echarts';

defineProps<{
  loading?: boolean;
}>();

defineOptions({ name: 'ThreadDump' });

const message = useMessage();

// 状态
const stackLoading = ref(false);
const threadStacks = ref<ThreadStackInfo[]>([]);
const hotThreads = ref<ThreadInfo[]>([]);
const searchKeyword = ref('');
const showOnlyBlocked = ref(false);
const showDumpModal = ref(false);
const dumpText = ref('');

// 图表相关
const stateChartRef = ref<HTMLDivElement | null>(null);
let stateChartInstance: echarts.ECharts | null = null;

// 计算属性
const filteredStacks = computed(() => {
  let result = threadStacks.value;

  // 关键词过滤
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      stack =>
        stack.threadName?.toLowerCase().includes(keyword) ||
        stack.stackFrames.some(
          frame => frame.className?.toLowerCase().includes(keyword) || frame.methodName?.toLowerCase().includes(keyword)
        )
    );
  }

  // 只显示阻塞线程
  if (showOnlyBlocked.value) {
    result = result.filter(stack => stack.threadState === 'BLOCKED');
  }

  return result;
});

// 线程状态统计
const stateStats = computed(() => {
  const stats: Record<string, number> = {};
  threadStacks.value.forEach(stack => {
    const state = stack.threadState;
    stats[state] = (stats[state] || 0) + 1;
  });
  return Object.entries(stats).map(([state, count]) => ({
    state,
    count,
    label: threadStateMap[state as ThreadState]?.label || state,
    color: threadStateMap[state as ThreadState]?.color || '#909399'
  }));
});

// 方法

/** 加载线程堆栈 */
async function loadThreadStacks() {
  stackLoading.value = true;
  try {
    const res = await fetchThreadStack();
    threadStacks.value = Array.isArray(res?.data) ? (res.data as any) : [];
    if (!res?.data && res?.error) message.error('获取线程堆栈失败');
  } catch {
    threadStacks.value = [];
  } finally {
    stackLoading.value = false;
    updateStateChart();
  }
}

/** 加载热点线程 */
async function loadHotThreads() {
  try {
    const res = await fetchHotThreads(10);
    hotThreads.value = Array.isArray(res?.data) ? (res.data as any) : [];
  } catch {
    hotThreads.value = [];
  }
}

/** 初始化状态图表 */
function initStateChart() {
  if (!stateChartRef.value) return;

  stateChartInstance = echarts.init(stateChartRef.value);
  updateStateChart();
}

/** 更新状态图表 */
function updateStateChart() {
  if (!stateChartInstance) return;

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      left: 'left',
      top: 'middle'
    },
    series: [
      {
        name: '线程状态',
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['60%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: '{b}\n{c}'
        },
        data: stateStats.value.map(stat => ({
          name: stat.label,
          value: stat.count,
          itemStyle: { color: stat.color }
        }))
      }
    ]
  };

  stateChartInstance.setOption(option);
}

/** 窗口响应 */
function handleResize() {
  stateChartInstance?.resize();
}

/** 获取线程状态标签类型 */
function getStateTagType(state: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    RUNNABLE: 'success',
    WAITING: 'warning',
    TIMED_WAITING: 'default',
    BLOCKED: 'error',
    NEW: 'info'
  };
  return typeMap[state] || 'default';
}

/** 刷新 */
function handleRefresh() {
  loadThreadStacks();
  loadHotThreads();
  message.success('刷新成功');
}

/** 导出Dump */
async function handleExportDump() {
  try {
    const res = await fetchThreadDump();
    const text = typeof res?.data === 'string' ? res.data : '';
    if (text) {
      dumpText.value = text;
      showDumpModal.value = true;
    } else {
      message.error('获取线程 Dump 失败');
    }
  } catch {
    message.error('导出失败');
  }
}

/** 复制Dump */
function copyDump() {
  navigator.clipboard
    .writeText(dumpText.value)
    .then(() => {
      message.success('已复制到剪贴板');
    })
    .catch(() => {
      message.error('复制失败');
    });
}

/** 下载Dump */
function downloadDump() {
  const blob = new Blob([dumpText.value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `thread-dump-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  message.success('下载成功');
}

// 生命周期
onMounted(() => {
  loadThreadStacks();
  loadHotThreads();
  initStateChart();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  stateChartInstance?.dispose();
});

const formatCpuTime = (cpuTimeNanos?: string | number) => {
  // 后端字段类型为 string | number，统一转数值；number 入参行为与原先完全一致
  const nanos = Number(cpuTimeNanos);
  if (!nanos) return '-';
  return `${(nanos / 1000000).toFixed(0)}ms`;
};
</script>

<template>
  <div class="thread-dump">
    <!-- 控制栏 -->
    <div class="control-bar">
      <NSpace>
        <NInput v-model:value="searchKeyword" placeholder="搜索类名/方法名/线程名" clearable style="width: 250px">
          <template #prefix>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
        </NInput>
        <div class="flex items-center gap-2">
          <span class="text-sm">只显示阻塞</span>
          <NSwitch v-model:value="showOnlyBlocked" />
        </div>
      </NSpace>
      <NSpace>
        <NButton size="small" @click="handleExportDump">
          <template #icon>
            <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
          </template>
          导出Dump
        </NButton>
        <NButton size="small" type="primary" :loading="stackLoading" @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          刷新
        </NButton>
      </NSpace>
    </div>

    <!-- 统计信息 -->
    <div class="stats-info">
      <NTag type="info" size="small">共 {{ filteredStacks.length }} 个线程</NTag>
      <NTag v-for="stat in stateStats" :key="stat.state" :type="getStateTagType(stat.state) as TagProps['type']" size="small">
        {{ stat.label }}: {{ stat.count }}
      </NTag>
    </div>

    <!-- 内容区域 -->
    <NSpin :show="stackLoading">
      <div class="content-grid">
        <!-- 线程堆栈列表 -->
        <div class="stack-list">
          <NCard title="线程堆栈" size="small">
            <template #header-extra>
              <NTag type="info" size="small">{{ filteredStacks.length }} 个</NTag>
            </template>

            <NCollapse v-if="filteredStacks.length > 0" accordion>
              <NCollapseItem
                v-for="stack in filteredStacks"
                :key="stack.threadId"
                :title="stack.threadName"
                :name="stack.threadId"
              >
                <template #header>
                  <div class="w-full flex items-center gap-2">
                    <NTag :type="getStateTagType(stack.threadState) as TagProps['type']" size="small">
                      {{ threadStateMap[stack.threadState as ThreadState]?.label || stack.threadState }}
                    </NTag>
                    <span class="flex-1 truncate">{{ stack.threadName }}</span>
                    <NTag type="info" size="small">{{ stack.threadId }}</NTag>
                  </div>
                </template>
                <div class="stack-content">
                  <div class="stack-frames">
                    <div
                      v-for="(frame, index) in stack.stackFrames"
                      :key="index"
                      class="stack-frame"
                      :class="{ 'native-method': frame.nativeMethod }"
                    >
                      <span class="frame-index">{{ index + 1 }}</span>
                      <span class="frame-content">
                        at
                        <span class="frame-class">{{ frame.className }}</span>
                        .
                        <span class="frame-method">{{ frame.methodName }}</span>
                        <span class="frame-location">
                          ({{ frame.fileName || 'Unknown' }}:{{ frame.lineNumber || '?' }})
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </NCollapseItem>
            </NCollapse>
            <NEmpty v-else description="暂无堆栈数据" />
          </NCard>
        </div>

        <!-- 状态分布图表 -->
        <div class="state-chart">
          <NCard title="线程状态分布" size="small">
            <div ref="stateChartRef" class="chart-container"></div>
          </NCard>

          <!-- 热点线程 -->
          <NCard title="热点线程 TOP10" size="small" class="mt-4">
            <div v-if="hotThreads.length > 0" class="hot-threads">
              <div v-for="(thread, index) in hotThreads.slice(0, 10)" :key="thread.threadId" class="hot-thread-item">
                <span class="rank">{{ index + 1 }}</span>
                <NTag :type="getStateTagType(thread.state) as TagProps['type']" size="small">
                  {{ threadStateMap[thread.state as ThreadState]?.label || thread.state }}
                </NTag>
                <span class="thread-name">{{ thread.name }}</span>
                <span class="cpu-time">
                  {{ formatCpuTime(thread.cpuTimeNanos) }}
                </span>
              </div>
            </div>
            <NEmpty v-else description="暂无热点线程" />
          </NCard>
        </div>
      </div>
    </NSpin>

    <!-- Dump文本窗口 -->
    <NModal v-model:show="showDumpModal" preset="dialog" title="线程Dump文本" style="width: 800px; max-height: 80vh">
      <div class="dump-content">
        <pre>{{ dumpText }}</pre>
      </div>
      <template #action>
        <NSpace>
          <NButton @click="copyDump">
            <template #icon>
              <NIcon aria-hidden="true"><CopyOutline /></NIcon>
            </template>
            复制
          </NButton>
          <NButton @click="downloadDump">
            <template #icon>
              <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
            </template>
            下载
          </NButton>
          <NButton @click="showDumpModal = false">关闭</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.thread-dump {
  padding: 16px 0;
}

.control-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.stats-info {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.content-grid {
  display: grid;
  grid-template-columns: 1fr 400px;
  gap: 16px;
}

.stack-list {
  min-height: 400px;
}

.state-chart {
  position: sticky;
  top: 16px;
}

.chart-container {
  width: 100%;
  height: 300px;
}

.mt-4 {
  margin-top: 16px;
}

.hot-threads {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hot-thread-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.hot-thread-item .rank {
  width: 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  background: rgb(var(--primary-color));
  color: #fff;
  border-radius: 50%;
  font-size: 12px;
}

.hot-thread-item .thread-name {
  flex: 1;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hot-thread-item .cpu-time {
  font-size: 12px;
  color: var(--text-2);
}

.stack-content {
  background: var(--hover-bg-color);
  border-radius: 4px;
  padding: 12px;
  max-height: 400px;
  overflow-y: auto;
}

.stack-frames {
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.6;
}

.stack-frame {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 2px 0;
}

.stack-frame.native-method {
  color: var(--text-3);
}

.frame-index {
  color: var(--text-3);
  min-width: 20px;
  text-align: right;
}

.frame-class {
  color: #4a90d9;
}

.frame-method {
  color: var(--text-1);
}

.frame-location {
  color: var(--text-3);
}

.dump-content {
  background: #1e1e1e;
  color: #d4d4d4;
  padding: 16px;
  border-radius: 4px;
  max-height: 60vh;
  overflow: auto;
}

.dump-content pre {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-all;
}

.flex {
  display: flex;
}

.items-center {
  align-items: center;
}

.gap-2 {
  gap: 8px;
}

.text-sm {
  font-size: 12px;
}

.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.flex-1 {
  flex: 1;
}

@media (max-width: 1024px) {
  .content-grid {
    grid-template-columns: 1fr;
  }

  .state-chart {
    position: static;
  }
}
</style>
