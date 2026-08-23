<script setup lang="ts">
/**
 * 项目列表简化版（用于选择器）
 * 从 Vue 2 + Ant Design Vue 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { ref, onMounted, h } from 'vue';
import {
  NCard,
  NDataTable,
  NButton,
  NIcon,
  NSpace,
  NTag,
  useMessage,
  NPagination
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
;
import { fetchProjectPage } from './api';
import type { Project } from './types';
import { PROJECT_STATUS_MAP } from './types';
import ModalProject from './ModalProject.vue';

const props = defineProps<{
  details?: {
    limit?: number;
    type?: string;
    idArr?: string[];
    id?: string;
  };
}>();

const emit = defineEmits<{
  (e: 'message', data: { id: string[]; type: string }): void;
}>();

const message = useMessage();

// 加载状态
const loading = ref(false);

// 项目列表
const projectList = ref<Project[]>([]);

// 分页
const pagination = ref({
  pageNo: 1,
  pageSize: 10,
  total: 0
});

// 选中的项目
const selectedRowKeys = ref<string[]>([]);

// 表格列定义
const columns: DataTableColumns<Project> = [
  {
    title: '项目名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { style: { color: row.color || '#000', fontWeight: 500 } }, row.title || row.name);
    }
  },
  {
    title: '项目类型',
    key: 'type',
    width: 120,
    align: 'center'
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const status = PROJECT_STATUS_MAP[row.status as keyof typeof PROJECT_STATUS_MAP];
      return h(
        NTag,
        { type: status?.type as any, size: 'small', round: true },
        { default: () => status?.label || row.status }
      );
    }
  },
  {
    title: '新建时间',
    key: 'createDate',
    width: 180,
    align: 'center'
  }
];

// 表格行选择配置
const rowSelection = {
  checkedRowKeys: selectedRowKeys.value,
  onUpdate:checkedRowKeys((keys: string[]) => {
    // 验证选择
    if (props.details?.limit !== undefined) {
      if (props.details.limit === 1) {
        if (keys.length > 1 && props.details.type === 'parent') {
          message.error('只能选一个项目');
          return;
        }
        if (keys.includes(props.details.id || '')) {
          message.error('不能选择当前项目作为子项目或者父项目');
          return;
        }
      }
    }

    selectedRowKeys.value = keys;

    // 发送选择事件
    if (props.details?.type) {
      emit('message', {
        id: keys,
        type: props.details.type
      });
    }
  })
};

// 加载项目列表
async function loadProjectList() {
  loading.value = true;
  try {
    const params = {
      pageSize: pagination.value.pageSize,
      pageNo: pagination.value.pageNo
    };

    const res = await fetchProjectPage(params);
    if (res.data) {
      projectList.value = res.data;
      pagination.value.total = res.totalCount || res.data.length;
    }
  } catch (error) {
    console.error('加载项目列表失败:', error);
    message.error('加载项目列表失败');
  } finally {
    loading.value = false;
  }
}

// 分页变化
function handlePageChange(page: number) {
  pagination.value.pageNo = page;
  loadProjectList();
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.pageNo = 1;
  loadProjectList();
}

// 获取状态类型
function getStatusType(status: string): 'default' | 'primary' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'error'> = {
    '0': 'default',
    '1': 'primary',
    '2': 'error',
    '3': 'success',
    '4': 'warning'
  };
  return map[status] || 'default';
}

onMounted(() => {
  loadProjectList();
});
</script>

<template>
  <div class="project-list-simple">
    <NCard :bordered="false" style="border-radius: 12px">
      <NDataTable
        :columns="columns"
        :data="projectList"
        :loading="loading"
        :row-key="(row: Project) => row.id"
        :pagination="false"
        :row-selection="rowSelection"
        :row-class-name="() => 'cursor-pointer'"
        striped
      />

      <div style="padding: 16px; display: flex; justify-content: flex-end">
        <NPagination
          v-model:page="pagination.pageNo"
          :page-size="pagination.pageSize"
          :item-count="pagination.total"
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.project-list-simple {
  min-height: 400px;
}

:deep(.cursor-pointer) {
  cursor: pointer;
}
</style>
