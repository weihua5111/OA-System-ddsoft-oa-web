<script setup lang="ts">
/**
 * 会议模块入口
 *
 * 会议管理主页面，包含列表视图、日历视图等
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDropdown,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NMenu,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
import { AddOutline, CalendarOutline, GridOutline, ListOutline, RefreshOutline } from '@vicons/ionicons5';
import ListView from './meeting-list/components/ListView.vue';
import CardView from './meeting-list/components/CardView.vue';
import CalendarView from './meeting-list/components/CalendarView.vue';
import MeetingFilters from './meeting-list/components/MeetingFilters.vue';
import MeetingAddModal from './meeting-add/index.vue';
import type { MeetingDetail, MeetingRoom } from './types';
import {
  cancelMeeting,
  deleteMeeting,
  fetchMeetingCount,
  fetchMeetingList,
  fetchMeetingRoomSelectList,
  fetchMeetingTypeDict,
  meetingSignIn
} from './api';

const router = useRouter();
const route = useRoute();
const message = useMessage();

/** 视图模式: list-列表, card-卡片, calendar-日历 */
type ViewMode = 'list' | 'card' | 'calendar';
const viewMode = ref<ViewMode>('list');

/** 加载状态 */
const loading = ref(false);

/** 列表行：在详情字段上挂两段操作按钮（首两个直接展示，其余进"更多"） */
interface MeetingRow extends MeetingDetail {
  _action1?: string[];
  _action2?: string[];
}

/** 会议列表 */
const meetingList = ref<MeetingRow[]>([]);

/** 会议统计数据 */
const statistics = ref({
  all: 0,
  notStarted: 0,
  starting: 0,
  ongoing: 0,
  completed: 0
});

/** 总数 */
const total = ref(0);

/** 分页 */
const pagination = ref({
  pageNo: 1,
  pageSize: 15
});

/** 状态Tab */
const statusTab = ref('0');

/** 状态Tab配置 */
const statusTabs = computed(() => ({
  all: `全部(${statistics.value.all})`,
  statusA: `未开始(${statistics.value.notStarted})`,
  statusB: `即将开始(${statistics.value.starting})`,
  statusC: `进行中(${statistics.value.ongoing})`,
  statusD: `已完成(${statistics.value.completed})`
}));

/** 会议室列表 */
const roomList = ref<MeetingRoom[]>([]);

/** 会议类型列表 */
const meetingTypeList = ref<Array<{ label: string; value: string }>>([]);

/** 筛选参数 */
const filters = ref({
  title: '',
  roomId: null as number | null,
  beginBeginDate: null as number | null,
  endBeginDate: null as number | null,
  searchUserId: ''
});

/** 会议室选项 */
const roomOptions = computed(() => [
  { label: '全部会议室', value: null },
  ...roomList.value.map(r => ({ label: r.name, value: r.id as unknown as number }))
]);

/** 会议类型选项 */
const meetingTypeOptions = computed(() => [{ label: '全部类型', value: '' }, ...meetingTypeList.value]);

/** 编辑弹窗 */
const showEditModal = ref(false);
const editingMeeting = ref<MeetingDetail | null>(null);

/** 日历视图侧边栏菜单 */
const calendarMenus = computed(() => {
  const menus = roomList.value.map(room => ({
    key: room.id as unknown as string,
    label: room.name
  }));
  return [{ key: '-1', label: '全部会议日程' }, ...menus];
});

/** 状态选项映射（code 是后端存储的状态码，status 列就是存这个） */
const statusOptions = [
  { label: '全部', value: '0', code: '' },
  { label: '未开始', value: '1', code: 'not_started' },
  { label: '即将开始', value: '2', code: 'starting' },
  { label: '进行中', value: '3', code: 'ongoing' },
  { label: '已完成', value: '4', code: 'completed' }
];

/** 获取状态类型 */
function getStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    未开始: 'default',
    即将开始: 'warning',
    进行中: 'info',
    已完成: 'success',
    已取消: 'default'
  };
  return map[status || ''] || 'default';
}

/** 获取状态颜色 */
function getStatusColor(status?: string): string {
  const map: Record<string, string> = {
    未开始: '#8c8c8c',
    即将开始: '#FF685E',
    进行中: '#1890FF',
    已完成: '#52C41A',
    已取消: '#bfbfbf'
  };
  return map[status || ''] || '#8c8c8c';
}

/** 表格列定义 */
const columns: DataTableColumns<MeetingDetail> = [
  {
    title: '会议名称',
    key: 'title',
    width: 220,
    ellipsis: { tooltip: true },
    render(row) {
      return h('div', { class: 'meeting-title-cell' }, [
        h(
          'span',
          {
            class: 'meeting-title-link',
            onClick: () => goToDetail(row)
          },
          row.title
        )
      ]);
    }
  },
  {
    title: '会议室',
    key: 'roomName',
    width: 120
  },
  {
    title: '会议状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const text = row.statusText || row.status || '';
      return h(
        NTag,
        {
          type: getStatusType(text),
          size: 'small',
          round: true
        },
        { default: () => text }
      );
    }
  },
  {
    title: '开始时间',
    key: 'beginDate',
    width: 180,
    align: 'center'
  },
  {
    title: '结束时间',
    key: 'endDate',
    width: 180,
    align: 'center'
  },
  {
    title: '报名截止',
    key: 'deadline',
    width: 180,
    align: 'center'
  },
  {
    title: '新建人',
    key: 'createByName',
    width: 100,
    align: 'center'
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    align: 'center',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            ...(row._action1 || []).map((action: string) =>
              h(
                NButton,
                {
                  size: 'small',
                  type: 'primary',
                  text: true,
                  onClick: () => handleAction(action, row)
                },
                { default: () => action }
              )
            ),
            ...(row._action2?.length > 0
              ? [
                  h(
                    NDropdown,
                    {
                      options: row._action2.map((a: string) => ({ label: a, key: a })),
                      onSelect: (key: string) => handleAction(key, row),
                      trigger: 'click'
                    },
                    {
                      default: () => h(NButton, { size: 'small', text: true }, { default: () => '更多' })
                    }
                  )
                ]
              : [])
          ]
        }
      );
    }
  }
];

/** 时间戳 → 本地 yyyy-MM-dd */
function formatDateOnly(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 加载会议列表 */
async function loadMeetingList() {
  loading.value = true;

  try {
    const params: any = {
      pageNo: pagination.value.pageNo,
      pageSize: pagination.value.pageSize
    };

    if (filters.value.title) params.title = filters.value.title;
    if (filters.value.roomId) params.roomId = filters.value.roomId;
    // 后端按 DATE(begin_date) 比较，只认 yyyy-MM-dd，不要传 ISO 时间串
    if (filters.value.beginBeginDate) {
      params.beginBeginDate = formatDateOnly(filters.value.beginBeginDate);
    }
    if (filters.value.endBeginDate) {
      params.endBeginDate = formatDateOnly(filters.value.endBeginDate);
    }
    if (statusTab.value !== '0') {
      params.status = statusOptions.find(s => s.value === statusTab.value)?.code;
    }

    const res = await fetchMeetingList(params);
    if (res?.data) {
      meetingList.value = res.data.records ?? [];
      total.value = res.data.total ?? 0;
      // 处理会议列表
      meetingList.value = meetingList.value.map(m => ({
        ...m,
        _action1: getMeetingActions(m).slice(0, 2),
        _action2: getMeetingActions(m).slice(2)
      }));
    }
  } catch (error) {
    console.error('加载会议列表失败:', error);
    message.error('加载会议列表失败');
  } finally {
    loading.value = false;
  }
}

/** 加载统计数据 */
async function loadStatistics() {
  try {
    const res = await fetchMeetingCount();
    if (res?.data) {
      const data = res.data || [];
      let all = 0;
      data.forEach((d: { status: string; statusName?: string; count: number }) => {
        // 后端下发 { status: 'not_started', statusName: '未开始', count }
        all += d.count;
        switch (d.statusName || d.status) {
          case '未开始':
            statistics.value.notStarted = d.count;
            break;
          case '即将开始':
            statistics.value.starting = d.count;
            break;
          case '进行中':
            statistics.value.ongoing = d.count;
            break;
          case '已完成':
            statistics.value.completed = d.count;
            break;
          default:
            break;
        }
      });
      statistics.value.all = all;
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

/** 加载会议室列表 */
async function loadRoomList() {
  try {
    const res = await fetchMeetingRoomSelectList();
    if (res?.data) {
      roomList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载会议室列表失败:', error);
  }
}

/** 加载会议类型 */
async function loadMeetingTypeList() {
  try {
    const res = await fetchMeetingTypeDict();
    if (res?.data) {
      meetingTypeList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载会议类型失败:', error);
  }
}

/** 获取会议操作按钮 */
function getMeetingActions(meeting: MeetingDetail): string[] {
  const actions: string[] = [];
  const now = new Date();
  const deadline = meeting.deadline ? new Date(meeting.deadline) : null;
  const endDate = meeting.endDate ? new Date(meeting.endDate) : null;
  // 已取消的会议只读：不再出现报名/签到/编辑入口
  const isCancelled = (meeting.statusText || meeting.status) === '已取消';

  // 可报名
  if (!isCancelled && deadline && deadline > now) {
    actions.push(meeting.joinFlag === '1' ? '已报名' : '报名');
  }

  // 可签到
  if (!isCancelled && endDate && endDate > now) {
    actions.push(meeting.signFlag === '1' ? '已签到' : '签到');
  }

  // 可编辑/取消/删除
  if (!isCancelled) {
    actions.push('编辑');
    actions.push('取消');
    actions.push('删除');
  }

  if (actions.length === 0) {
    actions.push('查看详情');
  } else {
    actions.push('查看');
  }

  return actions;
}

/** 处理操作 */
function handleAction(action: string, meeting: MeetingDetail) {
  switch (action) {
    case '报名':
    case '已报名':
      router.push({ name: 'meeting_meeting_signup', query: { meetingId: meeting.id } });
      break;
    case '编辑':
      editingMeeting.value = meeting;
      showEditModal.value = true;
      break;
    case '删除':
      handleDelete(meeting);
      break;
    case '取消':
      handleCancel(meeting);
      break;
    case '签到':
    case '已签到':
      handleSignIn(meeting);
      break;
    case '查看':
    case '查看详情':
      goToDetail(meeting);
      break;
  }
}

/** 跳转详情 */
function goToDetail(meeting: MeetingDetail) {
  router.push({ name: 'meeting_meeting_meeting-detail', query: { id: meeting.id } });
}

/** 删除会议 */
async function handleDelete(meeting: MeetingDetail) {
  try {
    await deleteMeeting(meeting.id);
    message.success('删除成功');
    await loadMeetingList();
    await loadStatistics();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

/** 签到 */
async function handleSignIn(meeting: MeetingDetail) {
  try {
    await meetingSignIn(meeting.id);
    message.success('签到成功');
    await loadMeetingList();
  } catch (error) {
    console.error('签到失败:', error);
    message.error('签到失败');
  }
}

/** 取消会议 */
function handleCancel(meeting: MeetingDetail) {
  window.$dialog?.warning({
    title: '取消会议',
    content: `确定取消会议"${meeting.title}"吗？取消后会议不再执行，但记录会保留。`,
    positiveText: '确定取消',
    negativeText: '再想想',
    onPositiveClick: async () => {
      try {
        await cancelMeeting(meeting.id);
        message.success('会议已取消');
        await loadMeetingList();
        await loadStatistics();
      } catch (error) {
        console.error('取消会议失败:', error);
        message.error('取消会议失败');
      }
    }
  });
}

/** 切换状态Tab */
async function handleStatusChange(status: string) {
  statusTab.value = status;
  pagination.value.pageNo = 1;
  await loadMeetingList();
}

/** 切换视图 */
function toggleViewMode(mode: ViewMode) {
  viewMode.value = mode;
}

/** 筛选变化 */
async function handleFiltersChange() {
  pagination.value.pageNo = 1;
  await loadMeetingList();
}

/** 重置筛选 */
async function handleResetFilters() {
  filters.value = {
    title: '',
    roomId: null,
    beginBeginDate: null,
    endBeginDate: null,
    searchUserId: ''
  };
  await loadMeetingList();
}

/** 刷新 */
async function handleRefresh() {
  await Promise.all([loadMeetingList(), loadStatistics()]);
  message.success('刷新成功');
}

/** 分页变化 */
async function handlePageChange(page: number) {
  pagination.value.pageNo = page;
  await loadMeetingList();
}

/** 每页条数变化 */
async function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.pageNo = 1;
  await loadMeetingList();
}

/** 新建会议 */
function handleCreate() {
  editingMeeting.value = null;
  showEditModal.value = true;
}

/** 编辑成功 */
async function handleEditSuccess() {
  showEditModal.value = false;
  await loadMeetingList();
  await loadStatistics();
}

/** 日历事件点击 */
function handleCalendarEventClick(meetingId: string) {
  router.push({ name: 'meeting_meeting_meeting-detail', query: { id: meetingId } });
}

/** 日历侧边栏选择 */
function handleCalendarMenuSelect(key: string) {
  if (key === '-1') {
    filters.value.roomId = null;
  } else {
    filters.value.roomId = key as unknown as number;
  }
  loadMeetingList();
}

/** 获取日历事件 */
function getCalendarEvents() {
  return meetingList.value.map(m => ({
    id: m.id,
    title: m.title,
    start: m.beginDate,
    end: m.endDate,
    backgroundColor: getStatusColor(m.status)
  }));
}

onMounted(async () => {
  await Promise.all([loadMeetingList(), loadStatistics(), loadRoomList(), loadMeetingTypeList()]);
});
</script>

<template>
  <div class="meeting-list-page">
    <!-- 顶部操作栏 -->
    <NCard :bordered="false" class="toolbar-card">
      <div class="toolbar">
        <div class="toolbar-left">
          <NInput
            v-model:value="filters.title"
            placeholder="搜索会议名称"
            clearable
            style="width: 200px"
            @keyup.enter="handleFiltersChange"
          />

          <NSelect
            v-model:value="filters.roomId"
            :options="roomOptions"
            placeholder="选择会议室"
            clearable
            style="width: 150px"
            @update:value="handleFiltersChange"
          />

          <NDatePicker
            v-model:value="filters.beginBeginDate"
            type="datetime"
            placeholder="开始时间"
            clearable
            style="width: 180px"
            @update:value="handleFiltersChange"
          />
          <span style="padding: 0 8px">-</span>
          <NDatePicker
            v-model:value="filters.endBeginDate"
            type="datetime"
            placeholder="结束时间"
            clearable
            style="width: 180px"
            @update:value="handleFiltersChange"
          />
        </div>

        <div class="toolbar-right">
          <NSpace>
            <NButton :type="viewMode === 'list' ? 'primary' : 'default'" quaternary @click="toggleViewMode('list')">
              <template #icon>
                <NIcon :component="ListOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton :type="viewMode === 'card' ? 'primary' : 'default'" quaternary @click="toggleViewMode('card')">
              <template #icon>
                <NIcon :component="GridOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton
              :type="viewMode === 'calendar' ? 'primary' : 'default'"
              quaternary
              @click="toggleViewMode('calendar')"
            >
              <template #icon>
                <NIcon :component="CalendarOutline" aria-hidden="true" />
              </template>
            </NButton>
          </NSpace>

          <NButton @click="handleRefresh">
            <template #icon>
              <NIcon :component="RefreshOutline" aria-hidden="true" />
            </template>
            刷新
          </NButton>

          <NButton type="primary" @click="handleCreate">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            新建会议
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- 状态Tab -->
    <NTabs v-model:value="statusTab" type="segment" @update:value="handleStatusChange">
      <NTabPane name="0" :tab="statusTabs.all" />
      <NTabPane name="1" :tab="statusTabs.statusA" />
      <NTabPane name="2" :tab="statusTabs.statusB" />
      <NTabPane name="3" :tab="statusTabs.statusC" />
      <NTabPane name="4" :tab="statusTabs.statusD" />
    </NTabs>

    <!-- 内容区 -->
    <NCard :bordered="false" class="content-card">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && meetingList.length === 0" description="暂无会议" />

        <!-- 列表视图 -->
        <NDataTable
          v-else-if="viewMode === 'list'"
          :columns="columns"
          :data="meetingList"
          :loading="loading"
          :row-key="(row: MeetingDetail) => row.id"
          :pagination="false"
          striped
        />

        <!-- 卡片视图 -->
        <CardView
          v-else-if="viewMode === 'card'"
          :data="meetingList"
          :loading="loading"
          @action="handleAction"
          @click="goToDetail"
        />

        <!-- 日历视图 -->
        <NLayout v-else-if="viewMode === 'calendar'" style="height: calc(100vh - 300px)">
          <NLayoutSider
            width="200"
            :collapsed-width="64"
            collapse-mode="width"
            bordered
            style="background: rgb(var(--container-bg-color)); border-radius: 8px"
          >
            <NMenu
              :collapsed-width="64"
              :collapsed-icon-size="22"
              :options="calendarMenus"
              default-value="-1"
              @update:value="handleCalendarMenuSelect"
            />
          </NLayoutSider>
          <NLayoutContent style="padding-left: 16px; background: rgb(var(--container-bg-color)); border-radius: 8px">
            <CalendarView :events="getCalendarEvents()" @event-click="handleCalendarEventClick" />
          </NLayoutContent>
        </NLayout>

        <!-- 分页 -->
        <div v-if="total > 0 && viewMode !== 'calendar'" class="pagination-wrapper">
          <NPagination
            v-model:page="pagination.pageNo"
            :page-size="pagination.pageSize"
            :page-sizes="[15, 30, 50]"
            :total="total"
            show-size-picker
            show-quick-jumper
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </div>
      </NSpin>
    </NCard>

    <!-- 编辑弹窗 -->
    <MeetingAddModal
      v-model:visible="showEditModal"
      :meeting-data="editingMeeting"
      :room-list="roomList"
      :type-list="meetingTypeList"
      @success="handleEditSuccess"
    />
  </div>
</template>

<style scoped lang="scss">
.meeting-list-page {
  padding: 16px;
  min-height: 100%;
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.content-card {
  border-radius: 8px;
  min-height: calc(100vh - 250px);
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

:deep(.meeting-title-cell) {
  display: flex;
  align-items: center;
}

:deep(.meeting-title-link) {
  color: rgb(var(--primary-color));
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
}
</style>
