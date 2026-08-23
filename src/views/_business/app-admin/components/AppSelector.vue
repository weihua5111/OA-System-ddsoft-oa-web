<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import {
  NModal,
  NCard,
  NDataTable,
  NButton,
  NSpace,
  NInput,
  NSelect,
  NTag,
  NAvatar,
  NEmpty,
  NSpin,
  NGrid,
  NGi,
  useMessage,
  type DataTableColumns
} from 'naive-ui';
import type { DataTableRowKey } from 'naive-ui';

defineOptions({
  name: 'AppSelector'
});

interface Props {
  visible: boolean;
  /** 选择模式: 1=单选推荐应用, 2=多选应用 */
  mode?: number;
  /** 最大选择数量 */
  max?: number;
  /** 已选择的ID列表 */
  selectedIds?: string[];
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', apps: AppInfo[]): void;
}

interface AppInfo {
  id: string;
  appName: string;
  appNoun?: string;
  webIcon?: string;
  num?: number;
  [key: string]: any;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  mode: 2,
  max: 10,
  selectedIds: () => []
});

const emit = defineEmits<Emits>();
const message = useMessage();

const loading = ref(false);
const searchName = ref('');
const selectedRowKeys = ref<DataTableRowKey[]>([]);

// 表格数据
const tableData = ref<AppInfo[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: ({ total }: { total: number }) => `共 ${total} 条`
});

// 分类选项
const classifyOptions = ref<{ label: string; value: string }[]>([]);
const selectedClassify = ref<string | null>(null);

// 表格列配置
const columns: DataTableColumns<AppInfo> = [
  {
    type: 'selection',
    width: 60
  },
  {
    title: '应用图标',
    key: 'webIcon',
    width: 80,
    render(row) {
      if (row.webIcon) {
        return h(NAvatar, {
          size: 'small',
          src: row.webIcon,
          shape: 'square'
        });
      }
      return h(NAvatar, {
        size: 'small',
        fallbackSrc: 'https://placeholder.com/48'
      });
    }
  },
  {
    title: '应用名称',
    key: 'appName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '应用简介',
    key: 'appNoun',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '待办数量',
    key: 'num',
    width: 100,
    render(row) {
      if (row.num && row.num > 0) {
        return h(NTag, { type: 'warning', size: 'small' }, () => row.num);
      }
      return '-';
    }
  }
];

// 过滤后的数据
const filteredData = computed(() => {
  if (!searchName.value) return tableData.value;
  return tableData.value.filter(item =>
    item.appName?.toLowerCase().includes(searchName.value.toLowerCase())
  );
});

// 加载应用列表
async function fetchAppList() {
  loading.value = true;
  try {
    const res = await fetch('/api/application/list');
    const data = await res.json();

    if (data.code === 0) {
      tableData.value = data.data || [];

      // 构建分类选项
      const classifyMap = new Map<string, { label: string; value: string }>();
      tableData.value.forEach(app => {
        if (app.classifyName && app.classifyId) {
          classifyMap.set(app.classifyId, {
            label: app.classifyName,
            value: app.classifyId
          });
        }
      });
      classifyOptions.value = [
        { label: '全部分类', value: '' },
        ...Array.from(classifyMap.values())
      ];
    } else {
      message.error(data.message || '加载应用列表失败');
    }
  } catch (error) {
    console.error('加载应用列表失败:', error);
    tableData.value = [];
  } finally {
    loading.value = false;
  }
}

// 加载专题列表（用于推荐专题选择）
async function fetchSpecialList() {
  try {
    const res = await fetch('/api/appSpecial/allList');
    const data = await res.json();

    if (data.code === 0) {
      return data.data || [];
    }
    return [];
  } catch (error) {
    console.error('加载专题列表失败:', error);
    return [];
  }
}

// 确认选择
function handleConfirm() {
  const selectedApps = tableData.value.filter(app =>
    selectedRowKeys.value.includes(app.id)
  );

  if (selectedApps.length === 0) {
    message.warning('请至少选择一个应用');
    return;
  }

  if (props.mode === 1 && selectedApps.length > 1) {
    message.warning('推荐应用只能选择一个');
    return;
  }

  emit('confirm', selectedApps);
  handleClose();
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}

// 分页变化
function handlePageChange(page: number) {
  pagination.page = page;
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
}

// 行选择变化
function handleRowKeysChange(keys: DataTableRowKey[]) {
  if (props.mode === 1 && keys.length > 1) {
    // 单选模式，只保留最后一个
    selectedRowKeys.value = [keys[keys.length - 1]];
  } else if (keys.length > props.max) {
    message.warning(`最多只能选择 ${props.max} 个应用`);
    selectedRowKeys.value = keys.slice(0, props.max);
  } else {
    selectedRowKeys.value = keys;
  }
}

// 监听选中ID变化
watch(() => props.selectedIds, (ids) => {
  selectedRowKeys.value = ids as DataTableRowKey[];
}, { immediate: true });

// 监听弹窗打开
watch(() => props.visible, (visible) => {
  if (visible) {
    selectedRowKeys.value = [...props.selectedIds];
    fetchAppList();
  }
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :mask-closable="false"
    :closable="true"
    :title="mode === 1 ? '选择推荐应用' : '选择应用'"
    :style="{ width: '800px' }"
    @update:show="val => emit('update:visible', val)"
  >
    <div class="app-selector">
      <!-- 搜索区域 -->
      <div class="search-area mb-16px">
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NInput
              v-model:value="searchName"
              placeholder="搜索应用名称"
              clearable
              @keyup.enter="() => {}"
            >
              <template #prefix>
                <span class="i-ant-design-search-outlined text-14px" />
              </template>
            </NInput>
          </NGi>
          <NGi>
            <NSelect
              v-model:value="selectedClassify"
              :options="classifyOptions"
              placeholder="选择分类"
              clearable
            />
          </NGi>
        </NGrid>
      </div>

      <!-- 表格 -->
      <NSpin :show="loading">
        <div v-if="filteredData.length === 0" class="py-48px">
          <NEmpty description="暂无应用数据" />
        </div>
        <NDataTable
          v-else
          :columns="columns"
          :data="filteredData"
          :row-key="(row: AppInfo) => row.id"
          :pagination="pagination"
          :row-class-name="() => 'cursor-pointer'"
          :max-height="400"
          striped
          @update:checked-row-keys="handleRowKeysChange"
          @page-change="handlePageChange"
          @page-size-change="handlePageSizeChange"
        />
      </NSpin>

      <!-- 已选择提示 -->
      <div v-if="selectedRowKeys.length > 0" class="mt-16px text-14px text-[var(--n-text-color-3)]">
        已选择 {{ selectedRowKeys.length }} 个应用
        <span v-if="mode === 1">（单选模式）</span>
        <span v-else>（最多 {{ max }} 个）</span>
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确认</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.app-selector {
  min-height: 400px;
}

:deep(.n-data-table) {
  max-height: 400px;
  overflow-y: auto;
}

:deep(.n-data-table-tr) {
  cursor: pointer;
}
</style>
