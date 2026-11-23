<script setup lang="ts">
/**
 * 日程面板组件
 * j前端参考: 旧tr\src\views\project\calendar.vue
 *
 * 功能说明：
 * 1. 日历月视图（fullscreen=false）
 * 2. 点击日期选择
 * 3. 今日日程列表展示
 * 4. 日程类型颜色区分（会议/任务/里程碑/提醒等）
 * 5. 点击查看日程详情
 * 6. 添加日程功能
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NEmpty,
  NIcon,
  NList,
  NListItem,
  NPopover,
  NScrollbar,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  ChevronBackOutline,
  ChevronForward,
  ChevronForwardOutline,
  RefreshOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { fetchScheduleList, fetchTaskListNum } from '@/service/api/project';
import type { Schedule } from '@/types/api/project';
import { mockScheduleList } from './mock-data';

/** 组件配置 */
interface CalendarPanelProps {
  /** 是否显示添加按钮 */
  showAdd?: boolean;
  /** 是否显示刷新按钮 */
  showRefresh?: boolean;
  /** 面板标题 */
  title?: string;
  /** 是否显示更多按钮 */
  showMore?: boolean;
}

const props = withDefaults(defineProps<CalendarPanelProps>(), {
  showAdd: true,
  showRefresh: true,
  title: '',
  showMore: true
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'schedule-click', schedule: Schedule): void;
  (e: 'add-schedule', date: string): void;
  (e: 'view-more'): void;
}>();

const message = useMessage();

const loading = ref(false);
const scheduleLoading = ref(false);
const schedules = ref<Schedule[]>([]);

// 日历相关状态
const currentDate = ref(new Date());
const selectedDate = ref(new Date());
const dotDates = ref<string[]>([]);

// 使用Mock数据标志（开发阶段）
const useMockData = ref(true);

// 合并导入的 mockScheduleList 和本地 Mock 数据
const localMockSchedules: Schedule[] = [
  {
    id: 'local_1',
    title: '销售分享会',
    type: 'meeting',
    startTime: '2026-04-28 12:30:00',
    endTime: '2026-04-28 14:30:00',
    content: 'Q2季度销售业绩分享与经验交流',
    status: 'pending'
  },
  {
    id: 'local_2',
    title: '产品研发研讨会议',
    type: 'task',
    startTime: '2026-04-28 09:00:00',
    endTime: '2026-04-28 12:00:00',
    content: '新产品功能规划与技术方案讨论',
    status: 'ongoing'
  },
  {
    id: 'local_3',
    title: '项目里程碑评审',
    type: 'milestone',
    startTime: '2026-04-28 15:00:00',
    endTime: '2026-04-28 16:00:00',
    content: 'FlowEngine 2.0版本里程碑节点评审',
    status: 'pending'
  }
];

// 优先使用 mockScheduleList，否则使用本地 Mock 数据
const defaultSchedules = mockScheduleList.length > 0 ? mockScheduleList : localMockSchedules;

/**
 * 日程类型配置 - 与j前端完全对齐
 * - meeting: 会议 - 黄色 #FFD754 / #FFF9E9
 * - task: 任务 - 蓝色 #0376F5 / #EFF4FF
 * - milestone: 里程碑 - 紫色 #722ED1 / #F9F0FF
 * - reminder: 提醒 - 绿色 #16D193 / #E8FBF4
 * - other: 其他 - 灰色 #909399 / #F5F5F5
 */
const scheduleTypeConfig: Record<string, { text: string; color: string; bgcolor: string }> = {
  meeting: { text: '会议', color: '#FFD754', bgcolor: '#FFF9E9' },
  task: { text: '任务', color: '#0376F5', bgcolor: '#EFF4FF' },
  milestone: { text: '里程碑', color: '#722ED1', bgcolor: '#F9F0FF' },
  reminder: { text: '提醒', color: '#16D193', bgcolor: '#E8FBF4' },
  other: { text: '其他', color: '#909399', bgcolor: '#F5F5F5' }
};

/**
 * 获取日程类型配置
 */
function getScheduleTypeConfig(type: string) {
  return scheduleTypeConfig[type] || scheduleTypeConfig.other;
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
 * 获取选中日期字符串
 */
const selectedDateStr = computed(() => {
  const d = selectedDate.value;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
});

/**
 * 获取日历周数据
 * 生成完整的6周日历数据
 */
const calendarWeeks = computed(() => {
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
      hasSchedule: boolean;
      dateStr: string;
    }>
  > = [];

  const today = new Date();
  let currentWeek: (typeof weeks)[0] = [];

  // 填充第一周之前的空白（上月末尾日期）
  const startWeekday = firstDay.getDay();
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = prevMonthLastDay - i;
    const date = new Date(year, month - 1, day);
    const dateStr = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    currentWeek.push({
      date,
      isCurrentMonth: false,
      isToday: false,
      isSelected: false,
      day,
      hasSchedule: dotDates.value.includes(`${year}-${month}-${day}`),
      dateStr
    });
  }

  // 填充当月日期
  for (let i = 1; i <= lastDay.getDate(); i++) {
    const date = new Date(year, month, i);
    const dateStr = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
    const todayStr = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;
    const selectedStr = `${selectedDate.value.getFullYear()}-${selectedDate.value.getMonth() + 1}-${selectedDate.value.getDate()}`;

    currentWeek.push({
      date,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      day: i,
      hasSchedule: dotDates.value.includes(`${year}-${month + 1}-${i}`),
      dateStr
    });

    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }

  // 填充最后一周的空白（次月初日期）
  if (currentWeek.length > 0) {
    let nextDay = 1;
    while (currentWeek.length < 7) {
      const date = new Date(year, month + 1, nextDay);
      currentWeek.push({
        date,
        isCurrentMonth: false,
        isToday: false,
        isSelected: false,
        day: nextDay,
        hasSchedule: false,
        dateStr: `${year}-${month + 2}-${nextDay}`
      });
      nextDay++;
    }
    weeks.push(currentWeek);
  }

  return weeks;
});

/**
 * 格式化时间（仅显示时分）
 */
function formatTime(timeStr: string | undefined): string {
  if (!timeStr) return '';
  const time = timeStr.slice(11, 16);
  return time;
}

/**
 * 格式化日期时间描述
 */
function formatDateTimeDesc(startTime: string | undefined, endTime: string | undefined): string {
  if (!startTime) return '';
  const date = startTime.slice(0, 10);
  const start = formatTime(startTime);
  const end = endTime ? formatTime(endTime) : start;
  return `${date} ${start}-${end}`;
}

/**
 * 加载有日程的日期列表
 */
async function loadDotDates() {
  if (useMockData.value) {
    // Mock模式下生成随机日程日期
    const year = currentDate.value.getFullYear();
    const month = currentDate.value.getMonth() + 1;
    const mockDots: string[] = [];
    // 模拟28、29、30号有日程
    [28, 29, 30].forEach(day => {
      mockDots.push(`${year}-${month}-${day}`);
    });
    dotDates.value = mockDots;
    return;
  }

  try {
    const year = currentDate.value.getFullYear();
    const month = currentDate.value.getMonth() + 1;

    const res = await fetchTaskListNum({ year, month });
    if (res?.data) {
      dotDates.value = Object.keys(res.data).filter(key => res.data[key] > 0);
    }
  } catch (error) {
    console.error('加载日程标记失败:', error);
  }
}

/**
 * 加载日程列表
 */
async function loadScheduleList() {
  scheduleLoading.value = true;

  const dateStr = selectedDateStr.value;

  try {
    if (useMockData.value) {
      // 使用Mock数据
      schedules.value = defaultSchedules;
    } else {
      const res = await fetchScheduleList({
        startDate: dateStr,
        endDate: dateStr
      });
      if (res?.data && res.data.length > 0) {
        schedules.value = res.data;
      } else {
        schedules.value = [];
      }
    }
  } catch (error) {
    console.error('加载日程列表失败:', error);
    schedules.value = useMockData.value ? defaultSchedules : [];
  } finally {
    scheduleLoading.value = false;
  }
}

/**
 * 上个月
 */
function prevMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() - 1);
  currentDate.value = d;
}

/**
 * 下个月
 */
function nextMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() + 1);
  currentDate.value = d;
}

/**
 * 今天
 */
function goToToday() {
  currentDate.value = new Date();
  selectedDate.value = new Date();
}

/**
 * 选择日期
 */
function selectDate(day: { date: Date; isCurrentMonth: boolean; dateStr: string }) {
  if (!day.isCurrentMonth) return;
  selectedDate.value = day.date;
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
  emit('add-schedule', selectedDateStr.value);
  window.open(`/schedule/add?date=${selectedDateStr.value}`, '_blank');
}

/**
 * 查看日程详情
 */
function handleScheduleClick(schedule: Schedule) {
  emit('schedule-click', schedule);
  window.open(`/schedule/detail/${schedule.id}`, '_blank');
}

/**
 * 刷新
 */
function handleRefresh() {
  emit('refresh');
  loadDotDates();
  loadScheduleList();
  message.success('刷新成功');
}

/**
 * 查看更多日程
 */
function handleViewMore() {
  emit('view-more');
  goToCalendar();
}

// 监听月份变化
watch(currentDate, () => {
  loadDotDates();
});

// 监听选中日期变化
watch(selectedDate, () => {
  loadScheduleList();
});

onMounted(() => {
  loadDotDates();
  loadScheduleList();
});
</script>

<template>
  <div class="calendar-panel">
    <!-- 顶部：日历视图 -->
    <NCard
      :bordered="false"
      :body-style="{ padding: '20px', paddingBottom: '0' }"
      style="border-radius: 8px 8px 0 0; overflow: hidden"
    >
      <div class="calendar-wrapper">
        <!-- 月份导航 - 与j前端对齐：居中显示月份，左右导航按钮 -->
        <div class="calendar-header">
          <div class="header-left">
            <NButton text size="small" title="上个月" @click="prevMonth">
              <template #icon>
                <NIcon :component="ChevronBackOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>

          <div class="header-center">
            <span class="month-label">{{ currentMonthYear }}</span>
            <NButton text size="tiny" class="today-btn" @click="goToToday">今天</NButton>
          </div>

          <div class="header-right">
            <NButton text size="small" title="下个月" @click="nextMonth">
              <template #icon>
                <NIcon :component="ChevronForward" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>

        <!-- 星期标题 - 与j前端对齐 -->
        <div class="weekday-row">
          <span v-for="day in ['日', '一', '二', '三', '四', '五', '六']" :key="day" class="weekday-cell">
            {{ day }}
          </span>
        </div>

        <!-- 日历网格 - 与j前端对齐：紧凑网格 -->
        <div class="calendar-grid">
          <div v-for="(week, wi) in calendarWeeks" :key="wi" class="calendar-week">
            <div
              v-for="day in week"
              :key="day.dateStr"
              class="calendar-day"
              :class="{
                'other-month': !day.isCurrentMonth,
                today: day.isToday,
                selected: day.isSelected,
                'has-schedule': day.hasSchedule
              }"
              role="button"
              tabindex="0"
              @click="selectDate(day)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="day-text">{{ day.day }}</span>
              <!-- 日程红点标记 - 与j前端一致 -->
              <span v-if="day.hasSchedule" class="schedule-dot"></span>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 底部：日程列表 - 与j前端对齐 -->
    <NCard
      :bordered="false"
      :body-style="{ padding: '20px', paddingTop: '0' }"
      style="border-radius: 0 0 8px 8px; overflow: hidden; height: 330px"
    >
      <template #header>
        <div class="schedule-header">
          <div class="header-left">
            <span class="schedule-label">今日日程</span>
            <NBadge :value="schedules.length" :max="99" type="info" class="schedule-count" />
          </div>
          <div class="header-right">
            <NButton v-if="showRefresh" text circle size="small" title="刷新" @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton v-if="showAdd" text type="primary" size="small" @click="addSchedule">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              添加
            </NButton>
          </div>
        </div>
      </template>

      <NSpin :show="scheduleLoading">
        <NScrollbar style="max-height: 260px">
          <NEmpty v-if="schedules.length === 0" description="暂无日程" size="small" />

          <!-- 日程列表 - 与j前端对齐：a-list样式 -->
          <div v-else class="schedule-list">
            <div
              v-for="schedule in schedules"
              :key="schedule.id"
              class="schedule-item"
              :style="{
                background: getScheduleTypeConfig(schedule.type).bgcolor,
                borderLeftColor: getScheduleTypeConfig(schedule.type).color
              }"
              role="button"
              tabindex="0"
              @click="handleScheduleClick(schedule)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="item-header">
                <span class="item-title" :style="{ color: getScheduleTypeConfig(schedule.type).color }">
                  {{ schedule.title }}
                </span>
                <NIcon :component="RightOutline" class="arrow-icon" aria-hidden="true" />
              </div>
              <div class="item-meta">
                <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                <span>{{ formatDateTimeDesc(schedule.startTime, schedule.endTime) }}</span>
              </div>
            </div>
          </div>
        </NScrollbar>

        <!-- 底部：查看更多 - 与j前端对齐 -->
        <div v-if="showMore" class="panel-footer">
          <NButton text type="primary" @click="handleViewMore">
            查看全部日程
            <template #icon>
              <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.calendar-panel {
  width: 100%;
}

/* 日历区域 */
.calendar-wrapper {
  width: 100%;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.header-left,
.header-right {
  width: 60px;
  display: flex;
  align-items: center;
}

.header-right {
  justify-content: flex-end;
}

.header-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.month-label {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.today-btn {
  font-size: 12px;
  color: rgb(var(--primary-color));
}

/* 星期标题 - 与j前端对齐 */
.weekday-row {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(239, 246, 254, 1);
}

.weekday-cell {
  font-size: 12px;
  color: var(--text-3);
  font-weight: 500;
}

/* 日历网格 */
.calendar-grid {
  background: rgb(var(--container-bg-color));
}

.calendar-week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.calendar-day {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 8px 0;
  cursor: pointer;
  border-radius: 50%;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  min-height: 36px;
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

.calendar-day.today .day-text {
  background: #0376f5;
  color: #fff;
  border-radius: 50%;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.calendar-day.selected {
  background: #bae0ff;
}

.calendar-day.selected .day-text {
  font-weight: 600;
  color: #0376f5;
}

.day-text {
  font-size: 14px;
  color: var(--text-1);
}

.schedule-dot {
  position: absolute;
  bottom: 4px;
  width: 5px;
  height: 5px;
  background: #f81d22;
  border-radius: 50%;
}

/* 日程列表区域 */
.schedule-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0 12px 0;
}

.schedule-header .header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  width: auto;
}

.schedule-header .header-right {
  width: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}

.schedule-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-2);
}

.schedule-count {
  font-size: 10px;
}

/* 日程列表 - 与j前端对齐 */
.schedule-list {
  display: flex;
  flex-direction: column;
}

.schedule-item {
  padding: 12px;
  padding-left: 10px;
  margin-top: 10px;
  border-radius: 3px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border-left: 3px solid;
}

.schedule-item:hover {
  transform: translateX(4px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.item-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.item-title {
  font-size: 14px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.arrow-icon {
  color: rgb(204, 204, 204);
  flex-shrink: 0;
  margin-left: 8px;
}

.item-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
  margin-top: 6px;
}

.panel-footer {
  display: flex;
  justify-content: center;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

/* 深度选择器 - 覆盖Naive UI默认样式 */
:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-card-header) {
  padding: 0 0 12px 0;
  border-bottom: none;
}

:deep(.n-list-item) {
  padding: 0;
}
</style>
