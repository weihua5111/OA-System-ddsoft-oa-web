<script setup lang="ts">
/**
 * 内存详情弹窗组件 - Memory Detail Modal
 *
 * 功能：* 1. 内存使用情况查看
 * 2. 内存使用率进度条
 * 3. 当日内存变化趋势图* 4. 内存占用明细列表
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { computed, defineOptions, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  NAlert,
  NCard,
  NDataTable,
  NGi,
  NGrid,
  NModal,
  NProgress,
  NSpin,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { ProjectType } from '@/service/api/monitor';
import type { MemoryDetail } from '@/service/api/monitor/alert';
import { fetchMemoryDetails } from '@/service/api/monitor/alert';

const props = defineProps<{
  show: boolean;
  data: {
    memoryMax: number;
    memoryUsed: number;
    memoryUsagePercent: number;
  };
  memoryDetails: MemoryDetail[];
  currentProject: ProjectType;
}>();

defineOptions({ name: 'MemoryDetailModal' });

const message = useMessage();

// ==================== 状态====================
const detailLoading = ref(false);
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: any = null;

// ==================== 表格列定义====================
const columns: DataTableColumns<MemoryDetail> = [
  {
    title: '类型',
    key: 'type',
    width: 120
  },
  {
    title: '描述',
    key: 'description',
    ellipsis: { tooltip: true }
  },
  {
    title: '占用大小',
    key: 'size',
    width: 120,
    render: row => formatSize(row.size)
  },
  {
    title: '占比',
    key: 'percent',
    width: 150,
    render: row => {
      return h('div', { style: 'display: flex; align-items: center; gap: 8px;' }, [
        h(NProgress, {
          type: 'line',
          percent: row.percent,
          showIndicator: false,
          status: getProgressStatus(row.percent)
        }),
        h('span', null, `${row.percent}%`)
      ]);
    }
  }
];

// ==================== 计算属性====================
const availableMemory = computed(() => {
  return props.data.memoryMax - props.data.memoryUsed;
});

const memoryUsagePercent = computed(() => {
  return Number.parseFloat(props.data.memoryUsagePercent?.toFixed(2) || '0');
});

// ==================== 方法 ====================

/** 获取进度条状态 */
function getProgressStatus(percent: number): 'success' | 'warning' | 'error' {
  if (percent >= 90) return 'error';
  if (percent >= 70) return 'warning';
  return 'success';
}

/** 格式化内存大小 */
function formatSize(size: number): string {
  if (!size) return '-';
  if (size >= 1024) {
    return `${(size / 1024).toFixed(2)} GB`;
  }
  return `${size.toFixed(2)} MB`;
}

/** 加载内存详情 */
async function loadMemoryDetails() {
  if (!props.show) return;

  detailLoading.value = true;
  try {
    const res = await fetchMemoryDetails(props.currentProject);
    if (res) {
      // 使用API返回的数据
    }
  } catch (error) {
    console.error('加载内存详情失败:', error);
  } finally {
    detailLoading.value = false;
  }
}

/** 初始化图表 */
function initChart() {
  if (!chartRef.value) return;

  // 获取当日内存记录
  const records = getTodayMemoryRecords();

  // 如果有ECharts，则使用ECharts
  if (typeof window !== 'undefined' && (window as any).echarts) {
    const echarts = (window as any).echarts;
    chartInstance = echarts.init(chartRef.value);

    const labels = records.map((r: any) => {
      const date = new Date(r.timestamp);
      return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    });

    const usedData = records.map((r: any) => r.used);
    const availableData = records.map((r: any) => r.available);

    const option = {
      tooltip: {
        trigger: 'axis'
      },
      legend: {
        data: ['已使用', '可用内存']
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: labels
      },
      yAxis: {
        type: 'value',
        name: '内存(MB)'
      },
      series: [
        {
          name: '已使用',
          type: 'line',
          smooth: true,
          data: usedData,
          itemStyle: { color: '#ff7875' },
          areaStyle: { color: 'rgba(255, 120, 117, 0.2)' }
        },
        {
          name: '可用内存',
          type: 'line',
          smooth: true,
          data: availableData,
          itemStyle: { color: '#52c41a' },
          areaStyle: { color: 'rgba(82, 196, 26, 0.2)' }
        }
      ]
    };

    chartInstance.setOption(option);
  }
}

/** 获取当日内存记录 */
function getTodayMemoryRecords(): any[] {
  try {
    const records = JSON.parse(localStorage.getItem('memoryRecords') || '[]');
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return records.filter((r: any) => r.timestamp >= todayStart.getTime());
  } catch {
    return [];
  }
}

/** 更新图表 */
function updateChart() {
  if (chartInstance) {
    initChart();
  }
}

/** 销毁图表 */
function destroyChart() {
  if (chartInstance) {
    chartInstance.dispose();
    chartInstance = null;
  }
}

// ==================== 监听 ====================
watch(
  () => props.show,
  newVal => {
    if (newVal) {
      loadMemoryDetails();
      setTimeout(() => {
        initChart();
      }, 100);
    } else {
      destroyChart();
    }
  }
);

// ==================== 生命周期 ====================
onMounted(() => {
  if (props.show) {
    loadMemoryDetails();
    setTimeout(() => {
      initChart();
    }, 100);
  }
});

onUnmounted(() => {
  destroyChart();
});
</script>

<template>
  <NModal
    :show="show"
    preset="dialog"
    title="内存详情"
    style="width: 800px"
    @update:show="$emit('update:show', $event)"
  >
    <NSpin :show="detailLoading">
      <!-- 内存说明 -->
      <NAlert type="info" class="mb-4" closable>
        <template #header>内存说明</template>
        此处显示的是JVM内存（Java虚拟机），不包含操作系统物理内存。JVM最大内存由启动参数-Xmx设置，当前为{{
          data.memoryMax
        }}MB。
      </NAlert>

      <!-- 内存概览 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="16" class="mb-4">
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="总内存" :value="data.memoryMax">
              <template #suffix>MB</template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="已使用" :value="data.memoryUsed">
              <template #suffix>MB</template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="可用内存" :value="availableMemory">
              <template #suffix>MB</template>
              <template #default>
                <span style="color: #52c41a">{{ availableMemory }}</span>
              </template>
            </NStatistic>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 内存使用率-->
      <NCard title="内存使用率" size="small" class="mb-4">
        <NProgress
          type="line"
          :percent="memoryUsagePercent"
          :status="getProgressStatus(memoryUsagePercent)"
          :height="20"
          :show-indicator="true"
        />
      </NCard>

      <!-- 当日内存变化趋势-->
      <NCard title="当日内存变化趋势" size="small" class="mb-4">
        <div ref="chartRef" style="width: 100%; height: 300px"></div>
      </NCard>

      <!-- 内存占用明细 -->
      <NCard title="内存占用明细（Top 10）" size="small">
        <NDataTable
          :columns="columns"
          :data="memoryDetails"
          :pagination="false"
          size="small"
          :loading="detailLoading"
        />

        <!-- 空状态-->
        <div v-if="memoryDetails.length === 0 && !detailLoading" class="empty-state">
          <p>暂无内存详情数据</p>
        </div>
      </NCard>
    </NSpin>

    <template #action>
      <NSpace justify="end">
        <NButton @click="$emit('update:show', false)">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.empty-state {
  text-align: center;
  padding: 40px 0;
  color: var(--text-3);
}
</style>
