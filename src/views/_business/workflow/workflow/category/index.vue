<script setup lang="ts">
/**
 * 流程分类管理 - 流程分类列表页面
 * 对应j前端 flowGroupList.vue
 *
 * 功能:
 * 1. 左侧分类树
 * 2. 搜索表单
 * 3. 新建/编辑/删除分类
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  NTree,
  NTreeSelect,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import { fetchCategoryList, fetchCategoryTree, fetchDeleteCategory, fetchSaveCategory } from '@/service/api/workflow';
import type { FlowCategory } from '@/service/api/workflow/types';
import { $t } from '@/locales';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';

defineOptions({ name: 'WorkflowCategoryIndex' });

const message = useMessage();

// 状态
const loading = ref(false);
const treeLoading = ref(false);

// 分类列表
const tableData = ref<FlowCategory[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  }
});
const total = ref(0);

/** 将后端分类树数据转换为 NTree 需要的格式 */
function transformTreeData(data: FlowCategory[]): any[] {
  if (!data || !Array.isArray(data) || data.length === 0) return [];
  return data
    .filter(item => item && item.id)
    .map(item => {
      const hasChildren = item.children && Array.isArray(item.children) && item.children.length > 0;
      return {
        key: String(item.id),
        label: item.name || (item as any).categoryName || '未命名',
        isLeaf: !hasChildren,
        ...(hasChildren && item.children ? { children: transformTreeData(item.children) } : {})
      };
    });
}

// 分类树
const categoryTree = ref<any[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedCategoryId = ref<string | null>(null);

/** 分类树下拉选项，首项为"顶级分类" */
const categorySelectTree = computed(() => {
  return [{ key: '0', label: $t('workflow.topCategory'), isLeaf: true }, ...categoryTree.value];
});

// 搜索
const searchKeyword = ref('');

// 分类表单
const formVisible = ref(false);
const formLoading = ref(false);
const formType = ref<'add' | 'edit'>('add');
const categoryForm = reactive({
  id: '',
  categoryId: '',
  name: '',
  parentId: '',
  sort: '0',
  remark: ''
});

// 表格列定义
const columns: DataTableColumns<FlowCategory> = [
  {
    title: $t('common.index'),
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    title: $t('workflow.categoryName'),
    key: 'name',
    minWidth: 150
  },
  {
    title: $t('workflow.sortOrder'),
    key: 'sort',
    width: 100
  },
  {
    title: $t('workflow.parentCategory'),
    key: 'parentCategory',
    width: 150,
    render: row => {
      if (!row || !row.parentId || row.parentId === '0') return '-';
      const findParent = (nodes: any[]): string | null => {
        for (const node of nodes) {
          if (String(node.key) === String(row.parentId)) return node.label;
          if (node.children) {
            const found = findParent(node.children);
            if (found) return found;
          }
        }
        return null;
      };
      const parentName = findParent(categoryTree.value);
      return parentName || '-';
    }
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 230,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small', wrap: true }, () => [
        h(NButton, { size: 'small', onClick: () => handleEdit(row) }, () => $t('common.edit')),
        h(NButton, { size: 'small', type: 'info', onClick: () => handleAddChild(row) }, () =>
          $t('workflow.addSubCategory')
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, () => $t('common.delete')),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
];

// 方法

/** 加载分类树 */
async function loadCategoryTree() {
  treeLoading.value = true;
  try {
    const res = await fetchCategoryTree();
    const list = Array.isArray(res) ? res : (res?.data ?? []);
    categoryTree.value = transformTreeData(list);
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    treeLoading.value = false;
  }
}

/** 加载分类列表 */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchCategoryList({
      name: searchKeyword.value || undefined,
      parentId: selectedCategoryId.value || undefined
    });
    const list: FlowCategory[] = Array.isArray(res) ? res : (res?.data ?? []);
    tableData.value = list.filter((item): item is FlowCategory => Boolean(item) && Boolean(item.id));
    total.value = tableData.value.length;
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** 分类树选择 */
function handleTreeSelect(keys: Array<string | number>, _option: Array<TreeOption | null>) {
  selectedCategoryId.value = keys[0] === undefined || keys[0] === null ? null : String(keys[0]);
  pagination.page = 1;
  loadData();
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/** 打开发起新增 */
function handleAdd() {
  formType.value = 'add';
  categoryForm.id = '';
  categoryForm.categoryId = '';
  categoryForm.name = '';
  categoryForm.parentId = selectedCategoryId.value || '0';
  categoryForm.sort = '0';
  categoryForm.remark = '';
  formVisible.value = true;
}

/** 编辑 */
function handleEdit(row: FlowCategory) {
  formType.value = 'edit';
  categoryForm.id = String(row.id);
  categoryForm.categoryId = (row as any).categoryId || '';
  categoryForm.name = row.name;
  categoryForm.parentId = row.parentId ? String(row.parentId) : '0';
  categoryForm.sort = String(row.sort || '0');
  categoryForm.remark = row.remark || '';
  formVisible.value = true;
}

/** 添加子分类 */
function handleAddChild(row: FlowCategory) {
  formType.value = 'add';
  categoryForm.id = '';
  categoryForm.categoryId = '';
  categoryForm.name = '';
  categoryForm.parentId = String(row.id);
  categoryForm.sort = '0';
  categoryForm.remark = '';
  formVisible.value = true;
}

/** 保存 */
async function handleSave() {
  if (!categoryForm.name.trim()) {
    message.warning($t('workflow.categoryNameRequired'));
    return;
  }

  formLoading.value = true;
  try {
    // 后端期望 categoryName 而不是 name，sort 需要是数字
    // '0' 表示顶级分类
    // 20260801-修复：
    //   1) id 与 parentId 必须保留字符串形式,不要用 Number() 转,
    //      否则 19 位雪花 ID 会被 JS Number(2^53) 丢精度,导致后端找不到记录。
    //   2) parentId 必须显式发送,即使是顶级也要带 "0",这样后端才能区分
    //      "未修改 parentId" 和 "改为顶级"。如果省略字段,axios 会丢掉,
    //      后端会误判为"用户没动 parentId" → 保留旧值。
    const rawParent = categoryForm.parentId;
    const parentId = rawParent == null || rawParent === '' ? '0' : String(rawParent);
    const rawId = categoryForm.id;
    // 服务层 fetchSaveCategory 形参为 Partial<FlowCategory>（无 categoryName），
    // 但后端保存接口按 categoryName 收参（见下方注释），在视图边界做精确断言保留该字段。
    const savePayload = {
      id: rawId || undefined,
      // 业务分类ID（UUID）：后端用此回查分类，避免雪花ID与DB序列主键不一致问题
      categoryId: categoryForm.categoryId || undefined,
      categoryName: categoryForm.name,
      parentId,
      sort: Number.parseInt(categoryForm.sort) || 0,
      remark: categoryForm.remark
    } as Parameters<typeof fetchSaveCategory>[0] & { categoryName: string };
    await fetchSaveCategory(savePayload);

    message.success($t('common.saveSuccess'));
    formVisible.value = false;
    loadCategoryTree();
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    formLoading.value = false;
  }
}

/** 删除 */
async function handleDelete(row: FlowCategory) {
  try {
    await fetchDeleteCategory(String(row.id));
    message.success($t('common.deleteSuccess'));
    loadCategoryTree();
    loadData();
  } catch {
    message.error($t('workflow.fail'));
  }
}

/** 刷新 */
function handleRefresh() {
  loadCategoryTree();
  loadData();
}

onMounted(() => {
  loadCategoryTree();
  loadData();
});

/** 模态框打开时刷新分类树，确保下拉数据最新 */
watch(formVisible, val => {
  if (val) {
    loadCategoryTree();
  }
});
</script>

<template>
  <!-- 20261111：左侧分类栏收窄到 200，与其他流程列表页保持一致 -->
  <TableSiderLayout :sider-title="$t('workflow.category')" :sider-width="200">
    <!-- 左侧分类树 -->
    <template #sider>
      <NSpin :show="treeLoading">
        <NTree
          v-model:expanded-keys="expandedKeys"
          :data="categoryTree"
          :selected-keys="selectedCategoryId ? [selectedCategoryId] : []"
          block-line
          selectable
          @update:selected-keys="handleTreeSelect"
        />
      </NSpin>
    </template>

    <!-- 标题栏右侧操作按钮 -->
    <template #header-extra>
      <NButton size="tiny" quaternary :aria-label="$t('common.ariaLabel.add')" @click="handleAdd">
        <template #icon>
          <Icon icon="material-symbols:add" aria-hidden="true" />
        </template>
      </NButton>
    </template>

    <!-- 右侧主内容 -->
    <NCard :bordered="false" class="h-full" body-content-style="padding: 12px;">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-base font-medium">{{ $t('workflow.processCategory') }}</span>
          <!-- 20261112-chenweihua：搜索栏上移到表头同一行，置于操作按钮左侧，减少一行纵向空间 -->
          <div class="flex items-center gap-3">
            <NInput
              v-model:value="searchKeyword"
              :placeholder="$t('workflow.searchPlaceholder')"
              clearable
              style="width: 240px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <Icon icon="material-symbols:search" aria-hidden="true" />
              </template>
            </NInput>
            <NButton type="primary" @click="handleSearch">{{ $t('common.search') }}</NButton>
            <NSpace>
              <NButton type="primary" @click="handleAdd">
                <template #icon>
                  <Icon icon="material-symbols:add" aria-hidden="true" />
                </template>
                {{ $t('workflow.addCategory') }}
              </NButton>
              <NButton @click="handleRefresh">
                <template #icon>
                  <Icon icon="material-symbols:refresh" aria-hidden="true" />
                </template>
                {{ $t('common.refresh') }}
              </NButton>
            </NSpace>
          </div>
        </div>
      </template>

      <!-- 数据表格 -->
      <NDataTable
        v-model:loading="loading"
        :columns="columns"
        :data="tableData"
        :pagination="pagination"
        :row-key="(row: FlowCategory) => row.id"
        :scroll-x="800"
        striped
      />
    </NCard>

    <!-- 分类表单弹窗 -->
    <NModal
      v-model:show="formVisible"
      preset="dialog"
      :title="formType === 'add' ? $t('workflow.addCategory') : $t('workflow.editCategory')"
      :positive-text="$t('common.confirm')"
      :negative-text="$t('common.cancel')"
      :loading="formLoading"
      style="width: 500px"
      @positive-click="handleSave"
    >
      <NForm :model="categoryForm" label-placement="top">
        <NFormItem :label="$t('workflow.categoryName')" required>
          <NInput v-model:value="categoryForm.name" :placeholder="$t('workflow.categoryName')" />
        </NFormItem>
        <NFormItem :label="$t('workflow.parentCategory')">
          <NTreeSelect
            v-model:value="categoryForm.parentId"
            :options="categorySelectTree"
            :placeholder="$t('workflow.selectParentCategory')"
            clearable
            show-path
            expand-on-click
          />
        </NFormItem>
        <NFormItem :label="$t('workflow.sortOrder')">
          <NInput v-model:value="categoryForm.sort" type="text" inputmode="numeric" :placeholder="$t('workflow.sortOrder')" />
        </NFormItem>
        <NFormItem :label="$t('workflow.description')">
          <NInput v-model:value="categoryForm.remark" type="textarea" :placeholder="$t('workflow.description')" />
        </NFormItem>
      </NForm>
    </NModal>
  </TableSiderLayout>
</template>
