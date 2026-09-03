<script setup lang="ts">
/**
 * 表格面板组件 (TablePanel)
 * 
 * j前端参考:
 * - 旧tr\src\views\project\tablePlanel.vue (主实现)
 * - 旧tr\src\views\project\panelTable.vue
 * - 旧tr\src\views\avuetable\crud\tableFlowDataTabs.vue
 * 
 * 功能说明:
 * 1. 支持两种模式: normal(普通) / flowForm(流程表单)
 * 2. Tab筛选 + 角标数量显示
 * 3. 表格数据展示
 * 4. 行点击跳转详情
 * 5. 更多按钮
 * 
 * Tab配置对齐j前端:
 * - normal模式: 待我审批、我的申请、抄送我的、我已办理的、全部
 * - flowForm模式: 待我办理、我已办理的、我抄送的、抄送我的、被退回、被催办、即将超时、已超时
 */
import { ref, computed, onMounted, h } from 'vue';
import {
  NCard, NDataTable, NButton, NIcon, NTag,
  NEmpty, NSpin, NTabs, NTabPane, NBadge, 
  NTooltip, useMessage, NPopselect
} from 'naive-ui';
;
import type { DataTableColumns } from 'naive-ui';
import { mockTableRowData, mockTableCountData, type TableRowData } from './mock-data';

// ==================== 类型定义 ====================

/** 面板类型 */
type TableType = 'flowForm' | 'normal';

/** Tab Key类型 */
type TabKey = '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';

/** Tab配置项 */
interface TabOption {
  label: string;
  value: TabKey;
  countField: string;
  badgeColor?: string;
}

// ==================== Props定义 ====================

interface Props {
  /** 面板类型: flowForm-流程表单类型, normal-普通类型 */
  tableType?: TableType;
  /** 表单ID */
  formId?: string;
  /** 面板标题 */
  title?: string;
  /** 是否显示新建按钮 */
  showAddButton?: boolean;
  /** 是否显示更多按钮 */
  showMoreButton?: boolean;
  /** 是否显示刷新按钮 */
  showRefreshButton?: boolean;
  /** 固定显示的Tab */
  fixedTab?: TabKey;
}

const props = withDefaults(defineProps<Props>(), {
  tableType: 'normal',
  formId: '',
  title: '数据列表',
  showAddButton: false,
  showMoreButton: true,
  showRefreshButton: true,
  fixedTab: undefined
});

// ==================== Emits定义 ====================

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'rowClick', row: TableRowData): void;
  (e: 'add'): void;
  (e: 'more'): void;
  (e: 'tabChange', tabKey: TabKey): void;
}>();

const message = useMessage();

// ==================== 状态定义 ====================

/** 加载状态 */
const loading = ref(false);
const countLoading = ref(false);

/** 表格数据 */
const tableData = ref<TableRowData[]>([]);

/** 当前激活的Tab */
const activeTab = ref<TabKey>('3');

/** 角标数量统计 - 对齐j前端数据结构 */
const countList = ref({
  totalNum: 0,           // 全部
  myApplyNum: 0,         // 我的申请
  myApprovalNum: 0,      // 待我审批的
  myApprovalEdNum: 0,     // 我已办理的
  copyToNum: 0,          // 抄送我的
  copyToNoReadNum: 0,    // 抄送我的未读
  copyToReadEdNum: 0,    // 抄送我的已读
  // flowForm类型专用
  doNum: 0,              // 待我办理
  dealNum: 0,            // 已办理
  myCcNum: 0,           // 我抄送
  ccMyNum: 0,           // 抄送我
  backNum: 0,            // 被退回
  urgeNum: 0,           // 被催办
  timingOutNum: 0,       // 即将超时
  timedOutNum: 0        // 已超时
});

// ==================== Tab配置 - 对齐j前端 ====================

/** 普通类型 Tab配置 - 对应 tablePlanel.vue 的非flowForm模式 */
const normalTabOptions: TabOption[] = [
  { label: '待我审批', value: '3', countField: 'myApprovalNum', badgeColor: '#ff685e' },
  { label: '我的申请', value: '2', countField: 'myApplyNum', badgeColor: '#ff685e' },
  { label: '抄送我的', value: '4', countField: 'copyToNum', badgeColor: '#05b400' },
  { label: '我已办理的', value: '5', countField: 'myApprovalEdNum', badgeColor: '#05b400' },
  { label: '全部', value: '1', countField: 'totalNum', badgeColor: '#ff685e' }
];

/** flowForm类型 Tab配置 - 对应 tablePlanel.vue 的flowForm模式 */
const flowFormTabOptions: TabOption[] = [
  { label: '待我办理', value: '1', countField: 'doNum', badgeColor: '#ff685e' },
  { label: '我已办理的', value: '2', countField: 'dealNum', badgeColor: '#05b400' },
  { label: '我抄送的', value: '3', countField: 'myCcNum', badgeColor: '#05b400' },
  { label: '抄送我的', value: '4', countField: 'ccMyNum', badgeColor: '#05b400' },
  { label: '被退回', value: '6', countField: 'backNum', badgeColor: '#FFD754' },
  { label: '被催办', value: '7', countField: 'urgeNum', badgeColor: '#FFD754' },
  { label: '即将超时', value: '8', countField: 'timingOutNum', badgeColor: '#FFD754' },
  { label: '已超时', value: '9', countField: 'timedOutNum', badgeColor: '#FFD754' }
];

/** 根据类型获取Tab选项 */
const tabOptions = computed(() => {
  return props.tableType === 'flowForm' ? flowFormTabOptions : normalTabOptions;
});

// ==================== 角标颜色获取 - 对齐j前端样式 ====================

/**
 * 获取Tab角标数量
 */
function getBadgeCount(tab: TabOption): number {
  return countList.value[tab.countField as keyof typeof countList.value] || 0;
}

/**
 * 获取角标类型
 * 对齐j前端颜色配置:
 * - 待我审批/全部: 红色 #ff685e (error)
 * - 抄送我的/已办理: 绿色 #05b400 (success)
 * - 被退回/被催办/即将超时/已超时: 黄色 #FFD754 (warning)
 */
function getBadgeType(tab: TabOption): 'error' | 'warning' | 'success' | 'info' {
  switch (tab.badgeColor) {
    case '#05b400':
      return 'success';
    case '#FFD754':
      return 'warning';
    case '#ff685e':
    default:
      return 'error';
  }
}

// ==================== 表格列定义 - 对齐j前端 ====================

/**
 * 表格列定义
 * 对齐 tablePlanel.vue 中的 columns 和 columnsFlow
 */
const columns = computed<DataTableColumns<TableRowData>>(() => [
  {
    title: '#',
    key: 'idx',
    width: 60,
    align: 'center',
    render: (_data, _rowIndex) => {
      return _rowIndex + 1;
    }
  },
  {
    title: '标题',
    key: 'title',
    ellipsis: { tooltip: true },
    minWidth: 180
  },
  {
    title: '当前环节',
    key: 'curStep',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '发起人',
    key: 'userName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '发起时间',
    key: 'startDate',
    width: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row) => {
      const status = row.status as string;
      const statusMap: Record<string, { text: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> = {
        'pending': { text: '待处理', type: 'warning' },
        'processing': { text: '处理中', type: 'info' },
        'completed': { text: '已完成', type: 'success' },
        'rejected': { text: '已拒绝', type: 'error' },
        'cancelled': { text: '已取消', type: 'default' },
        'timeout': { text: '已超时', type: 'error' },
        'back': { text: '已退回', type: 'warning' },
        'urge': { text: '被催办', type: 'warning' }
      };
      const config = statusMap[status] || { text: status || '未知', type: 'default' as const };
      return h(NTag, { type: config.type, size: 'small', bordered: false }, () => config.text);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    align: 'center',
    render: (row) => {
      return h('div', { class: 'action-buttons' }, [
        h(NButton, {
          text: true,
          type: 'primary',
          size: 'small',
          onClick: (e: Event) => {
            e.stopPropagation();
            handleView(row);
          }
        }, () => '查看'),
        h(NButton, {
          text: true,
          type: 'info',
          size: 'small',
          onClick: (e: Event) => {
            e.stopPropagation();
            handleEdit(row);
          }
        }, () => '编辑')
      ]);
    }
  }
]);

// ==================== 数据加载 ====================

/**
 * 加载角标数量 - 使用Mock数据
 */
async function loadCountData() {
  countLoading.value = true;
  try {
    // 使用Mock数据，后续替换为真实API
    countList.value = {
      ...mockTableCountData,
      // 根据tab类型筛选显示
      myApprovalNum: 12,
      myApplyNum: 8,
      totalNum: 25,
      copyToNum: 5,
      myApprovalEdNum: 15,
      doNum: 10,
      dealNum: 8,
      myCcNum: 3,
      ccMyNum: 6,
      backNum: 2,
      urgeNum: 1,
      timingOutNum: 3,
      timedOutNum: 1
    };
  } catch (error) {
    console.error('获取角标数量失败:', error);
  } finally {
    countLoading.value = false;
  }
}

/**
 * 加载表格数据
 */
async function loadTableData() {
  loading.value = true;
  try {
    // 使用Mock数据，后续替换为真实API
    // 根据当前tab类型筛选数据
    let filteredData = [...mockTableRowData];
    
    // 根据tab类型进行数据筛选模拟
    switch (activeTab.value) {
      case '3': // 待我审批
        filteredData = filteredData.filter(d => d.status === 'pending').slice(0, 6);
        break;
      case '2': // 我的申请
        filteredData = filteredData.filter(d => d.status !== 'pending').slice(0, 6);
        break;
      case '4': // 抄送我的
        filteredData = filteredData.filter(d => d.status === 'completed').slice(0, 6);
        break;
      case '5': // 我已办理的
        filteredData = filteredData.filter(d => d.status === 'completed').slice(0, 6);
        break;
      case '1': // 全部
        filteredData = filteredData.slice(0, 6);
        break;
      case '6': // 被退回
        filteredData = filteredData.filter(d => d.status === 'rejected').slice(0, 6);
        break;
      case '7': // 被催办
        filteredData = filteredData.slice(0, 3);
        break;
      case '8': // 即将超时
        filteredData = filteredData.slice(0, 4);
        break;
      case '9': // 已超时
        filteredData = filteredData.filter(d => d.status === 'timeout').slice(0, 6);
        break;
    }
    
    tableData.value = filteredData;
  } catch (error) {
    console.error('加载表格数据失败:', error);
    message.error('加载表格数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * Tab切换处理
 */
function handleTabChange(tab: string) {
  activeTab.value = tab as TabKey;
  loadTableData();
  emit('tabChange', tab as TabKey);
}

/**
 * 行点击处理
 */
function handleRowClick(row: TableRowData) {
  emit('rowClick', row);
}

/**
 * 查看详情 - 对齐j前端URL格式
 */
function handleView(row: TableRowData) {
  const procId = row.procId || (row as any).procid;
  const stepId = row.stepId || (row as any).stepid;
  const formId = row.formId || (row as any).formid || props.formId;
  const instId = row.instId || (row as any).instid;
  const taskId = row.taskId || (row as any).taskid;

  if (procId) {
    // 对齐j前端URL格式: /flow/task/detail?flowId=xxx&stepId=xxx&formId=xxx&instId=xxx&taskId=xxx
    const url = `/flow/task/detail?flowId=${procId}&stepId=${stepId}&formId=${formId}&instId=${instId}&taskId=${taskId}`;
    window.open(url, '_blank');
  } else {
    emit('rowClick', row);
  }
}

/**
 * 编辑
 */
function handleEdit(row: TableRowData) {
  emit('rowClick', row);
}

/**
 * 刷新
 */
function handleRefresh() {
  loadTableData();
  loadCountData();
  emit('refresh');
}

/**
 * 新建
 */
function handleAdd() {
  emit('add');
}

/**
 * 更多 - 跳转完整列表页
 */
function handleMore() {
  if (props.formId) {
    window.open(`/tableData/list?formId=${props.formId}`, '_blank');
  } else {
    emit('more');
  }
}

// ==================== 生命周期 ====================

onMounted(() => {
  // 如果指定了固定tab，使用固定tab
  if (props.fixedTab) {
    activeTab.value = props.fixedTab;
  }
  loadCountData();
  loadTableData();
});

// ==================== 暴露方法 ====================

defineExpose({
  loadTableData,
  loadCountData,
  activeTab
});
</script>

<template>
  <div class="table-panel">
    <NCard
      :bordered="false"
      :body-style="{ padding: '0px' }"
      style="border-radius: 8px; overflow: hidden;"
    >
      <!-- Tab区域 -->
      <div class="panel-tabs-wrapper">
        <NTabs
          :value="activeTab"
          type="line"
          size="small"
          @update:value="handleTabChange"
        >
          <NTabPane
            v-for="tab in tabOptions"
            :key="tab.value"
            :name="tab.value"
            :tab="h('span', { class: 'tab-label' }, [
              h('span', { class: 'tab-text' }, tab.label),
              h(NBadge, {
                value: getBadgeCount(tab),
                max: 999,
                type: getBadgeType(tab),
                class: 'tab-badge',
                offset: [6, -2]
              })
            ])"
          />
        </NTabs>

        <!-- 右上角操作按钮区域 -->
        <div class="header-actions">
          <NButton
            v-if="showAddButton"
            type="primary"
            size="small"
            quaternary
            @click="handleAdd"
          >
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            新建
          </NButton>

          <NButton
            v-if="showRefreshButton"
            text
            type="primary"
            size="small"
            @click="handleRefresh"
          >
            <template #icon>
              <NIcon :component="RefreshOutline" aria-hidden="true" />
            </template>
            刷新
          </NButton>

          <NButton
            v-if="showMoreButton"
            text
            type="default"
            size="small"
            class="more-btn"
            @click="handleMore"
          >
            <NIcon :component="EllipsisHorizontalOutline" :size="18" aria-hidden="true" />
          </NButton>
        </div>
      </div>

      <!-- 表格区域 -->
      <NSpin :show="loading">
        <div class="table-container">
          <NDataTable
            :columns="columns"
            :data="tableData"
            :loading="loading"
            :pagination="false"
            :row-key="(row: TableRowData) => row.id"
            size="small"
            :bordered="false"
            :single-line="true"
            :row-class-name="() => 'table-row'"
            @click-row="(row: TableRowData) => handleRowClick(row)"
          />

          <NEmpty
            v-if="!loading && tableData.length === 0"
            description="暂无数据"
            class="empty-state"
          />
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
/* ==================== 布局样式 ==================== */
.table-panel {
  width: 100%;
}

/* ==================== Tab区域样式 - 对齐j前端 ==================== */
.panel-tabs-wrapper {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid #f0f0f0;
}

:deep(.n-tabs) {
  flex: 1;
}

:deep(.n-tabs-nav) {
  padding: 0;
}

:deep(.n-tabs-tab) {
  padding: 12px 0;
}

:deep(.n-tabs-tab-wrapper) {
  padding: 0 12px;
}

.tab-label {
  display: flex;
  align-items: center;
  gap: 6px;
  position: relative;
}

.tab-text {
  margin-right: 4px;
}

/* ==================== 角标样式 - 对齐j前端 ==================== */
:deep(.tab-badge) {
  font-size: 10px;
  line-height: 1;
}

/* j前端角标样式参考:
 * 待我审批/全部: color: rgb(255, 104, 94) - 红色
 * 抄送我的/已办理: color: #05b400 - 绿色
 * 被退回/被催办/即将超时/已超时: color: #FFD754 - 黄色
 */

/* ==================== 右上角操作按钮 ==================== */
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.more-btn {
  padding: 4px 8px;
}

/* ==================== 表格容器样式 ==================== */
.table-container {
  min-height: 200px;
  background: rgb(var(--container-bg-color));
}

:deep(.n-data-table) {
  --n-td-color: transparent;
  --n-th-color: #fafafa;
  --n-td-color-hover: #f5f5f5;
}

/* 表头样式 - 对齐j前端 */
:deep(.n-data-table-th) {
  background: var(--hover-bg-color) !important;
  font-weight: 500;
  font-size: 13px;
  color: #666;
  padding: 12px 16px;
}

/* 表格行样式 */
:deep(.n-data-table-td) {
  font-size: 13px;
  color: #333;
  padding: 10px 16px;
}

/* 表格行hover效果 */
.table-row {
  cursor: pointer;
  transition: background-color 0.2s;
}

.table-row:hover {
  background-color: var(--hover-bg-color);
}

/* 操作按钮 */
:deep(.action-buttons) {
  display: flex;
  align-items: center;
  gap: 12px;
  justify-content: center;
}

/* ==================== 空状态样式 ==================== */
.empty-state {
  padding: 60px 0;
}

/* ==================== 卡片样式覆盖 ==================== */
:deep(.n-card) {
  border-radius: 8px;
}

/* ==================== j前端样式参考 (tablePlanel.vue) ==================== */
/*
.card-container {
  overflow: hidden;
  position: relative;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: #f6f6f6;
}

.badge {
  position: absolute;
  right: -20px;
  top: 0px;
}

.bages {
  margin-left: 5px;
  display: inline-block;
  width: 27px;
  line-height: 18px;
  text-align: center;
  height: 18px;
  border-radius: 9px;
  color: rgb(255, 104, 94);  // 红色角标
  // 或 color: #05b400;        // 绿色角标
  // 或 color: #FFD754;        // 黄色角标
}
*/
</style>
