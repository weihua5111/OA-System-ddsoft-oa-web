<script setup lang="ts">
/**
 * 任务管理主入口组件
 * @author chenweihua
 * @description 任务管理主入口，包含多视图切换、筛选、新建任务等功能
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { h } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NColorPicker,
  NDataTable,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, CloseOutline, GridOutline, ListOutline, PersonOutline } from '@vicons/ionicons5';
import type { JoinType, Priority, TaskStatus } from '@/service/api/oa';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import TaskList from './TaskList.vue';
import TaskKanban from './TaskKanban.vue';
import TaskDetail from './TaskDetail.vue';
import TaskDetailModal from './TaskDetailModal.vue';
import {
  TASK_STATUS_MAP,
  TASK_STATUS_OPTIONS,
  type Task,
  type TaskCountStat,
  type TaskCreateDTO,
  type TaskQuery,
  type TaskViewMode,
  fetchProjectList,
  fetchProjectStageList,
  fetchTaskCountStat,
  fetchTaskCreate,
  fetchTaskDelete,
  fetchTaskDetail,
  fetchTaskEmergencyDict,
  fetchTaskList,
  fetchTaskSerial,
  fetchTaskStatusDict,
  fetchTaskTypeDict,
  fetchTaskUpdate
} from './api';

// 消息和对话框
const message = useMessage();
const route = useRoute();
const router = useRouter();

// 状态
const loading = ref(false);
const taskList = ref<Task[]>([]);
const taskStats = ref<TaskCountStat | null>(null);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0
});
const currentStatus = ref<TaskStatus | undefined>(undefined);
const keyword = ref('');
const priority = ref<Priority | undefined>(undefined);
const joinType = ref<JoinType | undefined>(undefined);
const viewMode = ref<TaskViewMode>('list');
const showModal = ref(false);
const modalLoading = ref(false);
const isEdit = ref(false);
const currentTaskId = ref<string | null>(null);
const showDetailModal = ref(false);
const detailTaskId = ref<string | null>(null);

// 用户选择器
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorType = ref<'executor' | 'operator' | 'participant' | 'copyUser'>('executor');

// 字典数据
const statusDict = ref<{ label: string; value: string }[]>([]);
const typeDict = ref<{ label: string; value: string }[]>([]);
const emergencyDict = ref<{ label: string; value: string }[]>([]);
const projectList = ref<{ id: string; name: string }[]>([]);
const stageList = ref<{ id: string; stageName: string }[]>([]);

// 表单数据
const formRef = ref();
const formData = reactive<TaskCreateDTO>({
  title: '',
  comment: '',
  memo: '',
  priority: 3,
  emergenry: 'normal',
  type: '',
  workHour: 0,
  startDate: '',
  deadline: '',
  executorId: '',
  operatorId: '',
  projectId: '',
  projectStageId: '',
  parentId: '',
  nodeId: '',
  label: '',
  color: '#595959',
  commentType: true,
  isTask: true
});

// 用户列表
const selectedExecutor = ref<{ id: string; name: string; photo?: string } | null>(null);
const selectedOperator = ref<{ id: string; name: string; photo?: string } | null>(null);
const participantList = ref<{ id: string; name: string; photo?: string }[]>([]);
const copyUserList = ref<{ id: string; name: string; photo?: string }[]>([]);

// 标签
const tags = ref<string[]>([]);
const inputVisible = ref(false);
const inputValue = ref('');

// 日期范围
const dateRange = ref<[number, number] | null>(null);

// 预定义颜色
const predefineColors = [
  '#ff4500',
  '#ff6b6b',
  '#ffa500',
  '#ffd700',
  '#90ee90',
  '#00ced1',
  '#1e90ff',
  '#9370db',
  '#ff69b4',
  '#595959'
];

// 任务状态角标映射
const statusBadgeMap: Record<number, 'default' | 'warning' | 'info' | 'error' | 'success' | undefined> = {
  0: undefined,
  1: 'warning',
  2: 'default',
  3: 'info',
  4: 'error',
  5: 'success',
  9: 'warning'
};

// 表格列定义
const columns: DataTableColumns<Task> = [
  {
    title: '任务名称',
    key: 'title',
    width: 250,
    ellipsis: { tooltip: true },
    render: (row: Task) => h('span', { style: { color: row.color, cursor: 'pointer', fontWeight: 500 } }, row.title)
  },
  {
    title: '紧急程度',
    key: 'emergenry',
    width: 100,
    render: (row: Task) => {
      const levelMap: Record<string, string> = { normal: '普通', urgent: '紧急', critical: '非常紧急' };
      const colorMap: Record<string, string> = { normal: '#1890ff', urgent: '#ff7a45', critical: '#f5212d' };
      const emergencyKey = row.emergenry ?? 'normal';
      return h(
        NTag,
        { size: 'small', color: { color: colorMap[emergencyKey] || '#1890ff', textColor: '#fff' } },
        { default: () => levelMap[emergencyKey] || emergencyKey }
      );
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 100,
    render: (row: Task) => {
      const priorityValue = row.priority ?? 3;
      const priorityType = priorityValue >= 4 ? 'error' : priorityValue >= 2 ? 'warning' : 'default';
      return h(NTag, { size: 'small', type: priorityType }, { default: () => `P${priorityValue}` });
    }
  },
  {
    title: '负责人',
    key: 'executor',
    width: 120,
    render: (row: Task) =>
      row.executor
        ? h(
            NSpace,
            { size: 6, align: 'center' },
            {
              default: () => [
                h(NAvatar, {
                  size: 'small',
                  src: row.executor?.photo,
                  round: true,
                  fallbackSrc: 'https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg'
                }),
                h('span', null, row.executor?.name)
              ]
            }
          )
        : h('span', { style: { color: '#999' } }, '未指派')
  },
  {
    title: '开始时间',
    key: 'startDate',
    width: 120,
    render: (row: Task) => row.startDate || '-'
  },
  {
    title: '截止时间',
    key: 'deadline',
    width: 120,
    render: (row: Task) => {
      const isOverdue = row.status === 4;
      return h('span', { style: { color: isOverdue ? '#f5212d' : 'inherit' } }, row.deadline || '-');
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: Task) => {
      const statusInfo = TASK_STATUS_MAP.value[row.status as keyof typeof TASK_STATUS_MAP.value];
      return h(
        NTag,
        { type: statusInfo?.type || 'default', size: 'small' },
        { default: () => statusInfo?.label || row.status }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: (row: Task) =>
      h(
        NSpace,
        { size: 6 },
        {
          default: () => [
            h(NButton, { size: 'tiny', onClick: () => openDetail(row.id) }, { default: () => '查看' }),
            h(NButton, { size: 'tiny', onClick: () => openEdit(row) }, { default: () => '编辑' }),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row.id),
                positiveButtonProps: { type: 'error' }
              },
              {
                trigger: () => h(NButton, { size: 'tiny', type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除该任务?'
              }
            )
          ]
        }
      )
  }
];

// 监听路由参数
watch(
  () => route.query,
  query => {
    if (query.status) {
      currentStatus.value = Number(query.status) as TaskStatus;
    }
    if (query.viewMode) {
      viewMode.value = query.viewMode as TaskViewMode;
    }
  },
  { immediate: true }
);

// 加载任务列表
async function loadTaskList() {
  loading.value = true;
  try {
    const params: TaskQuery = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize
    };
    if (currentStatus.value !== undefined && currentStatus.value !== 0) {
      params.status = currentStatus.value;
    }
    if (keyword.value) {
      params.title = keyword.value;
    }
    if (priority.value) {
      params.priority = priority.value;
    }
    if (joinType.value) {
      params.joinType = joinType.value;
    }

    const { data, error } = await fetchTaskList(params);
    if (error || !data) {
      taskList.value = [];
      pagination.itemCount = 0;
      return;
    }
    taskList.value = data.list;
    pagination.itemCount = data.total;
  } catch (error) {
    message.error('加载任务列表失败');
    console.error(error);
  } finally {
    loading.value = false;
  }
}

// 加载统计数据
async function loadStats() {
  try {
    const { data, error } = await fetchTaskCountStat();
    if (!error && data) {
      taskStats.value = data;
    }
  } catch (error) {
    console.error('加载统计数据失败:', error);
  }
}

// 加载字典数据
async function loadDicts() {
  try {
    const [statusRes, typeRes, emergencyRes, projectRes] = await Promise.all([
      fetchTaskStatusDict(),
      fetchTaskTypeDict(),
      fetchTaskEmergencyDict(),
      fetchProjectList()
    ]);
    statusDict.value = statusRes.data || [];
    typeDict.value = typeRes.data || [];
    emergencyDict.value = emergencyRes.data || [];
    projectList.value = projectRes.list;
  } catch (error) {
    console.error('加载字典数据失败:', error);
  }
}

// 获取流水号
async function getSerialNumber() {
  try {
    const { data: serial, error } = await fetchTaskSerial();
    if (!error && serial) {
      formData.taskNo = serial;
    }
  } catch (error) {
    console.error('获取流水号失败:', error);
  }
}

// 加载项目阶段
async function loadStages(projectId: string) {
  if (!projectId) {
    stageList.value = [];
    return;
  }
  try {
    const res = await fetchProjectStageList(projectId);
    stageList.value = res;
  } catch (error) {
    console.error('加载项目阶段失败:', error);
  }
}

// 切换状态
function handleStatusChange(status: string) {
  currentStatus.value = status === '0' ? undefined : (Number(status) as TaskStatus);
  pagination.page = 1;
  loadTaskList();
}

// 切换视图
function handleViewChange(mode: TaskViewMode) {
  viewMode.value = mode;
  router.replace({
    query: {
      ...route.query,
      viewMode: mode
    }
  });
}

// 搜索防抖
let searchTimer: ReturnType<typeof setTimeout> | null = null;
function handleSearch() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    pagination.page = 1;
    loadTaskList();
  }, 300);
}

// 分页变化
function handlePageChange(page: number) {
  pagination.page = page;
  loadTaskList();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  loadTaskList();
}

// 新建任务
function openCreate() {
  isEdit.value = false;
  currentTaskId.value = null;
  resetForm();
  getSerialNumber();
  showModal.value = true;
}

// 重置表单
function resetForm() {
  Object.assign(formData, {
    title: '',
    comment: '',
    memo: '',
    priority: 3,
    emergenry: 'normal',
    type: '',
    workHour: 0,
    startDate: '',
    deadline: '',
    executorId: '',
    operatorId: '',
    projectId: '',
    projectStageId: '',
    parentId: '',
    nodeId: '',
    label: '',
    color: '#595959',
    commentType: true,
    isTask: true
  });
  selectedExecutor.value = null;
  selectedOperator.value = null;
  participantList.value = [];
  copyUserList.value = [];
  tags.value = [];
  dateRange.value = null;
}

// 查看详情
async function openDetail(id: string) {
  detailTaskId.value = id;
  showDetailModal.value = true;
}

// 编辑
async function openEdit(task: Task) {
  isEdit.value = true;
  currentTaskId.value = task.id;
  modalLoading.value = true;
  try {
    const { data: res, error } = await fetchTaskDetail(task.id);
    if (error || !res) {
      message.error('加载任务详情失败');
      return;
    }
    Object.assign(formData, {
      title: res.title,
      comment: res.comment,
      memo: res.memo,
      priority: res.priority,
      emergenry: res.emergenry,
      type: res.type,
      workHour: res.workHour,
      startDate: res.startDate,
      deadline: res.deadline,
      color: res.color,
      taskNo: res.taskNo
    });

    // 设置关联数据
    if (res.executor) {
      selectedExecutor.value = res.executor;
      formData.executorId = res.executor.id;
    }
    if (res.operator) {
      selectedOperator.value = res.operator;
      formData.operatorId = res.operator.id;
    }
    if (res.project) {
      formData.projectId = res.project.id;
      loadStages(res.project.id);
    }
    if (res.label) {
      tags.value = res.label.split('|').filter(Boolean);
    }

    showModal.value = true;
  } catch (error) {
    message.error('加载任务详情失败');
  } finally {
    modalLoading.value = false;
  }
}

// 提交表单
async function handleSubmit() {
  if (!formData.title?.trim()) {
    message.error('请输入任务标题');
    return;
  }

  modalLoading.value = true;
  try {
    // 处理日期
    if (dateRange.value) {
      formData.startDate = new Date(dateRange.value[0]).toISOString();
      formData.deadline = new Date(dateRange.value[1]).toISOString();
    }

    // 处理标签
    formData.label = tags.value.join('|');

    // 处理负责人
    if (selectedExecutor.value) {
      formData.executorId = selectedExecutor.value.id;
      formData.executor = selectedExecutor.value as any;
    }
    if (selectedOperator.value) {
      formData.operatorId = selectedOperator.value.id;
      formData.operator = selectedOperator.value as any;
    }

    // 处理抄送和参与人
    const teamWorkerList: any[] = [];
    participantList.value.forEach(p => {
      teamWorkerList.push({ type: 1, teamWorker: { id: p.id } });
    });
    copyUserList.value.forEach(c => {
      teamWorkerList.push({ type: 2, teamWorker: { id: c.id } });
    });
    formData.oaTaskTeamWorkerList = teamWorkerList;

    if (isEdit.value && currentTaskId.value) {
      await fetchTaskUpdate(currentTaskId.value, formData);
      message.success('更新成功');
    } else {
      formData.contentUrl = '/oa/task/detail?taskId=';
      formData.appContentUrl = '/app/index.html#/oa/task/detail?taskId=';
      await fetchTaskCreate(formData);
      message.success('创建成功');
    }

    showModal.value = false;
    loadTaskList();
    loadStats();
  } catch (error: any) {
    message.error(error.message || '操作失败');
  } finally {
    modalLoading.value = false;
  }
}

// 删除
async function handleDelete(id: string) {
  try {
    await fetchTaskDelete(id);
    message.success('删除成功');
    loadTaskList();
    loadStats();
  } catch (error) {
    message.error('删除失败');
  }
}

// 取消
function handleCancel() {
  showModal.value = false;
}

// 项目变化
function handleProjectChange(projectId: string) {
  formData.projectId = projectId;
  formData.projectStageId = '';
  loadStages(projectId);
}

// 日期变化
function handleDateChange(values: [number, number] | null) {
  if (values) {
    const startDate = new Date(values[0]);
    const deadline = new Date(values[1]);
    const hours = Math.round((deadline.getTime() - startDate.getTime()) / (1000 * 60 * 60));
    formData.workHour = hours;
  }
}

// 标签操作
function handleTagClose(tag: string) {
  tags.value = tags.value.filter(t => t !== tag);
}

function showTagInput() {
  inputVisible.value = true;
}

function handleTagInputConfirm() {
  const value = inputValue.value.trim();
  if (value && !tags.value.includes(value)) {
    tags.value.push(value);
  }
  inputValue.value = '';
  inputVisible.value = false;
}

// 用户选择器回调
function handleUserSelect(users: any[]) {
  switch (userSelectorType.value) {
    case 'executor':
      selectedExecutor.value = users[0] || null;
      formData.executorId = selectedExecutor.value?.id || '';
      break;
    case 'operator':
      selectedOperator.value = users[0] || null;
      formData.operatorId = selectedOperator.value?.id || '';
      break;
    case 'participant':
      participantList.value = users;
      break;
    case 'copyUser':
      copyUserList.value = users;
      break;
  }
}

// 打开用户选择器
function openUserSelector(type: 'executor' | 'operator' | 'participant' | 'copyUser') {
  userSelectorType.value = type;
  const preselectedUsers = getPreselectedUsers(type);
  userSelectorRef.value?.show(preselectedUsers);
}

// 获取预选用户列表
function getPreselectedUsers(type: 'executor' | 'operator' | 'participant' | 'copyUser') {
  switch (type) {
    case 'executor':
      return selectedExecutor.value
        ? [{ id: selectedExecutor.value.id, name: selectedExecutor.value.name, photo: selectedExecutor.value.photo }]
        : [];
    case 'operator':
      return selectedOperator.value
        ? [{ id: selectedOperator.value.id, name: selectedOperator.value.name, photo: selectedOperator.value.photo }]
        : [];
    case 'participant':
      return participantList.value.map(p => ({ id: p.id, name: p.name, photo: p.photo }));
    case 'copyUser':
      return copyUserList.value.map(c => ({ id: c.id, name: c.name, photo: c.photo }));
    default:
      return [];
  }
}

// 获取状态角标数
function getStatusCount(status: number): number {
  if (!taskStats.value) return 0;
  switch (status) {
    case 0:
      return taskStats.value.countAll;
    case 1:
      return taskStats.value.countUnAssign;
    case 2:
      return taskStats.value.countUnstarted;
    case 3:
      return taskStats.value.countOngoing;
    case 4:
      return taskStats.value.countTimeOut;
    case 5:
      return taskStats.value.countFinished;
    case 9:
      return taskStats.value.countPause;
    default:
      return 0;
  }
}

// 优先级选项
const priorityOptions = [
  { label: 'P1', value: 1 },
  { label: 'P2', value: 2 },
  { label: 'P3', value: 3 },
  { label: 'P4', value: 4 },
  { label: 'P5', value: 5 }
];

// 参与类型选项
const joinTypeOptions = [
  { label: '我参与', value: '1' },
  { label: '我分配', value: '2' },
  { label: '抄送我', value: '3' },
  { label: '我负责', value: '4' }
];

// 初始化
onMounted(() => {
  loadTaskList();
  loadStats();
  loadDicts();
});
</script>

<template>
  <div class="oa-task-container">
    <NCard :bordered="false" class="task-card">
      <!-- 头部 -->
      <template #header>
        <div class="card-header">
          <span class="title">任务管理</span>
          <NSpace align="center">
            <!-- 视图切换 -->
            <NRadioGroup :value="viewMode" size="small" @update:value="handleViewChange">
              <NRadioButton value="list">
                <NIcon aria-hidden="true"><ListOutline /></NIcon>
                列表
              </NRadioButton>
              <NRadioButton value="kanban">
                <NIcon aria-hidden="true"><GridOutline /></NIcon>
                看板
              </NRadioButton>
            </NRadioGroup>

            <NDivider vertical />

            <!-- 筛选 -->
            <NSelect
              v-model:value="priority"
              placeholder="优先级"
              clearable
              style="width: 100px"
              :options="priorityOptions"
              @update:value="handleSearch"
            />
            <NSelect
              v-model:value="joinType"
              placeholder="任务参与"
              clearable
              style="width: 100px"
              :options="joinTypeOptions"
              @update:value="handleSearch"
            />
            <NInput
              v-model:value="keyword"
              placeholder="搜索任务名称"
              clearable
              style="width: 180px"
              @update:value="handleSearch"
            >
              <template #prefix>
                <NIcon aria-hidden="true"><ListOutline /></NIcon>
              </template>
            </NInput>

            <NButton type="primary" @click="openCreate">
              <template #icon>
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </template>
              新建任务
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 状态标签页 -->
      <NTabs type="line" :value="String(currentStatus || 0)" @update:value="handleStatusChange">
        <NTabPane v-for="option in TASK_STATUS_OPTIONS" :key="option.value" :name="String(option.value)">
          <template #tab>
            <span class="status-tab">
              {{ option.label }}
              <NBadge :value="getStatusCount(option.value)" :max="99" :type="statusBadgeMap[option.value]" />
            </span>
          </template>
        </NTabPane>
      </NTabs>

      <!-- 列表视图 -->
      <NScrollbar v-if="viewMode === 'list'" style="max-height: calc(100vh - 280px)">
        <NDataTable
          :columns="columns"
          :data="taskList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: Task) => row.id"
          :scroll-x="1200"
          striped
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </NScrollbar>

      <!-- 看板视图 -->
      <TaskKanban
        v-else-if="viewMode === 'kanban'"
        :task-list="taskList"
        :loading="loading"
        @refresh="loadTaskList"
        @detail="openDetail"
      />
    </NCard>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="showModal"
      :mask-closable="false"
      preset="dialog"
      :title="isEdit ? '编辑任务' : '新建任务'"
      style="width: 1000px; max-width: 90vw"
      positive-text="确认"
      negative-text="取消"
      @positive-click="handleSubmit"
      @negative-click="handleCancel"
    >
      <NSpin :show="modalLoading">
        <NForm ref="formRef" :model="formData" label-placement="top">
          <NGrid :cols="2" :x-gap="24">
            <!-- 任务标题 -->
            <NGridItem :span="2">
              <NFormItem label="任务标题" path="title" required>
                <NInput v-model:value="formData.title" placeholder="请输入任务标题" :style="{ color: formData.color }">
                  <template #suffix>
                    <NColorPicker
                      v-model:value="formData.color"
                      :swatches="predefineColors"
                      :show-alpha="false"
                      size="small"
                      style="width: 30px"
                    />
                  </template>
                </NInput>
              </NFormItem>
            </NGridItem>

            <!-- 任务类型 -->
            <NGridItem>
              <NFormItem label="任务类型">
                <NSelect v-model:value="formData.type" :options="typeDict" placeholder="请选择" clearable />
              </NFormItem>
            </NGridItem>

            <!-- 紧急程度 -->
            <NGridItem>
              <NFormItem label="紧急程度">
                <NSelect v-model:value="formData.emergenry" :options="emergencyDict" placeholder="请选择" clearable />
              </NFormItem>
            </NGridItem>

            <!-- 优先级 -->
            <NGridItem>
              <NFormItem label="优先级">
                <NSelect v-model:value="formData.priority" :options="priorityOptions" placeholder="请选择" />
              </NFormItem>
            </NGridItem>

            <!-- 相关项目 -->
            <NGridItem>
              <NFormItem label="相关项目">
                <NSelect
                  v-model:value="formData.projectId"
                  :options="projectList.map(p => ({ label: p.name, value: p.id }))"
                  placeholder="请选择"
                  clearable
                  @update:value="handleProjectChange"
                />
              </NFormItem>
            </NGridItem>

            <!-- 项目阶段 -->
            <NGridItem>
              <NFormItem label="项目阶段">
                <NSelect
                  v-model:value="formData.projectStageId"
                  :options="stageList.map(s => ({ label: s.stageName, value: s.id }))"
                  placeholder="请选择"
                  clearable
                  :disabled="!formData.projectId"
                />
              </NFormItem>
            </NGridItem>

            <!-- 时间范围 -->
            <NGridItem :span="2">
              <NFormItem label="开始/截止时间">
                <NDatePicker
                  v-model:value="dateRange"
                  type="datetimerange"
                  style="width: 100%"
                  @update:value="handleDateChange"
                />
              </NFormItem>
            </NGridItem>

            <!-- 工时 -->
            <NGridItem>
              <NFormItem label="工时（小时）">
                <NInputNumber v-model:value="formData.workHour" :min="0" :max="9999" style="width: 100%" />
              </NFormItem>
            </NGridItem>

            <!-- 限期任务 -->
            <NGridItem>
              <NFormItem label="限期任务">
                <NSwitch v-model:checked="formData.isTask" />
              </NFormItem>
            </NGridItem>

            <!-- 负责人 -->
            <NGridItem>
              <NFormItem label="负责人">
                <div class="user-select-wrapper">
                  <div v-if="selectedExecutor" class="selected-user">
                    <NAvatar :src="selectedExecutor.photo" :size="24" round />
                    <span>{{ selectedExecutor.name }}</span>
                    <NIcon
                      :component="CloseOutline"
                      style="cursor: pointer; margin-left: 8px"
                      aria-hidden="true"
                      @click="selectedExecutor = null"
                    />
                  </div>
                  <NButton v-else size="small" @click="openUserSelector('executor')">
                    <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                    选择负责人
                  </NButton>
                </div>
              </NFormItem>
            </NGridItem>

            <!-- 完成操作人 -->
            <NGridItem>
              <NFormItem label="完成操作人">
                <div class="user-select-wrapper">
                  <div v-if="selectedOperator" class="selected-user">
                    <NAvatar :src="selectedOperator.photo" :size="24" round />
                    <span>{{ selectedOperator.name }}</span>
                    <NIcon
                      :component="CloseOutline"
                      style="cursor: pointer; margin-left: 8px"
                      aria-hidden="true"
                      @click="selectedOperator = null"
                    />
                  </div>
                  <NButton v-else size="small" @click="openUserSelector('operator')">
                    <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                    选择完成人
                  </NButton>
                </div>
              </NFormItem>
            </NGridItem>

            <!-- 参与人 -->
            <NGridItem :span="2">
              <NFormItem label="参与人">
                <div class="user-list-wrapper">
                  <div v-for="user in participantList" :key="user.id" class="user-chip">
                    <NAvatar :src="user.photo" :size="20" round />
                    <span>{{ user.name }}</span>
                    <NIcon
                      :component="CloseOutline"
                      style="cursor: pointer"
                      @click="participantList = participantList.filter(p => p.id !== user.id)"
                    />
                  </div>
                  <NButton size="small" @click="openUserSelector('participant')">
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                    添加参与人
                  </NButton>
                </div>
              </NFormItem>
            </NGridItem>

            <!-- 抄送人 -->
            <NGridItem :span="2">
              <NFormItem label="抄送给">
                <div class="user-list-wrapper">
                  <div v-for="user in copyUserList" :key="user.id" class="user-chip">
                    <NAvatar :src="user.photo" :size="20" round />
                    <span>{{ user.name }}</span>
                    <NIcon
                      :component="CloseOutline"
                      style="cursor: pointer"
                      @click="copyUserList = copyUserList.filter(c => c.id !== user.id)"
                    />
                  </div>
                  <NButton size="small" @click="openUserSelector('copyUser')">
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                    添加抄送人
                  </NButton>
                </div>
              </NFormItem>
            </NGridItem>

            <!-- 开启评论 -->
            <NGridItem>
              <NFormItem label="开启评论">
                <NSwitch v-model:checked="formData.commentType" />
              </NFormItem>
            </NGridItem>

            <!-- 标签 -->
            <NGridItem :span="2">
              <NFormItem label="标签">
                <div class="tag-wrapper">
                  <NTag v-for="tag in tags" :key="tag" closable @close="handleTagClose(tag)">
                    {{ tag }}
                  </NTag>
                  <NInput
                    v-if="inputVisible"
                    ref="tagInputRef"
                    v-model:value="inputValue"
                    size="small"
                    style="width: 100px"
                    @blur="handleTagInputConfirm"
                    @keyup.enter="handleTagInputConfirm"
                  />
                  <NButton v-else size="small" text @click="showTagInput">
                    <NIcon aria-hidden="true"><AddOutline /></NIcon>
                    新标签
                  </NButton>
                </div>
              </NFormItem>
            </NGridItem>

            <!-- 任务描述 -->
            <NGridItem :span="2">
              <NFormItem label="任务描述">
                <NInput v-model:value="formData.comment" type="textarea" :rows="4" placeholder="请输入任务描述" />
              </NFormItem>
            </NGridItem>

            <!-- 备注 -->
            <NGridItem :span="2">
              <NFormItem label="备注">
                <NInput v-model:value="formData.memo" type="textarea" :rows="3" placeholder="请输入备注" />
              </NFormItem>
            </NGridItem>
          </NGrid>
        </NForm>
      </NSpin>
    </NModal>

    <!-- 任务详情弹窗 -->
    <TaskDetailModal v-model:show="showDetailModal" :task-id="detailTaskId" @refresh="loadTaskList" />

    <!-- 用户选择器 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="userSelectorType === 'executor' || userSelectorType === 'operator' ? 1 : 0"
      @confirm="handleUserSelect"
    />
  </div>
</template>

<style scoped>
.oa-task-container {
  padding: 16px;
  min-height: 100%;
}

.task-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.card-header .title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.status-tab {
  display: flex;
  align-items: center;
  gap: 6px;
}

.user-select-wrapper {
  display: flex;
  align-items: center;
  min-height: 32px;
}

.selected-user {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.user-list-wrapper {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  background: rgb(var(--primary-color) / 0.06);
  border-radius: 4px;
}

.tag-wrapper {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

:deep(.n-radio-button-group) {
  display: flex;
}

:deep(.n-radio-button) {
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>
