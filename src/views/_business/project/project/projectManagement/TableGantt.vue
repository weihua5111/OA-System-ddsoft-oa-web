<script setup lang="ts">
/**
 * 甘特图组件
 * 从 Vue 2 + Element UI 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { ref, onMounted, watch, h } from 'vue';
import {
  NCard,
  NDataTable,
  NTag,
  NButton,
  NIcon,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
;
import { fetchGanttData } from './api';
import type { GanttTaskNode } from './types';

const props = defineProps<{
  id?: string;
}>();

const message = useMessage();

// 甘特图数据
const ganttData = ref<GanttTaskNode[]>([]);

// 加载状态
const loading = ref(false);

// 表格列定义
const columns: DataTableColumns<GanttTaskNode> = [
  {
    title: '任务列表',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { style: { fontWeight: 500 } }, row.name);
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
      const statusMap: Record<string, { label: string; type: string }> = {
        '0': { label: '未开始', type: 'default' },
        '1': { label: '进行中', type: 'primary' },
        '2': { label: '已超时', type: 'error' },
        '3': { label: '已完成', type: 'success' },
        '4': { label: '已暂停', type: 'warning' }
      };
      const status = statusMap[row.status || ''] || statusMap['0'];
      return h(NTag, { type: status.type as any, size: 'small', round: true }, { default: () => status.label });
    }
  },
  {
    title: '开始时间',
    key: 'startDate',
    width: 120,
    align: 'center',
    render(row) {
      return row.startDate ? row.startDate.substring(0, 10) : '-';
    }
  },
  {
    title: '结束时间',
    key: 'endDate',
    width: 120,
    align: 'center',
    render(row) {
      return row.endDate ? row.endDate.substring(0, 10) : '-';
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
  }
];

// 加载甘特图数据
async function loadGanttData() {
  if (!props.id) return;

  loading.value = true;
  try {
    const res = await fetchGanttData({ modelId: props.id, option: '0' });
    if (res.data) {
      ganttData.value = res.data;
    }
  } catch (error) {
    console.error('加载甘特图数据失败:', error);
    message.error('加载甘特图数据失败');
  } finally {
    loading.value = false;
  }
}

// 获取状态类型
function getStatusType(status?: string): 'default' | 'primary' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'error'> = {
    '0': 'default',
    '1': 'primary',
    '2': 'error',
    '3': 'success',
    '4': 'warning'
  };
  return map[status || ''] || 'default';
}

function getStatusLabel(status?: string): string {
  const map: Record<string, string> = {
    '0': '未开始',
    '1': '进行中',
    '2': '已超时',
    '3': '已完成',
    '4': '已暂停'
  };
  return map[status || ''] || '未知';
}

// 监听ID变化
watch(
  () => props.id,
  (newVal) => {
    if (newVal) {
      loadGanttData();
    }
  },
  { immediate: true }
);

onMounted(() => {
  if (props.id) {
    loadGanttData();
  }
});
</script>

<template>
  <div class="table-gantt">
    <NDataTable
      :columns="columns"
      :data="ganttData"
      :loading="loading"
      :row-key="(row: GanttTaskNode) => row.id"
      :pagination="false"
      :default-expand-all="true"
      striped
      bordered
    />
  </div>
</template>

<style scoped>
.table-gantt {
  padding: 16px;
}

:deep(.n-data-table) {
  border-radius: 8px;
}
</style>
