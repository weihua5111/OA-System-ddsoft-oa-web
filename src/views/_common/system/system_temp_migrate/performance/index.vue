<script setup lang="ts">
/**
 * 性能监控主页 - Performance Monitor
 *
 * 功能：
 * 1. 双系统性能监控与优化管理
 * 2. flowsvc系统 (HikariCP) 监控
 * 3. srjeeping系统 (Druid) 监控
 * 4. 系统对比分析
 * 5. 自动优化配置
 * 6. 操作日志记录
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, ref, onMounted, onUnmounted } from 'vue';
import { NCard, NTabs, NTabPane, NSwitch, NSelect, NInputNumber, NSpace, NButton, NDataTable, NTag, NForm, NFormItem, NEmpty, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
import {
  RefreshOutline,
  AnalyticsOutline
} from '@vicons/ionicons5';;;
import { getLocale } from '@/utils/format';
import SystemMonitor from './components/SystemMonitor.vue';
import ActuatorMonitor from './components/ActuatorMonitor.vue';
import SystemCompare from './components/SystemCompare.vue';
import type { SystemPerformanceData, OperationLog } from './api';

defineOptions({ name: 'PerformanceMonitor' });

const message = useMessage();

// 状态
const activeTab = ref('flowsvc');
const loading = ref(false);

// 系统数据
const flowsvcData = ref<SystemPerformanceData | null>(null);
const srjeepingData = ref<SystemPerformanceData | null>(null);

// 自动优化配置
const autoOptimize = ref(false);
const checkInterval = ref(300000);
const poolThreshold = ref(80);
const autoOptimizeTimer = ref<number | null>(null);

// 操作日志
const operationLogs = ref<OperationLog[]>([]);

// 检查间隔选项
const intervalOptions = [
  { label: '1分钟', value: 60000 },
  { label: '5分钟', value: 300000 },
  { label: '10分钟', value: 600000 },
  { label: '30分钟', value: 1800000 }
];

// 日志列表
const logColumns: DataTableColumns<OperationLog> = [
  { title: '时间', key: 'time', width: 180,
    render: (row) => {
      const date = new Date(row.time);
      return date.toLocaleString(getLocale());
    }
  },
  { title: '系统', key: 'system', width: 100 },
  { title: '操作', key: 'operation' },
  { title: '结果', key: 'result' },
  { title: '状态', key: 'status', width: 80,
    render: (row) => {
      const colorMap: Record<string, string> = {
        success: 'success',
        error: 'error',
        warning: 'warning'
      };
      const textMap: Record<string, string> = {
        success: '成功',
        error: '失败',
        warning: '警告'
      };
      return h(NTag, { type: colorMap[row.status] || 'default', size: 'small' }, { default: () => textMap[row.status] || row.status });
    }
  }
];

// 加载系统数据
async function loadSystemData() {
  loading.value = true;
  try {
    // 模拟获取flowsvc数据
    flowsvcData.value = {
      system: 'flowsvc',
      timestamp: Date.now(),
      type: 'actuator',
      data: {
        active: Math.floor(Math.random() * 10) + 5,
        idle: Math.floor(Math.random() * 10) + 10,
        total: 20,
        max: 20,
        min: 5,
        pending: Math.floor(Math.random() * 3),
        activeUsage: 0
      }
    };
    (flowsvcData.value.data as any).activeUsage =
      Math.round(((flowsvcData.value.data as any).active / (flowsvcData.value.data as any).max) * 100);

    // 模拟获取srjeeping数据
    srjeepingData.value = {
      system: 'srjeeping',
      timestamp: Date.now(),
      type: 'druid',
      data: {
        ActiveCount: Math.floor(Math.random() * 20) + 10,
        PoolingCount: Math.floor(Math.random() * 20) + 20,
        MaxActive: 50,
        MinActive: 10,
        WaitThreadCount: Math.floor(Math.random() * 2)
      }
    };
  } catch (error) {
    console.error('加载系统数据失败:', error);
    message.error('加载系统数据失败');
  } finally {
    loading.value = false;
  }
}

// 刷新数据
function handleRefresh() {
  loadSystemData();
  message.success('刷新成功');
}

// 自动优化开关变化
function handleAutoOptimizeChange(checked: boolean) {
  if (checked) {
    startAutoOptimize();
    addLog('系统', '启用自动优化', '自动优化已启动', 'success');
  } else {
    stopAutoOptimize();
    addLog('系统', '停止自动优化', '自动优化已停止', 'success');
  }

  // 保存配置到localStorage
  saveConfig();
}

// 启动自动优化
function startAutoOptimize() {
  stopAutoOptimize();

  autoOptimizeTimer.value = window.setInterval(() => {
    checkAndOptimize();
  }, checkInterval.value);

  // 立即执行一次检查
  checkAndOptimize();
}

// 停止自动优化
function stopAutoOptimize() {
  if (autoOptimizeTimer.value) {
    clearInterval(autoOptimizeTimer.value);
    autoOptimizeTimer.value = null;
  }
}

// 检查并优化
async function checkAndOptimize() {
  // 模拟检查
  if (flowsvcData.value) {
    const usage = (flowsvcData.value.data as any).activeUsage || 0;
    if (usage >= poolThreshold.value) {
      addLog(
        'flowsvc',
        '自动优化触发',
        `连接池使用率${usage}%，超过阈值${poolThreshold.value}%`,
        'warning'
      );
    }
  }

  if (srjeepingData.value) {
    const data = srjeepingData.value.data as any;
    const usage = data.MaxActive > 0 ? Math.round((data.ActiveCount / data.MaxActive) * 100) : 0;
    if (usage >= poolThreshold.value) {
      addLog(
        'srjeeping',
        '自动优化触发',
        `连接池使用率${usage}%，超过阈值${poolThreshold.value}%`,
        'warning'
      );
    }
  }

  // 重新加载数据
  await loadSystemData();
}

// 添加日志
function addLog(system: string, operation: string, result: string, status: 'success' | 'error' | 'warning') {
  operationLogs.value.unshift({
    id: Date.now().toString(),
    time: Date.now(),
    system: system as any,
    operation,
    result,
    status
  });

  // 只保留最近100条日志
  if (operationLogs.value.length > 100) {
    operationLogs.value = operationLogs.value.slice(0, 100);
  }
}

// 保存配置
function saveConfig() {
  localStorage.setItem('performanceOptimizeConfig', JSON.stringify({
    enabled: autoOptimize.value,
    interval: checkInterval.value,
    threshold: poolThreshold.value
  }));
}

// 加载配置
function loadConfig() {
  const savedConfig = localStorage.getItem('performanceOptimizeConfig');
  if (savedConfig) {
    const config = JSON.parse(savedConfig);
    autoOptimize.value = config.enabled || false;
    checkInterval.value = config.interval || 300000;
    poolThreshold.value = config.threshold || 80;

    if (autoOptimize.value) {
      startAutoOptimize();
    }
  }
}

// 切换标签页时刷新数据
function handleTabChange(key: string) {
  activeTab.value = key;
  loadSystemData();
}

// 生命周期
onMounted(() => {
  loadSystemData();
  loadConfig();
});

onUnmounted(() => {
  stopAutoOptimize();
});
</script>

<template>
  <div class="performance-monitor">
    <!-- 页面标题 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="header-content">
          <div class="header-left">
            <NIcon aria-hidden="true"><AnalyticsOutline /></NIcon>
            <span class="header-title">系统性能监控与优化管理</span>
          </div>
          <NSpace>
            <NButton type="primary" @click="handleRefresh" :loading="loading">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新数据
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 系统选择标签页 -->
      <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <NTabPane name="flowsvc" tab="流程服务平台系统 (flowsvc - HikariCP)">
          <ActuatorMonitor
            :api-base-url="'/flowhost'"
            @refresh="loadSystemData"
          />
        </NTabPane>

        <NTabPane name="srjeeping" tab="OA主系统 (srjeeping - Druid)">
          <SystemMonitor
            :api-base-url="'/api'"
            @refresh="loadSystemData"
          />
        </NTabPane>

        <NTabPane name="compare" tab="对比分析">
          <SystemCompare
            :flowsvc-data="flowsvcData"
            :srjeeping-data="srjeepingData"
            :loading="loading"
          />
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 自动优化配置 -->
    <NCard title="自动优化配置" :bordered="false" class="mb-4">
      <NForm :model="{}" :inline="true" label-placement="left">
        <NFormItem label="启用自动优化">
          <NSwitch v-model:value="autoOptimize" @update:value="handleAutoOptimizeChange" />
        </NFormItem>

        <NFormItem label="检查间隔">
          <NSelect
            v-model:value="checkInterval"
            :options="intervalOptions"
            style="width: 150px"
            :disabled="!autoOptimize"
            @update:value="saveConfig"
          />
        </NFormItem>

        <NFormItem label="连接池使用率阈值">
          <NInputNumber
            v-model:value="poolThreshold"
            :min="50"
            :max="95"
            :disabled="!autoOptimize"
            style="width: 100px"
            @update:value="saveConfig"
          />
          <span style="margin-left: 8px">%</span>
        </NFormItem>
      </NForm>

      <div class="optimize-tip">
        <NTag type="info" size="small">
          提示: 当连接池使用率超过阈值时，系统将自动执行优化操作
        </NTag>
      </div>
    </NCard>

    <!-- 操作日志 -->
    <NCard title="操作日志" :bordered="false">
      <template #header-extra>
        <NTag type="default" size="small">
          共 {{ operationLogs.length }} 条记录
        </NTag>
      </template>

      <NDataTable
        v-if="operationLogs.length > 0"
        :columns="logColumns"
        :data="operationLogs"
        :pagination="{ pageSize: 10 }"
        :max-height="300"
        size="small"
        striped
      />

      <NEmpty v-else description="暂无操作日志" />
    </NCard>
  </div>
</template>

<style scoped>
.performance-monitor {
  padding: 16px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}

.mb-4 {
  margin-bottom: 16px;
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
}

.optimize-tip {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed #e8e8e8;
}
</style>
