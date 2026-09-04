<template>
  <div class="component-template-container">
    <n-card :bordered="false" class="search-card">
      <n-form ref="searchFormRef" :model="searchParams" label-placement="left" :show-feedback="false">
        <n-grid :cols="4" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
          <n-form-item-gi span="1" label="组件编码">
            <n-input v-model:value="searchParams.componentCode" placeholder="请输入组件编码" clearable />
          </n-form-item-gi>
          <n-form-item-gi span="1" label="组件名称">
            <n-input v-model:value="searchParams.componentName" placeholder="请输入组件名称" clearable />
          </n-form-item-gi>
          <n-form-item-gi span="1" label="分类">
            <n-select v-model:value="searchParams.category" :options="categoryOptions" placeholder="请选择分类" clearable />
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
          <n-text strong>组件模板列表</n-text>
          <n-button type="primary" size="small" @click="handleAdd">
            <template #icon>
              <n-icon aria-hidden="true"><add /></n-icon>
            </template>
            新建模板
          </n-button>
        </n-space>
      </template>
      <n-data-table
        v-model:checked-row-keys="checkedRows"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: PageComponentTemplate) => row.id"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </n-card>

    <!-- 新建/编辑弹窗 -->
    <n-modal v-model:show="showModal" preset="card" :title="modalTitle" style="width: 600px; max-width: 90vw" :bordered="false">
      <n-form ref="formRef" :model="formData" label-placement="left" label-width="100">
        <n-form-item label="组件编码" path="componentCode" required>
          <n-input v-model:value="formData.componentCode" placeholder="请输入组件编码" />
        </n-form-item>
        <n-form-item label="组件名称" path="componentName">
          <n-input v-model:value="formData.componentName" placeholder="请输入组件名称" />
        </n-form-item>
        <n-form-item label="组件类型" path="componentType">
          <n-input v-model:value="formData.componentType" placeholder="请输入组件类型" />
        </n-form-item>
        <n-form-item label="分类" path="category">
          <n-select v-model:value="formData.category" :options="categoryOptions" placeholder="请选择分类" />
        </n-form-item>
        <n-form-item label="图标" path="icon">
          <n-input v-model:value="formData.icon" placeholder="请输入图标名称" />
        </n-form-item>
        <n-form-item label="默认配置" path="defaultConfig">
          <n-input v-model:value="formData.defaultConfig" type="textarea" placeholder="请输入默认配置JSON" :rows="5" />
        </n-form-item>
        <n-form-item label="属性Schema" path="propsSchema">
          <n-input v-model:value="formData.propsSchema" type="textarea" placeholder="请输入属性Schema定义" :rows="3" />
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
import { ref, reactive, onMounted, h, computed } from 'vue';
import { useMessage } from 'naive-ui';
import type { DataTableColumns, FormInstance } from 'naive-ui';


import {
  
  fetchComponentTemplateDetail,
  createComponentTemplate,
  updateComponentTemplate,
  deleteComponentTemplate
} from '@/service/api/onlineform/page-config';
import type { PageComponentTemplate } from '@/service/api/onlineform/page-config-types';

const message = useMessage();

const loading = ref(false);
const submitLoading = ref(false);
const showModal = ref(false);
const isEdit = ref(false);
const checkedRows = ref<string[]>([]);
const searchFormRef = ref<FormInstance>();
const formRef = ref<FormInstance>();

const searchParams = reactive({
  componentCode: '',
  componentName: '',
  category: '',
  pageNum: 1,
  pageSize: 10
});

const formData = reactive<Partial<PageComponentTemplate>>({
  componentCode: '',
  componentName: '',
  componentType: '',
  category: '',
  icon: '',
  defaultConfig: '',
  propsSchema: ''
});

const tableData = ref<PageComponentTemplate[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => { pagination.page = page; },
  onUpdatePageSize: (pageSize: number) => { pagination.pageSize = pageSize; pagination.page = 1; }
});

const categoryOptions = [
  { label: '布局组件', value: 'layout' },
  { label: '内容组件', value: 'content' },
  { label: '图表组件', value: 'chart' },
  { label: '功能组件', value: 'func' },
  { label: '其他组件', value: 'other' }
];

const modalTitle = computed(() => isEdit.value ? '编辑模板' : '新建模板');

const columns: DataTableColumns<PageComponentTemplate> = [
  { type: 'selection' },
  {
    title: '组件编码',
    key: 'componentCode',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '组件名称',
    key: 'componentName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '组件类型',
    key: 'componentType',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '分类',
    key: 'category',
    width: 100,
    render: (row) => {
      const categoryMap: Record<string, string> = {
        'layout': '布局',
        'content': '内容',
        'chart': '图表',
        'func': '功能',
        'other': '其他'
      };
      return categoryMap[row.category || ''] || '-';
    }
  },
  {
    title: '图标',
    key: 'icon',
    width: 100
  },
  {
    title: '排序号',
    key: 'sortNo',
    width: 80
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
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
    const res = await fetchComponentTemplatePage(searchParams);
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
  searchParams.componentCode = '';
  searchParams.componentName = '';
  searchParams.category = '';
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
    componentCode: '',
    componentName: '',
    componentType: '',
    category: 'content',
    icon: '',
    defaultConfig: '{}',
    propsSchema: ''
  });
  showModal.value = true;
}

async function handleEdit(row: PageComponentTemplate) {
  isEdit.value = true;
  try {
    const detail = await fetchComponentTemplateDetail(row.id!);
    Object.assign(formData, { ...detail });
    showModal.value = true;
  } catch {
    message.error('加载详情失败');
  }
}

async function handleDelete(row: PageComponentTemplate) {
  try {
    await deleteComponentTemplate(row.id!);
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();
    submitLoading.value = true;
    if (isEdit.value) {
      await updateComponentTemplate(formData as PageComponentTemplate);
      message.success('更新成功');
    } else {
      await createComponentTemplate(formData as PageComponentTemplate);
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
.component-template-container {
  padding: 16px;
}

.search-card {
  margin-bottom: 16px;
}

.table-card {
  margin-bottom: 16px;
}
</style>
