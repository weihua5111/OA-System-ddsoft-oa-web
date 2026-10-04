<script setup lang="ts">
/**
 * 业务面板组件
 * 展示待办工作、已办工作等业务数据
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NAvatar,
  NBadge,
  NButton,
  NDataTable,
  NEmpty,
  NIcon,
  NPopover,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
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
const activeTab = ref('1');
const activeScreen = ref('全部');

// 表格数据
const tableData = ref([
  {
    id: '1',
    name: '请假申请审批',
    userName: '张三',
    userPhoto: '',
    curStep: '部门经理审批',
    startDate: '2026-04-06 09:30:00',
    urgency: '紧急',
    curHandler: '李四',
    abstractInfo: '员工王五提交请假申请'
  },
  {
    id: '2',
    name: '费用报销审批',
    userName: '李四',
    userPhoto: '',
    curStep: '财务审核',
    startDate: '2026-04-05 14:20:00',
    urgency: '一般',
    curHandler: '赵六',
    abstractInfo: '差旅费用报销申请'
  },
  {
    id: '3',
    name: '采购申请',
    userName: '王五',
    userPhoto: '',
    curStep: '采购确认',
    startDate: '2026-04-04 16:45:00',
    urgency: '紧急',
    curHandler: '孙七',
    abstractInfo: '办公设备采购申请'
  }
]);

// 统计数据
const stats = ref({
  allCounts: 3,
  commonly: 2,
  urgent: 1,
  timeOut: 0,
  doNum: 3,
  dealNum: 5
});

// 表格列
const columns = [
  { title: '标题', key: 'name', ellipsis: { tooltip: true } },
  { title: '发起人', key: 'userName', width: 100 },
  { title: '当前步骤', key: 'curStep', width: 150, ellipsis: { tooltip: true } },
  { title: '摘要', key: 'abstractInfo', ellipsis: { tooltip: true } }
];

// 当前状态徽章
const currentBadge = computed(() => {
  switch (activeScreen.value) {
    case '紧急':
      return stats.value.urgent;
    case '一般':
      return stats.value.commonly;
    case '超时':
      return stats.value.timeOut;
    default:
      return stats.value.allCounts;
  }
});

// 方法
function handleTabChange(key: string) {
  activeTab.value = key;
}

function handleScreenChange(key: string) {
  activeScreen.value = key;
}

function goToBusiness() {
  window.open('/flow/task', '_blank');
}

function viewDetail(row: any) {
  window.open(`/flow/task/detail?flowId=${row.id}`, '_blank');
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
}

function getUrgencyTagType(urgency: string) {
  return urgency === '紧急' ? 'error' : 'info';
}

onMounted(() => {
  // 加载数据
});
</script>

<template>
  <PanelContainer title="业务面板" icon="i-carbon-document" :loading="loading" @refresh="handleRefresh">
    <div class="business-panel">
      <!-- 顶部Tab和筛选 -->
      <div class="panel-header">
        <NTabs type="line" :value="activeTab" size="small" @update:value="handleTabChange">
          <NTabPane
name="1" :tab="() => h('span', {}, [
            '待办工作',
            h(NBadge, { dot: stats.doNum > 0, type: 'error' })
          />
          <NTabPane
name="2" :tab="() => h('span', {}, [
            '已办工作',
            h(NBadge, { dot: stats.dealNum > 0, type: 'success' })
          />
        </NTabs>

        <div class="screen-tabs">
          <NTabs type="line" :value="activeScreen" size="small" @update:value="handleScreenChange">
            <NTabPane
              name="全部"
              :tab="
                () =>
                  h('span', {}, ['全部', h(NBadge, { count: stats.allCounts, overflowCount: 999, offset: [6, -4] })])
              "
            />
            <NTabPane
              name="紧急"
              :tab="
                () => h('span', {}, ['紧急', h(NBadge, { count: stats.urgent, overflowCount: 999, offset: [6, -4] })])
              "
            />
            <NTabPane
              name="一般"
              :tab="
                () => h('span', {}, ['一般', h(NBadge, { count: stats.commonly, overflowCount: 999, offset: [6, -4] })])
              "
            />
            <NTabPane
              name="超时"
              :tab="
                () => h('span', {}, ['超时', h(NBadge, { count: stats.timeOut, overflowCount: 999, offset: [6, -4] })])
              "
            />
          </NTabs>
        </div>

        <NButton text class="more-btn" @click="goToBusiness">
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
          <template #name="{ row }">
            <div class="cell-name">
              <NTag v-if="row.urgency === '紧急'" type="error" size="small">紧急</NTag>
              <NTag v-else type="info" size="small">一般</NTag>
              <span class="name-text">{{ row.name }}</span>
            </div>
          </template>
        </NDataTable>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.business-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-header {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.panel-header :deep(.n-tabs) {
  flex: 1;
}

.screen-tabs {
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

.cell-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.name-text {
  color: #0088fe;
  cursor: pointer;
}

.name-text:hover {
  text-decoration: underline;
}
</style>
