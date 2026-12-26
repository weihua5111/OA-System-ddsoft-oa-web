<script setup lang="ts">
/**
 * 死锁检测组件 - Dead Lock Detector
 *
 * 功能：
 * 1. 检测JVM中是否存在死锁
 * 2. 可视化展示死锁线程和锁关系
 * 3. 显示死锁详细信息
 */
import { computed, defineOptions, h, onMounted, onUnmounted, ref } from 'vue';
import { NAlert, NButton, NCard, NDataTable, NDivider, NEmpty, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AlertCircleOutline, RefreshOutline } from '@vicons/ionicons5';
import {
  type DeadLockResult,
  type DeadLockThread,
  type ThreadState,
  fetchDeadLockDetection,
  threadStateMap
} from '@/service/api/monitor/thread';
import * as echarts from '@/utils/echarts';

// 生命周期
defineProps<{
  loading?: boolean;
}>();

defineOptions({ name: 'DeadLockDetector' });

const message = useMessage();

const detectLoading = ref(false);
const deadLockResult = ref<DeadLockResult>({
  hasDeadLock: false,
  deadLockThreads: []
});

const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;

// 计算属性
const hasDeadLock = computed(() => deadLockResult.value.hasDeadLock);

// 辅助函数
function getClassShortName(className: string | undefined | null): string {
  if (!className) return '';
  const parts = className.split('.');
  return parts.pop() || className;
}

// 方法

/** 检测死锁 */
async function detectDeadLock() {
  detectLoading.value = true;
  try {
    const res = await fetchDeadLockDetection();
    if (res?.data) {
      const d: any = res.data;
      deadLockResult.value = {
        hasDeadLock: Boolean(d.hasDeadLock),
        deadLockThreads: Array.isArray(d.deadLockThreads) ? d.deadLockThreads : []
      };
      message.success('死锁检测完成');
    } else {
      deadLockResult.value = { hasDeadLock: false, deadLockThreads: [] };
      if (res?.error) message.error('死锁检测失败');
    }
  } catch {
    deadLockResult.value = { hasDeadLock: false, deadLockThreads: [] };
  } finally {
    detectLoading.value = false;
    updateChart();
  }
}

/** 初始化图表 */
function initChart() {
  if (!chartRef.value) return;

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

/** 更新图表 */
function updateChart() {
  if (!chartInstance) return;

  const { hasDeadLock: deadlocked, deadLockThreads } = deadLockResult.value;

  if (!deadlocked || deadLockThreads.length === 0) {
    chartInstance.setOption({
      title: {
        text: '死锁关系图',
        left: 'center'
      },
      tooltip: {
        formatter: '{b}'
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          animation: false,
          symbolSize: 60,
          roam: true,
          label: {
            show: true,
            formatter: '{b}'
          },
          itemStyle: {
            color: '#52c41a'
          },
          lineStyle: {
            width: 2,
            color: '#909399'
          }
        }
      ]
    });
    return;
  }

  // 构建死锁关系图（节点/连线使用图系列数据的精确本地结构，不能标注为整个 EChartsOption）
  interface GraphNodeDatum {
    id: string;
    name: string;
    category: number;
    draggable: boolean;
    itemStyle: { color: string };
  }
  interface GraphLinkDatum {
    source: string;
    target: string;
    lineStyle: { color?: string; type?: 'solid' | 'dashed' | 'dotted' };
  }
  const nodes: GraphNodeDatum[] = [];
  const links: GraphLinkDatum[] = [];

  // 添加死锁线程节点
  deadLockThreads.forEach(thread => {
    nodes.push({
      id: `thread_${thread.threadId}`,
      name: thread.threadName,
      category: 0,
      draggable: true,
      itemStyle: {
        color: '#f56c6c'
      }
    });

    // 添加等待的锁节点
    const lockId = `lock_waiting_${thread.threadId}`;
    nodes.push({
      id: lockId,
      name: thread.waitingOnLock.split('.').pop() || 'Lock',
      category: 1,
      draggable: true,
      itemStyle: {
        color: '#e6a23c'
      }
    });

    // 添加持有的锁节点
    (thread.lockedSynchronizers || []).forEach((lock, lockIndex) => {
      const holdLockId = `lock_hold_${thread.threadId}_${lockIndex}`;
      nodes.push({
        id: holdLockId,
        name: (lock.lockedClassName || lock.className)?.split('.').pop() || 'Lock',
        category: 2,
        draggable: true,
        itemStyle: {
          color: '#409eff'
        }
      });

      links.push({
        source: `thread_${thread.threadId}`,
        target: holdLockId,
        lineStyle: {
          color: '#409eff'
        }
      });
    });

    // 等待关系（虚线）
    links.push({
      source: lockId,
      target: `thread_${thread.threadId}`,
      lineStyle: {
        type: 'dashed',
        color: '#e6a23c'
      }
    });
  });

  const option: echarts.EChartsOption = {
    title: {
      text: '死锁关系图',
      subtext: `检测到 ${deadLockThreads.length} 个线程死锁`,
      left: 'center'
    },
    tooltip: {
      formatter: (params: unknown) => {
        const item = (Array.isArray(params) ? params[0] : params) as {
          dataType?: string;
          name?: string;
          data?: unknown;
        };
        if (item.dataType === 'node') {
          return `${item.name ?? ''}`;
        }
        const edge =
          item.data && typeof item.data === 'object' ? (item.data as GraphLinkDatum) : undefined;
        return `${edge?.source ?? ''} -> ${edge?.target ?? ''}`;
      }
    },
    legend: [
      {
        data: ['死锁线程', '等待锁', '持有锁'],
        top: 40
      }
    ],
    series: [
      {
        name: '死锁关系',
        type: 'graph',
        layout: 'force',
        animation: true,
        symbolSize: 50,
        roam: true,
        label: {
          show: true,
          position: 'bottom',
          formatter: '{b}',
          fontSize: 10
        },
        categories: [
          { name: '死锁线程', itemStyle: { color: '#f56c6c' } },
          { name: '等待锁', itemStyle: { color: '#e6a23c' } },
          { name: '持有锁', itemStyle: { color: '#409eff' } }
        ],
        force: {
          repulsion: 200,
          edgeLength: [50, 150],
          layoutAnimation: true
        },
        edgeSymbol: ['circle', 'arrow'],
        edgeSymbolSize: [4, 10],
        data: nodes,
        links,
        lineStyle: {
          width: 2,
          curveness: 0.2
        }
      }
    ]
  };

  chartInstance.setOption(option);
}

/** 窗口响应 */
function handleResize() {
  chartInstance?.resize();
}

/** 获取状态标签类型 */
function getStateTagType(state: ThreadState): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    RUNNABLE: 'success',
    WAITING: 'warning',
    TIMED_WAITING: 'default',
    BLOCKED: 'error',
    NEW: 'info'
  };
  return typeMap[state] || 'default';
}

// 表格列
const columns: DataTableColumns<DeadLockThread> = [
  {
    title: '线程ID',
    key: 'threadId',
    width: 100
  },
  {
    title: '线程名称',
    key: 'threadName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'threadState',
    width: 100,
    render: row => {
      const state = threadStateMap[row.threadState];
      return h(
        NTag,
        {
          type: getStateTagType(row.threadState),
          size: 'small'
        },
        () => state?.label || row.threadState
      );
    }
  },
  {
    title: '等待锁',
    key: 'waitingOnLock',
    ellipsis: { tooltip: true },
    render: row => row.waitingOnLock || '-'
  },
  {
    title: '等待位置',
    key: 'waitingOnLockLocation',
    ellipsis: { tooltip: true },
    render: row => row.waitingOnLockLocation || '-'
  },
  {
    title: '持有锁数',
    key: 'lockedSynchronizers',
    width: 100,
    render: row => row.lockedSynchronizers?.length || 0
  }
];

// 初始化检测
detectDeadLock();

onMounted(() => {
  initChart();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  chartInstance?.dispose();
});
</script>

<template>
  <div class="deadlock-detector">
    <!-- 控制栏 -->
    <div class="control-bar">
      <NSpace align="center">
        <NTag :type="hasDeadLock ? 'error' : 'success'" size="small">
          {{ hasDeadLock ? '存在死锁' : '无死锁' }}
        </NTag>
        <NTag v-if="hasDeadLock" type="error" size="small">
          死锁线程数: {{ deadLockResult.deadLockThreads.length }}
        </NTag>
      </NSpace>
      <NButton size="small" type="primary" :loading="detectLoading" @click="detectDeadLock">
        <template #icon>
          <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
        </template>
        重新检测
      </NButton>
    </div>

    <!-- 死锁警告 -->
    <NAlert v-if="hasDeadLock" type="error" class="mb-4" show-icon>
      <template #header>
        <div class="flex items-center gap-2">
          <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
          <span>检测到死锁</span>
        </div>
      </template>
      <p>系统中存在 {{ deadLockResult.deadLockThreads.length }} 个线程构成了死锁，请及时处理。</p>
      <p class="mt-2 text-sm">死锁原因：多个线程相互等待对方持有的锁，形成循环等待。</p>
    </NAlert>

    <NAlert v-else type="success" class="mb-4" show-icon>
      <template #header>
        <span>系统正常</span>
      </template>
      <p>当前JVM线程运行正常，未检测到死锁。</p>
    </NAlert>

    <!-- 死锁关系图 -->
    <NCard title="死锁关系图" size="small" class="mb-4">
      <template #header-extra>
        <NTag type="info" size="small">可拖拽缩放</NTag>
      </template>
      <NSpin :show="detectLoading">
        <div ref="chartRef" class="chart-container"></div>
      </NSpin>
    </NCard>

    <!-- 死锁线程列表 -->
    <NCard title="死锁线程详情" size="small">
      <NSpin :show="detectLoading">
        <NDataTable
          v-if="hasDeadLock"
          :columns="columns"
          :data="deadLockResult.deadLockThreads"
          :pagination="false"
          size="small"
          striped
        />
        <NEmpty v-else description="无死锁线程" />
      </NSpin>

      <template v-if="hasDeadLock && deadLockResult.deadLockThreads.length > 0">
        <NDivider />
        <div class="deadlock-explanation">
          <h4>死锁分析</h4>
          <p class="text-sm">
            线程
            <NTag type="error" size="small" class="mx-1">
              {{ deadLockResult.deadLockThreads[0]?.threadName }}
            </NTag>
            持有锁
            <NTag type="primary" size="small" class="mx-1">
              {{
                getClassShortName(
                  deadLockResult.deadLockThreads[0]?.lockedSynchronizers?.[0]?.lockedClassName ||
                    deadLockResult.deadLockThreads[0]?.lockedSynchronizers?.[0]?.className
                ) || '未知'
              }}
            </NTag>
            等待锁
            <NTag type="warning" size="small" class="mx-1">
              {{ getClassShortName(deadLockResult.deadLockThreads[0]?.waitingOnLock) || '未知' }}
            </NTag>
          </p>
          <p class="mt-2 text-sm">
            线程
            <NTag type="error" size="small" class="mx-1">
              {{ deadLockResult.deadLockThreads[1]?.threadName }}
            </NTag>
            持有锁
            <NTag type="primary" size="small" class="mx-1">
              {{
                getClassShortName(
                  deadLockResult.deadLockThreads[1]?.lockedSynchronizers?.[0]?.lockedClassName ||
                    deadLockResult.deadLockThreads[1]?.lockedSynchronizers?.[0]?.className
                ) || '未知'
              }}
            </NTag>
            等待锁
            <NTag type="warning" size="small" class="mx-1">
              {{ getClassShortName(deadLockResult.deadLockThreads[1]?.waitingOnLock) || '未知' }}
            </NTag>
          </p>
        </div>
      </template>
    </NCard>
  </div>
</template>

<style scoped>
.deadlock-detector {
  padding: 16px 0;
}

.control-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

.chart-container {
  width: 100%;
  height: 400px;
}

.text-sm {
  font-size: 12px;
  color: var(--text-2);
}

.mt-2 {
  margin-top: 8px;
}

.mx-1 {
  margin: 0 4px;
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

.deadlock-explanation {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.deadlock-explanation h4 {
  margin: 0 0 12px 0;
  font-size: 14px;
  font-weight: 500;
}
</style>
