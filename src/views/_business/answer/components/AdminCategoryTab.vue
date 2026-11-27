<script setup lang="ts">
// 20261126-chenweihua：分类管理页签——全量列表（含停用）+ 新增/编辑弹窗 + NSwitch 启用停用 + 删除保护。
// 照 app-classify/index.vue 的表格/弹窗形态；数据出口一律走 @/service/api/answer（ID 恒 string）。
import { computed, h, reactive, ref, watch } from 'vue';
import { NButton, NPopconfirm, NSwitch } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import { useAuth } from '@/hooks/business/auth';
import type { CategoryVO } from '@/types/api/answer';
import {
  fetchAdminCategoryDelete,
  fetchAdminCategoryList,
  fetchAdminCategorySave,
  fetchAdminCategoryUpdate
} from '../demo/source';
import { demoMode } from '../demo/mode';
import { ANSWER_ADMIN_PERMS } from '../perms';

defineOptions({ name: 'AdminCategoryTab' });

const { hasAuth } = useAuth();
const canEdit = computed(() => hasAuth(ANSWER_ADMIN_PERMS.edit.code));

/* ==================== 列表 ==================== */

const loading = ref(false);
const rows = ref<CategoryVO[]>([]);

async function load() {
  loading.value = true;
  const { data, error } = await fetchAdminCategoryList();
  // 失败提示由统一 request 全局弹出，这里只展示空态，不吞错不造假数据
  rows.value = error ? [] : data;
  loading.value = false;
}

load();

/** 演示开关切换 → 立即按新数据源重载 */
watch(demoMode, load);

/** 接口返回全量分类，分页由 NDataTable 本地完成；受控分页对象照 app-classify 形态 */
const pagination = reactive({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50]
});

function onPageChange(page: number) {
  pagination.page = page;
}

function onPageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
}

/* ==================== 启用/停用（status '0' 启用 '1' 停用） ==================== */

const statusUpdatingId = ref('');

async function onToggleStatus(row: CategoryVO, enabled: boolean) {
  if (statusUpdatingId.value) return;
  statusUpdatingId.value = row.id;
  // CategoryCmd 是全量入参：name/sort 原样带上，只改 status
  const { error } = await fetchAdminCategoryUpdate(row.id, {
    name: row.name,
    sort: row.sort,
    status: enabled ? '0' : '1'
  });
  statusUpdatingId.value = '';
  if (error) return;
  row.status = enabled ? '0' : '1';
  window.$message?.success(enabled ? '分类已启用' : '分类已停用');
}

/* ==================== 删除（后端保护：分类下存在问题时拒删） ==================== */

async function onDelete(id: string) {
  const { error } = await fetchAdminCategoryDelete(id);
  // 拒删时后端 msg（如「分类下存在问题，禁止删除」）由统一 request 层原样弹出；行保持不动
  if (error) return;
  window.$message?.success('删除成功');
  await load();
}

/* ==================== 新增/编辑弹窗 ==================== */

const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule } = useFormRules();

const modalVisible = ref(false);
const saving = ref(false);
const editingRow = ref<CategoryVO | null>(null);
const model = ref({ name: '', sort: 0 });

const rules: Record<'name', App.Global.FormRule[]> = {
  name: [
    createRequiredRule('请输入分类名称'),
    { max: 50, message: '分类名称不能超过 50 字', trigger: ['input', 'blur'] }
  ]
};

const modalTitle = computed(() => (editingRow.value ? '编辑分类' : '新增分类'));

function openAdd() {
  editingRow.value = null;
  model.value = { name: '', sort: 0 };
  modalVisible.value = true;
  restoreValidation();
}

function openEdit(row: CategoryVO) {
  editingRow.value = row;
  model.value = { name: row.name, sort: row.sort };
  modalVisible.value = true;
  restoreValidation();
}

async function onSubmit() {
  await validate();
  const name = model.value.name.trim();
  if (!name) {
    window.$message?.warning('请输入分类名称');
    return;
  }
  saving.value = true;
  const editing = editingRow.value;
  // 编辑保留原 status（启用停用走行内开关），新增不传 status 由后端落默认启用
  const { error } = editing
    ? await fetchAdminCategoryUpdate(editing.id, { name, sort: model.value.sort, status: editing.status })
    : await fetchAdminCategorySave({ name, sort: model.value.sort });
  saving.value = false;
  if (error) return;
  window.$message?.success(editing ? '修改成功' : '新增成功');
  modalVisible.value = false;
  await load();
}

/* ==================== 表格列 ==================== */

const columns = computed<DataTableColumns<CategoryVO>>(() => [
  { title: '分类名称', key: 'name', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '排序', key: 'sort', width: 90, align: 'center' },
  {
    title: '状态',
    key: 'status',
    width: 120,
    align: 'center',
    render: row =>
      h(NSwitch, {
        size: 'small',
        value: row.status === '0',
        loading: statusUpdatingId.value === row.id,
        disabled: !canEdit.value || Boolean(statusUpdatingId.value),
        onUpdateValue: (enabled: boolean) => onToggleStatus(row, enabled)
      })
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    align: 'center',
    render: row => {
      if (!canEdit.value) return '--';
      return h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' } }, [
        h(NButton, { text: true, type: 'primary', focusable: false, onClick: () => openEdit(row) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => onDelete(row.id) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', focusable: false }, () => '删除'),
            default: () => '确认删除该分类？分类下存在问题时后端将拒绝删除。'
          }
        )
      ]);
    }
  }
]);
</script>

<template>
  <div class="category-tab">
    <div class="toolbar">
      <NButton v-auth="ANSWER_ADMIN_PERMS.edit.code" size="small" type="primary" @click="openAdd">新增分类</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </div>

    <!-- 全量列表（接口不分页），分页由 NDataTable 本地完成，不加 remote -->
    <NDataTable
      :columns="columns"
      :data="rows"
      :loading="loading"
      :pagination="pagination"
      :row-key="(row: CategoryVO) => row.id"
      size="small"
      class="tab-table"
      @update:page="onPageChange"
      @update:page-size="onPageSizeChange"
    />

    <!-- 新增/编辑弹窗：name 必填 ≤50 + sort NInputNumber -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="modalTitle"
      class="max-w-90% w-460px"
      :bordered="false"
      :mask-closable="false"
    >
      <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" label-width="80">
        <NFormItem label="分类名称" path="name">
          <NInput v-model:value="model.name" placeholder="请输入分类名称" :maxlength="50" show-count clearable />
        </NFormItem>
        <NFormItem label="排序" path="sort">
          <NInputNumber v-model:value="model.sort" :min="0" :max="9999" :precision="0" class="w-full" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="onSubmit">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.tab-table {
  min-height: 240px;
}
</style>
