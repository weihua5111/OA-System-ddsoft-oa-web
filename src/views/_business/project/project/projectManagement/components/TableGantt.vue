<script setup lang="ts">
/**
 * 甘特图表格组件
 * 树形表格展示任务结构
 *
 * 功能说明：
 * 1. 树形结构展示
 * 2. 懒加载子节点
 * 3. 状态颜色区分
 * 4. 点击跳转详情
 */
import { h, ref, watch } from 'vue';
import { NButton, NDataTable, NEmpty, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { GanttTableRow } from '../types';
import { fetchGanttTableData } from '../api';

interface Props {
  /** 项目模型ID */
  modelId?: string | null;
  /** 是否加载中 */
  loading?: boolean;
}

// 注意：defineProps/withDefaults 是编译宏，只能出现在 <script setup> 中。
// 先前误将宏放进普通 <script> 块，宏不被编译也不导入，运行时抛
// "withDefaults is not defined" 并阻断整个路由启动（页面白屏）。
const props = withDefaults(defineProps<Props>(), {
  modelId: null,
  loading: false
});

const emit = defineEmits<{
  (e: 'row-click', row: GanttTableRow): void;
  (e: 'project-click', project: { id: string; name: string }): void;
}>();

const message = useMessage();

/** 表格数据 */
const tableData = ref<GanttTableRow[]>([]);

/** 加载状态 */
const localLoading = ref(false);

/** 懒加载数据映射 */
const loadedChildren = ref<Record<string, boolean>>({});

/** 当前展开的行 key，受控传入表格；用于在展开时触发子节点懒加载 */
const expandedRowKeys = ref<string[]>([]);

/** 获取状态类型 */
function getStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    '0': 'default',
    '1': 'info',
    '2': 'error',
    '3': 'success'
  };
  return map[status || '0'] || 'default';
}

/** 获取状态文本 */
function getStatusText(status?: string): string {
  const map: Record<string, string> = {
    '0': '未开始',
    '1': '进行中',
    '2': '已超时',
    '3': '已完成'
  };
  return map[status || '0'] || '未知';
}

/** 格式化日期 */
function formatDate(dateStr?: string): string {
  if (!dateStr) return '-';
  return dateStr.substring(0, 10);
}

/** 表格列定义 */
const columns: DataTableColumns<GanttTableRow> = [
  {
    title: '项目清单',
    key: 'name',
    width: 220,
    ellipsis: { tooltip: true },
    render(row) {
      return row.name;
    }
  },
  {
    title: '负责人',
    key: 'managerName',
    width: 100,
    align: 'center'
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      return h(
        NTag,
        {
          type: getStatusType(row.status),
          size: 'small',
          round: true
        },
        { default: () => getStatusText(row.status) }
      );
    }
  },
  {
    title: '开始时间',
    key: 'startDate',
    width: 120,
    align: 'center',
    render(row) {
      return formatDate(row.startDate);
    }
  },
  {
    title: '结束时间',
    key: 'endDate',
    width: 120,
    align: 'center',
    render(row) {
      return formatDate(row.endDate);
    }
  },
  {
    title: '工时',
    key: 'workHour',
    width: 80,
    align: 'center'
  },
  {
    title: '项目/任务',
    key: 'taskInfo',
    ellipsis: { tooltip: true },
    render(row) {
      const tasks = row.oaTasks || [];
      const projects = row.oaProject || [];
      const items: string[] = [];

      tasks.forEach(task => {
        items.push(`【任务】${task.title}`);
      });

      projects.forEach(proj => {
        items.push(`【项目】${proj.title || proj.name}`);
      });

      return items.length > 0 ? items.join('；') : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    align: 'center',
    render(row) {
      const buttons: unknown[] = [];

      if (row.oaProject && row.oaProject.length > 0) {
        row.oaProject.forEach(proj => {
          buttons.push(
            h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                text: true,
                onClick: () => handleProjectClick(proj)
              },
              { default: () => '查看' }
            )
          );
        });
      }

      return buttons;
    }
  }
];

/** 加载表格数据 */
async function loadTableData() {
  if (!props.modelId) return;

  localLoading.value = true;

  try {
    const res = await fetchGanttTableData({
      modelId: props.modelId,
      option: '0'
    });

    if (res?.code === '0' || res?.code === 0) {
      tableData.value = res.data || [];
    }
  } catch (error) {
    console.error('加载甘特图表格数据失败:', error);
    message.error('加载甘特图表格数据失败');
  } finally {
    localLoading.value = false;
  }
}

/** 懒加载子节点 */
async function loadChildren(row: GanttTableRow) {
  if (loadedChildren.value[row.id]) {
    return;
  }

  try {
    const res = await fetchGanttTableData({
      modelId: row.id,
      option: '1'
    });

    if (res?.code === '0' || res?.code === 0) {
      // 将子节点添加到父节点
      if (!row.children) {
        row.children = [];
      }
      row.children!.push(...(res.data || []));
      loadedChildren.value[row.id] = true;

      // 触发更新
      tableData.value = [...tableData.value];
    }
  } catch (error) {
    console.error('加载子节点失败:', error);
    message.error('加载子节点失败');
  }
}

/** 处理行点击 */
function handleRowClick(row: GanttTableRow) {
  emit('row-click', row);
}

/** 处理项目点击 */
function handleProjectClick(project: { id: string; name: string }) {
  emit('project-click', project);
}

/** 行类名 */
function getRowClassName(row: GanttTableRow): string {
  return `level-${row.level || 0}`;
}

/**
 * 按需拉取子节点：只有「展开且还没有子节点」才请求，已加载过的行跳过。
 */
function handleExpand(expanded: boolean, row: GanttTableRow) {
  if (expanded && !row.children?.length) {
    loadChildren(row);
  }
}

/**
 * 展开行变化回调：表格只回传 key 数组，需要按 key 找回对应行再按需拉子节点。
 * 只处理「新展开」的 key，收起不做任何请求。
 */
function handleExpandedKeysChange(keys: string[]) {
  const prev = expandedRowKeys.value;
  expandedRowKeys.value = keys;

  const newlyExpanded = keys.filter(key => !prev.includes(key));
  newlyExpanded.forEach(key => {
    const row = tableData.value.find(item => item.id === key);
    if (row) {
      handleExpand(true, row);
    }
  });
}

/** 监听 modelId 变化 */
watch(
  () => props.modelId,
  () => {
    loadTableData();
  },
  { immediate: true }
);

/** 暴露方法 */
defineExpose({
  reload: loadTableData
});
</script>

<template>
  <div class="table-gantt-container">
    <NSpin :show="localLoading || loading">
      <div v-if="!modelId" class="gantt-empty">
        <NEmpty description="暂无项目ID" />
      </div>

      <div v-else-if="tableData.length === 0 && !localLoading" class="gantt-empty">
        <NEmpty description="暂无数据" />
      </div>

      <div v-else class="table-wrapper">
        <NDataTable
          :columns="columns"
          :data="tableData"
          :loading="localLoading"
          :row-key="(row: GanttTableRow) => row.id"
          :row-class-name="getRowClassName"
          expand-column-key="name"
          :default-expand-all="false"
          :expanded-row-keys="expandedRowKeys"
          striped
          @click-row="handleRowClick"
          @update:expanded-row-keys="handleExpandedKeysChange"
        />
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.table-gantt-container {
  width: 100%;
  min-height: 400px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}

.gantt-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
}

.table-wrapper {
  overflow-x: auto;
}

:deep(.level-0) {
  background: var(--hover-bg-color);
  font-weight: 600;
}

:deep(.level-1) {
  background: var(--hover-bg-color);
}

:deep(.level-2) {
  background: rgb(var(--container-bg-color));
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color) !important;
  font-weight: 600;
}

:deep(.n-data-table-td) {
  font-size: 13px;
}
</style>
