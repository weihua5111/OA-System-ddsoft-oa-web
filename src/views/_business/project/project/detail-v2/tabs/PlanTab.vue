<script setup lang="ts">
/**
 * 项目计划标签页
 * 项目计划/WBS管理页面
 */
import { ref, computed, h } from 'vue';
import {
  NCard,
  NButton,
  NDataTable,
  NTag,
  NProgress,
  NSpace,
  NIcon,
  useMessage
} from 'naive-ui';
import {
  DownloadOutline,
  ListOutline,
  BarChartOutline,
  GridOutline,
  AddOutline,
  CreateOutline,
  TrashOutline,
  PeopleOutline,
  ArrowUpDownOutline,
  StarOutline,
  FlagOutline,
  CalendarOutline,
  TimeOutline,
  CashOutline,
  TrendingUpOutline,
  AlertCircleOutline
} from '@vicons/ionicons5';
import type { DataTableColumns, DataTableInst } from 'naive-ui';
import { getLocale } from '@/utils/format';

// Mock数据
import { wbsList, progressStats } from '../mock';

const message = useMessage();
const dataTableRef = ref<DataTableInst | null>(null);

/** 进度统计 */
const stats = ref(progressStats);

/** 统计卡片数据 */
const statCards = computed(() => [
  {
    key: 'progress',
    label: '总进度',
    value: `${stats.value.progress}%`,
    icon: FlagOutline,
    color: '#1890ff',
    progress: stats.value.progress
  },
  {
    key: 'planEndDate',
    label: '计划完成日期',
    value: stats.value.planEndDate,
    icon: CalendarOutline,
    color: '#52c41a'
  },
  {
    key: 'totalDays',
    label: '总工期',
    value: `${stats.value.totalDays}天`,
    icon: TimeOutline,
    color: '#722ed1'
  },
  {
    key: 'planCost',
    label: '计划成本',
    value: stats.value.planCost.toLocaleString(getLocale()),
    icon: CashOutline,
    color: '#faad14'
  },
  {
    key: 'actualCost',
    label: '实际成本',
    value: stats.value.actualCost.toLocaleString(getLocale()),
    icon: CashOutline,
    color: '#13c2c2'
  },
  {
    key: 'costVariance',
    label: '成本偏差',
    value: stats.value.costVariance.toLocaleString(getLocale()),
    icon: TrendingUpOutline,
    color: stats.value.costVariance >= 0 ? '#52c41a' : '#f5222d'
  },
  {
    key: 'scheduleVariance',
    label: '进度偏差',
    value: stats.value.scheduleVariance.toLocaleString(getLocale()),
    icon: AlertCircleOutline,
    color: stats.value.scheduleVariance >= 0 ? '#52c41a' : '#f5222d'
  }
]);

/** WBS树形数据 - 将扁平数据转换为树形 */
interface WbsNode {
  id: number;
  name: string;
  level: number;
  status: string;
  weight: number;
  planStart: string;
  planEnd: string;
  actualStart: string;
  actualEnd: string;
  assignee: string;
  keyNode: string;
  progress: number;
  warningHours: number;
  actualHours: number;
  deliverable: string;
  actualProgress: number;
  children?: WbsNode[];
}

/** 构建WBS树 */
function buildWbsTree(list: typeof wbsList): WbsNode[] {
  // 扩展更多mock字段
  const extendedList: WbsNode[] = list.map((item, index) => ({
    ...item,
    warningHours: (index + 1) * 8,
    actualHours: (index + 1) * 6,
    deliverable: item.status === '已完成' ? '已交付' : item.status === '进行中' ? '进行中' : '-',
    actualProgress: item.progress > 0 ? Math.max(0, item.progress - (index % 3) * 5) : 0
  }));

  const tree: WbsNode[] = [];
  const levelMap = new Map<number, WbsNode[]>();

  extendedList.forEach(item => {
    const node: WbsNode = { ...item };
    const currentLevel = item.level;

    if (currentLevel === 1) {
      tree.push(node);
    } else {
      const parentLevel = currentLevel - 1;
      const parents = levelMap.get(parentLevel);
      if (parents && parents.length > 0) {
        const parent = parents[parents.length - 1];
        if (!parent.children) {
          parent.children = [];
        }
        parent.children.push(node);
      }
    }

    if (!levelMap.has(currentLevel)) {
      levelMap.set(currentLevel, []);
    }
    levelMap.get(currentLevel)!.push(node);
  });

  return tree;
}

const wbsTreeData = ref<WbsNode[]>(buildWbsTree(wbsList));

/** 状态标签类型映射 */
const statusTagType: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = {
  '正常': 'success',
  '已完成': 'success',
  '进行中': 'info',
  '未开始': 'default',
  '延期': 'error'
};

/** 状态标签颜色映射 */
const statusTagColor: Record<string, string> = {
  '正常': 'success',
  '已完成': 'success',
  '进行中': 'info',
  '未开始': 'default',
  '延期': 'error'
};

/** 序号生成器 */
function generateIndex(row: WbsNode, rowIndex: number): string {
  return String(rowIndex + 1);
}

/** 表格列定义 */
const columns = ref<DataTableColumns>([
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center',
    render: (_row, index) => h('span', { style: 'color: #6b7280; font-size: 12px;' }, String(index + 1))
  },
  {
    title: '节点名称',
    key: 'name',
    width: 220,
    ellipsis: { tooltip: true },
    render: (row) => h(
      'span',
      {
        style: {
          fontWeight: row.level === 1 ? '600' : '400',
          color: row.level === 1 ? '#1f2937' : '#374151',
          fontSize: '13px'
        }
      },
      row.name
    )
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    align: 'center',
    render: (row) => h(
      NTag,
      {
        size: 'small',
        type: statusTagType[row.status] || 'default',
        round: true,
        bordered: false
      },
      { default: () => row.status }
    )
  },
  {
    title: '成果',
    key: 'deliverable',
    width: 80,
    align: 'center',
    render: (row) => h(
      'span',
      { style: 'color: #6b7280; font-size: 12px;' },
      row.deliverable
    )
  },
  {
    title: '权重',
    key: 'weight',
    width: 70,
    align: 'center',
    render: (row) => h(
      'span',
      { style: 'color: #374151; font-size: 12px;' },
      row.weight || '-'
    )
  },
  {
    title: '计划开始日期',
    key: 'planStart',
    width: 110,
    align: 'center',
    render: (row) => h(
      'span',
      { style: 'color: #6b7280; font-size: 12px;' },
      row.planStart
    )
  },
  {
    title: '计划结束日期',
    key: 'planEnd',
    width: 110,
    align: 'center',
    render: (row) => h(
      'span',
      { style: 'color: #6b7280; font-size: 12px;' },
      row.planEnd
    )
  },
  {
    title: '实际开始日期',
    key: 'actualStart',
    width: 110,
    align: 'center',
    render: (row) => h(
      'span',
      { style: 'color: #6b7280; font-size: 12px;' },
      row.actualStart || '-'
    )
  },
  {
    title: '实际结束日期',
    key: 'actualEnd',
    width: 110,
    align: 'center',
    render: (row) => h(
      'span',
      { style: 'color: #6b7280; font-size: 12px;' },
      row.actualEnd || '-'
    )
  },
  {
    title: '预警工时',
    key: 'warningHours',
    width: 80,
    align: 'center',
    render: (row) => h(
      'span',
      {
        style: {
          color: row.actualHours > row.warningHours ? '#f5222d' : '#6b7280',
          fontSize: '12px'
        }
      },
      `${row.warningHours}h`
    )
  },
  {
    title: '实际工时',
    key: 'actualHours',
    width: 80,
    align: 'center',
    render: (row) => h(
      'span',
      { style: 'color: #374151; font-size: 12px;' },
      `${row.actualHours}h`
    )
  },
  {
    title: '负责人',
    key: 'assignee',
    width: 90,
    align: 'center',
    ellipsis: { tooltip: true },
    render: (row) => h(
      'span',
      { style: 'color: #374151; font-size: 12px;' },
      row.assignee || '-'
    )
  },
  {
    title: '进度',
    key: 'progress',
    width: 140,
    render: (row) => h(
      'div',
      { style: 'display: flex; align-items: center; gap: 8px;' },
      [
        h(NProgress, {
          percentage: row.progress,
          'show-indicator': false,
          height: 6,
          color: row.progress === 100 ? '#52c41a' : '#1890ff',
          'rail-color': '#f0f0f0'
        }),
        h(
          'span',
          {
            style: {
              fontSize: '12px',
              color: '#6b7280',
              minWidth: '36px',
              textAlign: 'right'
            }
          },
          `${row.progress}%`
        )
      ]
    )
  },
  {
    title: '关键节点',
    key: 'keyNode',
    width: 80,
    align: 'center',
    render: (row) => h(
      NTag,
      {
        size: 'small',
        type: row.keyNode === '关键' ? 'warning' : 'default',
        round: true,
        bordered: false
      },
      { default: () => row.keyNode }
    )
  },
  {
    title: '实际进度',
    key: 'actualProgress',
    width: 140,
    render: (row) => h(
      'div',
      { style: 'display: flex; align-items: center; gap: 8px;' },
      [
        h(NProgress, {
          percentage: row.actualProgress,
          'show-indicator': false,
          height: 6,
          color: row.actualProgress >= row.progress ? '#52c41a' : '#faad14',
          'rail-color': '#f0f0f0'
        }),
        h(
          'span',
          {
            style: {
              fontSize: '12px',
              color: '#6b7280',
              minWidth: '36px',
              textAlign: 'right'
            }
          },
          `${row.actualProgress}%`
        )
      ]
    )
  }
]);

/** 视图模式 */
const viewMode = ref<'tree' | 'gantt' | 'list' | 'stats'>('tree');

/** 操作按钮配置 */
const viewActions = [
  { key: 'tree', label: '树状', icon: ListOutline },
  { key: 'gantt', label: '甘特图', icon: BarChartOutline },
  { key: 'list', label: '列表', icon: GridOutline },
  { key: 'stats', label: '统计', icon: BarChartOutline }
];

const editActions = [
  { key: 'add', label: '新建计划', icon: AddOutline, type: 'primary' as const },
  { key: 'edit', label: '编辑计划', icon: CreateOutline },
  { key: 'delete', label: '删除计划', icon: TrashOutline }
];

const moreActions = [
  { key: 'owner', label: '负责人变更', icon: PeopleOutline },
  { key: 'member', label: '成员调整', icon: PeopleOutline },
  { key: 'level', label: '增减层级', icon: ArrowUpDownOutline },
  { key: 'order', label: '调整顺序', icon: ArrowUpDownOutline },
  { key: 'keyTask', label: '关键任务设置', icon: StarOutline },
  { key: 'sort', label: '全局排序', icon: ArrowUpDownOutline }
];

/** 选中行 */
const selectedRowKeys = ref<number[]>([]);

/** 切换视图模式 */
function switchViewMode(mode: string) {
  viewMode.value = mode as typeof viewMode.value;
}

/** 处理操作 */
function handleAction(action: string) {
  const actionMap: Record<string, string> = {
    export: '导出',
    add: '新建计划',
    edit: '编辑计划',
    delete: '删除计划',
    owner: '负责人变更',
    member: '成员调整',
    level: '增减层级',
    order: '调整顺序',
    keyTask: '关键任务设置',
    sort: '全局排序'
  };

  if (action === 'delete') {
    if (selectedRowKeys.value.length === 0) {
      message.warning('请先选择要删除的计划');
      return;
    }
    message.success(`已删除 ${selectedRowKeys.value.length} 项计划`);
    return;
  }

  message.info(`${actionMap[action] || action}`);
}
</script>

<template>
  <div class="plan-tab">
    <!-- 顶部统计卡片 -->
    <NCard class="stats-card" size="small">
      <div class="stats-row">
        <div
          v-for="(card, index) in statCards"
          :key="card.key"
          class="stat-item"
          :class="{ 'with-progress': card.progress !== undefined }"
        >
          <div class="stat-icon" :style="{ background: card.color + '15', color: card.color }">
            <NIcon :size="18" :component="card.icon" aria-hidden="true" />
          </div>
          <div class="stat-info">
            <div class="stat-label">{{ card.label }}</div>
            <div class="stat-value" :style="{ color: card.color }">{{ card.value }}</div>
            <div v-if="card.progress !== undefined" class="stat-progress">
              <NProgress
                :percentage="card.progress"
                :show-indicator="false"
                height="4"
                :color="card.color"
                rail-color="#f0f0f0"
              />
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 操作按钮栏 -->
    <NCard class="toolbar-card" size="small">
      <div class="toolbar">
        <div class="toolbar-left">
          <NButton size="small" @click="handleAction('export')">
            <template #icon>
              <NIcon :size="14" :component="DownloadOutline" aria-hidden="true" />
            </template>
            导出
          </NButton>

          <div class="view-switcher">
            <NButton
              v-for="action in viewActions"
              :key="action.key"
              size="small"
              :type="viewMode === action.key ? 'primary' : 'default'"
              :quaternary="viewMode !== action.key"
              @click="switchViewMode(action.key)"
            >
              <template #icon>
                <NIcon :size="14" :component="action.icon" aria-hidden="true" />
              </template>
              {{ action.label }}
            </NButton>
          </div>
        </div>

        <div class="toolbar-right">
          <NSpace size="small">
            <NButton
              v-for="action in editActions"
              :key="action.key"
              size="small"
              :type="action.type"
              @click="handleAction(action.key)"
            >
              <template #icon>
                <NIcon :size="14" :component="action.icon" aria-hidden="true" />
              </template>
              {{ action.label }}
            </NButton>

            <NButton size="small" @click="handleAction('owner')">
              <template #icon>
                <NIcon :size="14" :component="PeopleOutline" aria-hidden="true" />
              </template>
              负责人变更
            </NButton>

            <NButton size="small" @click="handleAction('member')">
              成员调整
            </NButton>

            <NButton size="small" @click="handleAction('level')">
              增减层级
            </NButton>

            <NButton size="small" @click="handleAction('order')">
              调整顺序
            </NButton>

            <NButton size="small" @click="handleAction('keyTask')">
              <template #icon>
                <NIcon :size="14" :component="StarOutline" aria-hidden="true" />
              </template>
              关键任务设置
            </NButton>

            <NButton size="small" @click="handleAction('sort')">
              全局排序
            </NButton>
          </NSpace>
        </div>
      </div>
    </NCard>

    <!-- WBS树形表格 -->
    <NCard class="table-card" size="small">
      <NDataTable
        ref="dataTableRef"
        :columns="columns"
        :data="wbsTreeData"
        :row-key="(row: any) => row.id"
        :pagination="false"
        :bordered="false"
        :single-line="false"
        :striped="true"
        :default-expand-all="true"
        :checked-row-keys="selectedRowKeys"
        @update:checked-row-keys="(keys) => selectedRowKeys = keys as number[]"
        class="wbs-table"
        size="small"
      />
    </NCard>
  </div>
</template>

<style scoped>
.plan-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 统计卡片 */
.stats-card {
  border-radius: 8px;
}

.stats-row {
  display: flex;
  align-items: stretch;
  gap: 0;
}

.stat-item {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 16px;
  border-right: 1px solid #f0f0f0;
}

.stat-item:last-child {
  border-right: none;
}

.stat-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-label {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 2px;
}

.stat-value {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
}

.stat-progress {
  margin-top: 4px;
}

/* 工具栏 */
.toolbar-card {
  border-radius: 8px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.view-switcher {
  display: flex;
  gap: 4px;
  background: var(--hover-bg-color);
  padding: 2px;
  border-radius: 6px;
}

.toolbar-right {
  display: flex;
  align-items: center;
}

/* 表格 */
.table-card {
  border-radius: 8px;
}

.wbs-table {
  --n-border-color: #f0f0f0;
  --n-th-color: #fafafa;
  --n-th-text-color: #6b7280;
  --n-td-color: #ffffff;
  --n-td-color-hover: #f5faff;
  --n-font-size: 12px;
}

.wbs-table :deep(.n-data-table-th) {
  font-weight: 600;
  font-size: 12px;
  color: #6b7280;
  background: var(--hover-bg-color);
}

.wbs-table :deep(.n-data-table-td) {
  font-size: 12px;
}

.wbs-table :deep(.n-data-table-tr:hover .n-data-table-td) {
  background-color: #f5faff;
}

.wbs-table :deep(.n-data-table-indent) {
  width: 24px;
}

.wbs-table :deep(.n-data-table-expand-trigger) {
  color: #1890ff;
}
</style>
