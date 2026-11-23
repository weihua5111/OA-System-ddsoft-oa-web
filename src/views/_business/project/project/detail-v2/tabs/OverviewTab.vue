<script setup lang="ts">
/**
 * 项目概况标签页
 * 展示项目基本信息、统计卡片、项目进度、团队成员等
 */
import { computed, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSpace,
  NTag,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import {
  AlertCircleOutline,
  AttachOutline,
  BusinessOutline,
  CalendarOutline,
  ChatboxOutline,
  CheckmarkCircleOutline,
  CreateOutline,
  DocumentTextOutline,
  DownloadOutline,
  EyeOutline,
  FlagOutline,
  LocationOutline,
  MailOutline,
  PeopleOutline,
  PersonOutline,
  TimeOutline,
  WarningOutline
} from '@vicons/ionicons5';

// Mock数据
import { documentList, memberList, projectInfo, statCards, wbsList } from '../mock';

const message = useMessage();

/** 项目信息 */
const project = ref(projectInfo);

/** 统计卡片 */
const stats = ref(statCards);

/** 成员列表 */
const members = ref(memberList);

/** WBS里程碑数据 */
const milestones = computed(() => {
  return wbsList
    .filter(item => item.level === 1)
    .map(item => ({
      title: item.name,
      time: item.planEnd,
      status: item.status,
      progress: item.progress
    }));
});

/** 项目附件 */
const attachments = computed(() => {
  return documentList.slice(0, 4).map(item => ({
    id: item.id,
    name: item.name,
    size: item.size,
    type: item.type,
    uploader: item.uploader,
    uploadTime: item.uploadTime
  }));
});

/** 快捷操作列表 */
const quickActions = [
  { key: 'task', label: '新建任务', icon: CreateOutline, color: '#1890ff' },
  { key: 'issue', label: '提交问题', icon: AlertCircleOutline, color: '#f5222d' },
  { key: 'meeting', label: '发起会议', icon: ChatboxOutline, color: '#52c41a' },
  { key: 'report', label: '发送报告', icon: MailOutline, color: '#722ed1' }
];

/** 状态标签类型映射 */
const statusTagType: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
  进行中: 'info',
  已完成: 'success',
  正常: 'success',
  未开始: 'default',
  延期: 'warning'
};

/** 统计卡片图标映射 */
const statIconMap: Record<string, any> = {
  task: FlagOutline,
  check: CheckmarkCircleOutline,
  team: PeopleOutline,
  file: DocumentTextOutline,
  warning: WarningOutline,
  alert: AlertCircleOutline
};

/** 处理快捷操作 */
function handleQuickAction(key: string) {
  const action = quickActions.find(a => a.key === key);
  if (action) {
    message.info(`${action.label}`);
  }
}

/** 查看附件 */
function viewAttachment(name: string) {
  message.info(`查看附件：${name}`);
}

/** 下载附件 */
function downloadAttachment(name: string) {
  message.info(`下载附件：${name}`);
}

/** 获取首字母头像 */
function getInitial(name: string): string {
  return name.charAt(0);
}

/** 头像颜色列表 */
const avatarColors = ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96', '#fa541c', '#13c2c2', '#2f54eb'];

function getAvatarColor(index: number): string {
  return avatarColors[index % avatarColors.length];
}
</script>

<template>
  <div class="overview-tab">
    <!-- 项目基本信息卡片 -->
    <NCard class="info-card" size="small">
      <template #header>
        <div class="card-header">
          <span class="card-title">项目基本信息</span>
          <NTag :type="statusTagType[project.statusText] || 'info'" size="small" round>
            {{ project.statusText }}
          </NTag>
        </div>
      </template>
      <NDescriptions :column="4" label-placement="left" size="small" label-style="{ width: '80px', color: '#6b7280' }">
        <NDescriptionsItem label="项目名称">
          <span class="desc-value strong">{{ project.name }}</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="项目编号">
          <span class="desc-value">{{ project.code }}</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="客户名称">
          <span class="desc-value">{{ project.customer }}</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="项目经理">
          <span class="desc-value">{{ project.manager }}</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="项目类型">
          <NTag size="small" type="info">{{ project.projectType }}</NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="所属行业">
          <span class="desc-value">{{ project.industry }}</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="项目地点">
          <span class="desc-value flex items-center gap-1">
            <NIcon :size="14" :component="LocationOutline" aria-hidden="true" />
            {{ project.location }}
          </span>
        </NDescriptionsItem>
        <NDescriptionsItem label="所属部门">
          <span class="desc-value">{{ project.managerDept }}</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="计划开始">
          <span class="desc-value flex items-center gap-1">
            <NIcon :size="14" :component="CalendarOutline" aria-hidden="true" />
            {{ project.startDate }}
          </span>
        </NDescriptionsItem>
        <NDescriptionsItem label="计划结束">
          <span class="desc-value flex items-center gap-1">
            <NIcon :size="14" :component="CalendarOutline" aria-hidden="true" />
            {{ project.endDate }}
          </span>
        </NDescriptionsItem>
        <NDescriptionsItem label="计划工期">
          <span class="desc-value flex items-center gap-1">
            <NIcon :size="14" :component="TimeOutline" aria-hidden="true" />
            {{ project.planDays }} 天
          </span>
        </NDescriptionsItem>
        <NDescriptionsItem label="客户联系人">
          <span class="desc-value flex items-center gap-1">
            <NIcon :size="14" :component="PersonOutline" aria-hidden="true" />
            {{ project.customerContact }}（{{ project.customerPhone }}）
          </span>
        </NDescriptionsItem>
      </NDescriptions>
    </NCard>

    <!-- 统计卡片行 -->
    <NGrid :cols="6" :x-gap="12" class="stat-row">
      <NGi v-for="(stat, index) in stats" :key="stat.key">
        <div class="stat-card" :style="{ borderTopColor: stat.color }">
          <div class="stat-icon" :style="{ background: stat.color + '15', color: stat.color }">
            <NIcon :size="22" :component="statIconMap[stat.icon]" aria-hidden="true" />
          </div>
          <div class="stat-content">
            <div class="stat-value">
              <span class="stat-number">{{ stat.value }}</span>
              <span class="stat-unit">{{ stat.unit }}</span>
            </div>
            <div class="stat-label">{{ stat.label }}</div>
          </div>
        </div>
      </NGi>
    </NGrid>

    <!-- 下方两列布局 -->
    <NGrid :cols="2" :x-gap="12" class="content-row">
      <!-- 左侧列 -->
      <NGi>
        <!-- 项目进度 -->
        <NCard class="section-card" size="small">
          <template #header>
            <div class="card-header">
              <span class="card-title">项目进度</span>
              <span class="card-extra">{{ project.progress }}%</span>
            </div>
          </template>
          <div class="progress-section">
            <div class="progress-header">
              <span class="progress-label">总体进度</span>
              <span class="progress-value">{{ project.progress }}%</span>
            </div>
            <NProgress :percentage="project.progress" :show-indicator="false" color="#1890ff" height="8" />
            <div class="progress-meta">
              <span>已用 {{ project.usedDays }} 天</span>
              <span>剩余 {{ project.remainingDays }} 天</span>
            </div>
          </div>

          <NDivider class="section-divider" />

          <!-- 关键里程碑 -->
          <div class="milestone-section">
            <div class="section-subtitle">关键里程碑</div>
            <NTimeline size="small" class="milestone-timeline">
              <NTimelineItem
                v-for="(milestone, index) in milestones"
                :key="index"
                :type="milestone.progress === 100 ? 'success' : milestone.progress > 0 ? 'info' : 'default'"
              >
                <div class="milestone-item">
                  <div class="milestone-title">
                    <span>{{ milestone.title }}</span>
                    <NTag :type="statusTagType[milestone.status] || 'default'" size="small">
                      {{ milestone.status }}
                    </NTag>
                  </div>
                  <div class="milestone-time">{{ milestone.time }}</div>
                  <div class="milestone-progress">
                    <NProgress :percentage="milestone.progress" :show-indicator="false" height="4" />
                  </div>
                </div>
              </NTimelineItem>
            </NTimeline>
          </div>
        </NCard>

        <!-- 项目团队 -->
        <NCard class="section-card" size="small">
          <template #header>
            <div class="card-header">
              <span class="card-title">项目团队</span>
              <NButton quaternary size="tiny" type="primary">查看全部</NButton>
            </div>
          </template>
          <div class="team-section">
            <div class="avatar-group">
              <div
                v-for="(member, index) in members.slice(0, 8)"
                :key="member.id"
                class="avatar-item"
                :title="member.name + ' - ' + member.role"
              >
                <NAvatar :size="36" round :style="{ background: getAvatarColor(index) }">
                  {{ getInitial(member.name) }}
                </NAvatar>
              </div>
              <div v-if="members.length > 8" class="avatar-item more">
                <NAvatar size="36" round style="background: #f0f0f0; color: #6b7280">+{{ members.length - 8 }}</NAvatar>
              </div>
            </div>
            <div class="team-count">
              共
              <span class="count-num">{{ members.length }}</span>
              位成员
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 右侧列 -->
      <NGi>
        <!-- 项目描述 -->
        <NCard class="section-card" size="small">
          <template #header>
            <span class="card-title">项目描述</span>
          </template>
          <p class="project-desc">{{ project.description }}</p>
        </NCard>

        <!-- 项目附件 -->
        <NCard class="section-card" size="small">
          <template #header>
            <div class="card-header">
              <span class="card-title">项目附件</span>
              <NButton quaternary size="tiny" type="primary">更多</NButton>
            </div>
          </template>
          <div class="attachment-list">
            <div v-for="item in attachments" :key="item.id" class="attachment-item">
              <div class="attachment-icon">
                <NIcon :size="20" :component="AttachOutline" aria-hidden="true" />
              </div>
              <div class="attachment-info">
                <div
                  class="attachment-name"
                  role="button"
                  tabindex="0"
                  @click="viewAttachment(item.name)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  {{ item.name }}
                </div>
                <div class="attachment-meta">{{ item.size }} · {{ item.uploader }} · {{ item.uploadTime }}</div>
              </div>
              <div class="attachment-actions">
                <NButton quaternary size="tiny" @click="viewAttachment(item.name)">
                  <template #icon>
                    <NIcon :size="14" :component="EyeOutline" aria-hidden="true" />
                  </template>
                </NButton>
                <NButton quaternary size="tiny" @click="downloadAttachment(item.name)">
                  <template #icon>
                    <NIcon :size="14" :component="DownloadOutline" aria-hidden="true" />
                  </template>
                </NButton>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 快捷操作 -->
        <NCard class="section-card" size="small">
          <template #header>
            <span class="card-title">快捷操作</span>
          </template>
          <NGrid :cols="4" :x-gap="8" :y-gap="8" class="quick-actions">
            <NGi v-for="action in quickActions" :key="action.key">
              <div
                class="quick-action-item"
                :style="{ '--action-color': action.color }"
                role="button"
                tabindex="0"
                @click="handleQuickAction(action.key)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="action-icon">
                  <NIcon :size="22" :component="action.icon" aria-hidden="true" />
                </div>
                <span class="action-label">{{ action.label }}</span>
              </div>
            </NGi>
          </NGrid>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.overview-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.info-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.card-extra {
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

.desc-value {
  font-size: 13px;
  color: var(--text-2);
}

.desc-value.strong {
  font-weight: 500;
  color: var(--text-1);
}

/* 统计卡片 */
.stat-row {
  margin-top: 0;
}

.stat-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 12px;
  border-top: 3px solid rgb(var(--primary-color));
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-content {
  min-width: 0;
}

.stat-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.stat-number {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-unit {
  font-size: 12px;
  color: var(--text-3);
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 2px;
}

/* 内容行 */
.content-row {
  margin-top: 0;
}

.section-card {
  border-radius: 8px;
  margin-bottom: 12px;
}

.section-card:last-child {
  margin-bottom: 0;
}

.section-divider {
  margin: 12px 0;
}

.section-subtitle {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  margin-bottom: 8px;
}

/* 进度区域 */
.progress-section {
  padding: 4px 0;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.progress-label {
  font-size: 13px;
  color: var(--text-2);
}

.progress-value {
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

.progress-meta {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-3);
}

/* 里程碑 */
.milestone-timeline {
  padding-left: 4px;
}

.milestone-item {
  padding: 4px 0;
}

.milestone-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
  font-weight: 500;
}

.milestone-time {
  font-size: 12px;
  color: var(--text-3);
  margin: 4px 0;
}

.milestone-progress {
  margin-top: 4px;
}

/* 团队成员 */
.team-section {
  padding: 4px 0;
}

.avatar-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.avatar-item {
  cursor: pointer;
  transition: transform 0.2s;
}

.avatar-item:hover {
  transform: scale(1.1);
}

.team-count {
  margin-top: 12px;
  font-size: 12px;
  color: var(--text-2);
}

.count-num {
  color: rgb(var(--primary-color));
  font-weight: 600;
}

/* 项目描述 */
.project-desc {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-2);
}

/* 附件列表 */
.attachment-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.attachment-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--fill-2);
  transition: background 0.2s;
}

.attachment-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.attachment-icon {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.attachment-info {
  flex: 1;
  min-width: 0;
}

.attachment-name {
  font-size: 13px;
  color: var(--text-1);
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.2s;
}

.attachment-name:hover {
  color: rgb(var(--primary-color));
}

.attachment-meta {
  font-size: 11px;
  color: var(--text-3);
  margin-top: 2px;
}

.attachment-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

/* 快捷操作 */
.quick-actions {
  margin-top: 0;
}

.quick-action-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 4px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: var(--fill-2);
}

.quick-action-item:hover {
  background: rgb(var(--primary-color) / 0.06);
  transform: translateY(-2px);
}

.action-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--action-color);
  color: #fff;
  opacity: 0.9;
}

.quick-action-item:hover .action-icon {
  opacity: 1;
}

.action-label {
  font-size: 12px;
  color: var(--text-2);
}
</style>
