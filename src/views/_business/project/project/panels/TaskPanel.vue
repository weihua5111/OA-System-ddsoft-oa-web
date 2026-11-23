<script setup lang="ts">
/**
 * 任务面板组件
 * j前端参考: 旧tr\src\views\project\taskPanel.vue
 *
 * 功能说明：
 * 1. Tab筛选（全部任务、进行中、已超时）
 * 2. 表格形式展示任务列表
 * 3. 任务角标数量显示
 * 4. 点击任务名称查看详情
 * 5. 点击更多跳转到任务列表
 *
 * 状态对应：
 * - 0/1: 待分配 (statusA - 橙#ff9933)
 * - 2: 未开始 (statusA - 橙#ff9933)
 * - 3: 进行中 (statusB - 蓝#108de9)
 * - 4: 已超时 (statusD - 红#f5212d)
 * - 5: 已完成 (statusC - 绿#17d117)
 * - 9: 已暂停 (statusA - 橙#ff9933)
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NIcon,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  EllipsisHorizontalOutline,
  PauseCircleOutline
} from '@vicons/ionicons5';
import { fetchDictList, fetchTaskCount, fetchTaskList } from '@/service/api/project';
import type { Task, TaskQuery } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';
import { mockTaskCount, mockTaskList } from './mock-data';

const message = useMessage();

const loading = ref(false);
const countLoading = ref(false);
const tasks = ref<Task[]>([]);
const activeTab = ref('all');
const countList = ref({
  countAll: 0,
  countOngoing: 0,
  countTimeOut: 0
});

// 状态字典映射
const statusMap = ref<Record<string, { text: string; class: string }>>({});

// 使用Mock数据标志（开发阶段使用Mock）
const useMockData = ref(true);

// Tab配置 - 对齐j前端
const tabOptions = [
  { label: '全部任务', value: 'all', countField: 'countAll' },
  { label: '进行中', value: 'ongoing', countField: 'countOngoing' },
  { label: '已超时', value: 'timeout', countField: 'countTimeOut' }
];

/**
 * 获取Tab角标数量
 */
function getBadgeCount(tab: (typeof tabOptions)[0]): number {
  return countList.value[tab.countField as keyof typeof countList.value] || 0;
}

/**
 * 获取Tab角标颜色类型
 */
function getTabBadgeType(value: string): 'info' | 'warning' | 'error' | 'success' {
  switch (value) {
    case 'timeout':
      return 'error';
    case 'ongoing':
      return 'info';
    case 'completed':
      return 'success';
    default:
      return 'info';
  }
}

/**
 * 获取状态标签信息（兼容j前端状态值）
 */
function getStatusInfo(status: string | number) {
  const key = status?.toString();

  // 优先使用字典映射
  if (statusMap.value[key]) {
    const info = statusMap.value[key];
    return {
      text: info.text,
      class: info.class
    };
  }

  // j前端状态值映射
  const statusConfig: Record<string, { text: string; class: string }> = {
    '0': { text: '待分配', class: 'statusA' },
    '1': { text: '待分配', class: 'statusA' },
    '2': { text: '未开始', class: 'statusA' },
    '3': { text: '进行中', class: 'statusB' },
    '4': { text: '已超时', class: 'statusD' },
    '5': { text: '已完成', class: 'statusC' },
    '9': { text: '已暂停', class: 'statusA' },
    unstarted: { text: '未开始', class: 'statusA' },
    ongoing: { text: '进行中', class: 'statusB' },
    completed: { text: '已完成', class: 'statusC' },
    timeout: { text: '已超时', class: 'statusD' }
  };

  return statusConfig[key] || { text: '未知', class: '' };
}

/**
 * 获取状态样式类（兼容j前端）
 */
function getStatusClass(status: string | number): string {
  const key = status?.toString();

  // 优先使用字典映射
  if (statusMap.value[key]) {
    return statusMap.value[key].class;
  }

  // j前端状态值映射
  const classMap: Record<string, string> = {
    '0': 'statusA',
    '1': 'statusA',
    '2': 'statusA',
    '3': 'statusB',
    '4': 'statusD',
    '5': 'statusC',
    '9': 'statusA',
    unstarted: 'statusA',
    ongoing: 'statusB',
    completed: 'statusC',
    timeout: 'statusD'
  };

  return classMap[key] || '';
}

/**
 * 获取状态对应的图标
 */
function getStatusIcon(status: string | number) {
  const key = status?.toString();
  switch (key) {
    case '4':
    case 'timeout':
      return AlertCircleOutline;
    case '5':
    case 'completed':
      return CheckmarkCircleOutline;
    case '9':
      return PauseCircleOutline;
    default:
      return null;
  }
}

/**
 * 获取任务超时时间差字符串
 */
function getTimeoutStr(deadline: string): string {
  if (!deadline) return '';

  const now = new Date();
  const end = new Date(deadline);
  const diff = end.getTime() - now.getTime();

  if (diff > 0) return '';

  const absDiff = Math.abs(diff);
  const days = Math.floor(absDiff / (24 * 3600 * 1000));
  const hours = Math.floor((absDiff % (24 * 3600 * 1000)) / (3600 * 1000));
  const minutes = Math.floor((absDiff % (3600 * 1000)) / (60 * 1000));
  const seconds = Math.floor((absDiff % (60 * 1000)) / 1000);

  let str = '超时 ';
  if (days > 0) str += `${days}天`;
  if (hours > 0) str += `${hours}小时`;
  if (minutes > 0) str += `${minutes}分钟`;
  if (days === 0 && hours === 0) str += `${seconds}秒`;

  return str;
}

/**
 * 跳转任务详情
 */
function openTaskDetail(taskId: string | number) {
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
 * Tab切换处理
 */
async function handleTabChange(tab: string) {
  activeTab.value = tab;
  await loadTasks();
}

/**
 * 加载任务列表
 */
async function loadTasks() {
  loading.value = true;

  try {
    if (useMockData.value) {
      // 使用Mock数据
      let filteredTasks = [...mockTaskList];

      // 根据Tab筛选
      if (activeTab.value === 'ongoing') {
        filteredTasks = filteredTasks.filter(t => t.status === '3' || t.status === 3);
      } else if (activeTab.value === 'timeout') {
        filteredTasks = filteredTasks.filter(t => t.status === '4' || t.status === 4);
      }

      tasks.value = filteredTasks.slice(0, 8);
    } else {
      // 真实API调用
      const params: TaskQuery = {
        pageSize: 8
      };

      if (activeTab.value !== 'all') {
        params.status = activeTab.value;
      }

      const res = await fetchTaskList(params);
      if (res?.data) {
        tasks.value = res.data;
      }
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
    if (useMockData.value) {
      countList.value = mockTaskCount;
    } else {
      const res = await fetchTaskCount();
      if (res?.data) {
        countList.value = {
          countAll: res.data.countAll || 0,
          countOngoing: res.data.countOngoing || 0,
          countTimeOut: res.data.countTimeOut || 0
        };
      }
    }
  } catch (error) {
    console.error('加载任务统计失败:', error);
  } finally {
    countLoading.value = false;
  }
}

/**
 * 加载状态字典
 */
async function loadStatusDict() {
  try {
    const res = await fetchDictList('oa_task_status');
    if (res?.data) {
      const map: Record<string, { text: string; class: string }> = {};
      res.data.forEach((item: any) => {
        const statusClass = getStatusClass(item.value);
        map[item.value] = {
          text: item.label,
          class: statusClass || 'statusA'
        };
      });
      statusMap.value = map;
    }
  } catch (error) {
    console.error('加载状态字典失败:', error);
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  loadTasks();
  loadTaskCount();
}

// 表格列定义 - 完全对齐j前端
const columns: DataTableColumns<Task> = [
  {
    title: '任务名称',
    key: 'title',
    width: '42%',
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'div',
        {
          class: 'task-title-cell',
          onClick: () => openTaskDetail(row.id || (row as any).taskId),
          style: {
            color: (row as any).color || '#333',
            cursor: 'pointer'
          }
        },
        row.title
      );
    }
  },
  {
    title: '负责人',
    key: 'executor',
    width: '20%',
    render(row) {
      const executor = (row as any).executor || (row as any).createUser;
      if (executor) {
        return h('div', { class: 'executor-cell' }, [
          h(NAvatar, {
            size: 20,
            src: executor.photo ? `/api${executor.photo}` : '/api/avatar/default.jpg',
            round: true,
            fallbackSrc: '/api/avatar/default.jpg'
          }),
          h('span', { style: { marginLeft: '6px', fontSize: '13px' } }, executor.name || executor.nickName || '-')
        ]);
      }
      return h('span', { style: { color: '#999', fontSize: '13px' } }, '-');
    }
  },
  {
    title: '状态',
    key: 'status',
    width: '15%',
    render(row) {
      const statusInfo = getStatusInfo(row.status);
      const statusIcon = getStatusIcon(row.status);
      const children: ReturnType<typeof h>[] = [];
      if (statusIcon) {
        children.push(
          h(NIcon, {
            component: statusIcon,
            style: { marginRight: '4px', verticalAlign: 'middle' }
          })
        );
      }
      children.push(h('span', {}, statusInfo.text));
      return h('div', { class: statusInfo.class }, children);
    }
  },
  {
    title: '截止时间',
    key: 'deadline',
    width: '23%',
    render(row) {
      const statusInfo = getStatusInfo(row.status);
      const isTimeout = row.status === '4' || row.status === 4 || row.status === 'timeout';
      const deadlineStr = (row as any).deadline || (row as any).endDate || '-';

      const children: ReturnType<typeof h>[] = [h('div', { style: { fontSize: '13px' } }, deadlineStr)];
      if (isTimeout && deadlineStr !== '-') {
        children.push(h('div', { class: 'timeout-tip' }, getTimeoutStr(deadlineStr)));
      }
      return h('div', { class: isTimeout ? 'statusD' : '' }, children);
    }
  }
];

onMounted(() => {
  loadTasks();
  loadTaskCount();
  loadStatusDict();
});
</script>

<template>
  <div class="task-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <NTabs :value="activeTab" type="line" size="small" @update:value="handleTabChange">
            <NTabPane
              v-for="tab in tabOptions"
              :key="tab.value"
              :name="tab.value"
              :tab="
                h('span', { class: 'tab-label' }, [
                  h('span', { class: 'tab-text' }, tab.label),
                  h(NBadge, {
                    value: getBadgeCount(tab),
                    max: 999,
                    type: getTabBadgeType(tab.value),
                    class: 'tab-badge'
                  })
                ])
              "
            />
          </NTabs>

          <NButton text type="primary" class="more-btn" @click="goToTaskList">
            <template #icon>
              <NIcon :component="EllipsisHorizontalOutline" aria-hidden="true" />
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
            :bordered="false"
            :single-line="false"
            size="small"
            :row-key="(row: Task) => row.id || (row as any).taskId"
            :row-class-name="() => 'task-table-row'"
            @click-row="(row: Task) => openTaskDetail(row.id || (row as any).taskId)"
          />
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.task-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}

/* Tab样式 - 对齐j前端 */
:deep(.tab-label) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.tab-text) {
  margin-right: 4px;
  font-size: 16px;
}

:deep(.tab-badge) {
  font-size: 10px;
}

.more-btn {
  font-size: 14px;
}

.table-container {
  padding: 0;
}

/* 表格样式 - 对齐j前端 */
:deep(.n-data-table) {
  --n-td-color: transparent;
  --n-th-color: #fafafa;
  --n-td-color-hover: #f5f5f5;
}

:deep(.n-data-table-th) {
  font-weight: 500;
  font-size: 13px;
  color: var(--text-2);
  background: var(--hover-bg-color) !important;
  padding: 14px 16px;
}

:deep(.n-data-table-td) {
  font-size: 13px;
  padding: 12px 16px;
}

.task-table-row {
  cursor: pointer;
  transition: background-color 0.2s;
}

.task-table-row:hover {
  background-color: var(--hover-bg-color);
}

/* 任务名称单元格 */
:deep(.task-title-cell) {
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 负责人单元格 */
:deep(.executor-cell) {
  display: flex;
  align-items: center;
}

/* 状态样式 - 完全对齐j前端颜色 */
:deep(.statusA) {
  color: #ff9933;
  margin: 0;
}

:deep(.statusB) {
  color: #108de9;
  margin: 0;
}

:deep(.statusC) {
  color: #17d117;
  margin: 0;
}

:deep(.statusD) {
  color: #f5212d;
  margin: 0;
}

/* 超时提示 */
:deep(.timeout-tip) {
  font-size: 11px;
  color: #f5212d;
  margin-top: 2px;
}

/* Tab导航样式 */
:deep(.n-tabs) {
  padding-left: 0;
}

:deep(.n-tabs-tab) {
  padding: 12px 4px;
}

:deep(.n-tabs-nav) {
  padding-left: 0;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
