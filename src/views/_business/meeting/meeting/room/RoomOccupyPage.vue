<script setup lang="tsx">
/**
 * 会议室占用查询日历视图页面
 *
 * 以日历形式展示会议室的占用情况
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import {
  NButton,
  NCalendar,
  NCard,
  NIcon,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NMenu,
  NSpace,
  useMessage
} from 'naive-ui';
import type { CalendarEvent, MeetingRoom } from '../types';
import { fetchMeetingRoomList, fetchMeetingRoomUsageList } from '../api';

const route = useRoute();
const message = useMessage();

/** 会议室ID */
const roomId = computed(() => route.query.id as string | undefined);

/** 是否显示侧边栏 */
const showSider = computed(() => route.query.showSider !== '0');

/** 会议室列表 */
const roomList = ref<MeetingRoom[]>([]);

/** 当前选中的会议室ID */
const currentRoomId = ref<string | null>(null);

/** 日历事件列表 */
const events = ref<CalendarEvent[]>([]);

/** 日历值 */
const calendarValue = ref(Date.now());

/** 当前视图 */
const currentView = ref<'month' | 'week'>('month');

/** 会议室菜单 */
const roomMenus = computed(() => {
  return roomList.value.map(room => ({
    key: room.id,
    label: room.name
  }));
});

/** 日历配置 */
const calendarEvents = computed(() => {
  if (!currentRoomId.value) return [];
  return events.value;
});

/** 获取会议室菜单 */
const menuOptions = computed(() => {
  const options = roomList.value.map(room => ({
    key: room.id,
    label: room.name
  }));
  return [{ key: '-1', label: '全部会议日程' }, ...options];
});

/** 加载会议室列表 */
async function loadMeetingRoomList() {
  try {
    const res = await fetchMeetingRoomList();
    if (res?.data !== null && res?.data !== undefined) {
      roomList.value = res.data.records ?? [];
      // 如果有roomId参数，设置当前会议室
      if (roomId.value) {
        currentRoomId.value = roomId.value;
      } else if (roomList.value.length > 0) {
        currentRoomId.value = roomList.value[0].id;
      }
    }
  } catch (error) {
    console.error('加载会议室列表失败:', error);
  }
}

/** 加载会议室占用事件 */
async function loadRoomEvents(roomId: string) {
  try {
    const res = await fetchMeetingRoomUsageList({ roomId });
    if (res?.data !== null && res?.data !== undefined) {
      // 后端返回占用投影：{ id, name(会议标题), address("开始 ~ 结束") }
      events.value = (res.data || []).map(item => {
        const [begin = '', finish = ''] = (item.address || '').split(' ~ ');
        return {
          id: item.id,
          title: item.name || '',
          start: begin,
          end: finish,
          backgroundColor: '#FF685E'
        };
      });
    }
  } catch (error) {
    console.error('加载会议室占用数据失败:', error);
    message.error('加载占用数据失败');
  }
}

/** 菜单选择 */
function handleMenuSelect(key: string) {
  if (key === '-1') {
    currentRoomId.value = null;
  } else {
    currentRoomId.value = key;
  }
  if (currentRoomId.value) {
    loadRoomEvents(currentRoomId.value);
  }
}

/** 日期单元格渲染 */
function dateCellRender(date: Date) {
  const dateStr = formatDate(date);
  const dayEvents = calendarEvents.value.filter(event => {
    const start = event.start?.split(' ')[0] || '';
    const end = event.end?.split(' ')[0] || '';
    return dateStr >= start && dateStr <= end;
  });

  if (dayEvents.length === 0) return null;

  return dayEvents.slice(0, 3).map(meeting => ({
    key: meeting.id,
    virtual: true,
    props: {
      type: 'success' as const,
      size: 'small' as const
    },
    default: () => (
      <div
        style={{
          padding: '2px 4px',
          fontSize: '12px',
          cursor: 'pointer',
          backgroundColor: '#FF685E',
          color: '#fff',
          borderRadius: '4px',
          marginBottom: '2px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }}
        onClick={(e: MouseEvent) => {
          e.stopPropagation();
          message.info(`会议: ${meeting.title}`);
        }}
      >
        {meeting.title}
      </div>
    )
  }));
}

/** 格式化日期 */
function formatDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** 切换视图 */
function toggleView(view: 'month' | 'week') {
  currentView.value = view;
}

/** 跳转到今天 */
function goToToday() {
  calendarValue.value = Date.now();
}

onMounted(async () => {
  await loadMeetingRoomList();
  if (currentRoomId.value) {
    loadRoomEvents(currentRoomId.value);
  }
});
</script>

<template>
  <div class="room-occupy-page">
    <NLayout style="height: calc(100vh - 120px)">
      <!-- 侧边栏 -->
      <NLayoutSider
        v-if="showSider"
        width="200"
        :collapsed-width="64"
        collapse-mode="width"
        bordered
        style="background: rgb(var(--container-bg-color)); border-radius: 8px; margin-right: 16px"
      >
        <NMenu
          :collapsed-width="64"
          :collapsed-icon-size="22"
          :options="menuOptions"
          :default-value="currentRoomId || '-1'"
          @update:value="handleMenuSelect"
        />
      </NLayoutSider>

      <!-- 日历内容 -->
      <NLayoutContent style="background: rgb(var(--container-bg-color)); border-radius: 8px; padding: 16px">
        <!-- 图例和视图切换 -->
        <div class="calendar-toolbar">
          <NSpace>
            <span class="legend-item">
              <span class="legend-dot unavailable"></span>
              不可用
            </span>
            <span class="legend-item">
              <span class="legend-dot free"></span>
              空闲
            </span>
            <span class="legend-item">
              <span class="legend-dot occupied"></span>
              占用
            </span>
          </NSpace>

          <NSpace>
            <NButton :type="currentView === 'month' ? 'primary' : 'default'" size="small" @click="toggleView('month')">
              月视图
            </NButton>
            <NButton :type="currentView === 'week' ? 'primary' : 'default'" size="small" @click="toggleView('week')">
              周视图
            </NButton>
            <NButton size="small" @click="goToToday">今天</NButton>
          </NSpace>
        </div>

        <!-- 日历 -->
        <NCalendar
          v-model:value="calendarValue"
          :is-date-disabled="() => false"
          :render-slot="dateCellRender"
          :mode="currentView"
          class="calendar-component"
        />
      </NLayoutContent>
    </NLayout>
  </div>
</template>

<style scoped lang="scss">
.room-occupy-page {
  padding: 16px;
  min-height: 100%;
}

.calendar-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}

.legend-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;

  &.unavailable {
    background: #ebeef3;
  }

  &.free {
    background: rgb(var(--container-bg-color));
    border: 1px solid #d2d4d9;
  }

  &.occupied {
    background: #ff685e;
  }
}

.calendar-component {
  height: calc(100% - 60px);
}
</style>
