<script setup lang="ts">
/**
 * 项目列表视图
 * j前端参考: projectList.vue
 *
 * 功能说明：
 * 1. 项目列表展示（卡片/表格视图切换）
 * 2. 项目筛选、搜索、排序
 * 3. 新建项目、编辑项目、删除项目
 * 4. 批量操作
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
import {
  AddOutline,
  CopyOutline,
  CreateOutline,
  EllipsisVerticalOutline,
  EyeOutline,
  GridOutline,
  ListOutline,
  RefreshOutline,
  SearchOutline,
  TrashOutline
} from '@vicons/ionicons5';
import {
  deleteProject,
  fetchProjectDetail,
  fetchProjectList,
  fetchProjectStatistics,
  saveProject
} from '@/service/api/project';
import type { Project, ProjectQuery, ProjectStatistics } from '@/types/api/project';

const router = useRouter();
const route = useRoute();
const message = useMessage();

// 视图模式
type ViewMode = 'card' | 'table';
const viewMode = ref<ViewMode>('card');

// 加载状态
const loading = ref(false);
const submitting = ref(false);

// 项目数据
const projectList = ref<Project[]>([]);
const statistics = ref<ProjectStatistics | null>(null);
const total = ref(0);

// 搜索和筛选
const searchKeyword = ref('');
const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '规划中', value: '0' },
  { label: '进行中', value: '1' },
  { label: '已完成', value: '2' },
  { label: '已暂停', value: '3' }
];
const statusFilter = ref('');
const priorityOptions = [
  { label: '全部优先级', value: '' },
  { label: '高', value: 'high' },
  { label: '中', value: 'medium' },
  { label: '低', value: 'low' }
];
const priorityFilter = ref('');

// 新建/编辑弹窗
const showModal = ref(false);
const modalTitle = ref('新建项目');
const editingProject = ref<Project | null>(null);
const projectForm = ref({
  title: '',
  name: '',
  description: '',
  status: '1',
  priority: 'medium' as 'high' | 'medium' | 'low',
  startDate: '',
  deadline: '',
  leaderId: undefined as number | undefined,
  color: '#0088fe'
});

// 状态映射
function getStatusType(status: string | undefined): 'primary' | 'success' | 'warning' | 'error' | 'info' {
  const map: Record<string, 'primary' | 'success' | 'warning' | 'error' | 'info'> = {
    '0': 'info',
    '1': 'primary',
    '2': 'success',
    '3': 'warning'
  };
  return map[status || ''] || 'info';
}

function getStatusText(status: string | undefined): string {
  const map: Record<string, string> = {
    '0': '规划中',
    '1': '进行中',
    '2': '已完成',
    '3': '已暂停'
  };
  return map[status || ''] || '未知';
}

function getPriorityColor(priority: string | undefined): string {
  const map: Record<string, string> = {
    high: '#d03050',
    medium: '#f0a020',
    low: '#18a058'
  };
  return map[priority || ''] || '#909399';
}

// 表格列定义
const columns: DataTableColumns<Project> = [
  {
    title: '项目名称',
    key: 'title',
    width: 220,
    ellipsis: { tooltip: true },
    render(row) {
      return h('div', { class: 'project-name-cell' }, [
        h('div', {
          class: 'project-color-dot',
          style: { background: row.color || '#0088fe' }
        }),
        h(
          'span',
          {
            class: 'project-title-link',
            onClick: () => goToDetail(row)
          },
          row.title || row.name
        )
      ]);
    }
  },
  {
    title: '负责人',
    key: 'leaderName',
    width: 100,
    render(row) {
      return row.leaderName || row.createUser?.name || '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render(row) {
      return h(
        NTag,
        {
          type: getStatusType(row.status),
          size: 'small',
          round: true
        },
        { default: () => getStatusText(row.status) }
      );
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render(row) {
      if (!row.priority) return '-';
      return h(
        'div',
        {
          class: 'priority-indicator',
          style: { background: getPriorityColor(row.priority) }
        },
        getPriorityText(row.priority)
      );
    }
  },
  {
    title: '进度',
    key: 'progress',
    width: 150,
    render(row) {
      return h(NProgress, {
        type: 'line',
        percentage: row.progress || 0,
        height: 6,
        borderRadius: 3,
        fillBorderRadius: 3,
        showIndicator: true,
        indicatorPlacement: 'inside',
        status: row.status === '2' ? 'success' : 'default'
      });
    }
  },
  {
    title: '任务数',
    key: 'taskCount',
    width: 80,
    align: 'center',
    render(row) {
      return h('span', { class: 'count-badge' }, [
        h('span', { class: 'count-completed' }, row.completedTaskCount || 0),
        h('span', { class: 'count-separator' }, '/'),
        h('span', { class: 'count-total' }, row.taskCount || 0)
      ]);
    }
  },
  {
    title: '开始时间',
    key: 'startDate',
    width: 110,
    render(row) {
      return row.startDate ? row.startDate.substring(0, 10) : '-';
    }
  },
  {
    title: '截止时间',
    key: 'deadline',
    width: 110,
    render(row) {
      return row.deadline ? row.deadline.substring(0, 10) : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => goToDetail(row)
              },
              { default: () => '查看' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'warning',
                text: true,
                onClick: () => openEditModal(row)
              },
              { default: () => '编辑' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
                default: () => '确定删除该项目？'
              }
            )
          ]
        }
      );
    }
  }
];

function getPriorityText(priority: string): string {
  const map: Record<string, string> = { high: '高', medium: '中', low: '低' };
  return map[priority] || priority;
}

// 下拉操作菜单
function getActionMenu(row: Project): DropdownOption[] {
  return [
    { label: '查看详情', key: 'view', icon: () => h(NIcon, null, { component: EyeOutline }) },
    { label: '编辑项目', key: 'edit', icon: () => h(NIcon, null, { component: CreateOutline }) },
    { label: '复制项目', key: 'copy', icon: () => h(NIcon, null, { component: CopyOutline }) },
    { type: 'divider', key: 'd1' },
    { label: '删除项目', key: 'delete', icon: () => h(NIcon, null, { component: TrashOutline }) }
  ];
}

function handleAction(key: string, row: Project) {
  switch (key) {
    case 'view':
      goToDetail(row);
      break;
    case 'edit':
      openEditModal(row);
      break;
    case 'copy':
      handleCopy(row);
      break;
    case 'delete':
      handleDelete(row);
      break;
  }
}

// 加载项目列表
async function loadProjectList() {
  loading.value = true;

  try {
    const params: ProjectQuery = {
      keyword: searchKeyword.value || undefined,
      status: statusFilter.value || undefined,
      page: 1,
      pageSize: 100
    };

    const res = await fetchProjectList(params);
    if (res?.data) {
      projectList.value = res.data;
      total.value = res.data.length;
    }
  } catch (error) {
    console.error('加载项目列表失败:', error);
    message.error('加载项目列表失败');
  } finally {
    loading.value = false;
  }
}

// 加载统计数据
async function loadStatistics() {
  try {
    const res = await fetchProjectStatistics();
    if (res?.data) {
      statistics.value = res.data;
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

// 跳转项目详情
function goToDetail(project: Project) {
  router.push(`/project/detail/${project.id}`);
}

// 新建项目
function openCreateModal() {
  modalTitle.value = '新建项目';
  editingProject.value = null;
  projectForm.value = {
    title: '',
    name: '',
    description: '',
    status: '1',
    priority: 'medium',
    startDate: '',
    deadline: '',
    leaderId: undefined,
    color: '#0088fe'
  };
  showModal.value = true;
}

// 编辑项目
function openEditModal(project: Project) {
  modalTitle.value = '编辑项目';
  editingProject.value = project;
  projectForm.value = {
    title: project.title || project.name || '',
    name: project.name || '',
    description: project.description || '',
    status: project.status || '1',
    priority: project.priority || 'medium',
    startDate: project.startDate || '',
    deadline: project.deadline || '',
    leaderId: project.leaderId,
    color: project.color || '#0088fe'
  };
  showModal.value = true;
}

// 复制项目
async function handleCopy(project: Project) {
  try {
    message.success('项目复制功能开发中');
  } catch (error) {
    console.error('复制项目失败:', error);
    message.error('复制项目失败');
  }
}

// 提交表单
async function handleSubmit() {
  if (!projectForm.value.title.trim()) {
    message.warning('请输入项目名称');
    return;
  }

  submitting.value = true;

  try {
    const data = {
      id: editingProject.value?.id,
      title: projectForm.value.title,
      name: projectForm.value.name || projectForm.value.title,
      description: projectForm.value.description,
      status: projectForm.value.status,
      priority: projectForm.value.priority,
      startDate: projectForm.value.startDate,
      deadline: projectForm.value.deadline,
      leaderId: projectForm.value.leaderId,
      color: projectForm.value.color
    };

    await saveProject(data);
    message.success(editingProject.value ? '更新成功' : '创建成功');
    showModal.value = false;
    await loadProjectList();
  } catch (error) {
    console.error('保存项目失败:', error);
    message.error('保存项目失败');
  } finally {
    submitting.value = false;
  }
}

// 删除项目
async function handleDelete(project: Project) {
  try {
    await deleteProject(project.id);
    message.success('删除成功');
    await loadProjectList();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

// 搜索
async function handleSearch() {
  await loadProjectList();
}

// 筛选状态
async function handleStatusChange(status: string) {
  statusFilter.value = status;
  await loadProjectList();
}

// 刷新
async function handleRefresh() {
  await Promise.all([loadProjectList(), loadStatistics()]);
  message.success('刷新成功');
}

// 切换视图
function toggleViewMode(mode: ViewMode) {
  viewMode.value = mode;
}

onMounted(async () => {
  await Promise.all([loadProjectList(), loadStatistics()]);

  // 检查 URL 参数
  if (route.query.action === 'create') {
    openCreateModal();
  }
});
</script>

<template>
  <div class="project-list-view">
    <!-- 操作栏 -->
    <NCard :bordered="false" style="border-radius: 8px; margin-bottom: 16px">
      <div class="list-toolbar">
        <div class="toolbar-left">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索项目名称"
            clearable
            style="width: 240px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
          </NInput>

          <NSelect
            v-model:value="statusFilter"
            :options="statusOptions"
            placeholder="筛选状态"
            clearable
            style="width: 120px"
            @update:value="handleStatusChange"
          />

          <NButton @click="handleSearch">
            <template #icon>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
            搜索
          </NButton>
        </div>

        <div class="toolbar-right">
          <!-- 视图切换 -->
          <NSpace>
            <NButton :type="viewMode === 'card' ? 'primary' : 'default'" quaternary @click="toggleViewMode('card')">
              <template #icon>
                <NIcon :component="GridOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton :type="viewMode === 'table' ? 'primary' : 'default'" quaternary @click="toggleViewMode('table')">
              <template #icon>
                <NIcon :component="ListOutline" aria-hidden="true" />
              </template>
            </NButton>
          </NSpace>

          <NButton @click="handleRefresh">
            <template #icon>
              <NIcon :component="RefreshOutline" aria-hidden="true" />
            </template>
            刷新
          </NButton>

          <NButton type="primary" @click="openCreateModal">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            新建项目
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- 统计卡片 -->
    <NGrid v-if="statistics" :cols="4" :x-gap="16" :y-gap="16" style="margin-bottom: 16px">
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value">{{ statistics.total }}</div>
            <div class="stat-label">项目总数</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value" style="color: #0088fe">{{ statistics.inProgress }}</div>
            <div class="stat-label">进行中</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value" style="color: #52c41a">{{ statistics.completed }}</div>
            <div class="stat-label">已完成</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value" style="color: #fa8c16">{{ statistics.delayed }}</div>
            <div class="stat-label">延期项目</div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 列表/卡片视图 -->
    <NCard :bordered="false" style="border-radius: 8px">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && projectList.length === 0" description="暂无项目" />

        <!-- 表格视图 -->
        <NDataTable
          v-else-if="viewMode === 'table'"
          :columns="columns"
          :data="projectList"
          :loading="loading"
          :row-key="(row: Project) => row.id"
          :pagination="true"
          :page-sizes="[10, 20, 50]"
          :scroll-x="1200"
          striped
        />

        <!-- 卡片视图 -->
        <NGrid v-else :cols="4" :x-gap="16" :y-gap="16">
          <NGi v-for="project in projectList" :key="project.id">
            <div
              class="project-card"
              role="button"
              tabindex="0"
              @click="goToDetail(project)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="card-header" :style="{ background: project.color || '#0088fe' }">
                <div class="card-title">{{ project.title || project.name }}</div>
                <NDropdown
                  :options="getActionMenu(project)"
                  trigger="click"
                  @select="key => handleAction(key, project)"
                  @click.stop
                >
                  <NButton quaternary circle size="small" @click.stop>
                    <template #icon>
                      <NIcon :component="EllipsisVerticalOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </NDropdown>
              </div>
              <div class="card-body">
                <div class="project-desc">{{ project.description || '暂无描述' }}</div>
                <div class="project-progress">
                  <div class="progress-header">
                    <span>进度</span>
                    <span>{{ project.progress || 0 }}%</span>
                  </div>
                  <NProgress
                    type="line"
                    :percentage="project.progress || 0"
                    :height="6"
                    :border-radius="3"
                    :show-indicator="false"
                    :status="project.status === '2' ? 'success' : 'default'"
                  />
                </div>
                <div class="project-meta">
                  <div class="meta-left">
                    <NTag :type="getStatusType(project.status)" size="small" round>
                      {{ getStatusText(project.status) }}
                    </NTag>
                    <span
                      v-if="project.priority"
                      class="priority-tag"
                      :style="{ background: getPriorityColor(project.priority) }"
                    >
                      {{ getPriorityText(project.priority) }}
                    </span>
                  </div>
                  <div class="meta-right">
                    <span class="task-count">{{ project.taskCount || 0 }} 任务</span>
                  </div>
                </div>
              </div>
            </div>
          </NGi>
        </NGrid>
      </NSpin>
    </NCard>

    <!-- 新建/编辑项目弹窗 -->
    <NModal
      v-model:show="showModal"
      preset="dialog"
      :title="modalTitle"
      style="width: 560px"
      positive-text="确定"
      negative-text="取消"
      :loading="submitting"
      @positive-click="handleSubmit"
      @negative-click="showModal = false"
    >
      <NForm :model="projectForm" label-placement="left" label-width="90">
        <NFormItem label="项目名称" path="title" required>
          <NInput v-model:value="projectForm.title" placeholder="请输入项目名称" />
        </NFormItem>
        <NFormItem label="项目描述" path="description">
          <NInput v-model:value="projectForm.description" type="textarea" placeholder="请输入项目描述" :rows="3" />
        </NFormItem>
        <NFormItem label="项目状态" path="status">
          <NSelect
            v-model:value="projectForm.status"
            :options="statusOptions.filter(o => o.value)"
            placeholder="请选择状态"
          />
        </NFormItem>
        <NFormItem label="优先级" path="priority">
          <NSelect
            v-model:value="projectForm.priority"
            :options="priorityOptions.filter(o => o.value)"
            placeholder="请选择优先级"
          />
        </NFormItem>
        <NFormItem label="项目颜色" path="color">
          <NInput v-model:value="projectForm.color" type="color" style="width: 80px" />
        </NFormItem>
        <NFormItem label="开始时间" path="startDate">
          <NInput v-model:value="projectForm.startDate" type="date" placeholder="请选择开始时间" />
        </NFormItem>
        <NFormItem label="截止时间" path="deadline">
          <NInput v-model:value="projectForm.deadline" type="date" placeholder="请选择截止时间" />
        </NFormItem>
      </NForm>
    </NModal>
  </div>
</template>

<style scoped>
.project-list-view {
  padding: 16px;
  min-height: 100%;
}

.list-toolbar {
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

.stat-item {
  text-align: center;
  padding: 8px;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}

.project-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  height: 100%;
  display: flex;
  flex-direction: column;
}

.project-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 16px;
  color: #fff;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-body {
  padding: 16px;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.project-desc {
  font-size: 13px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex-shrink: 0;
}

.project-progress {
  flex-shrink: 0;
}

.progress-header {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-3);
  margin-bottom: 6px;
}

.project-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: auto;
}

.meta-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.meta-right {
  font-size: 12px;
  color: var(--text-2);
}

.task-count {
  background: var(--hover-bg-color);
  padding: 2px 8px;
  border-radius: 4px;
}

.priority-tag {
  font-size: 11px;
  color: #fff;
  padding: 2px 6px;
  border-radius: 4px;
}

:deep(.project-name-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.project-color-dot) {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

:deep(.project-title-link) {
  color: rgb(var(--primary-color));
  cursor: pointer;
}

:deep(.project-title-link:hover) {
  text-decoration: underline;
}

:deep(.priority-indicator) {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  color: #fff;
}

:deep(.count-badge) {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 13px;
}

:deep(.count-completed) {
  color: #52c41a;
  font-weight: 500;
}

:deep(.count-separator) {
  color: var(--text-3);
}

:deep(.count-total) {
  color: var(--text-2);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
