<script setup lang="ts">
/**
 * 流程选择器组件
 * 用于选择流程定义
 */
import { defineOptions } from 'vue';
import { reactive, ref, computed, watch, onMounted, h } from 'vue';
import { NModal, NCard, NDataTable, NButton, NInput, NSpace, NSpin, NEmpty, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
import { $t } from '@/locales';
import { fetchDefinitionList } from '@/service/api/workflow';
import type { FlowDefinition } from '@/service/api/workflow/types';

defineOptions({ name: 'FlowSelector' });

interface Props {
  visible: boolean;
  /** 是否多选 */
  multiple?: boolean;
  /** 已选择的流程ID列表 */
  selectedIds?: string[];
  /** 限制选择数量 */
  limit?: number;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', selected: FlowDefinition | FlowDefinition[]): void;
  (e: 'cancel'): void;
}

const props = withDefaults(defineProps<Props>(), {
  multiple: false,
  selectedIds: () => [],
  limit: 0
});

const emit = defineEmits<Emits>();

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const tableData = ref<FlowDefinition[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadData();
  }
});
const total = ref(0);

// 搜索关键词
const searchKeyword = ref('');

// 已选择的行
const selectedRowKeys = ref<string[]>([]);

// ==================== 表格列定义 ====================
const columns = computed<DataTableColumns<FlowDefinition>>(() => [
  {
    type: 'selection',
    multiple: props.multiple,
    disabled: (row) => !props.multiple && selectedRowKeys.value.length > 0 && !selectedRowKeys.value.includes(row.id)
  },
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    title: '流程名称',
    key: 'name',
    ellipsis: { tooltip: true }
  },
  {
    title: '版本',
    key: 'version',
    width: 80
  },
  {
    title: '分类',
    key: 'categoryName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row) => {
      const isPublished = row.version > 0;
      return h(
        'span',
        { style: { color: isPublished ? '#52c41a' : '#ff4d4f' } },
        isPublished ? '已部署' : '未部署'
      );
    }
  }
]);

// ==================== 方法 ====================

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchDefinitionList({
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchKeyword.value || undefined
    });
    tableData.value = res.data?.list || [];
    total.value = res.data?.total || 0;

    // 回显已选择的行
    if (props.multiple) {
      selectedRowKeys.value = props.selectedIds;
    } else if (props.selectedIds.length > 0) {
      selectedRowKeys.value = [props.selectedIds[0]];
    }
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/** 确认选择 */
function handleConfirm() {
  if (selectedRowKeys.value.length === 0) {
    message.warning('请选择流程');
    return;
  }

  if (props.multiple) {
    const selected = tableData.value.filter(item => selectedRowKeys.value.includes(item.id));
    emit('confirm', selected);
  } else {
    const selected = tableData.value.find(item => item.id === selectedRowKeys.value[0]);
    if (selected) {
      emit('confirm', selected);
    }
  }

  emit('update:visible', false);
}

/** 取消选择 */
function handleCancel() {
  selectedRowKeys.value = [];
  emit('cancel');
  emit('update:visible', false);
}

/** 行选择变化 */
function handleSelectionChange(keys: string[], rows: FlowDefinition[]) {
  if (props.limit > 0 && keys.length > props.limit) {
    message.warning(`最多只能选择 ${props.limit} 个流程`);
    selectedRowKeys.value = keys.slice(0, props.limit);
    return;
  }
  selectedRowKeys.value = keys;
}

// ==================== 监听 ====================
watch(() => props.visible, (val) => {
  if (val) {
    selectedRowKeys.value = props.multiple ? [...props.selectedIds] : props.selectedIds.slice(0, 1);
    loadData();
  }
});

// ==================== 生命周期 ====================
onMounted(() => {
  if (props.visible) {
    loadData();
  }
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="'选择流程'"
    :style="{ width: '900px' }"
    :mask-closable="false"
    @update:show="(val) => emit('update:visible', val)"
  >
    <!-- 搜索栏 -->
    <div class="mb-4 flex flex-wrap gap-3 items-center">
      <NInput
        v-model:value="searchKeyword"
        :placeholder="'搜索流程名称'"
        clearable
        style="width: 240px"
        @keyup.enter="handleSearch"
      >
        <template #prefix>
          <Icon icon="material-symbols:search" aria-hidden="true" />
        </template>
      </NInput>
      <NSpace>
        <NButton type="primary" @click="handleSearch">
          {{ $t('common.search') }}
        </NButton>
      </NSpace>
    </div>

    <!-- 数据表格 -->
    <NDataTable
      v-model:loading="loading"
      v-model:checked-row-keys="selectedRowKeys"
      :columns="columns"
      :data="tableData"
      :pagination="pagination"
      :row-key="(row: FlowDefinition) => row.id"
      :scroll-x="800"
      :row-props="(row: FlowDefinition) => ({
        style: 'cursor: pointer',
        onClick: () => {
          if (!multiple) {
            selectedRowKeys = [row.id];
          }
        }
      })"
      striped
    />

    <NEmpty v-if="!loading && tableData.length === 0" :description="'暂无流程'" class="mt-8" />

    <!-- 底部按钮 -->
    <template #footer>
      <div class="flex justify-end gap-3">
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleConfirm">{{ $t('common.confirm') }}</NButton>
      </div>
    </template>
  </NModal>
</template>
