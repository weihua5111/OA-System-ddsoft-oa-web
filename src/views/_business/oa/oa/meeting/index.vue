<script setup lang="ts">
/**
 * 会议管理主页面
 * 支持三种视图模式：列表模式、卡片视图、日历视图
 * 
 * 功能：
 * 1. 会议列表展示（三种视图模式切换）
 * 2. 会议状态筛选（全部/未开始/进行中/已完成）
 * 3. 会议搜索（关键词、会议室、时间范围）
 * 4. 新建/编辑/取消/删除会议
 * 5. 会议详情查看
 * 6. 会议报名/签到
 * 
 * @author chenweihua
 * @version 1.0.0
 */
import { ref, computed, onMounted, onUnmounted, h, reactive } from 'vue';
import { 
  NCard, NButton, NDataTable, NSpace, NTag, NInput, NSelect, NDatePicker, 
  NModal, NForm, NFormItem, NInputNumber, NSwitch, NEmpty, NSpin, NIcon,
  NGrid, NGi, NPopover, NAvatar, NText, NDivider, NList, NListItem,
  NRadio, NRadioGroup, NCheckboxGroup, NCheckbox, NTabs, NTabPane,
  NDrawer, NDescriptions, NDescriptionsItem, NImage, NImageGroup,
  NScrollbar, NBadge, NProgress, NStatistic, NAlert, NCalendar,
  useMessage, useDialog, useLoadingBar
} from 'naive-ui';
import type { 
  DataTableColumns, FormRules, FormItemRule,
  SelectOption, DatePickerType 
} from 'naive-ui';
;
import dayjs from 'dayjs';
import isSameOrBefore from 'dayjs/plugin/isSameOrBefore';
import isSameOrAfter from 'dayjs/plugin/isSameOrAfter';
import 'dayjs/locale/zh-cn';

// 扩展dayjs
dayjs.extend(isSameOrBefore);
dayjs.extend(isSameOrAfter);
dayjs.locale('zh-cn');

// 引入API和类型
import {
  fetchMeetingList, fetchMeetingDetail, fetchMeetingRoomList,
  fetchMeetingCreate, fetchMeetingUpdate, fetchMeetingCancel,
  fetchMeetingDelete, fetchMeetingCount, fetchMeetingSignin,
  fetchMeetingTypeDict,
  type Meeting, type MeetingRoom, type MeetingStatus,
  type MeetingQuery, type MeetingCreateDTO,
  MEETING_STATUS_OPTIONS, MEETING_STATUS_MAP
} from '@/service/api/oa';

// 引入子组件
import MeetingAdd from './MeetingAdd.vue';
import MeetingDetails from './MeetingDetails.vue';
import MeetingSignup from './MeetingSignup.vue';
import MeetingMinutes from './MeetingMinutes.vue';
import MeetingMinutesDetails from './MeetingMinutesDetails.vue';
import MeetingShare from './MeetingShare.vue';
import MeetingLog from './MeetingLog.vue';
import MeetingRoomOccupy from './MeetingRoomOccupy.vue';
import MeetingRoomInfo from './MeetingRoomInfo.vue';

// 消息实例
const message = useMessage();
const dialog = useDialog();
const loadingBar = useLoadingBar();

// ==================== 状态定义 ====================

/** 加载状态 */
const loading = ref(false);

/** 会议列表数据 */
const meetingList = ref<Meeting[]>([]);

/** 会议室列表 */
const roomList = ref<MeetingRoom[]>([]);

/** 会议类型字典 */
const typeList = ref<SelectOption[]>([]);

/** 分页信息 */
const pagination = reactive({
  page: 1,
  pageSize: 15,
  itemCount: 0
});

/** 统计信息 */
const stats = reactive({
  all: 0,
  scheduled: 0,
  inProgress: 0,
  completed: 0
});

/** 当前视图模式：list | card | calendar */
const viewMode = ref<'list' | 'card' | 'calendar'>('list');

/** 日历视图当前日期 */
const calendarDate = ref(Date.now());

/** 日历视图选择的日期 */
const calendarSelectedDate = ref<number[]>([]);

/** 日历视图中当前可见的会议 */
const calendarMeetings = computed(() => {
  if (!calendarSelectedDate.value || calendarSelectedDate.value.length !== 2) {
    return meetingList.value;
  }
  const [start, end] = calendarSelectedDate.value;
  return meetingList.value.filter(m => {
    const meetingStart = dayjs(m.startTime);
    return meetingStart.isSameOrAfter(dayjs(start), 'day') && 
           meetingStart.isSameOrBefore(dayjs(end), 'day');
  });
});

/** 搜索参数 */
const searchParams = reactive<{
  keyword: string;
  status: MeetingStatus | '';
  roomId: string | null;
  beginDate: number | null;
  endDate: number | null;
}>({
  keyword: '',
  status: '',
  roomId: null,
  beginDate: null,
  endDate: null
});

/** 定时器（防抖） */
let searchTimer: ReturnType<typeof setTimeout> | null = null;

/** 新建会议弹窗 */
const showAddModal = ref(false);

/** 编辑的会议ID */
const editingMeetingId = ref<string | null>(null);

/** 会议详情弹窗 */
const showDetailModal = ref(false);

/** 当前查看的会议详情 */
const currentMeeting = ref<Meeting | null>(null);

/** 会议报名弹窗 */
const showSignupModal = ref(false);

/** 会议纪要弹窗 */
const showMinutesModal = ref(false);

/** 会议纪要详情弹窗 */
const showMinutesDetailModal = ref(false);

/** 会议分享弹窗 */
const showShareModal = ref(false);

/** 会议日志抽屉 */
const showLogDrawer = ref(false);

/** 会议室占用查询弹窗 */
const showRoomOccupyModal = ref(false);
const occupyingRoom = ref<MeetingRoom | null>(null);

/** 会议室占用弹窗宽度 */
const occupyModalWidth = ref(1200);

/** 会议室详情弹窗 */
const showRoomInfoModal = ref(false);
const currentRoom = ref<any>(null);

// ==================== 计算属性 ====================

/** 状态标签选项 */
const statusOptions = computed(() => [
  { label: '全部会议', value: '' },
  ...MEETING_STATUS_OPTIONS.slice(1)
]);

/** 会议室选项 */
const roomOptions = computed(() => [
  { label: '全部会议室', value: null },
  ...roomList.value.map(r => ({ label: r.name, value: r.id }))
]);

/** 筛选后的会议列表（用于非日历视图） */
const filteredMeetings = computed(() => {
  let result = [...meetingList.value];
  
  // 关键词筛选
  if (searchParams.keyword) {
    const keyword = searchParams.keyword.toLowerCase();
    result = result.filter(m => 
      m.title.toLowerCase().includes(keyword) ||
      m.roomName?.toLowerCase().includes(keyword)
    );
  }
  
  // 状态筛选
  if (searchParams.status) {
    result = result.filter(m => m.status === searchParams.status);
  }
  
  // 会议室筛选
  if (searchParams.roomId) {
    result = result.filter(m => m.roomId === searchParams.roomId);
  }
  
  // 时间范围筛选
  if (searchParams.beginDate) {
    result = result.filter(m => 
      dayjs(m.startTime).isSameOrAfter(dayjs(searchParams.beginDate))
    );
  }
  if (searchParams.endDate) {
    result = result.filter(m => 
      dayjs(m.startTime).isSameOrBefore(dayjs(searchParams.endDate))
    );
  }
  
  return result;
});

/** 日历日期单元格数据 */
const calendarCellSlots = computed(() => ({
  'date': (date: { date: Date }) => {
    const dayMeetings = meetingList.value.filter(m =>
      dayjs(m.startTime).isSame(dayjs(date.date), 'day')
    );
    const children: ReturnType<typeof h>[] = dayMeetings.slice(0, 3).map(m =>
      h('div', {
        class: 'calendar-meeting-item',
        onClick: () => openDetail(m.id)
      }, m.title)
    );
    if (dayMeetings.length > 3) {
      children.push(h('div', { class: 'calendar-more' }, `+${dayMeetings.length - 3} 更多`));
    }
    return h('div', { class: 'calendar-cell-content' }, children);
  }
}));

// ==================== 表格列定义 ====================

/** 列表模式表格列 */
const columns: DataTableColumns<Meeting> = [
  {
    title: '会议标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row) => h('strong', row.title)
  },
  {
    title: '会议室',
    key: 'roomName',
    width: 120
  },
  {
    title: '开始时间',
    key: 'startTime',
    width: 180,
    render: (row) => dayjs(row.startTime).format('YYYY-MM-DD HH:mm')
  },
  {
    title: '结束时间',
    key: 'endTime',
    width: 180,
    render: (row) => dayjs(row.endTime).format('YYYY-MM-DD HH:mm')
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row) => {
      const status = MEETING_STATUS_MAP[row.status] || { label: row.status, color: 'default' };
      return h(NTag, { type: status.color as any, size: 'small' }, { default: () => status.label });
    }
  },
  {
    title: '主持人',
    key: 'hostUserName',
    width: 100,
    render: (row) => row.hostUser?.name || '-'
  },
  {
    title: '参与人数',
    key: 'participantCount',
    width: 80,
    render: (row) => row.participantIds?.length || row.participants?.length || 0
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: (row) => {
      const buttons: ReturnType<typeof h>[] = [
        h(NButton, {
          size: 'tiny',
          type: 'primary',
          quaternary: true,
          onClick: () => openDetail(row.id)
        }, { default: () => '查看' })
      ];
      if (row.status === 'scheduled') {
        buttons.push(
          h(NButton, {
            size: 'tiny',
            type: 'error',
            quaternary: true,
            onClick: () => handleCancel(row)
          }, { default: () => '取消' })
        );
      }
      return h(NSpace, { size: 'small' }, { default: () => buttons });
    }
  }
];

// ==================== 方法定义 ====================

/**
 * 加载会议列表
 */
async function loadMeetingList() {
  loading.value = true;
  try {
    const params: MeetingQuery = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchParams.keyword || undefined,
      status: searchParams.status || undefined,
      roomId: searchParams.roomId || undefined,
      beginBeginDate: searchParams.beginDate ? dayjs(searchParams.beginDate).format('YYYY-MM-DD') : undefined,
      endBeginDate: searchParams.endDate ? dayjs(searchParams.endDate).format('YYYY-MM-DD') : undefined
    };
    
    const res = await fetchMeetingList(params);
    // 处理两种响应格式：1) R响应 {rows: [...]}, 2) Ruoyi分页 {list: [...], total: ...}
    const list = res?.list || res?.rows || [];
    if (!Array.isArray(list)) {
      meetingList.value = [];
      pagination.itemCount = 0;
    } else {
      meetingList.value = list.map((m: any) => ({
        ...m,
        _duration: m.startTime && m.endTime
          ? Math.round(dayjs(m.endTime).diff(dayjs(m.startTime), 'minute'))
          : 0
      }));
      pagination.itemCount = res?.total || list.length || 0;
    }
  } catch (error) {
    message.error('加载会议列表失败');
    console.error('Meeting list load error:', error);
  } finally {
    loading.value = false;
  }
}

/**
 * 加载会议统计
 */
async function loadMeetingCount() {
  try {
    const res = await fetchMeetingCount();
    // 处理返回的数组格式 [{status: 'xxx', count: n}, ...]
    let total = 0;
    if (Array.isArray(res)) {
      res.forEach(d => {
        total += d.count;
        switch (d.status) {
          case '未开始':
          case 'scheduled':
            stats.scheduled = d.count;
            break;
          case '即将开始':
          case 'inProgress':
            stats.inProgress = d.count;
            break;
          case '进行中':
          case 'completed':
            stats.completed = d.count;
            break;
        }
      });
    }
    stats.all = total;
  } catch (error) {
    console.error('Meeting count load error:', error);
  }
}

/**
 * 加载会议室列表
 */
async function loadRoomList() {
  try {
    const res = await fetchMeetingRoomList();
    // 提取 rows 数组，确保是数组类型
    const data = res?.rows || res;
    roomList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Room list load error:', error);
    roomList.value = [];
  }
}

/**
 * 加载会议类型字典
 */
async function loadTypeDict() {
  try {
    const res = await fetchMeetingTypeDict();
    // 提取 rows 数组，确保是数组类型
    const data = res?.rows || res;
    typeList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Type dict load error:', error);
    typeList.value = [];
  }
}

/**
 * 搜索处理（防抖300ms）
 */
function handleSearch() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    pagination.page = 1;
    loadMeetingList();
  }, 300);
}

/**
 * 重置搜索
 */
function handleReset() {
  searchParams.keyword = '';
  searchParams.status = '';
  searchParams.roomId = null;
  searchParams.beginDate = null;
  searchParams.endDate = null;
  pagination.page = 1;
  loadMeetingList();
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await Promise.all([loadMeetingList(), loadMeetingCount()]);
  message.success('刷新成功');
}

/**
 * 打开详情
 */
async function openDetail(id: string) {
  try {
    loading.value = true;
    currentMeeting.value = await fetchMeetingDetail(id);
    showDetailModal.value = true;
  } catch (error) {
    message.error('加载会议详情失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 打开编辑
 */
function openEdit(meeting: Meeting) {
  editingMeetingId.value = meeting.id;
  showAddModal.value = true;
}

/**
 * 新建会议
 */
function handleAdd() {
  editingMeetingId.value = null;
  showAddModal.value = true;
}

/**
 * 取消会议
 */
function handleCancel(meeting: Meeting) {
  dialog.warning({
    title: '确认取消',
    content: `确定要取消会议"${meeting.title}"吗？`,
    positiveText: '确定取消',
    negativeText: '返回',
    onPositiveClick: async () => {
      try {
        await fetchMeetingCancel(meeting.id);
        message.success('会议已取消');
        loadMeetingList();
        loadMeetingCount();
      } catch (error) {
        message.error('取消会议失败');
      }
    }
  });
}

/**
 * 删除会议
 */
function handleDelete(meeting: Meeting) {
  dialog.error({
    title: '确认删除',
    content: `确定要删除会议"${meeting.title}"吗？此操作不可恢复！`,
    positiveText: '确定删除',
    negativeText: '返回',
    onPositiveClick: async () => {
      try {
        await fetchMeetingDelete(meeting.id);
        message.success('会议已删除');
        loadMeetingList();
        loadMeetingCount();
      } catch (error) {
        message.error('删除会议失败');
      }
    }
  });
}

/**
 * 会议签到
 */
async function handleSignin(meeting: Meeting) {
  try {
    await fetchMeetingSignin(meeting.id);
    message.success('签到成功');
    loadMeetingList();
  } catch (error) {
    message.error('签到失败');
  }
}

/**
 * 会议报名
 */
function handleSignup(meeting: Meeting) {
  currentMeeting.value = meeting;
  showSignupModal.value = true;
}

/**
 * 打开会议纪要
 */
function handleMinutes(meeting: Meeting) {
  currentMeeting.value = meeting;
  showMinutesModal.value = true;
}

/**
 * 查看会议纪要详情
 */
function handleMinutesDetail(meeting: Meeting) {
  currentMeeting.value = meeting;
  showMinutesDetailModal.value = true;
}

/**
 * 打开会议分享
 */
function handleShare(meeting: Meeting) {
  currentMeeting.value = meeting;
  showShareModal.value = true;
}

/**
 * 打开会议日志
 */
function handleLog(meeting: Meeting) {
  currentMeeting.value = meeting;
  showLogDrawer.value = true;
}

/**
 * 打开会议室占用查询（对应j前端 openLinkage）
 */
function handleViewRoomOccupy(roomId: string, roomName: string) {
  const room = roomList.value.find(r => r.id === roomId);
  if (room) {
    occupyingRoom.value = room;
    showRoomOccupyModal.value = true;
  }
}

/**
 * 关闭会议室占用查询弹窗
 */
function handleCloseRoomOccupy() {
  showRoomOccupyModal.value = false;
  occupyingRoom.value = null;
}

/**
 * 打开会议室详情（对应j前端 $refs.mrInfo.show）
 */
function handleViewRoomInfo(room: any) {
  currentRoom.value = room;
  showRoomInfoModal.value = true;
}

/**
 * 关闭会议室详情弹窗
 */
function handleCloseRoomInfo() {
  showRoomInfoModal.value = false;
  currentRoom.value = null;
}

/**
 * 分页变化
 */
function handlePageChange(page: number) {
  pagination.page = page;
  loadMeetingList();
}

/**
 * 每页条数变化
 */
function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadMeetingList();
}

/**
 * 日历视图变化
 */
function handleCalendarDateChange(value: number) {
  calendarDate.value = value;
}

/**
 * 获取状态颜色
 */
function getStatusColor(status: MeetingStatus): string {
  const colorMap: Record<MeetingStatus, string> = {
    scheduled: '#8C8C8C',
    inProgress: '#1890FF',
    completed: '#52C41A',
    cancelled: '#FF4D4F'
  };
  return colorMap[status] || '#8C8C8C';
}

/**
 * 获取状态标签
 */
function getStatusLabel(status: MeetingStatus): string {
  return MEETING_STATUS_MAP[status]?.label || status;
}

/**
 * 计算会议时长
 */
function getDuration(meeting: Meeting): string {
  if (!meeting.startTime || !meeting.endTime) return '-';
  const minutes = Math.round(dayjs(meeting.endTime).diff(dayjs(meeting.startTime), 'minute'));
  if (minutes < 60) return `${minutes}分钟`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hours}小时${mins}分钟` : `${hours}小时`;
}

/**
 * 判断报名是否截止
 */
function isDeadlinePassed(meeting: Meeting): boolean {
  if (!meeting.deadline) return false;
  return dayjs().isAfter(dayjs(meeting.deadline));
}

// ==================== 生命周期 ====================

onMounted(async () => {
  await Promise.all([
    loadMeetingList(),
    loadMeetingCount(),
    loadRoomList(),
    loadTypeDict()
  ]);
});

onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer);
});
</script>

<template>
  <div class="oa-meeting-container">
    <!-- 统计卡片 -->
    <n-grid :cols="4" :x-gap="16" :y-gap="16" class="stats-grid">
      <n-gi>
        <n-card class="stat-card" @click="searchParams.status = ''; handleSearch()">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)">
              <n-icon :component="CalendarOutline" :size="24" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.all }}</div>
              <div class="stat-label">全部会议</div>
            </div>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card class="stat-card" @click="searchParams.status = 'scheduled'; handleSearch()">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)">
              <n-icon :component="TimeOutline" :size="24" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.scheduled }}</div>
              <div class="stat-label">未开始</div>
            </div>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card class="stat-card" @click="searchParams.status = 'inProgress'; handleSearch()">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)">
              <n-icon :component="VideocamOutline" :size="24" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.inProgress }}</div>
              <div class="stat-label">进行中</div>
            </div>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card class="stat-card" @click="searchParams.status = 'completed'; handleSearch()">
          <div class="stat-content">
            <div class="stat-icon" style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)">
              <n-icon :component="CheckmarkCircleOutline" :size="24" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats.completed }}</div>
              <div class="stat-label">已完成</div>
            </div>
          </div>
        </n-card>
      </n-gi>
    </n-grid>

    <!-- 主内容区域 -->
    <n-card class="main-card" :bordered="false">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <span class="page-title">会议管理</span>
          </div>
          <div class="header-right">
            <n-space>
              <!-- 视图切换 -->
              <n-button-group>
                <n-button 
                  :type="viewMode === 'list' ? 'primary' : 'default'"
                  @click="viewMode = 'list'"
                >
                  <template #icon>
                    <n-icon :component="ListOutline" aria-hidden="true" />
                  </template>
                </n-button>
                <n-button 
                  :type="viewMode === 'card' ? 'primary' : 'default'"
                  @click="viewMode = 'card'"
                >
                  <template #icon>
                    <n-icon :component="GridOutline" aria-hidden="true" />
                  </template>
                </n-button>
                <n-button 
                  :type="viewMode === 'calendar' ? 'primary' : 'default'"
                  @click="viewMode = 'calendar'"
                >
                  <template #icon>
                    <n-icon :component="CalendarOutline" aria-hidden="true" />
                  </template>
                </n-button>
              </n-button-group>
              
              <n-button type="primary" @click="handleAdd">
                <template #icon>
                  <n-icon :component="AddOutline" aria-hidden="true" />
                </template>
                新建会议
              </n-button>
            </n-space>
          </div>
        </div>
      </template>

      <!-- 搜索筛选区 -->
      <div class="search-bar">
        <n-space wrap :size="[12, 12]">
          <n-input
            v-model:value="searchParams.keyword"
            placeholder="搜索会议标题"
            clearable
            style="width: 200px"
            @input="handleSearch"
          >
            <template #prefix>
              <n-icon :component="SearchOutline" aria-hidden="true" />
            </template>
          </n-input>
          
          <n-select
            v-model:value="searchParams.status"
            :options="statusOptions"
            placeholder="会议状态"
            clearable
            style="width: 120px"
            @update:value="handleSearch"
          />
          
          <n-select
            v-model:value="searchParams.roomId"
            :options="roomOptions"
            placeholder="会议室"
            clearable
            style="width: 150px"
            @update:value="handleSearch"
          />
          
          <n-date-picker
            v-model:value="searchParams.beginDate"
            type="datetime"
            placeholder="开始时间"
            clearable
            style="width: 180px"
            @update:value="handleSearch"
          />
          
          <span style="line-height: 34px; color: #999">-</span>
          
          <n-date-picker
            v-model:value="searchParams.endDate"
            type="datetime"
            placeholder="结束时间"
            clearable
            style="width: 180px"
            @update:value="handleSearch"
          />
          
          <n-button @click="handleReset">重置</n-button>
          <n-button type="primary" ghost @click="handleRefresh">
            <template #icon>
              <n-icon :component="RefreshOutline" aria-hidden="true" />
            </template>
          </n-button>
        </n-space>
      </div>

      <!-- 列表视图 -->
      <div v-show="viewMode === 'list'" class="view-container flex-1">
        <n-data-table
          :columns="columns"
          :data="filteredMeetings"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: any) => row.id"
          :scroll-x="1200"
          striped
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>

      <!-- 卡片视图 -->
      <div v-show="viewMode === 'card'" class="view-container flex-1">
        <n-grid :cols="4" :x-gap="16" :y-gap="16" v-if="filteredMeetings.length > 0">
          <n-gi v-for="meeting in filteredMeetings" :key="meeting.id">
            <n-card class="meeting-card" hoverable @click="openDetail(meeting.id)">
              <template #header>
                <div class="card-title-row">
                  <span class="meeting-title">{{ meeting.title }}</span>
                  <n-tag
                    :type="MEETING_STATUS_MAP[meeting.status]?.color as any || 'default'"
                    size="small"
                  >
                    {{ getStatusLabel(meeting.status) }}
                  </n-tag>
                </div>
              </template>
              
              <div class="card-content">
                <div class="info-row">
                  <n-icon :component="LocationOutline" :size="14" aria-hidden="true" />
                  <span>{{ meeting.roomName || '-' }}</span>
                </div>
                <div class="info-row">
                  <n-icon :component="TimeOutline" :size="14" aria-hidden="true" />
                  <span>{{ dayjs(meeting.startTime).format('MM-DD HH:mm') }} - {{ dayjs(meeting.endTime).format('HH:mm') }}</span>
                </div>
                <div class="info-row">
                  <n-icon :component="PersonOutline" :size="14" aria-hidden="true" />
                  <span>{{ meeting.hostUser?.name || '-' }}</span>
                </div>
                <div class="info-row">
                  <n-icon :component="PeopleOutline" :size="14" aria-hidden="true" />
                  <span>{{ meeting.participantIds?.length || 0 }}人</span>
                </div>
              </div>
              
              <template #footer>
                <div class="card-footer">
                  <n-space justify="end" size="small">
                    <n-button size="tiny" quaternary @click.stop="openDetail(meeting.id)">查看</n-button>
                    <n-button 
                      v-if="meeting.status === 'scheduled'" 
                      size="tiny" 
                      type="error"
                      quaternary
                      @click.stop="handleCancel(meeting)"
                    >
                      取消
                    </n-button>
                  </n-space>
                </div>
              </template>
            </n-card>
          </n-gi>
        </n-grid>
        
        <n-empty v-else-if="!loading" description="暂无会议数据" class="empty-state">
          <template #extra>
            <n-button type="primary" @click="handleAdd">新建会议</n-button>
          </template>
        </n-empty>
      </div>

      <!-- 日历视图 -->
      <div v-show="viewMode === 'calendar'" class="view-container flex-1 calendar-view">
        <n-calendar
          v-model:value="calendarDate"
          @update:value="handleCalendarDateChange"
        >
          <template #date="{ date: calendarDateItem }">
            <div class="calendar-date-content">
              <div class="calendar-meetings-list">
                <div
                  v-for="meeting in meetingList.filter(m => 
                    dayjs(m.startTime).isSame(dayjs(calendarDateItem), 'day')
                  )"
                  :key="meeting.id"
                  class="calendar-meeting-item"
                  :style="{ borderLeftColor: getStatusColor(meeting.status) }"
                  @click="openDetail(meeting.id)"
                >
                  <span class="meeting-time">{{ dayjs(meeting.startTime).format('HH:mm') }}</span>
                  <span class="meeting-name">{{ meeting.title }}</span>
                </div>
              </div>
            </div>
          </template>
        </n-calendar>
      </div>
    </n-card>

    <!-- 新建/编辑会议弹窗 -->
    <meeting-add
      v-if="showAddModal"
      v-model:show="showAddModal"
      :meeting-id="editingMeetingId"
      :room-list="roomList"
      :type-list="typeList"
      @success="loadMeetingList"
    />

    <!-- 会议详情弹窗 -->
    <meeting-details
      v-if="showDetailModal"
      v-model:show="showDetailModal"
      :meeting-id="currentMeeting?.id"
      @signup="handleSignup"
      @signin="handleSignin"
      @minutes="handleMinutes"
      @minutes-detail="handleMinutesDetail"
      @share="handleShare"
      @log="handleLog"
      @edit="openEdit"
      @cancel="handleCancel"
      @delete="handleDelete"
      @refresh="loadMeetingList"
      @view-room="handleViewRoomInfo"
    />

    <!-- 会议报名弹窗 -->
    <meeting-signup
      v-if="showSignupModal"
      v-model:show="showSignupModal"
      :meeting-id="currentMeeting?.id"
      @success="loadMeetingList"
    />

    <!-- 会议纪要弹窗 -->
    <meeting-minutes
      v-if="showMinutesModal"
      v-model:show="showMinutesModal"
      :meeting-id="currentMeeting?.id"
      @success="loadMeetingList"
    />

    <!-- 会议纪要详情弹窗 -->
    <meeting-minutes-details
      v-if="showMinutesDetailModal"
      v-model:show="showMinutesDetailModal"
      :meeting-id="currentMeeting?.id"
      @view-room="handleViewRoomInfo"
    />

    <!-- 会议分享弹窗 -->
    <meeting-share
      v-if="showShareModal"
      v-model:show="showShareModal"
      :meeting-id="currentMeeting?.id"
    />

    <!-- 会议日志抽屉 -->
    <meeting-log
      v-if="showLogDrawer"
      v-model:show="showLogDrawer"
      :meeting-id="currentMeeting?.id"
    />

    <!-- 会议室占用查询弹窗 -->
    <n-modal
      v-model:show="showRoomOccupyModal"
      preset="card"
      :title="(occupyingRoom?.name || '会议室') + ' - 占用情况'"
      :style="{ width: occupyModalWidth + 'px' }"
      :bordered="false"
      size="huge"
      :segmented="{ content: true, footer: true }"
    >
      <MeetingRoomOccupy
        v-if="showRoomOccupyModal"
        :room-id="occupyingRoom?.id || null"
        :show-sider="false"
      />
      <template #footer>
        <n-space justify="end">
          <n-button @click="handleCloseRoomOccupy">关闭</n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 会议室详情弹窗 -->
    <MeetingRoomInfo
      v-if="showRoomInfoModal"
      v-model:show="showRoomInfoModal"
      :room="currentRoom"
    />
  </div>
</template>
<style scoped>
/* 容器样式 */
.oa-meeting-container {
  padding: 16px;
  min-height: 100%;
}

/* 统计卡片 */
.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  cursor: pointer;
  transition: transform 0.3s ease, opacity 0.3s ease, background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, box-shadow 0.3s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  color: #333;
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: #666;
  margin-top: 4px;
}

/* 主卡片 */
.main-card {
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  min-height: 400px;
}

::v-deep(.main-card .n-card__content) {
  flex: 1;
  display: flex;
  flex-direction: column;
}

/* 头部 */
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.page-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

/* 搜索栏 */
.search-bar {
  padding: 16px 0;
  border-bottom: 1px solid #f0f0f0;
}

/* 视图容器 */
.view-container {
  margin-top: 16px;
  flex: 1;
  min-height: 300px;
}

/* 会议卡片 */
.meeting-card {
  cursor: pointer;
  transition: transform 0.3s ease, opacity 0.3s ease, background-color 0.3s ease, border-color 0.3s ease, color 0.3s ease, box-shadow 0.3s ease;
}

.meeting-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.card-title-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.meeting-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.card-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: #666;
}

.card-footer {
  padding-top: 8px;
  border-top: 1px solid #f0f0f0;
}

/* 日历视图 */
.calendar-view {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.calendar-date-content {
  height: 100%;
  padding: 4px;
}

.calendar-meetings-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.calendar-meeting-item {
  padding: 2px 4px;
  font-size: 11px;
  border-left: 2px solid;
  background: var(--hover-bg-color);
  border-radius: 2px;
  cursor: pointer;
  display: flex;
  gap: 4px;
  overflow: hidden;
}

.calendar-meeting-item:hover {
  background: #e6f7ff;
}

.meeting-time {
  color: #666;
  flex-shrink: 0;
}

.meeting-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #333;
}

/* 空状态 */
.empty-state {
  padding: 60px 0;
}

/* 滚动条样式 */
:deep(.n-scrollbar) {
  border-radius: 4px;
}

/* 表格样式优化 */
:deep(.n-data-table) {
  border-radius: 8px;
  overflow: hidden;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color);
  font-weight: 600;
}

:deep(.n-data-table-tr:hover) {
  background: var(--hover-bg-color) !important;
}
</style>

