<script setup lang="ts">
/**
 * 项目管理主页
 * FlowEngine Reborn 前端项目
 * 支持列表、看板、甘特图、日历四种视图
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NSpace,
  NSelect,
  NInput,
  NButton,
  NIcon,
  NCard,
  NTabs,
  NTabPane,
  NGrid,
  NGi,
  NStatistic,
  NSpin,
  useMessage,
  NEmpty,
  NTag,
  NAvatar,
  NProgress,
  NPopconfirm,
  NModal,
  NDrawer,
  NDrawerContent,
  useDialog
} from 'naive-ui';
import {
  AddOutline,
  BarChartOutline,
  CalendarOutline,
  CheckmarkCircleOutline,
  CloudDownloadOutline,
  CreateOutline,
  EllipsisHorizontalOutline,
  GridOutline,
  ListOutline,
  PauseOutline,
  PersonOutline,
  SearchOutline,
  TimeOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { useI18n } from 'vue-i18n';
import ProjectKanban from './components/ProjectKanban.vue';
import ProjectGantt from './components/ProjectGantt.vue';
import ProjectCalendar from './components/ProjectCalendar.vue';
import ProjectStats from './components/ProjectStats.vue';
import ProjectCreate from './components/ProjectCreate.vue';
import ProjectDetail from './components/ProjectDetail.vue';
import {
  PROJECT_STATUS_MAP,
  PROJECT_STATUS_OPTIONS,
  type Project,
  type ProjectQuery,
  type ProjectStatus,
  type ViewType
} from './types';
import {
  fetchProjectArchive as archiveProject,
  fetchProjectCopy as copyProject,
  fetchProjectCreate as createProject,
  fetchProjectDelete as deleteProject,
  fetchProjectBatchDelete,
  fetchProjectDetail as getProjectDetail,
  fetchProjectList as getProjectList,
  fetchProjectStatistics as getProjectStatistics,
  fetchProjectUpdate as updateProject
} from './api';

/** 消息提示 */
const message = useMessage();
const dialog = useDialog();
const { t } = useI18n();

/** 视图相关 */
const currentView = ref<ViewType>('list');
const viewOptions = [
  { label: '列表视图', value: 'list', icon: ListOutline },
  { label: '看板视图', value: 'kanban', icon: GridOutline },
  { label: '甘特图', value: 'gantt', icon: BarChartOutline },
  { label: '日历视图', value: 'calendar', icon: CalendarOutline }
];

/** 筛选相关 */
const searchKeyword = ref('');
const filterStatus = ref<ProjectStatus | ''>('');
const activeTab = ref('all');

/** 数据相关 */
const loading = ref(false);
const projectList = ref<Project[]>([]);
const statistics = ref({
  total: 0,
  planning: 0,
  inProgress: 0,
  completed: 0,
  suspended: 0
});
const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0
});

/** 弹窗相关 */
const showCreateModal = ref(false);
const showDetailDrawer = ref(false);
const currentProject = ref<Project | null>(null);
const isEditMode = ref(false);

/** 选中项目 */
const selectedProjects = ref<string[]>([]);

/** 状态映射 */
const statusMap = PROJECT_STATUS_MAP;

/** 表格列定义 */
const columns = [
  {
    type: 'selection',
    width: 50
  },
  {
    title: '项目名称',
    key: 'name',
    width: 250,
    ellipsis: { tooltip: true },
    render: (row: Project) => {
      return h('div', { class: 'project-name-cell' }, [
        h('div', {
          class: 'project-color-dot',
          style: { backgroundColor: row.color || '#1890ff' }
        }),
        h('span', { class: 'project-name-text' }, row.name)
      ]);
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: Project) => {
      const status = statusMap[row.status];
      return h(NTag, { type: status?.color as any, size: 'small' }, { default: () => status?.label || '-' });
    }
  },
  {
    title: '进度',
    key: 'progress',
    width: 120,
    render: (row: Project) => {
      return h(NProgress, {
        type: 'line',
        percentage: row.progress || 0,
        showPercentage: true,
        height: 16,
        color: row.color || '#1890ff'
      });
    }
  },
  {
    title: '负责人',
    key: 'leaderName',
    width: 120,
    ellipsis: { tooltip: true },
    render: (row: Project) => {
      if (!row.leaderName) return '-';
      return h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NAvatar,
              { size: 'small', src: row.leaderAvatar, round: true },
              { default: () => row.leaderName?.charAt(0) }
            ),
            h('span', {}, row.leaderName)
          ]
        }
      );
    }
  },
  {
    title: '开始日期',
    key: 'startDate',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '截止日期',
    key: 'endDate',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '成员',
    key: 'memberCount',
    width: 80,
    align: 'center' as const,
    render: (row: Project) => {
      return h(
        NSpace,
        { size: 4 },
        {
          default: () => [h(NIcon, null, { default: () => h(PersonOutline) }), row.memberCount || 0]
        }
      );
    }
  },
  {
    title: '任务',
    key: 'taskCount',
    width: 80,
    align: 'center' as const,
    render: (row: Project) => {
      const completed = row.completedTaskCount || 0;
      const total = row.taskCount || 0;
      return h('span', { class: 'task-count' }, `${completed}/${total}`);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right' as const,
    render: (row: Project) => {
      const buttons = [];

      // 查看
      buttons.push(h(NButton, { size: 'tiny', onClick: () => openDetail(row) }, { default: () => '查看' }));

      // 更多操作
      buttons.push(
        h(
          NButton,
          { size: 'tiny', type: 'default', onClick: (e: MouseEvent) => handleMoreAction(e, row) },
          {
            default: () => h(NIcon, null, { default: () => h(EllipsisHorizontalOutline) })
          }
        )
      );

      return h(NSpace, { size: 4 }, { default: () => buttons });
    }
  }
];

/** 统计卡片配置 */
const statCards = computed(() => [
  {
    key: 'total',
    label: '项目总数',
    value: statistics.value.total,
    icon: ListOutline,
    color: '#1890ff'
  },
  {
    key: 'planning',
    label: '规划中',
    value: statistics.value.planning,
    icon: TimeOutline,
    color: '#faad14'
  },
  {
    key: 'inProgress',
    label: '进行中',
    value: statistics.value.inProgress,
    icon: CreateOutline,
    color: '#1890ff'
  },
  {
    key: 'completed',
    label: '已完成',
    value: statistics.value.completed,
    icon: CheckmarkCircleOutline,
    color: '#52c41a'
  },
  {
    key: 'suspended',
    label: '已暂停',
    value: statistics.value.suspended,
    icon: PauseOutline,
    color: '#8c8c8c'
  }
]);

/** 加载项目列表 */
async function loadProjectList() {
  loading.value = true;
  try {
    const params: ProjectQuery = {
      keyword: searchKeyword.value || undefined,
      status: filterStatus.value || undefined,
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };

    const res = await getProjectList(params);
    if (res.data?.data) {
      projectList.value = res.data.data.list || [];
      pagination.itemCount = res.data.data.total || 0;
    } else if (Array.isArray(res)) {
      projectList.value = res as unknown as Project[];
      pagination.itemCount = projectList.value.length;
    } else {
      projectList.value = [];
      pagination.itemCount = 0;
    }
  } catch (error) {
    message.error('加载项目列表失败');
    console.error('Load project list error:', error);
  } finally {
    loading.value = false;
  }
}

/** 加载统计数据 */
async function loadStatistics() {
  try {
    const res = await getProjectStatistics();
    if (res.data?.data) {
      statistics.value = {
        total: res.data.data.total || 0,
        planning: res.data.data.planning || 0,
        inProgress: res.data.data.inProgress || 0,
        completed: res.data.data.completed || 0,
        suspended: res.data.data.suspended || 0
      };
    }
  } catch (error) {
    console.error('Load statistics error:', error);
  }
}

/** 搜索 */
let searchTimer: number | null = null;
function handleSearch() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    pagination.page = 1;
    loadProjectList();
  }, 300);
}

/** 筛选状态变化 */
function handleStatusChange() {
  pagination.page = 1;
  loadProjectList();
}

/** 视图切换 */
function handleViewChange(view: ViewType) {
  currentView.value = view;
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.page = page;
  loadProjectList();
}

/** 打开创建/编辑弹窗 */
function openCreateModal(project?: Project) {
  if (project) {
    currentProject.value = project;
    isEditMode.value = true;
  } else {
    currentProject.value = null;
    isEditMode.value = false;
  }
  showCreateModal.value = true;
}

/** 关闭创建弹窗 */
function closeCreateModal() {
  showCreateModal.value = false;
  currentProject.value = null;
  isEditMode.value = false;
}

/** 创建/更新成功回调 */
function handleCreateSuccess() {
  closeCreateModal();
  loadProjectList();
  loadStatistics();
  message.success(isEditMode.value ? '更新项目成功' : '创建项目成功');
}

/** 打开详情抽屉 */
function openDetail(project: Project) {
  currentProject.value = project;
  showDetailDrawer.value = true;
}

/** 关闭详情抽屉 */
function closeDetail() {
  showDetailDrawer.value = false;
  currentProject.value = null;
}

/** 详情更新回调 */
function handleDetailUpdate() {
  loadProjectList();
  loadStatistics();
}

/** 更多操作 */
function handleMoreAction(e: MouseEvent, project: Project) {
  // 实现右键菜单或下拉菜单
}

/** 删除项目 */
function handleDeleteProject(project: Project) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除项目"${project.name}"吗？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteProject(project.id);
        message.success('删除成功');
        loadProjectList();
        loadStatistics();
      } catch (error) {
        message.error('删除失败');
        console.error('Delete project error:', error);
      }
    }
  });
}

/** 归档项目 */
async function handleArchiveProject(project: Project) {
  try {
    await archiveProject(project.id);
    message.success('归档成功');
    loadProjectList();
    loadStatistics();
  } catch (error) {
    message.error('归档失败');
    console.error('Archive project error:', error);
  }
}

/** 复制项目 */
async function handleCopyProject(project: Project) {
  try {
    const newId = await copyProject(project.id);
    message.success('复制成功');
    loadProjectList();
  } catch (error) {
    message.error('复制失败');
    console.error('Copy project error:', error);
  }
}

/** 批量删除 */
function handleBatchDelete() {
  if (selectedProjects.value.length === 0) {
    message.warning('请先选择要删除的项目');
    return;
  }

  dialog.warning({
    title: '确认批量删除',
    content: `确定要删除选中的 ${selectedProjects.value.length} 个项目吗？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await fetchProjectBatchDelete(selectedProjects.value);
        message.success('批量删除成功');
        selectedProjects.value = [];
        loadProjectList();
        loadStatistics();
      } catch (error) {
        message.error('批量删除失败');
        console.error('Batch delete error:', error);
      }
    }
  });
}

/** 导出项目 */
function handleExport() {
  if (selectedProjects.value.length === 1) {
    // 单项目导出
    window.open(`/oa/project/export/${selectedProjects.value[0]}`, '_blank');
  } else {
    message.warning('请选择一个项目进行导出');
  }
}

/** 选择项目 */
function handleSelectProject(keys: string[]) {
  selectedProjects.value = keys;
}

/** 获取当前选中项目ID（用于看板、甘特图、日历视图） */
const currentProjectId = computed(() => {
  if (selectedProjects.value.length === 1) {
    return selectedProjects.value[0];
  }
  return undefined;
});

/** 生命周期 */
onMounted(() => {
  loadProjectList();
  loadStatistics();
});
</script>

<template>
  <div class="oa-project-container">
    <!-- 统计卡片区域 -->
    <NCard :bordered="false" class="stats-card">
      <NGrid :cols="5" :x-gap="16" :y-gap="16" responsive="screen" :item-responsive="true">
        <NGi v-for="stat in statCards" :key="stat.key" span="0:5/800:2/1200:1">
          <div class="stat-item" :style="{ '--stat-color': stat.color }">
            <div class="stat-icon">
              <NIcon :size="24" :color="stat.color" aria-hidden="true">
                <component :is="stat.icon" />
              </NIcon>
            </div>
            <div class="stat-content">
              <div class="stat-value">{{ stat.value }}</div>
              <div class="stat-label">{{ stat.label }}</div>
            </div>
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 视图切换和筛选区域 -->
    <NCard :bordered="false" class="filter-card">
      <div class="filter-header">
        <div class="filter-left">
          <!-- 视图切换 -->
          <NSpace>
            <NButton
              v-for="view in viewOptions"
              :key="view.value"
              :type="currentView === view.value ? 'primary' : 'default'"
              :quaternary="currentView !== view.value"
              @click="handleViewChange(view.value as ViewType)"
            >
              <template #icon>
                <NIcon aria-hidden="true"><component :is="view.icon" /></NIcon>
              </template>
              {{ view.label }}
            </NButton>
          </NSpace>
        </div>

        <div class="filter-right">
          <NSpace>
            <!-- 状态筛选 -->
            <NSelect
              v-model:value="filterStatus"
              placeholder="项目状态"
              clearable
              style="width: 140px"
              :options="PROJECT_STATUS_OPTIONS"
              @update:value="handleStatusChange"
            />

            <!-- 搜索 -->
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索项目名称"
              clearable
              style="width: 200px"
              @update:value="handleSearch"
            >
              <template #prefix>
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </template>
            </NInput>

            <!-- 批量操作 -->
            <NDropdown
              v-if="selectedProjects.length > 0"
              :options="[
                {
                  label: '批量导出',
                  key: 'export',
                  icon: () => h(NIcon, null, { default: () => h(CloudDownloadOutline) })
                },
                { label: '批量删除', key: 'delete', icon: () => h(NIcon, null, { default: () => h(TrashOutline) }) }
              ]"
              @select="key => (key === 'export' ? handleExport() : handleBatchDelete())"
            >
              <NButton type="warning">已选择 {{ selectedProjects.length }} 项</NButton>
            </NDropdown>

            <!-- 新建项目 -->
            <NButton type="primary" @click="openCreateModal()">
              <template #icon>
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </template>
              新建项目
            </NButton>
          </NSpace>
        </div>
      </div>
    </NCard>

    <!-- 内容区域 -->
    <div class="content-area">
      <!-- 列表视图 -->
      <NCard v-show="currentView === 'list'" :bordered="false" class="list-card">
        <NSpin :show="loading">
          <NDataTable
            :columns="columns"
            :data="projectList"
            :pagination="pagination"
            :row-key="(row: Project) => row.id"
            :row-selection="{ checkedRowKeys: selectedProjects, onUpdateChecked: handleSelectProject }"
            :loading="loading"
            @update:page="handlePageChange"
          />
        </NSpin>

        <NEmpty v-if="!loading && projectList.length === 0" description="暂无项目" class="empty-tip">
          <template #extra>
            <NButton type="primary" @click="openCreateModal()">创建第一个项目</NButton>
          </template>
        </NEmpty>
      </NCard>

      <!-- 看板视图 -->
      <ProjectKanban v-show="currentView === 'kanban'" :project-id="currentProjectId" @open-detail="openDetail" />

      <!-- 甘特图视图 -->
      <ProjectGantt v-show="currentView === 'gantt'" :project-id="currentProjectId" @open-detail="openDetail" />

      <!-- 日历视图 -->
      <ProjectCalendar v-show="currentView === 'calendar'" :project-id="currentProjectId" @open-detail="openDetail" />
    </div>

    <!-- 创建/编辑项目弹窗 -->
    <ProjectCreate
      v-model:show="showCreateModal"
      :project="currentProject"
      :is-edit="isEditMode"
      @success="handleCreateSuccess"
    />

    <!-- 项目详情抽屉 -->
    <NDrawer v-model:show="showDetailDrawer" :width="900" placement="right">
      <NDrawerContent :title="currentProject?.name || '项目详情'" closable>
        <ProjectDetail
          v-if="currentProject"
          :project="currentProject"
          @update="handleDetailUpdate"
          @close="closeDetail"
        />
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.oa-project-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

/* 统计卡片 */
.stats-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.7));
  border-radius: 8px;
  border: 1px solid rgba(0, 0, 0, 0.05);
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.stat-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: rgba(var(--stat-color), 0.1);
}

.stat-content {
  flex: 1;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: #262626;
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: var(--text-3);
  margin-top: 4px;
}

/* 筛选卡片 */
.filter-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.filter-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

/* 内容区域 */
.content-area {
  min-height: 400px;
}

.list-card {
  border-radius: 8px;
}

.empty-tip {
  padding: 48px 0;
}

/* 表格内样式 */
.project-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.project-color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.project-name-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-count {
  font-family: 'Monaco', 'Menlo', monospace;
  font-size: 12px;
  color: var(--text-3);
}

/* 响应式 */
@media (max-width: 768px) {
  .filter-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .filter-right {
    width: 100%;
  }

  .filter-right :deep(.n-space) {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
