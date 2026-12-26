<script setup lang="ts">
/**
 * 流程选择弹窗组件
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDataTable, NGi, NGrid, NIcon, NInput, NModal, NSpace, NSpin, NTree, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { SearchOutline } from '@vicons/ionicons5';
import { fetchCategoryDeployTree, fetchLoadProcs } from '@/service/api/workflow';

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<{
  confirm: [flows: FlowItem[]];
  cancel: [];
  'update:visible': [value: boolean];
}>();

const message = useMessage();

// Types
interface FlowItem {
  id: string;
  modelid?: string; // 添加 modelid 字段用于获取步骤
  name: string;
  version: string;
  categoryName?: string;
  categoryId?: string;
}

interface CategoryTreeNode {
  id: string;
  name: string;
  children?: CategoryTreeNode[];
  key?: string;
  label?: string;
}

// Props & Emits
interface Props {
  visible?: boolean;
}

defineOptions({ name: 'FlowModal' });

// Refs
const dialogVisible = ref(false);
const categoryTreeRef = ref();
const flowTableRef = ref();
const checkedRowKeys = ref<string[]>([]);
const categoryLoading = ref(false);
const flowLoading = ref(false);

// Data
const categorySearch = ref('');
const flowSearch = ref('');
const selectedCategoryId = ref<string | null>(null);
const selectedFlows = ref<FlowItem[]>([]);
const categoryTree = ref<CategoryTreeNode[]>([]);
const flowList = ref<FlowItem[]>([]);

// Table columns
const columns: DataTableColumns<FlowItem> = [
  {
    type: 'selection',
    width: 55
  },
  {
    title: '流程名称',
    key: 'name',
    ellipsis: {
      tooltip: true
    }
  },
  {
    title: '版本',
    key: 'version',
    width: 100,
    align: 'center' as const
  },
  {
    title: '分类',
    key: 'categoryName',
    width: 120,
    ellipsis: {
      tooltip: true
    }
  }
];

// 从API获取分类树
async function fetchCategories() {
  categoryLoading.value = true;
  try {
    const res = await fetchCategoryDeployTree();
    if (res.data && res.data.length > 0) {
      categoryTree.value = convertToTreeData(res.data);
    } else if (Array.isArray(res.data)) {
      categoryTree.value = convertToTreeData(res.data);
    } else {
      categoryTree.value = [];
    }
  } catch (error) {
    console.error('获取分类树失败:', error);
    message.error('获取分类树失败');
    categoryTree.value = [];
  } finally {
    categoryLoading.value = false;
  }
}

// 转换API返回数据为树形结构
function convertToTreeData(data: any[]): CategoryTreeNode[] {
  return data.map((item: any) => ({
    id: item.id || item.key,
    name: item.title || item.label || item.name,
    key: item.id || item.key,
    label: item.title || item.label || item.name,
    children: item.children ? convertToTreeData(item.children) : undefined
  }));
}

// 从API获取流程列表
async function fetchFlows() {
  flowLoading.value = true;
  try {
    const res = await fetchLoadProcs({
      kind: 'query',
      cateId: selectedCategoryId.value || undefined,
      keyword: flowSearch.value || undefined,
      page: 1,
      size: 9999
    });

    // fetchLoadProcs 的 data 可能是数组，也可能是 { list } / { records } 分页结构，按真实联合形状收窄
    type FlowPagePayload =
      | Array<Record<string, unknown>>
      | { list?: Array<Record<string, unknown>>; records?: Array<Record<string, unknown>> };
    const payload = res.data as unknown as FlowPagePayload;

    if (!Array.isArray(payload) && payload.list) {
      flowList.value = payload.list.map((item: any) => ({
        id: item.id || item.flowId,
        modelid: item.id || item.flowId, // 添加 modelid 字段
        name: item.name || item.flowName,
        version: item.version || 'v1.0',
        categoryName: item.catename || item.categoryName,
        categoryId: item.cateId || item.categoryId
      }));
    } else if (!Array.isArray(payload) && payload.records) {
      flowList.value = payload.records.map((item: any) => ({
        id: item.id || item.flowId,
        modelid: item.id || item.flowId, // 添加 modelid 字段
        name: item.name || item.flowName,
        version: item.version || 'v1.0',
        categoryName: item.catename || item.categoryName,
        categoryId: item.cateId || item.categoryId
      }));
    } else if (Array.isArray(payload)) {
      flowList.value = payload.map((item: any) => ({
        id: item.id || item.flowId,
        modelid: item.id || item.flowId, // 添加 modelid 字段
        name: item.name || item.flowName,
        version: item.version || 'v1.0',
        categoryName: item.catename || item.categoryName,
        categoryId: item.cateId || item.categoryId
      }));
    } else {
      flowList.value = [];
    }
  } catch (error) {
    console.error('获取流程列表失败:', error);
    message.error('获取流程列表失败');
    flowList.value = [];
  } finally {
    flowLoading.value = false;
  }
}

// Computed
const filteredFlowList = computed(() => {
  let result = flowList.value;

  if (selectedCategoryId.value) {
    result = result.filter(flow => flow.categoryId === selectedCategoryId.value);
  }

  if (flowSearch.value) {
    const keyword = flowSearch.value.toLowerCase();
    result = result.filter(flow => flow.name.toLowerCase().includes(keyword));
  }

  return result;
});

// Watch props.visible
watch(
  () => props.visible,
  val => {
    dialogVisible.value = val;
    if (val) {
      fetchCategories();
      fetchFlows();
    }
  }
);

watch(dialogVisible, val => {
  emit('update:visible', val);
});

// Methods
const handleCategoryClick = (keys: string[]) => {
  if (keys.length > 0) {
    selectedCategoryId.value = keys[0];
    flowSearch.value = '';
    fetchFlows();
  } else {
    selectedCategoryId.value = null;
  }
};

const handleFlowSearch = (value: string) => {
  flowSearch.value = value;
  selectedCategoryId.value = null;
  fetchFlows();
};

const handleSelectionChange = (rowKeys: Array<string | number>) => {
  // NDataTable 勾选键类型为 (string|number)[]，本弹窗 FlowItem.id 均为 string，统一归一化
  const keys = rowKeys.map(key => String(key));
  checkedRowKeys.value = keys;
  selectedFlows.value = flowList.value.filter(flow => keys.includes(flow.id));
};

const handleClose = () => {
  handleCancel();
};

const handleCancel = () => {
  emit('cancel');
  resetState();
};

const handleConfirm = () => {
  emit('confirm', [...selectedFlows.value]);
  resetState();
};

const resetState = () => {
  selectedFlows.value = [];
  selectedCategoryId.value = null;
  flowSearch.value = '';
  categorySearch.value = '';
  checkedRowKeys.value = [];
  dialogVisible.value = false;
};

// Expose show method
const show = () => {
  dialogVisible.value = true;
  fetchCategories();
  fetchFlows();
};

defineExpose({ show });
</script>

<template>
  <NModal
    v-model:show="dialogVisible"
    preset="card"
    title="选择流程"
    :style="{ width: '900px' }"
    :mask-closable="false"
    @close="handleClose"
  >
    <div class="flow-modal-content">
      <NGrid :cols="24" :x-gap="16">
        <NGi :span="6">
          <div class="category-panel">
            <div class="panel-header">流程分类</div>
            <NInput v-model:value="categorySearch" placeholder="搜索分类" clearable class="mb-10">
              <template #prefix>
                <NIcon aria-hidden="true"><SearchOutline /></NIcon>
              </template>
            </NInput>
            <NSpin :show="categoryLoading">
              <NTree
                ref="categoryTreeRef"
                :data="categoryTree"
                :default-expand-all="true"
                block-line
                selectable
                @update:selected-keys="handleCategoryClick"
              />
            </NSpin>
          </div>
        </NGi>
        <NGi :span="18">
          <div class="flow-list-panel">
            <div class="panel-header">
              <span>流程列表</span>
              <NInput
                v-model:value="flowSearch"
                placeholder="搜索流程名称"
                clearable
                style="width: 200px"
                @update:value="handleFlowSearch"
              >
                <template #prefix>
                  <NIcon aria-hidden="true"><SearchOutline /></NIcon>
                </template>
              </NInput>
            </div>
            <NSpin :show="flowLoading">
              <NDataTable
                ref="flowTableRef"
                :columns="columns"
                :data="filteredFlowList"
                :row-key="(row: FlowItem) => row.id"
                :row-props="() => ({ style: 'cursor: pointer' })"
                :pagination="false"
                @update:checked-row-keys="handleSelectionChange"
              />
            </NSpin>
          </div>
        </NGi>
      </NGrid>
    </div>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.flow-modal-content {
  .category-panel {
    border: 1px solid var(--line-color);
    border-radius: 4px;
    padding: 12px;
    height: 460px;
    overflow-y: auto;
  }

  .flow-list-panel {
    border: 1px solid var(--line-color);
    border-radius: 4px;
    padding: 12px;

    .panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      font-weight: 500;
      color: var(--text-1);
    }
  }

  .panel-header {
    font-weight: 500;
    color: var(--text-1);
    margin-bottom: 10px;
  }

  .mb-10 {
    margin-bottom: 10px;
  }
}
</style>
