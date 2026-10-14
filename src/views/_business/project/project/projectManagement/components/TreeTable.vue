<script setup lang="ts">
/**
 * 树形表格组件
 * ProjectManagement 模块
 *
 * 功能说明：
 * 1. 树形结构表格展示
 * 2. 支持懒加载
 * 3. 点击项目可跳转
 * 迁移自 旧tr/src/views/projectManagement/treeTable.vue
 */
import { h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NDataTable, NEmpty, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns, TreeTableRow } from 'naive-ui';
import { getGanttTable } from '../api';
import type { ProjectStatus, TableGanttRow } from '../types';
import { getStatusText } from '../types';

interface Props {
  /** 甘特图表格模型ID */
  id?: string;
}

const props = withDefaults(defineProps<Props>(), {
  id: ''
});

const router = useRouter();
const message = useMessage();

// ========== 状态定义 ==========

/** 加载状态 */
const loading = ref(false);

/** 表格数据 */
const tableData = ref<TableGanttRow[]>([]);

/** 展开的key */
const expandedKeys = ref<string[]>([]);

// ========== 表格列定义 ==========

const columns: DataTableColumns<TableGanttRow> = [
  {
    title: '项目清单',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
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
      const status = row.status as ProjectStatus | undefined;
      return h(
        NTag,
        {
          type: getStatusType(status),
          size: 'small'
        },
        { default: () => getStatusText(status) }
      );
    }
  },
  {
    title: '开始时间',
    key: 'startDate',
    width: 120,
    align: 'center',
    render(row) {
      return row.startDate ? formatDate(row.startDate) : '-';
    }
  },
  {
    title: '结束时间',
    key: 'endDate',
    width: 120,
    align: 'center',
    render(row) {
      return row.endDate ? formatDate(row.endDate) : '-';
    }
  },
  {
    title: '工时',
    key: 'workHour',
    width: 80,
    align: 'center',
    render(row) {
      return row.workHour || '-';
    }
  },
  {
    title: '关联项目',
    key: 'oaProject',
    render(row) {
      if (!row.oaProject || row.oaProject.length === 0) return '-';
      return h(
        'div',
        {
          style: { display: 'flex', flexDirection: 'column', gap: '4px' }
        },
        row.oaProject.map((project, index) =>
          h(
            'span',
            {
              key: index,
              style: {
                color: '#0088fe',
                cursor: 'pointer',
                textDecoration: 'underline'
              },
              onClick: (e: Event) => {
                e.stopPropagation();
                goToProject(project.id!);
              }
            },
            project.name || project.title
          )
        )
      );
    }
  }
];

// ========== 函数定义 ==========

/** 获取状态类型 */
function getStatusType(status?: ProjectStatus): 'info' | 'primary' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'info' | 'primary' | 'success' | 'warning' | 'error'> = {
    '0': 'info',
    '1': 'primary',
    '2': 'error',
    '3': 'success',
    '4': 'warning'
  };
  return map[status || ''] || 'info';
}

/** 格式化日期 */
function formatDate(dateStr: string): string {
  if (!dateStr) return '-';
  return dateStr.substring(0, 10);
}

/** 加载表格数据 */
async function loadTableData() {
  if (!props.id) return;

  loading.value = true;
  try {
    const res = await getGanttTable({ modelId: props.id, option: '0' });
    if (res.data) {
      tableData.value = res.data;
    }
  } catch (error) {
    console.error('加载表格数据失败:', error);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

/** 懒加载子节点 */
async function loadChildren(row: TableGanttRow) {
  try {
    const res = await getGanttTable({ modelId: row.id!, option: '1' });
    if (res.data) {
      const index = tableData.value.findIndex(item => item.id === row.id);
      if (index !== -1) {
        tableData.value[index] = { ...row, children: res.data };
        tableData.value = [...tableData.value];
      }
    }
  } catch (error) {
    console.error('加载子节点失败:', error);
  }
}

/** 跳转项目详情 */
function goToProject(id: string) {
  router.push(`/project/projectManagement/detail/${id}`);
}

/** 行展开事件 */
function handleExpand(expanded: boolean, row: TableGanttRow) {
  if (expanded && row.children?.length === 0) {
    loadChildren(row);
  }
}

// ========== 监听 ==========

watch(
  () => props.id,
  newId => {
    if (newId) {
      loadTableData();
    }
  },
  { immediate: true }
);

// ========== 生命周期 ==========

onMounted(() => {
  if (props.id) {
    loadTableData();
  }
});
</script>

<template>
  <div class="tree-table">
    <NSpin :show="loading">
      <NEmpty v-if="!loading && tableData.length === 0" description="暂无数据" />

      <NDataTable
        v-else
        v-model:expanded-row-keys="expandedKeys"
        :columns="columns"
        :data="tableData"
        :row-key="(row: TableGanttRow) => row.id || ''"
        :loading="loading"
        :pagination="false"
        row-expandable
        striped
        @update:expanded-row-keys="(keys: string[]) => (expandedKeys = keys)"
      />
    </NSpin>
  </div>
</template>

<style scoped>
.tree-table {
  width: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

:deep(.n-data-table) {
  border-radius: 8px;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color);
  font-weight: 600;
}

:deep(.n-data-table-td) {
  vertical-align: middle;
}
</style>
