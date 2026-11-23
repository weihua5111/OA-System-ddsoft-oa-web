<script setup lang="ts">
import { computed, ref } from 'vue';
import { Calendar, Clock, Location, User } from '@element-plus/icons-vue';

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

const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const displayYear = ref(2026);
const displayMonth = ref(4);
const selectedDate = ref('');
const filterCategory = ref('');
const filterPriority = ref('');
const showCompleted = ref(true);
const showDialog = ref(false);
const editingEvent = ref<any>(null);
const pendingCategory = ref('meeting');

const eventForm = ref({
  title: '',
  date: '',
  startTime: new Date(),
  endTime: new Date(),
  category: 'meeting',
  priority: 'medium',
  location: '',
  organizer: '',
  description: ''
});

const allEvents = ref([
  {
    id: 1,
    title: '产品需求评审会',
    date: '2026-04-28',
    time: '09:00',
    endTime: '11:00',
    category: 'meeting',
    priority: 'high',
    location: '会议室A',
    organizer: '张经理',
    description: '讨论Q2产品路线图',
    completed: false
  },
  {
    id: 2,
    title: '客户拜访计划',
    date: '2026-04-28',
    time: '14:00',
    endTime: '16:00',
    category: 'visit',
    priority: 'high',
    location: '客户公司',
    organizer: '李明',
    description: '拜访重要客户',
    completed: false
  },
  {
    id: 3,
    title: '项目周会',
    date: '2026-04-29',
    time: '10:00',
    endTime: '11:00',
    category: 'project',
    priority: 'medium',
    location: '会议室B',
    organizer: '王工',
    description: '',
    completed: false
  },
  {
    id: 4,
    title: '健身计划',
    date: '2026-04-29',
    time: '18:00',
    endTime: '19:00',
    category: 'personal',
    priority: 'low',
    location: '健身房',
    organizer: '',
    description: '',
    completed: true
  },
  {
    id: 5,
    title: '代码评审',
    date: '2026-04-30',
    time: '15:00',
    endTime: '16:30',
    category: 'project',
    priority: 'medium',
    location: '线上',
    organizer: '陈工',
    description: '评审新功能代码',
    completed: false
  },
  {
    id: 6,
    title: '月度总结',
    date: '2026-05-02',
    time: '09:00',
    endTime: '10:00',
    category: 'meeting',
    priority: 'high',
    location: '会议室A',
    organizer: '张经理',
    description: '4月份工作总结',
    completed: false
  },
  {
    id: 7,
    title: '培训课程',
    date: '2026-05-03',
    time: '14:00',
    endTime: '16:00',
    category: 'personal',
    priority: 'low',
    location: '培训中心',
    organizer: '',
    description: '新技术培训',
    completed: false
  },
  {
    id: 8,
    title: '供应商洽谈',
    date: '2026-05-04',
    time: '10:00',
    endTime: '12:00',
    category: 'visit',
    priority: 'high',
    location: '供应商办公地',
    organizer: '刘总',
    description: '洽谈合作事项',
    completed: false
  }
]);

const calendarCells = computed(() => {
  const cells = [];
  const firstDay = new Date(displayYear.value, displayMonth.value - 1, 1);
  const lastDay = new Date(displayYear.value, displayMonth.value, 0);
  const startWeekday = firstDay.getDay();
  const totalDays = lastDay.getDate();
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = new Date(displayYear.value, displayMonth.value - 1, -i);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    cells.push({ day: d.getDate(), date: dateStr, isCurrentMonth: false, isToday: false, events: [] });
  }

  for (let i = 1; i <= totalDays; i++) {
    const dateStr = `${displayYear.value}-${String(displayMonth.value).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
    const isToday = dateStr === todayStr;
    const events = getFilteredEvents(dateStr);
    cells.push({ day: i, date: dateStr, isCurrentMonth: true, isToday, events });
  }

  const remaining = 42 - cells.length;
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(displayYear.value, displayMonth.value, i);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    cells.push({ day: i, date: dateStr, isCurrentMonth: false, isToday: false, events: [] });
  }

  return cells;
});

function getFilteredEvents(dateStr: string) {
  return allEvents.value.filter(e => {
    if (e.date !== dateStr) return false;
    if (!showCompleted.value && e.completed) return false;
    if (filterCategory.value && e.category !== filterCategory.value) return false;
    if (filterPriority.value && e.priority !== filterPriority.value) return false;
    return true;
  });
}

const selectedDayEvents = computed(() => {
  if (!selectedDate.value) {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return getFilteredEvents(todayStr).sort((a, b) => a.time.localeCompare(b.time));
  }
  return getFilteredEvents(selectedDate.value).sort((a, b) => a.time.localeCompare(b.time));
});

const selectedDateLabel = computed(() => {
  if (!selectedDate.value) return '今日';
  const d = new Date(selectedDate.value);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${weekDays[d.getDay()]}`;
});

function changeYear(delta: number) {
  displayYear.value += delta;
}

function changeMonth(delta: number) {
  displayMonth.value += delta;
  if (displayMonth.value > 12) {
    displayMonth.value = 1;
    displayYear.value++;
  } else if (displayMonth.value < 1) {
    displayMonth.value = 12;
    displayYear.value--;
  }
}

function goToToday() {
  const today = new Date();
  displayYear.value = today.getFullYear();
  displayMonth.value = today.getMonth() + 1;
  selectedDate.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

function selectDate(cell: any) {
  selectedDate.value = cell.date;
}

function handleCommand(command: string, cell: any) {
  pendingCategory.value = command.replace('add-', '');
  selectedDate.value = cell.date;
  eventForm.value = {
    title: '',
    date: cell.date,
    startTime: new Date(),
    endTime: new Date(),
    category: pendingCategory.value,
    priority: 'medium',
    location: '',
    organizer: '',
    description: ''
  };
  editingEvent.value = null;
  showDialog.value = true;
}

function openAddDialog() {
  const today = new Date();
  eventForm.value = {
    title: '',
    date: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
    startTime: new Date(),
    endTime: new Date(),
    category: 'meeting',
    priority: 'medium',
    location: '',
    organizer: '',
    description: ''
  };
  editingEvent.value = null;
  showDialog.value = true;
}

function editEvent(event: any) {
  editingEvent.value = event;
  eventForm.value = { ...event, date: event.date, startTime: parseTime(event.time), endTime: parseTime(event.endTime) };
  showDialog.value = true;
}

function parseTime(timeStr: string): Date {
  const [h, m] = timeStr.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m);
  return d;
}

function deleteEvent(id: number) {
  allEvents.value = allEvents.value.filter(e => e.id !== id);
}

function toggleComplete(event: any) {
  event.completed = !event.completed;
}

function saveEvent() {
  if (!eventForm.value.title) return;
  const startStr =
    eventForm.value.startTime instanceof Date
      ? `${String(eventForm.value.startTime.getHours()).padStart(2, '0')}:${String(eventForm.value.startTime.getMinutes()).padStart(2, '0')}`
      : eventForm.value.startTime;
  const endStr =
    eventForm.value.endTime instanceof Date
      ? `${String(eventForm.value.endTime.getHours()).padStart(2, '0')}:${String(eventForm.value.endTime.getMinutes()).padStart(2, '0')}`
      : eventForm.value.endTime;

  if (editingEvent.value) {
    Object.assign(editingEvent.value, {
      title: eventForm.value.title,
      date: eventForm.value.date,
      time: startStr,
      endTime: endStr,
      category: eventForm.value.category,
      priority: eventForm.value.priority,
      location: eventForm.value.location,
      organizer: eventForm.value.organizer,
      description: eventForm.value.description
    });
  } else {
    allEvents.value.push({
      id: Date.now(),
      title: eventForm.value.title,
      date: eventForm.value.date,
      time: startStr,
      endTime: endStr,
      category: eventForm.value.category,
      priority: eventForm.value.priority,
      location: eventForm.value.location,
      organizer: eventForm.value.organizer,
      description: eventForm.value.description,
      completed: false
    });
  }
  showDialog.value = false;
}

function getPriorityType(priority: string) {
  const types: Record<string, string> = { high: 'danger', medium: 'warning', low: 'info' };
  return types[priority] || 'info';
}

function getPriorityLabel(priority: string) {
  const labels: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return labels[priority] || priority;
}
</script>

<template>
  <div class="calendar2-viewer">
    <!-- 20260429-显示内置标题：根据配置控制标题栏显示 -->
    <div v-if="showBuiltinTitle !== false" class="panel-header">
      <span class="title">{{ builtinTitle || '完整日历' }}</span>
      <div class="header-actions">
        <ElButton size="small" @click="goToToday">今天</ElButton>
        <ElButton size="small" text @click="changeYear(-1)">&lt;&lt;</ElButton>
        <ElButton size="small" text @click="changeMonth(-1)">&lt;</ElButton>
        <span class="current-date">{{ displayYear }}年{{ displayMonth }}月</span>
        <ElButton size="small" text @click="changeMonth(1)">&gt;</ElButton>
        <ElButton size="small" text @click="changeYear(1)">&gt;&gt;</ElButton>
        <ElButton size="small" type="primary" @click="openAddDialog">新建日程</ElButton>
      </div>
    </div>
    <div class="panel-content">
      <div class="filter-bar">
        <ElSelect v-model="filterCategory" placeholder="全部分类" size="small" clearable>
          <ElOption label="会议" value="meeting" />
          <ElOption label="项目" value="project" />
          <ElOption label="拜访" value="visit" />
          <ElOption label="个人" value="personal" />
          <ElOption label="其他" value="other" />
        </ElSelect>
        <ElSelect v-model="filterPriority" placeholder="全部优先级" size="small" clearable>
          <ElOption label="高" value="high" />
          <ElOption label="中" value="medium" />
          <ElOption label="低" value="low" />
        </ElSelect>
        <ElCheckbox v-model="showCompleted">显示已完成</ElCheckbox>
      </div>
      <div class="calendar-container">
        <div class="week-header">
          <div v-for="day in weekDays" :key="day" class="weekday-cell">{{ day }}</div>
        </div>
        <div class="calendar-body">
          <div
            v-for="cell in calendarCells"
            :key="cell.date"
            class="calendar-cell"
            :class="{ 'other-month': !cell.isCurrentMonth, today: cell.isToday, selected: cell.date === selectedDate }"
            role="button"
            tabindex="0"
            @click="selectDate(cell)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="cell-header">
              <span class="day-num" :class="{ 'today-num': cell.isToday }">{{ cell.day }}</span>
              <ElDropdown v-if="cell.isCurrentMonth" trigger="click" @command="handleCommand($event, cell)">
                <ElButton size="small" text circle>+</ElButton>
                <template #dropdown>
                  <ElDropdownMenu>
                    <ElDropdownItem command="add-meeting">添加会议</ElDropdownItem>
                    <ElDropdownItem command="add-project">添加项目</ElDropdownItem>
                    <ElDropdownItem command="add-personal">添加个人</ElDropdownItem>
                  </ElDropdownMenu>
                </template>
              </ElDropdown>
            </div>
            <div class="cell-events">
              <div
                v-for="(event, idx) in cell.events.slice(0, 3)"
                :key="event.id"
                class="event-item"
                :class="event.category"
                :title="event.title"
              >
                <span class="event-time">{{ event.time }}</span>
                <span class="event-title">{{ event.title }}</span>
              </div>
              <div v-if="cell.events.length > 3" class="more-events">还有{{ cell.events.length - 3 }}个日程</div>
            </div>
          </div>
        </div>
      </div>
      <div class="detail-panel">
        <div class="detail-header">
          <span class="detail-date">{{ selectedDateLabel }}</span>
          <span class="event-count">{{ selectedDayEvents.length }}个日程</span>
        </div>
        <div v-if="selectedDayEvents.length === 0" class="empty-detail">
          <ElIcon><Calendar /></ElIcon>
          <span>当天没有日程安排</span>
        </div>
        <div v-else class="event-list">
          <div
            v-for="event in selectedDayEvents"
            :key="event.id"
            class="event-card"
            :class="[event.category, { completed: event.completed }]"
          >
            <div class="event-check">
              <ElCheckbox v-model="event.completed" @change="toggleComplete(event)" />
            </div>
            <div class="event-content">
              <div class="event-header-row">
                <span class="event-title-text">{{ event.title }}</span>
                <ElTag :type="getPriorityType(event.priority)" size="small">
                  {{ getPriorityLabel(event.priority) }}
                </ElTag>
              </div>
              <div class="event-details">
                <span class="detail-item">
                  <ElIcon><Clock /></ElIcon>
                  {{ event.time }}
                </span>
                <span v-if="event.location" class="detail-item">
                  <ElIcon><Location /></ElIcon>
                  {{ event.location }}
                </span>
                <span class="detail-item">
                  <ElIcon><User /></ElIcon>
                  {{ event.organizer }}
                </span>
              </div>
              <div v-if="event.description" class="event-desc">{{ event.description }}</div>
            </div>
            <div class="event-actions">
              <ElButton size="small" text @click="editEvent(event)">编辑</ElButton>
              <ElButton size="small" text type="danger" @click="deleteEvent(event.id)">删除</ElButton>
            </div>
          </div>
        </div>
        <div class="category-legend">
          <div class="legend-title">分类图例</div>
          <div class="legend-items">
            <div class="legend-item">
              <span class="legend-dot meeting"></span>
              <span>会议</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot project"></span>
              <span>项目</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot visit"></span>
              <span>拜访</span>
            </div>
            <div class="legend-item">
              <span class="legend-dot personal"></span>
              <span>个人</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <ElDialog v-model="showDialog" :title="editingEvent ? '编辑日程' : '新建日程'" width="500px">
      <ElForm :model="eventForm" label-width="90px">
        <ElFormItem label="日程标题" required>
          <ElInput v-model="eventForm.title" placeholder="请输入日程标题" />
        </ElFormItem>
        <ElFormItem label="日程日期" required>
          <ElDatePicker v-model="eventForm.date" type="date" format="YYYY-MM-DD" style="width: 100%" />
        </ElFormItem>
        <ElFormItem label="开始时间" required>
          <ElTimePicker v-model="eventForm.startTime" format="HH:mm" style="width: 100%" />
        </ElFormItem>
        <ElFormItem label="结束时间" required>
          <ElTimePicker v-model="eventForm.endTime" format="HH:mm" style="width: 100%" />
        </ElFormItem>
        <ElFormItem label="日程分类">
          <ElSelect v-model="eventForm.category">
            <ElOption label="会议" value="meeting" />
            <ElOption label="项目" value="project" />
            <ElOption label="拜访" value="visit" />
            <ElOption label="个人" value="personal" />
            <ElOption label="其他" value="other" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="优先级">
          <ElSelect v-model="eventForm.priority">
            <ElOption label="高" value="high" />
            <ElOption label="中" value="medium" />
            <ElOption label="低" value="low" />
          </ElSelect>
        </ElFormItem>
        <ElFormItem label="地点">
          <ElInput v-model="eventForm.location" placeholder="请输入地点" />
        </ElFormItem>
        <ElFormItem label="组织者">
          <ElInput v-model="eventForm.organizer" placeholder="请输入组织者" />
        </ElFormItem>
        <ElFormItem label="描述">
          <ElInput v-model="eventForm.description" type="textarea" :rows="3" placeholder="请输入描述" />
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="showDialog = false">取消</ElButton>
        <ElButton type="primary" @click="saveEvent">保存</ElButton>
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
.calendar2-viewer {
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
  gap: 8px;
}
.current-date {
  min-width: 120px;
  text-align: center;
  font-weight: 500;
}
.panel-content {
  padding: 12px 16px;
}
.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
  padding: 8px 12px;
  background: var(--fill-2, rgb(247, 248, 250));
}
.calendar-container {
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  overflow: hidden;
  margin-bottom: 16px;
}
.week-header {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  background: var(--fill-2, rgb(247, 248, 250));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.weekday-cell {
  padding: 10px;
  text-align: center;
  font-weight: 500;
  font-size: 13px;
  color: var(--text-2, rgb(102, 102, 102));
}
.calendar-body {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
}
.calendar-cell {
  min-height: 100px;
  padding: 4px;
  border-right: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  cursor: pointer;
  transition: background 0.2s;
}
.calendar-cell:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.calendar-cell:nth-child(7n) {
  border-right: none;
}
.calendar-cell.other-month {
  background: var(--fill-2, rgb(247, 248, 250));
}
.calendar-cell.other-month .day-num {
  color: var(--text-4, rgb(187, 187, 187));
}
.calendar-cell.today {
  background: #ecf5ff;
}
.calendar-cell.selected {
  background: #f0f9eb;
  outline: 2px solid #67c23a;
  outline-offset: -2px;
}
.cell-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}
.day-num {
  font-size: 14px;
  font-weight: 500;
}
.today-num {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #409eff;
  color: #fff;
  border-radius: 50%;
}
.cell-events {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.event-item {
  padding: 2px 4px;
  font-size: 11px;
  display: flex;
  gap: 4px;
  overflow: hidden;
  color: #fff;
}
.event-item.meeting {
  background: #409eff;
}
.event-item.project {
  background: #67c23a;
}
.event-item.visit {
  background: #e6a23c;
}
.event-item.personal {
  background: #909399;
}
.event-item.other {
  background: #c8c9cc;
}
.event-time {
  flex-shrink: 0;
}
.event-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.more-events {
  font-size: 10px;
  color: var(--text-3, rgb(136, 136, 136));
  padding: 2px 4px;
}
.detail-panel {
  background: var(--fill-2, rgb(247, 248, 250));
  padding: 12px;
}
.detail-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.detail-date {
  font-weight: 600;
  font-size: 15px;
}
.event-count {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.empty-detail {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px;
  color: var(--text-3, rgb(136, 136, 136));
}
.empty-detail .el-icon {
  font-size: 36px;
  margin-bottom: 8px;
}
.event-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.event-card {
  display: flex;
  gap: 10px;
  padding: 10px 12px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-left: 3px solid;
  transition: opacity 0.3s;
}
.event-card.meeting {
  border-left-color: #409eff;
}
.event-card.project {
  border-left-color: #67c23a;
}
.event-card.visit {
  border-left-color: #e6a23c;
}
.event-card.personal {
  border-left-color: #909399;
}
.event-card.other {
  border-left-color: #c8c9cc;
}
.event-card.completed {
  opacity: 0.6;
}
.event-card.completed .event-title-text {
  text-decoration: line-through;
}
.event-check {
  padding-top: 2px;
}
.event-content {
  flex: 1;
  min-width: 0;
}
.event-header-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.event-title-text {
  font-size: 14px;
  color: var(--text-1, rgb(26, 26, 26));
  font-weight: 500;
}
.event-details {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}
.detail-item {
  display: flex;
  align-items: center;
  gap: 2px;
}
.event-desc {
  margin-top: 4px;
  font-size: 12px;
  color: #666;
}
.event-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.category-legend {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.legend-title {
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  margin-bottom: 8px;
}
.legend-items {
  display: flex;
  gap: 16px;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #666;
}
.legend-dot {
  width: 10px;
  height: 10px;
}
.legend-dot.meeting {
  background: #409eff;
}
.legend-dot.project {
  background: #67c23a;
}
.legend-dot.visit {
  background: #e6a23c;
}
.legend-dot.personal {
  background: #909399;
}
</style>
