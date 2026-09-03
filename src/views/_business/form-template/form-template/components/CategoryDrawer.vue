<template>
  <n-drawer
    v-model:show="visible"
    :width="720"
    :mask-closable="false"
    preset="card"
    title="表单分类管理"
    :segmented="{ content: true, footer: true }"
  >
    <div class="category-manager">
      <!-- 左侧分类树 -->
      <div class="tree-panel">
        <div class="panel-header">
          <span class="panel-title">分类树</span>
          <n-button text type="primary" @click="handleAddRootCategory">
            <template #icon><n-icon aria-hidden="true"><add-icon /></n-icon></template>
            新增
          </n-button>
        </div>
        <n-tree
          block-line
          selectable
          :data="categoryTree"
          :selected-keys="selectedKeys"
          @update:selected-keys="handleTreeSelect"
          default-expand-all
        />
      </div>

      <!-- 右侧分类列表 -->
      <div class="list-panel">
        <div class="panel-header">
          <span class="panel-title">分类列表</span>
          <n-space>
            <n-input v-model:value="searchName" placeholder="分类名称..." clearable style="width: 140px" @keyup.enter="loadCategoryPage" />
            <n-button size="small" type="primary" @click="loadCategoryPage">查询</n-button>
            <n-button size="small" @click="searchName = ''">重置</n-button>
            <n-button size="small" type="primary" @click="openCreateModal(undefined)">新建</n-button>
          </n-space>
        </div>

        <n-spin :show="loading">
          <n-table :columns="columns" :data="tableData" :bordered="false" size="small">
            <template #action="{ row }">
              <n-space>
                <n-button size="tiny" quaternary type="primary" @click="openCreateModal(row)">编辑</n-button>
                <n-button size="tiny" quaternary type="primary" @click="openCreateModal(undefined, row.id)">新增子分类</n-button>
                <n-popconfirm @positive-click="handleDelete(row)">
                  <template #trigger>
                    <n-button size="tiny" quaternary type="error">删除</n-button>
                  </template>
                  确定要删除分类 [{{ row.name }}] 吗？删除分类的同时也会删除子分类。
                </n-popconfirm>
              </n-space>
            </template>
          </n-table>
          <div class="pagination-wrapper">
            <n-pagination
              v-model:page="pageNo"
              :page-size="pageSize"
              :item-count="totalCount"
              simple
              @update:page="handlePageChange"
            />
          </div>
        </n-spin>
      </div>
    </div>

    <!-- 新建/编辑分类弹窗 -->
    <n-modal
      v-model:show="modalVisible"
      preset="card"
      :title="isEdit ? '编辑分类' : '新建分类'"
      style="width: 480px"
      :mask-closable="false"
    >
      <n-form :model="formData" label-placement="top" ref="formRef">
        <n-form-item label="上级分类" path="parentId">
          <n-tree-select
            v-model:value="formData.parentId"
            :options="categoryTree"
            placeholder="选择上级分类（留空为顶级）"
            clearable
            :render-label="renderTreeLabel"
          />
        </n-form-item>
        <n-form-item label="分类名称" path="name">
          <n-input v-model:value="formData.name" placeholder="请输入分类名称" maxlength="50" show-count />
        </n-form-item>
        <n-form-item label="排序号" path="sortNo">
          <n-input-number
            v-model:value="formData.sortNo"
            :min="1"
            :max="99999"
            placeholder="请输入排序号（整数）"
            style="width: 100%"
          />
          <n-text depth="3" style="font-size: 12px">数值越小排序越靠前</n-text>
        </n-form-item>
      </n-form>
      <template #footer>
        <div style="display: flex; justify-content: flex-end; gap: 12px">
          <n-button @click="modalVisible = false">取消</n-button>
          <n-button type="primary" :loading="submitting" @click="handleSubmit">确定</n-button>
        </div>
      </template>
    </n-modal>
  </n-drawer>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue';
import {
  NDrawer, NTree, NButton, NIcon, NSpace, NInput,
  NTable, NSpin, NPagination, NModal, NForm, NFormItem,
  NTreeSelect, NInputNumber, NText, NPopconfirm,
  useMessage
} from 'naive-ui';
;
import {
  fetchFormCategoryTree, fetchFormCategoryPage,
  saveFormCategory, deleteFormCategory
} from '@/service/api/modules/formTemplate';
import type { FormCategoryItem, FormCategoryTreeNode } from '@/types/api/formTemplate';

interface Props {
  visible: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'refresh'): void;
}

const props = defineProps<Props>();
const emit = defineEmits<Emits>();
const message = useMessage();

const visible = ref(props.visible);
watch(() => props.visible, (val) => {
  visible.value = val;
  if (val) {
    loadCategoryTree();
    loadCategoryPage();
  }
});
watch(visible, (val) => {
  emit('update:visible', val);
});

// 分类树
const categoryTree = ref<FormCategoryTreeNode[]>([]);
const selectedKeys = ref<string[]>([]);
const searchName = ref('');
const pageNo = ref(1);
const pageSize = ref(20);
const totalCount = ref(0);
const loading = ref(false);
const tableData = ref<FormCategoryItem[]>([]);

// 弹窗
const modalVisible = ref(false);
const isEdit = ref(false);
const submitting = ref(false);
const formRef = ref();
const currentCategoryId = ref<string | undefined>();

const formData = reactive({
  name: '',
  sortNo: 1,
  parentId: undefined as string | undefined
});

// 加载分类树
const loadCategoryTree = async () => {
  try {
    const res = await fetchFormCategoryTree();
    if (res) {
      categoryTree.value = res as any[] || [];
    }
  } catch { /* ignore */ }
};

// 加载分类列表
const loadCategoryPage = async () => {
  loading.value = true;
  try {
    const res = await fetchFormCategoryPage({
      pageNum: pageNo.value,
      pageSize: pageSize.value,
      name: searchName.value || undefined,
      parentId: selectedKeys.value[0] || undefined
    });
    if (res) {
      tableData.value = (res as any).data || [];
      totalCount.value = (res as any).totalCount || 0;
    }
  } catch {
    message.error('加载分类列表失败');
  } finally {
    loading.value = false;
  }
};

// 树节点选择
const handleTreeSelect = (keys: string[]) => {
  selectedKeys.value = keys;
  pageNo.value = 1;
  loadCategoryPage();
};

// 分页
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadCategoryPage();
};

// 新增顶级分类
const handleAddRootCategory = () => {
  openCreateModal(undefined);
};

// 打开新建/编辑弹窗
const openCreateModal = (row?: FormCategoryItem, parentId?: string) => {
  if (row) {
    isEdit.value = true;
    currentCategoryId.value = row.id;
    formData.name = row.name || '';
    formData.sortNo = row.sortNo || 1;
    formData.parentId = row.parentId && row.parentId !== '0' ? row.parentId : undefined;
  } else {
    isEdit.value = false;
    currentCategoryId.value = undefined;
    formData.name = '';
    formData.sortNo = 1;
    formData.parentId = parentId;
  }
  modalVisible.value = true;
};

// 提交
const handleSubmit = async () => {
  if (!formData.name) {
    return message.warning('请输入分类名称');
  }
  if (!formData.sortNo || formData.sortNo < 1) {
    return message.warning('请输入正确的排序号');
  }

  submitting.value = true;
  try {
    await saveFormCategory({
      id: currentCategoryId.value,
      name: formData.name,
      sortNo: formData.sortNo,
      parentId: formData.parentId
    });
    message.success(isEdit.value ? '更新成功' : '创建成功');
    modalVisible.value = false;
    loadCategoryTree();
    loadCategoryPage();
    emit('refresh');
  } catch {
    message.error(isEdit.value ? '更新失败' : '创建失败');
  } finally {
    submitting.value = false;
  }
};

// 删除
const handleDelete = async (row: FormCategoryItem) => {
  try {
    await deleteFormCategory(row.id!);
    message.success('删除成功');
    loadCategoryTree();
    loadCategoryPage();
    emit('refresh');
  } catch {
    message.error('删除失败');
  }
};

// 渲染树节点
const renderTreeLabel = ({ label }: { label: string }) => label;
</script>

<style scoped>
.category-manager {
  display: flex;
  gap: 16px;
  height: 100%;
}

.tree-panel {
  width: 200px;
  flex-shrink: 0;
  background: #f9fafb;
  border-radius: 8px;
  padding: 12px;
  overflow-y: auto;
  border: 1px solid #f0f0f0;
}

.list-panel {
  flex: 1;
  min-width: 0;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.panel-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
