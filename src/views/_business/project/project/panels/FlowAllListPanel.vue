<script setup lang="ts">
/**
 * 流程全部列表面板组件
 * j前端参考: flowAllListPanel.vue
 * 
 * 功能说明：
 * 1. 流程全部列表展示
 * 2. Tab切换待办/已办/抄送
 * 3. 流程状态筛选
 */
import { ref, onMounted } from 'vue';
import { 
  NCard, NTabs, NTabPane, NBadge, NDataTable, NTag, NButton, 
  NIcon, NEmpty, NSpin, useMessage 
} from 'naive-ui';
;
import type { DataTableColumns } from 'naive-ui';
import PanelContainer from '../components/PanelContainer.vue';
import { fetchFlowList, fetchFlowCount } from '@/service/api/project';
import type { FlowInstance, FlowCount, FlowListType } from '@/types/api/project';

const message = useMessage();

const loading = ref(false);
const activeTab = ref<FlowListType>('todo');
const tableData = ref<FlowInstance[]>([]);
const countData = ref<FlowCount>({
  allCounts: 0,
  commonly: 0,
  timeOut: 0,
  urgent: 0,
  daiban: 0,
  yibanlc: 0
});

const columns: DataTableColumns<FlowInstance> = [
  {
    title: '标题',
    key: 'name',
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'flow-title', onClick: () => openDetail(row) }, row.name || row.title);
    }
  },
  {
    title: '发起人',
    key: 'userName',
    width: 100
  },
  {
    title: '当前步骤',
    key: 'curStep',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '发起时间',
    key: 'startDate',
    width: 140,
    render(row) {
      const date = row.startDate || row.startdate;
      if (!date) return '-';
      return date.substring(0, 16);
    }
  }
];

/**
 * Tab切换
 */
function handleTabChange(key: string) {
  activeTab.value = key as FlowListType;
  loadFlowList();
}

/**
 * 加载流程列表
 */
async function loadFlowList() {
  loading.value = true;
  
  try {
    const params: Record<string, unknown> = {
      pageSize: 10
    };
    
    if (activeTab.value === 'todo') {
      params.type = '1';
    } else if (activeTab.value === 'done') {
      params.type = '2';
    } else if (activeTab.value === 'cc') {
      params.type = '4';
    } else if (activeTab.value === 'start') {
      params.type = '3';
    }
    
    const res = await fetchFlowList(params as any);
    if (res?.data) {
      tableData.value = res.data;
    }
  } catch (error) {
    console.error('加载流程列表失败:', error);
    message.error('加载流程列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 打开详情
 */
function openDetail(record: FlowInstance) {
  const taskId = record.taskId || record.taskid;
  const procId = record.procId || record.procid;
  const url = `/flow/task/detail?flowId=${procId}&taskId=${taskId}`;
  window.open(url);
}

/**
 * 刷新
 */
function handleRefresh() {
  loadFlowList();
}

onMounted(() => {
  loadFlowList();
});
</script>

<template>
  <div class="flow-all-list-panel">
    <NCard 
      :bordered="false" 
      :body-style="{ padding: '0' }" 
      style="border-radius: 8px;"
    >
      <div class="panel-header-custom">
        <NTabs 
          :value="activeTab" 
          type="line"
          @update:value="handleTabChange"
        >
          <NTabPane name="todo">
            <template #tab>
              <NBadge :value="countData.daiban" :max="999">
                <span>待办</span>
              </NBadge>
            </template>
          </NTabPane>
          <NTabPane name="done">
            <template #tab>
              <NBadge :value="countData.yibanlc" :max="999">
                <span>已办</span>
              </NBadge>
            </template>
          </NTabPane>
          <NTabPane name="cc" tab="抄送" />
          <NTabPane name="start" tab="发起" />
        </NTabs>

        <div class="header-actions">
          <NButton quaternary circle @click="handleRefresh">
            <template #icon>
              <NIcon :component="EllipsisVerticalOutline" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </div>

      <NSpin :show="loading">
        <div class="table-container">
          <NDataTable
            :columns="columns"
            :data="tableData"
            :loading="loading"
            :pagination="true"
            :row-key="(row: FlowInstance) => row.taskId || row.taskid || ''"
            size="small"
          />
          
          <NEmpty v-if="!loading && tableData.length === 0" description="暂无数据" />
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.flow-all-list-panel {
  width: 100%;
}

.panel-header-custom {
  display: flex;
  align-items: center;
  position: relative;
}

.header-actions {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
}

.table-container {
  max-height: 400px;
  overflow-y: auto;
}

.flow-title {
  cursor: pointer;
  color: #0088fe;
}

.flow-title:hover {
  text-decoration: underline;
}

:deep(.n-tabs) {
  padding-left: 16px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
