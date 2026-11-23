<script setup lang="ts">
/**
 * 项目详情页面
 *
 * 功能说明：
 * 1. 项目概览信息展示
 * 2. 项目成员显示
 * 3. 里程碑展示
 * 4. 甘特图/表格视图切换
 * 5. 评论功能
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NPopover,
  NProgress,
  NRate,
  NScrollbar,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  CheckmarkCircleOutline,
  PauseOutline,
  PersonOutline,
  PlayOutline,
  RefreshOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { CommentChildren, GanttChart, ProjectContractTab, StageManager, TableGantt } from './components';
import type { ProjectDetail, ProjectMember } from './types';
import { fetchProjectManagementDetail, fetchProjectRelation, updateProjectStatus } from './api';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const route = useRoute();
const router = useRouter();
const message = useMessage();

/** 项目ID */
const projectId = computed(() => route.query.projectId as string);

/** 项目详情数据 */
const projectDetail = ref<ProjectDetail | null>(null);

/** 加载状态 */
const loading = ref(false);

/** 提交状态 */
const submitting = ref(false);

/** 当前Tab */
const currentTab = ref('overview');

/** 父项目列表 */
const parentProjects = ref<Array<{ id: string; name: string }>>([]);

/** 子项目列表 */
const childrenProjects = ref<Array<{ id: string; name: string }>>([]);

/** 甘特图模型ID */
const ganttModelId = computed(() => {
  if (projectDetail.value?.nodeList?.[0]?.modelId) {
    return projectDetail.value.nodeList[0].modelId;
  }
  return projectDetail.value?.parentStageId || null;
});

/** 成员分类 */
const memberCategory = computed(() => {
  if (!projectDetail.value?.oaProjectMemberList) {
    return {
      directors: [],
      monitors: [],
      copyUsers: [],
      members: []
    };
  }

  const members = projectDetail.value.oaProjectMemberList;
  return {
    directors: members.filter(m => m.type === '2'),
    monitors: members.filter(m => m.type === '5'),
    copyUsers: members.filter(m => m.type === '10'),
    members: members.filter(m => m.type === '3')
  };
});

/** 获取状态类型 */
function getStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    '0': 'default',
    '1': 'info',
    '2': 'error',
    '3': 'success',
    '4': 'warning'
  };
  return map[status || '0'] || 'default';
}

/** 获取状态文本 */
function getStatusText(status?: string): string {
  const map: Record<string, string> = {
    '0': '未开始',
    '1': '进行中',
    '2': '已超时',
    '3': '已完成',
    '4': '已暂停'
  };
  return map[status || '0'] || '未知';
}

/** 获取紧急程度类型 */
function getEmergencyType(level?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    '1': 'default',
    '2': 'warning',
    '3': 'error'
  };
  return map[level || '1'] || 'default';
}

/** 获取紧急程度文本 */
function getEmergencyText(level?: string): string {
  const map: Record<string, string> = {
    '1': '一般',
    '2': '紧急',
    '3': '紧急重要'
  };
  return map[level || '1'] || '一般';
}

/** 加载项目详情 */
async function loadProjectDetail() {
  if (!projectId.value) {
    message.warning('缺少项目ID');
    return;
  }

  loading.value = true;

  try {
    const res = await fetchProjectManagementDetail(projectId.value);
    if (res?.code === '0' || res?.code === 0) {
      projectDetail.value = res.data;

      // 加载父子项目关系
      await Promise.all([loadParentProjects(), loadChildrenProjects()]);
    }
  } catch (error) {
    console.error('加载项目详情失败:', error);
    message.error('加载项目详情失败');
  } finally {
    loading.value = false;
  }
}

/** 加载父项目列表 */
async function loadParentProjects() {
  if (!projectId.value) return;

  try {
    const res = await fetchProjectRelation('children', projectId.value);
    if (res?.code === '0') {
      parentProjects.value = res.data || [];
    }
  } catch (error) {
    console.error('加载父项目失败:', error);
  }
}

/** 加载子项目列表 */
async function loadChildrenProjects() {
  if (!projectId.value) return;

  try {
    const res = await fetchProjectRelation('parent', projectId.value);
    if (res?.code === '0') {
      childrenProjects.value = res.data || [];
    }
  } catch (error) {
    console.error('加载子项目失败:', error);
  }
}

/** 更新项目状态 */
async function handleUpdateStatus(status: string) {
  if (!projectId.value) return;

  submitting.value = true;

  try {
    await updateProjectStatus(projectId.value, status);
    message.success('状态更新成功');
    await loadProjectDetail();
  } catch (error) {
    console.error('更新状态失败:', error);
    message.error('更新状态失败');
  } finally {
    submitting.value = false;
  }
}

/** 暂停项目 */
function handlePause() {
  handleUpdateStatus('4');
}

/** 启动/继续项目 */
function handleResume() {
  const status = projectDetail.value?.status === '4' ? '1' : '1';
  handleUpdateStatus(status);
}

/** 完成项目 */
function handleComplete() {
  handleUpdateStatus('3');
}

/** 跳转项目详情 */
function goToProjectDetail(id: string) {
  router.push({ name: 'projectdetails', query: { projectId: id } });
}

/** 刷新数据 */
async function handleRefresh() {
  await loadProjectDetail();
  message.success('刷新成功');
}

/** 监听路由参数变化 */
watch(
  projectId,
  () => {
    loadProjectDetail();
  },
  { immediate: true }
);

/** 组件挂载时加载数据 */
onMounted(() => {
  if (projectId.value) {
    loadProjectDetail();
  }
});
</script>

<template>
  <div class="project-details-page">
    <NSpin :show="loading">
      <div v-if="!projectId" class="no-project">
        <NEmpty description="缺少项目ID，请从项目列表进入">
          <template #extra>
            <NButton type="primary" @click="router.push('/project/list')">返回项目列表</NButton>
          </template>
        </NEmpty>
      </div>

      <div v-else-if="!projectDetail && !loading" class="no-project">
        <NEmpty description="未找到项目信息">
          <template #extra>
            <NButton type="primary" @click="handleRefresh">刷新</NButton>
          </template>
        </NEmpty>
      </div>

      <div v-else class="project-content">
        <!-- 顶部操作栏 -->
        <NCard :bordered="false" class="toolbar-card">
          <div class="toolbar">
            <div class="toolbar-left">
              <span class="project-id">流水号：{{ projectDetail?.serialNo || '-' }}</span>
              <NTag :type="getStatusType(projectDetail?.status)" round>
                {{ getStatusText(projectDetail?.status) }}
              </NTag>
              <NTag :type="getEmergencyType(projectDetail?.emergency)" size="small" round>
                {{ getEmergencyText(projectDetail?.emergency) }}
              </NTag>
              <NTag v-if="projectDetail?.type" size="small">{{ projectDetail.type }}</NTag>
              <NRate :value="projectDetail?.priority || 0" disabled size="small" />
            </div>

            <div class="toolbar-right">
              <NSpace>
                <NButton size="small" @click="handleRefresh">
                  <template #icon>
                    <NIcon :component="RefreshOutline" aria-hidden="true" />
                  </template>
                  刷新
                </NButton>
                <NButton v-if="projectDetail?.status === '4'" size="small" @click="handleResume">
                  <template #icon>
                    <NIcon :component="PlayOutline" aria-hidden="true" />
                  </template>
                  启动
                </NButton>
                <NButton v-if="projectDetail?.status !== '4'" size="small" @click="handlePause">
                  <template #icon>
                    <NIcon :component="PauseOutline" aria-hidden="true" />
                  </template>
                  暂停
                </NButton>
                <NButton v-if="projectDetail?.status !== '3'" size="small" type="success" @click="handleComplete">
                  <template #icon>
                    <NIcon :component="CheckmarkCircleOutline" aria-hidden="true" />
                  </template>
                  完成
                </NButton>
                <NButton size="small" type="primary">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  新建任务
                </NButton>
              </NSpace>
            </div>
          </div>
        </NCard>

        <!-- 主要内容区 -->
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <!-- 左侧：项目信息 -->
          <NGi :span="2">
            <NCard title="项目信息" :bordered="false">
              <div class="project-header" :style="{ borderLeftColor: projectDetail?.color || '#0088fe' }">
                <h2 class="project-title" :style="{ color: projectDetail?.color || '#333' }">
                  {{ projectDetail?.name || projectDetail?.title || '-' }}
                </h2>
              </div>

              <div class="project-meta">
                <div class="meta-item">
                  <NIcon :component="TimeOutline" aria-hidden="true" />
                  <span>开始：{{ projectDetail?.beginDate?.substring(0, 10) || '-' }}</span>
                  <span class="meta-separator">|</span>
                  <span>结束：{{ projectDetail?.endDate?.substring(0, 10) || '-' }}</span>
                </div>
                <div v-if="projectDetail?.client" class="meta-item">
                  <NIcon :component="PersonOutline" aria-hidden="true" />
                  <span>客户：{{ projectDetail.client }}</span>
                </div>
              </div>

              <!-- 成员信息 -->
              <NDivider>项目成员</NDivider>

              <div class="members-section">
                <!-- 负责人 -->
                <div v-if="memberCategory.directors.length > 0" class="member-group">
                  <span class="member-label">负责人：</span>
                  <div class="member-avatars">
                    <NPopover v-for="member in memberCategory.directors" :key="member.userId" trigger="hover">
                      <template #trigger>
                        <NAvatar
                          :size="32"
                          round
                          :src="member.userImage ? `/api${member.userImage}` : '/image/touxiang.svg'"
                        />
                      </template>
                      <div class="user-info-card">
                        <div class="user-name">{{ member.userName }}</div>
                        <div class="user-role">负责人</div>
                      </div>
                    </NPopover>
                  </div>
                </div>

                <!-- 监控人 -->
                <div v-if="memberCategory.monitors.length > 0" class="member-group">
                  <span class="member-label">监控人：</span>
                  <div class="member-avatars">
                    <NPopover v-for="member in memberCategory.monitors" :key="member.userId" trigger="hover">
                      <template #trigger>
                        <NAvatar
                          :size="32"
                          round
                          :src="member.userImage ? `/api${member.userImage}` : '/image/touxiang.svg'"
                        />
                      </template>
                      <div class="user-info-card">
                        <div class="user-name">{{ member.userName }}</div>
                        <div class="user-role">监控人</div>
                      </div>
                    </NPopover>
                  </div>
                </div>

                <!-- 成员 -->
                <div v-if="memberCategory.members.length > 0" class="member-group">
                  <span class="member-label">成员：</span>
                  <div class="member-avatars">
                    <NPopover v-for="member in memberCategory.members" :key="member.userId" trigger="hover">
                      <template #trigger>
                        <NAvatar
                          :size="32"
                          round
                          :src="member.userImage ? `/api${member.userImage}` : '/image/touxiang.svg'"
                        />
                      </template>
                      <div class="user-info-card">
                        <div class="user-name">{{ member.userName }}</div>
                        <div class="user-role">成员</div>
                      </div>
                    </NPopover>
                  </div>
                </div>
              </div>

              <!-- 项目内容 -->
              <NDivider>项目描述</NDivider>

              <div class="project-content-body">
                <div v-if="projectDetail?.comment" class="comment-html" v-html="sanitizeRichTextHtml(projectDetail.comment)"></div>
                <NEmpty v-else description="暂无项目描述" />
              </div>

              <!-- 目标列表 -->
              <NDivider v-if="projectDetail?.oaProjectTargetList?.length">项目目标</NDivider>

              <div v-if="projectDetail?.oaProjectTargetList?.length" class="target-list">
                <div v-for="(target, index) in projectDetail.oaProjectTargetList" :key="index" class="target-item">
                  <div class="target-header">
                    <span class="target-num">{{ index + 1 }}</span>
                    <span class="target-text">{{ target.target }}</span>
                  </div>
                  <div v-if="target.oaProjectTargetResultList?.length" class="sub-targets">
                    <div
                      v-for="(result, subIndex) in target.oaProjectTargetResultList"
                      :key="subIndex"
                      class="sub-target-item"
                    >
                      <span class="sub-target-num">{{ subIndex + 1 }}</span>
                      <span class="sub-target-text">{{ result.value }}</span>
                      <NTag v-if="result.status === 1" type="success" size="tiny">已完成</NTag>
                    </div>
                  </div>
                </div>
              </div>
            </NCard>

            <!-- 甘特图/表格视图 -->
            <NCard title="项目工作" :bordered="false" style="margin-top: 16px">
              <NTabs v-model:value="currentTab" type="line">
                <NTabPane name="gantt" tab="甘特图视图">
                  <GanttChart :model-id="ganttModelId" />
                </NTabPane>
                <NTabPane name="table" tab="表格视图">
                  <TableGantt :model-id="ganttModelId" />
                </NTabPane>
              </NTabs>
            </NCard>

            <!-- 关联合同 -->
            <NCard title="关联合同" :bordered="false" style="margin-top: 16px">
              <ProjectContractTab :project-id="projectId" @refresh="loadProjectDetail" />
            </NCard>

            <!-- 评论 -->
            <NCard
              v-if="projectDetail?.commentFlag === '1'"
              title="项目评论"
              :bordered="false"
              style="margin-top: 16px"
            >
              <CommentChildren :project-id="projectId" @refresh="loadProjectDetail" />
            </NCard>
          </NGi>

          <!-- 右侧：项目关系和日志 -->
          <NGi>
            <!-- 里程碑 -->
            <NCard title="里程碑" :bordered="false">
              <template #extra>
                <NButton text type="primary" size="tiny">查看全部</NButton>
              </template>
              <StageManager :parent-stage-id="projectDetail?.parentStageId" />
            </NCard>

            <!-- 项目关系 -->
            <NCard title="项目关系" :bordered="false" style="margin-top: 16px">
              <div class="relation-section">
                <div class="relation-label">父项目：</div>
                <div v-if="parentProjects.length === 0" class="relation-empty">暂无数据</div>
                <div v-else class="relation-list">
                  <span
                    v-for="item in parentProjects"
                    :key="item.id"
                    class="relation-item"
                    role="button"
                    tabindex="0"
                    @click="goToProjectDetail(item.id)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.name }}
                  </span>
                </div>
              </div>

              <NDivider />

              <div class="relation-section">
                <div class="relation-label">子项目：</div>
                <div v-if="childrenProjects.length === 0" class="relation-empty">暂无数据</div>
                <div v-else class="relation-list">
                  <span
                    v-for="item in childrenProjects"
                    :key="item.id"
                    class="relation-item"
                    role="button"
                    tabindex="0"
                    @click="goToProjectDetail(item.id)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ item.name }}
                  </span>
                </div>
              </div>
            </NCard>
          </NGi>
        </NGrid>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.project-details-page {
  padding: 16px;
  min-height: 100%;
}

.no-project {
  padding: 100px;
  text-align: center;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.project-id {
  font-size: 13px;
  color: var(--text-2);
}

.toolbar-right {
  display: flex;
  align-items: center;
}

.project-content {
  /* 内容区 */
}

:deep(.n-card) {
  border-radius: 8px;
}

.project-header {
  padding-left: 12px;
  border-left: 4px solid;
  margin-bottom: 16px;
}

.project-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.project-meta {
  display: flex;
  gap: 24px;
  margin-bottom: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.meta-separator {
  color: #e8e8e8;
}

.members-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.member-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.member-label {
  font-size: 13px;
  color: var(--text-2);
  min-width: 60px;
}

.member-avatars {
  display: flex;
  gap: -8px;
}

.member-avatars :deep(.n-avatar) {
  margin-left: -8px;
  border: 2px solid #fff;
}

.user-info-card {
  padding: 4px 0;
}

.user-name {
  font-weight: 600;
  font-size: 14px;
}

.user-role {
  font-size: 12px;
  color: var(--text-2);
}

.project-content-body {
  min-height: 100px;
}

.comment-html {
  line-height: 1.8;
}

.target-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.target-item {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.target-header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.target-num {
  width: 24px;
  height: 24px;
  background: rgb(var(--primary-color));
  color: #fff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
}

.target-text {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
}

.sub-targets {
  margin-top: 12px;
  margin-left: 36px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sub-target-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 4px;
}

.sub-target-num {
  width: 20px;
  height: 20px;
  background: var(--hover-bg-color);
  color: var(--text-2);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
}

.sub-target-text {
  flex: 1;
  font-size: 13px;
  color: var(--text-2);
}

.relation-section {
  padding: 8px 0;
}

.relation-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.relation-empty {
  font-size: 13px;
  color: var(--text-3);
  font-style: italic;
}

.relation-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.relation-item {
  padding: 4px 12px;
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.relation-item:hover {
  background: rgb(var(--primary-color));
  color: #fff;
}
</style>
