<script setup lang="ts">
import { ref, h } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NColorPicker,
  NPopconfirm,
  NSpace,
  NTag,
  NSelect,
  NIcon,
  NEmpty,
  NSpin,
  NModal
} from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import { useLoading } from '@sa/hooks';
import { useMessage } from 'naive-ui';
import {
  fetchGetBusinessTypeList,
  fetchCreateBusinessType,
  fetchUpdateBusinessType,
  fetchDeleteBusinessType,
  type BusinessType,
  type BusinessTypeOperateParams
} from '@/service/api/app-classify';

defineOptions({
  name: 'BusinessTypePage'
});

const message = useMessage();
const { loading, startLoading, endLoading } = useLoading();

const businessTypes = ref<BusinessType[]>([]);

async function loadBusinessTypes() {
  startLoading();
  try {
    const { data, error } = await fetchGetBusinessTypeList();
    if (error) {
      message.error('获取业务类型列表失败');
      return;
    }
    businessTypes.value = data || [];
  } catch (err) {
    console.error('Failed to load business types:', err);
    message.error('获取业务类型列表失败');
  } finally {
    endLoading();
  }
}

loadBusinessTypes();

// 表单
const editingForm = ref<BusinessTypeOperateParams>({
  name: '',
  code: '',
  icon: '',
  color: '#667eea',
  sort: 0,
  status: 1,
  remark: ''
});

const isEdit = ref(false);
const editingId = ref<number | null>(null);
const showForm = ref(false);

function handleAdd() {
  isEdit.value = false;
  editingId.value = null;
  showForm.value = true;
  editingForm.value = {
    name: '',
    code: '',
    icon: '',
    color: '#667eea',
    sort: businessTypes.value.length + 1,
    status: 1,
    remark: ''
  };
}

function handleEdit(row: BusinessType) {
  isEdit.value = true;
  editingId.value = row.id;
  showForm.value = true;
  editingForm.value = {
    name: row.name,
    code: row.code,
    icon: row.icon || '',
    color: row.color || '#667eea',
    sort: row.sort,
    status: row.status,
    remark: row.remark || ''
  };
}

async function handleSave() {
  if (!editingForm.value.name || !editingForm.value.code) {
    message.warning('请填写必填项');
    return;
  }

  const exists = businessTypes.value.some(
    (item) => item.code === editingForm.value.code && item.id !== editingId.value
  );
  if (exists) {
    message.error('业务类型编码已存在');
    return;
  }

  try {
    if (isEdit.value && editingId.value) {
      const { error } = await fetchUpdateBusinessType(editingId.value, editingForm.value);
      if (error) {
        message.error('更新失败');
        return;
      }
      message.success('更新成功');
    } else {
      const { error } = await fetchCreateBusinessType(editingForm.value);
      if (error) {
        message.error('新增失败');
        return;
      }
      message.success('新增成功');
    }
    await loadBusinessTypes();
    showForm.value = false;
  } catch (err) {
    console.error('Failed to save business type:', err);
    message.error('操作失败');
  }
}

async function handleDelete(id: number) {
  const { error } = await fetchDeleteBusinessType(id);
  if (error) {
    message.error('删除失败');
    return;
  }
  message.success('删除成功');
  await loadBusinessTypes();
}

// 表格列
const columns: DataTableColumns<BusinessType> = [
  { title: '排序', key: 'sort', width: 80 },
  { title: '名称', key: 'name', width: 140, ellipsis: { tooltip: true } },
  { title: '编码', key: 'code', width: 140, ellipsis: { tooltip: true } },
  {
    title: '颜色',
    key: 'color',
    width: 80,
    render: (row) =>
      h('div', {
        style: {
          width: '20px',
          height: '20px',
          backgroundColor: row.color || '#667eea',
          borderRadius: '4px'
        }
      })
  },
  {
    title: '图标',
    key: 'icon',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row) => row.icon || '-'
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (row) =>
      h(NTag, { type: row.status === 1 ? 'success' : 'error', size: 'small' }, () => (row.status === 1 ? '启用' : '禁用'))
  },
  {
    title: '备注',
    key: 'remark',
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: (row) =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', text: true, type: 'primary', onClick: () => handleEdit(row) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => handleDelete(row.id) },
          { trigger: () => h(NButton, { size: 'small', text: true, type: 'error' }, () => '删除'), default: () => '确定删除该业务类型？' }
        )
      ])
  }
];
</script>

<template>
  <div class="business-type-page">
    <n-spin :show="loading">
      <!-- 新增/编辑弹框 -->
      <n-modal
        v-model:show="showForm"
        preset="card"
        :title="isEdit ? '编辑业务类型' : '新增业务类型'"
        :width="380"
        :mask-closable="false"
      >
        <n-form label-placement="left" label-width="80">
          <n-form-item label="名称" required>
            <n-input v-model:value="editingForm.name" placeholder="请输入业务类型名称" />
          </n-form-item>
          <n-form-item label="编码" required>
            <n-input v-model:value="editingForm.code" placeholder="请输入业务类型编码" :disabled="isEdit" />
          </n-form-item>
          <n-form-item label="颜色">
            <n-color-picker
              v-model:value="editingForm.color"
              :swatches="['#667eea', '#10b981', '#f59e0b', '#3b82f6', '#ec4899', '#ef4444']"
            />
          </n-form-item>
          <n-form-item label="排序">
            <n-input-number v-model:value="editingForm.sort" :min="0" :max="999" style="width: 100%" />
          </n-form-item>
          <n-form-item label="状态">
            <n-select
              v-model:value="editingForm.status"
              :options="[
                { label: '启用', value: 1 },
                { label: '禁用', value: 0 }
              ]"
              style="width: 100%"
            />
          </n-form-item>
          <n-form-item label="图标">
            <n-input v-model:value="editingForm.icon" placeholder="请输入图标名称，如 material-symbols:apps" />
          </n-form-item>
          <n-form-item label="备注">
            <n-input v-model:value="editingForm.remark" type="textarea" placeholder="请输入备注" :rows="2" />
          </n-form-item>
        </n-form>
        <template #footer>
          <n-space justify="end">
            <n-button @click="showForm = false">取消</n-button>
            <n-button type="primary" @click="handleSave">保存</n-button>
          </n-space>
        </template>
      </n-modal>

      <!-- 数据表格 -->
      <n-card :bordered="false">
        <template #header>
          <div class="table-header">
            <span>业务类型列表</span>
            <n-button type="primary" @click="handleAdd">
              <template #icon>
                <n-icon :component="AddOutline" aria-hidden="true" />
              </template>
              新增
            </n-button>
          </div>
        </template>

        <n-data-table :columns="columns" :data="businessTypes" :pagination="{ pageSize: 10 }" :bordered="false" :scroll-x="800" />

        <n-empty v-if="businessTypes.length === 0 && !loading" description="暂无业务类型" />
      </n-card>
    </n-spin>
  </div>
</template>

<style scoped>
.business-type-page {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.table-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}
</style>
