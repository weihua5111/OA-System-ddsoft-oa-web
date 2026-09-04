<script setup lang="ts">
/**
 * FlowGroupList - 流程分组管理列表页
 * @description 流程分组管理页面，包含左侧分类树和右侧表格
 * 功能：
 * 1. 左侧分类树显示流程分组结构
 * 2. 右侧表格显示分类详情（序号、分类名称、排序号、所属上级分类）
 * 3. 支持编辑、删除、新增子分类操作
 * 4. 支持分类名称搜索、查询/重置
 * 5. 支持新建业务分类
 */
import { defineOptions } from 'vue';
import { ref, reactive, computed, onMounted, h } from 'vue';
import { NCard, NDataTable, NButton, NInput, NSpace, NTree, NSpin, NPopconfirm, NEmpty, useMessage } from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';


;;;
import { $t } from '@/locales';
import {
  fetchProcates,
  fetchProcateList,
  fetchDeleteProcate,
  type FlowProcate,
  type FlowProcateQuery
} from '@/service/api/workflow';
import CreateFlowGroupModal from './components/CreateFlowGroupModal.vue';

defineOptions({ name: 'FlowGroupList' });

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const treeLoading = ref(false);

// 分类树
const categoryTree = ref<FlowProcate[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedCategoryId = ref<string | null>(null);

/** 将后端分类树数据转换为 NTree 需要的格式 */
function transformTreeData(data: FlowProcate[]): TreeOption[] {
  if (!data || !Array.isArray(data) || data.length === 0) return [];
  return data
    .filter(item => item && item.id)
    .map(item => {
      const hasChildren = item.children && Array.isArray(item.children) && item.children.length > 0;
      return {
        key: String(item.id),
        label: item.name || '未命名',
        isLeaf: !hasChildren,
        ...(hasChildren && { children: transformTreeData(item.children) })
      };
    });
}

/** 转换后的分类树数据 */
const treeData = computed(() => transformTreeData(categoryTree.value));

/** 是否有分类数据 */
const hasCategoryData = computed(() => treeData.value.length > 0);

// 表格数据
const tableData = ref<FlowProcate[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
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

// 搜索
const searchKeyword = ref('');

// 新建/编辑弹窗
const modalVisible = ref(false);
const modalMode = ref<'create' | 'edit' | 'addChild'>('create');
const modalData = ref<FlowProcate | null>(null);

// ==================== 表格列定义 ====================
interface TableRow extends FlowProcate {
  index: number;
}

const columns = computed<DataTableColumns<TableRow>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 70,
    align: 'center',
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    title: '分类名称',
    key: 'name',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '排序号',
    key: 'sort',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true }
  },
  {
    title: '所属上级分类',
    key: 'parentName',
    width: 150,
    ellipsis: { tooltip: true },
    render: (row) => {
      return row.pid ? getParentName(row.pid) : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    align: 'center',
    render: (row) => {
      const buttons = [];

      // 编辑
      buttons.push(
        h(NButton, { size: 'small', onClick: () => handleEdit(row) }, () => '编辑')
      );

      // 删除
      buttons.push(
        h(NPopconfirm, {
          onPositiveClick: () => handleDelete(row)
        }, {
          trigger: () => h(NButton, { size: 'small', type: 'error' }, () => '删除'),
          default: () => `确认删除分类[${row.name}]吗？删除分类的同时也会删除子分类`
        })
      );

      // 新增子分类
      buttons.push(
        h(NButton, { size: 'small', type: 'info', onClick: () => handleAddChild(row) }, () => '新增子分类')
      );

      return h(NSpace, { size: 'small' }, () => buttons);
    }
  }
]);

// ==================== 方法 ====================

/**
 * 获取父级分类名称
 */
function getParentName(pid: string): string {
  const findParent = (items: FlowProcate[], targetId: string): string | null => {
    for (const item of items) {
      if (item.id === targetId) {
        return item.name || '';
      }
      if (item.children && item.children.length > 0) {
        const found = findParent(item.children, targetId);
        if (found !== null) return found;
      }
    }
    return null;
  };
  return findParent(categoryTree.value, pid) || '-';
}

/**
 * 加载分类树
 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchProcates();
    categoryTree.value = res.data || [];
  } catch {
    message.error('加载分类树失败');
  } finally {
    treeLoading.value = false;
  }
}

/**
 * 加载分类列表
 */
async function loadData() {
  loading.value = true;
  try {
    const params: FlowProcateQuery = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    };

    if (searchKeyword.value) {
      params.name = searchKeyword.value;
    }
    if (selectedCategoryId.value) {
      params.pid = selectedCategoryId.value;
    }

    const res = await fetchProcateList(params);
    tableData.value = res.data?.list || [];
    total.value = res.data?.total || 0;
  } catch {
    message.error('加载分类列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 分类树选择
 */
function handleTreeSelect(keys: string[], option: TreeOption[]) {
  selectedCategoryId.value = keys[0] || null;
  pagination.page = 1;
  loadData();
}

/**
 * 搜索
 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/**
 * 重置
 */
function handleReset() {
  searchKeyword.value = '';
  selectedCategoryId.value = null;
  pagination.page = 1;
  loadData();
}

/**
 * 打开新建分类弹窗
 */
function handleCreate() {
  modalMode.value = 'create';
  modalData.value = null;
  modalVisible.value = true;
}

/**
 * 打开编辑分类弹窗
 */
function handleEdit(row: FlowProcate) {
  modalMode.value = 'edit';
  modalData.value = { ...row };
  modalVisible.value = true;
}

/**
 * 打开新增子分类弹窗
 */
function handleAddChild(row: FlowProcate) {
  modalMode.value = 'addChild';
  modalData.value = {
    pid: row.id,
    name: '',
    sort: 1,
    icon: ''
  };
  modalVisible.value = true;
}

/**
 * 删除分类
 */
async function handleDelete(row: FlowProcate) {
  if (!row.id) return;
  try {
    await fetchDeleteProcate(row.id);
    message.success('删除成功');
    loadCategoryTree();
    loadData();
  } catch {
    message.error('删除失败');
  }
}

/**
 * 刷新
 */
function handleRefresh() {
  loadCategoryTree();
  loadData();
}

/**
 * 处理弹窗成功
 */
function handleModalSuccess() {
  loadCategoryTree();
  loadData();
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadCategoryTree();
  loadData();
});
</script>

<template>
  <div class="h-full flex">
    <!-- 左侧分类树 -->
    <aside class="w-64 flex-shrink-0 overflow-auto" style="margin-left: 0px">
      <NCard
        :title="'流程分组'"
        :bordered="false"
        class="h-full"
        :content-style="{ padding: '12px' }"
      >
        <template #header-extra>
          <NButton size="tiny" quaternary @click="loadCategoryTree" :aria-label="$t('common.ariaLabel.refresh')">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
          </NButton>
        </template>

        <NSpin :show="treeLoading">
          <NTree
            v-if="hasCategoryData"
            v-model:expanded-keys="expandedKeys"
            :data="treeData"
            :selected-keys="selectedCategoryId ? [selectedCategoryId] : []"
            block-line
            selectable
            @update:selected-keys="handleTreeSelect"
          />
          <NEmpty
            v-else-if="!treeLoading"
            description="暂无分类数据"
            class="py-8"
          />
        </NSpin>
      </NCard>
    </aside>

    <!-- 右侧主内容 -->
    <main class="flex-1 overflow-auto">
      <NCard :bordered="false" class="h-full">
        <template #header>
          <div class="flex items-center justify-between">
            <span class="text-base font-medium">分类管理</span>
            <NSpace>
              <NButton type="primary" @click="handleCreate">
                <template #icon>
                  <Icon icon="material-symbols:add" aria-hidden="true" />
                </template>
                新建业务分类
              </NButton>
              <NButton @click="handleRefresh">
                <template #icon>
                  <Icon icon="material-symbols:refresh" aria-hidden="true" />
                </template>
                刷新
              </NButton>
            </NSpace>
          </div>
        </template>

        <!-- 搜索栏 -->
        <div class="mb-4 flex flex-wrap gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="输入分类名称"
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
              查询
            </NButton>
            <NButton @click="handleReset">
              重置
            </NButton>
          </NSpace>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          v-model:loading="loading"
          :columns="columns"
          :data="tableData"
          :pagination="pagination"
          :row-key="(row: FlowProcate) => row.id || ''"
          :scroll-x="800"
          striped
        />
      </NCard>
    </main>

    <!-- 新建/编辑分类弹窗 -->
    <CreateFlowGroupModal
      v-model:visible="modalVisible"
      :mode="modalMode"
      :data="modalData"
      :tree-data="categoryTree"
      @success="handleModalSuccess"
    />
  </div>
</template>
