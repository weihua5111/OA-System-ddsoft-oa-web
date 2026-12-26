<script setup lang="ts">
/**
 * 业务面板组件
 * 展示待办工作、已办工作等业务数据
 *
 * config / panelData 由父组件 portal-home/index.vue 按统一契约下发，
 * 但本目录所有面板目前都展示内置示例数据、尚未消费这两项。
 * 声明必须保留：删掉会让父组件传参落到 fallthrough attrs 上并触发控制台告警。
 * 因此整个目录统一豁免 vue/no-unused-properties，等接入真实数据时再去掉。
 */
/* eslint-disable vue/no-unused-properties */
import { h, onMounted, ref } from 'vue';
import { NBadge, NButton, NDataTable, NEmpty, NIcon, NTabPane, NTabs, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { EllipsisHorizontalOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

// 只调用 defineProps 不接收返回值：本面板无需读取，避免留下未使用的变量。
withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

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
interface BusinessRow {
  id: string;
  name: string;
  userName: string;
  curStep: string;
  abstractInfo: string;
  urgency?: string;
}

const columns: DataTableColumns<BusinessRow> = [
  {
    title: '标题',
    key: 'name',
    ellipsis: { tooltip: true },
    // 原模板 #name 插槽未在列上声明 slot，NDataTable 不会渲染；改为 render 以恢复紧急度标签+标题
    render: row =>
      h('div', { class: 'cell-name' }, [
        row.urgency === '紧急'
          ? h(NTag, { type: 'error', size: 'small' }, { default: () => '紧急' })
          : h(NTag, { type: 'info', size: 'small' }, { default: () => '一般' }),
        h('span', { class: 'name-text' }, row.name)
      ])
  },
  { title: '发起人', key: 'userName', width: 100 },
  { title: '当前步骤', key: 'curStep', width: 150, ellipsis: { tooltip: true } },
  { title: '摘要', key: 'abstractInfo', ellipsis: { tooltip: true } }
];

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
  window.open('/workflow/workflow/task', '_blank');
}

function viewDetail(_row: any) {
  // 本面板目前是示例数据，没有真实 instId/procId，跳任务中心而不是失效的 /flow/task/detail
  window.open('/workflow/workflow/task', '_blank');
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    emit('refresh');
  }, 500);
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
          :row-key="(row: BusinessRow) => row.id"
          @row-click="viewDetail"
        />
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
  color: var(--text-4);
}

.more-btn:hover {
  color: rgb(var(--primary-color));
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
  color: rgb(var(--primary-color));
  cursor: pointer;
}

.name-text:hover {
  text-decoration: underline;
}
</style>
