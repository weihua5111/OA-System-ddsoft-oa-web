<script setup lang="ts">
/**
 * 数据中心视图
 * j前端参考: dcHome.vue
 *
 * 功能说明：
 * 1. 数据中心主页面
 * 2. 数据可视化展示
 * 3. 数据统计面板
 */
import { onMounted, ref } from 'vue';
import { NCard, NGi, NGrid, NSpin, NStatistic, useMessage } from 'naive-ui';

const message = useMessage();
const loading = ref(false);

const statistics = ref({
  totalData: 1000000,
  dataGrowth: 15.8,
  storageUsed: 256,
  storageTotal: 512,
  apiCalls: 500000,
  activeUsers: 1200
});

onMounted(() => {
  // 加载数据
});
</script>

<template>
  <div class="dc-home">
    <div class="page-header">
      <h2>数据中心</h2>
      <p>数据统计与分析平台</p>
    </div>

    <!-- 数据统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" style="margin-bottom: 16px">
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <NStatistic :value="statistics.totalData" label="数据总量">
            <template #suffix>条</template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <NStatistic :value="statistics.dataGrowth" label="数据增长率">
            <template #suffix>%</template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <NStatistic :value="statistics.storageUsed" label="存储使用">
            <template #suffix>/{{ statistics.storageTotal }} GB</template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <NStatistic :value="statistics.activeUsers" label="活跃用户">
            <template #suffix>人</template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 数据图表区域 -->
    <NGrid :cols="2" :x-gap="16" :y-gap="16">
      <NGi>
        <NCard title="数据趋势" :bordered="false" style="border-radius: 8px">
          <div class="chart-placeholder">
            <p>图表区域 - 数据趋势图</p>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard title="数据分布" :bordered="false" style="border-radius: 8px">
          <div class="chart-placeholder">
            <p>图表区域 - 数据分布图</p>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.dc-home {
  padding: 16px;
}

.page-header {
  margin-bottom: 24px;
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
}

.page-header h2 {
  margin: 0 0 8px 0;
  font-size: 22px;
}

.page-header p {
  margin: 0;
  font-size: 14px;
  opacity: 0.9;
}

.chart-placeholder {
  height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border-radius: 8px;
  color: var(--text-3);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
