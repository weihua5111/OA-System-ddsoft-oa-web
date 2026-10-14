<script setup lang="ts">
/**
 * 项目管理主页
 *
 * 功能说明：
 * 1. 项目列表展示（卡片/表格视图）
 * 2. 项目筛选、搜索
 * 3. 项目统计
 * 4. 批量操作
 * 5. 新建/编辑项目
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDropdown,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NPagination,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
// 菜单/统计卡片/工具栏用到的图标统一在此导入，避免模板渲染时报
// "Property X was accessed during render but is not defined on instance"
import {
  AddOutline,
  CheckmarkCircleOutline,
  CloseOutline,
  CreateOutline,
  EllipsisVerticalOutline,
  EyeOutline,
  GridOutline,
  ListOutline,
  PauseOutline,
  PlayOutline,
  RefreshOutline,
  SearchOutline,
  TimeOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { ProjectModal } from './components';
import type { ProjectDetail, ProjectManagementStatistics } from './types';
import {
  batchDeleteProjectManagement,
  deleteProjectManagement,
  fetchProjectManagementList,
  fetchProjectManagementStatistics
} from './api';

// 说明：本文件此前被误拆成 <script setup> + 普通 <script> 两块，业务逻辑全部落在
// 普通块里。普通 <script> 不具备 setup 作用域，其中的 ref/useRouter/useMessage 既不会
// 自动暴露给模板，也不是编译宏的生效位置，属于结构性错误，故合并回单一 setup 块。

const router = useRouter();
const message = useMessage();

/** 视图模式 */
type ViewMode = 'card' | 'table';
const viewMode = ref<ViewMode>('card');

/** 加载状态 */
const loading = ref(false);

/** 项目列表 */
const projectList = ref<ProjectDetail[]>([]);

/** 统计数据 */
const statistics = ref<ProjectManagementStatistics | null>(null);

/** 总数 */
const total = ref(0);

/** 分页 */
const pagination = ref({
  pageNo: 1,
  pageSize: 12
});

/** 搜索和筛选 */
const searchKeyword = ref('');
const statusFilter = ref<string>('');
const userTypeFilter = ref<string>('');

/** 状态选项 */
const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '未开始', value: '0' },
  { label: '进行中', value: '1' },
  { label: '已超时', value: '2' },
  { label: '已完成', value: '3' },
  { label: '已暂停', value: '4' }
];

/** 参与类型选项 */
const userTypeOptions = [
  { label: '全部项目', value: '' },
  { label: '我新建的', value: '11' },
  { label: '我参与的', value: '3' },
  { label: '我负责的', value: '2' },
  { label: '我监控的', value: '5' },
  { label: '抄送我的', value: '10' }
];

/** 编辑弹窗 */
const showEditModal = ref(false);
const editingProject = ref<ProjectDetail | null>(null);

/** 批量操作 */
const showBatchTip = ref(false);
const selectedRows = ref<ProjectDetail[]>([]);
const selectedKeys = ref<(string | number)[]>([]);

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

/** 获取状态颜色 */
function getStatusColor(status?: string): string {
  const map: Record<string, string> = {
    '0': '#909399',
    '1': '#0088fe',
    '2': '#f56c6c',
    '3': '#67c23a',
    '4': '#e6a23c'
  };
  return map[status || '0'] || '#909399';
}

/** 表格列定义 */
const columns: DataTableColumns<ProjectDetail> = [
  {
    type: 'selection',
    width: 50
  },
  {
    title: '项目名称',
    key: 'name',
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
          row.name || row.title
        )
      ]);
    }
  },
  {
    title: '项目类型',
    key: 'type',
    width: 100,
    align: 'center'
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center',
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
    title: '开始时间',
    key: 'beginDate',
    width: 110,
    render(row) {
      return row.beginDate ? row.beginDate.substring(0, 10) : '-';
    }
  },
  {
    title: '结束时间',
    key: 'endDate',
    width: 110,
    render(row) {
      return row.endDate ? row.endDate.substring(0, 10) : '-';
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

/** 加载项目列表 */
async function loadProjectList() {
  loading.value = true;

  try {
    const params = {
      name: searchKeyword.value || undefined,
      status: statusFilter.value || undefined,
      userType: userTypeFilter.value || undefined,
      pageNo: pagination.value.pageNo,
      pageSize: pagination.value.pageSize
    };

    const res = await fetchProjectManagementList(params);
    if (res?.code === 0) {
      // 处理分页数据结构
      const data = res.data as any;
      if (data?.records) {
        projectList.value = data.records || [];
        pagination.value.total = data.total || data.records.length || 0;
        total.value = pagination.value.total;
      } else if (Array.isArray(data)) {
        projectList.value = data;
        total.value = data.length;
      } else {
        projectList.value = [];
        total.value = 0;
      }
    } else {
      console.error('API返回错误:', res?.msg || '未知错误');
      projectList.value = [];
    }
  } catch (error) {
    console.error('加载项目列表失败:', error);
    message.error('加载项目列表失败');
  } finally {
    loading.value = false;
  }
}

/** 加载统计数据 */
async function loadStatistics() {
  try {
    const res = await fetchProjectManagementStatistics();
    if (res?.code === 0) {
      const data = res.data as any;
      statistics.value = {
        total: data.total || 0,
        notStarted: data.notStarted || data.planning || 0,
        ongoing: data.ongoing || data.inProgress || 0,
        timedOut: data.timedOut || data.delayed || 0,
        done: data.done || data.completed || 0,
        paused: data.paused || 0
      } as ProjectManagementStatistics;
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

/** 跳转项目详情 */
function goToDetail(project: ProjectDetail) {
  router.push({ name: 'projectdetails', query: { projectId: project.id } });
}

/** 新建项目 */
function openCreateModal() {
  editingProject.value = null;
  showEditModal.value = true;
}

/** 编辑项目 */
function openEditModal(project: ProjectDetail) {
  editingProject.value = project;
  showEditModal.value = true;
}

/** 删除项目 */
async function handleDelete(project: ProjectDetail) {
  try {
    await deleteProjectManagement(project.id);
    message.success('删除成功');
    await loadProjectList();
    await loadStatistics();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

/** 批量删除 */
async function handleBatchDelete() {
  if (selectedKeys.value.length === 0) {
    message.warning('请先选择要删除的项目');
    return;
  }

  try {
    await batchDeleteProjectManagement(selectedKeys.value.join(','));
    message.success(`成功删除 ${selectedKeys.value.length} 个项目`);
    selectedKeys.value = [];
    selectedRows.value = [];
    await loadProjectList();
    await loadStatistics();
  } catch (error) {
    console.error('批量删除失败:', error);
    message.error('批量删除失败');
  }
}

/** 搜索 */
async function handleSearch() {
  pagination.value.pageNo = 1;
  await loadProjectList();
}

/** 状态筛选 */
async function handleStatusChange(status: string) {
  statusFilter.value = status;
  pagination.value.pageNo = 1;
  await loadProjectList();
}

/** 参与类型筛选 */
async function handleUserTypeChange(type: string) {
  userTypeFilter.value = type;
  pagination.value.pageNo = 1;
  await loadProjectList();
}

/** 刷新 */
async function handleRefresh() {
  await Promise.all([loadProjectList(), loadStatistics()]);
  message.success('刷新成功');
}

/** 切换视图 */
function toggleViewMode(mode: ViewMode) {
  viewMode.value = mode;
}

/** 取消选择 */
function cancelSelect() {
  selectedKeys.value = [];
  selectedRows.value = [];
}

/** 分页变化 */
async function handlePageChange(page: number) {
  pagination.value.pageNo = page;
  await loadProjectList();
}

/** 每页条数变化 */
async function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.pageNo = 1;
  await loadProjectList();
}

/** 处理选择变化 */
function handleSelectionChange(keys: (string | number)[], rows: ProjectDetail[]) {
  selectedKeys.value = keys;
  selectedRows.value = rows;
}

/** 项目保存成功 */
async function handleSaveSuccess() {
  showEditModal.value = false;
  await loadProjectList();
  await loadStatistics();
}

/** 计算状态百分比 */
function getStatusPercent(value?: number): number {
  if (!value || !statistics.value?.total) return 0;
  return Math.round((value / statistics.value.total) * 100);
}

/** 获取下拉操作菜单 */
function getActionMenu(project: ProjectDetail): DropdownOption[] {
  return [
    { label: '查看详情', key: 'view', icon: () => h(NIcon, null, { component: EyeOutline }) },
    { label: '编辑项目', key: 'edit', icon: () => h(NIcon, null, { component: CreateOutline }) },
    // 20260930-入口：从项目管理卡片直达本项目看板（/project/project/kanban?projectId=xxx）
    { label: '打开看板', key: 'kanban', icon: () => h(NIcon, null, { component: GridOutline }) },
    { type: 'divider', key: 'd1' },
    { label: '删除项目', key: 'delete', icon: () => h(NIcon, null, { component: TrashOutline }) }
  ];
}

/** 处理下拉菜单操作 */
function handleAction(key: string, project: ProjectDetail) {
  switch (key) {
    case 'view':
      goToDetail(project);
      break;
    case 'edit':
      openEditModal(project);
      break;
    case 'kanban':
      // 直达本项目看板，看板按 projectId 隔离数据
      router.push({ path: '/project/project/kanban', query: { projectId: project.id } });
      break;
    case 'delete':
      handleDelete(project);
      break;
  }
}

onMounted(async () => {
  await Promise.all([loadProjectList(), loadStatistics()]);
});
</script>

<template>
  <div class="project-management-page">
    <!-- 顶部统计卡片 -->
    <NGrid v-if="statistics" :cols="5" :x-gap="16" style="margin-bottom: 16px">
      <NGi>
        <NCard :bordered="false" hoverable class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: #909399">
              <NIcon :component="GridOutline" :size="24" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ statistics.notStarted || 0 }}</div>
              <div class="stat-label">未开始</div>
            </div>
          </div>
          <NProgress
            type="line"
            :percentage="getStatusPercent(statistics.notStarted)"
            :show-indicator="false"
            :height="4"
            :border-radius="2"
            color="#909399"
          />
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" hoverable class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: #0088fe">
              <NIcon :component="PlayOutline" :size="24" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value" style="color: #0088fe">{{ statistics.ongoing || 0 }}</div>
              <div class="stat-label">进行中</div>
            </div>
          </div>
          <NProgress
            type="line"
            :percentage="getStatusPercent(statistics.ongoing)"
            :show-indicator="false"
            :height="4"
            :border-radius="2"
            color="#0088fe"
          />
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" hoverable class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: #f56c6c">
              <NIcon :component="TimeOutline" :size="24" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value" style="color: #f56c6c">{{ statistics.timedOut || 0 }}</div>
              <div class="stat-label">已超时</div>
            </div>
          </div>
          <NProgress
            type="line"
            :percentage="getStatusPercent(statistics.timedOut)"
            :show-indicator="false"
            :height="4"
            :border-radius="2"
            color="#f56c6c"
          />
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" hoverable class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: #e6a23c">
              <NIcon :component="PauseOutline" :size="24" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value" style="color: #e6a23c">{{ statistics.paused || 0 }}</div>
              <div class="stat-label">已暂停</div>
            </div>
          </div>
          <NProgress
            type="line"
            :percentage="getStatusPercent(statistics.paused)"
            :show-indicator="false"
            :height="4"
            :border-radius="2"
            color="#e6a23c"
          />
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" hoverable class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: #67c23a">
              <NIcon :component="CheckmarkCircleOutline" :size="24" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value" style="color: #67c23a">{{ statistics.done || 0 }}</div>
              <div class="stat-label">已完成</div>
            </div>
          </div>
          <NProgress
            type="line"
            :percentage="getStatusPercent(statistics.done)"
            :show-indicator="false"
            :height="4"
            :border-radius="2"
            color="#67c23a"
          />
        </NCard>
      </NGi>
    </NGrid>

    <!-- 操作栏 -->
    <NCard :bordered="false" class="toolbar-card">
      <div class="toolbar">
        <div class="toolbar-left">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索项目名称"
            clearable
            style="width: 200px"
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

          <NSelect
            v-model:value="userTypeFilter"
            :options="userTypeOptions"
            placeholder="项目类型"
            clearable
            style="width: 120px"
            @update:value="handleUserTypeChange"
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

    <!-- 批量操作栏 -->
    <NCard v-if="selectedKeys.length > 0" :bordered="false" class="batch-card">
      <div class="batch-toolbar">
        <span class="batch-info">已选择 {{ selectedKeys.length }} 项</span>
        <NSpace>
          <NButton size="small" @click="cancelSelect">
            <template #icon>
              <NIcon :component="CloseOutline" aria-hidden="true" />
            </template>
            取消
          </NButton>
          <NPopconfirm @positive-click="handleBatchDelete">
            <template #trigger>
              <NButton size="small" type="error">
                <template #icon>
                  <NIcon :component="TrashOutline" aria-hidden="true" />
                </template>
                批量删除
              </NButton>
            </template>
            确定要删除选中的 {{ selectedKeys.length }} 个项目吗？
          </NPopconfirm>
        </NSpace>
      </div>
    </NCard>

    <!-- 内容区 -->
    <NCard :bordered="false" class="content-card">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && projectList.length === 0" description="暂无项目" />

        <!-- 表格视图 -->
        <NDataTable
          v-else-if="viewMode === 'table'"
          :columns="columns"
          :data="projectList"
          :loading="loading"
          :row-key="(row: ProjectDetail) => row.id"
          :pagination="false"
          :checked-row-keys="selectedKeys"
          striped
          @update:checked-row-keys="(keys, rows) => handleSelectionChange(keys, rows)"
        />

        <!-- 卡片视图 -->
        <NGrid v-else :cols="4" :x-gap="16" :y-gap="16">
          <NGi v-for="project in projectList" :key="project.id">
            <div
              class="project-card"
              role="button"
              tabindex="0"
              @click="goToDetail(project)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="card-header" :style="{ background: project.color || '#0088fe' }">
                <div class="card-title">{{ project.name || project.title }}</div>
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
                <div class="project-desc">{{ project.comment || '暂无描述' }}</div>
                <div class="project-meta">
                  <NTag :type="getStatusType(project.status)" size="small" round>
                    {{ getStatusText(project.status) }}
                  </NTag>
                  <span class="task-count">{{ project.type || '-' }}</span>
                </div>
                <div class="project-time">
                  <span v-if="project.beginDate">{{ project.beginDate.substring(0, 10) }}</span>
                  <span v-else>-</span>
                </div>
              </div>
            </div>
          </NGi>
        </NGrid>

        <!-- 分页 -->
        <div v-if="total > 0" class="pagination-wrapper">
          <NPagination
            v-model:page="pagination.pageNo"
            :page-size="pagination.pageSize"
            :page-sizes="[12, 24, 48]"
            :total="total"
            show-size-picker
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </div>
      </NSpin>
    </NCard>

    <!-- 编辑弹窗 -->
    <ProjectModal
      v-model:visible="showEditModal"
      :title="editingProject ? '编辑项目' : '新建项目'"
      :project-data="editingProject"
      @success="handleSaveSuccess"
    />
  </div>
</template>

<style scoped>
.project-management-page {
  padding: 16px;
  min-height: 100%;
}

.stat-card {
  border-radius: 8px;
  cursor: default;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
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
  font-size: 13px;
  color: #666;
  margin-top: 4px;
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

.batch-card {
  margin-bottom: 16px;
  border-radius: 8px;
  background: #e6f7ff;
  border-color: #91d5ff;
}

.batch-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.batch-info {
  font-size: 14px;
  color: #0088fe;
}

.content-card {
  border-radius: 8px;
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
  color: #666;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.project-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.task-count {
  font-size: 12px;
  color: #999;
}

.project-time {
  font-size: 12px;
  color: #999;
  border-top: 1px dashed #e8e8e8;
  padding-top: 12px;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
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
  color: #0088fe;
  cursor: pointer;
}

:deep(.project-title-link:hover) {
  text-decoration: underline;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
