<script setup lang="ts">
/**
 * 项目详情组件
 * FlowEngine Reborn 前端项目
 */
import { ref, reactive, onMounted, computed, watch } from 'vue';
import {
  NTabs,
  NTabPane,
  NSpin,
  NButton,
  NIcon,
  NTag,
  NAvatar,
  NProgress,
  NDescriptions,
  NDescriptionsItem,
  NSpace,
  NGrid,
  NGi,
  NCard,
  NEmpty,
  useMessage,
  NScrollbar
} from 'naive-ui';
import {
  AddOutline,
  PersonOutline,
  DocumentTextOutline,
  FolderOutline,
  CheckmarkCircleOutline,
  TimeOutline
} from '@vicons/ionicons5';;;
import type { Project, ProjectMember, ProjectStage, Task, FileInfo, Discussion } from '../types';
import { PROJECT_STATUS_MAP } from '../types';
import {
  fetchProjectDetail,
  fetchProjectMemberList,
  fetchProjectStageList,
  fetchProjectTaskList,
  fetchProjectFileList,
  fetchProjectDiscussionList,
  fetchProjectUpdate,
  fetchProjectMemberAdd,
  fetchProjectMemberRemove,
  fetchProjectStageCreate,
  fetchProjectStageDelete
} from '../api';

const props = defineProps<{
  project: Project;
}>();

const emit = defineEmits<{
  (e: 'update'): void;
  (e: 'close'): void;
}>();

const message = useMessage();

/** 数据状态 */
const loading = ref(false);
const detailLoading = ref(false);
const projectDetail = ref<Project | null>(null);
const members = ref<ProjectMember[]>([]);
const stages = ref<ProjectStage[]>([]);
const tasks = ref<Task[]>([]);
const files = ref<FileInfo[]>([]);
const discussions = ref<Discussion[]>([]);

/** 激活的标签页 */
const activeTab = ref('overview');

/** 成员角色选项 */
const memberRoleOptions = [
  { label: '所有者', value: 'owner' },
  { label: '管理员', value: 'manager' },
  { label: '成员', value: 'member' },
  { label: '观察者', value: 'viewer' }
];

/** 项目统计 */
const projectStats = computed(() => ({
  totalTasks: tasks.value.length,
  completedTasks: tasks.value.filter(t => t.status === 9).length,
  memberCount: members.value.length,
  fileCount: files.value.length,
  discussionCount: discussions.value.length
}));

/** 加载项目详情 */
async function loadProjectDetail() {
  if (!props.project?.id) return;
  
  detailLoading.value = true;
  try {
    const res = await fetchProjectDetail(props.project.id);
    if (res.data?.data) {
      projectDetail.value = res.data.data;
    } else {
      projectDetail.value = props.project;
    }
  } catch (error) {
    console.error('Load project detail error:', error);
    projectDetail.value = props.project;
  } finally {
    detailLoading.value = false;
  }
}

/** 加载项目成员 */
async function loadMembers() {
  if (!props.project?.id) return;
  
  try {
    const res = await fetchProjectMemberList(props.project.id);
    if (res.data?.data) {
      members.value = res.data.data || [];
    }
  } catch (error) {
    console.error('Load members error:', error);
  }
}

/** 加载项目阶段 */
async function loadStages() {
  if (!props.project?.id) return;
  
  try {
    const res = await fetchProjectStageList(props.project.id);
    if (res.data?.data) {
      stages.value = res.data.data || [];
    }
  } catch (error) {
    console.error('Load stages error:', error);
  }
}

/** 加载项目任务 */
async function loadTasks() {
  if (!props.project?.id) return;
  
  try {
    const res = await fetchProjectTaskList(props.project.id, { pageSize: 50 });
    if (res.data?.data) {
      tasks.value = res.data.data.list || [];
    }
  } catch (error) {
    console.error('Load tasks error:', error);
  }
}

/** 加载项目文件 */
async function loadFiles() {
  if (!props.project?.id) return;
  
  try {
    const res = await fetchProjectFileList(props.project.id, { pageSize: 20 });
    if (res.data?.data) {
      files.value = res.data.data.list || [];
    }
  } catch (error) {
    console.error('Load files error:', error);
  }
}

/** 加载项目讨论 */
async function loadDiscussions() {
  if (!props.project?.id) return;
  
  try {
    const res = await fetchProjectDiscussionList(props.project.id, { pageSize: 20 });
    if (res.data?.data) {
      discussions.value = res.data.data.list || [];
    }
  } catch (error) {
    console.error('Load discussions error:', error);
  }
}

/** 加载所有数据 */
async function loadAllData() {
  loading.value = true;
  try {
    await Promise.all([
      loadProjectDetail(),
      loadMembers(),
      loadStages(),
      loadTasks(),
      loadFiles(),
      loadDiscussions()
    ]);
  } finally {
    loading.value = false;
  }
}

/** 获取状态配置 */
function getStatusConfig(status: string) {
  return PROJECT_STATUS_MAP[status as keyof typeof PROJECT_STATUS_MAP] || { label: status, color: 'default' };
}

/** 获取成员角色标签 */
function getMemberRoleTag(role: string) {
  const config: Record<string, { type: 'error' | 'warning' | 'info' | 'success'; text: string }> = {
    owner: { type: 'error', text: '所有者' },
    manager: { type: 'warning', text: '管理员' },
    member: { type: 'info', text: '成员' },
    viewer: { type: 'default', text: '观察者' }
  };
  return config[role] || { type: 'default', text: role };
}

/** 任务状态文本 */
function getTaskStatusText(status: number): string {
  const statusMap: Record<number, string> = {
    0: '未分配',
    1: '未开始',
    2: '进行中',
    3: '已延期',
    4: '暂停',
    5: '已完成',
    9: '已完成'
  };
  return statusMap[status] || '未知';
}

/** 监听项目变化 */
watch(() => props.project, () => {
  if (props.project?.id) {
    loadAllData();
  }
}, { immediate: true });

/** 生命周期 */
onMounted(() => {
  loadAllData();
});

const formatFileSize = (size?: number) => {
  if (!size) return '-';
  return (size / 1024).toFixed(1);
};
</script>

<template>
  <div class="project-detail">
    <NSpin :show="loading">
      <!-- 项目基本信息 -->
      <NCard title="项目信息" size="small" class="detail-card">
        <NDescriptions :column="2" label-placement="left" size="small">
          <NDescriptionsItem label="项目名称">
            <span class="project-name">
              <span
                class="color-dot"
                :style="{ backgroundColor: projectDetail?.color || '#1890ff' }"
              ></span>
              {{ projectDetail?.name || project?.name }}
            </span>
          </NDescriptionsItem>
          <NDescriptionsItem label="项目状态">
            <NTag :type="getStatusConfig(projectDetail?.status || project?.status || '').color as any" size="small">
              {{ getStatusConfig(projectDetail?.status || project?.status || '').label }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="开始日期">
            {{ projectDetail?.startDate || project?.startDate || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="结束日期">
            {{ projectDetail?.endDate || project?.endDate || '-' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="负责人">
            <NSpace size="small">
              <NAvatar
                v-if="projectDetail?.leaderName || project?.leaderName"
                :size="24"
                :src="projectDetail?.leaderAvatar || project?.leaderAvatar"
                round
              >
                {{ (projectDetail?.leaderName || project?.leaderName)?.charAt(0) }}
              </NAvatar>
              <span>{{ projectDetail?.leaderName || project?.leaderName || '-' }}</span>
            </NSpace>
          </NDescriptionsItem>
          <NDescriptionsItem label="项目进度">
            <NProgress
              type="line"
              :percentage="projectDetail?.progress || project?.progress || 0"
              :height="16"
              :color="projectDetail?.color || '#1890ff'"
            />
          </NDescriptionsItem>
          <NDescriptionsItem label="项目描述" :span="2">
            {{ projectDetail?.description || project?.description || '暂无描述' }}
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>

      <!-- 统计概览 -->
      <NCard title="数据概览" size="small" class="detail-card">
        <NGrid :cols="4" :x-gap="16">
          <NGi>
            <div class="stat-item">
              <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
              <div class="stat-content">
                <div class="stat-value">{{ projectStats.totalTasks }}</div>
                <div class="stat-label">总任务数</div>
              </div>
            </div>
          </NGi>
          <NGi>
            <div class="stat-item">
              <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              <div class="stat-content">
                <div class="stat-value">{{ projectStats.completedTasks }}</div>
                <div class="stat-label">已完成</div>
              </div>
            </div>
          </NGi>
          <NGi>
            <div class="stat-item">
              <NIcon aria-hidden="true"><PersonOutline /></NIcon>
              <div class="stat-content">
                <div class="stat-value">{{ projectStats.memberCount }}</div>
                <div class="stat-label">成员数</div>
              </div>
            </div>
          </NGi>
          <NGi>
            <div class="stat-item">
              <NIcon aria-hidden="true"><FolderOutline /></NIcon>
              <div class="stat-content">
                <div class="stat-value">{{ projectStats.fileCount }}</div>
                <div class="stat-label">文件数</div>
              </div>
            </div>
          </NGi>
        </NGrid>
      </NCard>

      <!-- 标签页内容 -->
      <NCard class="detail-card" body-style="padding: 0;">
        <NTabs v-model:value="activeTab" type="line" animated>
          <!-- 阶段管理 -->
          <NTabPane name="stages" tab="阶段管理">
            <div class="tab-content">
              <div class="tab-header">
                <span>项目阶段</span>
                <NButton size="small" type="primary" quaternary>
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  添加阶段
                </NButton>
              </div>
              <NEmpty v-if="stages.length === 0" description="暂无阶段" />
              <div v-else class="stage-list">
                <div v-for="stage in stages" :key="stage.id" class="stage-item">
                  <div class="stage-name">{{ stage.stageName }}</div>
                  <div class="stage-info">
                    <span>任务: {{ stage.taskCount || 0 }}</span>
                    <span v-if="stage.startDate"> {{ stage.startDate }}</span>
                    <span v-if="stage.endDate"> - {{ stage.endDate }}</span>
                  </div>
                </div>
              </div>
            </div>
          </NTabPane>

          <!-- 任务列表 -->
          <NTabPane name="tasks" tab="任务列表">
            <div class="tab-content">
              <div class="tab-header">
                <span>项目任务</span>
                <NButton size="small" type="primary" quaternary>
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  创建任务
                </NButton>
              </div>
              <NEmpty v-if="tasks.length === 0" description="暂无任务" />
              <div v-else class="task-list">
                <div v-for="task in tasks.slice(0, 10)" :key="task.id" class="task-item">
                  <div class="task-title">{{ task.title }}</div>
                  <div class="task-meta">
                    <NTag size="small">{{ getTaskStatusText(task.status) }}</NTag>
                    <span v-if="task.deadline" class="task-deadline">
                      <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                      {{ task.deadline }}
                    </span>
                  </div>
                </div>
                <div v-if="tasks.length > 10" class="more-tasks">
                  还有 {{ tasks.length - 10 }} 个任务...
                </div>
              </div>
            </div>
          </NTabPane>

          <!-- 成员管理 -->
          <NTabPane name="members" tab="成员管理">
            <div class="tab-content">
              <div class="tab-header">
                <span>项目成员</span>
                <NButton size="small" type="primary" quaternary>
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  添加成员
                </NButton>
              </div>
              <NEmpty v-if="members.length === 0" description="暂无成员" />
              <div v-else class="member-list">
                <div v-for="member in members" :key="member.id" class="member-item">
                  <NAvatar :size="40" :src="member.userAvatar" round>
                    {{ member.userName?.charAt(0) }}
                  </NAvatar>
                  <div class="member-info">
                    <div class="member-name">{{ member.userName }}</div>
                    <NTag :type="getMemberRoleTag(member.role).type" size="small">
                      {{ getMemberRoleTag(member.role).text }}
                    </NTag>
                  </div>
                </div>
              </div>
            </div>
          </NTabPane>

          <!-- 文件管理 -->
          <NTabPane name="files" tab="文件管理">
            <div class="tab-content">
              <div class="tab-header">
                <span>项目文件</span>
                <NButton size="small" type="primary" quaternary>
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  上传文件
                </NButton>
              </div>
              <NEmpty v-if="files.length === 0" description="暂无文件" />
              <div v-else class="file-list">
                <div v-for="file in files" :key="file.id" class="file-item">
                  <NIcon aria-hidden="true"><DocumentTextOutline /></NIcon>
                  <div class="file-info">
                    <div class="file-name">{{ file.fileName }}</div>
                    <div class="file-size" v-if="file.fileSize">
                      {{ formatFileSize(file.fileSize) }} KB
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </NTabPane>

          <!-- 讨论区 -->
          <NTabPane name="discussions" tab="讨论区">
            <div class="tab-content">
              <div class="tab-header">
                <span>项目讨论</span>
                <NButton size="small" type="primary" quaternary>
                  <template #icon>
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                  </template>
                  发布讨论
                </NButton>
              </div>
              <NEmpty v-if="discussions.length === 0" description="暂无讨论" />
              <div v-else class="discussion-list">
                <div v-for="discussion in discussions" :key="discussion.id" class="discussion-item">
                  <NAvatar :size="32" :src="discussion.creatorAvatar" round>
                    {{ discussion.creatorName?.charAt(0) }}
                  </NAvatar>
                  <div class="discussion-content">
                    <div class="discussion-header">
                      <span class="discussion-author">{{ discussion.creatorName }}</span>
                      <span class="discussion-time">{{ discussion.createTime }}</span>
                    </div>
                    <div class="discussion-text">{{ discussion.content }}</div>
                  </div>
                </div>
              </div>
            </div>
          </NTabPane>
        </NTabs>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.project-detail {
  padding: 16px;
}

.detail-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.project-name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.color-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.stat-content {
  flex: 1;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  color: #262626;
}

.stat-label {
  font-size: 12px;
  color: #8c8c8c;
}

.tab-content {
  padding: 16px;
  min-height: 200px;
}

.tab-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  font-weight: 600;
}

.stage-list,
.task-list,
.member-list,
.file-list,
.discussion-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stage-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.stage-name {
  font-weight: 500;
}

.stage-info {
  font-size: 12px;
  color: #8c8c8c;
}

.task-item {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.task-title {
  font-weight: 500;
  margin-bottom: 8px;
}

.task-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}

.task-deadline {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #8c8c8c;
}

.more-tasks {
  text-align: center;
  padding: 12px;
  color: #8c8c8c;
  font-size: 12px;
}

.member-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.member-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.member-name {
  font-weight: 500;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.file-info {
  flex: 1;
}

.file-name {
  font-weight: 500;
}

.file-size {
  font-size: 12px;
  color: #8c8c8c;
}

.discussion-item {
  display: flex;
  gap: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.discussion-content {
  flex: 1;
}

.discussion-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}

.discussion-author {
  font-weight: 500;
}

.discussion-time {
  font-size: 12px;
  color: #8c8c8c;
}

.discussion-text {
  color: #666;
  line-height: 1.5;
}
</style>
