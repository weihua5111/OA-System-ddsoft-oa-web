<script setup lang="ts">
/**
 * 表格面板组件
 * 展示表格数据列表
 *
 * config 已用于读取 formId；panelData 由父组件 portal-home/index.vue 按统一契约
 * 下发，但本目录所有面板目前都展示内置示例数据、尚未消费它。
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

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
}>();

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
interface TableRow {
  id: string;
  title: string;
  type: string;
  status: string;
  createTime: string;
}

const columns: DataTableColumns<TableRow> = [
  // 原 #index 插槽未在列上声明 slot，NDataTable 不渲染；改用 render 输出序号
  { title: '#', key: 'index', width: 50, render: (_row, index) => index + 1 },
  { title: '标题', key: 'title', ellipsis: { tooltip: true } },
  { title: '类型', key: 'type', width: 100 },
  // 原 #status 插槽同理改为 render，恢复状态标签着色
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => h(NTag, { type: getStatusType(row.status), size: 'small' }, { default: () => row.status })
  },
  { title: '创建时间', key: 'createTime', width: 120 }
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
            :tab="makeTab('待我审批', { count: stats.myApprovalNum, overflowCount: 999, offset: BADGE_OFFSET })"
          />
          <NTabPane
            name="2"
            :tab="makeTab('我的申请', { count: stats.myApplyNum, overflowCount: 999, offset: BADGE_OFFSET })"
          />
          <NTabPane
            name="4"
            :tab="makeTab('抄送我的', { count: stats.copyToNum, overflowCount: 999, offset: BADGE_OFFSET })"
          />
          <NTabPane
            name="5"
            :tab="makeTab('我已办理的', { count: stats.dealNum, overflowCount: 999, offset: BADGE_OFFSET })"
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
          :row-key="(row: TableRow) => row.id"
          @row-click="viewDetail"
        />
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
  color: var(--text-4);
}

.more-btn:hover {
  color: rgb(var(--primary-color));
}

.table-container {
  max-height: 300px;
  overflow: auto;
}
</style>
