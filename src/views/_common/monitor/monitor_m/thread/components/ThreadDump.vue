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
import { computed, defineOptions, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  NAlert,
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
import type { NTagType } from 'naive-ui';
import { CopyOutline, DownloadOutline, RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import * as echarts from 'echarts';
import type { ProjectType } from '@/service/api/monitor';
import {
  type ThreadInfo,
  type ThreadStackInfo,
  type ThreadState,
  fetchHotThreads,
  fetchThreadDump,
  fetchThreadStack,
  threadStateMap
} from '@/service/api/monitor/thread';

const props = defineProps<{
  project: ProjectType;
  loading: boolean;
}>();

defineOptions({ name: 'ThreadDump' });

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const threadStacks = ref<ThreadStackInfo[]>([]);
const hotThreads = ref<ThreadInfo[]>([]);
const searchKeyword = ref('');
const showOnlyBlocked = ref(false);
const showDumpModal = ref(false);
const dumpText = ref('');

// 图表相关
const stateChartRef = ref<HTMLDivElement | null>(null);
let stateChartInstance: echarts.ECharts | null = null;

// ==================== 计算属性 ====================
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

// ==================== 方法 ====================

/** 加载线程堆栈 */
async function loadThreadStacks() {
  loading.value = true;
  try {
    const res = await fetchThreadStack(props.project);
    if (res && res.length > 0) {
      threadStacks.value = res;
    } else {
      useMockData();
    }
  } catch {
    useMockData();
  } finally {
    loading.value = false;
    updateStateChart();
  }
}

/** 加载热点线程 */
async function loadHotThreads() {
  try {
    const res = await fetchHotThreads(props.project, 10);
    if (res) {
      hotThreads.value = res;
    } else {
      hotThreads.value = [];
    }
  } catch {
    hotThreads.value = [];
  }
}

/** 使用模拟数据 */
function useMockData() {
  threadStacks.value = [
    {
      threadId: 1,
      threadName: 'main',
      threadState: 'RUNNABLE',
      stackFrames: [
        { className: 'java.lang.Thread', methodName: 'run', fileName: 'Thread.java', lineNumber: 834 },
        { className: 'java.lang.Thread', methodName: 'run', fileName: 'FutureTask.java', lineNumber: 203 }
      ]
    },
    {
      threadId: 2,
      threadName: 'Reference Handler',
      threadState: 'WAITING',
      stackFrames: [
        { className: 'java.lang.Object', methodName: 'wait', lineNumber: -2, nativeMethod: true },
        { className: 'java.lang.ref.Reference', methodName: 'wait', fileName: 'Reference.java', lineNumber: 449 },
        {
          className: 'java.lang.ref.ReferenceQueue',
          methodName: 'remove',
          fileName: 'ReferenceQueue.java',
          lineNumber: 146
        },
        {
          className: 'java.lang.ref.ReferenceQueue',
          methodName: 'remove',
          fileName: 'ReferenceQueue.java',
          lineNumber: 292
        }
      ]
    },
    {
      threadId: 3,
      threadName: 'Finalizer',
      threadState: 'WAITING',
      stackFrames: [
        { className: 'java.lang.Object', methodName: 'wait', lineNumber: -2, nativeMethod: true },
        { className: 'java.lang.ref.Finalizer', methodName: 'access$200', fileName: 'Finalizer.java', lineNumber: 85 },
        {
          className: 'java.lang.ref.Finalizer',
          methodName: 'runFinalizer',
          fileName: 'Finalizer.java',
          lineNumber: 578
        }
      ]
    },
    {
      threadId: 10,
      threadName: 'pool-1-thread-1',
      threadState: 'BLOCKED',
      stackFrames: [
        { className: 'java.lang.Object', methodName: 'wait', lineNumber: -2, nativeMethod: true },
        { className: 'java.lang.Object', methodName: 'wait', fileName: 'Object.java', lineNumber: 502 },
        {
          className: 'com.example.service.OrderService',
          methodName: 'processOrder',
          fileName: 'OrderService.java',
          lineNumber: 145
        },
        {
          className: 'com.example.controller.OrderController',
          methodName: 'create',
          fileName: 'OrderController.java',
          lineNumber: 67
        }
      ]
    },
    {
      threadId: 11,
      threadName: 'pool-1-thread-2',
      threadState: 'BLOCKED',
      stackFrames: [
        { className: 'java.lang.Object', methodName: 'wait', lineNumber: -2, nativeMethod: true },
        { className: 'java.lang.Object', methodName: 'wait', fileName: 'Object.java', lineNumber: 502 },
        {
          className: 'com.example.service.InventoryService',
          methodName: 'checkStock',
          fileName: 'InventoryService.java',
          lineNumber: 89
        },
        {
          className: 'com.example.controller.InventoryController',
          methodName: 'check',
          fileName: 'InventoryController.java',
          lineNumber: 45
        }
      ]
    },
    {
      threadId: 12,
      threadName: 'pool-2-thread-1',
      threadState: 'TIMED_WAITING',
      stackFrames: [
        { className: 'java.lang.Thread', methodName: 'sleep', lineNumber: -2, nativeMethod: true },
        {
          className: 'java.util.concurrent.Executors',
          methodName: 'DelegatedScheduledExecutorService',
          fileName: 'Executors.java',
          lineNumber: 1185
        }
      ]
    },
    {
      threadId: 13,
      threadName: 'http-nio-8080-Acceptor',
      threadState: 'RUNNABLE',
      stackFrames: [
        { className: 'sun.nio.ch.ServerSocketChannelImpl', methodName: 'accept', lineNumber: -2, nativeMethod: true },
        {
          className: 'sun.nio.ch.ServerSocketAdaptor',
          methodName: 'accept',
          fileName: 'ServerSocketAdaptor.java',
          lineNumber: 62
        }
      ]
    },
    {
      threadId: 14,
      threadName: 'http-nio-8080-ClientPoller',
      threadState: 'RUNNABLE',
      stackFrames: [
        { className: 'sun.nio.ch.EPollArrayWrapper', methodName: 'epollWait', lineNumber: -2, nativeMethod: true },
        {
          className: 'sun.nio.ch.EPollArrayWrapper',
          methodName: 'poll',
          fileName: 'EPollArrayWrapper.java',
          lineNumber: 223
        }
      ]
    }
  ];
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
    const res = await fetchThreadDump(props.project);
    if (res) {
      dumpText.value = res;
      showDumpModal.value = true;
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

// ==================== 监听 ====================
watch(
  () => props.project,
  () => {
    loadThreadStacks();
    loadHotThreads();
  }
);

// ==================== 生命周期 ====================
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

const formatCpuTime = (cpuTimeNanos?: number) => {
  if (!cpuTimeNanos) return '-';
  return `${(cpuTimeNanos / 1000000).toFixed(0)}ms`;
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
        <NButton size="small" type="primary" :loading="loading" @click="handleRefresh">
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
      <NTag v-for="stat in stateStats" :key="stat.state" :type="getStateTagType(stat.state) as NTagType" size="small">
        {{ stat.label }}: {{ stat.count }}
      </NTag>
    </div>

    <!-- 内容区域 -->
    <NSpin :show="loading">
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
                    <NTag :type="getStateTagType(stack.threadState) as NTagType" size="small">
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
                <NTag :type="getStateTagType(thread.state) as NTagType" size="small">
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
  font-family: 'Courier New', monospace;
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
  font-family: 'Courier New', monospace;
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
