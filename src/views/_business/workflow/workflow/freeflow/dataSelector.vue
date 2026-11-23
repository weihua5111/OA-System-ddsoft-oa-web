<script setup lang="ts">
/**
 * 数据选择器弹窗
 * @description 用于从系统各模块中选择数据，支持文件系统的数据选择
 */
import { defineOptions } from 'vue';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NInput,
  NModal,
  NScrollbar,
  NSpace,
  NSpin,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { type DataOption, fetchDataOptionList } from '@/service/api/freeflow';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  multiple: false
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'FreeFlowDataSelector' });

// ==================== Props & Emits ====================
interface Props {
  visible: boolean;
  multiple?: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', selectedRows: any[]): void;
}

// ==================== 状态 ====================
const message = useMessage();
const loading = ref(false);
const searchLoading = ref(false);

/** 模块列表 */
const moduleList = ref<DataOption[]>([]);

/** 当前选中的模块 */
const currentModule = ref<string>('');

/** 搜索关键词 */
const searchKeyword = ref('');

/** 表格数据 */
const tableData = ref<any[]>([]);

/** 已选择的行 */
const selectedRowKeys = ref<string[]>([]);

// ==================== 计算属性 ====================

/** 表格列定义 */
const columns = computed<DataTableColumns<any>>(() => [
  {
    title: '文件名',
    key: 'fileName',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '文件类型',
    key: 'fileType',
    width: 100,
    render: row => {
      const ext = row.fileName?.split('.').pop()?.toLowerCase() || '';
      const colorMap: Record<string, string> = {
        xlsx: 'success',
        xls: 'success',
        pdf: 'error',
        doc: 'warning',
        docx: 'warning',
        jpg: 'info',
        png: 'info'
      };
      return h(NTag, { type: colorMap[ext] || 'default', size: 'small' }, () => ext.toUpperCase());
    }
  },
  {
    title: '文件大小',
    key: 'fileSize',
    width: 100,
    render: row => {
      const size = row.fileSize || 0;
      if (size < 1024) return `${size} B`;
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
      return `${(size / (1024 * 1024)).toFixed(1)} MB`;
    }
  },
  {
    title: '上传时间',
    key: 'createTime',
    width: 170,
    ellipsis: { tooltip: true }
  }
]);

// ==================== 方法 ====================

/**
 * 加载模块列表
 */
async function loadModuleList() {
  try {
    const res = await fetchDataOptionList();
    moduleList.value = res.data || [];
    if (moduleList.value.length > 0) {
      currentModule.value = moduleList.value[0].module || '';
    }
  } catch {
    message.error('加载模块列表失败');
  }
}

/**
 * 加载模拟数据（实际项目中应根据模块URL获取数据）
 */
async function loadTableData() {
  searchLoading.value = true;
  try {
    // 模拟数据，实际项目中需要根据currentModule和searchKeyword查询
    // 这里使用模拟数据展示效果
    const mockData = [
      { id: '1', fileName: '示例文件1.xlsx', fileType: 'xlsx', fileSize: 1024 * 50, createTime: '2024-01-15 10:30:00' },
      { id: '2', fileName: '示例文档.pdf', fileType: 'pdf', fileSize: 1024 * 512, createTime: '2024-01-14 14:20:00' },
      { id: '3', fileName: '数据报表.xls', fileType: 'xls', fileSize: 1024 * 200, createTime: '2024-01-13 09:15:00' },
      { id: '4', fileName: '项目说明.doc', fileType: 'doc', fileSize: 1024 * 100, createTime: '2024-01-12 16:45:00' }
    ];

    // 搜索过滤
    if (searchKeyword.value) {
      tableData.value = mockData.filter(item =>
        item.fileName.toLowerCase().includes(searchKeyword.value.toLowerCase())
      );
    } else {
      tableData.value = mockData;
    }
  } catch {
    message.error('加载数据失败');
  } finally {
    searchLoading.value = false;
  }
}

/**
 * 处理模块选择
 */
function handleModuleSelect(key: string) {
  currentModule.value = key;
  loadTableData();
}

/**
 * 处理搜索
 */
function handleSearch() {
  loadTableData();
}

/**
 * 处理行点击
 */
function handleRowClick(row: any) {
  if (!props.multiple) {
    selectedRowKeys.value = [row.id];
  }
}

/**
 * 确认选择
 */
function handleConfirm() {
  const selectedRows = tableData.value.filter(row => selectedRowKeys.value.includes(row.id));
  emit('confirm', selectedRows);
  handleClose();
}

/**
 * 关闭弹窗
 */
function handleClose() {
  searchKeyword.value = '';
  selectedRowKeys.value = [];
  tableData.value = [];
  emit('update:visible', false);
}

// ==================== 监听器 ====================

/** 监听弹窗打开 */
watch(
  () => props.visible,
  val => {
    if (val) {
      selectedRowKeys.value = [];
      loadTableData();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    title="数据选择器"
    :style="{ width: '900px', maxHeight: '80vh' }"
    @update:show="handleClose"
  >
    <NSpin :show="searchLoading">
      <div class="flex gap-4">
        <!-- 左侧模块列表 -->
        <div class="w-48 border-r pr-4">
          <NScrollbar style="max-height: 400px">
            <div class="space-y-1">
              <div
                v-for="module in moduleList"
                :key="module.id"
                class="cursor-pointer rounded px-3 py-2 transition-colors"
                :class="currentModule === module.module ? 'bg-primary text-white' : 'hover:bg-gray-100'"
                role="button"
                tabindex="0"
                @click="handleModuleSelect(module.module)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                {{ module.module }}
              </div>
            </div>
          </NScrollbar>
        </div>

        <!-- 右侧内容区 -->
        <div class="flex-1">
          <!-- 搜索栏 -->
          <div class="mb-4 flex gap-2">
            <NInput v-model:value="searchKeyword" placeholder="搜索文件名" clearable @keyup.enter="handleSearch" />
            <NButton type="primary" @click="handleSearch">搜索</NButton>
          </div>

          <!-- 数据表格 -->
          <NDataTable
            :columns="columns"
            :data="tableData"
            :row-key="(row: any) => row.id"
            :row-props="
              (row: any) => ({
                style: 'cursor: pointer',
                onClick: () => handleRowClick(row)
              })
            "
            :row-class-name="() => (selectedRowKeys.includes(row?.id) ? 'selected-row' : '')"
            :scroll-x="500"
            striped
          />

          <NEmpty v-if="!searchLoading && tableData.length === 0" description="暂无数据" class="mt-8" />
        </div>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :disabled="selectedRowKeys.length === 0" @click="handleConfirm">
          {{ props.multiple ? `确认选择 (${selectedRowKeys.length})` : '确认' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.border-r {
  border-right: 1px solid var(--line-color);
}

.pr-4 {
  padding-right: 16px;
}

.space-y-1 > :not(:last-child) {
  margin-bottom: 4px;
}

:deep(.selected-row) {
  background-color: var(--primary-color-disabled, #e6f4ff) !important;
}
</style>
