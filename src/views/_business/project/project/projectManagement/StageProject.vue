<script setup lang="ts">
/**
 * 项目阶段选择弹窗
 * 从 Vue 2 + Ant Design Vue 迁移到 Vue 3 + Naive UI + TypeScript
 */
import { onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPagination,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import { fetchProjectPage, fetchProjectTypeDict } from './api';
import type { Project } from './types';
import { PROJECT_STATUS_MAP } from './types';
import ModalProject from './ModalProject.vue';

const props = defineProps<{
  details?: {
    id?: string;
    type?: string;
  };
}>();

const emit = defineEmits<{
  (e: 'message', data: { id: string; type: string }): void;
}>();

const message = useMessage();

// 弹窗状态
const visible = ref(false);

// 加载状态
const loading = ref(false);

// 搜索表单
const searchForm = ref({
  name: ''
});

// 表格数据
const tableData = ref<Project[]>([]);

// 分页
const pagination = ref({
  pageNo: 1,
  pageSize: 10,
  total: 0
});

// 选中行
const selectedRowKeys = ref<string[]>([]);

// 编辑弹窗
const showModal = ref(false);
const modalTitle = ref('新建项目');

// 表格列定义
const columns: DataTableColumns<Project> = [
  {
    title: '项目名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '项目类型',
    key: 'type',
    width: 150,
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
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    align: 'center',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', text: true, type: 'primary', onClick: () => handlePreview(row.id) },
              { default: () => '预览' }
            ),
            h(
              NButton,
              { size: 'small', text: true, type: 'warning', onClick: () => handleEdit(row) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              { size: 'small', text: true, type: 'error', onClick: () => handleDelete(row.id) },
              { default: () => '删除' }
            )
          ]
        }
      );
    }
  }
];

// 打开弹窗
function open() {
  visible.value = true;
  selectedRowKeys.value = [];
  loadData();
}

// 关闭弹窗
function close() {
  visible.value = false;
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchProjectPage({
      pageNo: pagination.value.pageNo,
      pageSize: pagination.value.pageSize,
      name: searchForm.value.name || undefined
    });

    if (res.data) {
      tableData.value = res.data;
      pagination.value.total = res.totalCount || 0;
    }
  } catch (error) {
    console.error('加载数据失败:', error);
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.value.pageNo = 1;
  loadData();
}

// 分页变化
function handlePageChange(page: number) {
  pagination.value.pageNo = page;
  loadData();
}

// 行选择变化
function handleRowSelect(keys: string[]) {
  // 验证选择
  if (props.details?.id !== undefined) {
    if (keys.length > 1) {
      message.error('只能选一个项目');
      return;
    }
    if (keys.includes(props.details.id)) {
      message.error('不能选择当前项目作为子项目或者父项目');
      return;
    }
  }

  selectedRowKeys.value = keys;

  // 发送选择消息
  if (keys.length === 1 && props.details?.type) {
    emit('message', { id: keys[0], type: props.details.type });
  }
}

// 预览
function handlePreview(id: string) {
  window.open(`/projectManagementDetails?projectId=${id}`, '_blank');
}

// 编辑
function handleEdit(project: Project) {
  modalTitle.value = '编辑项目';
  showModal.value = true;
}

// 删除
async function handleDelete(id: string) {
  try {
    // TODO: 调用删除接口
    message.success('删除成功');
    loadData();
  } catch (error) {
    message.error('删除失败');
  }
}

// 确认选择
function handleConfirm() {
  if (selectedRowKeys.value.length === 0) {
    message.warning('请先选择项目');
    return;
  }
  close();
}

// 新建项目
function handleCreate() {
  modalTitle.value = '新建项目';
  showModal.value = true;
}

// 项目保存成功
function handleProjectSaved() {
  showModal.value = false;
  loadData();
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
  // 初始化
});

// 暴露方法
defineExpose({ open, close });
</script>

<template>
  <NModal v-model:show="visible" preset="card" title="选择项目" style="width: 70%" :mask-closable="false">
    <NCard :bordered="false" style="margin-bottom: 16px">
      <NForm inline>
        <NFormItem label="项目名称">
          <NInput v-model:value="searchForm.name" placeholder="请输入项目名称" clearable @keyup.enter="handleSearch" />
        </NFormItem>
        <NFormItem>
          <NButton type="primary" @click="handleSearch">搜索</NButton>
        </NFormItem>
        <NFormItem>
          <NButton @click="handleCreate">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            新建
          </NButton>
        </NFormItem>
      </NForm>
    </NCard>

    <NDataTable
      :columns="columns"
      :data="tableData"
      :loading="loading"
      :row-key="row => row.id"
      :pagination="false"
      :row-selection="{
        checkedRowKeys: selectedRowKeys,
        'onUpdate:checkedRowKeys': handleRowSelect
      }"
      striped
    />

    <div style="padding: 16px; display: flex; justify-content: flex-end">
      <NPagination
        v-model:page="pagination.pageNo"
        :page-size="pagination.pageSize"
        :item-count="pagination.total"
        show-quick-jumper
        @update:page="handlePageChange"
      />
    </div>

    <template #footer>
      <div style="text-align: center">
        <NButton type="primary" @click="handleConfirm">确认</NButton>
        <NButton style="margin-left: 12px" @click="close">取消</NButton>
      </div>
    </template>
  </NModal>

  <!-- 编辑弹窗 -->
  <ModalProject v-model:show="showModal" :title="modalTitle" @saved="handleProjectSaved" />
</template>

<style scoped>
:deep(.n-card) {
  border-radius: 8px;
}
</style>
