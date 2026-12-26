<script setup lang="ts">
import { h, onMounted, reactive, ref } from 'vue';
import { NIcon, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns, FormInst } from 'naive-ui';
import {
  createApplication,
  deleteApplication,
  deleteApplicationBatch,
  fetchApplicationGroupTree,
  fetchApplicationList,
  fetchApplicationPage,
  updateApplication
} from '@/service/api/onlineform/application';
import type { FormApplication, FormApplicationGroupTreeNode } from '@/service/api/onlineform/application-types';

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const submitLoading = ref(false);
const showModal = ref(false);
const isEdit = ref(false);
const checkedRows = ref<string[]>([]);
const searchFormRef = ref<FormInst>();
const formRef = ref<FormInst>();

const searchParams = reactive({
  appName: '',
  appGroup: '',
  appType: '',
  appShowStatus: '',
  pageNum: 1,
  pageSize: 10
});

const formData = reactive<Partial<FormApplication>>({
  appName: '',
  appGroup: '',
  appType: '1',
  icon: '',
  appUrl: '',
  description: '',
  appShowStatus: '1',
  sortNo: 0
});

const tableData = ref<FormApplication[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    pagination.page = page;
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
  }
});

const groupOptions = ref<{ label: string; key: string }[]>([]);

const appTypeOptions = [
  { label: '表单', value: '1' },
  { label: '流程', value: '2' },
  { label: '其他', value: '3' }
];

const showStatusOptions = [
  { label: '显示', value: '1' },
  { label: '隐藏', value: '0' }
];

const modalTitle = computed(() => (isEdit.value ? '编辑应用' : '新建应用'));

const columns: DataTableColumns<FormApplication> = [
  { type: 'selection' },
  {
    title: '应用名称',
    key: 'appName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '图标',
    key: 'icon',
    width: 80,
    render: row => {
      if (row.icon) {
        return h('img', { src: row.icon, style: 'width: 24px; height: 24px; object-fit: contain;' });
      }
      return h('span', { style: 'color: #999' }, '-');
    }
  },
  {
    title: '应用分组',
    key: 'appGroupName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'appType',
    width: 80,
    render: row => {
      const typeMap: Record<string, string> = { '1': '表单', '2': '流程', '3': '其他' };
      return typeMap[row.appType || ''] || '-';
    }
  },
  {
    title: '显示状态',
    key: 'appShowStatus',
    width: 100,
    render: row => {
      return h(
        'n-tag',
        { type: row.appShowStatus === '1' ? 'success' : 'default', size: 'small' },
        { default: () => (row.appShowStatus === '1' ? '显示' : '隐藏') }
      );
    }
  },
  {
    title: '排序号',
    key: 'sortNo',
    width: 80
  },
  {
    title: '使用次数',
    key: 'useCount',
    width: 100
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: row => {
      return h(
        'n-space',
        { size: 'small' },
        {
          default: () => [
            h(
              'n-button',
              { size: 'small', type: 'primary', quaternary: true, onClick: () => handleEdit(row) },
              { default: () => '编辑' }
            ),
            h(
              'n-button',
              { size: 'small', type: 'error', quaternary: true, onClick: () => handleDelete(row) },
              { default: () => '删除' }
            )
          ]
        }
      );
    }
  }
];

async function loadGroupTree() {
  try {
    const { data, error } = await fetchApplicationGroupTree();
    if (error) {
      message.error('加载分组失败');
      return;
    }
    groupOptions.value = buildSelectOptions(data ?? []);
  } catch {
    message.error('加载分组失败');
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

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchApplicationPage(searchParams);
    if (error) {
      message.error('加载数据失败');
      return;
    }
    tableData.value = data?.records ?? [];
    pagination.page = searchParams.pageNum;
    pagination.pageSize = searchParams.pageSize;
  } catch {
    message.error('加载数据失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  searchParams.pageNum = 1;
  loadData();
}

function handleReset() {
  searchParams.appName = '';
  searchParams.appGroup = '';
  searchParams.appType = '';
  searchParams.appShowStatus = '';
  handleSearch();
}

function handlePageChange(page: number) {
  searchParams.pageNum = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  searchParams.pageSize = pageSize;
  loadData();
}

function handleAdd() {
  isEdit.value = false;
  Object.assign(formData, {
    id: undefined,
    appName: '',
    appGroup: '',
    appType: '1',
    icon: '',
    appUrl: '',
    description: '',
    appShowStatus: '1',
    sortNo: 0
  });
  showModal.value = true;
}

function handleEdit(row: FormApplication) {
  isEdit.value = true;
  Object.assign(formData, { ...row });
  showModal.value = true;
}

async function handleDelete(row: FormApplication) {
  dialog.warning({
    title: '确认删除',
    content: `确定删除应用「${row.appName}」吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteApplication(row.id!);
        message.success('删除成功');
        loadData();
      } catch {
        message.error('删除失败');
      }
    }
  });
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();
    submitLoading.value = true;
    if (isEdit.value) {
      await updateApplication(formData as FormApplication);
      message.success('更新成功');
    } else {
      await createApplication(formData as FormApplication);
      message.success('创建成功');
    }
    showModal.value = false;
    loadData();
  } catch (e) {
    console.error(e);
  } finally {
    submitLoading.value = false;
  }
}

onMounted(() => {
  loadGroupTree();
  loadData();
});
</script>

<template>
  <div class="app-list-container">
    <NCard :bordered="false" class="search-card">
      <NForm ref="searchFormRef" :model="searchParams" label-placement="left" :show-feedback="false">
        <NGrid :cols="4" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
          <NFormItemGi span="1" label="应用名称">
            <NInput v-model:value="searchParams.appName" placeholder="请输入应用名称" clearable />
          </NFormItemGi>
          <NFormItemGi span="1" label="应用分组">
            <NTreeSelect
              v-model:value="searchParams.appGroup"
              :options="groupOptions"
              placeholder="请选择应用分组"
              clearable
              filterable
            />
          </NFormItemGi>
          <NFormItemGi span="1" label="应用类型">
            <NSelect
              v-model:value="searchParams.appType"
              :options="appTypeOptions"
              placeholder="请选择应用类型"
              clearable
            />
          </NFormItemGi>
          <NFormItemGi span="1" label="显示状态">
            <NSelect
              v-model:value="searchParams.appShowStatus"
              :options="showStatusOptions"
              placeholder="请选择显示状态"
              clearable
            />
          </NFormItemGi>
          <NFormItemGi span="4">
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
          </NFormItemGi>
        </NGrid>
      </NForm>
    </NCard>

    <NCard :bordered="false" class="table-card">
      <template #header>
        <NSpace justify="space-between">
          <NText strong>应用列表</NText>
          <NSpace>
            <NButton type="primary" size="small" @click="handleAdd">
              <template #icon>
                <NIcon aria-hidden="true"><Add /></NIcon>
              </template>
              新建应用
            </NButton>
          </NSpace>
        </NSpace>
      </template>
      <NDataTable
        v-model:checked-row-keys="checkedRows"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: FormApplication) => row.id || ''"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </NCard>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="showModal"
      preset="card"
      :title="modalTitle"
      style="width: 600px; max-width: 90vw"
      :bordered="false"
    >
      <NForm ref="formRef" :model="formData" label-placement="left" label-width="100">
        <NFormItem label="应用名称" path="appName" required>
          <NInput v-model:value="formData.appName" placeholder="请输入应用名称" />
        </NFormItem>
        <NFormItem label="应用分组" path="appGroup">
          <NTreeSelect
            v-model:value="formData.appGroup"
            :options="groupOptions"
            placeholder="请选择应用分组"
            clearable
            filterable
          />
        </NFormItem>
        <NFormItem label="应用类型" path="appType">
          <NSelect v-model:value="formData.appType" :options="appTypeOptions" placeholder="请选择应用类型" />
        </NFormItem>
        <NFormItem label="应用图标" path="icon">
          <NInput v-model:value="formData.icon" placeholder="请输入图标名称或URL" />
        </NFormItem>
        <NFormItem label="应用链接" path="appUrl">
          <NInput v-model:value="formData.appUrl" placeholder="请输入应用链接" />
        </NFormItem>
        <NFormItem label="应用描述" path="description">
          <NInput v-model:value="formData.description" type="textarea" placeholder="请输入应用描述" :rows="3" />
        </NFormItem>
        <NFormItem label="显示状态" path="appShowStatus">
          <NRadioGroup v-model:value="formData.appShowStatus">
            <NRadio value="1">显示</NRadio>
            <NRadio value="0">隐藏</NRadio>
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
.app-list-container {
  padding: 16px;
}

.search-card {
  margin-bottom: 16px;
}

.table-card {
  margin-bottom: 16px;
}
</style>
