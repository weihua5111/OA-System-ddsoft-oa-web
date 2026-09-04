<template>
  <div class="app-group-container">
    <n-card :bordered="false" class="search-card">
      <n-form ref="searchFormRef" :model="searchParams" label-placement="left" :show-feedback="false" inline>
        <n-form-item label="分组名称">
          <n-input v-model:value="searchParams.groupName" placeholder="请输入分组名称" clearable />
        </n-form-item>
        <n-form-item label="来源">
          <n-select v-model:value="searchParams.source" :options="sourceOptions" placeholder="请选择来源" clearable style="width: 150px" />
        </n-form-item>
        <n-form-item>
          <n-space>
            <n-button type="primary" @click="handleSearch">
              <template #icon>
                <n-icon aria-hidden="true"><search /></n-icon>
              </template>
              查询
            </n-button>
            <n-button @click="handleReset">
              <template #icon>
                <n-icon aria-hidden="true"><refresh /></n-icon>
              </template>
              重置
            </n-button>
          </n-space>
        </n-form-item>
      </n-form>
    </n-card>

    <n-card :bordered="false" class="table-card">
      <template #header>
        <n-space justify="space-between">
          <n-text strong>应用分组列表</n-text>
          <n-space>
            <n-button type="primary" size="small" @click="handleAdd(null)">
              <template #icon>
                <n-icon aria-hidden="true"><add /></n-icon>
              </template>
              新建分组
            </n-button>
          </n-space>
        </n-space>
      </template>
      <n-tree
        block-line
        :data="treeData"
        :render-label="renderLabel"
        :expand-on-click="false"
        default-expand-all
        :selected-keys="selectedKeys"
        @update:selected-keys="handleSelect"
      />
    </n-card>

    <!-- 新建/编辑弹窗 -->
    <n-modal v-model:show="showModal" preset="card" :title="modalTitle" style="width: 500px; max-width: 90vw" :bordered="false">
      <n-form ref="formRef" :model="formData" label-placement="left" label-width="100">
        <n-form-item label="分组名称" path="groupName" required>
          <n-input v-model:value="formData.groupName" placeholder="请输入分组名称" />
        </n-form-item>
        <n-form-item label="上级分组">
          <n-tree-select
            v-model:value="formData.parentId"
            :options="groupOptions"
            placeholder="请选择上级分组（不选则为顶级）"
            clearable
            filterable
          />
        </n-form-item>
        <n-form-item label="分组编码" path="groupCode">
          <n-input v-model:value="formData.groupCode" placeholder="请输入分组编码" />
        </n-form-item>
        <n-form-item label="分组图标" path="icon">
          <n-input v-model:value="formData.icon" placeholder="请输入分组图标" />
        </n-form-item>
        <n-form-item label="分组描述" path="description">
          <n-input v-model:value="formData.description" type="textarea" placeholder="请输入分组描述" :rows="3" />
        </n-form-item>
        <n-form-item label="状态" path="typeStatus">
          <n-radio-group v-model:value="formData.typeStatus">
            <n-radio value="1">启用</n-radio>
            <n-radio value="0">停用</n-radio>
          </n-radio-group>
        </n-form-item>
        <n-form-item label="排序号" path="sortNo">
          <n-input-number v-model:value="formData.sortNo" :min="0" :max="9999" placeholder="请输入排序号" />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button @click="showModal = false">取消</n-button>
          <n-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, h } from 'vue';
import { useMessage, useDialog } from 'naive-ui';
import type { FormInstance } from 'naive-ui';


import {
  fetchApplicationGroupTree,
  fetchApplicationGroupDetail,
  createApplicationGroup,
  updateApplicationGroup,
  deleteApplicationGroup
} from '@/service/api/onlineform/application';
import type { FormApplicationGroup, FormApplicationGroupTreeNode } from '@/service/api/onlineform/application-types';

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const submitLoading = ref(false);
const showModal = ref(false);
const isEdit = ref(false);
const selectedKeys = ref<string[]>([]);
const searchFormRef = ref<FormInstance>();
const formRef = ref<FormInstance>();

const searchParams = reactive({
  groupName: '',
  source: ''
});

const formData = reactive<Partial<FormApplicationGroup>>({
  id: undefined,
  groupName: '',
  parentId: undefined,
  groupCode: '',
  icon: '',
  description: '',
  typeStatus: '1',
  sortNo: 0
});

const treeData = ref<FormApplicationGroupTreeNode[]>([]);
const groupOptions = ref<{ label: string; key: string }[]>([]);

const sourceOptions = [
  { label: '应用', value: 'app' },
  { label: '表单', value: 'form' },
  { label: '流程', value: 'flow' }
];

const modalTitle = computed(() => isEdit.value ? '编辑分组' : '新建分组');

function renderLabel({ option }: { option: FormApplicationGroupTreeNode }) {
  return h('div', { class: 'tree-node-label' }, [
    h('span', { class: 'node-text' }, option.groupName),
    h('span', { class: 'node-actions' }, [
      h(
        'n-button',
        {
          size: 'tiny',
          quaternary: true,
          onClick: (e: Event) => {
            e.stopPropagation();
            handleAdd(option);
          }
        },
        { default: () => '添加子级' }
      ),
      h(
        'n-button',
        {
          size: 'tiny',
          quaternary: true,
          type: 'primary',
          onClick: (e: Event) => {
            e.stopPropagation();
            handleEdit(option);
          }
        },
        { default: () => '编辑' }
      ),
      h(
        'n-button',
        {
          size: 'tiny',
          quaternary: true,
          type: 'error',
          onClick: (e: Event) => {
            e.stopPropagation();
            handleDelete(option);
          }
        },
        { default: () => '删除' }
      )
    ])
  ]);
}

async function loadGroupTree() {
  loading.value = true;
  try {
    const res = await fetchApplicationGroupTree({
      groupName: searchParams.groupName || undefined,
      source: searchParams.source || undefined
    });
    treeData.value = res || [];
    groupOptions.value = buildSelectOptions(res || []);
  } catch {
    message.error('加载分组失败');
  } finally {
    loading.value = false;
  }
}

function buildSelectOptions(tree: FormApplicationGroupTreeNode[], prefix = ''): { label: string; key: string }[] {
  const result: { label: string; key: string }[] = [];
  for (const node of tree) {
    result.push({ label: prefix + node.groupName, key: node.id });
    if (node.children && node.children.length > 0) {
      result.push(...buildSelectOptions(node.children, prefix + '　'));
    }
  }
  return result;
}

function handleSearch() {
  loadGroupTree();
}

function handleReset() {
  searchParams.groupName = '';
  searchParams.source = '';
  loadGroupTree();
}

function handleSelect(keys: string[]) {
  selectedKeys.value = keys;
}

function handleAdd(parent?: FormApplicationGroupTreeNode) {
  isEdit.value = false;
  Object.assign(formData, {
    id: undefined,
    groupName: '',
    parentId: parent?.id,
    groupCode: '',
    icon: '',
    description: '',
    typeStatus: '1',
    sortNo: 0
  });
  showModal.value = true;
}

async function handleEdit(node: FormApplicationGroupTreeNode) {
  isEdit.value = true;
  try {
    const res = await fetchApplicationGroupDetail(node.id);
    Object.assign(formData, res);
    showModal.value = true;
  } catch {
    message.error('加载分组详情失败');
  }
}

async function handleDelete(node: FormApplicationGroupTreeNode) {
  dialog.warning({
    title: '确认删除',
    content: `确定删除分组「${node.groupName}」吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteApplicationGroup(node.id);
        message.success('删除成功');
        loadGroupTree();
      } catch (e: any) {
        message.error(e?.message || '删除失败');
      }
    }
  });
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();
    submitLoading.value = true;
    if (isEdit.value) {
      await updateApplicationGroup(formData as FormApplicationGroup);
      message.success('更新成功');
    } else {
      await createApplicationGroup(formData as FormApplicationGroup);
      message.success('创建成功');
    }
    showModal.value = false;
    loadGroupTree();
  } catch (e) {
    console.error(e);
  } finally {
    submitLoading.value = false;
  }
}

onMounted(() => {
  loadGroupTree();
});
</script>

<style scoped>
.app-group-container {
  padding: 16px;
}

.search-card {
  margin-bottom: 16px;
}

.table-card {
  margin-bottom: 16px;
}

:deep(.tree-node-label) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding-right: 8px;
}

:deep(.node-text) {
  flex: 1;
}

:deep(.node-actions) {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s;
}

:deep(.n-tree-node:hover .node-actions) {
  opacity: 1;
}
</style>
