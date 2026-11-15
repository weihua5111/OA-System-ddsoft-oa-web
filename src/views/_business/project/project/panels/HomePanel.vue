<script setup lang="ts">
/**
 * 首页面板组件
 * j前端参考: HomePanel.vue
 *
 * 功能说明：
 * 1. 首页综合信息展示
 * 2. 任务统计、流程统计、会议统计
 */
import { onMounted, ref } from 'vue';
import { NCard, NGi, NGrid, NIcon, NProgress, NStatistic, NTag, useMessage } from 'naive-ui';
import { fetchProjectHomeData } from '@/service/api/project';
import type { FlowCount, MeetingCount, ProjectAnalysisData, TaskCount } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';

const message = useMessage();

const loading = ref(false);
const homeData = ref<{
  statistics?: ProjectAnalysisData;
  taskCount?: TaskCount;
  flowCount?: FlowCount;
  meetingCount?: MeetingCount;
}>({});

/**
 * 加载首页数据
 */
async function loadHomeData() {
  loading.value = true;

  try {
    const res = await fetchProjectHomeData();
    if (res?.data) {
      homeData.value = res.data;
    }
  } catch (error) {
    console.error('加载首页数据失败:', error);
    message.error('加载首页数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  loadHomeData();
}

onMounted(() => {
  loadHomeData();
});
</script>

<template>
  <div class="home-panel">
    <NCard :bordered="false" :body-style="{ padding: '16px' }" style="border-radius: 8px; height: 100%">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">数据概览</span>
          <NTag type="info" size="small">实时更新</NTag>
        </div>
      </template>

      <div class="overview-content">
        <!-- 任务统计 -->
        <div class="overview-section">
          <div class="section-title">任务统计</div>
          <div class="stats-row">
            <div class="stat-item">
              <NStatistic :value="homeData.taskCount?.countAll || 0">
                <template #label>任务总数</template>
              </NStatistic>
            </div>
            <div class="stat-item">
              <NStatistic :value="homeData.taskCount?.countOngoing || 0">
                <template #label>进行中</template>
              </NStatistic>
            </div>
            <div class="stat-item">
              <NStatistic :value="homeData.taskCount?.countFinished || 0">
                <template #label>已完成</template>
              </NStatistic>
            </div>
            <div class="stat-item warning">
              <NStatistic :value="homeData.taskCount?.countTimeOut || 0">
                <template #label>已超时</template>
              </NStatistic>
            </div>
          </div>
        </div>

        <!-- 流程统计 -->
        <div class="overview-section">
          <div class="section-title">流程统计</div>
          <div class="stats-row">
            <div class="stat-item">
              <NStatistic :value="homeData.flowCount?.daiban || 0">
                <template #label>待办流程</template>
              </NStatistic>
            </div>
            <div class="stat-item">
              <NStatistic :value="homeData.flowCount?.commonly || 0">
                <template #label>普通流程</template>
              </NStatistic>
            </div>
            <div class="stat-item warning">
              <NStatistic :value="homeData.flowCount?.timeOut || 0">
                <template #label>超时流程</template>
              </NStatistic>
            </div>
          </div>
        </div>

        <!-- 会议统计 -->
        <div class="overview-section">
          <div class="section-title">会议统计</div>
          <div class="stats-row">
            <div class="stat-item">
              <NStatistic :value="homeData.meetingCount?.all || 0">
                <template #label>会议总数</template>
              </NStatistic>
            </div>
            <div class="stat-item">
              <NStatistic :value="homeData.meetingCount?.ongoing || 0">
                <template #label>进行中</template>
              </NStatistic>
            </div>
            <div class="stat-item">
              <NStatistic :value="homeData.meetingCount?.thisWeek || 0">
                <template #label>本周</template>
              </NStatistic>
            </div>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.home-panel {
  width: 100%;
  height: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.overview-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.overview-section {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.stats-row {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.stat-item {
  text-align: center;
}

.stat-item.warning :deep(.n-statistic .n-statistic-value) {
  color: #e6a23c;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 24px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

:deep(.n-statistic .n-statistic-label) {
  font-size: 12px;
  color: var(--text-2);
}
</style>
