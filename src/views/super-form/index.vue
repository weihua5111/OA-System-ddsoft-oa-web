<script setup lang="ts">
import { h, onActivated, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEllipsis,
  NForm,
  NFormItem,
  NInput,
  NPopconfirm,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchAvueConfigOptions,
  fetchCreateSuperForm,
  fetchDeleteSuperForm,
  fetchFormDesignOptions,
  fetchFormFields,
  fetchSuperFormDetail,
  fetchSuperFormPage,
  fetchUpdateSuperForm
} from '@/service/api/superForm';
import type { AvueConfigOption, FormDesignOption, FormFieldOption, SuperFormConfig } from '@/types/api/super-form';

defineOptions({ name: 'SuperFormConfig' });

const message = useMessage();

// ===================== 列表数据 =====================
const loading = ref(false);
const tableData = ref<SuperFormConfig[]>([]);
const total = ref(0);
const hasError = ref(false);
const errorMsg = ref('');
const pageNum = ref(1);
const pageSize = ref(10);
const searchName = ref('');

let isLoadingLocked = false;

async function loadData() {
  if (isLoadingLocked) return;
  isLoadingLocked = true;
  loading.value = true;
  hasError.value = false;
  errorMsg.value = '';

  const safetyTimer = window.setTimeout(() => {
    if (loading.value) {
      loading.value = false;
      hasError.value = true;
      errorMsg.value = '请求超时，请点击刷新重试';
    }
  }, 10000);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const result = await fetchSuperFormPage({
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      configName: searchName.value || undefined
    });

    clearTimeout(timeoutId);
    clearTimeout(safetyTimer);

    if (result.error) {
      hasError.value = true;
      errorMsg.value = result.error.message || '查询失败';
      message.error(errorMsg.value);
      return;
    }

    const payload = result.data;
    tableData.value = Array.isArray(payload?.rows) ? payload.rows : [];
    total.value = payload?.total ?? 0;
  } catch (e: any) {
    clearTimeout(timeoutId);
    clearTimeout(safetyTimer);
    if (e?.name === 'AbortError') {
      hasError.value = true;
      errorMsg.value = '请求超时，请点击刷新重试';
    } else {
      hasError.value = true;
      errorMsg.value = e?.message || '请求异常';
    }
  } finally {
    loading.value = false;
    isLoadingLocked = false;
  }
}

function handleSearch() {
  pageNum.value = 1;
  isLoadingLocked = false;
  loadData();
}
function handlePageChange(page: number) {
  pageNum.value = page;
  isLoadingLocked = false;
  loadData();
}
function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  isLoadingLocked = false;
  loadData();
}

// ===================== 下拉数据源 =====================
const formOptions = ref<{ label: string; value: number }[]>([]);
const formMap = ref<Record<string, string>>({});
const tableOptions = ref<{ label: string; value: string }[]>([]);
const tableMap = ref<Record<string, string>>({});
const fieldOptions = ref<{ label: string; value: string }[]>([]);
const fieldMap = ref<Record<string, string>>({});

// 绑定业务：固定枚举（前端静态下拉，落库业务类型编码）
const businessOptions = [
  { label: '任务', value: 'task' },
  { label: '日程', value: 'schedule' },
  { label: '目标', value: 'goal' },
  { label: '信息文章', value: 'info' }
];
const businessMap: Record<string, string> = {
  task: '任务',
  schedule: '日程',
  goal: '目标',
  info: '信息文章'
};

async function loadSelectSources() {
  const [formRes, tableRes] = await Promise.all([fetchFormDesignOptions(), fetchAvueConfigOptions()]);
  if (!formRes.error && Array.isArray(formRes.data)) {
    formOptions.value = formRes.data.map((item: FormDesignOption) => ({
      label: item.formName || String(item.formId),
      value: Number(item.formId)
    }));
    formMap.value = {};
    formRes.data.forEach((item: FormDesignOption) => {
      formMap.value[String(item.formId)] = item.formName || String(item.formId);
    });
  }
  if (!tableRes.error && Array.isArray(tableRes.data?.rows)) {
    tableOptions.value = tableRes.data.rows.map((item: AvueConfigOption) => ({
      label: item.configName || String(item.id),
      value: String(item.id)
    }));
    tableMap.value = {};
    tableRes.data.rows.forEach((item: AvueConfigOption) => {
      tableMap.value[String(item.id)] = item.configName || String(item.id);
    });
  }
}

async function loadFields(formId: number | null) {
  fieldOptions.value = [];
  fieldMap.value = {};
  if (formId === null || formId === undefined) return;
  const res = await fetchFormFields(formId);
  if (!res.error && Array.isArray(res.data)) {
    fieldOptions.value = res.data.map((item: FormFieldOption) => ({
      label: item.fieldName || item.fieldId || String(item.fieldId),
      value: item.fieldName || item.fieldId || ''
    }));
    fieldMap.value = {};
    res.data.forEach((item: FormFieldOption) => {
      const key = item.fieldName || item.fieldId || '';
      fieldMap.value[key] = item.fieldName || item.fieldId || key;
    });
  }
}

// ===================== 抽屉：新增 / 编辑 =====================
const drawerVisible = ref(false);
const drawerLoading = ref(false);
const isEdit = ref(false);
const formModel = ref({
  id: '',
  configName: '',
  mainFormId: null as number | null,
  titleField: null as string | null,
  collapseField: [] as string[],
  tableId: [] as string[],
  bindBusiness: [] as string[],
  status: '0'
});

function resetForm() {
  formModel.value = {
    id: '',
    configName: '',
    mainFormId: null,
    titleField: null,
    collapseField: [],
    tableId: [],
    bindBusiness: [],
    status: '0'
  };
  fieldOptions.value = [];
  fieldMap.value = {};
}

function handleAdd() {
  isEdit.value = false;
  resetForm();
  drawerVisible.value = true;
}

async function handleEdit(row: SuperFormConfig) {
  isEdit.value = true;
  resetForm();
  const detailRes = await fetchSuperFormDetail(row.id as string);
  const data = detailRes.error ? row : detailRes.data;
  formModel.value = {
    id: data.id ?? '',
    configName: data.configName ?? '',
    mainFormId: data.mainFormId !== null && data.mainFormId !== undefined ? Number(data.mainFormId) : null,
    titleField: data.titleField ?? null,
    collapseField: String(data.collapseField ?? '')
      .split(',')
      .filter(Boolean),
    tableId: String(data.tableId ?? '')
      .split(',')
      .filter(Boolean),
    bindBusiness: String(data.bindBusiness ?? '')
      .split(',')
      .filter(Boolean),
    status: data.status ?? '0'
  };
  await loadFields(data.mainFormId ?? null);
  drawerVisible.value = true;
}

// 主表表单变更：联动重置并重新拉取字段下拉
async function handleMainFormChange(formId: number | null) {
  formModel.value.titleField = null;
  formModel.value.collapseField = [];
  await loadFields(formId);
}

async function handleSubmit() {
  if (!formModel.value.configName.trim()) {
    message.warning('请输入配置名称');
    return;
  }
  if (formModel.value.mainFormId === null) {
    message.warning('请选择主表表单');
    return;
  }
  if (formModel.value.tableId.length === 0) {
    message.warning('请选择表格');
    return;
  }
  drawerLoading.value = true;
  try {
    const payload = {
      configName: formModel.value.configName.trim(),
      mainFormId: formModel.value.mainFormId,
      titleField: formModel.value.titleField,
      collapseField: formModel.value.collapseField.join(','),
      tableId: formModel.value.tableId.join(','),
      bindBusiness: formModel.value.bindBusiness.join(','),
      status: formModel.value.status
    };
    const res = isEdit.value
      ? await fetchUpdateSuperForm({ ...payload, id: formModel.value.id })
      : await fetchCreateSuperForm(payload);
    if (res.error) {
      message.error(res.error.message || (isEdit.value ? '保存失败' : '新增失败'));
      return;
    }
    message.success(isEdit.value ? '保存成功' : '新增成功');
    drawerVisible.value = false;
    isLoadingLocked = false;
    await loadData();
  } finally {
    drawerLoading.value = false;
  }
}

// ===================== 删除 =====================
const deletingIds = ref<Set<string>>(new Set());
async function handleDelete(row: SuperFormConfig) {
  if (deletingIds.value.has(row.id as string)) return;
  deletingIds.value.add(row.id as string);
  try {
    const res = await fetchDeleteSuperForm([row.id as string]);
    if (res.error) {
      message.error(res.error.message || '删除失败');
      return;
    }
    message.success('删除成功');
    tableData.value = [];
    total.value = 0;
    isLoadingLocked = false;
    await loadData();
  } finally {
    deletingIds.value.delete(row.id as string);
  }
}

// ===================== 表格列 =====================
const columns: DataTableColumns<SuperFormConfig> = [
  { title: '配置名称', key: 'configName', width: 180, ellipsis: { tooltip: true } },
  {
    title: '主表表单',
    key: 'mainFormId',
    width: 180,
    render: row => formMap.value[String(row.mainFormId)] || String(row.mainFormId ?? '')
  },
  {
    title: '标题字段',
    key: 'titleField',
    width: 140,
    render: row => fieldMap.value[row.titleField ?? ''] || row.titleField || ''
  },
  {
    title: '折叠字段',
    key: 'collapseField',
    width: 180,
    render: row => {
      const vals = String(row.collapseField ?? '')
        .split(',')
        .filter(Boolean);
      const text = vals.map(v => fieldMap.value[v] || v).join('、') || '—';
      return h(NEllipsis, { tooltip: { trigger: 'hover' }, style: 'max-width: 100%' }, { default: () => text });
    }
  },
  {
    title: '选择表格',
    key: 'tableId',
    width: 220,
    render: row => {
      const vals = String(row.tableId ?? '')
        .split(',')
        .filter(Boolean);
      return vals.map(v => tableMap.value[v] || v).join('、') || '—';
    }
  },
  {
    title: '绑定业务',
    key: 'bindBusiness',
    width: 160,
    render: row => {
      const vals = (row.bindBusiness || '').split(',').filter(Boolean);
      return vals.map(v => businessMap[v] || v).join('、') || '—';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row => (row.status === '1' ? '停用' : '正常')
  },
  { title: '创建时间', key: 'createTime', width: 170 },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'primary', text: true, onClick: () => handleEdit(row) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => handleDelete(row) },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, () => '删除'),
            default: () => '确定删除该配置吗？'
          }
        )
      ])
  }
];

// ===================== 生命周期 =====================
onMounted(() => {
  loadSelectSources();
  loadData();
});

onActivated(() => {
  isLoadingLocked = false;
  loadData();
});
</script>

<template>
  <div class="super-form-config">
    <NCard title="超级表单配置" :bordered="false" class="list-card">
      <template #header-extra>
        <NSpace>
          <NInput
            :value="searchName"
            placeholder="配置名称搜索"
            clearable
            style="width: 200px"
            @update:value="searchName = $event"
            @keyup.enter="handleSearch"
          />
          <NButton type="info" @click="handleSearch">搜索</NButton>
          <NButton type="primary" @click="handleAdd">新增配置</NButton>
        </NSpace>
      </template>

      <NDataTable
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="{
          page: pageNum,
          pageSize,
          itemCount: total,
          showSizePicker: true,
          pageSizes: [10, 20, 50],
          onChange: handlePageChange,
          onUpdatePageSize: handlePageSizeChange
        }"
        :scroll-x="1500"
        remote
        max-height="calc(100vh - 280px)"
      />

      <div v-if="!loading && hasError" class="error-tip">
        <p style="color: #d03050">{{ errorMsg }}</p>
        <NButton size="small" style="margin-top: 8px" @click="handleSearch">重试</NButton>
      </div>
      <div v-if="!loading && !hasError && tableData.length === 0" class="empty-tip">
        <p>暂无配置数据</p>
        <NButton size="small" style="margin-top: 8px" @click="handleSearch">刷新</NButton>
      </div>
    </NCard>

    <!-- 新增 / 编辑抽屉 -->
    <NDrawer v-model:show="drawerVisible" :width="460" placement="right">
      <NDrawerContent :title="isEdit ? '编辑超级表单配置' : '新增超级表单配置'" closable>
        <NForm label-placement="top">
          <NFormItem label="配置名称" required>
            <NInput v-model:value="formModel.configName" placeholder="请输入配置名称" />
          </NFormItem>

          <NFormItem label="主表表单" required>
            <NSelect
              v-model:value="formModel.mainFormId"
              :options="formOptions"
              placeholder="请选择主表表单（formDesign 表单列表）"
              clearable
              @update:value="handleMainFormChange"
            />
          </NFormItem>

          <NFormItem label="标题字段">
            <NSelect
              v-model:value="formModel.titleField"
              :options="fieldOptions"
              placeholder="请选择标题字段（取自主表表单）"
              clearable
              :disabled="!formModel.mainFormId"
            />
          </NFormItem>

          <NFormItem label="折叠字段">
            <NSelect
              v-model:value="formModel.collapseField"
              :options="fieldOptions"
              placeholder="请选择折叠字段（取自主表表单，可多选）"
              clearable
              multiple
              :disabled="!formModel.mainFormId"
            />
          </NFormItem>

          <NFormItem label="选择表格" required>
            <NSelect
              v-model:value="formModel.tableId"
              :options="tableOptions"
              placeholder="请选择表格（avue-config 列表，可多选）"
              clearable
              multiple
            />
          </NFormItem>

          <NFormItem label="绑定业务">
            <NSelect
              v-model:value="formModel.bindBusiness"
              :options="businessOptions"
              placeholder="请选择绑定业务（任务 / 日程 / 目标 / 信息文章，可多选）"
              clearable
              multiple
            />
          </NFormItem>

          <NFormItem label="状态">
            <NRadioGroup v-model:value="formModel.status">
              <NRadioButton value="0">正常</NRadioButton>
              <NRadioButton value="1">停用</NRadioButton>
            </NRadioGroup>
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton type="primary" :loading="drawerLoading" @click="handleSubmit">确定</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.super-form-config {
  /* 20261108-chenweihua:页面根容器四周内边距归零，内容区直接贴到布局边缘 */
  padding: 0;
  height: 100%;
  box-sizing: border-box;
}
.list-card {
  height: 100%;
}
.list-card :deep(.n-card__content) {
  overflow: hidden;
}
.error-tip {
  text-align: center;
  padding: 32px 0;
}
.empty-tip {
  text-align: center;
  padding: 32px 0;
  color: #999;
}
</style>
