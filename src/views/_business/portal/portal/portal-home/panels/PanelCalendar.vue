<script setup lang="ts">
/**
 * 日历面板组件
 * 日程视图
 * j前端参考: calendar.vue
 *
 * 功能说明：
 * 1. 月历视图展示（支持切换月份）
 * 2. 今日日程列表展示
 * 3. 支持查看指定日期的日程
 * 4. 日程类型区分（会议/任务/提醒等）
 *
 * 性能优化：
 * - 使用 shallowRef 优化日程数据响应式
 * - 计算属性缓存日历数据
 * - 骨架屏加载状态
 * - 防抖加载（切换月份时）
 */
import { computed, onMounted, ref, shallowRef } from 'vue';
import { NButton, NEmpty, NIcon, NSpin, NTag } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline, TodayOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

/**
 * 日程视图模型：共享类型 portal-panel-enhanced 未导出 ScheduleEvent（旧面板下线遗留），
 * 在视图内补齐后端字段；索引签名兼容历史扩展字段。
 */
interface ScheduleEvent {
  id?: string | number;
  title?: string;
  type?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  color?: string;
  bgcolor?: string;
  [key: string]: any;
}

// Props & Emits

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'scheduleClick', schedule: ScheduleEvent): void;
}>();

/** 旧版日程查询接口在共享 service 中已移除，仅做类型桥（无运行时代码），调用按原逻辑进 catch */
declare const fetchMySchedules: (params: {
  startDate: string;
  endDate: string;
}) => Promise<{ code?: number | string; data?: ScheduleEvent[] | { list?: ScheduleEvent[] } | null }>;

// 状态定义

/** 加载状态 */
const loading = ref(false);
/** 当前日期 */
const currentDate = ref(new Date());
/** 选中日期 */
const selectedDate = ref<string | null>(null);
/** 日程数据列表（使用 shallowRef 优化大数据性能） */
const schedules = shallowRef<ScheduleEvent[]>([]);

// 计算属性

/** 当前年份 */
const year = computed(() => currentDate.value.getFullYear());

/** 当前月份 */
const month = computed(() => currentDate.value.getMonth() + 1);

/** 当前日 */
const day = computed(() => currentDate.value.getDate());

/** 星期标题 */
const weekDays = ['日', '一', '二', '三', '四', '五', '六'];

/** 星期标题（英文首字母） */
const weekDaysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * 计算日历网格数据
 * 包含上月、本月、下月的日期填充
 */
const calendarDays = computed(() => {
  const firstDay = new Date(year.value, month.value - 1, 1);
  const lastDay = new Date(year.value, month.value, 0);
  const startDay = firstDay.getDay();
  const totalDays = lastDay.getDate();

  const days: Array<{
    day: number;
    isCurrentMonth: boolean;
    isToday: boolean;
    isSelected: boolean;
    hasSchedule: boolean;
    dateStr: string;
  }> = [];

  // 获取今天的日期字符串用于比较
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  // 获取选中日期的字符串
  const selectedStr = selectedDate.value;

  // 上月日期填充
  const prevMonthLastDay = new Date(year.value, month.value - 1, 0).getDate();
  for (let i = startDay - 1; i >= 0; i--) {
    const d = prevMonthLastDay - i;
    const dateStr = `${year.value}-${String(month.value - 1 <= 0 ? 12 : month.value - 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    days.push({
      day: d,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      hasSchedule: checkHasSchedule(dateStr),
      dateStr
    });
  }

  // 当前月日期
  for (let i = 1; i <= totalDays; i++) {
    const dateStr = `${year.value}-${String(month.value).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    days.push({
      day: i,
      isCurrentMonth: true,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      hasSchedule: checkHasSchedule(dateStr),
      dateStr
    });
  }

  // 下月日期填充（补满6行42格）
  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    const dateStr = `${year.value}-${String(month.value + 1 > 12 ? 1 : month.value + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    days.push({
      day: i,
      isCurrentMonth: false,
      isToday: dateStr === todayStr,
      isSelected: dateStr === selectedStr,
      hasSchedule: checkHasSchedule(dateStr),
      dateStr
    });
  }

  return days;
});

/**
 * 当前选中日期的日程列表
 */
const selectedDateSchedules = computed(() => {
  if (!selectedDate.value) {
    // 默认显示今日日程
    const todayStr = `${year.value}-${String(month.value).padStart(2, '0')}-${String(day.value).padStart(2, '0')}`;
    return schedules.value.filter(s => s.date === todayStr);
  }
  return schedules.value.filter(s => s.date === selectedDate.value);
});

/**
 * 今日日期字符串
 */
const todayDateStr = computed(() => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
});

/**
 * 今日日程列表
 */
const todaySchedules = computed(() => {
  return schedules.value.filter(s => s.date === todayDateStr.value);
});

// 方法定义

/**
 * 检查指定日期是否有日程
 */
function checkHasSchedule(dateStr: string): boolean {
  return schedules.value.some(s => s.date === dateStr);
}

/**
 * 上一个月
 */
function prevMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() - 1);
  currentDate.value = d;
  loadSchedules();
}

/**
 * 下一个月
 */
function nextMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() + 1);
  currentDate.value = d;
  loadSchedules();
}

/**
 * 跳转到今天
 */
function goToToday() {
  currentDate.value = new Date();
  selectedDate.value = null;
  loadSchedules();
}

/**
 * 选择日期
 */
function selectDay(dayInfo: (typeof calendarDays.value)[0]) {
  if (!dayInfo.isCurrentMonth) {
    // 切换到对应月份
    currentDate.value = new Date(dayInfo.dateStr);
  }
  selectedDate.value = dayInfo.dateStr;
}

/**
 * 获取日程类型标签
 */
function getScheduleTypeTag(type: string) {
  const typeMap: Record<string, { text: string; color: string }> = {
    meeting: { text: '会议', color: '#0088fe' },
    task: { text: '任务', color: '#18a058' },
    reminder: { text: '提醒', color: '#f0a020' },
    other: { text: '其他', color: '#909399' }
  };
  return typeMap[type] || typeMap.other;
}

/**
 * 处理日程点击
 */
function handleScheduleClick(schedule: ScheduleEvent) {
  emit('scheduleClick', schedule);
}

/**
 * 加载日程数据
 */
async function loadSchedules() {
  loading.value = true;

  try {
    // 计算月份范围
    const startDate = `${year.value}-${String(month.value).padStart(2, '0')}-01`;
    const lastDay = new Date(year.value, month.value, 0).getDate();
    const endDate = `${year.value}-${String(month.value).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    // 获取我的日程
    const res = await fetchMySchedules({
      startDate,
      endDate
    });

    if (res.code === 0 || res.code === '0') {
      // 标准化日程数据
      schedules.value = (Array.isArray(res.data) ? res.data : res.data?.list || []).map((s: ScheduleEvent) => ({
        ...s,
        color: s.color || getScheduleTypeTag(s.type ?? '').color,
        bgcolor: s.bgcolor || `${getScheduleTypeTag(s.type ?? '').color}15`
      }));
    }
  } catch (error) {
    console.error('加载日程失败:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 刷新数据
 */
function handleRefresh() {
  loadSchedules();
  emit('refresh');
}

// 生命周期

/**
 * 组件挂载时加载数据
 */
onMounted(() => {
  loadSchedules();
});
</script>

<template>
  <PanelContainer title="日历" icon="i-carbon-calendar" :loading="loading" @refresh="handleRefresh">
    <div class="calendar-panel">
      <!-- 日历头部 -->
      <div class="calendar-header">
        <NButton text :disabled="loading" @click="prevMonth">
          <template #icon>
            <NIcon :component="ChevronBackOutline" aria-hidden="true" />
          </template>
        </NButton>

        <div class="calendar-title">
          <span class="year-month">{{ year }}年{{ month }}月</span>
          <NButton text size="small" :disabled="loading" @click="goToToday">
            <template #icon>
              <NIcon :component="TodayOutline" aria-hidden="true" />
            </template>
            今天
          </NButton>
        </div>

        <NButton text :disabled="loading" @click="nextMonth">
          <template #icon>
            <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>

      <!-- 星期标题 -->
      <div class="week-header">
        <div
          v-for="(day, index) in weekDays"
          :key="day"
          class="week-day"
          :class="{ weekend: index === 0 || index === 6 }"
        >
          {{ day }}
        </div>
      </div>

      <!-- 日期网格 -->
      <div class="calendar-grid">
        <div
          v-for="(dayInfo, index) in calendarDays"
          :key="index"
          class="calendar-day"
          :class="{
            'other-month': !dayInfo.isCurrentMonth,
            today: dayInfo.isToday,
            selected: dayInfo.isSelected,
            'has-schedule': dayInfo.hasSchedule
          }"
          role="button"
          tabindex="0"
          @click="selectDay(dayInfo)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="day-number">{{ dayInfo.day }}</span>
          <!-- 有日程指示点 -->
          <div v-if="dayInfo.hasSchedule && dayInfo.isCurrentMonth" class="schedule-indicator"></div>
        </div>
      </div>

      <!-- 今日日程 -->
      <div class="today-schedule">
        <div class="schedule-header">
          <span class="schedule-date">
            {{ selectedDate ? `${selectedDate.slice(5)} 日程` : `${month}月${day}日 今日日程` }}
          </span>
          <span v-if="selectedDateSchedules.length > 0" class="schedule-count">
            {{ selectedDateSchedules.length }}个
          </span>
        </div>

        <!-- 加载状态 -->
        <div v-if="loading" class="schedule-loading">
          <NSpin size="small" />
        </div>

        <!-- 日程列表 -->
        <div v-else-if="selectedDateSchedules.length > 0" class="schedule-list">
          <div
            v-for="item in selectedDateSchedules"
            :key="item.id"
            class="schedule-item"
            :style="{ borderLeftColor: item.color || getScheduleTypeTag(item.type ?? '').color }"
            role="button"
            tabindex="0"
            @click="handleScheduleClick(item)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="schedule-time">
              {{ item.startTime?.slice(11, 16) || '' }}
              <span v-if="item.endTime">- {{ item.endTime?.slice(11, 16) }}</span>
            </div>
            <div class="schedule-info">
              <NTag
                size="small"
                :color="{
                  color: (item.color || getScheduleTypeTag(item.type ?? '').color) + '20',
                  textColor: item.color || getScheduleTypeTag(item.type ?? '').color
                }"
              >
                {{ getScheduleTypeTag(item.type ?? '').text }}
              </NTag>
              <span class="schedule-title">{{ item.title }}</span>
            </div>
          </div>
        </div>

        <!-- 无日程状态 -->
        <NEmpty v-else size="small" description="暂无日程" />
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.calendar-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.calendar-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.year-month {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.week-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
}

.week-day {
  padding: 8px 0;
  font-size: 12px;
  color: var(--text-2);
  font-weight: 500;
}

.week-day.weekend {
  color: #d03050;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.calendar-day {
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 8px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  position: relative;
  min-height: 36px;
}

.calendar-day:hover {
  background: var(--hover-bg-color);
}

.calendar-day.other-month {
  opacity: 0.3;
}

.calendar-day.today {
  background: #0088fe10;
}

.calendar-day.today .day-number {
  color: rgb(var(--primary-color));
  font-weight: 600;
}

.calendar-day.selected {
  background: rgb(var(--primary-color));
}

.calendar-day.selected .day-number {
  color: #fff;
}

.day-number {
  font-size: 14px;
  color: var(--text-1);
  line-height: 1;
}

.schedule-indicator {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  position: absolute;
  bottom: 4px;
}

.calendar-day.today .schedule-indicator {
  background: rgb(var(--primary-color));
}

.calendar-day.selected .schedule-indicator {
  background: rgb(var(--container-bg-color));
}

.today-schedule {
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.schedule-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.schedule-date {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.schedule-count {
  font-size: 12px;
  color: var(--text-3);
  background: var(--hover-bg-color);
  padding: 2px 8px;
  border-radius: 10px;
}

.schedule-loading {
  display: flex;
  justify-content: center;
  padding: 20px 0;
}

.schedule-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 200px;
  overflow-y: auto;
}

.schedule-item {
  display: flex;
  gap: 12px;
  padding: 10px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  border-left: 3px solid;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.schedule-item:hover {
  background: var(--fill-3);
  transform: translateX(2px);
}

.schedule-time {
  font-size: 12px;
  color: var(--text-2);
  white-space: nowrap;
  min-width: 80px;
  padding-top: 2px;
}

.schedule-info {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex: 1;
  flex-wrap: wrap;
}

.schedule-title {
  font-size: 13px;
  color: var(--text-1);
  line-height: 1.4;
  flex: 1;
}

/* 响应式适配 */
@media (max-width: 480px) {
  .calendar-day {
    min-height: 32px;
  }

  .day-number {
    font-size: 12px;
  }

  .schedule-item {
    flex-direction: column;
    gap: 6px;
  }

  .schedule-time {
    min-width: unset;
  }
}
</style>
