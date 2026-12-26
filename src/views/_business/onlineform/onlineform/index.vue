<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NProgress,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, UploadFileInfo } from 'naive-ui';
import type { OnlineForm } from '@/service/api/onlineform/types';
import {
  createOnlineForm,
  deleteOnlineFormBatch,
  fetchOnlineFormList,
  importOnlineFormExcel,
  updateOnlineForm
} from '@/service/api/onlineform';
import { useAuthStore } from '@/store/modules/auth';
import { useExport } from '@/composables/useExport';

const router = useRouter();
const authStore = useAuthStore();
const { batchExportData } = useExport();
const message = useMessage();

// 状态
const loading = ref(false);
const tableData = ref<OnlineForm[]>([]);
const showModal = ref(false);
const showImportModal = ref(false);
const showDeleteModal = ref(false);
const showBatchExportModal = ref(false);
const deleteIds = ref<string[]>([]);
const importPreview = ref<any>(null);
const uploadFile = ref<File | null>(null);

// 选中行
const selectedRowKeys = ref<string[]>([]);

// 批量导出
// 20261017：移除 'xls' 格式 —— exceljs 只写 .xlsx，旧版 BIFF（Excel 97-2003）
// 没有维护中的 JS 实现可用（SheetJS 已停维护且带 CVE），不再提供该导出格式
const batchExportFormat = ref<'xlsx' | 'csv' | 'pdf' | 'html'>('xlsx');
const batchExportNaming = ref<'original' | 'index' | 'timestamp'>('original');
const batchExportZip = ref(true);
const batchExporting = ref(false);
const batchExportProgress = ref(0);

// 批量导出格式选项
const batchExportFormatOptions = [
  { label: 'Excel 工作簿 (.xlsx)', value: 'xlsx' },
  { label: 'CSV 文件 (.csv)', value: 'csv' },
  { label: 'PDF 文档 (.pdf)', value: 'pdf' },
  { label: 'HTML 网页 (.html)', value: 'html' }
];

// 批量导出命名选项
const batchExportNamingOptions = [
  { label: '原名称', value: 'original' },
  { label: '加序号', value: 'index' },
  { label: '加时间戳', value: 'timestamp' }
];

// 查询参数
const queryParams = reactive({
  pageNo: 1,
  pageSize: 10,
  formName: '',
  status: null
});

// 分页
const pagination = reactive({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 50, 100],
  showSizePicker: true,
  showQuickJumper: true,
  onChange: (page: number) => {
    pagination.page = page;
    queryParams.pageNo = page;
    loadData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    queryParams.pageSize = pageSize;
    loadData();
  }
});

// 表单数据
const formRef = ref();
const formData = reactive<{
  id?: string;
  formName: string;
  formType: string;
  permissionType: string;
  remark: string;
}>({
  formName: '',
  formType: '',
  permissionType: '',
  remark: ''
});

// 表单验证规则
const formRules = {
  formName: { required: true, message: '请输入表格名称', trigger: 'blur' }
};

// 选项
const statusOptions = [
  { label: '正常', value: '0' },
  { label: '停用', value: '1' }
];

const typeOptions = [
  { label: '普通表格', value: 'normal' },
  { label: '数据收集', value: 'collect' },
  { label: '项目管理', value: 'project' }
];

const permissionOptions = [
  { label: '私有', value: 'private' },
  { label: '组织内', value: 'org' },
  { label: '公开', value: 'public' }
];

// 表格列
const columns: DataTableColumns<OnlineForm> = [
  {
    title: '表格名称',
    key: 'formName',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'formType',
    width: 100,
    render: row => {
      const typeMap: Record<string, string> = {
        normal: '普通表格',
        collect: '数据收集',
        project: '项目管理'
      };
      return typeMap[row.formType || ''] || '-';
    }
  },
  {
    title: '权限',
    key: 'permissionType',
    width: 80,
    render: row => {
      const permMap: Record<string, { label: string; type: 'success' | 'warning' | 'info' }> = {
        private: { label: '私有', type: 'success' },
        org: { label: '组织内', type: 'warning' },
        public: { label: '公开', type: 'info' }
      };
      const perm = permMap[row.permissionType || ''];
      return perm ? h(NTag, { type: perm.type, size: 'small' }, () => perm.label) : '-';
    }
  },
  {
    title: '浏览',
    key: 'viewCount',
    width: 80,
    align: 'center'
  },
  {
    title: '收藏',
    key: 'collectCount',
    width: 80,
    align: 'center'
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    align: 'center',
    render: row => {
      return h(NTag, { type: row.status === '0' ? 'success' : 'error', size: 'small' }, () =>
        row.status === '0' ? '正常' : '停用'
      );
    }
  },
  {
    title: '创建者',
    key: 'createByName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    render: row => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'primary',
            onClick: () => handleOpen(row)
          },
          () => '打开'
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            onClick: () => handleEdit(row)
          },
          () => '编辑'
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'info',
            onClick: () => handleExportSingle(row)
          },
          () => '导出'
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'warning',
            onClick: () => handleShare(row)
          },
          () => '分享'
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'error',
            onClick: () => handleDelete([row.id!])
          },
          () => '删除'
        )
      ]);
    }
  }
];

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    // 查询模型 status 允许 null（“全部”），接口契约为 string | undefined，边界处转换
    const { data, error } = await fetchOnlineFormList({
      ...queryParams,
      status: queryParams.status ?? undefined
    });
    if (error) {
      console.error('加载数据失败:', error);
      return;
    }
    tableData.value = data ?? [];
  } catch (error) {
    console.error('加载数据失败:', error);
  } finally {
    loading.value = false;
  }
}

// 查询
function handleQuery() {
  queryParams.pageNo = 1;
  loadData();
}

// 重置
function handleReset() {
  queryParams.formName = '';
  queryParams.status = null;
  queryParams.pageNo = 1;
  loadData();
}

// 分页
function handlePageChange(page: number) {
  queryParams.pageNo = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  queryParams.pageSize = pageSize;
  loadData();
}

// 新建
function handleCreate() {
  Object.assign(formData, {
    id: undefined,
    formName: '',
    formType: 'normal',
    permissionType: 'private',
    remark: ''
  });
  showModal.value = true;
}

// 编辑
function handleEdit(row: OnlineForm) {
  Object.assign(formData, {
    id: row.id,
    formName: row.formName,
    formType: row.formType,
    permissionType: row.permissionType,
    remark: row.remark
  });
  showModal.value = true;
}

// 提交表单
async function handleSubmit() {
  try {
    await formRef.value?.validate();
    if (formData.id) {
      await updateOnlineForm({
        id: formData.id,
        formName: formData.formName,
        formType: formData.formType,
        permissionType: formData.permissionType,
        remark: formData.remark
      });
    } else {
      await createOnlineForm({
        formName: formData.formName,
        formType: formData.formType,
        permissionType: formData.permissionType,
        remark: formData.remark
      });
    }
    showModal.value = false;
    loadData();
  } catch (error) {
    console.error('提交失败:', error);
  }
}

// 20260629-陈伟华-打开表格（LuckySheet 协作编辑已下线，提示用户）
function handleOpen(row: OnlineForm) {
  // router.push(`/onlineform/edit/${row.id}`)
  message.warning('在线表格编辑功能已下线，请使用表单设计器中的"在线表格"组件。');
}

// 分享
function handleShare(row: OnlineForm) {
  router.push(`/onlineform/share/${row.id}`);
}

// 删除
function handleDelete(ids: string[]) {
  deleteIds.value = ids;
  showDeleteModal.value = true;
}

async function handleDeleteConfirm() {
  try {
    await deleteOnlineFormBatch(deleteIds.value);
    showDeleteModal.value = false;
    loadData();
  } catch (error) {
    console.error('删除失败:', error);
  }
}

// 导入
function handleImport() {
  importPreview.value = null;
  uploadFile.value = null;
  showImportModal.value = true;
}

function handleFileChange(options: { file: UploadFileInfo }) {
  uploadFile.value = options.file.file || null;
}

async function handleImportSubmit() {
  if (!uploadFile.value) {
    return;
  }
  try {
    const { data: importData, error: importError } = await importOnlineFormExcel(uploadFile.value);
    if (importError || !importData) {
      message.error('导入失败');
      return;
    }
    importPreview.value = importData;
    // 创建表格并跳转到编辑页面
    const { data: createData, error: createError } = await createOnlineForm({
      formName: importData.fileName?.replace(/\.(xlsx|xls)$/, '') || '导入表格',
      formType: 'normal',
      permissionType: 'private'
    });
    if (!createError && createData?.id) {
      // 20260629-陈伟华-导入后不再跳转编辑页（LuckySheet 协作编辑已下线）
      message.info('表格已导入，可在列表中查看。');
    }
  } catch (error) {
    console.error('导入失败:', error);
  }
}

// 行属性
function rowProps(row: OnlineForm) {
  return {
    style: 'cursor: pointer;',
    onClick: () => {
      // 单击行打开表格
    }
  };
}

// 单行导出
async function handleExportSingle(row: OnlineForm) {
  try {
    // 这里应该从服务器获取表格数据
    // 暂时使用表格基本信息作为示例
    const exportData = [
      {
        表格名称: row.formName,
        类型: row.formType === 'normal' ? '普通表格' : row.formType === 'collect' ? '数据收集' : '项目管理',
        权限: row.permissionType === 'private' ? '私有' : row.permissionType === 'org' ? '组织内' : '公开',
        浏览次数: row.viewCount || 0,
        收藏次数: row.collectCount || 0,
        状态: row.status === '0' ? '正常' : '停用',
        创建者: row.createByName || '-',
        创建时间: row.createTime || '-'
      }
    ];

    // 导入导出工具
    // 20260822-性能优化：exportToExcel 已改为异步（xlsx 按需加载），需 await
    const { exportToExcel } = await import('@/composables/useExport');
    await exportToExcel({
      data: exportData,
      fileName: row.formName,
      sheetName: '表格信息',
      includeHeaders: true
    });
  } catch (error) {
    console.error('导出失败:', error);
  }
}

// 批量导出
function handleBatchExport() {
  if (selectedRowKeys.value.length === 0) {
    selectedRowKeys.value = tableData.value.map(row => row.id!);
  }
  showBatchExportModal.value = true;
}

async function handleStartBatchExport() {
  if (selectedRowKeys.value.length === 0) {
    return;
  }

  batchExporting.value = true;
  batchExportProgress.value = 0;

  try {
    // 获取选中的表格
    const selectedForms = tableData.value.filter(form => selectedRowKeys.value.includes(form.id!));

    // 准备导出数据
    const exportItems = selectedForms.map((form, index) => {
      let fileName = form.formName;

      if (batchExportNaming.value === 'index') {
        fileName = `${index + 1}_${form.formName}`;
      } else if (batchExportNaming.value === 'timestamp') {
        const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        fileName = `${form.formName}_${timestamp}`;
      }

      return {
        id: form.id!,
        name: fileName,
        data: [] // 实际数据需要从服务器获取
      };
    });

    // 执行批量导出
    await batchExportData(exportItems, batchExportFormat.value);

    showBatchExportModal.value = false;
  } catch (error) {
    console.error('批量导出失败:', error);
  } finally {
    batchExporting.value = false;
    batchExportProgress.value = 0;
  }
}

// 初始化
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="onlineform-container">
    <NCard :bordered="false" class="main-card">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <NSpace align="center">
              <NIcon size="24" color="#18a058" aria-hidden="true">
                <TableGrid />
              </NIcon>
              <span class="title">在线表格</span>
            </NSpace>
          </div>
          <div class="header-right">
            <NSpace>
              <NButton type="primary" @click="handleCreate">
                <template #icon>
                  <NIcon aria-hidden="true"><Add /></NIcon>
                </template>
                新建表格
              </NButton>
              <NButton @click="handleImport">
                <template #icon>
                  <NIcon aria-hidden="true"><Upload /></NIcon>
                </template>
                导入Excel
              </NButton>
              <NButton @click="handleBatchExport">
                <template #icon>
                  <NIcon aria-hidden="true"><Download /></NIcon>
                </template>
                批量导出
              </NButton>
            </NSpace>
          </div>
        </div>
      </template>

      <!-- 搜索栏 -->
      <div class="search-bar">
        <NForm :model="queryParams" inline label-placement="left" @keydown.enter="handleQuery">
          <NFormItem label="表格名称" path="formName">
            <NInput
              v-model:value="queryParams.formName"
              placeholder="请输入表格名称"
              clearable
              @keydown.enter="handleQuery"
            />
          </NFormItem>
          <NFormItem label="状态" path="status">
            <NSelect
              v-model:value="queryParams.status"
              :options="statusOptions"
              placeholder="请选择状态"
              clearable
              style="width: 120px"
            />
          </NFormItem>
          <NFormItem>
            <NSpace>
              <NButton type="primary" @click="handleQuery">
                <template #icon>
                  <NIcon aria-hidden="true"><Search /></NIcon>
                </template>
                搜索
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
      </div>

      <!-- 表格数据 -->
      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: OnlineForm) => row.id || ''"
        :row-props="rowProps"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />

      <!-- 新建/编辑弹窗 -->
      <NModal
        v-model:show="showModal"
        :mask-closable="false"
        preset="dialog"
        :title="formData.id ? '编辑表格' : '新建表格'"
        positive-text="确认"
        negative-text="取消"
        @positive-click="handleSubmit"
        @negative-click="showModal = false"
      >
        <NForm ref="formRef" :model="formData" :rules="formRules" label-placement="left" label-width="100">
          <NFormItem label="表格名称" path="formName">
            <NInput v-model:value="formData.formName" placeholder="请输入表格名称" />
          </NFormItem>
          <NFormItem label="表格类型" path="formType">
            <NSelect v-model:value="formData.formType" :options="typeOptions" placeholder="请选择表格类型" />
          </NFormItem>
          <NFormItem label="权限类型" path="permissionType">
            <NSelect
              v-model:value="formData.permissionType"
              :options="permissionOptions"
              placeholder="请选择权限类型"
            />
          </NFormItem>
          <NFormItem label="备注" path="remark">
            <NInput v-model:value="formData.remark" type="textarea" placeholder="请输入备注" :rows="3" />
          </NFormItem>
        </NForm>
      </NModal>

      <!-- 导入Excel弹窗 -->
      <NModal
        v-model:show="showImportModal"
        preset="dialog"
        title="导入Excel"
        positive-text="确认导入"
        negative-text="取消"
        @positive-click="handleImportSubmit"
        @negative-click="showImportModal = false"
      >
        <NUpload ref="uploadRef" accept=".xlsx,.xls" :max="1" @change="handleFileChange">
          <NButton>
            <template #icon>
              <NIcon aria-hidden="true"><Upload /></NIcon>
            </template>
            选择Excel文件
          </NButton>
        </NUpload>
        <NAlert v-if="importPreview" title="导入预览" type="info" class="mt-16">
          <NSpace vertical>
            <span>文件名: {{ importPreview.fileName }}</span>
            <span>工作表数量: {{ importPreview.sheets.length }}</span>
            <span>工作表: {{ importPreview.sheets.join(', ') }}</span>
          </NSpace>
        </NAlert>
      </NModal>

      <!-- 批量导出弹窗 -->
      <NModal
        v-model:show="showBatchExportModal"
        preset="dialog"
        title="批量导出"
        :style="{ width: '500px' }"
        positive-text="开始导出"
        negative-text="取消"
        @positive-click="handleStartBatchExport"
        @negative-click="showBatchExportModal = false"
      >
        <NSpace vertical>
          <NAlert type="info">已选择 {{ selectedRowKeys.length }} 个表格进行导出</NAlert>

          <NFormItem label="导出格式">
            <NSelect
              v-model:value="batchExportFormat"
              :options="batchExportFormatOptions"
              placeholder="选择导出格式"
              style="width: 200px"
            />
          </NFormItem>

          <NFormItem label="文件命名">
            <NSelect
              v-model:value="batchExportNaming"
              :options="batchExportNamingOptions"
              placeholder="选择命名方式"
              style="width: 200px"
            />
          </NFormItem>

          <NSpace align="center">
            <NSwitch v-model:value="batchExportZip" />
            <span>打包为ZIP文件</span>
          </NSpace>

          <NProgress
            v-if="batchExporting"
            type="line"
            :percentage="batchExportProgress"
            indicator-placement="inside"
            processing
          >
            导出中... {{ batchExportProgress }}%
          </NProgress>
        </NSpace>
      </NModal>
    </NCard>

    <!-- 删除确认 -->
    <NModal
      v-model:show="showDeleteModal"
      preset="dialog"
      title="确认删除"
      positive-text="删除"
      negative-text="取消"
      @positive-click="handleDeleteConfirm"
      @negative-click="showDeleteModal = false"
    >
      <NText depth="3">确定要删除选中的表格吗？此操作不可恢复。</NText>
    </NModal>
  </div>
</template>

<style scoped>
.onlineform-container {
  padding: 16px;
  min-height: 100vh;
}

.main-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.search-bar {
  margin-bottom: 16px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

.mt-16 {
  margin-top: 16px;
}
</style>
