<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { Calendar, Location } from '@element-plus/icons-vue';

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

const viewMode = ref('week');
const currentYear = ref(2026);
const currentMonth = ref(4);
const showAdd = ref(false);

const form = ref({
  title: '',
  startTime: '',
  endTime: '',
  category: '会议',
  address: ''
});

const allSchedules = ref([
  {
    id: 1,
    date: '2026-04-28',
    title: '产品需求评审',
    startTime: '09:00',
    endTime: '10:30',
    category: '会议',
    tagType: 'primary',
    color: '#409EFF',
    address: '会议室A'
  },
  {
    id: 2,
    date: '2026-04-28',
    title: '客户拜访',
    startTime: '14:00',
    endTime: '16:00',
    category: '拜访',
    tagType: 'warning',
    color: '#E6A23C',
    address: '客户公司'
  },
  {
    id: 3,
    date: '2026-04-29',
    title: '项目进度汇报',
    startTime: '10:00',
    endTime: '11:00',
    category: '项目',
    tagType: 'success',
    color: '#67C23A',
    address: '线上会议'
  },
  {
    id: 4,
    date: '2026-04-30',
    title: '技术方案讨论',
    startTime: '15:00',
    endTime: '16:30',
    category: '会议',
    tagType: 'primary',
    color: '#409EFF',
    address: '会议室B'
  },
  {
    id: 5,
    date: '2026-05-02',
    title: '团队周会',
    startTime: '09:30',
    endTime: '10:30',
    category: '会议',
    tagType: 'primary',
    color: '#409EFF',
    address: '会议室A'
  },
  {
    id: 6,
    date: '2026-05-03',
    title: '代码评审',
    startTime: '14:00',
    endTime: '15:00',
    category: '项目',
    tagType: 'success',
    color: '#67C23A',
    address: ''
  }
]);

const todayStr = computed(() => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
});

const calendarDays = computed(() => {
  const days = [];
  const firstDay = new Date(currentYear.value, currentMonth.value - 1, 1);
  const lastDay = new Date(currentYear.value, currentMonth.value, 0);
  const startWeekday = firstDay.getDay();
  const totalDays = lastDay.getDate();
  const today = new Date();

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = new Date(currentYear.value, currentMonth.value - 1, -i);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({ day: d.getDate(), date: dateStr, current: false, today: false, events: [] });
  }

  for (let i = 1; i <= totalDays; i++) {
    const dateStr = `${currentYear.value}-${String(currentMonth.value).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    const isToday =
      today.getFullYear() === currentYear.value && today.getMonth() === currentMonth.value - 1 && today.getDate() === i;
    days.push({
      day: i,
      date: dateStr,
      current: true,
      today: isToday,
      events: allSchedules.value.filter(s => s.date === dateStr)
    });
  }

  const remaining = 42 - days.length;
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(currentYear.value, currentMonth.value, i);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({ day: i, date: dateStr, current: false, today: false, events: [] });
  }

  return days;
});

const todaySchedules = computed(() => allSchedules.value.filter(s => s.date === todayStr.value));
const upcomingSchedules = computed(() => {
  return allSchedules.value
    .filter(s => s.date > todayStr.value)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3)
    .map(s => {
      const d = new Date(s.date);
      return { ...s, day: d.getDate(), month: d.getMonth() + 1 };
    });
});

function prevMonth() {
  if (currentMonth.value === 1) {
    currentMonth.value = 12;
    currentYear.value--;
  } else {
    currentMonth.value--;
  }
}

function nextMonth() {
  if (currentMonth.value === 12) {
    currentMonth.value = 1;
    currentYear.value++;
  } else {
    currentMonth.value++;
  }
}

function editSchedule(item: any) {
  form.value = {
    ...item,
    startTime: `${item.date} ${item.startTime}`,
    endTime: `${item.date} ${item.endTime}`,
    category: item.category,
    address: item.address
  };
  showAdd.value = true;
}

function deleteSchedule(id: number) {
  allSchedules.value = allSchedules.value.filter(s => s.id !== id);
}

function saveSchedule() {
  if (!form.value.title) return;
  const colors: Record<string, string> = { 会议: '#409EFF', 项目: '#67C23A', 拜访: '#E6A23C', 其他: '#909399' };
  const tagTypes: Record<string, string> = { 会议: 'primary', 项目: 'success', 拜访: 'warning', 其他: 'info' };
  const startDate = new Date(form.value.startTime);
  const endDate = new Date(form.value.endTime);
  const dateStr = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;
  allSchedules.value.push({
    id: Date.now(),
    date: dateStr,
    title: form.value.title,
    startTime: `${String(startDate.getHours()).padStart(2, '0')}:${String(startDate.getMinutes()).padStart(2, '0')}`,
    endTime: `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`,
    category: form.value.category,
    tagType: tagTypes[form.value.category] || 'info',
    color: colors[form.value.category] || '#909399',
    address: form.value.address
  });
  showAdd.value = false;
  form.value = { title: '', startTime: '', endTime: '', category: '会议', address: '' };
}
</script>

<template>
  <div class="calendar1-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '日程安排' }}</span>
      <div class="header-actions">
        <ElRadioGroup v-model="viewMode" size="small">
          <ElRadioButton value="week">周</ElRadioButton>
          <ElRadioButton value="month">月</ElRadioButton>
        </ElRadioGroup>
        <ElButton size="small" type="primary" @click="showAdd = true">新建</ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="mini-calendar">
        <div class="month-nav">
          <ElButton size="small" text @click="prevMonth">&lt;</ElButton>
          <span>{{ currentYear }}-{{ String(currentMonth).padStart(2, '0') }}</span>
          <ElButton size="small" text @click="nextMonth">&gt;</ElButton>
        </div>
        <div class="weekdays">
          <span v-for="d in ['日', '一', '二', '三', '四', '五', '六']" :key="d" class="weekday">{{ d }}</span>
        </div>
        <div class="days">
          <span
            v-for="day in calendarDays"
            :key="day.date"
            class="day"
            :class="{ 'other-month': !day.current, today: day.today, 'has-event': day.events.length > 0 }"
          >
            {{ day.day }}
          </span>
        </div>
      </div>
      <div class="schedule-section">
        <div class="section-title">
          <span>今日日程</span>
          <ElBadge :value="todaySchedules.length" type="primary" />
        </div>
        <div v-if="todaySchedules.length === 0" class="empty">
          <ElIcon><Calendar /></ElIcon>
          <span>暂无日程安排</span>
        </div>
        <div v-else class="schedule-list">
          <div
            v-for="item in todaySchedules"
            :key="item.id"
            class="schedule-card"
            :style="{ borderLeftColor: item.color }"
          >
            <div class="time-range">
              <span class="time">{{ item.startTime }}</span>
              <span class="separator">-</span>
              <span class="time">{{ item.endTime }}</span>
            </div>
            <div class="content">
              <div class="name">{{ item.title }}</div>
              <div class="meta">
                <ElTag :type="item.tagType" size="small">{{ item.category }}</ElTag>
                <span v-if="item.address" class="address">
                  <ElIcon><Location /></ElIcon>
                  {{ item.address }}
                </span>
              </div>
            </div>
            <div class="actions">
              <ElButton size="small" text @click="editSchedule(item)">编辑</ElButton>
              <ElButton size="small" text type="danger" @click="deleteSchedule(item.id)">删除</ElButton>
            </div>
          </div>
        </div>
        <div class="upcoming-section">
          <div class="section-title">即将到来</div>
          <div v-for="item in upcomingSchedules" :key="item.id" class="upcoming-item">
            <div class="date-badge">
              <span class="day">{{ item.day }}</span>
              <span class="month">{{ item.month }}月</span>
            </div>
            <div class="info">
              <div class="title">{{ item.title }}</div>
              <div class="time">{{ item.time }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
    <ElDialog v-model="showAdd" title="新建日程" width="450px">
      <ElForm :model="form" label-width="80px">
        <ElFormItem label="日程标题" required>
          <ElInput v-model="form.title" placeholder="请输入日程标题" />
        </ElFormItem>
        <ElFormItem label="开始时间" required>
          <ElDatePicker
            v-model="form.startTime"
            type="datetime"
            format="YYYY-MM-DD HH:mm"
            placeholder="选择开始时间"
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem label="结束时间" required>
          <ElDatePicker
            v-model="form.endTime"
            type="datetime"
            format="YYYY-MM-DD HH:mm"
            placeholder="选择结束时间"
            style="width: 100%"
          />
        </ElFormItem>
        <ElFormItem label="日程类型">
          <ElSelect v-model="form.category" placeholder="请选择类型">
            <ElOption label="会议" value="会议" />
            <ElOption label="项目" value="项目" />
            <ElOption label="拜访" value="拜访" />
            <ElOption label="其他" value="其他" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="地点">
          <ElInput v-model="form.address" placeholder="请输入地点" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="showAdd = false">取消</ElButton>
        <ElButton type="primary" @click="saveSchedule">保存</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.calendar1-viewer {
  width: 100%;
  min-height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  overflow-y: auto;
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
  font-size: 16px;
  color: var(--text-1, rgb(26, 26, 26));
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.panel-content {
  padding: 12px 16px;
  display: flex;
  gap: 16px;
}
.mini-calendar {
  width: 200px;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  padding: 12px;
  flex-shrink: 0;
}
.month-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  font-weight: 500;
}
.weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  margin-bottom: 4px;
}
.weekday {
  font-size: 10px;
  color: #999;
}
.days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}
.day {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  border-radius: 50%;
  cursor: pointer;
}
.day:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.day.other-month {
  color: #ccc;
}
.day.today {
  background: #409eff;
  color: #fff;
}
.day.has-event::after {
  content: '';
  width: 4px;
  height: 4px;
  background: #e6a23c;
  border-radius: 50%;
  position: absolute;
  bottom: 2px;
}
.schedule-section {
  flex: 1;
  min-width: 0;
}
.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 500;
  margin-bottom: 12px;
}
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px;
  color: #999;
}
.empty .el-icon {
  font-size: 28px;
  margin-bottom: 8px;
}
.schedule-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}
.schedule-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: #f9f9f9;
  border-radius: 4px;
  border-left: 3px solid;
}
.time-range {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 50px;
}
.time {
  font-size: 13px;
  color: #666;
  font-weight: 500;
}
.separator {
  font-size: 10px;
  color: #ccc;
}
.content {
  flex: 1;
  min-width: 0;
}
.name {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
}
.meta {
  display: flex;
  align-items: center;
  gap: 8px;
}
.address {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: #999;
}
.actions {
  display: flex;
  gap: 4px;
}
.upcoming-section {
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  padding-top: 12px;
}
.upcoming-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
}
.date-badge {
  width: 40px;
  height: 40px;
  background: #ecf5ff;
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.date-badge .day {
  width: auto;
  height: auto;
  font-size: 16px;
  font-weight: 600;
  color: #409eff;
}
.date-badge .month {
  font-size: 10px;
  color: var(--text-3, rgb(136, 136, 136));
}
.upcoming-item .info .title {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
}
.upcoming-item .info .time {
  font-size: 12px;
  color: #999;
}
</style>
