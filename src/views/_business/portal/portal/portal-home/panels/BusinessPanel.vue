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

// 徽标相对标题的偏移量，三个面板取值一致，抽成常量避免在模板里重复写数组字面量
const BADGE_OFFSET = [6, -4];

/**
 * 生成 Tab 标题的渲染函数。
 * 之前是把 h('span', {}, [...]) 直接内联写进模板的 :tab 属性里，
 * 多行数组一旦被格式化工具重排，属性值里会析出裸露的 ']'，模板直接解析失败，
 * 因此这里收进 script —— 模板里只留 makeTab(...) 单行调用，重排规则无从下手。
 */
function makeTab(label: string, badgeProps: Record<string, any>) {
  return () => h('span', {}, [label, h(NBadge, badgeProps)]);
}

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
          <NTabPane name="1" :tab="makeTab('待办工作', { dot: stats.doNum > 0, type: 'error' })" />
          <NTabPane name="2" :tab="makeTab('已办工作', { dot: stats.dealNum > 0, type: 'success' })" />
        </NTabs>

        <div class="screen-tabs">
          <NTabs type="line" :value="activeScreen" size="small" @update:value="handleScreenChange">
            <NTabPane
              name="全部"
              :tab="makeTab('全部', { count: stats.allCounts, overflowCount: 999, offset: BADGE_OFFSET })"
            />
            <NTabPane
              name="紧急"
              :tab="makeTab('紧急', { count: stats.urgent, overflowCount: 999, offset: BADGE_OFFSET })"
            />
            <NTabPane
              name="一般"
              :tab="makeTab('一般', { count: stats.commonly, overflowCount: 999, offset: BADGE_OFFSET })"
            />
            <NTabPane
              name="超时"
              :tab="makeTab('超时', { count: stats.timeOut, overflowCount: 999, offset: BADGE_OFFSET })"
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
