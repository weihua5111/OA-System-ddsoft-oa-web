<script setup lang="ts">
/**
 * TaskSelector - 项目任务选择器组件
 *
 * 用于在会议纪要中选择关联任务
 * 20261128-chenweihua：旧项目接口（/oa/project/*）已随旧项目模块下线，
 * 项目与任务改走新 PM 接口（/pm/project/page、/pm/task/page）。
 * 注意：PM 任务分页必须带 projectId，未选项目时不再跨项目搜索。
 */
import { computed, h, onMounted, ref, shallowRef, watch } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import {
  NButton,
  NCard,
  NEmpty,
  NGrid,
  NGridItem,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NTable,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import { pmTaskApi } from '@/service/api/pm';
import { type ProjectBrief, fetchProjectList } from '@/service/api/project';
import type { PmTask } from '@/types/api/pm';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  zIndex: 2000
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'ok', task: TaskItem): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'TaskSelector' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 弹窗层级 */
  zIndex?: number;
}

interface TaskItem {
  id: string;
  taskName: string;
  /** 所属项目（PM 项目详情需要 projectId 才能定位任务） */
  projectId?: string;
  projectName?: string;
  status?: string;
  executorName?: string;
  deadline?: string;
}

const message = useMessage();

/** 项目列表 */
const projectList = shallowRef<ProjectBrief[]>([]);
/** 任务列表 */
const taskList = shallowRef<any[]>([]);
/** 已选中的任务 */
const selectedTask = ref<TaskItem | null>(null);
/** 表格加载状态 */
const tableLoading = ref(false);
/** 项目加载状态 */
const projectLoading = ref(false);
/** 搜索关键词 */
const searchText = ref('');
/** 当前选中的项目ID */
const selectedProjectId = ref<string | null>(null);

/** 分页配置 */
const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0
});

/** 项目选项列表 */
const projectOptions = computed(() =>
  projectList.value.map(p => ({
    label: p.name || p.title,
    value: p.id
  }))
);

/** 表格列定义 */
const columns = [
  {
    title: '任务名称',
    key: 'taskName',
    ellipsis: { tooltip: true }
  },
  {
    title: '项目',
    key: 'projectName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'statusName',
    width: 100,
    render: (row: any) => {
      // PM 任务状态分四类：todo / doing / done / closed
      const statusMap: Record<string, { type: 'default' | 'success' | 'info' | 'warning' | 'error'; label: string }> = {
        todo: { type: 'warning', label: '待开始' },
        doing: { type: 'info', label: '进行中' },
        done: { type: 'success', label: '已完成' },
        closed: { type: 'default', label: '已关闭' }
      };
      const status = statusMap[row.statusCategory] || { type: 'default', label: '未知' };
      return h(NTag, { type: status.type, size: 'small' }, () => status.label);
    }
  },
  {
    title: '负责人',
    key: 'executorName',
    width: 100,
    ellipsis: { tooltip: true }
  }
];

const paginationConfig = computed(() => ({
  page: pagination.value.page,
  pageSize: pagination.value.pageSize,
  total: pagination.value.total,
  showSizePicker: true,
  showQuickJumper: true,
  'onUpdate:page': handlePageChange,
  // 修复：将分页尺寸变化回调提取到计算属性中，避免模板内对象字面量事件键解析失败
  'onUpdate:pageSize': (pageSize: number) => {
    pagination.value.pageSize = pageSize;
    pagination.value.page = 1;
    loadTaskList();
  }
}));

/** 防抖搜索 */
const debouncedSearch = useDebounceFn(() => {
  pagination.value.page = 1;
  loadTaskList();
}, 300);

function handleSearchInput() {
  debouncedSearch();
}

/** 加载项目列表（PM 项目分页，下拉最多取 200 条） */
async function loadProjectList() {
  projectLoading.value = true;
  try {
    const res = await fetchProjectList({ pageNo: 1, pageSize: 200 });
    projectList.value = res.data || [];
  } catch (error) {
    console.error('加载项目列表失败', error);
  } finally {
    projectLoading.value = false;
  }
}

/** 加载任务列表（PM 任务分页，必须指定项目） */
async function loadTaskList() {
  if (!selectedProjectId.value) {
    taskList.value = [];
    pagination.value.total = 0;
    return;
  }
  tableLoading.value = true;
  try {
    const res = await pmTaskApi.page({
      projectId: selectedProjectId.value,
      pageNum: pagination.value.page,
      pageSize: pagination.value.pageSize,
      title: searchText.value || undefined
    });
    const rows = res.rows || [];
    pagination.value.total = res.total || 0;
    const projectName = projectList.value.find(p => p.id === selectedProjectId.value)?.name || '-';
    taskList.value = rows.map((t: PmTask) => ({
      id: String(t.id),
      taskName: t.title,
      projectId: String(t.projectId),
      projectName,
      status: t.status,
      statusCategory: t.statusCategory,
      executorName: t.assigneeName || '-',
      deadline: t.plannedEnd || ''
    }));
  } catch (error) {
    console.error('加载任务列表失败', error);
  } finally {
    tableLoading.value = false;
  }
}

/** 项目选择变化 */
function handleProjectChange(projectId: string | null) {
  selectedProjectId.value = projectId;
  pagination.value.page = 1;
  loadTaskList();
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.value.page = page;
  loadTaskList();
}

/** 行点击选择 */
function handleRowClick(row: any) {
  selectedTask.value = {
    id: row.id,
    taskName: row.taskName,
    projectId: row.projectId,
    projectName: row.projectName,
    status: row.statusCategory,
    executorName: row.executorName,
    deadline: row.deadline
  };
}

/** 行样式 */
function rowProps(row: any) {
  return {
    style: selectedTask.value?.id === row.id ? 'background: #e6f7ff;' : '',
    onClick: () => handleRowClick(row)
  };
}

/** 确认选择 */
function handleConfirm() {
  if (!selectedTask.value) {
    message.warning('请选择一个任务');
    return;
  }
  emit('ok', selectedTask.value);
  handleClose();
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

/** 监听显示状态 */
watch(
  () => props.visible,
  val => {
    if (val) {
      searchText.value = '';
      selectedTask.value = null;
      selectedProjectId.value = null;
      pagination.value.page = 1;
      loadProjectList();
      loadTaskList();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    :z-index="zIndex"
    preset="card"
    title="选择任务"
    style="width: 900px; max-width: 95vw"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="task-selector-content">
      <!-- 搜索栏 -->
      <div class="search-bar">
        <NInput
          v-model:value="searchText"
          placeholder="搜索任务名称..."
          clearable
          style="width: 240px"
          @input="handleSearchInput"
        >
          <template #prefix>
            <i class="i-tabler-search" />
          </template>
        </NInput>

        <NSelect
          v-model:value="selectedProjectId"
          :options="projectOptions"
          placeholder="选择项目"
          clearable
          style="width: 200px"
          :loading="projectLoading"
          @update:value="handleProjectChange"
        />
      </div>

      <!-- 任务表格：PM 任务分页必须指定项目，未选项目时给出提示 -->
      <NEmpty v-if="!selectedProjectId" description="请先选择项目，再选择关联任务" />
      <NSpin v-else :show="tableLoading">
        <NTable
          :columns="columns"
          :data="taskList"
          :loading="tableLoading"
          :pagination="paginationConfig"
          :max-height="400"
          :row-props="rowProps"
          striped
          size="small"
        />
      </NSpin>

      <!-- 已选任务预览 -->
      <div v-if="selectedTask" class="selected-preview">
        <NTag type="primary" size="small">已选任务：</NTag>
        <span class="task-name">{{ selectedTask.taskName }}</span>
        <span v-if="selectedTask.projectName" class="task-project">({{ selectedTask.projectName }})</span>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确认</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.task-selector-content {
  min-height: 480px;
}

.search-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  align-items: center;
}

.selected-preview {
  margin-top: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  display: flex;
  align-items: center;
  gap: 8px;

  .task-name {
    font-weight: 500;
    color: var(--text-1);
  }

  .task-project {
    color: var(--text-2);
    font-size: 13px;
  }
}
</style>
