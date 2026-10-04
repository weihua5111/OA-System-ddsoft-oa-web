<script setup lang="ts">
/**
 * 表格面板组件
 * 展示表格数据列表
 */
import { h, onMounted, ref } from 'vue';
import { NBadge, NButton, NDataTable, NEmpty, NIcon, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import { EllipsisHorizontalOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const activeTab = ref('3');
const formId = ref('');

// Tab类型数据
const dataType = ref('3');

// 统计数据
const stats = ref({
  totalNum: 5,
  myApplyNum: 2,
  myApprovalNum: 3,
  copyToNum: 0,
  dealNum: 4,
  doNum: 3
});

// 表格数据
const tableData = ref([
  { id: '1', title: '测试数据1', type: '类型A', status: '进行中', createTime: '2026-04-05' },
  { id: '2', title: '测试数据2', type: '类型B', status: '已完成', createTime: '2026-04-04' },
  { id: '3', title: '测试数据3', type: '类型A', status: '进行中', createTime: '2026-04-03' }
]);

// 表格列
const columns = [
  { title: '#', key: 'index', width: 50 },
  { title: '标题', key: 'title', ellipsis: { tooltip: true } },
  { title: '类型', key: 'type', width: 100 },
  { title: '状态', key: 'status', width: 100 },
  { title: '创建时间', key: 'createTime', width: 120 }
];

// 方法
function handleTabChange(key: string) {
  activeTab.value = key;
  dataType.value = key;
  loadData();
}

function loadData() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
  }, 500);
}

function goToTable() {
  if (formId.value) {
    window.open(`/tableData/list?formId=${formId.value}`, '_blank');
  } else {
    window.open('/tableData', '_blank');
  }
}

function viewDetail(row: any) {
  if (formId.value) {
    window.open(`/tableData/detail?formId=${formId.value}&id=${row.id}`, '_blank');
  }
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

function getStatusType(status: string): 'default' | 'info' | 'success' | 'warning' {
  switch (status) {
    case '进行中':
      return 'info';
    case '已完成':
      return 'success';
    case '已取消':
      return 'warning';
    default:
      return 'default';
  }
}

onMounted(() => {
  if (props.config?.formId) {
    formId.value = props.config.formId;
  }
  loadData();
});
</script>

<template>
  <PanelContainer title="表格面板" icon="i-carbon-table" :loading="loading" @refresh="handleRefresh">
    <div class="table-panel">
      <!-- 顶部Tab -->
      <div class="panel-header">
        <NTabs type="line" :value="activeTab" size="small" @update:value="handleTabChange">
          <NTabPane
            name="3"
            :tab="
              () =>
                h('span', {}, [
                  '待我审批',
                  h(NBadge, { count: stats.myApprovalNum, overflowCount: 999, offset: [6, -4] })
                ])
            "
          />
          <NTabPane
            name="2"
            :tab="() => h('span', {}, [
            '我的申请',
            h(NBadge, { count: stats.myApplyNum, overflowCount: 999, offset: [6, -4] })
            "
          />
          <NTabPane
            name="4"
            :tab="() => h('span', {}, [
            '抄送我的',
            h(NBadge, { count: stats.copyToNum, overflowCount: 999, offset: [6, -4] })
            "
          />
          <NTabPane
            name="5"
            :tab="() => h('span', {}, [
            '我已办理的',
            h(NBadge, { count: stats.dealNum, overflowCount: 999, offset: [6, -4] })
            "
          />
        </NTabs>

        <NButton text class="more-btn" @click="goToTable">
          <template #icon>
            <NIcon :component="EllipsisHorizontalOutline" :size="20" aria-hidden="true" />
          </template>
        </NButton>
      </div>

      <!-- 表格数据 -->
      <div class="table-container">
        <NEmpty v-if="tableData.length === 0" description="暂无数据" size="small" />

        <NDataTable
          v-else
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :bordered="false"
          size="small"
          :row-key="(row: any) => row.id"
          @row-click="viewDetail"
        >
          <template #index="{ index }">
            {{ index + 1 }}
          </template>
          <template #status="{ row }">
            <NTag :type="getStatusType(row.status)" size="small">
              {{ row.status }}
            </NTag>
          </template>
        </NDataTable>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.table-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-header {
  position: relative;
  display: flex;
  align-items: flex-start;
}

.panel-header :deep(.n-tabs) {
  flex: 1;
}

.more-btn {
  position: absolute;
  right: 0;
  top: 0;
  color: #ccc;
}

.more-btn:hover {
  color: #0088fe;
}

.table-container {
  max-height: 300px;
  overflow: auto;
}
</style>
