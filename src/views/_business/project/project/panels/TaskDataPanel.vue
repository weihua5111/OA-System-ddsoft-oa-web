<script setup lang="ts">
/**
 * 任务数据面板组件
 * j前端参考: taskDataPlanel.vue
 * 
 * 功能说明：
 * 1. 任务统计数据展示
 * 2. 任务状态分布
 */
import { ref, onMounted } from 'vue';
import { 
  NCard, NGrid, NGi, NStatistic, NButton, NIcon, 
  NProgress, useMessage 
} from 'naive-ui';
;
import PanelContainer from '../components/PanelContainer.vue';
import { fetchTaskCount } from '@/service/api/project';
import type { TaskCount } from '@/types/api/project';

const message = useMessage();

const loading = ref(false);
const countData = ref<TaskCount>({
  countAll: 0,
  countUnread: 0,
  countUnAssign: 0,
  countUnstarted: 0,
  countOngoing: 0,
  countTimeOut: 0,
  countFinished: 0
});

/**
 * 加载任务统计
 */
async function loadTaskCount() {
  loading.value = true;
  
  try {
    const res = await fetchTaskCount();
    if (res?.data) {
      countData.value = res.data;
    }
  } catch (error) {
    console.error('加载任务统计失败:', error);
    message.error('加载任务统计失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  loadTaskCount();
}

onMounted(() => {
  loadTaskCount();
});

const formatPercent = (finished: number, total: number) => {
  if (total === 0) return 0;
  return Math.round((finished / total) * 100);
};
</script>

<template>
  <div class="task-data-panel">
    <NCard 
      :bordered="false" 
      :body-style="{ padding: '16px' }" 
      style="border-radius: 8px;"
    >
      <template #header>
        <div class="panel-header">
          <span class="panel-title">任务统计</span>
        </div>
      </template>

      <div class="stats-grid">
        <div class="stat-item">
          <div class="stat-value primary">{{ countData.countAll }}</div>
          <div class="stat-label">任务总数</div>
        </div>
        <div class="stat-item">
          <div class="stat-value">{{ countData.countUnstarted }}</div>
          <div class="stat-label">未开始</div>
        </div>
        <div class="stat-item">
          <div class="stat-value success">{{ countData.countOngoing }}</div>
          <div class="stat-label">进行中</div>
        </div>
        <div class="stat-item">
          <div class="stat-value warning">{{ countData.countTimeOut }}</div>
          <div class="stat-label">已超时</div>
        </div>
        <div class="stat-item">
          <div class="stat-value error">{{ countData.countFinished }}</div>
          <div class="stat-label">已完成</div>
        </div>
      </div>

      <!-- 完成率 -->
      <div class="completion-rate">
        <div class="rate-header">
          <span class="rate-label">完成率</span>
          <span class="rate-value">
            {{ formatPercent(countData.countFinished, countData.countAll) }}%
          </span>
        </div>
        <NProgress
          type="line"
          :percentage="countData.countAll > 0 ? Math.round((countData.countFinished / countData.countAll) * 100) : 0"
          :height="8"
          :border-radius="4"
          :fill-border-radius="4"
          :show-indicator="false"
          status="success"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.task-data-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.stat-item {
  text-align: center;
  padding: 12px 8px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.stat-value {
  font-size: 22px;
  font-weight: 600;
  color: #333;
}

.stat-value.primary {
  color: #0088fe;
}

.stat-value.success {
  color: #18a058;
}

.stat-value.warning {
  color: #e6a23c;
}

.stat-value.error {
  color: #f56c6c;
}

.stat-label {
  font-size: 12px;
  color: #666;
  margin-top: 4px;
}

.completion-rate {
  padding: 12px 16px;
  background: var(--surface-bg-color);
  border-radius: 8px;
}

.rate-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.rate-label {
  font-size: 13px;
  color: #666;
}

.rate-value {
  font-size: 14px;
  font-weight: 600;
  color: #18a058;
}

:deep(.n-card) {
  border-radius: 8px;
}

@media (max-width: 768px) {
  .stats-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
