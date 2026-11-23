<script setup lang="ts">
/**
 * WorkRecord 工作纪实模块主入口
 * 对应j前端 adAndDocSum/list.vue
 *
 * 功能:
 * 1. 左侧标签页切换日/周/月/季度工作纪实
 * 2. 右侧内容区显示对应的纪实列表
 * 3. 统一的搜索和筛选功能
 */
import { defineOptions } from 'vue';
import { onMounted, ref, watch } from 'vue';
import { NCard, NScrollbar, NTabPane, NTabs } from 'naive-ui';
import { $t } from '@/locales';
import DayRecord from './DayRecord.vue';
import WeekRecord from './WeekRecord.vue';
import MonthRecord from './MonthRecord.vue';
import QuarterRecord from './QuarterRecord.vue';

defineOptions({ name: 'WorkRecordIndex' });

/** 当前激活的标签页 */
type TabKey = 'day' | 'week' | 'month' | 'quarter';
const activeTab = ref<TabKey>('day');

/** Tab选项配置 */
const tabOptions: { key: TabKey; label: string }[] = [
  { key: 'day', label: '日工作纪实' },
  { key: 'week', label: '周工作纪实' },
  { key: 'month', label: '月工作纪实' },
  { key: 'quarter', label: '季度工作纪实' }
];

/** Tab标签映射 */
const tabLabels: Record<TabKey, string> = {
  day: '日工作纪实',
  week: '周工作纪实',
  month: '月工作纪实',
  quarter: '季度工作纪实'
};

onMounted(() => {
  // 从 sessionStorage 恢复上次选中的标签
  const savedTab = sessionStorage.getItem('workRecordActiveTab');
  if (savedTab && tabOptions.some(t => t.key === savedTab)) {
    activeTab.value = savedTab as TabKey;
  }
});

/** Tab切换处理 */
function handleTabChange(key: TabKey) {
  activeTab.value = key;
  sessionStorage.setItem('workRecordActiveTab', key);
}
</script>

<template>
  <div class="workrecord-container">
    <NCard class="workrecord-card">
      <div class="workrecord-content">
        <!-- 左侧标签导航 -->
        <div class="workrecord-tabs">
          <NScrollbar>
            <div class="tabs-list">
              <div
                v-for="tab in tabOptions"
                :key="tab.key"
                class="tab-item"
                :class="[{ active: activeTab === tab.key }]"
                role="button"
                tabindex="0"
                @click="handleTabChange(tab.key)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <span class="tab-label">{{ tab.label }}</span>
              </div>
            </div>
          </NScrollbar>
        </div>

        <!-- 右侧内容区 -->
        <div class="workrecord-main">
          <!-- 日工作纪实 -->
          <DayRecord v-show="activeTab === 'day'" />
          <!-- 周工作纪实 -->
          <WeekRecord v-show="activeTab === 'week'" />
          <!-- 月工作纪实 -->
          <MonthRecord v-show="activeTab === 'month'" />
          <!-- 季度工作纪实 -->
          <QuarterRecord v-show="activeTab === 'quarter'" />
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.workrecord-container {
  height: 100%;
  padding: 16px;
}

.workrecord-card {
  height: 100%;
  border-radius: 12px;
}

.workrecord-content {
  display: flex;
  height: 100%;
  gap: 16px;
}

.workrecord-tabs {
  width: 180px;
  flex-shrink: 0;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px 8px;
}

.tabs-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.tab-item {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  color: var(--text-2);
  font-size: 14px;
}

.tab-item:hover {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}

.tab-item.active {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
  font-weight: 500;
}

.tab-label {
  white-space: nowrap;
}

.workrecord-main {
  flex: 1;
  min-width: 0;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
  overflow: hidden;
}
</style>
