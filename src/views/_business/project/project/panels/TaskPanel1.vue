<script setup lang="ts">
/**
 * 任务面板变体1 - 表格风格
 * j前端参考: taskPanel.vue
 *
 * 功能说明：
 * 1. 任务表格展示（任务名称、负责人、状态、截止时间）
 * 2. Tab筛选（全部任务、进行中、已超时）
 * 3. 状态角标显示
 * 4. 点击查看详情
 */
import { h, onMounted, ref } from 'vue';
import { NAvatar, NBadge, NButton, NCard, NDataTable, NEmpty, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { ChevronForwardOutline } from '@vicons/ionicons5';
import { fetchTaskCount, fetchTaskList } from '@/service/api/project';
import type { Task, TaskQuery } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';

const message = useMessage();

const loading = ref(false);
const countLoading = ref(false);
const tasks = ref<Task[]>([]);
const countList = ref({
  countAll: 0,
  countOngoing: 0,
  countTimeOut: 0
});

/**
 * 状态映射
 */
const statusMap: Record<string | number, string> = {
  0: '待分配',
  1: '未开始',
  2: '未开始',
  3: '进行中',
  4: '已超时',
  5: '已完成',
  9: '已暂停'
};

/**
 * 状态样式
 */
function getStatusClass(status: string | number): string {
  const s = statusMap[status] || status.toString();
  switch (s) {
    case '待分配':
    case '未开始':
      return 'status-waiting';
    case '进行中':
      return 'status-ongoing';
    case '已超时':
      return 'status-timeout';
    case '已完成':
      return 'status-completed';
    case '已暂停':
      return 'status-paused';
    default:
      return '';
  }
}

/**
 * 状态类型
 */
function getStatusType(status: string | number): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const s = statusMap[status] || status.toString();
  switch (s) {
    case '待分配':
    case '未开始':
      return 'warning';
    case '进行中':
      return 'info';
    case '已超时':
      return 'error';
    case '已完成':
      return 'success';
    default:
      return 'default';
  }
}

/**
 * 跳转任务详情
 */
function goToTaskDetail(row: Task) {
  const taskId = row.id || row.taskId;
  if (taskId) {
    window.open(`/task/taskDetails?taskId=${taskId}`, '_blank');
  }
}

/**
 * 跳转任务列表
 */
function goToTaskList() {
  window.open('/project/index', '_blank');
}

/**
 * 表格列定义
 */
const columns: DataTableColumns<Task> = [
  {
    title: '任务名称',
    key: 'title',
    width: 280,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'div',
        {
          class: 'task-title-cell',
          style: { color: row.color || '#333' },
          onClick: () => goToTaskDetail(row)
        },
        row.title
      );
    }
  },
  {
    title: '负责人',
    key: 'executor',
    width: 120,
    render(row) {
      if (row.responsibleUser) {
        return h('div', { class: 'executor-cell' }, [
          h(NAvatar, {
            size: 20,
            src: row.responsibleUser.photo,
            round: true,
            onError: () => {
              // 头像加载失败时使用默认
            }
          }),
          h('span', { style: { marginLeft: '6px' } }, row.responsibleUser.name)
        ]);
      }
      return h('span', {}, '-');
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row) {
      const statusText = statusMap[row.status] || '未知';
      return h(
        NTag,
        {
          type: getStatusType(row.status),
          size: 'small',
          round: true
        },
        () => statusText
      );
    }
  },
  {
    title: '截止时间',
    key: 'deadline',
    width: 150,
    render(row) {
      if (!row.deadline) return '-';
      const isTimeout = row.status === 4;
      return h(
        'span',
        {
          class: isTimeout ? 'deadline-timeout' : 'deadline-normal'
        },
        row.deadline
      );
    }
  }
];

/**
 * 加载任务列表
 */
async function loadTasks(status?: number) {
  loading.value = true;

  try {
    const params: TaskQuery = {
      pageSize: 8
    };

    if (status !== undefined) {
      params.status = status.toString();
    }

    const res = await fetchTaskList(params);
    if (res?.data) {
      tasks.value = res.data;
    }
  } catch (error) {
    console.error('加载任务列表失败:', error);
    message.error('加载任务列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 加载任务统计
 */
async function loadTaskCount() {
  countLoading.value = true;

  try {
    const res = await fetchTaskCount();
    if (res?.data) {
      countList.value = {
        countAll: res.data.countAll || res.data.total || 0,
        countOngoing: res.data.countOngoing || 0,
        countTimeOut: res.data.countTimeOut || 0
      };
    }
  } catch (error) {
    console.error('加载任务统计失败:', error);
  } finally {
    countLoading.value = false;
  }
}

/**
 * Tab切换
 */
async function handleTabChange(tabIndex: number) {
  let status: number | undefined;
  if (tabIndex === 3) {
    status = 3; // 进行中
  } else if (tabIndex === 4) {
    status = 4; // 已超时
  }
  await loadTasks(status);
}

/**
 * 刷新
 */
function handleRefresh() {
  loadTasks();
  loadTaskCount();
}

onMounted(() => {
  loadTasks();
  loadTaskCount();
});
</script>

<template>
  <div class="task-panel1">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <div class="tab-container">
            <NTabs type="line" size="small" @update:value="handleTabChange">
              <NTabPane
                name="2"
                :tab="
                  h('span', { class: 'tab-label' }, [
                    h('span', { class: 'tab-text' }, '全部任务'),
                    h(NBadge, { value: countList.countAll, max: 999, class: 'tab-badge' })
                  ])
                "
              />
              <NTabPane
                name="3"
                :tab="
                  h('span', { class: 'tab-label' }, [
                    h('span', { class: 'tab-text' }, '进行中'),
                    h(NBadge, { value: countList.countOngoing, max: 999, class: 'tab-badge' })
                  ])
                "
              />
              <NTabPane
                name="4"
                :tab="
                  h('span', { class: 'tab-label' }, [
                    h('span', { class: 'tab-text' }, '已超时'),
                    h(NBadge, { value: countList.countTimeOut, max: 999, class: 'tab-badge tab-badge-error' })
                  ])
                "
              />
            </NTabs>
          </div>

          <NButton text type="primary" @click="goToTaskList">
            <template #icon>
              <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
            </template>
            更多
          </NButton>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="table-container">
          <NEmpty v-if="!loading && tasks.length === 0" description="暂无任务" />

          <NDataTable
            v-else
            :columns="columns"
            :data="tasks"
            :pagination="false"
            :bordered="false"
            size="small"
            :row-key="(row: Task) => row.id || row.taskId"
          />
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.task-panel1 {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}

.tab-container {
  display: flex;
  align-items: center;
}

.tab-label {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tab-text {
  margin-right: 4px;
}

.tab-badge {
  font-size: 10px;
}

.tab-badge-error {
  color: #f5212d;
}

.table-container {
  padding: 12px;
  max-height: 400px;
  overflow-y: auto;
}

:deep(.task-title-cell) {
  cursor: pointer;
  font-weight: 500;
  transition: color 0.2s;
}

:deep(.task-title-cell:hover) {
  text-decoration: underline;
}

:deep(.executor-cell) {
  display: flex;
  align-items: center;
}

:deep(.deadline-normal) {
  color: var(--text-2);
}

:deep(.deadline-timeout) {
  color: #f5212d;
  font-weight: 500;
}

:deep(.status-waiting) {
  color: #ff9933;
}

:deep(.status-ongoing) {
  color: #108de9;
}

:deep(.status-timeout) {
  color: #f5212d;
}

:deep(.status-completed) {
  color: #17d117;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-tabs) {
  padding-left: 0;
}

:deep(.n-data-table) {
  font-size: 13px;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color);
  font-weight: 500;
}
</style>
