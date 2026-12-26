<script setup lang="ts">
/**
 * 告警配置组件 - Alert Config
 *
 * 功能：
 * 1. 告警配置详情展示
 * 2. 检测间隔和阈值配置
 * 3. 告警状态查看
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NGi,
  NGrid,
  NSpace,
  NSpin,
  NStatistic,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import { AlertCircleOutline, CheckmarkCircleOutline, RefreshOutline } from '@vicons/ionicons5';
import type { ProjectType } from '@/service/api/monitor';
import type { AlertConfig, AlertProjectKey } from '@/service/api/monitor/alert';
import { fetchAlertConfig } from '@/service/api/monitor/alert';

const props = defineProps<AlertConfigProps>();

const emit = defineEmits<{
  change: [config: AlertConfig];
}>();

defineOptions({ name: 'AlertConfig' });

/** alert.ts 仅支持 srjeeping/flowsvc；父级可能传入 monitor 项目键，未知值按 service 默认 srjeeping 归一 */
const asMonitorProject = (project: string | undefined): AlertProjectKey =>
  project === 'flowsvc' ? 'flowsvc' : 'srjeeping';

export interface AlertConfigProps {
  currentProject?: ProjectType;
}

const message = useMessage();

// 状态
const loading = ref(false);

// 告警配置
const alertConfig = ref<AlertConfig>({
  detectionInterval: '30秒',
  threadGrowthThreshold: 50,
  autoCleanupThreshold: 150,
  alertCooldownTime: '10分钟',
  autoCleanupEnabled: true,
  baselineThreadCount: 100,
  currentThreadCount: 0,
  threadGrowth: 0
});

// 加载告警配置
async function loadAlertConfig() {
  loading.value = true;
  try {
    const res = await fetchAlertConfig(asMonitorProject(props.currentProject));
    if (res) {
      const data = (res as any).config || res;
      alertConfig.value = {
        detectionInterval: data.detectionInterval || '30秒',
        threadGrowthThreshold: data.threadGrowthThreshold || 50,
        autoCleanupThreshold: data.autoCleanupThreshold || 150,
        alertCooldownTime: data.alertCooldownTime || '10分钟',
        autoCleanupEnabled: data.autoCleanupEnabled ?? true,
        baselineThreadCount: data.baselineThreadCount || 100,
        currentThreadCount: data.currentThreadCount || 0,
        threadGrowth: data.threadGrowth || 0
      };
      emit('change', alertConfig.value);
    }
  } catch (error) {
    console.error('加载告警配置失败:', error);
  } finally {
    loading.value = false;
  }
}

// 刷新配置
function handleRefresh() {
  loadAlertConfig();
  message.success('配置已更新');
}

// 线程增长警告状态
const isWarning = () => alertConfig.value.threadGrowth > alertConfig.value.threadGrowthThreshold;

const getStatusType = (): 'success' | 'warning' | 'error' => {
  if (isWarning()) return 'error';
  if (alertConfig.value.threadGrowth > alertConfig.value.threadGrowthThreshold * 0.7) return 'warning';
  return 'success';
};

const getAutoCleanupType = (): 'success' | 'error' => {
  return alertConfig.value.autoCleanupEnabled ? 'success' : 'error';
};

// 组件挂载时
onMounted(() => {
  loadAlertConfig();
});

defineExpose({
  loadAlertConfig
});

const formatRound = (value: number) => {
  return Math.round(value);
};
</script>

<template>
  <NCard title="告警配置" size="small">
    <template #header-extra>
      <NButton size="tiny" :loading="loading" @click="handleRefresh">
        <template #icon>
          <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
        </template>
        刷新
      </NButton>
    </template>

    <NSpin :show="loading">
      <!-- 配置统计 -->
      <NGrid :cols="4" :x-gap="12" :y-gap="12" class="mb-4">
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="检测间隔">
              {{ alertConfig.detectionInterval }}
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="告警阈值">
              {{ alertConfig.threadGrowthThreshold }}
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="清理阈值">
              {{ alertConfig.autoCleanupThreshold }}
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="冷却时间">
              {{ alertConfig.alertCooldownTime }}
            </NStatistic>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 线程增长统计 -->
      <NCard title="线程增长统计" size="small" class="mb-4">
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <NGi>
            <div class="stat-item">
              <div class="stat-label">基线线程数</div>
              <div class="stat-value">{{ alertConfig.baselineThreadCount }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="stat-item">
              <div class="stat-label">当前线程数</div>
              <div class="stat-value">{{ alertConfig.currentThreadCount }}</div>
            </div>
          </NGi>
          <NGi>
            <div class="stat-item">
              <div class="stat-label">线程增长</div>
              <div class="stat-value" :style="{ color: isWarning() ? '#f5222d' : '#52c41a' }">
                +{{ alertConfig.threadGrowth }}
              </div>
            </div>
          </NGi>
        </NGrid>

        <!-- 告警 -->
        <NAlert v-if="isWarning()" type="error" class="mt-4" closable>
          <template #header>线程增长告警</template>
          当前线程增长数已达到基线的{{
            formatRound((alertConfig.threadGrowth / alertConfig.threadGrowthThreshold) * 100)
          }}%，超过阈值
        </NAlert>
      </NCard>

      <!-- 自动清理状态 -->
      <NCard title="自动清理状态" size="small">
        <NDescriptions :column="1" size="small">
          <NDescriptionsItem label="自动清理开关">
            <NSwitch :value="alertConfig.autoCleanupEnabled" disabled />
            <NTag :type="getAutoCleanupType()" size="small" class="ml-2">
              {{ alertConfig.autoCleanupEnabled ? '已启用' : '已禁用' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="状态">
            <NSpace align="center">
              <NIcon :color="alertConfig.autoCleanupEnabled ? '#52c41a' : '#f5222d'" size="16" aria-hidden="true">
                <component :is="alertConfig.autoCleanupEnabled ? CheckmarkCircleOutline : AlertCircleOutline" />
              </NIcon>
              <span>{{ alertConfig.autoCleanupEnabled ? '自动清理已启用' : '自动清理已禁用' }}</span>
            </NSpace>
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <!-- 配置说明 -->
      <NCard title="配置说明" size="small" class="mt-4">
        <NDescriptions :column="1" bordered size="small">
          <NDescriptionsItem label="检测间隔">
            {{ alertConfig.detectionInterval }}
          </NDescriptionsItem>
          <NDescriptionsItem label="线程增长阈值">
            {{ alertConfig.threadGrowthThreshold }}
          </NDescriptionsItem>
          <NDescriptionsItem label="清理阈值">
            {{ alertConfig.autoCleanupThreshold }}
          </NDescriptionsItem>
          <NDescriptionsItem label="冷却时间">
            {{ alertConfig.alertCooldownTime }}
          </NDescriptionsItem>
          <NDescriptionsItem label="基线线程数">
            {{ alertConfig.baselineThreadCount }}
          </NDescriptionsItem>
        </NDescriptions>

        <NAlert type="info" class="mt-4">
          <template #header>配置说明</template>
          <ul class="config-info">
            <li>
              <strong>检测间隔</strong>
              ：系统定时检测线程数量的时间间隔
            </li>
            <li>
              <strong>线程增长阈值</strong>
              ：超过基线数量的百分比阈值
            </li>
            <li>
              <strong>清理阈值</strong>
              ：超过此阈值时自动执行清理
            </li>
            <li>
              <strong>冷却时间</strong>
              ：告警触发后的冷却时间，防止重复告警
            </li>
          </ul>
        </NAlert>
      </NCard>
    </NSpin>
  </NCard>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.ml-2 {
  margin-left: 8px;
}

.stat-item {
  text-align: center;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 4px;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.config-info {
  margin: 0;
  padding-left: 20px;
}

.config-info li {
  margin-bottom: 4px;
}
</style>
