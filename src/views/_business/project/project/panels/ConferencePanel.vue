<script setup lang="ts">
/**
 * 会议管理面板组件
 * j前端参考: 旧tr\src\components\Resources\Panel\Meeting.vue -> meetingList.vue
 *
 * 功能说明（100%对齐j前端）：
 * 1. Tab状态筛选（全部/未开始/即将开始/进行中/已完成）
 * 2. 会议统计数量显示
 * 3. 会议卡片列表展示（视图模式）
 * 4. 会议状态颜色标签
 * 5. 会议信息展示（会议类型、参与人数、总时长、开会时间、结束时间、报名截止、会议室）
 * 6. 新建人头像和名称
 * 7. 操作按钮（报名/签到/查看详情）
 * 8. 点击查看会议详情
 */
import { computed, h, onMounted, ref } from 'vue';
// NDropdownMenu / NDropdownItem 在 naive-ui 2.45 不存在；下拉项改用 NDropdown 的 options prop 渲染（见模板）
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDropdown,
  NEmpty,
  NIcon,
  NPopover,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  ChevronForwardOutline,
  EllipsisHorizontalOutline,
  LocationOutline,
  RefreshOutline
} from '@vicons/ionicons5';
import type { Meeting } from '@/types/api/project';
import { mockMeetingCount, mockMeetingList, mockMeetingTypeList } from './mock-data';

const message = useMessage();

const loading = ref(false);
const activeTab = ref('all');
const meetingList = ref<Meeting[]>([]);
const countData = ref({
  all: 0,
  statusA: 0,
  statusB: 0,
  statusC: 0,
  statusD: 0
});

// Tab配置 - 对齐j前端 statusKey
const tabOptions = [
  { label: '全部', value: 'all', countField: 'all', key: '0' },
  { label: '未开始', value: 'not_started', countField: 'statusA', key: '1' },
  { label: '即将开始', value: 'starting', countField: 'statusB', key: '2' },
  { label: '进行中', value: 'ongoing', countField: 'statusC', key: '3' },
  { label: '已完成', value: 'completed', countField: 'statusD', key: '4' }
];

/**
 * 获取Tab角标数量
 */
function getBadgeCount(tab: (typeof tabOptions)[0]): number {
  return countData.value[tab.countField as keyof typeof countData.value] || 0;
}

/**
 * 获取Tab角标类型
 */
function getTabBadgeType(value: string): 'default' | 'info' | 'warning' | 'error' | 'success' {
  switch (value) {
    case 'starting':
      return 'warning';
    case 'ongoing':
      return 'info';
    case 'completed':
      return 'success';
    default:
      return 'default';
  }
}

/**
 * 获取状态类型 - 对齐j前端 getStatusClass
 */
function getStatusType(status: string | undefined): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    not_started: 'default',
    starting: 'warning',
    ongoing: 'info',
    completed: 'success',
    未开始: 'default',
    即将开始: 'warning',
    进行中: 'info',
    已完成: 'success'
  };
  return map[status || ''] || 'default';
}

/**
 * 获取状态文本 - 直接返回状态
 */
function getStatusText(status: string | undefined): string {
  return status || '未知';
}

/**
 * 获取状态颜色 - 与j前端 getStatusColor 完全一致
 * 未开始: #8C8C8C
 * 即将开始: #FF685E
 * 进行中: #1890FF
 * 已完成: #52C41A
 */
function getStatusColor(status: string | undefined): string {
  const map: Record<string, string> = {
    not_started: '#8c8c8c',
    starting: '#ff685e',
    ongoing: '#1890ff',
    completed: '#52c41a',
    未开始: '#8c8c8c',
    即将开始: '#ff685e',
    进行中: '#1890ff',
    已完成: '#52c41a'
  };
  return map[status || ''] || '#8c8c8c';
}

/**
 * 获取状态样式类 - 对齐j前端 getStatusClass
 * statusA: #8c8c8c (未开始)
 * statusB: #ff685e (即将开始)
 * statusC: #108de9 (进行中) - j前端用的是 #108de9
 * statusD: #17d117 (已完成)
 */
function getStatusClass(status: string | undefined): string {
  const map: Record<string, string> = {
    not_started: 'statusA',
    starting: 'statusB',
    ongoing: 'statusC',
    completed: 'statusD',
    未开始: 'statusA',
    即将开始: 'statusB',
    进行中: 'statusC',
    已完成: 'statusD'
  };
  return map[status || ''] || 'statusA';
}

/**
 * 获取报名截止时间样式 - 对齐j前端 getStatusClassByDeadline
 * 距离开始时间小于24小时显示statusB（红色警告）
 */
function getDeadlineClass(deadline: string | undefined, beginDate: string | undefined): string {
  if (!deadline || !beginDate) return '';
  try {
    const deadlineTime = new Date(deadline).getTime();
    const beginTime = new Date(beginDate).getTime();
    const diff = beginTime - deadlineTime;
    if (diff < 24 * 60 * 60 * 1000) {
      return 'statusB';
    }
  } catch (e) {
    // ignore
  }
  return '';
}

/**
 * 获取会议类型名称 - 对齐j前端 getMeetingTypeName
 */
function getMeetingTypeName(type: string | undefined): string {
  const typeList = mockMeetingTypeList;
  const typeMap: Record<string, string> = {
    '1': '日常会议',
    '2': '项目会议',
    '3': '评审会议',
    '4': '培训会议'
  };
  if (type) {
    const found = typeList.find(t => t.value === type);
    if (found) return found.label;
    return typeMap[type] || '日常会议';
  }
  return '日常会议';
}

/**
 * 格式化时长 - 对齐j前端
 */
function formatDuration(minutes: number | undefined): string {
  if (!minutes) return '0分钟';
  return `${minutes}分钟`;
}

/**
 * Tab切换 - 对齐j前端 toggleMeetingStatus
 */
function handleTabChange(key: string) {
  activeTab.value = key;
  loadMeetingList();
}

/**
 * 加载会议列表 - 对齐j前端 getMeetingList + resetMeetingList
 */
async function loadMeetingList() {
  loading.value = true;

  try {
    let filteredList = [...mockMeetingList];

    // 根据Tab筛选状态 - 使用中文状态值
    if (activeTab.value !== 'all') {
      const statusMap: Record<string, string> = {
        not_started: '未开始',
        starting: '即将开始',
        ongoing: '进行中',
        completed: '已完成'
      };
      const targetStatus = statusMap[activeTab.value];
      if (targetStatus) {
        filteredList = filteredList.filter(m => m.status === targetStatus);
      }
    }

    meetingList.value = filteredList.slice(0, 10);
  } catch (error) {
    console.error('加载会议列表失败:', error);
    message.error('加载会议列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载会议统计 - 对齐j前端 getMeetingCount
 */
async function loadMeetingCount() {
  try {
    const mockData = mockMeetingCount;
    countData.value = {
      all: mockData.all,
      statusA: mockData.notStarted,
      statusB: mockData.starting,
      statusC: mockData.ongoing,
      statusD: mockData.completed
    };
  } catch (error) {
    console.error('加载会议统计失败:', error);
  }
}

/**
 * 查看会议详情 - 对齐j前端 onEdit -> 查看/查看详情
 */
function goToDetail(meeting: Meeting) {
  window.open(`/meeting/meetingDetails?id=${meeting.id}`, '_blank');
}

/**
 * 跳转到会议列表
 */
function goToMeeting() {
  window.open('/meeting/list', '_blank');
}

/**
 * 新建会议
 */
function createMeeting() {
  window.open('/meeting/add', '_blank');
}

/**
 * 刷新
 */
function handleRefresh() {
  loadMeetingList();
  loadMeetingCount();
  message.success('刷新成功');
}

/**
 * 处理操作 - 对齐j前端 onEdit
 */
function handleAction(action: string, meeting: Meeting) {
  switch (action) {
    case '报名':
    case '已报名':
      // 报名操作
      message.info('报名功能开发中...');
      break;
    case '签到':
    case '已签到':
      // 签到操作
      message.info('签到功能开发中...');
      break;
    case '查看':
    case '查看详情':
      goToDetail(meeting);
      break;
  }
}

/**
 * 获取会议卡片操作按钮 - 对齐j前端 resetMeetingList
 */
function getMeetingActions(meeting: Meeting): { primary: string[]; more: string[] } {
  const primary: string[] = [];
  const more: string[] = [];

  const now = new Date();
  const beginDate = meeting.beginDate ? new Date(meeting.beginDate) : null;
  const deadline = meeting.deadline ? new Date(meeting.deadline) : null;

  // 可报名
  if (deadline && deadline.getTime() - now.getTime() > 0) {
    primary.push(meeting.joinFlag === '1' ? '已报名' : '报名');
  }

  // 可签到
  if (beginDate && beginDate.getTime() - now.getTime() > 0) {
    primary.push(meeting.signFlag === '1' ? '已签到' : '签到');
  }

  // 始终可以查看
  primary.push('查看详情');

  if (primary.length > 2) {
    return {
      primary: primary.slice(0, 2),
      more: primary.slice(2)
    };
  }

  return { primary, more };
}

/**
 * 获取头像URL - 对齐j前端
 */
function getAvatarUrl(photo: string | undefined): string {
  if (!photo) return '/image/touxiang.svg';
  return photo.startsWith('http') ? photo : `/api${photo}`;
}

/**
 * 头像加载错误处理
 */
function handleAvatarError(e: Event) {
  const target = e.target as HTMLImageElement;
  if (target) {
    target.src = '/image/touxiang.svg';
  }
}

onMounted(() => {
  loadMeetingList();
  loadMeetingCount();
});
</script>

<template>
  <div class="conference-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 12px; min-height: 400px">
      <!-- 头部 - 对齐j前端 a-tabs -->
      <template #header>
        <div class="panel-header">
          <NTabs :value="activeTab" type="line" size="small" @update:value="handleTabChange">
            <NTabPane
              v-for="tab in tabOptions"
              :key="tab.value"
              :name="tab.value"
              :tab="
                h('span', { class: 'tab-label' }, [
                  h('span', { class: 'tab-text' }, tab.label),
                  h(NBadge, {
                    value: getBadgeCount(tab),
                    max: 999,
                    type: getTabBadgeType(tab.value),
                    offset: [0, 0]
                  })
                ])
              "
            />
          </NTabs>

          <div class="header-actions">
            <NButton quaternary circle size="small" title="刷新" @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton quaternary circle size="small" title="新建会议" @click="createMeeting">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton quaternary circle size="small" title="更多" @click="goToMeeting">
              <template #icon>
                <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <!-- 会议列表 - 对齐j前端 视图模式 a-list -->
      <NSpin :show="loading">
        <div class="meeting-list">
          <NEmpty v-if="!loading && meetingList.length === 0" description="暂无会议" />

          <div v-for="meeting in meetingList" :key="meeting.id" class="meeting-card">
            <!-- 卡片顶部状态条 - 对齐j前端卡片样式 -->
            <div class="card-status-bar" :style="{ background: getStatusColor(meeting.status) }"></div>

            <div class="card-content">
              <!-- 标题行 - 对齐j前端 view-item-title -->
              <div class="card-header">
                <div
                  class="meeting-title"
                  role="button"
                  tabindex="0"
                  @click="goToDetail(meeting)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  {{ meeting.title }}
                </div>
                <NTag :type="getStatusType(meeting.status)" size="small" :bordered="false">
                  {{ getStatusText(meeting.status) }}
                </NTag>
              </div>

              <!-- 新建人信息 - 对齐j前端 view-flex-box -->
              <div class="view-flex-box">
                <span class="view-item-label">新建人：</span>
                <NPopover trigger="hover" placement="right">
                  <template #trigger>
                    <div class="creator-info">
                      <NAvatar
                        :size="20"
                        :src="getAvatarUrl(meeting.createBy?.photo)"
                        round
                        @error="handleAvatarError"
                      />
                      <span class="creator-name">{{ meeting.createBy?.name || '未知' }}</span>
                    </div>
                  </template>
                  <div class="user-info-popover">
                    <div class="user-name">{{ meeting.createBy?.name }}</div>
                  </div>
                </NPopover>
                <NTag :color="getStatusColor(meeting.status)" size="small" :bordered="false">
                  {{ getStatusText(meeting.status) }}
                </NTag>
              </div>

              <!-- 会议信息网格 - 对齐j前端 view-flex-box -->
              <div class="view-flex-box">
                <span class="view-item-label">会议类型：</span>
                <span class="info-value">{{ getMeetingTypeName(meeting.type) }}</span>
              </div>

              <div class="view-flex-box">
                <span class="view-item-label">参与人数：</span>
                <span class="blue-content">{{ meeting.userCount || 0 }}人</span>
                <span class="view-item-label">总时长：</span>
                <span>{{ formatDuration(meeting.duration) }}</span>
              </div>

              <div class="view-flex-box">
                <span class="view-item-label">开会时间：</span>
                <span>{{ meeting.beginDate || '-' }}</span>
              </div>

              <div class="view-flex-box">
                <span class="view-item-label">结束时间：</span>
                <span>{{ meeting.endDate || '-' }}</span>
              </div>

              <div class="view-flex-box" :class="getDeadlineClass(meeting.deadline, meeting.beginDate)">
                <span class="view-item-label">报名截止：</span>
                <span>{{ meeting.deadline || '-' }}</span>
              </div>

              <div class="view-flex-box">
                <NIcon :component="LocationOutline" :size="14" aria-hidden="true" />
                <span class="room-name">{{ meeting.roomName || '未指定会议室' }}</span>
              </div>

              <!-- 操作按钮 - 对齐j前端 actions -->
              <div class="card-actions">
                <template v-for="(action, index) in getMeetingActions(meeting).primary" :key="'primary-' + index">
                  <NButton
                    :type="action === '查看详情' ? 'primary' : 'default'"
                    size="small"
                    @click="handleAction(action, meeting)"
                  >
                    {{ action }}
                  </NButton>
                </template>
                <!-- 下拉项改用 NDropdown 的 options 数组（NDropdownItem/NDropdownMenu 在 naive-ui 不存在） -->
                <NDropdown
                  v-if="getMeetingActions(meeting).more.length > 0"
                  trigger="click"
                  :options="getMeetingActions(meeting).more.map((action: string) => ({ label: action, key: action }))"
                  @select="(key: string) => handleAction(key, meeting)"
                >
                  <NButton size="small">
                    <template #icon>
                      <NIcon :component="EllipsisHorizontalOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </NDropdown>
              </div>
            </div>
          </div>
        </div>
      </NSpin>

      <!-- 刷新按钮 - 对齐j前端 -->
      <div class="refresh-btn">
        <NButton quaternary circle size="small" @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.conference-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}

.header-actions {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  display: flex;
  align-items: center;
  gap: 4px;
}

/* Tab样式 - 对齐j前端 */
.tab-label {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
}

.tab-text {
  margin-right: 4px;
}

/* 会议列表 - 对齐j前端 a-list */
.meeting-list {
  padding: 12px 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

/* 会议卡片 - 对齐j前端 a-card view-item */
.meeting-card {
  width: calc(50% - 8px);
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  position: relative;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.meeting-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  transform: translateY(-2px);
}

/* 卡片左侧状态条 - 对齐j前端 */
.card-status-bar {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
}

/* 卡片内容 */
.card-content {
  padding: 14px 14px 14px 18px;
}

/* 标题 - 对齐j前端 view-item-title */
.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 10px;
}

.meeting-title {
  font-weight: bold;
  font-size: 15px;
  color: var(--text-1);
  flex: 1;
  margin-right: 10px;
  line-height: 1.4;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  cursor: pointer;
}

.meeting-title:hover {
  color: rgb(var(--primary-color));
}

/* 视图flex盒子 - 对齐j前端 view-flex-box */
.view-flex-box {
  display: flex;
  align-items: center;
  margin: 5px 0;
  color: var(--text-3);
  font-size: 13px;
  flex-wrap: wrap;
}

.view-item-label {
  color: #000;
  margin-right: 4px;
}

.info-value {
  color: var(--text-2);
  margin-right: 12px;
}

.blue-content {
  color: rgb(var(--primary-color));
  margin-right: 12px;
}

/* 新建人信息 */
.creator-info {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.creator-name {
  color: var(--text-2);
}

/* 用户信息弹窗 */
.user-info-popover {
  padding: 8px 0;
}

.user-name {
  font-weight: 500;
}

/* 会议室名称 */
.room-name {
  margin-left: 4px;
  color: var(--text-2);
}

/* 操作按钮 - 对齐j前端 */
.card-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--line-color);
}

/* 状态样式 - 对齐j前端 */
.statusA {
  color: var(--text-3);
}

.statusB {
  color: #ff685e;
}

.statusC {
  color: #108de9;
}

.statusD {
  color: #17d117;
}

/* 刷新按钮 - 对齐j前端 */
.refresh-btn {
  position: absolute;
  right: 16px;
  bottom: 16px;
}

/* 深度样式 - 对齐j前端 */
:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-tabs) {
  padding-left: 0;
}

:deep(.n-tabs-tab) {
  padding: 8px 16px;
}

:deep(.n-badge-sup) {
  font-size: 11px;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
}

/* 空状态 */
:deep(.n-empty) {
  padding: 40px 0;
  width: 100%;
}

/* 滚动条样式 */
.meeting-list::-webkit-scrollbar {
  width: 6px;
}

.meeting-list::-webkit-scrollbar-track {
  background: var(--hover-bg-color);
  border-radius: 3px;
}

.meeting-list::-webkit-scrollbar-thumb {
  background: #d9d9d9;
  border-radius: 3px;
}

.meeting-list::-webkit-scrollbar-thumb:hover {
  background: #bfbfbf;
}

/* 响应式 */
@media (max-width: 768px) {
  .meeting-card {
    width: 100%;
  }
}
</style>
