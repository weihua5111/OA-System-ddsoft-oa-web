<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import type { FormInst, TreeOption } from 'naive-ui';
import {
  createApplicationGroup,
  deleteApplicationGroup,
  fetchApplicationGroupDetail,
  fetchApplicationGroupTree,
  updateApplicationGroup
} from '@/service/api/onlineform/application';
import type { FormApplicationGroup, FormApplicationGroupTreeNode } from '@/service/api/onlineform/application-types';

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const submitLoading = ref(false);
const showModal = ref(false);
const isEdit = ref(false);
const selectedKeys = ref<string[]>([]);
const searchFormRef = ref<FormInst>();
const formRef = ref<FormInst>();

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

const modalTitle = computed(() => (isEdit.value ? '编辑分组' : '新建分组'));

function renderLabel({ option }: { option: TreeOption }) {
  // NTree 回调的 option 是通用 TreeOption，本树数据为分组节点，边界处收窄
  const node = option as unknown as FormApplicationGroupTreeNode;
  return h('div', { class: 'tree-node-label' }, [
    h('span', { class: 'node-text' }, node.groupName),
    h('span', { class: 'node-actions' }, [
      h(
        'n-button',
        {
          size: 'tiny',
          quaternary: true,
          onClick: (e: Event) => {
            e.stopPropagation();
            handleAdd(node);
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
            handleEdit(node);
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
            handleDelete(node);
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
    const { data, error } = await fetchApplicationGroupTree({
      groupName: searchParams.groupName || undefined,
      source: searchParams.source || undefined
    });
    if (error) {
      message.error('加载分组失败');
      return;
    }
    const tree = data ?? [];
    treeData.value = tree;
    groupOptions.value = buildSelectOptions(tree);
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
      result.push(...buildSelectOptions(node.children, `${prefix}　`));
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
    const { data, error } = await fetchApplicationGroupDetail(node.id);
    if (error || !data) {
      message.error('加载分组详情失败');
      return;
    }
    Object.assign(formData, data);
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

<template>
  <div class="app-group-container">
    <NCard :bordered="false" class="search-card">
      <NForm ref="searchFormRef" :model="searchParams" label-placement="left" :show-feedback="false" inline>
        <NFormItem label="分组名称">
          <NInput v-model:value="searchParams.groupName" placeholder="请输入分组名称" clearable />
        </NFormItem>
        <NFormItem label="来源">
          <NSelect
            v-model:value="searchParams.source"
            :options="sourceOptions"
            placeholder="请选择来源"
            clearable
            style="width: 150px"
          />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <NIcon aria-hidden="true"><Search /></NIcon>
              </template>
              查询
            </NButton>
            <NButton @click="handleReset">
              <template #icon>
                <NIcon aria-hidden="true"><Refresh /></NIcon>
              </template>
              重置
            </NButton>
          </NSpace>
        </NFormItem>
      </NForm>
    </NCard>

    <NCard :bordered="false" class="table-card">
      <template #header>
        <NSpace justify="space-between">
          <NText strong>应用分组列表</NText>
          <NSpace>
            <NButton type="primary" size="small" @click="handleAdd()">
              <template #icon>
                <NIcon aria-hidden="true"><Add /></NIcon>
              </template>
              新建分组
            </NButton>
          </NSpace>
        </NSpace>
      </template>
      <NTree
        block-line
        :data="treeData"
        :render-label="renderLabel"
        :expand-on-click="false"
        default-expand-all
        :selected-keys="selectedKeys"
        @update:selected-keys="handleSelect"
      />
    </NCard>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="showModal"
      preset="card"
      :title="modalTitle"
      style="width: 500px; max-width: 90vw"
      :bordered="false"
    >
      <NForm ref="formRef" :model="formData" label-placement="left" label-width="100">
        <NFormItem label="分组名称" path="groupName" required>
          <NInput v-model:value="formData.groupName" placeholder="请输入分组名称" />
        </NFormItem>
        <NFormItem label="上级分组">
          <NTreeSelect
            v-model:value="formData.parentId"
            :options="groupOptions"
            placeholder="请选择上级分组（不选则为顶级）"
            clearable
            filterable
          />
        </NFormItem>
        <NFormItem label="分组编码" path="groupCode">
          <NInput v-model:value="formData.groupCode" placeholder="请输入分组编码" />
        </NFormItem>
        <NFormItem label="分组图标" path="icon">
          <NInput v-model:value="formData.icon" placeholder="请输入分组图标" />
        </NFormItem>
        <NFormItem label="分组描述" path="description">
          <NInput v-model:value="formData.description" type="textarea" placeholder="请输入分组描述" :rows="3" />
        </NFormItem>
        <NFormItem label="状态" path="typeStatus">
          <NRadioGroup v-model:value="formData.typeStatus">
            <NRadio value="1">启用</NRadio>
            <NRadio value="0">停用</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="排序号" path="sortNo">
          <NInputNumber v-model:value="formData.sortNo" :min="0" :max="9999" placeholder="请输入排序号" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showModal = false">取消</NButton>
          <NButton type="primary" :loading="submitLoading" @click="handleSubmit">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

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
