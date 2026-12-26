<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { NAlert, NCard, NGi, NGrid, NSpin, NStatistic } from 'naive-ui';
import { type TaskStatistics, fetchTaskStatistics } from '@/service/api/monitor/scheduler';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import TaskList from './components/TaskList.vue';
import TaskLog from './components/TaskLog.vue';

defineOptions({ name: 'MonitorScheduler' });

const { hasAuth } = useAuth();

const loading = ref(false);
const statistics = ref<TaskStatistics>({});
const activeTab = ref<'task' | 'log'>('task');

const tabs = computed(() => [
  { key: 'task', label: '任务列表', icon: 'material-symbols:schedule' },
  { key: 'log', label: '执行日志', icon: 'material-symbols:article-outline' }
]);

// 统计卡片配置：suffix 仅成功率卡片存在，显式声明可选字段避免联合类型收窄
const statCards: Array<{ key: string; label: string; icon: string; suffix?: string }> = [
  { key: 'totalTasks', label: '总任务数', icon: 'material-symbols:task-outline' },
  { key: 'runningTasks', label: '运行中', icon: 'material-symbols:play-circle-outline' },
  { key: 'pausedTasks', label: '已暂停', icon: 'material-symbols:pause-circle-outline' },
  { key: 'todayExecCount', label: '今日执行', icon: 'material-symbols:event-upcoming-outline' },
  { key: 'successRate', label: '成功率', icon: 'material-symbols:percent', suffix: '%' }
];

async function loadStatistics() {
  if (!hasAuth('monitor:scheduler:statistic')) return;
  loading.value = true;
  try {
    const { data } = await fetchTaskStatistics();
    statistics.value = data || {};
  } catch {
    statistics.value = {};
  } finally {
    loading.value = false;
  }
}

function handleTabChange(key: 'task' | 'log') {
  activeTab.value = key;
}

function onStatisticsRefresh() {
  loadStatistics();
}

onMounted(() => {
  loadStatistics();
});
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden">
    <!-- 统计卡片 -->
    <NCard v-if="hasAuth('monitor:scheduler:statistic')" :bordered="false" size="small" class="statistics-card">
      <NSpin :show="loading">
        <NGrid :cols="5" :x-gap="16" :y-gap="16" responsive="screen" :item-responsive="true">
          <NGi
            v-for="stat in statCards"
            :key="stat.key"
            span="0:5 s:5 m:3 l:3"
          >
            <div class="stat-item">
              <div class="stat-icon">
                <Icon :icon="stat.icon" class="text-24px" />
              </div>
              <div class="stat-content">
                <NStatistic :label="stat.label">
                  <NNumberAnimation
                    :to="Number(statistics[stat.key as keyof TaskStatistics] || 0)"
                    :precision="stat.key === 'successRate' ? 1 : 0"
                  />
                  <template v-if="stat.suffix">
                    <span class="text-14px text-gray-400">{{ stat.suffix }}</span>
                  </template>
                </NStatistic>
              </div>
            </div>
          </NGi>
        </NGrid>
      </NSpin>
    </NCard>

    <!-- 提示信息 -->
    <NAlert v-if="!hasAuth('monitor:scheduler:statistic')" type="info" :show-icon="false">
      您没有权限查看任务统计信息，但可以查看任务列表和执行日志。
    </NAlert>

    <!-- Tab 切换 -->
    <NCard :bordered="false" size="small" class="flex-1-hidden">
      <template #header>
        <div class="flex items-center gap-16px">
          <div
            v-for="tab in tabs"
            :key="tab.key"
            class="tab-item cursor-pointer transition-all duration-300"
            :class="{ 'tab-item--active': activeTab === tab.key }"
            role="button"
            tabindex="0"
            @click="handleTabChange(tab.key as 'task' | 'log')"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <Icon :icon="tab.icon" class="text-18px" />
            <span class="ml-8px">{{ tab.label }}</span>
          </div>
        </div>
      </template>

      <!-- 任务列表 -->
      <TaskList v-if="activeTab === 'task'" @refresh="onStatisticsRefresh" />

      <!-- 执行日志 -->
      <TaskLog v-if="activeTab === 'log'" @refresh="onStatisticsRefresh" />
    </NCard>
  </div>
</template>

<style scoped>
.statistics-card {
  background: linear-gradient(135deg, var(--n-color) 0%, rgba(99, 102, 241, 0.05) 100%);
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 8px;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.stat-item:hover {
  background: rgba(99, 102, 241, 0.05);
}

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
  color: #fff;
}

.stat-content {
  flex: 1;
  min-width: 0;
}

.tab-item {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  border-radius: 8px;
  font-weight: 500;
  color: var(--n-text-color-3);
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.tab-item:hover {
  color: var(--n-text-color-1);
  background: rgba(99, 102, 241, 0.1);
}

.tab-item--active {
  color: #6366f1;
  background: rgba(99, 102, 241, 0.1);
}

.tab-item--active::after {
  content: '';
  position: absolute;
  bottom: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 24px;
  height: 3px;
  border-radius: 2px;
  background: #6366f1;
}
</style>
