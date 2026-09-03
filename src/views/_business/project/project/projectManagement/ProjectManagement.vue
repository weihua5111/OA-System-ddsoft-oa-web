<script setup lang="ts">
/**
 * 项目管理主页
 * 从 Vue 2 + Ant Design Vue 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { ref, computed, onMounted, h } from 'vue';
import { useRouter } from 'vue-router';
import {
  NCard,
  NButton,
  NGrid,
  NGi,
  NProgress,
  NDataTable,
  NAvatar,
  NSelect,
  NInput,
  NIcon,
  NSpace,
  NTag,
  NModal,
  NForm,
  NFormItem,
  NPagination,
  NEmpty,
  NCheckbox,
  NCheckboxGroup,
  NAlert,
  NDropdown,
  useMessage,
  NPopconfirm
} from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
;
import { useAuthStore } from '@/store/modules/auth';
import {
  fetchProjectList,
  fetchProjectStatistics,
  fetchProjectDetail,
  deleteProject,
  batchDeleteProject,
  fetchProjectTypeDict,
  fetchProjectLabelDict,
  fetchSerialNo
} from './api';
import type { Project, ProjectStatistics, MemberType } from './types';
import { PROJECT_STATUS_MAP, JOIN_TYPE_OPTIONS } from './types';
import ModalProject from './ModalProject.vue';

const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();

// 状态统计
const statistics = ref<ProjectStatistics>({
  notStarted: 0,
  ongoing: 0,
  timedOut: 0,
  paused: 0,
  done: 0,
  sum: 0
});

// 百分比
const notStartedPercent = ref(0);
const ongoingPercent = ref(0);
const timedOutPercent = ref(0);
const pausedPercent = ref(0);
const donePercent = ref(0);

// 加载状态
const loading = ref(false);

// 视图模式
const viewMode = ref<'list' | 'block'>('list');

// 搜索表单
const queryForm = ref({
  name: '',
  peopleName: '',
  type: '',
  completionStatus: ''
});

// 项目列表
const projectList = ref<Project[]>([]);
const selectedRowKeys = ref<string[]>([]);

// 分页
const pagination = ref({
  pageNo: 1,
  pageSize: 10,
  total: 0
});

// 批量操作
const showBatchTip = ref(false);
const isBatchMode = ref(false);
const isEditMode = ref(false);

// 编辑弹窗
const showModal = ref(false);
const modalTitle = ref('新建项目');
const currentProject = ref<Project | null>(null);

// 用户选择器
const showUserSelector = ref(false);
const userSelectorType = ref<'director' | 'monitor' | 'copy' | 'member'>('director');
const selectedUsers = ref<{ id: string; name: string; photo: string }[]>([]);

// 项目类型选项
const projectTypeOptions = ref<{ label: string; value: string }[]>([]);
// 项目标签选项
const projectLabelOptions = ref<{ label: string; value: string }[]>([]);

// 状态选项
const statusOptions = [
  { label: '未开始', value: '0' },
  { label: '进行中', value: '1' },
  { label: '已超时', value: '2' },
  { label: '已完成', value: '3' },
  { label: '已暂停', value: '4' }
];

// 当前用户ID
const currentUserId = computed(() => authStore.userInfo.user?.userId || '');
const isAdmin = computed(() => currentUserId.value === '1');

// 表格列定义
const columns: DataTableColumns<Project> = [
  {
    title: '项目名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'span',
        { style: { color: row.color || '#000', fontWeight: 500, cursor: 'pointer' } },
        row.title || row.name
      );
    }
  },
  {
    title: '项目类型',
    key: 'type',
    width: 120,
    align: 'center'
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const status = PROJECT_STATUS_MAP[row.status as keyof typeof PROJECT_STATUS_MAP];
      return h(
        NTag,
        { type: status?.type as any, size: 'small', round: true },
        { default: () => status?.label || row.status }
      );
    }
  },
  {
    title: '新建时间',
    key: 'createDate',
    width: 180,
    align: 'center'
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    align: 'center',
    fixed: 'right',
    render(row) {
      const actions = [
        h(
          NButton,
          { size: 'small', text: true, type: 'primary', onClick: () => handlePreview(row.id) },
          { default: () => '预览' }
        )
      ];

      if (canEdit(row)) {
        actions.push(
          h(
            NButton,
            { size: 'small', text: true, type: 'warning', onClick: () => handleEdit(row) },
            { default: () => '编辑' }
          )
        );
      }

      if (isAdmin.value) {
        actions.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => handleDelete(row.id) },
            {
              trigger: () =>
                h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '删除' }),
              default: () => '确定删除该项目？'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
];

// 计算属性：成员列表
function getMemberList(project: Project) {
  return (project.oaProjectMemberList || []).filter(
    (m: { type: string }) => m.type === '3'
  );
}

// 权限判断：是否可以编辑
function canEdit(project: Project): boolean {
  if (isAdmin.value) return true;
  const member = project.oaProjectMemberList?.find((m) => m.type === '2');
  return member?.userId === currentUserId.value;
}

// 加载统计数据
async function loadStatistics() {
  try {
    const res = await fetchProjectStatistics();
    if (res.data) {
      statistics.value = res.data;
      const sum = res.data.sum || 1;
      notStartedPercent.value = Number(((res.data.notStarted / sum) * 100).toFixed(1));
      ongoingPercent.value = Number(((res.data.ongoing / sum) * 100).toFixed(1));
      timedOutPercent.value = Number(((res.data.timedOut / sum) * 100).toFixed(1));
      pausedPercent.value = Number(((res.data.paused / sum) * 100).toFixed(1));
      donePercent.value = Number(((res.data.done / sum) * 100).toFixed(1));
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

// 加载项目列表
async function loadProjectList() {
  loading.value = true;
  try {
    const params = {
      pageSize: pagination.value.pageSize,
      pageNo: pagination.value.pageNo,
      name: queryForm.value.name || undefined,
      status: queryForm.value.completionStatus || undefined,
      userType: queryForm.value.type || undefined,
      creatByUserId: queryForm.value.peopleName ? undefined : undefined
    };

    const res = await fetchProjectList(params);
    if (res.data) {
      projectList.value = res.data;
      pagination.value.total = res.totalCount || res.data.length;
    }
  } catch (error) {
    console.error('加载项目列表失败:', error);
    message.error('加载项目列表失败');
  } finally {
    loading.value = false;
  }
}

// 搜索
async function handleSearch() {
  pagination.value.pageNo = 1;
  await loadProjectList();
}

// 重置搜索
function handleReset() {
  queryForm.value = {
    name: '',
    peopleName: '',
    type: '',
    completionStatus: ''
  };
  pagination.value.pageNo = 1;
  loadProjectList();
}

// 分页变化
function handlePageChange(page: number) {
  pagination.value.pageNo = page;
  loadProjectList();
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.pageNo = 1;
  loadProjectList();
}

// 切换视图
function handleViewChange(mode: 'list' | 'block') {
  viewMode.value = mode;
  selectedRowKeys.value = [];
}

// 切换项目类型筛选
function handleTypeChange(value: string) {
  queryForm.value.type = value;
  handleSearch();
}

// 新建项目
function handleCreate() {
  modalTitle.value = '新建项目';
  currentProject.value = null;
  showModal.value = true;
}

// 编辑项目
function handleEdit(project: Project) {
  modalTitle.value = '编辑项目';
  currentProject.value = project;
  showModal.value = true;
}

// 预览项目
function handlePreview(id: string) {
  window.open(router.resolve({ name: 'projectdetails', query: { projectId: id } }).href, '_blank');
}

// 删除项目
async function handleDelete(id: string) {
  try {
    await deleteProject({ id });
    message.success('删除成功');
    await loadProjectList();
    await loadStatistics();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

// 批量删除
async function handleBatchDelete() {
  if (selectedRowKeys.value.length === 0) {
    message.warning('请先选择项目');
    return;
  }

  try {
    await batchDeleteProject({ idArr: selectedRowKeys.value.join(',') });
    message.success('批量删除成功');
    selectedRowKeys.value = [];
    isBatchMode.value = false;
    await loadProjectList();
    await loadStatistics();
  } catch (error) {
    console.error('批量删除失败:', error);
    message.error('批量删除失败');
  }
}

// 进入编辑模式
function handleEnterEditMode() {
  isEditMode.value = true;
  isBatchMode.value = false;
  showBatchTip.value = true;
}

// 退出编辑/批量模式
function handleCancelBatch() {
  isEditMode.value = false;
  isBatchMode.value = false;
  showBatchTip.value = false;
  selectedRowKeys.value = [];
}

// 行选择变化
function handleRowSelect(keys: string[]) {
  selectedRowKeys.value = keys;
}

// 获取状态标签颜色
function getStatusType(status: string): 'default' | 'primary' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'error'> = {
    '0': 'default',
    '1': 'primary',
    '2': 'error',
    '3': 'success',
    '4': 'warning'
  };
  return map[status] || 'default';
}

function getStatusLabel(status: string): string {
  return PROJECT_STATUS_MAP[status as keyof typeof PROJECT_STATUS_MAP]?.label || status;
}

// 项目保存成功回调
async function handleProjectSaved() {
  showModal.value = false;
  await loadProjectList();
  await loadStatistics();
}

// 刷新
async function handleRefresh() {
  await Promise.all([loadProjectList(), loadStatistics()]);
  message.success('刷新成功');
}

onMounted(async () => {
  await Promise.all([loadProjectList(), loadStatistics()]);
});
</script>

<template>
  <div class="project-management">
    <!-- 状态统计卡片 -->
    <NGrid :cols="5" :x-gap="16" style="margin-bottom: 16px">
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px">
          <div class="stat-card">
            <div class="stat-icon">
              <img src="@/assets/images/projectIcon/info.png" alt="info" width="40" />
            </div>
            <div class="stat-content">
              <div class="stat-value">{{ statistics.notStarted }}</div>
              <div class="stat-label">未开始</div>
            </div>
            <NProgress
              type="line"
              :percentage="notStartedPercent"
              :show-indicator="false"
              :height="8"
              :border-radius="4"
              color="#85888f"
              rail-color="#e0e0e0"
            />
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px">
          <div class="stat-card">
            <div class="stat-icon">
              <img src="@/assets/images/projectIcon/primary.png" alt="primary" width="40" />
            </div>
            <div class="stat-content">
              <div class="stat-value" style="color: #1890ff">{{ statistics.ongoing }}</div>
              <div class="stat-label">进行中</div>
            </div>
            <NProgress
              type="line"
              :percentage="ongoingPercent"
              :show-indicator="false"
              :height="8"
              :border-radius="4"
              color="#1890ff"
              rail-color="#e0e0e0"
            />
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px">
          <div class="stat-card">
            <div class="stat-icon">
              <img src="@/assets/images/projectIcon/timeout.png" alt="timeout" width="40" />
            </div>
            <div class="stat-content">
              <div class="stat-value" style="color: #ff0e00">{{ statistics.timedOut }}</div>
              <div class="stat-label">已超时</div>
            </div>
            <NProgress
              type="line"
              :percentage="timedOutPercent"
              :show-indicator="false"
              :height="8"
              :border-radius="4"
              color="#ff0e00"
              rail-color="#e0e0e0"
            />
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px">
          <div class="stat-card">
            <div class="stat-icon">
              <img src="@/assets/images/projectIcon/strop.png" alt="strop" width="40" />
            </div>
            <div class="stat-content">
              <div class="stat-value" style="color: #d99a39">{{ statistics.paused }}</div>
              <div class="stat-label">已暂停</div>
            </div>
            <NProgress
              type="line"
              :percentage="pausedPercent"
              :show-indicator="false"
              :height="8"
              :border-radius="4"
              color="#d99a39"
              rail-color="#e0e0e0"
            />
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 12px">
          <div class="stat-card">
            <div class="stat-icon">
              <img src="@/assets/images/projectIcon/success.png" alt="success" width="40" />
            </div>
            <div class="stat-content">
              <div class="stat-value" style="color: #6cb834">{{ statistics.done }}</div>
              <div class="stat-label">已完成</div>
            </div>
            <NProgress
              type="line"
              :percentage="donePercent"
              :show-indicator="false"
              :height="8"
              :border-radius="4"
              color="#6cb834"
              rail-color="#e0e0e0"
            />
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 工具栏 -->
    <NCard :bordered="false" style="border-radius: 12px; margin-bottom: 16px">
      <!-- 批量操作提示 -->
      <NAlert v-if="showBatchTip" type="info" style="margin-bottom: 16px">
        <template #header>
          <span v-if="selectedRowKeys.length > 0">已选择 {{ selectedRowKeys.length }} 项</span>
          <span v-else>请先选择项目</span>
        </template>
        <NSpace>
          <NButton size="small" @click="handleCancelBatch">取消</NButton>
          <NButton v-if="isAdmin && selectedRowKeys.length > 0" size="small" type="error" @click="handleBatchDelete">
            删除
          </NButton>
        </NSpace>
      </NAlert>

      <div class="toolbar">
        <div class="toolbar-left">
          <NButton type="primary" @click="handleCreate">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            新建项目
          </NButton>

          <NSelect
            v-model:value="queryForm.type"
            :options="JOIN_TYPE_OPTIONS"
            placeholder="项目类型"
            style="width: 140px"
            clearable
            @update:value="handleTypeChange"
          />

          <NInput
            v-model:value="queryForm.name"
            placeholder="请输入项目名称"
            clearable
            style="width: 160px"
            @keyup.enter="handleSearch"
          />

          <NSelect
            v-model:value="queryForm.completionStatus"
            :options="statusOptions"
            placeholder="完成情况"
            style="width: 120px"
            clearable
            @update:value="handleSearch"
          />

          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
            搜索
          </NButton>
        </div>

        <div class="toolbar-right">
          <NSpace>
            <NButton
              :type="viewMode === 'block' ? 'primary' : 'default'"
              quaternary
              @click="handleViewChange('block')"
            >
              <template #icon>
                <NIcon :component="GridOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton
              :type="viewMode === 'list' ? 'primary' : 'default'"
              quaternary
              @click="handleViewChange('list')"
            >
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
        </div>
      </div>
    </NCard>

    <!-- 列表视图 -->
    <NCard v-if="viewMode === 'list'" :bordered="false" style="border-radius: 12px">
      <NDataTable
        :columns="columns"
        :data="projectList"
        :loading="loading"
        :row-key="(row: Project) => row.id"
        :pagination="false"
        :row-selection="
          showBatchTip
            ? {
                checkedRowKeys: selectedRowKeys,
                onUpdate:checkedRowKeys => (selectedRowKeys = checkedRowKeys)
              }
            : undefined
        "
        striped
      />

      <div style="padding: 16px; display: flex; justify-content: flex-end">
        <NPagination
          v-model:page="pagination.pageNo"
          :page-size="pagination.pageSize"
          :item-count="pagination.total"
          :page-sizes="[10, 20, 50]"
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>

    <!-- 宫格视图 -->
    <NCard v-else :bordered="false" style="border-radius: 12px">
      <NEmpty v-if="projectList.length === 0 && !loading" description="暂无项目" />

      <NGrid v-else :cols="4" :x-gap="16" :y-gap="16">
        <NGi v-for="project in projectList" :key="project.id">
          <NCard
            :bordered="false"
            style="border-radius: 12px; overflow: hidden; cursor: pointer"
            hoverable
            @click="handlePreview(project.id)"
          >
            <template #cover>
              <div class="project-cover" :style="{ backgroundColor: project.color || '#1890ff' }">
                <img
                  v-if="project.cover"
                  :src="project.cover"
                  :alt="project.name"
                  style="width: 100%; height: 160px; object-fit: cover"
                />
                <div class="project-type-tag">{{ project.type }}</div>
              </div>
            </template>

            <div class="project-card-body">
              <h4 class="project-title" :style="{ color: project.color }">
                {{ project.title || project.name }}
              </h4>

              <div class="project-status">
                <NTag :type="getStatusType(project.status)" size="small" round>
                  {{ getStatusLabel(project.status) }}
                </NTag>
              </div>

              <div class="project-meta">
                <span class="project-date">{{ project.createDate }}</span>

                <div class="project-members">
                  <NAvatar
                    v-for="(member, idx) in getMemberList(project).slice(0, 4)"
                    :key="member.userId"
                    :src="member.userImage"
                    :style="{
                      marginLeft: idx > 0 ? '-8px' : '0',
                      zIndex: 4 - idx
                    }"
                    :size="24"
                    round
                  />
                  <span v-if="getMemberList(project).length > 4" class="more-members">
                    +{{ getMemberList(project).length - 4 }}
                  </span>
                </div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <div style="padding: 16px; display: flex; justify-content: flex-end">
        <NPagination
          v-model:page="pagination.pageNo"
          :page-size="pagination.pageSize"
          :item-count="pagination.total"
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>

    <!-- 项目编辑弹窗 -->
    <ModalProject
      v-model:show="showModal"
      :title="modalTitle"
      :project="currentProject"
      @saved="handleProjectSaved"
    />
  </div>
</template>

<style scoped>
.project-management {
  padding: 16px;
  background: var(--surface-bg-color);
  min-height: 100%;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 0;
}

.stat-icon img {
  display: block;
}

.stat-content {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: #666;
  margin-top: 4px;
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

.project-cover {
  position: relative;
  height: 160px;
  border-radius: 12px 12px 0 0;
}

.project-type-tag {
  position: absolute;
  top: 0;
  left: 0;
  background: rgba(255, 255, 255, 0.9);
  color: #333;
  padding: 4px 12px;
  font-size: 12px;
  border-radius: 0 10px 10px 0;
}

.project-card-body {
  padding: 16px;
}

.project-title {
  margin: 0 0 12px 0;
  font-size: 16px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-status {
  margin-bottom: 12px;
}

.project-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.project-date {
  font-size: 12px;
  color: #999;
}

.project-members {
  display: flex;
  align-items: center;
}

.more-members {
  font-size: 12px;
  color: #666;
  margin-left: 4px;
}

:deep(.n-card__content) {
  padding: 0 !important;
}

:deep(.n-card-footer) {
  padding: 0 16px 16px;
}
</style>
