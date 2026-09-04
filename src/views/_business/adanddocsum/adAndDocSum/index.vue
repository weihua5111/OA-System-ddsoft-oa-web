<script setup lang="ts">
/**
 * 工作纪实主页
 * j前端参考: 旧tr/src/views/adAndDocSum/list.vue
 * 支持日/周/月/季度工作纪实的标签页切换
 */
import { ref } from 'vue';
import { NCard, NTabs, NTabPane, NIcon } from 'naive-ui';

import {
  DocumentTextOutline,
  TimeOutline,
  CalendarOutline,
  BarChartOutline
} from '@vicons/ionicons5';;;
import Day from './Day.vue';
import Week from './Week.vue';
import Month from './Month.vue';
import Quarter from './Quarter.vue';

const activeTab = ref('day');
</script>

<template>
  <div class="ad-and-doc-sum-container">
    <NCard :bordered="false" class="main-card">
      <NTabs v-model:value="activeTab" type="line" tab-style="min-width: 120px;">
        <NTabPane name="day">
          <template #tab>
            <div class="tab-label">
              <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
              <span>日工作纪实</span>
            </div>
          </template>
          <Day />
        </NTabPane>

        <NTabPane name="week">
          <template #tab>
            <div class="tab-label">
              <NIcon aria-hidden="true"><BarChartOutline /></NIcon>
              <span>周工作纪实</span>
            </div>
          </template>
          <Week />
        </NTabPane>

        <NTabPane name="month">
          <template #tab>
            <div class="tab-label">
              <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
              <span>月工作纪实</span>
            </div>
          </template>
          <Month />
        </NTabPane>

        <NTabPane name="quarter">
          <template #tab>
            <div class="tab-label">
              <NIcon aria-hidden="true"><TimeOutline /></NIcon>
              <span>季度工作纪实</span>
            </div>
          </template>
          <Quarter />
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.ad-and-doc-sum-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.main-card {
  border-radius: 8px;
  min-height: calc(100vh - 152px);
}

.tab-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-tabs-nav) {
  padding: 0 16px;
}

:deep(.n-tab-pane) {
  padding: 16px 0 0 0;
}
</style>
