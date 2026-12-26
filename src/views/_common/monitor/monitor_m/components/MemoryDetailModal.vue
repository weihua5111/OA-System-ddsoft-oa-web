<script setup lang="ts">
/**
 * 内存详情弹窗组件 - Memory Detail Modal
 *
 * 功能：
 * 1. 堆内存使用统计
 * 2. 堆内存使用率进度条
 * 3. 堆内存（非堆内存）分析
 * 4. 堆内存占用明细
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { computed, defineOptions, h, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  NAlert,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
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
import type { AlertProjectKey, MemoryDetail } from '@/service/api/monitor/alert';
import { fetchMemoryDetails } from '@/service/api/monitor/alert';
import * as echarts from '@/utils/echarts';

export interface MemoryInfo {
  memoryMax: number;
  memoryUsed: number;
  memoryUsagePercent: number;
  heapUsed?: number;
  heapMax?: number;
  nonHeapUsed?: number;
  nonHeapMax?: number;
  youngGenUsed?: number;
  oldGenUsed?: number;
  metaspaceUsed?: number;
}

const props = defineProps<{
  show: boolean;
  data?: MemoryInfo;
  currentProject?: ProjectType;
}>();

const emit = defineEmits<{
  'update:show': [value: boolean];
}>();

defineOptions({ name: 'MemoryDetailModal' });

/** alert.ts 仅支持 srjeeping/flowsvc；父级可能传入 monitor 项目键，未知值按 service 默认 srjeeping 归一 */
const asMonitorProject = (project: string | undefined): AlertProjectKey =>
  project === 'flowsvc' ? 'flowsvc' : 'srjeeping';

const message = useMessage();

// 状态
const loading = ref(false);
const chartRef = ref<HTMLDivElement | null>(null);
const pieChartRef = ref<HTMLDivElement | null>(null);
let chartInstance: echarts.ECharts | null = null;
let pieChartInstance: echarts.ECharts | null = null;

// 内存详情列表
const memoryDetails = ref<MemoryDetail[]>([]);

// 表格列定义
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
          status: getProgressStatus(row.percent),
          style: { flex: 1 }
        }),
        h('span', null, `${row.percent}%`)
      ]);
    }
  }
];

// 计算属性
const memoryUsed = computed(() => props.data?.memoryUsed || 0);
const memoryMax = computed(() => props.data?.memoryMax || 1);
const availableMemory = computed(() => memoryMax.value - memoryUsed.value);
const memoryUsagePercent = computed(() => {
  return Number.parseFloat(props.data?.memoryUsagePercent?.toFixed(2) || '0');
});

const heapUsed = computed(() => props.data?.heapUsed || memoryUsed.value * 0.7);
const heapMax = computed(() => props.data?.heapMax || memoryMax.value);
const nonHeapUsed = computed(() => props.data?.nonHeapUsed || memoryUsed.value * 0.15);
const nonHeapMax = computed(() => props.data?.nonHeapMax || memoryMax.value * 0.2);

// 获取进度条状态
function getProgressStatus(percent: number): 'success' | 'warning' | 'error' {
  if (percent >= 90) return 'error';
  if (percent >= 70) return 'warning';
  return 'success';
}

// 格式化内存大小
function formatSize(size: number): string {
  if (!size) return '-';
  if (size >= 1024) {
    return `${(size / 1024).toFixed(2)} GB`;
  }
  return `${size.toFixed(2)} MB`;
}

// 加载内存详情
async function loadMemoryDetails() {
  if (!props.show) return;

  loading.value = true;
  try {
    const res = await fetchMemoryDetails(asMonitorProject(props.currentProject));
    if (res) {
      const data = res as any;
      if (data.details) {
        memoryDetails.value = data.details;
      } else {
        // 使用模拟数据
        memoryDetails.value = getDefaultMemoryDetails();
      }
    }
  } catch (error) {
    console.error('加载内存详情失败:', error);
    memoryDetails.value = getDefaultMemoryDetails();
  } finally {
    loading.value = false;
  }
}

// 获取默认内存详情
function getDefaultMemoryDetails(): MemoryDetail[] {
  const used = memoryUsed.value;
  return [
    { type: '堆内存', description: 'Java堆内存使用', size: used * 0.65, percent: 65 },
    { type: '非堆内存', description: 'Metaspace、Code Cache等', size: used * 0.15, percent: 15 },
    { type: '线程栈', description: '所有线程的栈内存', size: used * 0.1, percent: 10 },
    { type: '直接内存', description: 'NIO DirectBuffer', size: used * 0.06, percent: 6 },
    { type: '其他', description: '其他堆内存占用', size: used * 0.04, percent: 4 }
  ];
}

// 初始化图表
function initCharts() {
  if (!props.show) return;

  setTimeout(() => {
    initMemoryTrendChart();
    initMemoryPieChart();
  }, 100);
}

// 初始化内存趋势图
function initMemoryTrendChart() {
  if (!chartRef.value) return;

  if (chartInstance) {
    chartInstance.dispose();
  }

  chartInstance = echarts.init(chartRef.value);

  // 获取当天内存记录
  const records = getTodayMemoryRecords();
  const labels = records.map((r: any) => {
    const date = new Date(r.timestamp);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  });

  const usedData = records.map((r: any) => r.used);
  const availableData = records.map((r: any) => r.available);

  const option: echarts.EChartsOption = {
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
        data: usedData.length > 0 ? usedData : [memoryUsed.value],
        itemStyle: { color: '#ff7875' },
        areaStyle: { color: 'rgba(255, 120, 117, 0.2)' }
      },
      {
        name: '可用内存',
        type: 'line',
        smooth: true,
        data: availableData.length > 0 ? availableData : [availableMemory.value],
        itemStyle: { color: '#52c41a' },
        areaStyle: { color: 'rgba(82, 196, 26, 0.2)' }
      }
    ]
  };

  chartInstance.setOption(option);
}

// 初始化内存分布饼图
function initMemoryPieChart() {
  if (!pieChartRef.value) return;

  if (pieChartInstance) {
    pieChartInstance.dispose();
  }

  pieChartInstance = echarts.init(pieChartRef.value);

  const pieData = memoryDetails.value.map((item, index) => ({
    name: item.type,
    value: item.size,
    itemStyle: {
      color: ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#8c8c8c'][index]
    }
  }));

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} MB ({d}%)'
    },
    legend: {
      orient: 'vertical',
      left: 'left',
      top: 'middle',
      textStyle: {
        fontSize: 11
      }
    },
    series: [
      {
        name: '内存分布',
        type: 'pie',
        radius: ['35%', '60%'],
        center: ['60%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: false
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 14,
            fontWeight: 'bold'
          }
        },
        data:
          pieData.length > 0 ? pieData : [{ name: '堆内存', value: memoryUsed.value, itemStyle: { color: '#1890ff' } }]
      }
    ]
  };

  pieChartInstance.setOption(option);
}

// 获取当天内存记录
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

// 销毁图表
function destroyCharts() {
  if (chartInstance) {
    chartInstance.dispose();
    chartInstance = null;
  }
  if (pieChartInstance) {
    pieChartInstance.dispose();
    pieChartInstance = null;
  }
}

// 监听显示状态
watch(
  () => props.show,
  newVal => {
    if (newVal) {
      loadMemoryDetails();
      initCharts();
    } else {
      destroyCharts();
    }
  }
);

// 监听数据变化
watch(
  () => props.data,
  () => {
    if (props.show) {
      initCharts();
    }
  },
  { deep: true }
);

// 窗口大小变化
function handleResize() {
  if (chartInstance) {
    chartInstance.resize();
  }
  if (pieChartInstance) {
    pieChartInstance.resize();
  }
}

// 生命周期
onMounted(() => {
  if (props.show) {
    loadMemoryDetails();
    initCharts();
  }
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  destroyCharts();
});

const formatMB = (value: number) => {
  return value.toFixed(0);
};

const formatPercent = (used: number, max: number) => {
  return ((used / max) * 100).toFixed(1);
};
</script>

<template>
  <NModal
    :show="show"
    preset="dialog"
    title="内存详情"
    style="width: 900px"
    @update:show="$emit('update:show', $event)"
  >
    <NSpin :show="loading">
      <!-- 内部堆说明 -->
      <NAlert type="info" class="mb-4" closable>
        <template #header>内部堆说明</template>
        此处显示的是JVM内部堆（Java虚拟机），不属于操作系统内存。JVM最大内存由运行参数-Xmx设置，当前为{{
          memoryMax
        }}MB。
      </NAlert>

      <!-- 内存概览 -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="总内存" :value="memoryMax">
              <template #suffix>MB</template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="已使用" :value="memoryUsed">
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
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="使用率" :value="memoryUsagePercent">
              <template #suffix>%</template>
            </NStatistic>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 内存使用率 -->
      <NCard title="内存使用率" size="small" class="mb-4">
        <NProgress
          type="line"
          :percent="memoryUsagePercent"
          :status="getProgressStatus(memoryUsagePercent)"
          :height="20"
          :show-indicator="true"
        />
      </NCard>

      <!-- 堆内存/非堆内存 -->
      <NGrid :cols="2" :x-gap="16" :y-gap="16" class="mb-4">
        <NGi>
          <NCard title="堆内存" size="small">
            <NDescriptions :column="1" size="small">
              <NDescriptionsItem label="已使用">{{ formatMB(heapUsed) }} MB</NDescriptionsItem>
              <NDescriptionsItem label="最大">{{ formatMB(heapMax) }} MB</NDescriptionsItem>
              <NDescriptionsItem label="使用率">{{ formatPercent(heapUsed, heapMax) }}%</NDescriptionsItem>
            </NDescriptions>
            <NProgress
              type="line"
              :percent="(heapUsed / heapMax) * 100"
              :status="getProgressStatus((heapUsed / heapMax) * 100)"
              :height="12"
              class="mt-2"
            />
          </NCard>
        </NGi>
        <NGi>
          <NCard title="非堆内存" size="small">
            <NDescriptions :column="1" size="small">
              <NDescriptionsItem label="已使用">{{ formatMB(nonHeapUsed) }} MB</NDescriptionsItem>
              <NDescriptionsItem label="最大">{{ formatMB(nonHeapMax) }} MB</NDescriptionsItem>
              <NDescriptionsItem label="使用率">{{ formatPercent(nonHeapUsed, nonHeapMax) }}%</NDescriptionsItem>
            </NDescriptions>
            <NProgress
              type="line"
              :percent="(nonHeapUsed / nonHeapMax) * 100"
              :status="getProgressStatus((nonHeapUsed / nonHeapMax) * 100)"
              :height="12"
              class="mt-2"
            />
          </NCard>
        </NGi>
      </NGrid>

      <!-- 内存趋势和分布 -->
      <NGrid :cols="2" :x-gap="16" :y-gap="16" class="mb-4">
        <NGi>
          <NCard title="当日内存变化趋势" size="small">
            <div ref="chartRef" style="width: 100%; height: 250px"></div>
          </NCard>
        </NGi>
        <NGi>
          <NCard title="内存分布" size="small">
            <div ref="pieChartRef" style="width: 100%; height: 250px"></div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 内存占用明细 -->
      <NCard title="内存占用明细（Top 10）" size="small">
        <NDataTable :columns="columns" :data="memoryDetails" :pagination="false" size="small" :loading="loading" />

        <!-- 空状态 -->
        <div v-if="memoryDetails.length === 0 && !loading" class="empty-state">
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

.mt-2 {
  margin-top: 8px;
}

.empty-state {
  text-align: center;
  padding: 40px 0;
  color: var(--text-3);
}
</style>
