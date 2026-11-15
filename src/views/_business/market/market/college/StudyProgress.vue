<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NProgress, NTag, useMessage } from 'naive-ui';

const message = useMessage();

const progressData = reactive({
  percentage: 35,
  courseCount: 5,
  completedCount: 3,
  totalHours: 42,
  weekHours: 8,
  weekCourses: 3,
  continueDays: 7
});

const completedCourses = ref<any[]>([]);
const learningDays = ref<Set<number>>(new Set([1, 3, 5, 7, 8, 10, 12, 15, 17, 20, 22, 25]));
const currentYear = ref(new Date().getFullYear());
const currentMonth = ref(new Date().getMonth());
const weekdays = ['日', '一', '二', '三', '四', '五', '六'];

const calendarDays = computed(() => {
  const year = currentYear.value;
  const month = currentMonth.value;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days: (number | null)[] = [];

  for (let i = 0; i < firstDay; i++) {
    days.push(null);
  }

  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }

  return days;
});

const isActiveDay = (day: number | null) => {
  if (!day) return false;
  return learningDays.value.has(day);
};

const isToday = (day: number | null) => {
  if (!day) return false;
  const today = new Date();
  return (
    day === today.getDate() && currentMonth.value === today.getMonth() && currentYear.value === today.getFullYear()
  );
};

const prevMonth = () => {
  if (currentMonth.value === 0) {
    currentMonth.value = 11;
    currentYear.value--;
  } else {
    currentMonth.value--;
  }
};

const nextMonth = () => {
  if (currentMonth.value === 11) {
    currentMonth.value = 0;
    currentYear.value++;
  } else {
    currentMonth.value++;
  }
};

const refreshData = () => {
  message.success('数据已刷新');
};

onMounted(() => {
  completedCourses.value = [
    { id: 1, courseName: 'Vue3 入门到精通', coverImage: '', completedDate: '2026-03-15' },
    { id: 2, courseName: 'TypeScript 实战', coverImage: '', completedDate: '2026-03-10' },
    { id: 3, courseName: 'Node.js 后端开发', coverImage: '', completedDate: '2026-03-05' }
  ];
});
</script>

<template>
  <div class="study-progress">
    <NCard class="progress-card">
      <template #header>
        <div class="card-header">
          <span class="header-title">学习进度</span>
          <NButton text size="small" @click="refreshData">
            <template #icon>
              <NIcon aria-hidden="true"><RefreshIcon /></NIcon>
            </template>
            刷新
          </NButton>
        </div>
      </template>

      <div class="progress-content">
        <!-- 总体进度 -->
        <div class="main-progress">
          <div class="progress-ring">
            <NProgress type="circle" :percentage="progressData.percentage" :stroke-width="12" status="success">
              <div class="ring-content">
                <span class="percentage">{{ progressData.percentage }}%</span>
                <span class="label">总进度</span>
              </div>
            </NProgress>
          </div>
          <div class="progress-detail">
            <div class="detail-item">
              <NIcon size="24" color="#667eea" aria-hidden="true"><BookIcon /></NIcon>
              <div class="detail-content">
                <span class="detail-value">{{ progressData.courseCount }}</span>
                <span class="detail-label">在读课程</span>
              </div>
            </div>
            <div class="detail-item">
              <NIcon size="24" color="#52c41a" aria-hidden="true"><CheckmarkCircleIcon /></NIcon>
              <div class="detail-content">
                <span class="detail-value">{{ progressData.completedCount }}</span>
                <span class="detail-label">已完结</span>
              </div>
            </div>
            <div class="detail-item">
              <NIcon size="24" color="#fa8c16" aria-hidden="true"><TimeIcon /></NIcon>
              <div class="detail-content">
                <span class="detail-value">{{ progressData.totalHours }}</span>
                <span class="detail-label">总学时(h)</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 本周学习情况 -->
        <div class="week-progress">
          <div class="section-title">
            <span>本周学习</span>
          </div>
          <div class="week-stats">
            <div class="week-item">
              <div class="week-icon" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)">
                <NIcon size="20" color="#fff" aria-hidden="true"><CalendarIcon /></NIcon>
              </div>
              <div class="week-info">
                <span class="week-value">{{ progressData.weekHours }}</span>
                <span class="week-label">学习时长(h)</span>
              </div>
            </div>
            <div class="week-item">
              <div class="week-icon" style="background: linear-gradient(135deg, #52c41a 0%, #73d13d 100%)">
                <NIcon size="20" color="#fff" aria-hidden="true"><PlayCircleIcon /></NIcon>
              </div>
              <div class="week-info">
                <span class="week-value">{{ progressData.weekCourses }}</span>
                <span class="week-label">学习课程(门)</span>
              </div>
            </div>
            <div class="week-item">
              <div class="week-icon" style="background: linear-gradient(135deg, #fa8c16 0%, #ffc53d 100%)">
                <NIcon size="20" color="#fff" aria-hidden="true"><FlameIcon /></NIcon>
              </div>
              <div class="week-info">
                <span class="week-value">{{ progressData.continueDays }}</span>
                <span class="week-label">连续学习(天)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 学习日历 -->
    <NCard class="calendar-card">
      <template #header>
        <span class="header-title">学习日历</span>
      </template>
      <div class="calendar-content">
        <div class="calendar-header">
          <NButton text @click="prevMonth">
            <template #icon>
              <NIcon aria-hidden="true"><ChevronBackIcon /></NIcon>
            </template>
          </NButton>
          <span class="calendar-title">{{ currentYear }}年 {{ currentMonth + 1 }}月</span>
          <NButton text @click="nextMonth">
            <template #icon>
              <NIcon aria-hidden="true"><ChevronForwardIcon /></NIcon>
            </template>
          </NButton>
        </div>
        <div class="calendar-grid">
          <div class="weekday-row">
            <span v-for="day in weekdays" :key="day" class="weekday">{{ day }}</span>
          </div>
          <div class="days-grid">
            <div
              v-for="(day, index) in calendarDays"
              :key="index"
              class="day-cell"
              :class="[{ empty: !day, active: isActiveDay(day), today: isToday(day) }]"
            >
              <span v-if="day" class="day-number">{{ day }}</span>
              <div v-if="isActiveDay(day)" class="active-dot"></div>
            </div>
          </div>
        </div>
        <div class="calendar-legend">
          <div class="legend-item">
            <span class="legend-dot active"></span>
            <span>有学习</span>
          </div>
          <div class="legend-item">
            <span class="legend-dot today"></span>
            <span>今天</span>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 已完成课程 -->
    <NCard class="completed-card">
      <template #header>
        <div class="card-header">
          <span class="header-title">已完成课程</span>
          <NTag type="success" size="small">{{ progressData.completedCount }} 门</NTag>
        </div>
      </template>
      <div v-if="completedCourses.length > 0" class="completed-list">
        <div v-for="item in completedCourses" :key="item.id" class="completed-item">
          <img :src="item.coverImage || '/placeholder.png'" :alt="item.courseName" class="course-cover" />
          <div class="course-info">
            <span class="course-name">{{ item.courseName }}</span>
            <span class="course-date">完成于 {{ item.completedDate }}</span>
          </div>
          <NIcon size="20" color="#52c41a" aria-hidden="true"><CheckmarkCircleIcon /></NIcon>
        </div>
      </div>
      <NEmpty v-else description="暂无已完成的课程" size="small" />
    </NCard>
  </div>
</template>

<style scoped>
.study-progress {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.progress-card {
  border-radius: 12px;
}

.progress-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.main-progress {
  display: flex;
  align-items: center;
  gap: 40px;
}

.progress-ring {
  flex-shrink: 0;
}

.ring-content {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.ring-content .percentage {
  font-size: 28px;
  font-weight: 600;
  color: #52c41a;
}

.ring-content .label {
  font-size: 12px;
  color: var(--text-3);
}

.progress-detail {
  flex: 1;
  display: flex;
  justify-content: space-around;
}

.detail-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.detail-content {
  display: flex;
  flex-direction: column;
}

.detail-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.detail-label {
  font-size: 12px;
  color: var(--text-3);
}

.week-progress {
  padding-top: 20px;
  border-top: 1px solid var(--line-color);
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 16px;
}

.week-stats {
  display: flex;
  gap: 16px;
}

.week-item {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.week-icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
}

.week-info {
  display: flex;
  flex-direction: column;
}

.week-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
}

.week-label {
  font-size: 12px;
  color: var(--text-3);
}

.calendar-card {
  border-radius: 12px;
}

.calendar-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.calendar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.calendar-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-1);
}

.calendar-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.weekday-row {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.weekday {
  text-align: center;
  font-size: 12px;
  color: var(--text-3);
  padding: 8px 0;
}

.days-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.day-cell {
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: var(--hover-bg-color);
  position: relative;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.day-cell:hover {
  background: var(--fill-3);
}

.day-cell.empty {
  background: transparent;
  cursor: default;
}

.day-cell.today {
  background: rgba(102, 126, 234, 0.1);
  border: 1px solid #667eea;
}

.day-cell.active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.2), rgba(118, 75, 162, 0.2));
}

.day-number {
  font-size: 14px;
  color: var(--text-1);
}

.active-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #667eea;
  position: absolute;
  bottom: 4px;
}

.calendar-legend {
  display: flex;
  gap: 20px;
  justify-content: center;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}

.legend-dot {
  width: 12px;
  height: 12px;
  border-radius: 4px;
}

.legend-dot.active {
  background: linear-gradient(135deg, rgba(102, 126, 234, 0.2), rgba(118, 75, 162, 0.2));
}

.legend-dot.today {
  background: rgba(102, 126, 234, 0.1);
  border: 1px solid #667eea;
}

.completed-card {
  border-radius: 12px;
}

.completed-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.completed-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.course-cover {
  width: 60px;
  height: 36px;
  border-radius: 4px;
  object-fit: cover;
}

.course-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.course-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.course-date {
  font-size: 12px;
  color: var(--text-3);
}
</style>
