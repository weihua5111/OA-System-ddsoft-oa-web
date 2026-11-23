<script setup lang="ts">
/**
 * 项目管理面板组件
 * j前端参考: 旧tr\src\views\projectManagement\projectManagement.vue
 *
 * 功能说明：
 * 1. 项目状态统计（未开始/进行中/已超时/已暂停/已完成）
 * 2. 项目卡片列表展示
 * 3. 项目类型筛选（全部/我新建的/我参与的/我负责的/我监控的/抄送我的）
 * 4. 项目搜索
 * 5. 列表视图/宫格视图切换
 * 6. 点击查看详情
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPopover,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  ChevronForwardOutline,
  CreateOutline,
  GridOutline,
  ListOutline,
  PersonAddOutline,
  RefreshOutline,
  SearchOutline
} from '@vicons/ionicons5';
import PanelContainer from '../components/PanelContainer.vue';
import type { Project, ProjectMember } from './mock-data';
import { mockProjectCount, mockProjectList } from './mock-data';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const projects = ref<Project[]>([]);
const projectCount = ref({
  all: 0,
  notStarted: 0,
  ongoing: 0,
  timedOut: 0,
  paused: 0,
  completed: 0,
  sum: 0
});

// 计算百分比
const notStartedPercent = computed(() => calculatePercent(projectCount.value.notStarted));
const ongoingPercent = computed(() => calculatePercent(projectCount.value.ongoing));
const timedOutPercent = computed(() => calculatePercent(projectCount.value.timedOut));
const pausedPercent = computed(() => calculatePercent(projectCount.value.paused));
const completedPercent = computed(() => calculatePercent(projectCount.value.completed));

function calculatePercent(count: number): number {
  const total = projectCount.value.sum || projectCount.value.all;
  if (total === 0) return 0;
  return Number(((count / total) * 100).toFixed(1));
}

// 项目类型筛选选项
const joinTypeOptions = [
  { label: '全部项目', value: '' },
  { label: '我新建的', value: '11' },
  { label: '我参与的', value: '3' },
  { label: '我负责的', value: '2' },
  { label: '我监控的', value: '5' },
  { label: '抄送我的', value: '10' }
];

// 视图模式
const viewMode = ref<'list' | 'block'>('block');
// 搜索条件
const queryForm = ref({
  name: '',
  type: '',
  status: ''
});

/**
 * 获取状态标签配置
 */
function getStatusTag(status: string | undefined) {
  const statusMap: Record<string, { text: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> = {
    '0': { text: '未开始', type: 'default' },
    '1': { text: '进行中', type: 'info' },
    '2': { text: '已超时', type: 'error' },
    '3': { text: '已完成', type: 'success' },
    '4': { text: '已暂停', type: 'warning' }
  };
  return statusMap[status || ''] || { text: '未知', type: 'default' };
}

/**
 * 获取状态颜色
 */
function getStatusColor(status: string | undefined): string {
  const map: Record<string, string> = {
    '0': '#85888f',
    '1': '#1890ff',
    '2': '#ff0e00',
    '3': '#6cb834',
    '4': '#d99a39'
  };
  return map[status || ''] || '#85888f';
}

/**
 * 获取优先级颜色
 */
function getPriorityColor(priority: string | undefined): string {
  const map: Record<string, string> = {
    high: '#d03050',
    medium: '#f0a020',
    low: '#18a058'
  };
  return map[priority || ''] || '#909399';
}

/**
 * 跳转项目详情
 */
function goToDetail(project: Project) {
  const href = router.resolve({
    name: 'projectdetails',
    query: { projectId: project.id }
  });
  window.open(href.href, '_blank');
}

/**
 * 获取成员列表（过滤类型为3的项目成员）
 */
function getMemberList(members: ProjectMember[]): ProjectMember[] {
  if (!members) return [];
  return members.filter(m => m.type === '3').slice(0, 4);
}

/**
 * 加载项目列表
 */
async function loadProjects() {
  loading.value = true;

  try {
    // 模拟API调用延迟
    await new Promise(resolve => setTimeout(resolve, 300));

    let filteredProjects = [...mockProjectList];

    // 搜索过滤
    if (queryForm.value.name) {
      filteredProjects = filteredProjects.filter(
        p => p.title?.includes(queryForm.value.name) || p.name?.includes(queryForm.value.name)
      );
    }

    // 类型过滤
    if (queryForm.value.type) {
      // 根据userType过滤，这里简化处理
      filteredProjects = filteredProjects.slice(0, 6);
    }

    // 状态过滤
    if (queryForm.value.status) {
      filteredProjects = filteredProjects.filter(p => p.status === queryForm.value.status);
    }

    projects.value = filteredProjects;
  } catch (error) {
    console.error('加载项目列表失败:', error);
    message.error('加载项目列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载项目统计
 */
async function loadProjectCount() {
  try {
    await new Promise(resolve => setTimeout(resolve, 200));
    projectCount.value = {
      ...mockProjectCount,
      sum: mockProjectCount.all
    };
  } catch (error) {
    console.error('加载项目统计失败:', error);
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  loadProjects();
  loadProjectCount();
}

/**
 * 新建项目
 */
function handleCreate() {
  window.open('/project/add', '_blank');
}

/**
 * 搜索
 */
function handleSearch() {
  loadProjects();
}

/**
 * 切换视图模式
 */
function handleViewChange(mode: 'list' | 'block') {
  viewMode.value = mode;
}

/**
 * 处理类型筛选变化
 */
function handleTypeChange(value: string) {
  queryForm.value.type = value;
  loadProjects();
}

// 列表视图列定义
const listColumns = [
  {
    title: '项目名称',
    key: 'title',
    width: '30%',
    ellipsis: { tooltip: true },
    render(row: Project) {
      return h(
        'div',
        {
          class: 'list-title-cell',
          style: { color: row.color || '#1890ff', cursor: 'pointer' },
          onClick: () => goToDetail(row)
        },
        row.title || row.name
      );
    }
  },
  {
    title: '项目类型',
    key: 'type',
    width: '15%',
    align: 'center' as const,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: '15%',
    align: 'center' as const,
    render(row: Project) {
      const statusInfo = getStatusTag(row.status);
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          bordered: false
        },
        () => statusInfo.text
      );
    }
  },
  {
    title: '新建时间',
    key: 'createDate',
    width: '20%',
    align: 'center' as const
  },
  {
    title: '操作',
    key: 'action',
    width: '20%',
    align: 'center' as const,
    render(row: Project) {
      return h('div', { class: 'action-cell' }, [
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'small',
            onClick: () => goToDetail(row)
          },
          () => '预览'
        ),
        h('span', { style: { margin: '0 8px', color: '#e8e8e8' } }, '|'),
        h(
          NButton,
          {
            text: true,
            type: 'primary',
            size: 'small',
            onClick: () => goToDetail(row)
          },
          () => '编辑'
        )
      ]);
    }
  }
];

onMounted(() => {
  loadProjects();
  loadProjectCount();
});
</script>

<template>
  <div class="project-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 12px; overflow: hidden">
      <!-- 状态统计头部 -->
      <div class="status-container">
        <NGrid :cols="5" :x-gap="16" :y-gap="0">
          <NGi>
            <div class="status-item">
              <div class="status-main">
                <div class="status-icon">
                  <img src="/image/projectIcon/info.png" alt="info" />
                </div>
                <div class="status-info">
                  <div class="status-num" style="color: #85888f">{{ projectCount.notStarted }}</div>
                  <div class="status-text">未开始</div>
                </div>
              </div>
              <div class="status-progress">
                <NProgress
                  type="line"
                  :percentage="notStartedPercent"
                  :show-indicator="false"
                  :height="8"
                  :border-radius="4"
                  :fill-border-radius="4"
                  color="#85888f"
                  rail-color="#f0f0f0"
                />
              </div>
            </div>
          </NGi>

          <NGi>
            <div class="status-item">
              <div class="status-main">
                <div class="status-icon">
                  <img src="/image/projectIcon/primary.png" alt="primary" />
                </div>
                <div class="status-info">
                  <div class="status-num" style="color: #1890ff">{{ projectCount.ongoing }}</div>
                  <div class="status-text">进行中</div>
                </div>
              </div>
              <div class="status-progress">
                <NProgress
                  type="line"
                  :percentage="ongoingPercent"
                  :show-indicator="false"
                  :height="8"
                  :border-radius="4"
                  :fill-border-radius="4"
                  color="#1890ff"
                  rail-color="#f0f0f0"
                />
              </div>
            </div>
          </NGi>

          <NGi>
            <div class="status-item">
              <div class="status-main">
                <div class="status-icon">
                  <img src="/image/projectIcon/timeout.png" alt="timeout" />
                </div>
                <div class="status-info">
                  <div class="status-num" style="color: #ff0e00">{{ projectCount.timedOut }}</div>
                  <div class="status-text">已超时</div>
                </div>
              </div>
              <div class="status-progress">
                <NProgress
                  type="line"
                  :percentage="timedOutPercent"
                  :show-indicator="false"
                  :height="8"
                  :border-radius="4"
                  :fill-border-radius="4"
                  color="#ff0e00"
                  rail-color="#f0f0f0"
                />
              </div>
            </div>
          </NGi>

          <NGi>
            <div class="status-item">
              <div class="status-main">
                <div class="status-icon">
                  <img src="/image/projectIcon/strop.png" alt="strop" />
                </div>
                <div class="status-info">
                  <div class="status-num" style="color: #d99a39">{{ projectCount.paused }}</div>
                  <div class="status-text">已暂停</div>
                </div>
              </div>
              <div class="status-progress">
                <NProgress
                  type="line"
                  :percentage="pausedPercent"
                  :show-indicator="false"
                  :height="8"
                  :border-radius="4"
                  :fill-border-radius="4"
                  color="#d99a39"
                  rail-color="#f0f0f0"
                />
              </div>
            </div>
          </NGi>

          <NGi>
            <div class="status-item">
              <div class="status-main">
                <div class="status-icon">
                  <img src="/image/projectIcon/success.png" alt="success" />
                </div>
                <div class="status-info">
                  <div class="status-num" style="color: #6cb834">{{ projectCount.completed }}</div>
                  <div class="status-text">已完成</div>
                </div>
              </div>
              <div class="status-progress">
                <NProgress
                  type="line"
                  :percentage="completedPercent"
                  :show-indicator="false"
                  :height="8"
                  :border-radius="4"
                  :fill-border-radius="4"
                  color="#6cb834"
                  rail-color="#f0f0f0"
                />
              </div>
            </div>
          </NGi>
        </NGrid>
      </div>

      <!-- 面板头部工具栏 -->
      <div class="panel-header">
        <div class="header-left">
          <NButton type="primary" size="small" @click="handleCreate">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            新建项目
          </NButton>
          <NButton size="small" style="margin-left: 8px" @click="handleCreate">
            <template #icon>
              <NIcon :component="PersonAddOutline" aria-hidden="true" />
            </template>
            新建空白项目
          </NButton>

          <NSelect
            v-model:value="queryForm.type"
            :options="joinTypeOptions"
            placeholder="项目类型"
            size="small"
            style="width: 120px; margin-left: 12px"
            @update:value="handleTypeChange"
          />

          <NInput
            v-model:value="queryForm.name"
            placeholder="请输入项目名称"
            size="small"
            style="width: 160px; margin-left: 12px"
            clearable
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
          </NInput>

          <NButton type="primary" size="small" style="margin-left: 8px" @click="handleSearch">搜索</NButton>
        </div>

        <div class="header-right">
          <NSpace :size="8">
            <NButton quaternary circle size="small" title="刷新" @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>

            <NButton
              :type="viewMode === 'block' ? 'primary' : 'default'"
              quaternary
              circle
              size="small"
              title="宫格视图"
              @click="handleViewChange('block')"
            >
              <template #icon>
                <NIcon :component="GridOutline" aria-hidden="true" />
              </template>
            </NButton>

            <NButton
              :type="viewMode === 'list' ? 'primary' : 'default'"
              quaternary
              circle
              size="small"
              title="列表视图"
              @click="handleViewChange('list')"
            >
              <template #icon>
                <NIcon :component="ListOutline" aria-hidden="true" />
              </template>
            </NButton>

            <NButton
              quaternary
              circle
              size="small"
              title="更多"
              @click="
                () => {
                  window.open('/project/list', '_blank');
                }
              "
            >
              <template #icon>
                <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
              </template>
            </NButton>
          </NSpace>
        </div>
      </div>

      <!-- 内容区域 -->
      <NSpin :show="loading">
        <!-- 列表视图 -->
        <div v-if="viewMode === 'list'" class="list-container">
          <NEmpty v-if="!loading && projects.length === 0" description="暂无项目" />
          <NDataTable
            v-else
            :columns="listColumns"
            :data="projects"
            :bordered="false"
            :single-line="false"
            size="small"
            :row-key="(row: Project) => row.id"
            :row-class-name="() => 'project-table-row'"
            @click-row="(row: Project) => goToDetail(row)"
          />
        </div>

        <!-- 宫格视图 -->
        <div v-else class="block-container">
          <NEmpty v-if="!loading && projects.length === 0" description="暂无项目" />

          <NGrid v-else :cols="4" :x-gap="16" :y-gap="16" class="project-grid">
            <NGi v-for="project in projects" :key="project.id">
              <div
                class="project-card"
                role="button"
                tabindex="0"
                @click="goToDetail(project)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <!-- 项目封面 -->
                <div class="card-cover">
                  <img v-if="project.cover" :src="project.cover" :alt="project.title" class="cover-image" />
                  <div v-else class="cover-placeholder">
                    <NIcon :component="CreateOutline" :size="40" aria-hidden="true" />
                  </div>
                  <!-- 类型标签 -->
                  <div class="type-badge">{{ project.type || '默认项目' }}</div>
                </div>

                <!-- 卡片内容 -->
                <div class="card-body">
                  <!-- 标题行 -->
                  <div class="card-header">
                    <div class="project-name">{{ project.title || project.name }}</div>
                    <NTag :type="getStatusTag(project.status).type" size="small" :bordered="false">
                      {{ getStatusTag(project.status).text }}
                    </NTag>
                  </div>

                  <!-- 描述 -->
                  <div v-if="project.description" class="project-desc">
                    {{ project.description }}
                  </div>

                  <!-- 进度条 -->
                  <div class="project-progress">
                    <div class="progress-header">
                      <span class="progress-label">完成进度</span>
                      <span class="progress-value">{{ project.progress || 0 }}%</span>
                    </div>
                    <NProgress
                      type="line"
                      :percentage="project.progress || 0"
                      :show-indicator="false"
                      :height="6"
                      :border-radius="3"
                      :fill-border-radius="3"
                      :color="getStatusColor(project.status)"
                      rail-color="#f0f0f0"
                    />
                  </div>

                  <!-- 项目信息 -->
                  <div class="project-meta">
                    <div class="meta-item">
                      <NIcon :component="CreateOutline" :size="12" aria-hidden="true" />
                      <span>{{ project.createDate || project.createTime || '未知' }}</span>
                    </div>
                  </div>

                  <!-- 成员列表 -->
                  <div
                    v-if="project.oaProjectMemberList && project.oaProjectMemberList.length > 0"
                    class="project-members"
                  >
                    <div class="avatar-stack">
                      <NAvatar
                        v-for="(member, index) in getMemberList(project.oaProjectMemberList)"
                        :key="member.userId"
                        :size="20"
                        :src="member.userImage ? `/api${member.userImage}` : '/image/touxiang.svg'"
                        :style="{ marginLeft: index > 0 ? '-8px' : '0', zIndex: 4 - index }"
                        round
                      />
                      <span v-if="project.oaProjectMemberList.length > 4" class="members-more">
                        +{{ project.oaProjectMemberList.length - 4 }}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- 优先级指示条 -->
                <div
                  v-if="project.priority"
                  class="priority-indicator"
                  :style="{ background: getPriorityColor(project.priority) }"
                ></div>
              </div>
            </NGi>
          </NGrid>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.project-panel {
  width: 100%;
}

/* 状态统计容器 */
.status-container {
  padding: 20px 24px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--line-color);
}

.status-item {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px 12px 12px;
  border: 1px solid var(--line-color);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.status-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.status-main {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.status-icon {
  width: 40px;
  height: 40px;
  margin-right: 12px;
  flex-shrink: 0;
}

.status-icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.status-info {
  flex: 1;
  text-align: center;
}

.status-num {
  font-weight: 600;
  font-size: 28px;
  line-height: 28px;
}

.status-text {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 4px;
  font-weight: 500;
}

.status-progress {
  padding: 0 4px;
}

/* 面板头部 */
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--line-color);
  background: var(--hover-bg-color);
  flex-wrap: wrap;
  gap: 12px;
}

.header-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.header-right {
  display: flex;
  align-items: center;
}

/* 列表容器 */
.list-container {
  padding: 0;
}

.project-table-row {
  cursor: pointer;
  transition: background-color 0.2s;
}

.project-table-row:hover {
  background-color: var(--hover-bg-color);
}

.list-title-cell {
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.action-cell {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 宫格容器 */
.block-container {
  padding: 16px;
}

.project-grid {
  max-height: 500px;
  overflow-y: auto;
}

/* 项目卡片 */
.project-card {
  position: relative;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border: 1px solid var(--line-color);
  height: 100%;
}

.project-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

/* 封面 */
.card-cover {
  position: relative;
  height: 120px;
  overflow: hidden;
  background: var(--hover-bg-color);
}

.cover-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #d9d9d9;
  background: linear-gradient(135deg, #f5f5f5 0%, #e8e8e8 100%);
}

.type-badge {
  position: absolute;
  left: 0;
  top: 0;
  background: rgb(var(--primary-color));
  color: #fff;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 4px 0 8px 0;
}

/* 卡片内容 */
.card-body {
  padding: 12px;
}

.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 8px;
  gap: 8px;
}

.project-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-desc {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 进度条 */
.project-progress {
  margin-bottom: 10px;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.progress-label {
  font-size: 11px;
  color: var(--text-3);
}

.progress-value {
  font-size: 11px;
  color: var(--text-2);
  font-weight: 500;
}

/* 项目信息 */
.project-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 11px;
  color: var(--text-3);
  margin-bottom: 8px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 成员列表 */
.project-members {
  display: flex;
  align-items: center;
  padding-top: 8px;
  border-top: 1px dashed var(--line-color);
}

.avatar-stack {
  display: flex;
  align-items: center;
}

:deep(.n-avatar) {
  border: 2px solid #fff;
}

.members-more {
  margin-left: 6px;
  font-size: 11px;
  color: var(--text-3);
}

/* 优先级指示条 */
.priority-indicator {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
}

/* 空状态 */
:deep(.n-empty) {
  padding: 40px 0;
}

/* 卡片滚动条 */
.project-grid::-webkit-scrollbar {
  width: 6px;
}

.project-grid::-webkit-scrollbar-track {
  background: var(--hover-bg-color);
  border-radius: 3px;
}

.project-grid::-webkit-scrollbar-thumb {
  background: #d9d9d9;
  border-radius: 3px;
}

.project-grid::-webkit-scrollbar-thumb:hover {
  background: #bfbfbf;
}

/* 响应式 */
@media (max-width: 1200px) {
  .project-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .project-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
