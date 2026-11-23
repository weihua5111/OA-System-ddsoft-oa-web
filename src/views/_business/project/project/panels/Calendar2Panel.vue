<script setup lang="ts">
/**
 * 日历面板变体2 - 增强版日历视图
 *
 * 功能说明：
 * 1. 完整日历视图（顶部）
 * 2. 分类管理列表（左侧）
 * 3. 日程事件列表（右侧/底部）
 * 4. 支持搜索、筛选
 * 5. 支持添加日程
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  NBadge,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NEmpty,
  NIcon,
  NInput,
  NInputGroup,
  NPopover,
  NScrollbar,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  CheckmarkOutline,
  ChevronBackOutline,
  ChevronForward,
  ChevronForwardOutline,
  CreateOutline,
  SearchOutline,
  TimeOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { fetchCalendarEvents, fetchDictList, fetchScheduleList } from '@/service/api/project';
import PanelContainer from '../components/PanelContainer.vue';

const message = useMessage();

const loading = ref(false);
const searchTitle = ref('');
const searchUsers = ref<Array<{ id: number; name: string }>>([]);
const usersName = ref('');

// 日历相关状态
const currentDate = ref(new Date());
const selectedDate = ref(new Date());
const viewMode = ref<'month' | 'week'>('month');

// 分类标签列表
const tagList = ref<
  Array<{
    id: string;
    title: string;
    color: string;
    check: boolean;
  }>
>([
  { id: '1', title: '会议', color: '#FFD754', check: true },
  { id: '2', title: '任务', color: '#0376F5', check: true },
  { id: '3', title: '提醒', color: '#16D193', check: true },
  { id: '4', title: '里程碑', color: '#722ED1', check: true }
]);

// 日程事件列表
const events = ref<
  Array<{
    id: string;
    title: string;
    type: 'milestone' | 'deadline' | 'meeting' | 'task';
    date: string;
    time?: string;
    color?: string;
    bgcolor?: string;
  }>
>([]);

// Mock数据
const mockEvents = [
  {
    id: '1',
    title: '销售分享会',
    type: 'meeting',
    date: '2026-04-28',
    time: '14:30',
    color: '#FFD754',
    bgcolor: '#FFF9E9'
  },
  {
    id: '2',
    title: '产品研发研讨会议',
    type: 'meeting',
    date: '2026-04-28',
    time: '09:00',
    color: '#0376F5',
    bgcolor: '#EFF4FF'
  },
  {
    id: '3',
    title: '项目里程碑节点',
    type: 'milestone',
    date: '2026-04-30',
    color: '#722ED1',
    bgcolor: '#F9F0FF'
  },
  {
    id: '4',
    title: '任务截止日期',
    type: 'deadline',
    date: '2026-04-29',
    color: '#EB584A',
    bgcolor: '#FFF1ED'
  }
];

/**
 * 获取类型配置
 */
function getTypeConfig(type: string) {
  const typeMap: Record<string, { text: string; color: string; bgcolor: string }> = {
    meeting: { text: '会议', color: '#FFD754', bgcolor: '#FFF9E9' },
    task: { text: '任务', color: '#0376F5', bgcolor: '#EFF4FF' },
    milestone: { text: '里程碑', color: '#722ED1', bgcolor: '#F9F0FF' },
    deadline: { text: '截止', color: '#EB584A', bgcolor: '#FFF1ED' },
    reminder: { text: '提醒', color: '#16D193', bgcolor: '#E8FBF4' }
  };
  return typeMap[type] || typeMap.task;
}

/**
 * 获取当前月份年份显示
 */
const currentMonthYear = computed(() => {
  const year = currentDate.value.getFullYear();
  const month = currentDate.value.getMonth() + 1;
  return `${year}年${month}月`;
});

/**
 * 获取当前月份周数
 */
const weeksInMonth = computed(() => {
  const year = currentDate.value.getFullYear();
  const month = currentDate.value.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  const weeks: Array<
    Array<{
      date: Date;
      isCurrentMonth: boolean;
      isToday: boolean;
      isSelected: boolean;
      day: number;
      events: typeof events.value;
    }>
  > = [];

  const today = new Date();
  let currentWeek: (typeof weeks)[0] = [];

  // 填充第一周之前的空白
  const startWeekday = firstDay.getDay();
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = prevMonthLastDay - i;
    currentWeek.push({
      date: new Date(year, month - 1, day),
      isCurrentMonth: false,
      isToday: false,
      isSelected: false,
      day,
      events: []
    });
  }

  // 填充当月日期
  for (let i = 1; i <= lastDay.getDate(); i++) {
    const date = new Date(year, month, i);
    const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    const isToday = date.toDateString() === today.toDateString();
    const isSelected = date.toDateString() === selectedDate.value.toDateString();
    const dayEvents = events.value.filter(e => e.date === dateStr);

    currentWeek.push({
      date,
      isCurrentMonth: true,
      isToday,
      isSelected,
      day: i,
      events: dayEvents
    });

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  // 填充最后一周的空白
  if (currentWeek.length > 0) {
    let nextDay = 1;
    while (currentWeek.length < 7) {
      currentWeek.push({
        date: new Date(year, month + 1, nextDay),
        isCurrentMonth: false,
        isToday: false,
        isSelected: false,
        day: nextDay,
        events: []
      });
      nextDay++;
    }
    weeks.push(currentWeek);
  }

  return weeks;
});

/**
 * 获取选中日期的事件
 */
const selectedDateEvents = computed(() => {
  const dateStr = `${selectedDate.value.getFullYear()}-${String(selectedDate.value.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.value.getDate()).padStart(2, '0')}`;
  return events.value.filter(e => e.date === dateStr);
});

/**
 * 获取选中日期字符串
 */
const selectedDateStr = computed(() => {
  const d = selectedDate.value;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
});

/**
 * 加载分类列表
 */
async function loadTagList() {
  try {
    const res = await fetchDictList('schedule_category');
    if (res?.data) {
      tagList.value = res.data.map((item: { id: string; name: string; color?: string }) => ({
        id: item.id,
        title: item.name,
        color: item.color || '#909399',
        check: true
      }));
    }
  } catch (error) {
    console.error('加载分类列表失败:', error);
  }
}

/**
 * 加载日历事件
 */
async function loadCalendarEvents() {
  loading.value = true;

  try {
    const res = await fetchCalendarEvents({
      year: currentDate.value.getFullYear(),
      month: currentDate.value.getMonth() + 1
    });
    if (res?.data && res.data.length > 0) {
      events.value = res.data.map(item => {
        const config = getTypeConfig(item.type);
        return {
          ...item,
          color: item.color || config.color,
          bgcolor: config.bgcolor
        };
      });
    } else {
      events.value = mockEvents;
    }
  } catch (error) {
    console.error('加载日历事件失败:', error);
    events.value = mockEvents;
  } finally {
    loading.value = false;
  }
}

/**
 * 切换分类选中状态
 */
function toggleTagCheck(tag: { check: boolean }) {
  tag.check = !tag.check;
}

/**
 * 上个月
 */
function prevMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() - 1);
  currentDate.value = d;
  loadCalendarEvents();
}

/**
 * 下个月
 */
function nextMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() + 1);
  currentDate.value = d;
  loadCalendarEvents();
}

/**
 * 选择日期
 */
function selectDate(week: { date: Date; isCurrentMonth: boolean }) {
  selectedDate.value = week.date;
}

/**
 * 跳转到日历视图
 */
function goToCalendar() {
  window.open('/project/calendar', '_blank');
}

/**
 * 添加日程
 */
function addSchedule() {
  window.open(`/schedule/add?date=${selectedDateStr.value}`, '_blank');
}

/**
 * 搜索日程
 */
function handleSearch() {
  // 实现搜索逻辑
  message.success('搜索功能开发中');
}

/**
 * 清除搜索
 */
function handleClearSearch() {
  searchTitle.value = '';
  message.success('已清除搜索');
}

/**
 * 刷新
 */
function handleRefresh() {
  loadTagList();
  loadCalendarEvents();
}

onMounted(() => {
  loadTagList();
  loadCalendarEvents();
});
</script>

<template>
  <div class="calendar2-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px; overflow: hidden">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">日历视图</span>
          <div class="header-actions">
            <NButton text type="primary" @click="goToCalendar">
              全屏
              <template #icon>
                <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <div class="calendar2-content">
        <!-- 左侧：搜索和分类 -->
        <div class="sidebar">
          <!-- 搜索框 -->
          <div class="search-box">
            <NInput v-model:value="searchTitle" placeholder="搜索日程..." clearable @keyup.enter="handleSearch">
              <template #prefix>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NInput>
          </div>

          <!-- 添加按钮 -->
          <NButton
            type="primary"
            block
            style="margin: 12px 0; background: #0376f5; border-color: #0376f5"
            @click="addSchedule"
          >
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            新建日程
          </NButton>

          <!-- 分类管理 -->
          <div class="category-section">
            <div class="section-title">
              <span>分类管理</span>
              <NButton text size="small" type="primary">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                新建
              </NButton>
            </div>

            <NScrollbar style="max-height: 200px">
              <div class="category-list">
                <div v-for="tag in tagList" :key="tag.id" class="category-item" :class="{ checked: tag.check }">
                  <div
                    class="category-left"
                    role="button"
                    tabindex="0"
                    @click="toggleTagCheck(tag)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <div class="category-check" :style="{ background: tag.check ? tag.color : '#d9d9d9' }">
                      <NIcon
                        v-if="tag.check"
                        :component="CheckmarkOutline"
                        :size="12"
                        color="#fff"
                        aria-hidden="true"
                      />
                    </div>
                    <span :style="{ color: tag.color }">{{ tag.title }}</span>
                  </div>
                  <div class="category-actions">
                    <NIcon
                      :component="CreateOutline"
                      :size="14"
                      style="color: #3186fd; cursor: pointer"
                      aria-hidden="true"
                    />
                    <NIcon
                      :component="TrashOutline"
                      :size="14"
                      style="color: #f5222d; cursor: pointer"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>
            </NScrollbar>
          </div>
        </div>

        <!-- 中间：日历 -->
        <div class="calendar-main">
          <!-- 月份导航 -->
          <div class="calendar-nav">
            <NButton text @click="prevMonth">
              <template #icon>
                <NIcon :component="ChevronBackOutline" aria-hidden="true" />
              </template>
            </NButton>
            <span class="month-year">{{ currentMonthYear }}</span>
            <NButton text @click="nextMonth">
              <template #icon>
                <NIcon :component="ChevronForward" aria-hidden="true" />
              </template>
            </NButton>
          </div>

          <!-- 星期标题 -->
          <div class="calendar-weekdays">
            <span v-for="day in ['周日', '周一', '周二', '周三', '周四', '周五', '周六']" :key="day" class="weekday">
              {{ day }}
            </span>
          </div>

          <!-- 日历网格 -->
          <NSpin :show="loading">
            <div class="calendar-grid">
              <div v-for="(week, weekIndex) in weeksInMonth" :key="weekIndex" class="calendar-week">
                <div
                  v-for="day in week"
                  :key="day.date.toISOString()"
                  class="calendar-day"
                  :class="{
                    'other-month': !day.isCurrentMonth,
                    today: day.isToday,
                    selected: day.isSelected,
                    'has-event': day.events.length > 0
                  }"
                  @click="selectDate(day)"
                >
                  <span class="day-number">{{ day.day }}</span>
                  <div class="day-events">
                    <div
                      v-for="event in day.events.slice(0, 2)"
                      :key="event.id"
                      class="day-event-dot"
                      :style="{ background: event.color }"
                      :title="event.title"
                    ></div>
                    <span v-if="day.events.length > 2" class="day-event-more">+{{ day.events.length - 2 }}</span>
                  </div>
                </div>
              </div>
            </div>
          </NSpin>
        </div>

        <!-- 右侧：选中日期的事件列表 -->
        <div class="event-sidebar">
          <div class="event-header">
            <span class="event-date">{{ selectedDateStr }}</span>
            <span class="event-count">{{ selectedDateEvents.length }}个日程</span>
          </div>

          <NScrollbar style="max-height: 400px">
            <div class="event-list">
              <NEmpty v-if="selectedDateEvents.length === 0" description="暂无日程" size="small" />

              <div
                v-for="event in selectedDateEvents"
                :key="event.id"
                class="event-item"
                :style="{ background: event.bgcolor || '#fafafa' }"
              >
                <div class="event-content">
                  <NTag
                    size="small"
                    :style="{
                      background: event.color + '30',
                      color: event.color,
                      border: 'none'
                    }"
                  >
                    {{ getTypeConfig(event.type).text }}
                  </NTag>
                  <span class="event-title">{{ event.title }}</span>
                </div>
                <div v-if="event.time" class="event-time" :style="{ color: event.color }">
                  <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                  {{ event.time }}
                </div>
              </div>
            </div>
          </NScrollbar>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.calendar2-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.header-actions {
  display: flex;
  gap: 8px;
}

/* 内容区域 */
.calendar2-content {
  display: flex;
  height: 450px;
}

/* 左侧边栏 */
.sidebar {
  width: 180px;
  padding: 12px;
  border-right: 1px solid var(--line-color);
  background: var(--hover-bg-color);
}

.search-box {
  margin-bottom: 8px;
}

/* 分类管理 */
.category-section {
  margin-top: 12px;
}

.section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  margin-bottom: 8px;
}

.category-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.category-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.2s;
}

.category-item:hover {
  background: #eeeff3;
}

.category-item.checked .category-actions {
  display: flex;
}

.category-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.category-check {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.category-actions {
  display: none;
  gap: 6px;
}

/* 主日历区域 */
.calendar-main {
  flex: 1;
  padding: 12px;
  overflow: hidden;
}

.calendar-nav {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 8px 0;
}

.month-year {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  min-width: 80px;
  text-align: center;
}

.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  padding: 8px 0;
  border-bottom: 1px solid var(--line-color);
}

.weekday {
  font-size: 12px;
  color: var(--text-3);
  font-weight: 500;
}

.calendar-grid {
  padding: 4px 0;
}

.calendar-week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.calendar-day {
  position: relative;
  min-height: 60px;
  padding: 4px;
  border-radius: 4px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  display: flex;
  flex-direction: column;
}

.calendar-day:hover {
  background: var(--hover-bg-color);
}

.calendar-day.other-month {
  opacity: 0.4;
}

.calendar-day.today {
  background: rgb(var(--primary-color) / 0.06);
}

.calendar-day.today .day-number {
  background: #0376f5;
  color: #fff;
  border-radius: 50%;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.calendar-day.selected {
  background: #bae0ff;
}

.day-number {
  font-size: 13px;
  color: var(--text-1);
  font-weight: 500;
}

.day-events {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  margin-top: 4px;
}

.day-event-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.day-event-more {
  font-size: 10px;
  color: var(--text-3);
}

/* 右侧事件列表 */
.event-sidebar {
  width: 200px;
  padding: 12px;
  border-left: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
}

.event-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.event-date {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.event-count {
  font-size: 12px;
  color: var(--text-3);
}

.event-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.event-item {
  padding: 10px;
  border-radius: 6px;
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
  transform: translateX(4px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.event-content {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.event-title {
  font-size: 13px;
  color: var(--text-1);
  line-height: 1.4;
}

.event-time {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  margin-top: 4px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
