<script setup lang="ts">
/**
 * 员工档案管理页面
 * 
 * 功能列表：
 * 1. 部门树选择器（级联选择部门）
 * 2. 高级搜索（按合同类型、签订时间搜索）
 * 3. 批量导入（Excel批量导入员工）
 * 4. 批量导出（Excel批量导出）
 * 5. 开放编辑功能（授权用户自行编辑档案）
 * 6. 查看档案详情（新窗口打开个人档案）
 * 7. 权限控制（维护/监控角色判断）
 * 
 * @author chenweihua Migration
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,
  NDynamicTags,
  NForm,
  NFormItem,
  NGrid,
  NGi,
  NIcon,
  NInput,
  NInputGroup,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NModal,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTree,
  NUpload,
  NAlert,
  NDescriptions,
  NDescriptionsItem,
  NModalDialog,
  useMessage,
  useDialog,
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import { useRouter } from 'vue-router';
import dayjs from 'dayjs';

// API
import {
  fetchEmployeeList,
  fetchEmployee,
  saveEmployee,
  deleteEmployee,
  fetchEmployeeDetail,
  
  downloadEmployeeTemplate,
  batchImportEmployees,
  
  
  
  
  fetchDeptTree,
} from '@/service/api/modules/personnel';
import { fetchGetDeptSelect } from '@/service/api/system/dept';
// 20260825-修复：移除未使用的 useTabbarStore（@/store 并未导出该名称，且赋值后从未使用）

// 类型
import type {
  EmployeePO,
  EmployeeQuery,
  ArchivesQuery,
  ArchivesForm,
  DeptTreeNode,
  OpenEditConfig,
} from '@/types/api/personnel';
import {
  GENDER_OPTIONS,
  MARITAL_OPTIONS,
  JOB_STATUS_OPTIONS,
  USER_TYPE_OPTIONS,
  CONTRACT_TYPE_OPTIONS,
} from '@/types/api/personnel';

defineOptions({ name: 'PersonnelManagementArchives' });

// Store & Hooks
const message = useMessage();
const dialog = useDialog();
const router = useRouter();

// ==================== 状态定义 ====================

// 加载状态
const loading = ref(false);
const tableLoading = ref(false);
const siderLoading = ref(false);

// 搜索表单
const searchForm = ref<ArchivesQuery>({
  keyword: '',
  departmentId: undefined,
  departmentName: '',
  post: undefined,
  onJobStatus: undefined,
  contractType: undefined,
  startDate: undefined,
  endDate: undefined,
});

// 搜索表单默认值（用于重置）
const searchFormDefault = ref<ArchivesQuery>({
  keyword: '',
  departmentId: undefined,
  departmentName: '',
  post: undefined,
  onJobStatus: undefined,
  contractType: undefined,
  startDate: undefined,
  endDate: undefined,
});

// 高级搜索展开状态
const advancedSearchVisible = ref(false);

// 表格数据
const tableData = ref<EmployeePO[]>([]);
const pagination = ref({
  page: 1,
  pageSize: 20,
  total: 0,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true,
  prefix: (info: { page: number; pageSize: number; itemCount: number }) =>
    `共 ${info.itemCount} 条`,
});

// 部门树
const deptTreeData = ref<TreeOption[]>([]);
const deptSelectData = ref<{ label: string; value: number }[]>([]);
const selectedDeptId = ref<number | null>(null);
const deptExpandedKeys = ref<(string | number)[]>([]);

// 编辑弹窗
const modalVisible = ref(false);
const modalLoading = ref(false);
const isEdit = ref(false);
const currentEmployee = ref<Partial<EmployeePO>>({});
const employeeFormRef = ref();

// 开放编辑弹窗
const openEditVisible = ref(false);
const openEditLoading = ref(false);
const openEditForm = ref<OpenEditConfig>({
  id: undefined,
  userId: undefined,
  employeeId: '',
  openUpTime: 7,
  expireTime: 24,
  history: '1',
  insertData: '1',
});
const allowHistory = ref(true);
const allowInsert = ref(true);

// 详情查看弹窗
const detailVisible = ref(false);
const detailLoading = ref(false);
const currentDetail = ref<any>({});

// 批量导入弹窗
const importVisible = ref(false);
const importLoading = ref(false);
const importFileList = ref<any[]>([]);
const importResult = ref<{
  show: boolean;
  successCount: number;
  failCount: number;
  failList: Array<{ row: number; reason: string }>;
}>({
  show: false,
  successCount: 0,
  failCount: 0,
  failList: [],
});

// 权限状态
const permission = ref({
  maintainFlag: false,
  monitorFlag: false,
  maintainUsers: [] as Array<{ userId: number; userName: string }>,
  monitorUsers: [] as Array<{ userId: number; userName: string }>,
});

// 合同签订时间范围
const contractDateRange = ref<[number, number] | null>(null);

// 在职状态选项（带全部）
const jobStatusWithAll = computed(() => [
  { label: '全部', value: undefined },
  ...JOB_STATUS_OPTIONS,
]);

// ==================== 表格列定义 ====================

const columns: DataTableColumns<EmployeePO> = [
  { type: 'selection', width: 50 },
  { title: '工号', key: 'no', width: 100, ellipsis: { tooltip: true } },
  { title: '姓名', key: 'personnelName', width: 100, ellipsis: { tooltip: true } },
  { title: '部门', key: 'departmentName', width: 140, ellipsis: { tooltip: true } },
  { title: '岗位', key: 'postName', width: 100, ellipsis: { tooltip: true } },
  { title: '手机', key: 'phone', width: 130, ellipsis: { tooltip: true } },
  {
    title: '性别',
    key: 'gender',
    width: 70,
    render: (row) => {
      const opt = GENDER_OPTIONS.find((o) => o.value === row.gender);
      return opt ? opt.label : '-';
    },
  },
  {
    title: '在职状态',
    key: 'onJobStatus',
    width: 90,
    render: (row) => {
      const statusMap: Record<string, 'success' | 'error' | 'warning' | 'info'> = {
        '1': 'success',
        '0': 'error',
        '2': 'warning',
        '3': 'info',
        '4': 'warning',
      };
      const opt = JOB_STATUS_OPTIONS.find((o) => o.value === row.onJobStatus);
      return h(
        NTag,
        { type: statusMap[row.onJobStatus || '1'] as any, size: 'small', bordered: false },
        { default: () => opt?.label || '-' }
      );
    },
  },
  {
    title: '入职日期',
    key: 'entryDate',
    width: 110,
    render: (row) => row.entryDate || '-',
  },
  {
    title: '合同类型',
    key: 'contractType',
    width: 100,
    render: (row) => {
      const opt = CONTRACT_TYPE_OPTIONS.find((o) => o.value === row.contractType);
      return opt?.label || '-';
    },
  },
  {
    title: '操作',
    key: 'actions',
    width: 240,
    fixed: 'right',
    render: (row) =>
      h(NSpace, { size: 12 }, {
        default: () => [
          h(
            NButton,
            { size: 'small', type: 'primary', text: true, onClick: () => handleView(row) },
            { default: () => '查看' }
          ),
          permission.value.maintainFlag &&
            h(
              NButton,
              { size: 'small', type: 'primary', text: true, onClick: () => handleEdit(row) },
              { default: () => '编辑' }
            ),
          permission.value.maintainFlag &&
            h(
              NButton,
              { size: 'small', type: 'warning', text: true, onClick: () => handleOpenEdit(row) },
              { default: () => '开放编辑' }
            ),
          permission.value.maintainFlag &&
            h(
              NPopconfirm,
              { onPositiveClick: () => handleDelete(row.id!) },
              {
                trigger: () =>
                  h(
                    NButton,
                    { size: 'small', type: 'error', text: true },
                    { default: () => '删除' }
                  ),
                default: () => '确认删除该员工档案？',
              }
            ),
        ],
      }),
  },
];

// ==================== 表格选择 ====================

const selectedRowKeys = ref<(string | number)[]>([]);

function handleTableSelect(rowKeys: (string | number)[]) {
  selectedRowKeys.value = rowKeys;
}

// ==================== 数据加载 ====================

/** 加载表格数据 */
async function loadData() {
  tableLoading.value = true;
  try {
    const params: EmployeeQuery = {
      keyword: searchForm.value.keyword || undefined,
      departmentId: searchForm.value.departmentId || undefined,
      onJobStatus: searchForm.value.onJobStatus || undefined,
      contractType: searchForm.value.contractType || undefined,
      startDate: contractDateRange.value
        ? dayjs(contractDateRange.value[0]).format('YYYY-MM-DD')
        : undefined,
      endDate: contractDateRange.value
        ? dayjs(contractDateRange.value[1]).format('YYYY-MM-DD')
        : undefined,
      pageNum: pagination.value.page,
      pageSize: pagination.value.pageSize,
    };
    const res = await fetchEmployeeList(params);
    tableData.value = res.data || [];
    pagination.value.total = res.totalCount || tableData.value.length;
  } catch {
    tableData.value = [];
    message.error('加载数据失败');
  } finally {
    tableLoading.value = false;
  }
}

/** 加载部门树 */
async function loadDeptTree() {
  siderLoading.value = true;
  try {
    const res = await fetchGetDeptSelect();
    // 转换为树形结构
    deptSelectData.value = res.data?.map((item: any) => ({
      label: item.name,
      value: item.id,
    })) || [];
    // 构建树形选项
    deptTreeData.value = buildTreeOptions(res.data || []);
    // 默认展开第一层
    if (deptTreeData.value.length > 0) {
      deptExpandedKeys.value = [deptTreeData.value[0].key as string];
    }
  } catch {
    deptTreeData.value = [];
    deptSelectData.value = [];
  } finally {
    siderLoading.value = false;
  }
}

/** 构建树形选项 */
function buildTreeOptions(data: any[]): TreeOption[] {
  return data.map((item) => ({
    key: item.id,
    label: item.name,
    children: item.children ? buildTreeOptions(item.children) : undefined,
  }));
}

/** 加载权限 */
async function loadPermission() {
  try {
    const res = await fetchArchivesPermission();
    permission.value = res.data || { maintainFlag: false, monitorFlag: false };
  } catch {
    permission.value = { maintainFlag: false, monitorFlag: false, maintainUsers: [], monitorUsers: [] };
  }
}

// ==================== 搜索操作 ====================

/** 搜索 */
function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

/** 重置搜索 */
function handleReset() {
  searchForm.value = { ...searchFormDefault.value };
  contractDateRange.value = null;
  pagination.value.page = 1;
  loadData();
}

/** 部门树选择 */
function handleDeptTreeSelect(keys: string[], option: any[]) {
  if (keys.length > 0) {
    selectedDeptId.value = keys[0] as number;
    searchForm.value.departmentId = keys[0] as number;
    // 获取部门名称
    const dept = option[0];
    if (dept) {
      searchForm.value.departmentName = dept.label as string;
    }
  } else {
    selectedDeptId.value = null;
    searchForm.value.departmentId = undefined;
    searchForm.value.departmentName = '';
  }
  handleSearch();
}

/** 合同签订时间变化 */
function handleContractDateChange(value: [number, number] | null) {
  contractDateRange.value = value;
}

// ==================== 分页操作 ====================

function handlePageChange(page: number) {
  pagination.value.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
  loadData();
}

// ==================== CRUD 操作 ====================

/** 新建 */
async function handleAdd() {
  currentEmployee.value = {};
  isEdit.value = false;
  modalVisible.value = true;
}

/** 编辑 */
async function handleEdit(row: EmployeePO) {
  modalLoading.value = true;
  try {
    const res = await fetchEmployee(row.id!);
    currentEmployee.value = { ...res.data };
    isEdit.value = true;
    modalVisible.value = true;
  } catch {
    message.error('加载员工信息失败');
  } finally {
    modalLoading.value = false;
  }
}

/** 查看详情 */
async function handleView(row: EmployeePO) {
  detailLoading.value = true;
  detailVisible.value = true;
  try {
    const res = await fetchEmployeeDetail(row.id!);
    currentDetail.value = res.data || {};
  } catch {
    message.error('加载详情失败');
    currentDetail.value = {};
  } finally {
    detailLoading.value = false;
  }
}

/** 查看详情（新窗口打开） */
function handleViewInNewWindow(row: EmployeePO) {
  if (row.id) {
    // 打开新窗口
    const url = router.resolve({
      path: '/personnel/archives/detail',
      query: { id: row.id },
    }).href;
    window.open(url, '_blank');
  }
}

/** 删除 */
async function handleDelete(id: string) {
  try {
    await deleteEmployee(id);
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

/** 保存 */
async function handleSave() {
  modalLoading.value = true;
  try {
    await saveEmployee({
      employee: currentEmployee.value as EmployeePO,
      workList: [],
      familyList: [],
    });
    message.success(isEdit.value ? '更新成功' : '新增成功');
    modalVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  } finally {
    modalLoading.value = false;
  }
}

/** 取消保存 */
function handleCancelSave() {
  modalVisible.value = false;
  currentEmployee.value = {};
}

// ==================== 开放编辑 ====================

/** 打开开放编辑弹窗 */
async function handleOpenEdit(row: EmployeePO) {
  openEditLoading.value = true;
  openEditVisible.value = true;
  openEditForm.value.employeeId = row.id;
  try {
    const res = await fetchOpenEditConfig(row.id!);
    if (res.data && res.data.id) {
      openEditForm.value = { ...res.data };
      allowHistory.value = res.data.history === '1';
      allowInsert.value = res.data.insertData === '1';
    } else {
      // 默认值
      openEditForm.value = {
        employeeId: row.id,
        openUpTime: 7,
        expireTime: 24,
        history: '1',
        insertData: '1',
      };
      allowHistory.value = true;
      allowInsert.value = true;
    }
  } catch {
    // 使用默认值
    openEditForm.value = {
      employeeId: row.id,
      openUpTime: 7,
      expireTime: 24,
      history: '1',
      insertData: '1',
    };
    allowHistory.value = true;
    allowInsert.value = true;
  } finally {
    openEditLoading.value = false;
  }
}

/** 保存开放编辑配置 */
async function handleSaveOpenEdit() {
  openEditLoading.value = true;
  try {
    openEditForm.value.history = allowHistory.value ? '1' : '0';
    openEditForm.value.insertData = allowInsert.value ? '1' : '0';
    await saveOpenEditConfig(openEditForm.value);
    message.success('开放编辑配置已保存');
    openEditVisible.value = false;
  } catch {
    message.error('保存失败');
  } finally {
    openEditLoading.value = false;
  }
}

/** 取消开放编辑 */
async function handleCancelOpenEdit(row: EmployeePO) {
  try {
    await cancelOpenEdit(row.id!);
    message.success('已取消开放编辑');
    loadData();
  } catch {
    message.error('操作失败');
  }
}

// ==================== 批量导入导出 ====================

/** 批量导出 */
async function handleBatchExport() {
  if (selectedRowKeys.value.length > 0) {
    dialog.warning({
      title: '导出确认',
      content: `确定要导出选中的 ${selectedRowKeys.value.length} 条员工档案吗？`,
      positiveText: '确定',
      negativeText: '取消',
      onPositiveClick: async () => {
        try {
          message.loading('正在导出...', { duration: 0 });
          const blob = await batchExportEmployees({
            keyword: searchForm.value.keyword || undefined,
            departmentId: searchForm.value.departmentId || undefined,
            onJobStatus: searchForm.value.onJobStatus || undefined,
            contractType: searchForm.value.contractType || undefined,
            startDate: contractDateRange.value
              ? dayjs(contractDateRange.value[0]).format('YYYY-MM-DD')
              : undefined,
            endDate: contractDateRange.value
              ? dayjs(contractDateRange.value[1]).format('YYYY-MM-DD')
              : undefined,
          });
          // 下载文件
          const url = window.URL.createObjectURL(blob as unknown as Blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `员工档案_${dayjs().format('YYYYMMDDHHmmss')}.xlsx`;
          link.click();
          window.URL.revokeObjectURL(url);
          message.success('导出成功');
        } catch {
          message.error('导出失败');
        }
      },
    });
  } else {
    // 导出全部
    try {
      message.loading('正在导出...', { duration: 0 });
      const blob = await batchExportEmployees({
        keyword: searchForm.value.keyword || undefined,
        departmentId: searchForm.value.departmentId || undefined,
        onJobStatus: searchForm.value.onJobStatus || undefined,
        contractType: searchForm.value.contractType || undefined,
      });
      const url = window.URL.createObjectURL(blob as unknown as Blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `员工档案_${dayjs().format('YYYYMMDDHHmmss')}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);
      message.success('导出成功');
    } catch {
      message.error('导出失败');
    }
  }
}

/** 下载导入模板 */
async function handleDownloadTemplate() {
  try {
    message.loading('正在下载模板...', { duration: 0 });
    const blob = await downloadEmployeeTemplate();
    const url = window.URL.createObjectURL(blob as unknown as Blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '员工档案导入模板.xlsx';
    link.click();
    window.URL.revokeObjectURL(url);
    message.success('模板下载成功');
  } catch {
    message.error('模板下载失败');
  }
}

/** 打开导入弹窗 */
function handleOpenImport() {
  importVisible.value = true;
  importFileList.value = [];
  importResult.value = {
    show: false,
    successCount: 0,
    failCount: 0,
    failList: [],
  };
}

/** 导入文件变化 */
function handleImportFileChange(options: { file: any; fileList: any[] }) {
  importFileList.value = options.fileList;
}

/** 执行导入 */
async function handleImport() {
  if (importFileList.value.length === 0) {
    message.warning('请选择要导入的文件');
    return;
  }
  const file = importFileList.value[0].file;
  const formData = new FormData();
  formData.append('file', file);
  importLoading.value = true;
  try {
    const res = await batchImportEmployees(formData);
    importResult.value = {
      show: true,
      successCount: res.data?.successCount || 0,
      failCount: res.data?.failCount || 0,
      failList: res.data?.failList || [],
    };
    if (res.data?.failCount === 0) {
      message.success(`导入成功：${res.data?.successCount} 条`);
    } else {
      message.warning(
        `导入完成：成功 ${res.data?.successCount} 条，失败 ${res.data?.failCount} 条`
      );
    }
    // 刷新列表
    loadData();
  } catch {
    message.error('导入失败');
  } finally {
    importLoading.value = false;
  }
}

/** 关闭导入弹窗 */
function handleCloseImport() {
  importVisible.value = false;
  importFileList.value = [];
  importResult.value = {
    show: false,
    successCount: 0,
    failCount: 0,
    failList: [],
  };
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadData();
  loadDeptTree();
  loadPermission();
});
</script>

<template>
  <n-layout has-sider class="archives-layout">
    <!-- 左侧部门树 -->
    <n-layout-sider
      bordered
      content-style="padding: 12px;"
      :width="240"
      :native-scrollbar="false"
      :collapsed-width="0"
      collapse-mode="width"
      show-trigger="bar"
    >
      <n-spin :show="siderLoading">
        <div class="sider-title">
          <n-icon size="18" aria-hidden="true"><i class="i-ant-design-apartment-outlined" /></n-icon>
          <span>组织机构</span>
        </div>
        <n-scrollbar style="max-height: calc(100vh - 180px)">
          <n-tree
            :data="deptTreeData"
            block-line
            expand-on-click
            :expanded-keys="deptExpandedKeys"
            :selected-keys="selectedDeptId ? [selectedDeptId] : []"
            @update:expanded-keys="(keys) => (deptExpandedKeys = keys)"
            @update:selected-keys="handleDeptTreeSelect"
          />
        </n-scrollbar>
      </n-spin>
    </n-layout-sider>

    <!-- 右侧内容区 -->
    <n-layout-content class="archives-content">
      <n-spin :show="loading" size="large">
        <!-- 页面标题 -->
        <div class="page-header">
          <div class="header-left">
            <h1 class="page-title">
              <n-icon size="24" color="#667eea" aria-hidden="true"><i class="i-ant-design-idcard-outlined" /></n-icon>
              员工档案管理
            </h1>
            <n-tag v-if="permission.maintainFlag" type="success" size="small">维护权限</n-tag>
            <n-tag v-if="permission.monitorFlag" type="info" size="small">监控权限</n-tag>
          </div>
          <n-space>
            <n-button
              v-if="permission.maintainFlag"
              type="primary"
              @click="handleBatchExport"
            >
              <template #icon>
                <n-icon aria-hidden="true"><i class="i-ant-design-download-outlined" /></n-icon>
              </template>
              批量导出
            </n-button>
            <n-button
              v-if="permission.maintainFlag"
              type="primary"
              @click="handleOpenImport"
            >
              <template #icon>
                <n-icon aria-hidden="true"><i class="i-ant-design-upload-outlined" /></n-icon>
              </template>
              批量导入
            </n-button>
            <n-button
              v-if="permission.maintainFlag"
              type="primary"
              @click="handleAdd"
            >
              <template #icon>
                <n-icon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></n-icon>
              </template>
              新建档案
            </n-button>
          </n-space>
        </div>

        <!-- 搜索区域 -->
        <n-card class="search-card" size="small">
          <n-form :model="searchForm" :show-feedback="false" label-placement="left">
            <!-- 基础搜索行 -->
            <n-grid :cols="4" :x-gap="16" :y-gap="12" responsive="screen" :item-responsive="true">
              <n-gi span="4 m:1">
                <n-form-item label="姓名/工号" path="keyword">
                  <n-input
                    v-model:value="searchForm.keyword"
                    placeholder="输入姓名或工号"
                    clearable
                    @keyup.enter="handleSearch"
                  />
                </n-form-item>
              </n-gi>
              <n-gi span="4 m:1">
                <n-form-item label="在职状态" path="onJobStatus">
                  <n-select
                    v-model:value="searchForm.onJobStatus"
                    :options="jobStatusWithAll"
                    placeholder="选择状态"
                    clearable
                  />
                </n-form-item>
              </n-gi>
              <n-gi span="4 m:1">
                <n-form-item label="合同类型" path="contractType">
                  <n-select
                    v-model:value="searchForm.contractType"
                    :options="[{ label: '全部', value: undefined }, ...CONTRACT_TYPE_OPTIONS]"
                    placeholder="合同类型"
                    clearable
                  />
                </n-form-item>
              </n-gi>
              <n-gi span="4 m:1">
                <n-space>
                  <n-button type="primary" @click="handleSearch">搜索</n-button>
                  <n-button @click="handleReset">重置</n-button>
                  <n-button text type="primary" @click="advancedSearchVisible = !advancedSearchVisible">
                    {{ advancedSearchVisible ? '收起' : '展开' }}
                    <template #icon>
                      <n-icon aria-hidden="true">
                        <i :class="advancedSearchVisible ? 'i-ant-design-up-outlined' : 'i-ant-design-down-outlined'" />
                      </n-icon>
                    </template>
                  </n-button>
                </n-space>
              </n-gi>
            </n-grid>

            <!-- 高级搜索 -->
            <div v-show="advancedSearchVisible" class="advanced-search">
              <n-divider />
              <n-grid :cols="4" :x-gap="16" :y-gap="12" responsive="screen" :item-responsive="true">
                <n-gi span="4 m:2">
                  <n-form-item label="合同签订时间" path="contractDate">
                    <n-date-picker
                      v-model:value="contractDateRange"
                      type="daterange"
                      clearable
                      style="width: 100%"
                      @update:value="handleContractDateChange"
                    />
                  </n-form-item>
                </n-gi>
              </n-grid>
            </div>
          </n-form>
        </n-card>

        <!-- 统计卡片 -->
        <n-grid :cols="4" :x-gap="12" :y-gap="12" class="stat-row">
          <n-gi>
            <n-card size="small" class="mini-stat">
              <div class="mini-stat-content">
                <span class="mini-stat-label">全部</span>
                <span class="mini-stat-value">{{ pagination.total }}</span>
              </div>
            </n-card>
          </n-gi>
          <n-gi>
            <n-card size="small" class="mini-stat">
              <div class="mini-stat-content">
                <span class="mini-stat-label">在职</span>
                <span class="mini-stat-value" style="color: #18a058">-</span>
              </div>
            </n-card>
          </n-gi>
          <n-gi>
            <n-card size="small" class="mini-stat">
              <div class="mini-stat-content">
                <span class="mini-stat-label">实习</span>
                <span class="mini-stat-value" style="color: #d46b08">-</span>
              </div>
            </n-card>
          </n-gi>
          <n-gi>
            <n-card size="small" class="mini-stat">
              <div class="mini-stat-content">
                <span class="mini-stat-label">离职</span>
                <span class="mini-stat-value" style="color: #d4240e">-</span>
              </div>
            </n-card>
          </n-gi>
        </n-grid>

        <!-- 数据表格 -->
        <n-card class="table-card">
          <n-data-table
            :columns="columns"
            :data="tableData"
            :loading="tableLoading"
            :pagination="pagination"
            :row-key="(row) => row.id"
            :scroll-x="1400"
            :row-selection="permission.maintainFlag ? { checkedRowKeys: selectedRowKeys, 'onUpdate:checkedRowKeys': handleTableSelect } : undefined"
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </n-card>
      </n-spin>
    </n-layout-content>
  </n-layout>

  <!-- 新建/编辑弹窗 -->
  <n-modal
    v-model:show="modalVisible"
    preset="card"
    :title="isEdit ? '编辑员工档案' : '新建员工档案'"
    style="width: 900px; max-width: 90vw"
    :segmented="{ content: true, footer: true }"
    :mask-closable="false"
  >
    <n-spin :show="modalLoading">
      <n-grid :cols="3" :x-gap="16" :y-gap="12">
        <n-gi>
          <n-form-item label="姓名" required>
            <n-input v-model:value="currentEmployee.personnelName" placeholder="请输入姓名" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="工号">
            <n-input v-model:value="currentEmployee.no" placeholder="工号" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="性别">
            <n-select v-model:value="currentEmployee.gender" :options="GENDER_OPTIONS" placeholder="选择性别" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="手机号" required>
            <n-input v-model:value="currentEmployee.phone" placeholder="手机号码" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="邮箱" required>
            <n-input v-model:value="currentEmployee.email" placeholder="邮箱" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="身份证号" required>
            <n-input v-model:value="currentEmployee.idCard" placeholder="身份证号" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="民族">
            <n-input v-model:value="currentEmployee.nation" placeholder="民族" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="籍贯">
            <n-input v-model:value="currentEmployee.nativePlace" placeholder="籍贯" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="婚姻状态">
            <n-select v-model:value="currentEmployee.maritalStatus" :options="MARITAL_OPTIONS" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="学历">
            <n-input v-model:value="currentEmployee.education" placeholder="学历" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="毕业院校">
            <n-input v-model:value="currentEmployee.graduateSchool" placeholder="毕业院校" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="专业">
            <n-input v-model:value="currentEmployee.major" placeholder="专业" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="部门">
            <n-select
              v-model:value="currentEmployee.departmentId"
              :options="deptSelectData"
              placeholder="选择部门"
              clearable
            />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="岗位">
            <n-input v-model:value="currentEmployee.postName" placeholder="岗位" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="在职状态">
            <n-select v-model:value="currentEmployee.onJobStatus" :options="JOB_STATUS_OPTIONS" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="用户类型">
            <n-select v-model:value="currentEmployee.userType" :options="USER_TYPE_OPTIONS" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="合同类型">
            <n-select v-model:value="currentEmployee.contractType" :options="CONTRACT_TYPE_OPTIONS" />
          </n-form-item>
        </n-gi>
        <n-gi>
          <n-form-item label="薪资">
            <n-input-number
              v-model:value="currentEmployee.salary"
              placeholder="薪资"
              :min="0"
              style="width: 100%"
            />
          </n-form-item>
        </n-gi>
      </n-grid>
    </n-spin>
    <template #footer>
      <n-space justify="end">
        <n-button @click="handleCancelSave">取消</n-button>
        <n-button type="primary" :loading="modalLoading" @click="handleSave">保存</n-button>
      </n-space>
    </template>
  </n-modal>

  <!-- 开放编辑弹窗 -->
  <n-modal
    v-model:show="openEditVisible"
    preset="card"
    title="开放编辑配置"
    style="width: 500px"
    :mask-closable="false"
  >
    <n-spin :show="openEditLoading">
      <n-form label-placement="left" label-width="120">
        <n-form-item label="开放编辑时间">
          <n-space vertical>
            <n-input-number
              v-model:value="openEditForm.openUpTime"
              :min="1"
              :max="999"
              placeholder="天数"
            >
              <template #suffix>天</template>
            </n-input-number>
            <span class="form-tip">设置员工可编辑档案的时间范围</span>
          </n-space>
        </n-form-item>
        <n-form-item label="到期前提醒">
          <n-input-number
            v-model:value="openEditForm.expireTime"
            :min="0"
            :max="(openEditForm.openUpTime || 7) * 24 - 1"
            placeholder="小时"
          >
            <template #suffix>小时</template>
          </n-input-number>
          <span class="form-tip ml-8">未编辑时通知本人</span>
        </n-form-item>
        <n-form-item label="可修改历史数据">
          <n-switch v-model:value="allowHistory" />
          <span class="form-tip ml-8">允许员工修改已存在的信息</span>
        </n-form-item>
        <n-form-item label="只允许新增">
          <n-switch v-model:value="allowInsert" />
          <span class="form-tip ml-8">仅允许添加新信息，不允许修改</span>
        </n-form-item>
      </n-form>
    </n-spin>
    <template #footer>
      <n-space justify="end">
        <n-button @click="openEditVisible = false">取消</n-button>
        <n-button type="primary" :loading="openEditLoading" @click="handleSaveOpenEdit">
          保存配置
        </n-button>
      </n-space>
    </template>
  </n-modal>

  <!-- 详情查看弹窗 -->
  <n-modal
    v-model:show="detailVisible"
    preset="card"
    title="员工档案详情"
    style="width: 800px; max-width: 90vw"
    :mask-closable="false"
  >
    <n-spin :show="detailLoading">
      <n-descriptions label-placement="left" :column="2" bordered size="small">
        <n-descriptions-item label="工号">{{ currentDetail.no || '-' }}</n-descriptions-item>
        <n-descriptions-item label="姓名">{{ currentDetail.personnelName || '-' }}</n-descriptions-item>
        <n-descriptions-item label="部门">{{ currentDetail.departmentName || '-' }}</n-descriptions-item>
        <n-descriptions-item label="岗位">{{ currentDetail.postName || '-' }}</n-descriptions-item>
        <n-descriptions-item label="性别">
          {{ GENDER_OPTIONS.find(o => o.value === currentDetail.gender)?.label || '-' }}
        </n-descriptions-item>
        <n-descriptions-item label="手机">{{ currentDetail.phone || '-' }}</n-descriptions-item>
        <n-descriptions-item label="邮箱">{{ currentDetail.email || '-' }}</n-descriptions-item>
        <n-descriptions-item label="身份证">{{ currentDetail.idCard || '-' }}</n-descriptions-item>
        <n-descriptions-item label="民族">{{ currentDetail.nation || '-' }}</n-descriptions-item>
        <n-descriptions-item label="籍贯">{{ currentDetail.nativePlace || '-' }}</n-descriptions-item>
        <n-descriptions-item label="婚姻状态">
          {{ MARITAL_OPTIONS.find(o => o.value === currentDetail.maritalStatus)?.label || '-' }}
        </n-descriptions-item>
        <n-descriptions-item label="学历">{{ currentDetail.education || '-' }}</n-descriptions-item>
        <n-descriptions-item label="毕业院校">{{ currentDetail.graduateSchool || '-' }}</n-descriptions-item>
        <n-descriptions-item label="专业">{{ currentDetail.major || '-' }}</n-descriptions-item>
        <n-descriptions-item label="在职状态">
          {{ JOB_STATUS_OPTIONS.find(o => o.value === currentDetail.onJobStatus)?.label || '-' }}
        </n-descriptions-item>
        <n-descriptions-item label="入职日期">{{ currentDetail.entryDate || '-' }}</n-descriptions-item>
        <n-descriptions-item label="合同类型">
          {{ CONTRACT_TYPE_OPTIONS.find(o => o.value === currentDetail.contractType)?.label || '-' }}
        </n-descriptions-item>
        <n-descriptions-item label="薪资">{{ currentDetail.salary || '-' }}</n-descriptions-item>
      </n-descriptions>
    </n-spin>
    <template #footer>
      <n-space justify="end">
        <n-button @click="detailVisible = false">关闭</n-button>
        <n-button type="primary" @click="handleViewInNewWindow(currentDetail)">
          新窗口打开
        </n-button>
      </n-space>
    </template>
  </n-modal>

  <!-- 批量导入弹窗 -->
  <n-modal
    v-model:show="importVisible"
    preset="card"
    title="批量导入员工档案"
    style="width: 600px"
    :mask-closable="false"
  >
    <n-space vertical size="large">
      <!-- 下载模板 -->
      <n-space>
        <n-button size="small" @click="handleDownloadTemplate">
          <template #icon>
            <n-icon aria-hidden="true"><i class="i-ant-design-download-outlined" /></n-icon>
          </template>
          下载导入模板
        </n-button>
        <span class="form-tip">请先下载导入模板，按照模板格式填写数据</span>
      </n-space>

      <!-- 上传组件 -->
      <n-upload
        v-model:file-list="importFileList"
        :max="1"
        accept=".xlsx,.xls"
        @change="handleImportFileChange"
      >
        <n-button>
          <template #icon>
            <n-icon aria-hidden="true"><i class="i-ant-design-upload-outlined" /></n-icon>
          </template>
          选择文件
        </n-button>
      </n-upload>

      <!-- 导入结果 -->
      <n-alert v-if="importResult.show" :type="importResult.failCount > 0 ? 'warning' : 'success'">
        <template #header>导入结果</template>
        <n-space vertical>
          <n-space>
            <n-tag type="success">成功 {{ importResult.successCount }} 条</n-tag>
            <n-tag v-if="importResult.failCount > 0" type="error">失败 {{ importResult.failCount }} 条</n-tag>
          </n-space>
          <n-scrollbar v-if="importResult.failList.length > 0" style="max-height: 150px">
            <div v-for="(item, index) in importResult.failList" :key="index" class="fail-item">
              第{{ item.row }}行：{{ item.reason }}
            </div>
          </n-scrollbar>
        </n-space>
      </n-alert>
    </n-space>
    <template #footer>
      <n-space justify="end">
        <n-button @click="handleCloseImport">关闭</n-button>
        <n-button type="primary" :loading="importLoading" @click="handleImport">开始导入</n-button>
      </n-space>
    </template>
  </n-modal>
</template>

<style scoped>
.archives-layout {
  height: 100%;
}

.archives-content {
  padding: 16px;
  min-height: calc(100vh - 32px);
}

.sider-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #1a1a2e;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #e8eaec;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 20px;
  font-weight: 600;
  color: #1a1a2e;
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
}

.search-card {
  margin-bottom: 12px;
}

.advanced-search {
  margin-top: 8px;
}

.stat-row {
  margin-bottom: 12px;
}

.mini-stat-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.mini-stat-label {
  font-size: 13px;
  color: #86909c;
}

.mini-stat-value {
  font-size: 18px;
  font-weight: 700;
  color: #1a1a2e;
}

.table-card {
  margin-bottom: 16px;
}

.form-tip {
  font-size: 12px;
  color: #86909c;
  margin-left: 8px;
}

.ml-8 {
  margin-left: 8px;
}

.fail-item {
  font-size: 12px;
  color: #d4240e;
  padding: 4px 0;
}
</style>
