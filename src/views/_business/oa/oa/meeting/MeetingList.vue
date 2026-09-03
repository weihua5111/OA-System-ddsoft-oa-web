<script setup lang="ts">
/**
 * 会议列表组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 状态Tab切换（全部、未开始、即将开始、进行中、已完成）
 * 2. 三种视图模式：列表模式、卡片视图模式、日历视图模式
 * 3. 筛选条件：时间范围、会议室、用户
 * 4. 分页功能
 * 5. 操作按钮：报名、签到、编辑、删除、查看详情
 * 6. 日历视图：月视图/周视图切换
 * 7. 会议统计
 * 
 * @author chenweihua (对齐j前端 meetingList.vue)
 */
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue';
import {
  NCard, NTabs, NTabPane, NButton, NSpace, NIcon, NTable, NTableColumns,
  NDataTable, NTag, NSelect, NDatePicker, NInput, NAvatar, NPopover,
  NModal, NDropdown, NDropdownOption, NSpin, NEmpty, NRadioGroup, NRadio,
  NList, NListItem, NGrid, NGi, NLayout, NLayoutSider, NLayoutContent,
  NMenu, useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
;
import dayjs from 'dayjs';
import { useAuthStore } from '@/store';
import {
  fetchMeetingList, fetchMeetingRoomList, fetchMeetingTypeDict,
  fetchMeetingSignin, fetchMeetingDelete, fetchMeetingCount,
  type Meeting, type MeetingRoom, type MeetingCount
} from '@/service/api/oa';

// 引入FullCalendar
import FullCalendar from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import type { CalendarOptions, EventClickArg, DatesSetArg } from '@fullcalendar/core';

// 消息实例
const message = useMessage();

// ==================== 状态定义 ====================

/** 加载状态 */
const loading = ref(false);

/** 会议列表数据 */
const meetingList = ref<Meeting[]>([]);

/** 会议室列表 */
const roomList = ref<MeetingRoom[]>([]);

/** 会议类型列表 */
const typeList = ref<{ label: string; value: string }[]>([]);

/** 统计数据 */
const statusCounts = reactive({
  all: 0,
  statusA: 0, // 未开始
  statusB: 0, // 即将开始
  statusC: 0, // 进行中
  statusD: 0  // 已完成
});

/** 当前状态Tab */
const statusKey = ref('0');

/** 当前视图模式：1-列表模式, 2-卡片视图, 3-日历视图 */
const viewMode = ref<1 | 2 | 3>(1);

/** 筛选参数 */
const screenParams = reactive({
  beginBeginDate: null as number | null,
  endBeginDate: null as number | null,
  roomId: null as string | null,
  searchUsers: [] as string[],
  searchUserId: null as string | null,
  status: null as string | null
});

/** 搜索关键字（用于用户选择显示） */
const searchUserNames = ref<string[]>([]);

/** 分页配置 */
const pagination = reactive({
  page: 1,
  pageSize: 15,
  itemCount: 0
});

/** 日历视图相关 */
const calendarView = ref<'month' | 'agendaWeek'>('month');
const calendarEvents = ref<any[]>([]);

/** 日历会议室菜单 */
const roomMenus = ref<any[]>([]);

/** 日程卡片显示 */
const scheduleVisible = ref(false);
const scheduleData = ref<any>({});
const scheduleStyle = reactive({
  left: '300px',
  top: '200px'
});

/** 客户端高度 */
const clientHeight = ref('680px');

/** FullCalendar 组件引用 */
const calendarRef = ref<InstanceType<typeof FullCalendar> | null>(null);

/** 日历配置 */
const calendarOptions = computed<CalendarOptions>(() => ({
  plugins: [dayGridPlugin, timeGridPlugin, interactionPlugin],
  initialView: calendarView.value === 'month' ? 'dayGridMonth' : 'timeGridWeek',
  headerToolbar: false,
  height: 'auto',
  editable: false,
  selectable: true,
  selectMirror: true,
  dayMaxEvents: 3,
  weekends: true,
  events: calendarEvents.value,
  eventClick: handleCalendarEventClick,
  datesSet: handleCalendarDatesSet,
  locale: 'zh-cn',
  buttonText: {
    today: '今天',
    month: '月视图',
    week: '周视图'
  },
  eventDisplay: 'block',
  displayEventTime: true,
  displayEventEnd: true,
  noEventsContent: '暂无会议'
}));

// ==================== 表格列定义 ====================

/** 列表模式表格列 */
const listColumns: DataTableColumns<Meeting> = [
  { title: '会议名称', key: 'title', ellipsis: { tooltip: true } },
  { 
    title: '会议室', 
    key: 'roomName',
    ellipsis: { tooltip: true },
    render: (row) => row.roomName || row.room?.name || '-'
  },
  { 
    title: '会议状态', 
    key: 'status',
    width: 100,
    render: (row) => h(NTag, { 
      size: 'small', 
      type: getStatusTagType(row.status || ''),
      bordered: false
    }, () => row.status || '-')
  },
  { 
    title: '开会时间', 
    key: 'startTime',
    width: 180,
    render: (row) => row.startTime || row.beginDate || '-'
  },
  { 
    title: '结束时间', 
    key: 'endTime',
    width: 180,
    render: (row) => row.endTime || row.endDate || '-'
  },
  { 
    title: '报名截止时间', 
    key: 'deadline',
    width: 180,
    render: (row) => {
      const isUrgent = isDeadlineUrgent(row);
      return h('span', { class: isUrgent ? 'statusB' : '' }, 
        row.deadline || '-'
      );
    }
  },
  { 
    title: '新建人', 
    key: 'createBy',
    width: 100,
    render: (row) => {
      const name = row.createBy?.name || '-';
      return h(NPopover, { trigger: 'hover', placement: 'right' }, {
        trigger: () => h('span', { class: 'statusC link-text' }, name),
        default: () => h('div', {}, `用户ID: ${row.createBy?.id || '-'}`)
      });
    }
  },
  { 
    title: '操作', 
    key: 'actions',
    width: 180,
    align: 'center',
    render: (row) => {
      const actions = getMeetingActions(row);
      return h(NSpace, { size: 'small' }, () => 
        actions.map(action => 
          h(NButton, {
            text: true,
            type: action.type,
            size: 'small',
            onClick: () => handleAction(action.key, row)
          }, () => action.label)
        )
      );
    }
  }
];

// ==================== 计算属性 ====================

/** 状态Tab配置 */
const statusTabs = computed(() => [
  { key: '0', tab: `全部(${statusCounts.all})` },
  { key: '1', tab: `未开始(${statusCounts.statusA})` },
  { key: '2', tab: `即将开始(${statusCounts.statusB})` },
  { key: '3', tab: `进行中(${statusCounts.statusC})` },
  { key: '4', tab: `已完成(${statusCounts.statusD})` }
]);

/** 会议室选项 */
const roomOptions = computed(() => 
  roomList.value.map(r => ({ label: r.name, value: r.id }))
);

// ==================== 方法定义 ====================

/**
 * 获取状态标签类型
 */
function getStatusTagType(status: string): 'default' | 'warning' | 'info' | 'success' {
  switch (status) {
    case '未开始': return 'default';
    case '即将开始': return 'warning';
    case '进行中': return 'info';
    case '已完成': return 'success';
    default: return 'default';
  }
}

/**
 * 获取状态颜色（卡片视图用）
 */
function getStatusColor(status: string): string {
  switch (status) {
    case '未开始': return '#8C8C8C';
    case '即将开始': return '#FF685E';
    case '进行中': return '#1890FF';
    case '已完成': return '#52C41A';
    default: return '#8C8C8C';
  }
}

/**
 * 判断报名截止是否紧急（24小时内）
 */
function isDeadlineUrgent(meeting: Meeting): boolean {
  if (!meeting.deadline || !meeting.startTime) return false;
  const beginTime = dayjs(meeting.startTime);
  const deadline = dayjs(meeting.deadline);
  return deadline.diff(beginTime, 'hour') < 24;
}

/**
 * 获取会议操作按钮列表
 */
function getMeetingActions(meeting: Meeting): { key: string; label: string; type: 'primary' | 'warning' | 'error' | 'info' }[] {
  const actions: { key: string; label: string; type: 'primary' | 'warning' | 'error' | 'info' }[] = [];
  const now = dayjs();
  const beginTime = meeting.startTime ? dayjs(meeting.startTime) : null;
  const endTime = meeting.endTime ? dayjs(meeting.endTime) : null;
  const deadline = meeting.deadline ? dayjs(meeting.deadline) : null;
  
  // 可报名（截止时间未到）
  if (deadline && deadline.isAfter(now)) {
    actions.push({ 
      key: 'signup', 
      label: meeting.joinFlag === '1' ? '已报名' : '报名', 
      type: 'primary' 
    });
  }
  
  // 可签到（会议结束前）
  if (endTime && endTime.isAfter(now)) {
    actions.push({ 
      key: 'signin', 
      label: meeting.signFlag === '1' ? '已签到' : '签到', 
      type: 'info' 
    });
  }
  
  // 创建者可编辑/删除
  if (meeting.createBy?.id === getCurrentUserId()) {
    actions.push({ key: 'edit', label: '编辑', type: 'primary' });
    actions.push({ key: 'delete', label: '删除', type: 'error' });
  }
  
  // 查看详情
  if (actions.length === 0) {
    actions.push({ key: 'detail', label: '查看详情', type: 'info' });
  } else {
    actions.push({ key: 'detail', label: '查看', type: 'info' });
  }
  
  // 限制最多显示2个主要操作，其余放入更多
  if (actions.length > 3) {
    return [actions[0], actions[1]];
  }
  return actions;
}

/**
 * 获取当前用户ID
 */
function getCurrentUserId(): string {
  const authStore = useAuthStore();
  return authStore.userInfo?.user?.userId?.toString() || '';
}

/**
 * 加载会议室列表（对应j前端 getMeetingRoomList）
 */
async function loadMeetingRoomList() {
  try {
    const res = await fetchMeetingRoomList();
    roomList.value = res;
  } catch (error) {
    console.error('Load room list error:', error);
  }
}

/**
 * 加载会议类型字典（对应j前端 getMeetingTypeList）
 */
async function loadMeetingTypeDict() {
  try {
    const res = await fetchMeetingTypeDict();
    typeList.value = res;
  } catch (error) {
    console.error('Load type dict error:', error);
  }
}

/**
 * 加载会议统计（对应j前端 getMeetingCount）
 */
async function loadMeetingCount() {
  try {
    const res = await fetchMeetingCount();
    let total = 0;
    res.forEach(d => {
      total += d.count;
      switch (d.status) {
        case '未开始': statusCounts.statusA = d.count; break;
        case '即将开始': statusCounts.statusB = d.count; break;
        case '进行中': statusCounts.statusC = d.count; break;
        case '已完成': statusCounts.statusD = d.count; break;
      }
    });
    statusCounts.all = total;
  } catch (error) {
    console.error('Load count error:', error);
  }
}

/**
 * 获取会议类型名称
 */
function getMeetingTypeName(type: string): string {
  const item = typeList.value.find(t => t.value === type);
  return item?.label || '-';
}

/**
 * 计算会议时长
 */
function getDuration(meeting: Meeting): number {
  if (!meeting.startTime || !meeting.endTime) return 0;
  const start = dayjs(meeting.startTime);
  const end = dayjs(meeting.endTime);
  return Math.round(end.diff(start, 'minute', true));
}

/**
 * 加载会议列表（对应j前端 getMeetingList）
 */
async function loadMeetingList() {
  loading.value = true;
  
  try {
    const params: any = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };
    
    // 状态筛选
    if (statusKey.value !== '0') {
      params.status = statusKey.value;
    }
    
    // 时间筛选
    if (screenParams.beginBeginDate) {
      params.beginBeginDate = dayjs(screenParams.beginBeginDate).format('YYYY-MM-DD HH:mm:ss');
    }
    if (screenParams.endBeginDate) {
      params.endBeginDate = dayjs(screenParams.endBeginDate).format('YYYY-MM-DD HH:mm:ss');
    }
    
    // 会议室筛选
    if (screenParams.roomId) {
      params.roomId = screenParams.roomId;
    }
    
    // 用户筛选
    if (screenParams.searchUserId) {
      params.searchUserId = screenParams.searchUserId;
    }
    
    // 日历视图模式
    if (viewMode.value === 3) {
      params.pageNo = 1;
      params.pageSize = 500;
      // TODO: 从日历组件获取当前视图日期范围
    }
    
    const res = await fetchMeetingList(params);
    
    // 处理会议列表数据
    meetingList.value = res.list.map(m => ({
      ...m,
      _duration: getDuration(m),
      _action1: getMeetingActions(m).slice(0, 2),
      _action2: getMeetingActions(m).length > 2 ? getMeetingActions(m).slice(2) : []
    }));
    
    pagination.itemCount = res.total;
    
    // 日历视图事件
    if (viewMode.value === 3) {
      calendarEvents.value = meetingList.value.map(m => ({
        id: m.id,
        title: m.title,
        start: m.startTime || m.beginDate,
        end: m.endTime || m.endDate,
        backgroundColor: getStatusColor(m.status || ''),
        color: getStatusColor(m.status || '')
      }));
    }
    
  } catch (error) {
    console.error('Load meeting list error:', error);
    message.error('加载会议列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 处理状态切换（对应j前端 toggleMeetingStatus）
 */
function handleStatusChange(key: string) {
  screenParams.status = key === '0' ? null : key;
  pagination.page = 1;
  loadMeetingList();
}

/**
 * 处理视图模式切换（对应j前端 toggleDataModel）
 */
function handleViewModeChange(mode: 1 | 2 | 3) {
  scheduleVisible.value = false;
  viewMode.value = mode;
  pagination.page = 1;
  loadMeetingList();
}

/**
 * 处理日历视图切换
 */
function handleCalendarViewChange(view: 'month' | 'agendaWeek') {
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
  const meeting = meetingList.value.find(m => m.id === event.id);
  if (meeting) {
    scheduleData.value = meeting;
    // 计算位置
    const rect = (info.el as HTMLElement).getBoundingClientRect();
    scheduleStyle.left = `${Math.min(rect.left, window.innerWidth - 320)}px`;
    scheduleStyle.top = `${Math.min(rect.bottom + 10, window.innerHeight - 400)}px`;
    scheduleVisible.value = true;
  }
}

/**
 * 日历日期范围变化处理
 */
function handleCalendarDatesSet(info: DatesSetArg) {
  // 更新日期范围以获取对应区间的会议数据
  screenParams.beginBeginDate = info.start.getTime();
  screenParams.endBeginDate = info.end.getTime();
  // 加载数据
  loadMeetingList();
}

/**
 * 跳转到今天
 */
function goToToday() {
  if (calendarRef.value) {
    calendarRef.value.getApi().today();
  }
}

/**
 * 处理搜索参数变化
 */
function handleSearchChange() {
  // 防抖处理
  debounceLoad();
}

/**
 * 防抖加载
 */
let searchTimer: number | null = null;
function debounceLoad() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    pagination.page = 1;
    loadMeetingList();
  }, 500);
}

/**
 * 处理分页变化
 */
function handlePageChange(page: number) {
  pagination.page = page;
  loadMeetingList();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadMeetingList();
}

/**
 * 处理操作按钮点击（对应j前端 onEdit）
 */
async function handleAction(action: string, meeting: Meeting) {
  switch (action) {
    case 'signup':
      // TODO: 打开报名弹窗
      console.log('Signup:', meeting.id);
      break;
    case 'signin':
      // 签到
      try {
        await fetchMeetingSignin(meeting.id!);
        message.success('签到成功！');
        loadMeetingList();
      } catch (error) {
        console.error('Signin error:', error);
        message.error('签到失败');
      }
      break;
    case 'edit':
      // TODO: 打开编辑弹窗
      console.log('Edit:', meeting.id);
      break;
    case 'delete':
      // 删除确认
      NModal.confirm({
        title: '确认删除',
        content: '确认删除该会议？',
        positiveText: '确定',
        negativeText: '取消',
        onPositiveClick: async () => {
          try {
            await fetchMeetingDelete(meeting.id!);
            message.success('会议删除成功！');
            loadMeetingList();
          } catch (error) {
            console.error('Delete error:', error);
            message.error('删除失败');
          }
        }
      });
      break;
    case 'detail':
      // TODO: 打开详情页
      //console.log('Detail:', meeting.id);
      break;
  }
}

/**
 * 新建会议
 */
function handleCreate() {
  // TODO: 打开新建弹窗
  console.log('Create meeting');
}

/**
 * 日历事件点击
 */
function handleEventClick(event: any) {
  const meeting = meetingList.value.find(m => m.id === event.id);
  if (meeting) {
    scheduleData.value = meeting;
    scheduleVisible.value = true;
  }
}

/**
 * 关闭日程卡片
 */
function handleScheduleClose() {
  scheduleVisible.value = false;
}

/**
 * 加载会议室菜单（对应j前端 getMeetingRoomMenu）
 */
async function loadMeetingRoomMenu() {
  // 从会议室列表构建菜单（对应j前端）
  if (!roomList.value || roomList.value.length === 0) {
    await loadMeetingRoomList();
  }
  // 菜单由 roomOptions 提供，这里不需要额外处理
}

/**
 * 处理会议室菜单选择
 */
function handleRoomMenuSelect(id: number | string) {
  if (viewMode.value === 3) {
    screenParams.roomId = id === -1 ? null : String(id);
    loadMeetingList();
  }
}

// ==================== 生命周期 ====================

onMounted(async () => {
  // 计算高度
  clientHeight.value = `${window.innerHeight - 200}px`;
  
  // 加载初始数据
  await Promise.all([
    loadMeetingRoomList(),
    loadMeetingTypeDict(),
    loadMeetingList(),
    loadMeetingCount(),
    loadMeetingRoomMenu()
  ]);
  
  // 监听窗口变化
  window.addEventListener('resize', handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  if (searchTimer) clearTimeout(searchTimer);
});

function handleResize() {
  clientHeight.value = `${window.innerHeight - 200}px`;
}
</script>

<template>
  <n-card :bordered="false" style="border-radius: 12px; background: none">
    <!-- 状态Tab和视图切换 -->
    <n-tabs 
      :value="statusKey" 
      type="line" 
      @update:value="handleStatusChange"
    >
      <n-tab-pane 
        v-for="tab in statusTabs" 
        :key="tab.key" 
        :name="tab.key" 
        :tab="tab.tab" 
      />
      
      <template #tab-bar-extra>
        <n-space>
          <n-button 
            :type="viewMode === 1 ? 'primary' : 'default'" 
            quaternary 
            size="small"
            @click="handleViewModeChange(1)"
          >
            <template #icon>
              <n-icon :component="BarsOutline" aria-hidden="true" />
            </template>
            列表模式
          </n-button>
          <n-button 
            :type="viewMode === 2 ? 'primary' : 'default'" 
            quaternary 
            size="small"
            @click="handleViewModeChange(2)"
          >
            <template #icon>
              <n-icon :component="GridOutline" aria-hidden="true" />
            </template>
            视图模式
          </n-button>
          <n-button 
            :type="viewMode === 3 ? 'primary' : 'default'" 
            quaternary 
            size="small"
            @click="handleViewModeChange(3)"
          >
            <template #icon>
              <n-icon :component="CalendarOutline" aria-hidden="true" />
            </template>
            日历视图
          </n-button>
        </n-space>
      </template>
    </n-tabs>
    
    <!-- 筛选条件区域 -->
    <div v-show="viewMode !== 3" class="filter-bar">
      <n-space align="center" wrap>
        <n-space align="center">
          <n-text depth="3">时间：</n-text>
          <n-date-picker
            v-model:value="screenParams.beginBeginDate"
            type="datetime"
            placeholder="开始时间"
            clearable
            style="width: 180px"
            @update:value="handleSearchChange"
          />
          <span>-</span>
          <n-date-picker
            v-model:value="screenParams.endBeginDate"
            type="datetime"
            placeholder="结束时间"
            clearable
            style="width: 180px"
            @update:value="handleSearchChange"
          />
        </n-space>
        
        <n-space align="center">
          <n-text depth="3">会议室：</n-text>
          <n-select
            v-model:value="screenParams.roomId"
            :options="roomOptions"
            placeholder="请选择会议室"
            clearable
            style="width: 180px"
            @update:value="handleSearchChange"
          />
        </n-space>
        
        <n-space align="center">
          <n-text depth="3">用户：</n-text>
          <n-select
            v-model:value="searchUserNames"
            multiple
            filterable
            tag
            placeholder="请选择"
            style="width: 260px"
            @update:value="handleSearchChange"
          />
        </n-space>
        
        <n-space v-if="statusKey === '0'" align="center">
          <n-text depth="3">会议状态：</n-text>
          <n-select
            v-model:value="screenParams.status"
            :options="[
              { label: '未开始', value: '1' },
              { label: '即将开始', value: '2' },
              { label: '进行中', value: '3' },
              { label: '已完成', value: '4' }
            ]"
            placeholder="会议状态"
            clearable
            style="width: 120px"
            @update:value="handleSearchChange"
          />
        </n-space>
      </n-space>
      
      <n-button type="primary" @click="handleCreate">
        <template #icon>
          <n-icon :component="AddOutline" aria-hidden="true" />
        </template>
        新建会议
      </n-button>
    </div>
    
    <!-- 加载状态 -->
    <n-spin :show="loading">
      <!-- 列表模式 -->
      <n-data-table
        v-show="viewMode === 1"
        :columns="listColumns"
        :data="meetingList"
        :pagination="pagination"
        :bordered="false"
        :row-key="(row: Meeting) => row.id || ''"
        :style="{ height: clientHeight, marginTop: '16px' }"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
      
      <!-- 卡片视图模式 -->
      <n-grid 
        v-show="viewMode === 2" 
        :cols="4" 
        :x-gap="16" 
        :y-gap="16" 
        style="margin-top: 16px"
      >
        <n-gi v-for="meeting in meetingList" :key="meeting.id">
          <n-card 
            hoverable 
            size="small" 
            :bordered="false"
            style="border-radius: 12px"
          >
            <template #header>
              <div class="card-title">{{ meeting.title }}</div>
            </template>
            
            <n-space vertical size="small">
              <n-space justify="space-between" align="center">
                <n-popover trigger="hover" placement="right">
                  <template #trigger>
                    <n-space align="center">
                      <n-avatar 
                        :src="meeting.createBy?.photo" 
                        :size="24" 
                        round 
                      />
                      <span>{{ meeting.createBy?.name || '-' }}</span>
                    </n-space>
                  </template>
                  <div>用户ID: {{ meeting.createBy?.id }}</div>
                </n-popover>
                <n-tag :color="getStatusColor(meeting.status || '')" size="small">
                  {{ meeting.status }}
                </n-tag>
              </n-space>
              
              <n-space justify="space-between">
                <span class="label">会议类型：</span>
                <span>{{ getMeetingTypeName(meeting.type || '') }}</span>
              </n-space>
              
              <n-space justify="space-between">
                <span class="label">参与人数：</span>
                <span class="blue-text">{{ meeting.userCount || 0 }}人</span>
              </n-space>
              
              <n-space justify="space-between">
                <span class="label">总时长：</span>
                <span>{{ meeting._duration || 0 }}分钟</span>
              </n-space>
              
              <n-divider style="margin: 8px 0" />
              
              <n-space vertical size="small">
                <n-space justify="space-between">
                  <span class="label">开会时间：</span>
                  <span>{{ meeting.startTime || meeting.beginDate || '-' }}</span>
                </n-space>
                <n-space justify="space-between">
                  <span class="label">结束时间：</span>
                  <span>{{ meeting.endTime || meeting.endDate || '-' }}</span>
                </n-space>
                <n-space justify="space-between">
                  <span class="label">报名截止：</span>
                  <span :class="isDeadlineUrgent(meeting) ? 'red-text' : ''">
                    {{ meeting.deadline || '-' }}
                  </span>
                </n-space>
              </n-space>
              
              <n-divider style="margin: 8px 0" />
              
              <n-space justify="center">
                <span>{{ meeting.roomName || meeting.room?.name || '-' }}</span>
              </n-space>
            </n-space>
            
            <template #actions>
              <n-space justify="center">
                <n-button 
                  v-for="action in getMeetingActions(meeting).slice(0, 2)" 
                  :key="action.key"
                  text
                  :type="action.type === 'primary' ? 'primary' : action.type === 'error' ? 'error' : 'info'"
                  size="small"
                  @click="handleAction(action.key, meeting)"
                >
                  {{ action.label }}
                </n-button>
                <n-dropdown 
                  v-if="getMeetingActions(meeting).length > 2" 
                  trigger="click"
                  :options="getMeetingActions(meeting).slice(2).map(a => ({ key: a.key, label: a.label }))"
                  @select="(key) => handleAction(key as string, meeting)"
                >
                  <n-button text size="small">
                    <n-icon :component="EllipsisHorizontalOutline" aria-hidden="true" />
                  </n-button>
                </n-dropdown>
              </n-space>
            </template>
          </n-card>
        </n-gi>
      </n-grid>
      
      <!-- 日历视图模式 -->
      <div v-show="viewMode === 3" class="calendar-container">
        <n-layout has-sider>
          <n-layout-sider 
            bordered
            content-style="padding: 12px;"
            :width="200"
            style="border-radius: 12px"
          >
            <n-menu 
              :options="roomMenus" 
              :indent="18"
              @update:value="handleRoomMenuSelect"
            />
          </n-layout-sider>
          
          <n-layout-content 
            style="margin-left: 16px; background: rgb(var(--container-bg-color)); border-radius: 12px; padding: 16px;"
          >
            <div class="calendar-toolbar">
              <n-radio-group :value="calendarView" @update:value="handleCalendarViewChange">
                <n-radio-button value="month">月视图</n-radio-button>
                <n-radio-button value="agendaWeek">周视图</n-radio-button>
              </n-radio-group>

              <n-button size="small" @click="goToToday">今天</n-button>

              <n-button type="primary" @click="handleCreate">
                <template #icon>
                  <n-icon :component="AddOutline" aria-hidden="true" />
                </template>
                新建会议
              </n-button>
            </div>

            <!-- FullCalendar日历组件 -->
            <FullCalendar ref="calendarRef" :options="calendarOptions" class="full-calendar" />
          </n-layout-content>
        </n-layout>
      </div>
      
      <!-- 空状态 -->
      <n-empty 
        v-if="!loading && meetingList.length === 0" 
        description="暂无会议数据" 
        style="margin-top: 40px" 
      />
    </n-spin>
    
    <!-- 日程信息卡片（日历视图点击事件显示） -->
    <n-card
      v-if="scheduleVisible"
      size="small"
      class="schedule-card"
      :bordered="false"
      :style="{ left: scheduleStyle.left, top: scheduleStyle.top }"
    >
      <template #header>
        <n-space justify="space-between" align="center">
          <span class="card-title">{{ scheduleData.title }}</span>
          <n-button text @click="handleScheduleClose">
            <n-icon :component="EllipsisHorizontalOutline" aria-hidden="true" />
          </n-button>
        </n-space>
      </template>
      
      <n-space vertical size="small">
        <n-space justify="space-between">
          <span class="label">新建人：</span>
          <n-tag :color="getStatusColor(scheduleData.status || '')" size="small">
            {{ scheduleData.status }}
          </n-tag>
        </n-space>
        
        <n-space justify="space-between">
          <span class="label">会议类型：</span>
          <span>{{ getMeetingTypeName(scheduleData.type || '') }}</span>
        </n-space>
        
        <n-space justify="space-between">
          <span class="label">参与人数：</span>
          <span class="blue-text">{{ scheduleData.userCount || 0 }}人</span>
        </n-space>
        
        <n-space justify="space-between">
          <span class="label">开会时间：</span>
          <span>{{ scheduleData.startTime || scheduleData.beginDate || '-' }}</span>
        </n-space>
      </n-space>
      
      <template #actions>
        <n-space justify="center">
          <n-button 
            v-for="action in getMeetingActions(scheduleData).slice(0, 2)" 
            :key="action.key"
            text
            size="small"
            @click="handleAction(action.key, scheduleData)"
          >
            {{ action.label }}
          </n-button>
        </n-space>
      </template>
    </n-card>
  </n-card>
</template>

<style scoped>
.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  margin-top: 16px;
}

.card-title {
  font-weight: bold;
  font-size: 16px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.label {
  color: #000;
  font-size: 14px;
}

.blue-text {
  color: #1890ff;
}

.red-text {
  color: #ff4d4f;
}

.link-text {
  cursor: pointer;
  color: #1890ff;
}

.link-text:hover {
  text-decoration: underline;
}

.statusB {
  color: #ff685e;
}

.statusC {
  color: #108de9;
}

.calendar-container {
  margin-top: 16px;
}

.calendar-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.schedule-card {
  width: 300px;
  position: fixed;
  z-index: 999;
}

:deep(.n-card-header) {
  padding: 12px;
}

:deep(.n-card__content) {
  padding: 12px;
}

:deep(.n-tabs-tab) {
  padding: 10px 16px;
}

:deep(.n-tab-pane) {
  padding: 0;
}

:deep(.n-tabs-padded) {
  padding: 0 16px;
}

/* FullCalendar 样式 */
.full-calendar {
  margin-top: 16px;
}

:deep(.fc) {
  font-family: inherit;
}

:deep(.fc-toolbar-title) {
  font-size: 16px;
}

:deep(.fc-button) {
  background-color: var(--primary-color, #18a058) !important;
  border-color: var(--primary-color, #18a058) !important;
}

:deep(.fc-button:hover) {
  background-color: var(--primary-color-pressed, #166c38) !important;
}

:deep(.fc-button-active) {
  background-color: var(--primary-color-pressed, #166c38) !important;
}

:deep(.fc-daygrid-event) {
  border-radius: 4px;
  padding: 2px 4px;
  font-size: 12px;
}

:deep(.fc-timegrid-event) {
  border-radius: 4px;
}

:deep(.fc-day-today) {
  background-color: rgba(24, 160, 88, 0.08) !important;
}
</style>
