<script setup lang="ts">
/**
 * 项目日历视图组件
 * 源文件: 旧tr/src/views/project/calendar.vue
 *
 * 功能说明：
 * 1. 日历面板展示
 * 2. 日程列表展示
 * 3. 日期选择功能
 */
import { h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NCalendar, NCard, NEmpty, NIcon, NList, NListItem, NTag, useMessage } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

const router = useRouter();
const message = useMessage();

/** 当前选中日期 */
const selectedDate = ref<Date | null>(null);

/** 日程数据列表 */
interface ScheduleItem {
  id: number;
  title: string;
  description: string;
  time: string;
  bgcolor: string;
  color: string;
}

const scheduleList = ref<ScheduleItem[]>([
  {
    id: 1,
    title: '销售分享会',
    description: '2019-12-25 12:30:00-2019-12-25 12:30:00',
    bgcolor: '#FFF9E9',
    color: '#FFD754'
  },
  {
    id: 2,
    title: '产品研发研讨会议',
    description: '2019-12-25 12:30:00-2019-12-25 12:30:00',
    bgcolor: '#EFF4FF',
    color: '#0376F5'
  },
  {
    id: 3,
    title: '技术评审会议',
    description: '2019-12-25 12:30:00-2019-12-25 12:30:00',
    color: '#16D193',
    bgcolor: '#E8FBF4'
  }
]);

/** 面板标题配置 */
const panelConfig = ref({
  isShowTitle: true,
  title: '日程安排',
  isShowMore: true,
  moreTitle: '更多'
});

/** 日期选择事件 */
function onDateSelect(date: Date) {
  selectedDate.value = date;
}

/** 面板日期变化事件 */
function onPanelChange(value: Date, mode: string) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

/** 上一个月 */
function prevMonth() {
  const current = selectedDate.value || new Date();
  current.setMonth(current.getMonth() - 1);
  selectedDate.value = new Date(current);
}

/** 下一个月 */
function nextMonth() {
  const current = selectedDate.value || new Date();
  current.setMonth(current.getMonth() + 1);
  selectedDate.value = new Date(current);
}

/** 回到今天 */
function goToToday() {
  selectedDate.value = new Date();
}

/** 日期渲染函数 */
function dateRender({ year, month, date }: { year: number; month: number; date: number }) {
  const children: ReturnType<typeof h>[] = [h('span', { class: 'date-number' }, date)];
  // 模拟有日程的日期
  if (date % 3 === 0) {
    children.push(h('div', { class: 'schedule-dot' }));
  }
  return h('div', { class: 'calendar-date-cell' }, children);
}

onMounted(() => {
  selectedDate.value = new Date();
});
</script>

<template>
  <div class="project-calendar-view">
    <div class="calendar-container">
      <!-- 日历卡片 -->
      <NCard :bordered="false" style="border-radius: 8px 8px 0 0; overflow: hidden" :body-style="{ padding: '0' }">
        <!-- 头部工具栏 -->
        <div class="calendar-toolbar">
          <div class="toolbar-left">
            <span v-if="panelConfig.isShowTitle" class="toolbar-title">{{ panelConfig.title }}</span>
          </div>
          <div class="toolbar-right">
            <NButton quaternary circle size="small" @click="prevMonth">
              <template #icon>
                <NIcon :component="ChevronBackOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton size="small" @click="goToToday">今天</NButton>
            <NButton quaternary circle size="small" @click="nextMonth">
              <template #icon>
                <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>

        <!-- 日历主体 -->
        <NCalendar v-model:value="selectedDate" :is-date-disabled="() => false" @update:value="onDateSelect" />
      </NCard>

      <!-- 日程列表卡片 -->
      <NCard
        :bordered="false"
        style="border-radius: 0 0 8px 8px; overflow: hidden; max-height: 400px; overflow-y: auto"
        :body-style="{ padding: '0' }"
      >
        <template #header>
          <div class="schedule-header">
            <span v-if="panelConfig.isShowTitle">{{ panelConfig.title }}</span>
            <span v-if="panelConfig.isShowMore" class="schedule-more">
              {{ panelConfig.moreTitle }}
              <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
            </span>
          </div>
        </template>

        <NEmpty v-if="scheduleList.length === 0" description="暂无日程安排" style="padding: 40px" />

        <NList v-else>
          <NListItem
            v-for="item in scheduleList"
            :key="item.id"
            :style="{ background: item.bgcolor, padding: '12px 16px' }"
          >
            <div class="schedule-item">
              <div class="schedule-title" :style="{ color: item.color }">
                {{ item.title }}
              </div>
              <div class="schedule-desc">{{ item.description }}</div>
            </div>
          </NListItem>
        </NList>
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.project-calendar-view {
  padding: 16px;
  min-height: 100%;
}

.calendar-container {
  max-width: 600px;
  margin: 0 auto;
}

.calendar-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
}

.toolbar-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.schedule-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.schedule-more {
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--text-3);
  font-size: 13px;
  cursor: pointer;
}

.schedule-more:hover {
  color: rgb(var(--primary-color));
}

.schedule-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.schedule-title {
  font-size: 14px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
}

.schedule-title::before {
  content: '';
  width: 4px;
  height: 4px;
  background: currentColor;
  border-radius: 50%;
}

.schedule-desc {
  font-size: 12px;
  color: var(--text-3);
  margin-left: 12px;
}

:deep(.n-calendar) {
  font-size: 14px;
}

:deep(.n-calendar-header) {
  padding: 8px 16px;
}

:deep(.n-calendar-cell) {
  padding: 8px;
}

:deep(.n-list-item) {
  border-bottom: none;
  margin: 8px 0;
}

:deep(.n-list-item:first-child) {
  margin-top: 0;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
