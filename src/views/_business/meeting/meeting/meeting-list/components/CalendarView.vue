<script setup lang="ts">
/**
 * 日历视图组件
 */
import { ref, computed, h } from 'vue';
import { NCalendar, NButton, NSpace, NBadge } from 'naive-ui';

import type { CalendarEvent } from '../../types';

const props = defineProps<{
  events: CalendarEvent[];
}>();

const emit = defineEmits<{
  (e: 'event-click', meetingId: string): void;
}>();

/** 日历日期 */
const calendarValue = ref(Date.now());

/** 当前视图 */
const currentView = ref<'month' | 'week'>('month');

/** 获取日期对应的会议 */
function getDateMeetings(date: Date): CalendarEvent[] {
  const dateStr = formatDate(date);
  return props.events.filter(event => {
    const start = event.start?.split(' ')[0] || '';
    const end = event.end?.split(' ')[0] || '';
    return dateStr >= start && dateStr <= end;
  });
}

/** 格式化日期 */
function formatDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** 日期单元格渲染 */
function dateCellRender(date: Date) {
  const meetings = getDateMeetings(date);
  if (meetings.length === 0) return null;

  return meetings.slice(0, 3).map(meeting => ({
    key: meeting.id,
    virtual: true,
    props: {
      type: 'success',
      size: 'small'
    },
    default: () =>
      h(
        'div',
        {
          style: {
            padding: '2px 4px',
            fontSize: '12px',
            cursor: 'pointer',
            backgroundColor: meeting.backgroundColor || '#1890ff',
            color: '#fff',
            borderRadius: '4px',
            marginBottom: '2px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          },
          onClick: (e: MouseEvent) => {
            e.stopPropagation();
            emit('event-click', meeting.id);
          }
        },
        meeting.title
      )
  }));
}

/** 切换视图 */
function toggleView(view: 'month' | 'week') {
  currentView.value = view;
}

/** 跳转到今天 */
function goToToday() {
  calendarValue.value = Date.now();
}
</script>

<template>
  <div class="calendar-view">
    <div class="calendar-toolbar">
      <NSpace>
        <NButton
          :type="currentView === 'month' ? 'primary' : 'default'"
          size="small"
          @click="toggleView('month')"
        >
          月视图
        </NButton>
        <NButton
          :type="currentView === 'week' ? 'primary' : 'default'"
          size="small"
          @click="toggleView('week')"
        >
          周视图
        </NButton>
        <NButton size="small" @click="goToToday">
          今天
        </NButton>
      </NSpace>
    </div>

    <NCalendar
      v-model:value="calendarValue"
      :is-date-disabled="() => false"
      :render-slot="dateCellRender"
      :mode="currentView"
      class="calendar-component"
    />
  </div>
</template>

<style scoped lang="scss">
.calendar-view {
  height: 100%;
  display: flex;
  flex-direction: column;

  .calendar-toolbar {
    padding: 12px;
    border-bottom: 1px solid #f0f0f0;
  }

  .calendar-component {
    flex: 1;
    overflow: auto;
  }
}
</style>
