<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NSwitch,
  NTable,
  NTag
} from 'naive-ui';
import type { DataTableColumns, FormInst } from 'naive-ui';
import { AddOutline, SearchOutline, TrashOutline } from '@vicons/ionicons5';
import { fetchLineTableConfig, fetchLineTableList } from '@/service/api/market';
import { getLocale } from '@/utils/format';

interface FieldConfig {
  name: string;
  type: string;
  length: number;
  required: boolean;
  defaultValue: string;
}

interface LineTable {
  id: number;
  name: string;
  description: string;
  status: boolean;
  createTime: string;
  fields: FieldConfig[];
}

const searchKey = ref('');
const statusFilter = ref<number | null>(null);
const loading = ref(false);
const tableList = ref<LineTable[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
});

const modalVisible = ref(false);
const detailVisible = ref(false);
const modalTitle = ref('新建行表');
const currentRow = ref<LineTable | null>(null);
const formRef = ref<FormInst | null>(null);

const formData = reactive({
  id: 0,
  name: '',
  description: '',
  status: true,
  fields: [] as FieldConfig[]
});

const statusOptions = [
  { label: '启用', value: 1 },
  { label: '禁用', value: 0 }
];

const fieldTypeOptions = [
  { label: '字符串', value: 'varchar' },
  { label: '整数', value: 'int' },
  { label: '浮点数', value: 'decimal' },
  { label: '布尔', value: 'boolean' },
  { label: '日期', value: 'date' },
  { label: '日期时间', value: 'datetime' },
  { label: '文本', value: 'text' },
  { label: 'JSON', value: 'json' }
];

const formRules = {
  name: { required: true, message: '请输入行表名称', trigger: 'blur' },
  fields: {
    type: 'array',
    required: true,
    message: '请至少添加一个字段',
    trigger: 'change',
    validator: () => formData.fields.length > 0
  }
};

const columns: DataTableColumns<LineTable> = [
  { title: '行表名称', key: 'name', width: 200 },
  { title: '描述', key: 'description', ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(
        NTag,
        { type: row.status ? 'success' : 'default', size: 'small' },
        { default: () => (row.status ? '启用' : '禁用') }
      )
  },
  { title: '字段数', key: 'fieldCount', width: 90, render: row => row.fields?.length || 0 },
  { title: '创建时间', key: 'createTime', width: 180 },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', quaternary: true, type: 'info', onClick: () => showDetail(row) },
              { default: () => '详情' }
            ),
            h(
              NButton,
              { size: 'small', quaternary: true, onClick: () => openModal('edit', row) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              {
                size: 'small',
                quaternary: true,
                type: row.status ? 'warning' : 'success',
                onClick: () => toggleStatus(row)
              },
              { default: () => (row.status ? '禁用' : '启用') }
            )
          ]
        }
      )
  }
];

const addField = () => {
  formData.fields.push({
    name: '',
    type: 'varchar',
    length: 50,
    required: false,
    defaultValue: ''
  });
};

const removeField = (index: number) => {
  formData.fields.splice(index, 1);
};

const openModal = (type: 'add' | 'edit', row?: LineTable) => {
  if (type === 'add') {
    modalTitle.value = '新建行表';
    Object.assign(formData, { id: 0, name: '', description: '', status: true, fields: [] });
  } else {
    modalTitle.value = '编辑行表';
    Object.assign(formData, {
      id: row?.id,
      name: row?.name,
      description: row?.description,
      status: row?.status,
      fields: [...(row?.fields || [])]
    });
  }
  modalVisible.value = true;
};

const showDetail = (row: LineTable) => {
  currentRow.value = row;
  detailVisible.value = true;
};

const handleSubmit = () => {
  formRef.value?.validate(errors => {
    if (errors) return;

    if (formData.fields.length === 0) {
      window.$message.warning('请至少添加一个字段');
      return;
    }

    // 检查字段配置
    const invalidField = formData.fields.find(f => !f.name);
    if (invalidField) {
      window.$message.warning('请完善字段配置，字段名不能为空');
      return;
    }

    if (formData.id) {
      // 编辑
      const index = tableList.value.findIndex(t => t.id === formData.id);
      if (index > -1) {
        tableList.value[index] = { ...formData };
      }
      window.$message.success('更新成功');
    } else {
      // 新增
      tableList.value.unshift({
        id: Date.now(),
        ...formData,
        createTime: new Date().toLocaleString(getLocale())
      });
      pagination.total++;
      window.$message.success('创建成功');
    }

    modalVisible.value = false;
  });
};

const toggleStatus = (row: LineTable) => {
  row.status = !row.status;
  window.$message.success(row.status ? '已启用' : '已禁用');
};

const handleSearch = () => {
  pagination.page = 1;
  loadData();
};

const handleReset = () => {
  searchKey.value = '';
  statusFilter.value = null;
  handleSearch();
};

const handlePageChange = (page: number) => {
  pagination.page = page;
  loadData();
};

const handlePageSizeChange = (pageSize: number) => {
  pagination.pageSize = pageSize;
  loadData();
};

const loadData = async () => {
  loading.value = true;
  try {
    const res = await fetchLineTableList({
      keyword: searchKey.value,
      status: statusFilter.value,
      page: pagination.page,
      pageSize: pagination.pageSize
    });
    tableList.value = res.data?.list || mockData;
    pagination.total = res.data?.total || mockData.length;
  } catch (error) {
    tableList.value = mockData;
    pagination.total = mockData.length;
  } finally {
    loading.value = false;
  }
};

// 模拟数据
const mockData: LineTable[] = [
  {
    id: 1,
    name: '客户信息表',
    description: '存储客户基本信息，包含联系方式、公司信息等',
    status: true,
    createTime: '2024-01-15 10:30:00',
    fields: [
      { name: 'customer_name', type: 'varchar', length: 100, required: true, defaultValue: '' },
      { name: 'phone', type: 'varchar', length: 20, required: false, defaultValue: '' },
      { name: 'email', type: 'varchar', length: 100, required: false, defaultValue: '' },
      { name: 'company', type: 'varchar', length: 200, required: false, defaultValue: '' }
    ]
  },
  {
    id: 2,
    name: '订单明细表',
    description: '记录客户订单详细信息',
    status: true,
    createTime: '2024-01-20 14:20:00',
    fields: [
      { name: 'order_id', type: 'varchar', length: 50, required: true, defaultValue: '' },
      { name: 'product_name', type: 'varchar', length: 200, required: true, defaultValue: '' },
      { name: 'quantity', type: 'int', length: 10, required: true, defaultValue: '1' },
      { name: 'price', type: 'decimal', length: 10, required: true, defaultValue: '0' }
    ]
  },
  {
    id: 3,
    name: '日志记录表',
    description: '系统操作日志记录',
    status: false,
    createTime: '2024-02-01 09:15:00',
    fields: [
      { name: 'log_time', type: 'datetime', length: 0, required: true, defaultValue: '' },
      { name: 'operator', type: 'varchar', length: 50, required: true, defaultValue: '' },
      { name: 'action', type: 'varchar', length: 100, required: true, defaultValue: '' },
      { name: 'detail', type: 'text', length: 0, required: false, defaultValue: '' }
    ]
  }
];

onMounted(async () => {
  loadData();

  try {
    const config = await fetchLineTableConfig();
    console.log('Line table config:', config);
  } catch (error) {
    console.error('Failed to fetch line table config:', error);
  }
});
</script>

<template>
  <div class="linetable-container">
    <!-- 标题栏 -->
    <div class="page-header">
      <div class="header-left">
        <h2 class="page-title">行表管理</h2>
        <span class="page-desc">管理系统数据表结构配置</span>
      </div>
      <NButton type="primary" @click="openModal('add')">
        <template #icon>
          <NIcon aria-hidden="true">
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </NIcon>
        </template>
        新建行表
      </NButton>
    </div>

    <!-- 搜索栏 -->
    <NCard class="search-card" :bordered="false">
      <NSpace align="center">
        <NInput
          v-model:value="searchKey"
          placeholder="搜索行表名称"
          clearable
          style="width: 280px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true">
              <NIcon aria-hidden="true"><SearchOutline /></NIcon>
            </NIcon>
          </template>
        </NInput>
        <NSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          placeholder="状态筛选"
          style="width: 140px"
          clearable
        />
        <NButton @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
    </NCard>

    <!-- 数据表格 -->
    <NCard class="table-card" :bordered="false">
      <NDataTable
        :columns="columns"
        :data="tableList"
        :loading="loading"
        :bordered="false"
        :row-key="(row: LineTable) => row.id"
      />

      <div class="pagination-wrapper">
        <NPagination
          v-model:page="pagination.page"
          :page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="pagination.total"
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>

    <!-- 新建/编辑弹窗 -->
    <NModal v-model:show="modalVisible" preset="card" :title="modalTitle" style="width: 700px" :bordered="false">
      <NForm ref="formRef" :model="formData" :rules="formRules" label-placement="left" label-width="100">
        <NFormItem label="行表名称" path="name">
          <NInput v-model:value="formData.name" placeholder="请输入行表名称" />
        </NFormItem>
        <NFormItem label="行表描述" path="description">
          <NInput v-model:value="formData.description" type="textarea" placeholder="请输入行表描述" :rows="2" />
        </NFormItem>
        <NFormItem label="字段配置" path="fields">
          <template #label>
            <span>
              字段配置
              <span class="required">*</span>
            </span>
          </template>

          <div class="field-config">
            <div class="field-header">
              <span class="field-col">字段名</span>
              <span class="field-col">类型</span>
              <span class="field-col">长度</span>
              <span class="field-col">必填</span>
              <span class="field-col">默认值</span>
              <span class="field-col action">操作</span>
            </div>

            <div v-for="(field, index) in formData.fields" :key="index" class="field-row">
              <div class="field-col">
                <NInput v-model:value="field.name" placeholder="字段名" size="small" />
              </div>
              <div class="field-col">
                <NSelect v-model:value="field.type" :options="fieldTypeOptions" size="small" style="width: 100%" />
              </div>
              <div class="field-col">
                <NInputNumber v-model:value="field.length" :min="1" :max="255" size="small" style="width: 100%" />
              </div>
              <div class="field-col">
                <NSwitch v-model:value="field.required" size="small" />
              </div>
              <div class="field-col">
                <NInput v-model:value="field.defaultValue" placeholder="默认值" size="small" />
              </div>
              <div class="field-col action">
                <NButton size="small" quaternary type="error" @click="removeField(index)">
                  <template #icon>
                    <NIcon aria-hidden="true">
                      <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                    </NIcon>
                  </template>
                </NButton>
              </div>
            </div>

            <NButton size="small" dashed @click="addField">
              <template #icon>
                <NIcon aria-hidden="true">
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </NIcon>
              </template>
              添加字段
            </NButton>
          </div>
        </NFormItem>
      </NForm>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" @click="handleSubmit">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 详情弹窗 -->
    <NModal v-model:show="detailVisible" preset="card" title="行表详情" style="width: 600px" :bordered="false">
      <NDescriptions :column="1" bordered label-placement="left">
        <NDescriptionsItem label="行表名称">{{ currentRow?.name }}</NDescriptionsItem>
        <NDescriptionsItem label="行表描述">{{ currentRow?.description || '无' }}</NDescriptionsItem>
        <NDescriptionsItem label="状态">
          <NTag :type="currentRow?.status ? 'success' : 'default'" size="small">
            {{ currentRow?.status ? '启用' : '禁用' }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="创建时间">{{ currentRow?.createTime }}</NDescriptionsItem>
      </NDescriptions>

      <NDivider>字段列表</NDivider>

      <NTable :bordered="false" size="small">
        <thead>
          <tr>
            <th>字段名</th>
            <th>类型</th>
            <th>长度</th>
            <th>必填</th>
            <th>默认值</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(field, index) in currentRow?.fields" :key="index">
            <td>{{ field.name }}</td>
            <td>{{ field.type }}</td>
            <td>{{ field.length }}</td>
            <td>{{ field.required ? '是' : '否' }}</td>
            <td>{{ field.defaultValue || '-' }}</td>
          </tr>
        </tbody>
      </NTable>
    </NModal>
  </div>
</template>

<style scoped>
.linetable-container {
  padding: 20px;
  border-radius: 12px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.header-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #333;
}

.page-desc {
  font-size: 14px;
  color: #999;
}

.search-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.table-card {
  border-radius: 12px;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.field-config {
  background: var(--hover-bg-color);
  border-radius: 8px;
  padding: 12px;
}

.field-header {
  display: flex;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid #e8ecf0;
  margin-bottom: 8px;
  font-weight: 500;
  font-size: 13px;
  color: #666;
}

.field-header .field-col {
  flex: 1;
}

.field-header .action {
  flex: 0 0 60px;
  text-align: center;
}

.field-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
}

.field-row .field-col {
  flex: 1;
}

.field-row .action {
  flex: 0 0 40px;
  display: flex;
  justify-content: center;
}

.required {
  color: #f00;
}

:deep(.n-card) {
  border-radius: 12px;
}
</style>
