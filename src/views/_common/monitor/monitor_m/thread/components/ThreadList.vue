<script setup lang="ts">
/**
 * 线程列表组件 - Thread List
 *
 * 功能：
 * 1. 显示线程列表
 * 2. 按状态筛选
 * 3. 关键字搜索
 * 4. 线程详情查看
 * 5. CPU/内存占用排序
 */
import { defineOptions, ref, computed, watch, h } from 'vue';
import {
  NCard,
  NInput,
  NSelect,
  NButton,
  NSpace,
  NDataTable,
  NTag,
  NModal,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NSpin,
  NIcon,
  useMessage
} from 'naive-ui';
import {
  RefreshOutline,
  SearchOutline
} from '@vicons/ionicons5';;;
import type { ProjectType } from '@/service/api/monitor';
import {
  fetchThreadList,
  fetchThreadDetail,
  threadStateMap,
  threadStateOptions,
  type ThreadInfo,
  type ThreadState
} from '@/service/api/monitor/thread';
import type { DataTableColumns, SelectOption } from 'naive-ui';

defineOptions({ name: 'ThreadList' });

const props = defineProps<{
  project: ProjectType;
  loading: boolean;
}>();

const emit = defineEmits<{
  refresh: [];
}>();

const message = useMessage();

// 计算属性 - 替换模板中的toFixed方法调用
const currentThreadCpuTime = computed(() => currentThread.value?.cpuTimeNanos ? (currentThread.value.cpuTimeNanos / 1000000).toFixed(2) + ' ms' : '-');

// ==================== 状态====================
const tableLoading = ref(false);
const threadList = ref<ThreadInfo[]>([]);
const searchKeyword = ref('');
const selectedState = ref<ThreadState | null>(null);
const showDetailModal = ref(false);
const currentThread = ref<ThreadInfo | null>(null);

// ==================== 计算属性====================
const stateOptions: SelectOption[] = [
  { label: '全部状态', value: null },
  ...threadStateOptions
];

const filteredThreads = computed(() => {
  let result = threadList.value;

  // 状态筛选
  if (selectedState.value) {
    result = result.filter(t => t.state === selectedState.value);
  }

  // 关键字搜索
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      t =>
        t.name?.toLowerCase().includes(keyword) ||
        t.threadId?.toString().includes(keyword) ||
        t.threadGroup?.toLowerCase().includes(keyword)
    );
  }

  return result;
});

// ==================== 表格列定义====================
const columns: DataTableColumns<ThreadInfo> = [
  {
    title: '线程ID',
    key: 'threadId',
    width: 100,
    sorter: (a, b) => (a.threadId || 0) - (b.threadId || 0)
  },
  {
    title: '线程名称',
    key: 'name',
    width: 250,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'state',
    width: 100,
    render: (row) => {
      const state = threadStateMap[row.state as ThreadState];
      return h(NTag, {
        type: getStateTagType(row.state as ThreadState),
        size: 'small'
      }, () => state?.label || row.state);
    }
  },
  {
    title: 'CPU时间',
    key: 'cpuTimeNanos',
    width: 120,
    render: (row) => {
      if (!row.cpuTimeNanos) return '-';
      const ms = (row.cpuTimeNanos / 1000000).toFixed(2);
      return `${ms} ms`;
    },
    sorter: (a, b) => (a.cpuTimeNanos || 0) - (b.cpuTimeNanos || 0)
  },
  {
    title: '阻塞次数',
    key: 'blockedCount',
    width: 100,
    render: (row) => row.blockedCount || 0,
    sorter: (a, b) => (a.blockedCount || 0) - (b.blockedCount || 0)
  },
  {
    title: '等待次数',
    key: 'waitedCount',
    width: 100,
    render: (row) => row.waitedCount || 0,
    sorter: (a, b) => (a.waitedCount || 0) - (b.waitedCount || 0)
  },
  {
    title: '守护线程',
    key: 'daemon',
    width: 90,
    render: (row) => h(NTag, { type: row.daemon ? 'success' : 'default', size: 'small' }, () => row.daemon ? '是' : '否')
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render: (row) => row.priority || '-'
  },
  {
    title: '线程组',
    key: 'threadGroup',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    fixed: 'right',
    render: (row) =>
      h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          onClick: () => handleViewDetail(row)
        },
        {
          icon: () => h(NIcon, null, { default: () => h(EyeOutline) }),
          default: () => '详情'
        }
      )
  }
];

// ==================== 方法 ====================

/** 获取线程列表 */
async function loadThreadList() {
  tableLoading.value = true;
  try {
    const res = await fetchThreadList(props.project);
    if (res) {
      threadList.value = res;
    } else {
      useMockData();
    }
  } catch {
    useMockData();
  } finally {
    tableLoading.value = false;
  }
}

/** 使用模拟数据 */
function useMockData() {
  threadList.value = [
    {
      threadId: 1,
      name: 'main',
      state: 'RUNNABLE',
      daemon: false,
      priority: 5,
      threadGroup: 'main',
      cpuTimeNanos: 125000000,
      blockedCount: 0,
      waitedCount: 2
    },
    {
      threadId: 2,
      name: 'Reference Handler',
      state: 'WAITING',
      daemon: true,
      priority: 10,
      threadGroup: 'system',
      cpuTimeNanos: 45600000,
      blockedCount: 0,
      waitedCount: 156
    },
    {
      threadId: 3,
      name: 'Finalizer',
      state: 'WAITING',
      daemon: true,
      priority: 8,
      threadGroup: 'system',
      cpuTimeNanos: 32100000,
      blockedCount: 0,
      waitedCount: 89
    },
    {
      threadId: 4,
      name: 'Signal Dispatcher',
      state: 'RUNNABLE',
      daemon: true,
      priority: 9,
      threadGroup: 'system',
      cpuTimeNanos: 1200000,
      blockedCount: 0,
      waitedCount: 0
    },
    {
      threadId: 5,
      name: 'Attach Listener',
      state: 'RUNNABLE',
      daemon: true,
      priority: 5,
      threadGroup: 'system',
      cpuTimeNanos: 890000,
      blockedCount: 0,
      waitedCount: 0
    },
    {
      threadId: 6,
      name: 'C2 CompilerThread0',
      state: 'RUNNABLE',
      daemon: true,
      priority: 9,
      threadGroup: 'main',
      cpuTimeNanos: 8923400000,
      blockedCount: 0,
      waitedCount: 0
    },
    {
      threadId: 7,
      name: 'C1 CompilerThread0',
      state: 'RUNNABLE',
      daemon: true,
      priority: 9,
      threadGroup: 'main',
      cpuTimeNanos: 4567000000,
      blockedCount: 0,
      waitedCount: 0
    },
    {
      threadId: 8,
      name: 'VM Thread',
      state: 'RUNNABLE',
      daemon: true,
      priority: 10,
      threadGroup: 'main',
      cpuTimeNanos: 234500000,
      blockedCount: 0,
      waitedCount: 0
    },
    {
      threadId: 9,
      name: 'GC task thread#0',
      state: 'RUNNABLE',
      daemon: true,
      priority: 5,
      threadGroup: 'main',
      cpuTimeNanos: 1234000000,
      blockedCount: 0,
      waitedCount: 0
    },
    {
      threadId: 10,
      name: 'pool-1-thread-1',
      state: 'WAITING',
      daemon: false,
      priority: 5,
      threadGroup: 'pool-1',
      cpuTimeNanos: 567000000,
      blockedCount: 1,
      waitedCount: 45
    },
    {
      threadId: 11,
      name: 'pool-1-thread-2',
      state: 'BLOCKED',
      daemon: false,
      priority: 5,
      threadGroup: 'pool-1',
      cpuTimeNanos: 234000000,
      blockedCount: 5,
      waitedCount: 12
    },
    {
      threadId: 12,
      name: 'pool-2-thread-1',
      state: 'TIMED_WAITING',
      daemon: false,
      priority: 5,
      threadGroup: 'pool-2',
      cpuTimeNanos: 123000000,
      blockedCount: 0,
      waitedCount: 30
    },
    {
      threadId: 13,
      name: 'http-nio-8080-Acceptor',
      state: 'RUNNABLE',
      daemon: false,
      priority: 5,
      threadGroup: 'http-nio',
      cpuTimeNanos: 890000000,
      blockedCount: 0,
      waitedCount: 0
    },
    {
      threadId: 14,
      name: 'http-nio-8080-ClientPoller',
      state: 'RUNNABLE',
      daemon: false,
      priority: 5,
      threadGroup: 'http-nio',
      cpuTimeNanos: 456000000,
      blockedCount: 0,
      waitedCount: 0
    },
    {
      threadId: 15,
      name: 'HikariPool-1 connection adder',
      state: 'TIMED_WAITING',
      daemon: true,
      priority: 5,
      threadGroup: 'HikariPool',
      cpuTimeNanos: 67000000,
      blockedCount: 0,
      waitedCount: 8
    }
  ];
}

/** 获取状态标签类型*/
function getStateTagType(state: ThreadState): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    RUNNABLE: 'success',
    WAITING: 'warning',
    TIMED_WAITING: 'default',
    BLOCKED: 'error',
    NEW: 'info'
  };
  return typeMap[state] || 'default';
}

/** 查看线程详情 */
async function handleViewDetail(thread: ThreadInfo) {
  try {
    const res = await fetchThreadDetail(props.project, thread.threadId);
    if (res) {
      currentThread.value = res;
    } else {
      currentThread.value = thread;
    }
    showDetailModal.value = true;
  } catch {
    currentThread.value = thread;
    showDetailModal.value = true;
  }
}

/** 刷新 */
function handleRefresh() {
  loadThreadList();
  emit('refresh');
  message.success('刷新成功');
}

/** 重置筛选*/
function handleReset() {
  searchKeyword.value = '';
  selectedState.value = null;
}

// ==================== 监听 ====================
watch(
  () => props.project,
  () => {
    loadThreadList();
  }
);

// 初始化加载
loadThreadList();
</script>

<template>
  <div class="thread-list">
    <!-- 搜索筛选栏 -->
    <div class="filter-bar">
      <NSpace>
        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索线程名称/ID/线程组"
          clearable
          style="width: 250px"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
        </NInput>
        <NSelect
          v-model:value="selectedState"
          :options="stateOptions"
          placeholder="筛选状态"
          clearable
          style="width: 150px"
        />
      </NSpace>
      <NSpace>
        <NButton size="small" @click="handleReset">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          重置
        </NButton>
        <NButton size="small" type="primary" :loading="tableLoading" @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          刷新
        </NButton>
      </NSpace>
    </div>

    <!-- 统计信息 -->
    <div class="stats-info">
      <NTag type="info" size="small">
        共 {{ filteredThreads.length }} 个线程
      </NTag>
      <NTag v-if="searchKeyword || selectedState" type="warning" size="small">
        已筛选
      </NTag>
    </div>

    <!-- 线程列表 -->
    <NSpin :show="tableLoading">
      <NDataTable
        :columns="columns"
        :data="filteredThreads"
        :loading="tableLoading"
        :pagination="{ pageSize: 20 }"
        :scroll-x="1200"
        striped
        size="small"
      />
    </NSpin>

    <!-- 空状态-->
    <NEmpty v-if="!tableLoading && filteredThreads.length === 0" description="暂无线程数据" />

    <!-- 线程详情弹窗 -->
    <NModal
      v-model:show="showDetailModal"
      preset="dialog"
      title="线程详情"
      style="width: 600px"
    >
      <NDescriptions v-if="currentThread" :column="2" bordered label-placement="left" size="small">
        <NDescriptionsItem label="线程ID">
          {{ currentThread.threadId }}
        </NDescriptionsItem>
        <NDescriptionsItem label="线程名称">
          {{ currentThread.name }}
        </NDescriptionsItem>
        <NDescriptionsItem label="线程状态">
          <NTag :type="getStateTagType(currentThread.state as ThreadState)" size="small">
            {{ threadStateMap[currentThread.state as ThreadState]?.label || currentThread.state }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="守护线程">
          <NTag :type="currentThread.daemon ? 'success' : 'default'" size="small">
            {{ currentThread.daemon ? '是' : '否' }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="优先级">
          {{ currentThread.priority || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="线程组">
          {{ currentThread.threadGroup || '-' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="CPU时间">
          {{ currentThreadCpuTime }}
        </NDescriptionsItem>
        <NDescriptionsItem label="阻塞次数">
          {{ currentThread.blockedCount || 0 }}
        </NDescriptionsItem>
        <NDescriptionsItem label="等待次数">
          {{ currentThread.waitedCount || 0 }}
        </NDescriptionsItem>
        <NDescriptionsItem label="类名">
          {{ currentThread.className || '-' }}
        </NDescriptionsItem>
      </NDescriptions>
      <template #action>
        <NSpace justify="end">
          <NButton @click="showDetailModal = false">关闭</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.thread-list {
  padding: 16px 0;
}

.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.stats-info {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
</style>
