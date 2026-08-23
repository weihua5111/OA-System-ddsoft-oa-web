<script setup lang="ts">
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { $t } from '@/locales';

defineOptions({
  name: 'SystemMonitorPanel'
});

interface MonitorData {
  poolUsage: number;
  activeConnections: number;
  maxConnections: number;
  memoryUsage: number;
  threadCount: number;
  maxThreads: number;
  heapUsed: string;
  heapMax: string;
  youngGC: number;
  fullGC: number;
}

const router = useRouter();
const loading = ref(false);
const data = reactive<MonitorData>({
  poolUsage: 45,
  activeConnections: 23,
  maxConnections: 50,
  memoryUsage: 62,
  threadCount: 128,
  maxThreads: 200,
  heapUsed: '256MB',
  heapMax: '512MB',
  youngGC: 15,
  fullGC: 2
});

let refreshTimer: ReturnType<typeof setInterval> | null = null;

const monitorItems = [
  { key: 'pool', label: '连接池', icon: 'ant-design:database-outlined', value: () => data.poolUsage, unit: '%', color: '#1890ff' },
  { key: 'memory', label: '内存', icon: 'ant-design:appstore-outlined', value: () => data.memoryUsage, unit: '%', color: '#52c41a' },
  { key: 'thread', label: '线程', icon: 'ant-design:cluster-outlined', value: () => data.threadCount, unit: '', max: () => data.maxThreads, color: '#722ed1' },
  { key: 'gc', label: 'Young GC', icon: 'ant-design:delete-outlined', value: () => data.youngGC, unit: '次', color: '#fa8c16' }
];

function getStatusColor(usage: number): string {
  if (usage > 80) return '#f5222d';
  if (usage > 60) return '#faad14';
  return '#52c41a';
}

function getStatusType(usage: number): 'normal' | 'warning' | 'exception' {
  if (usage > 80) return 'exception';
  if (usage > 60) return 'warning';
  return 'normal';
}

function getMax(item: { max?: () => number }): number {
  return item.max?.() ?? 1;
}

function getPercentage(item: { value: () => number; max?: () => number }): number {
  if (item.max) {
    return Math.round((item.value() / item.max()) * 100);
  }
  return Number(item.value());
}

function refreshData() {
  loading.value = true;
  setTimeout(() => {
    data.poolUsage = Math.floor(Math.random() * 30) + 40;
    data.memoryUsage = Math.floor(Math.random() * 20) + 55;
    data.threadCount = Math.floor(Math.random() * 30) + 115;
    data.youngGC = Math.floor(Math.random() * 10) + 10;
    loading.value = false;
  }, 500);
}

function goToMonitor() {
  const routeData = router.resolve({ path: '/monitor/system' });
  window.open(routeData.href, '_blank');
}

function handlePoolShrink() {
  window.$message?.warning('此功能需要后端controller支持');
}

onMounted(() => {
  refreshData();
  refreshTimer = setInterval(refreshData, 30000);
});

onBeforeUnmount(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer);
  }
});
</script>

<template>
  <NCard :bordered="false" class="card-wrapper">
    <template #header>
      <div class="card-header">
        <span class="header-title">{{ $t('page.home.systemMonitor') }}</span>
        <NSpace :size="8">
          <NButton quaternary circle size="small" :loading="loading" @click="refreshData">
            <template #icon>
              <SvgIcon icon="ant-design:reload-outlined" />
            </template>
          </NButton>
          <NButton quaternary circle size="small" @click="goToMonitor">
            <template #icon>
              <SvgIcon icon="ant-design:ellipsis-outlined" />
            </template>
          </NButton>
        </NSpace>
      </div>
    </template>

    <NGrid :cols="2" :x-gap="12" :y-gap="12">
      <NGi v-for="item in monitorItems" :key="item.key">
        <div class="monitor-item">
          <div class="monitor-header">
            <div class="monitor-icon" :style="{ color: item.color }">
              <SvgIcon :icon="item.icon" />
            </div>
            <span class="monitor-label">{{ item.label }}</span>
          </div>
          <div class="monitor-body">
            <div v-if="item.key === 'thread'" class="monitor-value">
              {{ item.value() }}
              <span class="monitor-unit">/ {{ getMax(item) }}</span>
            </div>
            <div v-else class="monitor-value">
              {{ item.value() }}
              <span class="monitor-unit">{{ item.unit }}</span>
            </div>
            <NProgress
              v-if="item.key !== 'thread'"
              type="line"
              :percentage="getPercentage(item)"
              :status="getStatusType(getPercentage(item))"
              :height="8"
              :border-radius="4"
              :fill-border-radius="4"
            />
            <NProgress
              v-else
              type="line"
              :percentage="getPercentage(item)"
              :status="getStatusType(getPercentage(item))"
              :height="8"
              :border-radius="4"
              :fill-border-radius="4"
            />
          </div>
        </div>
      </NGi>
    </NGrid>

    <NDivider />

    <div class="quick-actions">
      <NButton quaternary size="small" @click="refreshData">
        <template #icon>
          <SvgIcon icon="ant-design:reload-outlined" />
        </template>
        {{ $t('page.home.refreshData') }}
      </NButton>
      <NButton quaternary size="small" @click="handlePoolShrink">
        <template #icon>
          <SvgIcon icon="ant-design:thunderbolt-outlined" />
        </template>
        {{ $t('page.home.shrinkPool') }}
      </NButton>
      <NButton quaternary size="small" @click="goToMonitor">
        <template #icon>
          <SvgIcon icon="ant-design:monitor-outlined" />
        </template>
        {{ $t('page.home.moreDetails') }}
      </NButton>
    </div>
  </NCard>
</template>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.monitor-item {
  background: #fafafa;
  border-radius: 8px;
  padding: 12px;
  transition: all 0.3s;
}

.monitor-item:hover {
  background: #f0f0f0;
}

.monitor-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.monitor-icon {
  font-size: 20px;
}

.monitor-label {
  font-size: 14px;
  color: #666;
}

.monitor-body {
  padding-top: 4px;
}

.monitor-value {
  font-size: 20px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
}

.monitor-unit {
  font-size: 12px;
  color: #999;
  margin-left: 4px;
}

.card-wrapper {
  height: 100%;
}

.quick-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>
