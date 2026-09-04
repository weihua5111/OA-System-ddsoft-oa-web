<template>
  <div class="page-config-container">
    <n-card :bordered="false" class="search-card">
      <n-form ref="searchFormRef" :model="searchParams" label-placement="left" :show-feedback="false">
        <n-grid :cols="4" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
          <n-form-item-gi span="1" label="页面编码">
            <n-input v-model:value="searchParams.pageCode" placeholder="请输入页面编码" clearable />
          </n-form-item-gi>
          <n-form-item-gi span="1" label="页面名称">
            <n-input v-model:value="searchParams.pageName" placeholder="请输入页面名称" clearable />
          </n-form-item-gi>
          <n-form-item-gi span="1" label="配置类型">
            <n-select v-model:value="searchParams.configType" :options="configTypeOptions" placeholder="请选择配置类型" clearable />
          </n-form-item-gi>
          <n-form-item-gi span="4">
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
          </n-form-item-gi>
        </n-grid>
      </n-form>
    </n-card>

    <n-card :bordered="false" class="table-card">
      <template #header>
        <n-space justify="space-between">
          <n-text strong>页面配置列表</n-text>
          <n-space>
            <n-button type="primary" size="small" @click="handleAdd">
              <template #icon>
                <n-icon aria-hidden="true"><add /></n-icon>
              </template>
              新建配置
            </n-button>
            <n-button size="small" @click="handleOpenEditor">
              <template #icon>
                <n-icon aria-hidden="true"><color-palette /></n-icon>
              </template>
              可视化编辑
            </n-button>
          </n-space>
        </n-space>
      </template>
      <n-data-table
        v-model:checked-row-keys="checkedRows"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: PageConfig) => row.id"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </n-card>

    <!-- 新建/编辑弹窗 -->
    <n-modal v-model:show="showModal" preset="card" :title="modalTitle" style="width: 600px; max-width: 90vw" :bordered="false">
      <n-form ref="formRef" :model="formData" label-placement="left" label-width="100">
        <n-form-item label="页面编码" path="pageCode" required>
          <n-input v-model:value="formData.pageCode" placeholder="请输入页面编码" />
        </n-form-item>
        <n-form-item label="页面名称" path="pageName">
          <n-input v-model:value="formData.pageName" placeholder="请输入页面名称" />
        </n-form-item>
        <n-form-item label="配置类型" path="configType">
          <n-select v-model:value="formData.configType" :options="configTypeOptions" placeholder="请选择配置类型" />
        </n-form-item>
        <n-form-item label="配置描述" path="configDesc">
          <n-input v-model:value="formData.configDesc" type="textarea" placeholder="请输入配置描述" :rows="3" />
        </n-form-item>
        <n-form-item label="备注" path="remark">
          <n-input v-model:value="formData.remark" type="textarea" placeholder="请输入备注" :rows="2" />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button @click="showModal = false">取消</n-button>
          <n-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 可视化编辑器 -->
    <n-modal
      v-model:show="showEditor"
      preset="card"
      title="页面可视化编辑器"
      style="width: 95vw; height: 85vh; max-width: 1600px"
      :bordered="false"
    >
      <page-editor ref="pageEditorRef" :page-code="currentPageCode" />
    </n-modal>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, h } from 'vue';
import { useMessage, useDialog, NIcon } from 'naive-ui';
import type { FormInstance, DataTableColumns } from 'naive-ui';


import {
  fetchPageConfigPage,
  fetchPageConfigDetail,
  createPageConfig,
  updatePageConfig,
  deletePageConfig,
  deletePageConfigBatch
} from '@/service/api/onlineform/page-config';
import type { PageConfig } from '@/service/api/onlineform/page-config-types';

const message = useMessage();
const dialog = useDialog();

const loading = ref(false);
const submitLoading = ref(false);
const showModal = ref(false);
const showEditor = ref(false);
const isEdit = ref(false);
const checkedRows = ref<string[]>([]);
const searchFormRef = ref<FormInstance>();
const formRef = ref<FormInstance>();
const pageEditorRef = ref();

const currentPageCode = ref('');

const searchParams = reactive({
  pageCode: '',
  pageName: '',
  configType: '',
  pageNum: 1,
  pageSize: 10
});

const formData = reactive<Partial<PageConfig>>({
  pageCode: '',
  pageName: '',
  configType: 'component',
  configDesc: '',
  remark: ''
});

const tableData = ref<PageConfig[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => { pagination.page = page; },
  onUpdatePageSize: (pageSize: number) => { pagination.pageSize = pageSize; pagination.page = 1; }
});

const configTypeOptions = [
  { label: '布局', value: 'layout' },
  { label: '组件', value: 'component' }
];

const modalTitle = computed(() => isEdit.value ? '编辑配置' : '新建配置');

const columns: DataTableColumns<PageConfig> = [
  { type: 'selection' },
  {
    title: '页面编码',
    key: 'pageCode',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '页面名称',
    key: 'pageName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '配置类型',
    key: 'configType',
    width: 100,
    render: (row) => {
      const typeMap: Record<string, string> = { 'layout': '布局', 'component': '组件' };
      return typeMap[row.configType || ''] || '-';
    }
  },
  {
    title: '配置描述',
    key: 'configDesc',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '创建者',
    key: 'createBy',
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
    width: 200,
    fixed: 'right',
    render: (row) => {
      return h('n-space', { size: 'small' }, {
        default: () => [
          h(
            'n-button',
            { size: 'small', type: 'primary', quaternary: true, onClick: () => handleEdit(row) },
            { default: () => '编辑' }
          ),
          h(
            'n-button',
            { size: 'small', type: 'info', quaternary: true, onClick: () => handleOpenEditorWith(row) },
            { default: () => '编辑页面' }
          ),
          h(
            'n-button',
            { size: 'small', type: 'error', quaternary: true, onClick: () => handleDelete(row) },
            { default: () => '删除' }
          )
        ]
      });
    }
  }
];

async function loadData() {
  loading.value = true;
  try {
    const res = await fetchPageConfigPage(searchParams);
    tableData.value = res.records || [];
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
  searchParams.pageCode = '';
  searchParams.pageName = '';
  searchParams.configType = '';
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
    pageCode: '',
    pageName: '',
    configType: 'component',
    configDesc: '',
    remark: ''
  });
  showModal.value = true;
}

async function handleEdit(row: PageConfig) {
  isEdit.value = true;
  try {
    const detail = await fetchPageConfigDetail(row.id!);
    Object.assign(formData, { ...detail });
    showModal.value = true;
  } catch {
    message.error('加载详情失败');
  }
}

function handleOpenEditor() {
  currentPageCode.value = '';
  showEditor.value = true;
}

function handleOpenEditorWith(row: PageConfig) {
  currentPageCode.value = row.pageCode || '';
  showEditor.value = true;
}

async function handleDelete(row: PageConfig) {
  dialog.warning({
    title: '确认删除',
    content: `确定删除配置「${row.pageName || row.pageCode}」吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deletePageConfig(row.id!);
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
      await updatePageConfig(formData as PageConfig);
      message.success('更新成功');
    } else {
      await createPageConfig(formData as PageConfig);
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
  loadData();
});
</script>

<style scoped>
.page-config-container {
  padding: 16px;
}

.search-card {
  margin-bottom: 16px;
}

.table-card {
  margin-bottom: 16px;
}
</style>
