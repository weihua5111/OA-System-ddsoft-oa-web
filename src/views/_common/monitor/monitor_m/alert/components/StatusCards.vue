<script setup lang="ts">
/**
 * 状态卡片组件 - Status Cards
 *
 * 功能：
 * 1. 线程数卡片
 * 2. 内存使用卡片（可点击查看详情）
 * 3. CPU核心卡片
 * 4. 系统状态指标
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { computed, defineOptions } from 'vue';
import { NButton, NCard, NProgress, NStatistic, NTag, useMessage } from 'naive-ui';
import { HardwareChipOutline, ServerOutline, SpeedometerOutline } from '@vicons/ionicons5';
import type { ProjectType } from '@/service/api/monitor';

const props = defineProps<{
  data: {
    threadCount?: number;
    maxThreadCount?: number;
    memoryUsed?: number;
    memoryMax?: number;
    memoryUsagePercent?: number;
    cpuCount?: number;
  };
  loading?: boolean;
  currentProject?: ProjectType;
}>();

const emit = defineEmits<{
  viewMemoryDetail: [];
}>();

defineOptions({ name: 'StatusCards' });

const message = useMessage();

// 计算属性
const memoryUsagePercent = computed(() => {
  return Number.parseFloat(props.data?.memoryUsagePercent?.toFixed(2) || '0');
});

const memoryUsed = computed(() => {
  return props.data?.memoryUsed || 0;
});

const memoryMax = computed(() => {
  return props.data?.memoryMax || 0;
});

const threadCount = computed(() => {
  return props.data?.threadCount || 0;
});

const maxThreadCount = computed(() => {
  return props.data?.maxThreadCount || 0;
});

const cpuCount = computed(() => {
  return props.data?.cpuCount || 0;
});

// 获取内存状态颜色
function getMemoryStatusColor(percent?: number): string {
  const p = percent || 0;
  if (p >= 90) return '#f5222d';
  if (p >= 70) return '#faad14';
  return '#52c41a';
}

// 获取内存进度状态
function getMemoryProgressStatus(percent?: number): 'success' | 'warning' | 'error' {
  const p = percent || 0;
  if (p >= 90) return 'error';
  if (p >= 70) return 'warning';
  return 'success';
}

// 点击内存卡片
function handleMemoryCardClick() {
  emit('viewMemoryDetail');
}
</script>

<template>
  <div class="status-cards">
    <NCard class="status-card" hoverable @click="handleMemoryCardClick">
      <div class="card-content">
        <div class="card-icon" style="background: rgba(24, 144, 255, 0.1)">
          <NIcon aria-hidden="true"><ServerOutline /></NIcon>
        </div>
        <div class="card-info">
          <div class="card-label">线程数</div>
          <div class="card-value">
            {{ threadCount }}
            <span class="card-suffix">/ {{ maxThreadCount }}</span>
          </div>
        </div>
      </div>
    </NCard>

    <NCard class="status-card" hoverable @click="handleMemoryCardClick">
      <div class="card-content">
        <div class="card-icon" style="background: rgba(82, 196, 26, 0.1)">
          <NIcon aria-hidden="true"><ServerOutline /></NIcon>
        </div>
        <div class="card-info">
          <div class="card-label">内存使用</div>
          <div class="card-value">
            {{ memoryUsed }} MB
            <span class="card-suffix">/ {{ memoryMax }} MB</span>
          </div>
          <NProgress
            type="line"
            :percent="memoryUsagePercent"
            :color="getMemoryStatusColor(memoryUsagePercent)"
            :show-indicator="false"
            :height="6"
            class="mt-2"
          />
        </div>
      </div>
      <div class="card-action">
        <NButton type="primary" size="tiny" text>详情</NButton>
      </div>
    </NCard>

    <NCard class="status-card" hoverable>
      <div class="card-content">
        <div class="card-icon" style="background: rgba(250, 173, 20, 0.1)">
          <NIcon aria-hidden="true"><HardwareChipOutline /></NIcon>
        </div>
        <div class="card-info">
          <div class="card-label">CPU核心</div>
          <div class="card-value">
            {{ cpuCount }}
            <span class="card-suffix">核</span>
          </div>
        </div>
      </div>
      <div class="card-status">
        <NTag type="success" size="small">在线</NTag>
      </div>
    </NCard>

    <NCard class="status-card" hoverable>
      <div class="card-content">
        <div class="card-icon" style="background: rgba(114, 46, 209, 0.1)">
          <NIcon aria-hidden="true"><SpeedometerOutline /></NIcon>
        </div>
        <div class="card-info">
          <div class="card-label">系统状态</div>
          <div class="card-value">
            <NTag :type="threadCount < 150 ? 'success' : threadCount < 200 ? 'warning' : 'error'" size="small">
              {{ threadCount < 100 ? '优秀' : threadCount < 150 ? '良好' : threadCount < 200 ? '一般' : '异常' }}
            </NTag>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.status-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}

.status-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.status-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.card-content {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.card-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 8px;
  flex-shrink: 0;
}

.card-info {
  flex: 1;
  min-width: 0;
}

.card-label {
  font-size: 14px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.card-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.2;
}

.card-suffix {
  font-size: 14px;
  font-weight: 400;
  color: var(--text-3);
}

.card-action {
  position: absolute;
  top: 12px;
  right: 12px;
}

.card-status {
  position: absolute;
  top: 12px;
  right: 12px;
}

.mt-2 {
  margin-top: 8px;
}

@media (max-width: 1200px) {
  .status-cards {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .status-cards {
    grid-template-columns: 1fr;
  }
}
</style>
