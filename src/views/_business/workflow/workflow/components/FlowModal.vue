<script setup lang="ts">
/**
 * FlowModal - 流程选择弹窗
 *
 * 功能：
 * 1. 左侧分类树 - 显示业务流程分类
 * 2. 右侧流程列表 - 显示流程数据，支持搜索、分页
 * 3. 单选模式 - 选择一个流程后确定
 */
import { defineOptions } from 'vue';
import { reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NInput,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NModal,
  NPagination,
  NSpace,
  NSpin,
  NTree,
  useMessage
} from 'naive-ui';
import { SearchOutline } from '@vicons/ionicons5';

const props = defineProps<{
  visible: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'ok', value: FlowItem[]): void;
}>();

defineOptions({ name: 'FlowModal' });

const message = useMessage();

// ==================== Props定义 ====================

interface FlowItem {
  id: string;
  name: string;
  version: string;
  catename: string;
  formid?: string;
  frmver?: string;
}

interface TreeNode {
  key: string | number;
  title: string;
  children?: TreeNode[];
  instNum?: number;
}

// ==================== 状态定义 ====================

const modalVisible = ref(false);
const dataLoading = ref(false);
const searchName = ref('');
const selectedCateId = ref<string | number>('');
const selectedRowKeys = ref<string[]>([]);
const selectedRows = ref<FlowItem[]>([]);

// 分类树数据
const procates = ref<TreeNode[]>([]);

// 流程列表数据
const loadData = ref<FlowItem[]>([]);

// 分页配置
const pagination = reactive({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 40],
  total: 0,
  showSizeChanger: true,
  showQuickJumper: true,
  onUpdatePage: (page: number) => {
    pagination.page = page;
    getLoadData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    getLoadData();
  }
});

// ==================== 表格列定义 ====================

const columns = [
  {
    title: '工作名称',
    dataIndex: 'name',
    key: 'name',
    width: 200
  },
  {
    title: '版本',
    dataIndex: 'version',
    key: 'version',
    width: 80
  },
  {
    title: '业务分类',
    dataIndex: 'catename',
    key: 'catename',
    width: 150
  }
];

// ==================== 方法定义 ====================

/**
 * 打开弹窗
 * 【对齐legacyConfig: open方法】
 */
function open() {
  modalVisible.value = true;
  getLoadData();
  loadCategoryTree();
}

/**
 * 加载分类树
 * 【对齐legacyConfig: loadCategoryTree】
 */
async function loadCategoryTree() {
  // TODO: 调用API加载分类树
  // const rst = await loadCategoryDeployTree();
  // if (rst.success) {
  //   procates.value = rst.data;
  // }
}

/**
 * 加载流程列表数据
 * 【对齐legacyConfig: getLoad方法】
 */
async function getLoadData() {
  dataLoading.value = true;
  try {
    // TODO: 调用API加载流程列表
    // const qparams = {
    //   kind: 'query',
    //   cateId: selectedCateId.value || 0,
    //   name: searchName.value,
    //   pageSize: pagination.pageSize,
    //   pageNo: pagination.page
    // };
    // const rst = await loadProcs(qparams);
    // loadData.value = rst.data;
    // pagination.pageSize = rst.pageSize;
    // pagination.page = rst.pageNo;
    // pagination.total = rst.totalCount;
  } finally {
    dataLoading.value = false;
  }
}

/**
 * 按名称搜索
 * 【对齐legacyConfig: queryByName方法】
 */
function handleSearch() {
  selectedCateId.value = '';
  pagination.page = 1;
  getLoadData();
}

/**
 * 按分类选择
 * 【对齐legacyConfig: queryByCate方法】
 */
function handleTreeSelect(keys: (string | number)[]) {
  if (keys.length > 0) {
    selectedCateId.value = keys[0];
    searchName.value = '';
    pagination.page = 1;
    getLoadData();
  }
}

/**
 * 选择变化
 * 【对齐legacyConfig: onSelectChange方法】
 */
function handleSelectChange(keys: string[], rows: FlowItem[]) {
  selectedRowKeys.value = keys;
  selectedRows.value = rows;
}

/**
 * 提交选择
 * 【对齐legacyConfig: handleSubmit方法】
 */
function handleSubmit() {
  modalVisible.value = false;
  emit('ok', selectedRows.value);
}

/**
 * 取消关闭
 * 【对齐legacyConfig: handleCancel方法】
 */
function handleCancel() {
  modalVisible.value = false;
}

// 暴露方法给父组件调用
defineExpose({
  open
});
</script>

<template>
  <NModal
    v-model:show="modalVisible"
    title="选择业务"
    :width="1000"
    :mask-closable="false"
    preset="card"
    positive-text="确定"
    negative-text="取消"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <NLayout has-sider style="height: 600px; background: rgb(var(--container-bg-color)); border-radius: 12px">
      <!-- 左侧分类树 -->
      <NLayoutSider
        :width="180"
        style="height: 600px; overflow: auto; background: rgb(var(--container-bg-color)); border-radius: 12px"
        content-style="padding: 12px;"
      >
        <NTree
          v-if="procates.length"
          block-line
          default-expand-all
          :data="procates"
          :selected-keys="selectedCateId ? [selectedCateId] : []"
          @update:selected-keys="handleTreeSelect"
        />
      </NLayoutSider>

      <!-- 右侧流程列表 -->
      <NLayoutContent
        style="
          background: rgb(var(--container-bg-color));
          margin-left: 16px;
          height: 600px;
          overflow: auto;
          border-radius: 12px;
        "
        content-style="padding: 0;"
      >
        <!-- 搜索工具栏 -->
        <div style="padding: 10px; display: flex; justify-content: flex-end">
          <NInput
            v-model:value="searchName"
            placeholder="工作名称"
            style="width: 200px"
            clearable
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
          </NInput>
          <NButton type="primary" style="margin-left: 8px" @click="handleSearch">搜索</NButton>
        </div>

        <!-- 流程列表 -->
        <NSpin :show="dataLoading">
          <NDataTable
            row-key="id"
            :columns="columns"
            :data="loadData"
            :pagination="false"
            :row-selection="{
              type: 'radio',
              selectedRowKeys: selectedRowKeys,
              onUpdate: handleSelectChange
            }"
            :loading="dataLoading"
          />
        </NSpin>

        <!-- 分页 -->
        <div style="padding: 16px; display: flex; justify-content: flex-end">
          <NPagination
            v-model:page="pagination.page"
            v-model:page-size="pagination.pageSize"
            :page-sizes="pagination.pageSizes"
            :total="pagination.total"
            show-size-changer
            show-quick-jumper
            @update:page="pagination.onUpdatePage"
            @update:page-size="pagination.onUpdatePageSize"
          />
        </div>
      </NLayoutContent>
    </NLayout>
  </NModal>
</template>

<style scoped>
:deep(.n-data-table) {
  border-radius: 8px;
}
</style>
