<script setup lang="ts">
/**
 * 任务时间视图
 * j前端参考: taskTime.vue
 * 
 * 功能说明：
 * 1. 任务时间管理
 * 2. 工时统计
 */
import { ref, onMounted } from 'vue';
import { NCard, NButton, NIcon, NStatistic, NGrid, NGi, useMessage } from 'naive-ui';
;

const message = useMessage();
const loading = ref(false);

const statistics = ref({
  totalHours: 120,
  todayHours: 8,
  weekHours: 40,
  monthHours: 160
});

function handleRefresh() {
  message.success('刷新成功');
}

onMounted(() => {
  // 加载数据
});
</script>

<template>
  <div class="task-time-view">
    <NCard title="任务时间统计" :bordered="false" style="border-radius: 8px;">
      <NGrid :cols="4" :x-gap="16" :y-gap="16">
        <NGi>
          <div class="stat-card">
            <NStatistic :value="statistics.totalHours">
              <template #label>总工时</template>
              <template #suffix>小时</template>
            </NStatistic>
          </div>
        </NGi>
        <NGi>
          <div class="stat-card">
            <NStatistic :value="statistics.todayHours">
              <template #label>今日工时</template>
              <template #suffix>小时</template>
            </NStatistic>
          </div>
        </NGi>
        <NGi>
          <div class="stat-card">
            <NStatistic :value="statistics.weekHours">
              <template #label>本周工时</template>
              <template #suffix>小时</template>
            </NStatistic>
          </div>
        </NGi>
        <NGi>
          <div class="stat-card">
            <NStatistic :value="statistics.monthHours">
              <template #label>本月工时</template>
              <template #suffix>小时</template>
            </NStatistic>
          </div>
        </NGi>
      </NGrid>
    </NCard>
  </div>
</template>

<style scoped>
.task-time-view {
  padding: 16px;
}

.stat-card {
  padding: 20px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
