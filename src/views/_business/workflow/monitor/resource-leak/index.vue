<script setup lang="ts">
/**
 * 资源泄漏检测页面 - Resource Leak Detection
 *
 * 功能：
 * 1. 泄漏检测状态展示
 * 2. 泄漏报表列表
 * 3. 泄漏历史记录
 * 4. 刷新功能
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions } from 'vue';
import { ref, computed, onMounted, onUnmounted } from 'vue';
import dayjs from 'dayjs';
import {
  NCard,
  NGrid,
  NGi,
  NStatistic,
  NTag,
  NButton,
  NSpace,
  NSpin,
  NAlert,
  NDataTable,
  NEmpty,
  NIcon,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  RefreshOutline,
  ShieldCheckmarkOutline,
  AlertCircleOutline,
  WarningOutline,
  TimeOutline
} from '@vicons/ionicons5';;;

defineOptions({ name: 'WorkflowResourceLeak' });

const message = useMessage();

// ==================== 类型定义 ====================
interface LeakItem {
  id: string;
  resourceType: string;
  resourceName: string;
  leakCount: number;
  severity: 'high' | 'medium' | 'low';
  detectedAt: string;
  description: string;
}

interface LeakHistory {
  id: string;
  scanTime: string;
  totalLeaks: number;
  resolvedLeaks: number;
  remainingLeaks: number;
  duration: string;
}

// ==================== 状态 ====================
const loading = ref(false);
const leakStatus = ref<'idle' | 'scanning' | 'completed'>('idle');
const hasLeak = ref(false);
const lastScanTime = ref<string>('');

const leakList = ref<LeakItem[]>([]);
const historyList = ref<LeakHistory[]>([]);

// ==================== 计算属性 ====================
const leakStats = computed(() => {
  const high = leakList.value.filter(l => l.severity === 'high').length;
  const medium = leakList.value.filter(l => l.severity === 'medium').length;
  const low = leakList.value.filter(l => l.severity === 'low').length;
  return { high, medium, low, total: leakList.value.length };
});

const statusColor = computed(() => {
  if (leakStatus.value === 'scanning') return '#1890ff';
  if (hasLeak.value) return '#f5222d';
  return '#52c41a';
});

const statusText = computed(() => {
  if (leakStatus.value === 'scanning') return '扫描中';
  if (hasLeak.value) return '存在泄漏';
  return '无泄漏';
});

// ==================== 表格列定义 ====================
const leakColumns: DataTableColumns<LeakItem> = [
  { title: '资源类型', key: 'resourceType', width: 120 },
  { title: '资源名称', key: 'resourceName', width: 180 },
  { title: '泄漏数量', key: 'leakCount', width: 100, render: (row) => row.leakCount.toString() },
  {
    title: '严重程度',
    key: 'severity',
    width: 100,
    render: (row) => {
      const typeMap = { high: 'error', medium: 'warning', low: 'info' };
      const labelMap = { high: '高', medium: '中', low: '低' };
      return h(NTag, { type: typeMap[row.severity], size: 'small' }, () => labelMap[row.severity]);
    }
  },
  { title: '检测时间', key: 'detectedAt', width: 180 },
  { title: '描述', key: 'description', ellipsis: { tooltip: true } }
];

const historyColumns: DataTableColumns<LeakHistory> = [
  { title: '扫描时间', key: 'scanTime', width: 180 },
  { title: '泄漏总数', key: 'totalLeaks', width: 100 },
  { title: '已解决', key: 'resolvedLeaks', width: 100 },
  { title: '剩余', key: 'remainingLeaks', width: 100 },
  { title: '扫描耗时', key: 'duration', width: 100 }
];

// ==================== 方法 ====================

/** 加载模拟数据 */
function useMockData() {
  leakStatus.value = 'completed';
  hasLeak.value = true;
  lastScanTime.value = dayjs().format('YYYY-MM-DD HH:mm:ss');

  leakList.value = [
    {
      id: '1',
      resourceType: '数据库连接',
      resourceName: 'MySQL Connection Pool',
      leakCount: 5,
      severity: 'high',
      detectedAt: dayjs().subtract(10, 'minute').format('YYYY-MM-DD HH:mm:ss'),
      description: '连接池中5个连接未正常释放'
    },
    {
      id: '2',
      resourceType: '线程资源',
      resourceName: 'TaskExecutor',
      leakCount: 3,
      severity: 'medium',
      detectedAt: dayjs().subtract(30, 'minute').format('YYYY-MM-DD HH:mm:ss'),
      description: '线程池中有3个线程处于阻塞状态'
    },
    {
      id: '3',
      resourceType: '文件句柄',
      resourceName: 'FileHandler',
      leakCount: 2,
      severity: 'low',
      detectedAt: dayjs().subtract(1, 'hour').format('YYYY-MM-DD HH:mm:ss'),
      description: '部分文件流未关闭'
    }
  ];

  historyList.value = [
    {
      id: '1',
      scanTime: dayjs().subtract(1, 'hour').format('YYYY-MM-DD HH:mm:ss'),
      totalLeaks: 8,
      resolvedLeaks: 5,
      remainingLeaks: 3,
      duration: '2.3s'
    },
    {
      id: '2',
      scanTime: dayjs().subtract(2, 'hour').format('YYYY-MM-DD HH:mm:ss'),
      totalLeaks: 12,
      resolvedLeaks: 10,
      remainingLeaks: 2,
      duration: '2.8s'
    },
    {
      id: '3',
      scanTime: dayjs().subtract(4, 'hour').format('YYYY-MM-DD HH:mm:ss'),
      totalLeaks: 5,
      resolvedLeaks: 5,
      remainingLeaks: 0,
      duration: '1.9s'
    }
  ];
}

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    // 模拟API调用延迟
    await new Promise(resolve => setTimeout(resolve, 500));
    useMockData();
  } catch (error) {
    console.error('加载数据失败:', error);
    useMockData();
  } finally {
    loading.value = false;
  }
}

/** 执行泄漏检测 */
async function handleScan() {
  leakStatus.value = 'scanning';
  message.info('开始泄漏检测...');

  try {
    await new Promise(resolve => setTimeout(resolve, 2000));
    useMockData();
    message.success('检测完成');
  } catch {
    message.error('检测失败');
    leakStatus.value = 'idle';
  }
}

/** 刷新数据 */
function handleRefresh() {
  loadData();
  message.success('刷新成功');
}

/** 解决泄漏 */
function handleResolve(leak: LeakItem) {
  message.info(`正在解决: ${leak.resourceName}`);
  // 实际场景中调用API
  setTimeout(() => {
    leakList.value = leakList.value.filter(l => l.id !== leak.id);
    message.success('已解决');
  }, 500);
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadData();
});

onUnmounted(() => {
  // 清理
});
</script>

<template>
  <div class="resource-leak">
    <!-- 页面头部 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <span class="text-lg font-medium">资源泄漏检测</span>
            <NTag :type="hasLeak ? 'error' : 'success'" size="small">
              {{ hasLeak ? '存在泄漏' : '运行正常' }}
            </NTag>
          </div>
          <NSpace>
            <NButton size="small" type="primary" @click="handleScan" :loading="leakStatus === 'scanning'">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              立即检测
            </NButton>
            <NButton size="small" @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <NSpin :show="loading">
        <!-- 泄漏状态概览 -->
        <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
          <!-- 检测状态 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="检测状态">
                <template #default>
                  <div class="flex items-center gap-2">
                    <div
                      class="status-dot"
                      :style="{ backgroundColor: statusColor }"
                    ></div>
                    <span class="font-medium" :style="{ color: statusColor }">
                      {{ statusText }}
                    </span>
                  </div>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 泄漏数量 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="泄漏数量" :value="leakList.length">
                <template #prefix>
                  <NIcon aria-hidden="true"><WarningOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 高危泄漏 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="高危泄漏" :value="leakStats.high">
                <template #prefix>
                  <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 最后扫描时间 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="最后扫描">
                <template #default>
                  <div class="flex items-center gap-2">
                    <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                    <span class="text-sm">{{ lastScanTime || '未扫描' }}</span>
                  </div>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
        </NGrid>

        <!-- 严重程度分布 -->
        <NCard title="泄漏严重程度分布" size="small" class="mb-4">
          <template #header-extra>
            <NSpace :size="12">
              <NTag type="error" size="small">高危: {{ leakStats.high }}</NTag>
              <NTag type="warning" size="small">中危: {{ leakStats.medium }}</NTag>
              <NTag type="info" size="small">低危: {{ leakStats.low }}</NTag>
            </NSpace>
          </template>
          <div class="severity-distribution">
            <div class="severity-bar-item">
              <div class="severity-label">高危</div>
              <div class="severity-bar">
                <div
                  class="severity-bar-fill high"
                  :style="{ width: leakStats.total > 0 ? `${(leakStats.high / leakStats.total) * 100}%` : '0%' }"
                ></div>
              </div>
              <div class="severity-count">{{ leakStats.high }}</div>
            </div>
            <div class="severity-bar-item">
              <div class="severity-label">中危</div>
              <div class="severity-bar">
                <div
                  class="severity-bar-fill medium"
                  :style="{ width: leakStats.total > 0 ? `${(leakStats.medium / leakStats.total) * 100}%` : '0%' }"
                ></div>
              </div>
              <div class="severity-count">{{ leakStats.medium }}</div>
            </div>
            <div class="severity-bar-item">
              <div class="severity-label">低危</div>
              <div class="severity-bar">
                <div
                  class="severity-bar-fill low"
                  :style="{ width: leakStats.total > 0 ? `${(leakStats.low / leakStats.total) * 100}%` : '0%' }"
                ></div>
              </div>
              <div class="severity-count">{{ leakStats.low }}</div>
            </div>
          </div>
        </NCard>

        <!-- 泄漏报表 -->
        <NCard title="泄漏报表" size="small" class="mb-4">
          <template #header-extra>
            <NTag type="error" size="small">{{ leakList.length }} 项</NTag>
          </template>
          <NDataTable
            v-if="leakList.length > 0"
            :columns="leakColumns"
            :data="leakList"
            :bordered="false"
            :single-line="false"
            size="small"
          />
          <NEmpty v-else description="暂无泄漏数据">
            <template #icon>
              <NIcon aria-hidden="true"><ShieldCheckmarkOutline /></NIcon>
            </template>
          </NEmpty>
        </NCard>

        <!-- 泄漏历史 -->
        <NCard title="泄漏历史" size="small">
          <NDataTable
            v-if="historyList.length > 0"
            :columns="historyColumns"
            :data="historyList"
            :bordered="false"
            :single-line="false"
            size="small"
          />
          <NEmpty v-else description="暂无历史记录" />
        </NCard>
      </NSpin>
    </NCard>
  </div>
</template>

<script lang="ts">
import { h } from 'vue';

function getSeverityType(severity: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const map: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    high: 'error',
    medium: 'warning',
    low: 'info'
  };
  return map[severity] || 'default';
}
</script>

<style scoped>
.resource-leak {
  padding: 16px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}

.mb-4 {
  margin-bottom: 16px;
}

.text-lg {
  font-size: 16px;
}

.text-sm {
  font-size: 12px;
}

.text-xs {
  font-size: 11px;
}

.text-gray-500 {
  color: #8c8c8c;
}

.font-medium {
  font-weight: 500;
}

.flex {
  display: flex;
}

.items-center {
  align-items: center;
}

.justify-between {
  justify-content: space-between;
}

.gap-2 {
  gap: 8px;
}

.gap-4 {
  gap: 16px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.severity-distribution {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.severity-bar-item {
  display: flex;
  align-items: center;
  gap: 16px;
}

.severity-label {
  min-width: 40px;
  font-size: 13px;
  color: #666;
}

.severity-bar {
  flex: 1;
  height: 16px;
  background: #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
}

.severity-bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}

.severity-bar-fill.high {
  background: linear-gradient(90deg, #ff4d4f, #ff7875);
}

.severity-bar-fill.medium {
  background: linear-gradient(90deg, #faad14, #ffc53d);
}

.severity-bar-fill.low {
  background: linear-gradient(90deg, #1890ff, #69c0ff);
}

.severity-count {
  min-width: 30px;
  text-align: right;
  font-weight: 500;
  color: #333;
}
</style>
