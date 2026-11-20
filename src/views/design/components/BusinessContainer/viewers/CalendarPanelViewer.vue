<script setup lang="ts">
import { ref } from 'vue';

// 20260429-支持动态标题配置
withDefaults(
  defineProps<{
    showBuiltinTitle?: boolean;
    builtinTitle?: string;
    builtinMore?: {
      enabled?: boolean;
      text?: string;
      url?: string;
      openMode?: 'modal' | 'newWindow';
      modalSize?: {
        sizeMode?: 'default' | 'custom';
        width?: number;
        height?: number;
      };
    };
  }>(),
  {
    showBuiltinTitle: true,
    builtinMore: () => ({ enabled: true })
  }
);

const scheduleList = ref([
  { id: 1, title: '项目评审会议', time: '09:00', type: '会议', color: '#409eff' },
  { id: 2, title: '代码评审', time: '14:00', type: '评审', color: '#67c23a' },
  { id: 3, title: '周报撰写', time: '17:00', type: '任务', color: '#e6a23c' }
]);
const getSchedule = (day: string) => scheduleList.value.some(s => day.includes('28'));
</script>

<template>
  <div class="calendar-panel-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '日程管理' }}</span>
      <ElButton size="small" type="primary">添加日程</ElButton>
    </div>
    <div class="panel-content">
      <ElCalendar>
        <template #date-cell="{ data }">
          <div class="date-cell">
            <span>{{ data.day.split('-').slice(2).join('') }}</span>
            <div v-if="getSchedule(data.day)" class="schedule-dot"></div>
          </div>
        </template>
      </ElCalendar>
      <div class="schedule-list">
        <div class="schedule-title">今日日程</div>
        <div v-for="item in scheduleList" :key="item.id" class="schedule-item">
          <div class="schedule-time">{{ item.time }}</div>
          <div class="schedule-info">
            <ElTag size="small" :color="item.color">{{ item.type }}</ElTag>
            <span class="schedule-name">{{ item.title }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
.calendar-panel-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow-y: auto;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.title {
  font-weight: 600;
  color: var(--text-1, rgb(26, 26, 26));
}
.panel-content {
  padding: 12px 16px;
}
.date-cell {
  position: relative;
  text-align: center;
}
.schedule-dot {
  position: absolute;
  bottom: 2px;
  left: 50%;
  transform: translateX(-50%);
  width: 4px;
  height: 4px;
  background: #409eff;
  border-radius: 50%;
}
.schedule-list {
  margin-top: 12px;
}
.schedule-title {
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 8px;
}
.schedule-item {
  display: flex;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px solid #f5f5f5;
}
.schedule-time {
  width: 50px;
  color: #409eff;
  font-weight: 500;
}
.schedule-info {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}
.schedule-name {
  color: var(--text-1, rgb(26, 26, 26));
  font-size: 14px;
}
</style>
