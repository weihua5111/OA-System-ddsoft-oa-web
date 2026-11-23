<script setup lang="ts">
/**
 * 会议管理视图
 * 源文件: 旧tr/src/views/project/conference.vue
 *
 * 功能说明：
 * 1. 会议室日历视图
 * 2. 会议室选择
 * 3. 会议预约
 */
import { onMounted, ref } from 'vue';
import { h } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCalendar, NCard, NEmpty, NGi, NGrid, NIcon, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline, TodayOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

const router = useRouter();
const message = useMessage();

/** 当前Tab选中 */
const activeTab = ref('1');

/** 会议室列表 */
const meetingRooms = ref([
  { key: '1', tab: '会议室1' },
  { key: '2', tab: '会议室2' },
  { key: '3', tab: '会议室3' }
]);

/** 会议事件数据 */
interface MeetingEvent {
  id: number;
  title: string;
  start: string;
  end: string;
  color: string;
}

const meetingEvents = ref<MeetingEvent[]>([
  { id: 1, title: '已被预定', start: '2026-04-07 09:00', end: '2026-04-07 10:30', color: 'orange' },
  { id: 2, title: '产品评审会', start: '2026-04-10 14:00', end: '2026-04-10 16:00', color: '#1890ff' }
]);

/** 当前选中日期 */
const selectedDate = ref<Date | null>(null);

/** Tab切换 */
function handleTabChange(key: string) {
  activeTab.value = key;
  message.info(`切换到${key}会议室`);
}

/** 日期选择 */
function onDateSelect(date: Date) {
  selectedDate.value = date;
}

/** 事件点击 */
function onEventClick(event: MeetingEvent) {
  message.warning('该时段已被预定');
}

/** 上一个月 */
function prevMonth() {
  message.info('上一周');
}

/** 下一个月 */
function nextMonth() {
  message.info('下一周');
}

/** 回到今天 */
function goToToday() {
  selectedDate.value = new Date();
  message.success('已回到今天');
}

onMounted(() => {
  selectedDate.value = new Date();
});
</script>

<template>
  <div class="conference-view">
    <!-- 会议室Tab -->
    <NCard :bordered="false" style="border-radius: 8px; margin-bottom: 16px">
      <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <NTabPane v-for="room in meetingRooms" :key="room.key" :name="room.key" :tab="room.tab" />
      </NTabs>
    </NCard>

    <!-- 日历视图 -->
    <NCard :bordered="false" style="border-radius: 8px">
      <!-- 工具栏 -->
      <template #header>
        <div class="toolbar">
          <div class="toolbar-left">
            <NButton quaternary circle @click="prevMonth">
              <template #icon>
                <NIcon :component="ChevronBackOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton @click="goToToday">
              <template #icon>
                <NIcon :component="TodayOutline" aria-hidden="true" />
              </template>
              今天
            </NButton>
            <NButton quaternary circle @click="nextMonth">
              <template #icon>
                <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
          <div class="toolbar-right">
            <NTag type="warning">已被预定</NTag>
            <NTag type="info">可选</NTag>
          </div>
        </div>
      </template>

      <!-- 日历 -->
      <NCalendar v-model:value="selectedDate" class="meeting-calendar" @update:value="onDateSelect" />

      <!-- 会议事件列表 -->
      <div class="meeting-events">
        <div class="events-title">今日会议</div>
        <NEmpty v-if="meetingEvents.length === 0" description="今日暂无会议安排" size="small" />
        <div v-else class="events-list">
          <div
            v-for="event in meetingEvents"
            :key="event.id"
            class="event-item"
            role="button"
            tabindex="0"
            @click="onEventClick(event)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="event-time">{{ event.start }} - {{ event.end }}</div>
            <div class="event-title">{{ event.title }}</div>
            <NTag :color="event.color" size="small">{{ event.color === 'orange' ? '已预定' : '进行中' }}</NTag>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.conference-view {
  padding: 16px;
  min-height: 100%;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar-left {
  display: flex;
  gap: 8px;
  align-items: center;
}

.toolbar-right {
  display: flex;
  gap: 12px;
  align-items: center;
}

.meeting-calendar {
  margin-bottom: 24px;
}

.meeting-events {
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.events-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}

.events-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.event-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.event-item:hover {
  background: var(--fill-3);
}

.event-time {
  font-size: 13px;
  color: var(--text-2);
  flex-shrink: 0;
}

.event-title {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
