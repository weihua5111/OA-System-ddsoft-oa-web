<script setup lang="ts">
/**
 * 会议室占用情况组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 日历视图展示（月视图、周视图）
 * 2. 会议室侧边菜单
 * 3. 占用情况标识：不可用（灰色）、空闲（白色）、占用（红色）
 * 4. 切换会议室查看占用情况
 * 
 * @author chenweihua (对齐j前端 meetingRoomOccupy.vue)
 */
import { ref, reactive, computed, onMounted, nextTick } from 'vue';
import { NLayout, NLayoutSider, NLayoutContent, NCard, NButton, NSpace, NIcon, NMenu, NRadioGroup, NRadioButton, NText, NEmpty, useMessage } from 'naive-ui';
import type { MenuOption } from 'naive-ui';



import dayjs from 'dayjs';
import {
  fetchMeetingRoomList, fetchMeetingRoomUsage,
  type MeetingRoom, type MeetingRoomUsage
} from '@/service/api/oa';

// 引入FullCalendar
import FullCalendar from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import type { CalendarOptions, EventClickArg, DatesSetArg } from '@fullcalendar/core';

// 消息实例
const message = useMessage();

// ==================== Props & Emits ====================

interface Props {
  /** 会议室ID */
  roomId?: string | null;
  /** 是否显示侧边菜单 */
  showSider?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  roomId: null,
  showSider: true
});

const emit = defineEmits<{
  (e: 'select', roomId: string): void;
}>();

// ==================== 状态定义 ====================

/** 会议室列表 */
const roomList = ref<MeetingRoom[]>([]);

/** 会议室菜单 */
const roomMenus = ref<NMenuOption[]>([]);

/** 当前选中的会议室ID */
const currentRoomId = ref<string | null>(null);

/** 会议室占用事件 */
const events = ref<any[]>([]);

/** 日历视图类型 */
const calendarView = ref<'month' | 'agendaWeek'>('agendaWeek');

/** FullCalendar 组件引用 */
const calendarRef = ref<InstanceType<typeof FullCalendar> | null>(null);

/** 日历配置 */
const calendarConfig = {
  locale: 'zh-cn' as string,
  firstDay: 1 as number,
  defaultView: 'agendaWeek' as string,
  allDayText: '全天' as string,
  slotLabelFormat: 'H:mm' as string,
  minTime: '00:00:00' as string,
  maxTime: '24:00:00' as string,
  titleFormat: 'YYYY年 MM月' as string,
  buttonText: {
    today: '今天',
    month: '月视图',
    agendaWeek: '周视图'
  },
  header: {
    left: '',
    center: 'prev, title, next, today',
    right: ''
  }
};

/** 日历配置（computed） */
const calendarOptions = computed<CalendarOptions>(() => {
  // 计算 businessHours
  const room = currentRoom.value;
  let businessHours = undefined;
  if (room && room.openDays && room.beginOpenTime && room.endOpenTime) {
    // openDays: 1,2,3,4,5,6 (周一到周六)，FullCalendar dow: 0=周日,1=周一...
    const openDays = room.openDays.replace('7', '0').split(',');
    businessHours = {
      dow: openDays.map(d => parseInt(d)),
      start: room.beginOpenTime,
      end: room.endOpenTime
    };
  }
  
  return {
    plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
    initialView: calendarView.value === 'month' ? 'dayGridMonth' : 'timeGridWeek',
    headerToolbar: false,
    height: 'auto',
    editable: false,
    selectable: true,
    dayMaxEvents: 5,
    weekends: true,
    events: events.value,
    eventClick: handleCalendarEventClick,
    datesSet: handleCalendarDatesSet,
    locale: 'zh-cn',
    buttonText: {
      today: '今天',
      month: '月视图',
      week: '周视图'
    },
    displayEventTime: true,
    displayEventEnd: true,
    businessHours
  };
});

// ==================== 计算属性 ====================

/** 当前会议室信息 */
const currentRoom = computed(() => {
  return roomList.value.find(r => r.id === currentRoomId.value);
});

// ==================== 方法定义 ====================

/**
 * 加载会议室列表（对应j前端 getMeetingRoomMenu）
 */
async function loadMeetingRoomList() {
  try {
    const res = await fetchMeetingRoomList();
    roomList.value = res;
    
    // 构建菜单
    const companyMap = new Map();
    res.forEach(room => {
      const companyId = room.companyId || room.company?.id;
      const companyName = room.company?.name || '未分组';
      
      if (!companyMap.has(companyId)) {
        companyMap.set(companyId, {
          label: companyName,
          key: companyId || 'default',
          children: []
        });
      }
      companyMap.get(companyId).children.push({
        label: room.name,
        key: room.id
      });
    });
    
    roomMenus.value = [
      { label: '全部会议日程', key: 'all' },
      ...Array.from(companyMap.values())
    ];
    
    // 如果有传入roomId，设置为当前会议室
    if (props.roomId) {
      currentRoomId.value = props.roomId;
      await loadRoomUsage(props.roomId);
    } else if (res.length > 0) {
      currentRoomId.value = res[0].id || null;
      if (currentRoomId.value) {
        await loadRoomUsage(currentRoomId.value);
      }
    }
  } catch (error) {
    console.error('Load room list error:', error);
    message.error('加载会议室列表失败');
  }
}

/**
 * 加载会议室占用情况（对应j前端 getEvents）
 */
async function loadRoomUsage(roomId: string) {
  try {
    const res = await fetchMeetingRoomUsage(roomId);
    events.value = res.map((item: MeetingRoomUsage) => ({
      id: item.id,
      title: item.meeting.title,
      start: item.meeting.beginDate || item.meeting.startTime,
      end: item.meeting.endDate || item.meeting.endTime,
      backgroundColor: '#FF685E',
      color: '#FF685E',
      editable: false
    }));
  } catch (error) {
    console.error('Load room usage error:', error);
    message.error('加载占用情况失败');
  }
}

// ==================== 事件处理 ====================

/**
 * 菜单选择（对应j前端 menuSelect）
 */
async function handleMenuSelect(key: string) {
  if (key === 'all') {
    currentRoomId.value = null;
    events.value = [];
  } else {
    currentRoomId.value = key;
    await loadRoomUsage(key);
  }
  emit('select', key);
}

/**
 * 视图切换（对应j前端 onChangeView）
 */
function handleViewChange(view: 'month' | 'agendaWeek') {
  calendarView.value = view;
  if (calendarRef.value) {
    const api = calendarRef.value.getApi();
    api.changeView(view === 'month' ? 'dayGridMonth' : 'timeGridWeek');
  }
}

/**
 * 日历事件点击处理
 */
function handleCalendarEventClick(info: EventClickArg) {
  const event = info.event;
  message.info(`会议: ${event.title}`);
}

/**
 * 日历日期范围变化处理
 */
function handleCalendarDatesSet(info: DatesSetArg) {
  // 日期范围变化时可以加载新数据
}

/**
 * 跳转到今天
 */
function goToToday() {
  if (calendarRef.value) {
    calendarRef.value.getApi().today();
  }
}

// ==================== 生命周期 ====================

onMounted(async () => {
  await loadMeetingRoomList();
});
</script>

<template>
  <n-layout class="room-occupy-layout" has-sider>
    <!-- 侧边菜单（对应j前端 fa-menu） -->
    <n-layout-sider 
      v-if="showSider"
      bordered
      content-style="padding: 12px;"
      :width="200"
      style="border-radius: 12px"
    >
      <n-menu
        :options="roomMenus"
        :indent="18"
        @update:value="handleMenuSelect"
      />
    </n-layout-sider>
    
    <!-- 日历内容 -->
    <n-layout-content 
      style="background: rgb(var(--container-bg-color)); padding: 16px; border-radius: 12px"
    >
      <!-- 图例和视图切换 -->
      <div class="legend-bar">
        <n-space align="center">
          <n-space align="center">
            <div class="legend-dot unavailable"></div>
            <n-text depth="3">不可用</n-text>
          </n-space>
          <n-space align="center">
            <div class="legend-dot free"></div>
            <n-text depth="3">空闲</n-text>
          </n-space>
          <n-space align="center">
            <div class="legend-dot occupied"></div>
            <n-text depth="3">占用</n-text>
          </n-space>
        </n-space>
        
        <n-radio-group 
          :value="calendarView" 
          button-style="solid"
          @update:value="handleViewChange"
        >
          <n-radio-button value="month">月视图</n-radio-button>
          <n-radio-button value="agendaWeek">周视图</n-radio-button>
        </n-radio-group>
      </div>
      
      <!-- 日历组件 -->
      <div class="calendar-wrapper">
        <!-- FullCalendar日历组件 -->
        <FullCalendar ref="calendarRef" :options="calendarOptions" class="full-calendar" />
      </div>
    </n-layout-content>
  </n-layout>
</template>

<style scoped>
.room-occupy-layout {
  height: 100%;
  background: none;
}

.legend-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.legend-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}

.legend-dot.unavailable {
  background: rgba(235, 237, 239, 1);
}

.legend-dot.free {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgba(210, 212, 219, 1);
}

.legend-dot.occupied {
  background: #FF685E;
}

.calendar-wrapper {
  min-height: 500px;
}

.events-placeholder {
  margin-top: 20px;
  padding: 16px;
  background: #f9f9f9;
  border-radius: 8px;
}

.event-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid #eee;
}

.event-item:last-child {
  border-bottom: none;
}

:deep(.n-layout-sider) {
  background: rgb(var(--container-bg-color));
}

:deep(.n-menu) {
  background: transparent;
}

/* FullCalendar 样式 */
.full-calendar {
  margin-top: 16px;
}

:deep(.fc) {
  font-family: inherit;
}

:deep(.fc-button) {
  background-color: var(--primary-color, #18a058) !important;
  border-color: var(--primary-color, #18a058) !important;
}

:deep(.fc-button:hover) {
  background-color: var(--primary-color-pressed, #166c38) !important;
}

:deep(.fc-day-today) {
  background-color: rgba(24, 160, 88, 0.08) !important;
}
</style>
