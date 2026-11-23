<script setup lang="ts">
import { h, onMounted, reactive, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NPopover,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

const props = withDefaults(
  defineProps<{
    range?: string | number;
    groupId?: string;
    agencyWork?: string;
    workDone?: string;
    minHeight?: string;
    pageSize?: number;
  }>(),
  {
    range: '1',
    groupId: '',
    agencyWork: '待办工作',
    workDone: '已办工作',
    minHeight: '446px',
    pageSize: 5
  }
);

const emit = defineEmits<{
  (e: 'goToBusiness'): void;
  (e: 'update:doNum', value: number): void;
  (e: 'update:dealNum', value: number): void;
}>();

defineOptions({
  name: 'BusinessPanel'
});

interface TaskItem {
  taskid: string;
  name: string;
  procid?: string;
  stepid?: string;
  formid?: string;
  frmver?: string;
  instid?: string;
  curstep: string;
  curhandler?: string;
  userName?: string;
  userId?: string;
  userPhoto?: string;
  startdate: string;
  urgency: string;
  consumeTime?: string;
}

const message = useMessage();

const loading = ref(false);
const activeTab = ref('1');
const activeScreen = ref('全部');
const tableData = ref<TaskItem[]>([]);

const stats = reactive({
  doNum: 0,
  dealNum: 0,
  allCounts: 0,
  commonly: 0,
  timeOut: 0,
  urgent: 0
});

const columns: DataTableColumns<TaskItem> = [
  {
    title: '工作名称',
    key: 'name',
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'span',
        {
          class: 'text-primary cursor-pointer',
          onClick: () => handleOpenTask(row)
        },
        row.name
      );
    }
  },
  {
    title: '发起人',
    key: 'userPhoto',
    width: 140,
    render(row) {
      return h(
        NPopover,
        { trigger: 'hover', placement: 'right' },
        {
          trigger: () =>
            h(NSpace, { size: 'small' }, () => [
              h(NAvatar, {
                size: 'small',
                src: row.userPhoto ? `/api${row.userPhoto}` : undefined,
                fallbackSrc: 'https://placeholder.com/20'
              }),
              h('span', {}, row.userName || '')
            ]),
          default: () => row.userName || ''
        }
      );
    }
  },
  {
    title: '发起时间',
    key: 'startdate',
    width: 160
  },
  {
    title: '当前步骤',
    key: 'curstep',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '办理人',
    key: 'curhandler',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '耗时',
    key: 'consumeTime',
    width: 100,
    render(row) {
      if (row.consumeTime) {
        return h('span', { class: 'text-error' }, row.consumeTime);
      }
      return '-';
    }
  },
  {
    title: '紧急程度',
    key: 'urgency',
    width: 90,
    align: 'center',
    render(row) {
      const color = row.urgency === '一般' ? 'info' : 'error';
      return h(NTag, { type: color, size: 'small' }, () => row.urgency);
    }
  }
];

const isReadOnly = ref('false');

// 获取任务列表
async function fetchTaskList() {
  loading.value = true;
  try {
    const params = new URLSearchParams({
      type: activeTab.value,
      pageSize: String(props.pageSize),
      statusType: activeScreen.value,
      isTime: '1'
    });

    if (props.range === '2' && props.groupId) {
      params.append('groupId', props.groupId);
    }

    const res = await fetch(`/api/flow/instList?${params}`);
    const data = await res.json();

    if (data.code === 0) {
      tableData.value = data.data || [];
    } else {
      message.error(data.message || '加载任务列表失败');
    }
  } catch (error) {
    console.error('加载任务列表失败:', error);
    tableData.value = [];
  } finally {
    loading.value = false;
  }
}

// 获取任务统计
async function fetchTaskCounts() {
  try {
    const params = new URLSearchParams({
      type: activeTab.value,
      statusType: activeScreen.value
    });

    if (props.range === '2' && props.groupId) {
      params.append('groupId', props.groupId);
    }

    const res = await fetch(`/api/flow/instListCounts?${params}`);
    const data = await res.json();

    if (data.code === 0) {
      const result = data.data || {};
      stats.allCounts = result.allCounts || 0;
      stats.commonly = result.commonly || 0;
      stats.timeOut = result.timeOut || 0;
      stats.urgent = result.urgent || 0;
    }
  } catch (error) {
    console.error('加载任务统计失败:', error);
  }
}

// 获取待办已办数量
async function fetchDoAndDealNum() {
  try {
    const params = new URLSearchParams();
    if (props.range === '2' && props.groupId) {
      params.append('groupId', props.groupId);
    }

    const res = await fetch(`/api/flow/countDoAndDealInstNumByGroupId?${params}`);
    const data = await res.json();

    if (data.code === 0) {
      const result = data.data || {};
      stats.doNum = result.doNum || 0;
      stats.dealNum = result.dealNum || 0;
      emit('update:doNum', stats.doNum);
      emit('update:dealNum', stats.dealNum);
    }
  } catch (error) {
    console.error('加载待办已办数量失败:', error);
  }
}

function handleTabChange(key: string) {
  activeTab.value = key;
  activeScreen.value = '全部';
  isReadOnly.value = key !== '1' ? 'true' : 'false';
  fetchTaskList();
  fetchTaskCounts();
}

function handleScreenChange(key: string) {
  activeScreen.value = key;
  fetchTaskList();
}

function handleOpenTask(row: TaskItem) {
  const url = `/flow/task/detail?flowId=${row.procid}&stepId=${row.stepid}&formId=${row.formid}&frmVer=${row.frmver}&instId=${row.instid}&taskId=${row.taskid}&stepName=${row.curstep}&readOnly=${isReadOnly.value}`;
  window.open(url, '_blank');
}

function goToBusiness() {
  emit('goToBusiness');
}

watch(
  () => props.groupId,
  () => {
    fetchTaskList();
    fetchTaskCounts();
    fetchDoAndDealNum();
  },
  { immediate: true }
);

onMounted(() => {
  fetchTaskList();
  fetchTaskCounts();
  fetchDoAndDealNum();
});
</script>

<template>
  <NCard
    :bordered="false"
    :style="{ minHeight }"
    :content-style="{ paddingBottom: 0, padding: '0px' }"
    style="border-radius: 12px"
  >
    <div class="business-panel">
      <!-- 顶部标签栏 -->
      <div class="panel-header">
        <NTabs :value="activeTab" type="line" @update:value="handleTabChange">
          <NTabPane
            name="1"
            :tab="
              () =>
                h('span', { class: 'tab-label' }, [
                  agencyWork,
                  stats.doNum > 0
                    ? h('span', { class: 'bage', style: { color: 'rgb(247, 127, 0)' } }, stats.doNum)
                    : null
                ])
            "
          />
          <NTabPane
            name="2"
            :tab="
              () =>
                h('span', { class: 'tab-label' }, [
                  workDone,
                  stats.dealNum > 0
                    ? h('span', { class: 'bage', style: { color: 'rgb(0, 191, 42)' } }, stats.dealNum)
                    : null
                ])
            "
          />
        </NTabs>

        <!-- 右侧筛选 -->
        <div class="header-right">
          <NTabs :value="activeScreen" type="line" @update:value="handleScreenChange">
            <NTabPane name="全部" tab="全部" />
            <NTabPane name="紧急" tab="紧急" />
            <NTabPane name="一般" tab="一般" />
            <NTabPane name="超时" tab="超时" />
          </NTabs>
        </div>

        <div
          class="more-btn"
          role="button"
          tabindex="0"
          @click="goToBusiness"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="i-ant-design-ellipsis-outlined text-20px text-[var(--n-text-color-3)]" />
        </div>
      </div>

      <NDivider style="margin: 0" />

      <!-- 任务列表 -->
      <NSpin :show="loading">
        <div v-if="tableData.length === 0" class="py-48px">
          <NEmpty description="暂无数据" />
        </div>
        <NDataTable
          v-else
          :columns="columns"
          :data="tableData"
          :pagination="false"
          :row-key="(row: TaskItem) => row.taskid"
          :scroll-x="700"
          size="small"
          class="task-table"
          @row-click="(row: TaskItem) => handleOpenTask(row)"
        />
      </NSpin>
    </div>
  </NCard>
</template>

<style scoped>
.business-panel {
  background: rgb(var(--container-bg-color));
}

.panel-header {
  position: relative;
  padding: 0 16px;
  display: flex;
  align-items: center;
}

.panel-header :deep(.n-tabs) {
  flex: 1;
}

.tab-label {
  font-size: 16px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.bage {
  display: inline-block;
  min-width: 18px;
  height: 18px;
  line-height: 18px;
  text-align: center;
  border-radius: 9px;
  font-size: 12px;
  padding: 0 5px;
}

.header-right {
  position: absolute;
  right: 60px;
  top: 0;
}

.header-right :deep(.n-tabs) {
  width: auto;
}

.more-btn {
  position: absolute;
  right: 21px;
  top: 12px;
  cursor: pointer;
  color: var(--text-4);
  transition: color 0.2s;
}

.more-btn:hover {
  color: var(--n-primary-color);
}

.task-table :deep(.n-data-table-tr) {
  cursor: pointer;
}

.text-primary {
  color: var(--n-primary-color);
}

.text-error {
  color: #ff685e;
}
</style>
