<script setup lang="ts">
/**
 * 工资管理页面
 * FlowEngine 人事管理模块
 * 功能：工资单列表、新建、编辑、发布、删除、明细查看、导入导出
 * 支持：Excel导入（步骤向导）、导出模板、批量导出、筛选导出
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import {
  NButton, NCard, NDataTable, NDatePicker, NIcon, NModal, NSpace, NPopconfirm,
  NTag, NEmpty, NSpin, NGrid, NGi, NAlert, NInput, NSelect, useMessage,
  NDropdown, NBadge, NProgress, NStatistic, NDivider, NUpload, NUploadDragger,
  useDialog, NPopover, NTooltip, NDrawer, NDrawerContent, NCheckbox, NCheckboxGroup,
  NCard as NGridCard, NCollapse, NCollapseItem, NDateRangePicker, NButtonGroup,
  NModal as NExportModal, NForm, NFormItem, NColorPicker, NImage
} from 'naive-ui';
import type { DataTableColumns, UploadFileInfo } from 'naive-ui';
import { useRouter } from 'vue-router';
import {
  fetchWageList,
  fetchWage,
  saveWage,
  deleteWage,
  publishWage,
  fetchWageItems,
  saveWageItems,
  deleteWageItem,
  
  
  
  exportWage,
  
  
  
  } from '@/service/api/modules/personnel';
import type { WagePO, WageItemPO, WageQuery } from '@/types/api/personnel';
import AddWageModal from './components/AddWageModal.vue';
import EditWageModal from './components/EditWageModal.vue';
import ImportWageModal from './components/ImportWageModal.vue';

defineOptions({ name: 'PersonnelManagementWages' });

const message = useMessage();
const dialog = useDialog();
const router = useRouter();

const loading = ref(false);
const tableLoading = ref(false);

// 搜索筛选
const searchKeyword = ref('');
const searchMonth = ref<number | null>(null);
const searchMonthRange = ref<[number, number] | null>(null);
const searchStatus = ref<string | null>(null);
const searchDeptId = ref<number | null>(null);
const showAdvancedSearch = ref(false);

// 筛选后的数据
const filteredData = computed(() => {
  let data = tableData.value;
  if (searchKeyword.value) {
    const kw = searchKeyword.value.toLowerCase();
    data = data.filter(w =>
      (w.title?.toLowerCase().includes(kw)) ||
      (w.wageNo?.toLowerCase().includes(kw))
    );
  }
  if (searchStatus.value) {
    data = data.filter(w => w.status === searchStatus.value);
  }
  if (searchMonth.value) {
    const monthStr = new Date(searchMonth.value).toISOString().slice(0, 7);
    data = data.filter(w => w.wageMonth === monthStr);
  }
  return data;
});

// 表格数据
const tableData = ref<WagePO[]>([]);
const pagination = ref({ page: 1, pageSize: 20, total: 0 });

// 明细弹窗
const detailVisible = ref(false);
const detailLoading = ref(false);
const currentWage = ref<WagePO | null>(null);
const wageItems = ref<WageItemPO[]>([]);
const editingItemId = ref<string | null>(null);
const editingItem = ref<Partial<WageItemPO>>({});

// 新建弹窗
const createVisible = ref(false);
const createLoading = ref(false);
const newWageForm = ref<Partial<WagePO>>({});

// 编辑弹窗
const editModalVisible = ref(false);
const editingWage = ref<WagePO | null>(null);

// 导入弹窗
const importVisible = ref(false);
const importLoading = ref(false);
const importWageId = ref<string>('');
const importWageTitle = ref<string>('');

// 导出相关
const exportModalVisible = ref(false);
const exportLoading = ref(false);
const exportType = ref<'all' | 'selected' | 'filtered'>('filtered');
const selectedExportWages = ref<string[]>([]);
const exportFields = ref<string[]>([
  'personnelName', 'departmentName', 'attendanceDays', 'basePay', 'meritPay',
  'bonus', 'netPay', 'socialSecurity', 'providentFund', 'individualTax', 'realPay'
]);

// 导出字段选项
const exportFieldOptions = [
  { label: '姓名', value: 'personnelName' },
  { label: '部门', value: 'departmentName' },
  { label: '出勤天数', value: 'attendanceDays' },
  { label: '基本工资', value: 'basePay' },
  { label: '绩效工资', value: 'meritPay' },
  { label: '奖金', value: 'bonus' },
  { label: '加班费', value: 'overtimePay' },
  { label: '餐补', value: 'mealAllowance' },
  { label: '交通补贴', value: 'trafficAllowance' },
  { label: '通讯补贴', value: 'communicationAllowance' },
  { label: '岗位津贴', value: 'positionAllowance' },
  { label: '全勤奖', value: 'fullAttendanceAllowance' },
  { label: '应发合计', value: 'netPay' },
  { label: '社保扣款', value: 'socialSecurity' },
  { label: '公积金', value: 'providentFund' },
  { label: '个税', value: 'individualTax' },
  { label: '迟到扣款', value: 'lateDeduction' },
  { label: '缺勤扣款', value: 'absenceDeduction' },
  { label: '罚款', value: 'punishment' },
  { label: '其他扣款', value: 'otherDeduction' },
  { label: '实发工资', value: 'realPay' },
  { label: '备注', value: 'remarks' }
];

// 批量选择
const rowKeys = ref<string[]>([]);

// 统计
const stats = computed(() => ({
  total: tableData.value.length,
  published: tableData.value.filter(w => w.status === '1').length,
  draft: tableData.value.filter(w => w.status === '0').length,
  totalAmount: tableData.value
    .filter(w => w.status === '1')
    .reduce((s, w) => s + (w.totalAmount || 0), 0)
}));

// 状态选项
const statusOptions = [
  { label: '全部', value: null },
  { label: '草稿', value: '0' },
  { label: '已发布', value: '1' }
];

// 明细列
const wageItemColumns: DataTableColumns<WageItemPO> = [
  { title: '姓名', key: 'personnelName', width: 100, fixed: 'left' },
  { title: '部门', key: 'departmentName', width: 120 },
  { title: '出勤天数', key: 'attendanceDays', width: 90, align: 'center' },
  { title: '基本工资', key: 'basePay', width: 110, render: (r) => `¥${(r.basePay || 0).toFixed(2)}` },
  { title: '绩效工资', key: 'meritPay', width: 110, render: (r) => `¥${(r.meritPay || 0).toFixed(2)}` },
  { title: '奖金', key: 'bonus', width: 90, render: (r) => `¥${(r.bonus || 0).toFixed(2)}` },
  { title: '加班费', key: 'overtimePay', width: 90, render: (r) => `¥${(r.overtimePay || 0).toFixed(2)}` },
  { title: '餐补', key: 'mealAllowance', width: 90, render: (r) => `¥${(r.mealAllowance || 0).toFixed(2)}` },
  { title: '应发合计', key: 'netPay', width: 110, render: (r) => `¥${(r.netPay || 0).toFixed(2)}` },
  { title: '社保扣款', key: 'socialSecurity', width: 100, render: (r) => `¥${(r.socialSecurity || 0).toFixed(2)}` },
  { title: '公积金', key: 'providentFund', width: 100, render: (r) => `¥${(r.providentFund || 0).toFixed(2)}` },
  { title: '个税', key: 'individualTax', width: 90, render: (r) => `¥${(r.individualTax || 0).toFixed(2)}` },
  {
    title: '实发工资',
    key: 'realPay',
    width: 110,
    fixed: 'right',
    render: (r) => `¥${(r.realPay || 0).toFixed(2)}`,
    style: 'font-weight: 700; color: #18a058'
  }
];

// 主表列
const columns: DataTableColumns<WagePO> = [
  { type: 'selection', width: 50, fixed: 'left' },
  { title: '工资单号', key: 'wageNo', width: 180, ellipsis: { tooltip: true } },
  { title: '标题', key: 'title', width: 200, ellipsis: { tooltip: true } },
  { title: '工资月份', key: 'wageMonth', width: 110 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (row) =>
      h(NTag, { type: row.status === '1' ? 'success' : 'default', size: 'small' }, {
        default: () => row.status === '1' ? '已发布' : '草稿'
      })
  },
  { title: '员工人数', key: 'totalCount', width: 90, align: 'center' },
  {
    title: '工资总额',
    key: 'totalAmount',
    width: 130,
    render: (r) => `¥${((r.totalAmount || 0)).toFixed(2)}`,
    style: 'font-weight: 700'
  },
  { title: '发布人', key: 'publishByName', width: 100 },
  { title: '发布时间', key: 'publishTime', width: 160 },
  { title: '创建时间', key: 'createTime', width: 160 },
  {
    title: '操作',
    key: 'actions',
    width: 280,
    fixed: 'right',
    render: (row) => {
      const actions = [];
      // 查看明细
      actions.push(
        h(NButton, {
          size: 'small',
          type: 'primary',
          text: true,
          onClick: () => handleDetail(row)
        }, { default: () => '查看明细' })
      );
      // 草稿状态可编辑
      if (row.status === '0') {
        actions.push(
          h(NButton, {
            size: 'small',
            type: 'info',
            text: true,
            onClick: () => handleEditWage(row)
          }, { default: () => '编辑' })
        );
        actions.push(
          h(NButton, {
            size: 'small',
            type: 'success',
            text: true,
            onClick: () => handlePublish(row)
          }, { default: () => '发布' })
        );
        actions.push(
          h(NPopconfirm, {
            onPositiveClick: () => handleDelete(row.id!)
          }, {
            trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
            default: () => '确认删除该工资单？'
          })
        );
      }
      return h(NSpace, { size: 12 }, { default: () => actions });
    }
  }
];

// 加载数据
async function loadData() {
  tableLoading.value = true;
  try {
    const res = await fetchWageList({});
    tableData.value = res.data || [];
    pagination.value.total = filteredData.value.length;
  } catch {
    tableData.value = [];
  } finally {
    tableLoading.value = false;
  }
}

// 查看明细
async function handleDetail(row: WagePO) {
  detailLoading.value = true;
  detailVisible.value = true;
  currentWage.value = row;
  try {
    const res = await fetchWageItems(row.id!);
    wageItems.value = res.data || [];
  } catch {
    wageItems.value = [];
  } finally {
    detailLoading.value = false;
  }
}

// 发布
async function handlePublish(row: WagePO) {
  dialog.warning({
    title: '发布确认',
    content: `确定要发布工资单「${row.title}」吗？发布后将无法再修改。`,
    positiveText: '确认发布',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await publishWage(row.id!);
        message.success('发布成功');
        loadData();
      } catch {
        message.error('发布失败');
      }
    }
  });
}

// 删除
async function handleDelete(id: string) {
  try {
    await deleteWage(id);
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

// 编辑工资单
function handleEditWage(wage: WagePO) {
  editingWage.value = { ...wage };
  editModalVisible.value = true;
}

// 保存工资单修改
async function handleSaveWage(wage: WagePO) {
  try {
    await updateWage(wage.id!, wage);
    message.success('保存成功');
    editModalVisible.value = false;
    loadData();
  } catch {
    message.error('保存失败');
  }
}

// 新建工资单
async function handleCreate() {
  createLoading.value = true;
  try {
    const monthStr = newWageForm.value.wageMonth
      ? new Date(newWageForm.value.wageMonth).toISOString().slice(0, 7)
      : new Date().toISOString().slice(0, 7);
    await saveWage({
      wage: {
        title: `${monthStr} 月工资`,
        wageMonth: monthStr
      }
    });
    message.success('创建成功');
    createVisible.value = false;
    newWageForm.value = {};
    loadData();
  } catch {
    message.error('创建失败');
  } finally {
    createLoading.value = false;
  }
}

// 导出模板
async function handleExportTemplate() {
  try {
    await exportWageTemplate();
    message.success('模板导出成功');
  } catch {
    message.error('导出失败');
  }
}

// 打开导出弹窗
function handleOpenExportModal() {
  selectedExportWages.value = rowKeys.value;
  exportModalVisible.value = true;
}

// 执行导出
async function handleExport() {
  exportLoading.value = true;
  try {
    const params: any = {
      fields: exportFields.value
    };

    if (exportType.value === 'selected' && selectedExportWages.value.length > 0) {
      params.ids = selectedExportWages.value;
    } else if (exportType.value === 'filtered') {
      params.filters = {
        status: searchStatus.value,
        keyword: searchKeyword.value,
        month: searchMonth.value ? new Date(searchMonth.value).toISOString().slice(0, 7) : undefined
      };
    }

    await exportWages(params);
    message.success('导出成功');
    exportModalVisible.value = false;
  } catch {
    message.error('导出失败');
  } finally {
    exportLoading.value = false;
  }
}

// 导出单个工资单
async function handleExportWage(wageId: string) {
  try {
    await exportWage(wageId);
    message.success('导出成功');
  } catch {
    message.error('导出失败');
  }
}

// 打开导入弹窗
function handleImport(wageId: string, wageTitle?: string) {
  importWageId.value = wageId;
  importWageTitle.value = wageTitle || '';
  importVisible.value = true;
}

// 导入完成回调
function handleImportSuccess() {
  loadData();
  if (currentWage.value?.id === importWageId.value) {
    handleDetail(currentWage.value);
  }
}

// 重置筛选
function resetFilters() {
  searchKeyword.value = '';
  searchMonth.value = null;
  searchMonthRange.value = null;
  searchStatus.value = null;
  searchDeptId.value = null;
  rowKeys.value = [];
}

// 高级搜索切换
function toggleAdvancedSearch() {
  showAdvancedSearch.value = !showAdvancedSearch.value;
}

// 行选择变化
function handleRowKeysChange(keys: string[]) {
  rowKeys.value = keys;
}

// 全选/取消全选
function handleSelectAll(checked: boolean) {
  if (checked) {
    rowKeys.value = filteredData.value.map(w => w.id!);
  } else {
    rowKeys.value = [];
  }
}

onMounted(() => {
  loadData();
});

const formatMoney = (value?: number) => {
  return (value || 0).toFixed(2);
};

const formatWageSum = (items: any[], key: string) => {
  return items.reduce((s, i) => s + (i[key] || 0), 0).toFixed(2);
};

const formatTotalDeduction = (items: any[]) => {
  return items.reduce((s, i) => s + ((i.socialSecurity || 0) + (i.providentFund || 0) + (i.individualTax || 0)), 0).toFixed(2);
};

// 监听筛选变化
watch([searchKeyword, searchMonth, searchStatus], () => {
  pagination.value.page = 1;
  pagination.value.total = filteredData.value.length;
});
</script>

<template>
  <div class="wages-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1 class="page-title">
        <n-icon size="24" color="#18a058" aria-hidden="true"><i class="i-ant-design-wallet-outlined" /></n-icon>
        工资管理
      </h1>
      <n-space>
        <NButton @click="resetFilters">
          <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-clear-outlined" /></n-icon></template>
          重置
        </NButton>
        <NButton @click="handleOpenExportModal" :disabled="tableData.length === 0">
          <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-upload-outlined" /></n-icon></template>
          批量导出
        </NButton>
        <NButton @click="handleExportTemplate">
          <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-download-outlined" /></n-icon></template>
          导出模板
        </NButton>
        <NButton type="primary" @click="createVisible = true">
          <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></n-icon></template>
          新建工资单
        </NButton>
      </n-space>
    </div>

    <!-- 统计卡片 -->
    <n-grid :cols="4" :x-gap="12" :y-gap="12" class="stat-row">
      <n-gi>
        <n-card size="small" class="mini-stat">
          <div class="mini-stat-content">
            <span class="mini-stat-label">工资单总数</span>
            <span class="mini-stat-value">{{ stats.total }}</span>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card size="small" class="mini-stat">
          <div class="mini-stat-content">
            <span class="mini-stat-label">已发布</span>
            <span class="mini-stat-value" style="color: #18a058">{{ stats.published }}</span>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card size="small" class="mini-stat">
          <div class="mini-stat-content">
            <span class="mini-stat-label">草稿</span>
            <span class="mini-stat-value" style="color: #86909c">{{ stats.draft }}</span>
          </div>
        </n-card>
      </n-gi>
      <n-gi>
        <n-card size="small" class="mini-stat">
          <div class="mini-stat-content">
            <span class="mini-stat-label">已发布总额</span>
            <span class="mini-stat-value" style="color: #667eea">
              ¥{{ formatMoney(stats.totalAmount) }}
            </span>
          </div>
        </n-card>
      </n-gi>
    </n-grid>

    <!-- 筛选栏 -->
    <n-card size="small" class="filter-card">
      <n-grid :cols="4" :x-gap="12">
        <n-gi>
          <div class="filter-item">
            <label>关键词</label>
            <n-input
              v-model:value="searchKeyword"
              placeholder="搜索标题/单号"
              clearable
            />
          </div>
        </n-gi>
        <n-gi>
          <div class="filter-item">
            <label>工资月份</label>
            <n-date-picker
              v-model:value="searchMonth"
              type="month"
              style="width: 100%"
              placeholder="选择月份"
              clearable
            />
          </div>
        </n-gi>
        <n-gi>
          <div class="filter-item">
            <label>状态</label>
            <n-select
              v-model:value="searchStatus"
              :options="statusOptions"
              placeholder="选择状态"
              clearable
            />
          </div>
        </n-gi>
        <n-gi>
          <div class="filter-item">
            <label>已选</label>
            <div class="selected-info">
              <n-badge :value="rowKeys.length" :max="99" />
              <n-button text @click="rowKeys = []" v-if="rowKeys.length > 0" style="margin-left: 8px">
                清空
              </n-button>
            </div>
          </div>
        </n-gi>
      </n-grid>
    </n-card>

    <!-- 提示 -->
    <n-alert type="info" class="tips-alert">
      工资单创建后，需要导入员工工资数据（Excel），确认无误后点击「发布」即可向员工公示。草稿状态可编辑和删除。
    </n-alert>

    <!-- 数据表格 -->
    <n-card>
      <template #header-extra>
        <n-space>
          <n-button size="small" @click="handleSelectAll(false)" v-if="rowKeys.length > 0">
            取消全选
          </n-button>
          <n-button size="small" type="info" @click="handleSelectAll(true)" v-if="rowKeys.length === 0">
            全选
          </n-button>
        </n-space>
      </template>
      <n-data-table
        :columns="columns"
        :data="filteredData"
        :loading="tableLoading"
        :pagination="pagination"
        :scroll-x="1400"
        :row-key="(row: WagePO) => row.id"
        :row-selection="{ checkedRowKeys: rowKeys, onUpdate:checked => rowKeys = checked }"
        striped
      />
    </n-card>

    <!-- 明细弹窗 -->
    <n-modal
      v-model:show="detailVisible"
      :title="`工资明细 - ${currentWage?.title || ''}`"
      preset="card"
      style="width: 1400px; max-width: 95vw"
      :mask-closable="false"
    >
      <template #header-extra>
        <n-space>
          <n-button
            v-if="currentWage?.status === '0'"
            type="primary"
            size="small"
            @click="handleImport(currentWage!.id!, currentWage!.title)"
          >
            <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-upload-outlined" /></n-icon></template>
            导入数据
          </n-button>
          <n-button size="small" @click="handleExportWage(currentWage!.id!)">
            <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-download-outlined" /></n-icon></template>
            导出
          </n-button>
        </n-space>
      </template>

      <n-spin :show="detailLoading">
        <div v-if="wageItems.length > 0" class="detail-summary">
          <n-grid :cols="4" :x-gap="12">
            <n-gi>
              <div class="summary-item">
                <span class="label">员工人数</span>
                <span class="value">{{ wageItems.length }}</span>
              </div>
            </n-gi>
            <n-gi>
              <div class="summary-item">
                <span class="label">应发总额</span>
                <span class="value income">¥{{ formatWageSum(wageItems, 'netPay') }}</span>
              </div>
            </n-gi>
            <n-gi>
              <div class="summary-item">
                <span class="label">扣款总额</span>
                <span class="value expense">¥{{ formatTotalDeduction(wageItems) }}</span>
              </div>
            </n-gi>
            <n-gi>
              <div class="summary-item">
                <span class="label">实发总额</span>
                <span class="value total">¥{{ formatWageSum(wageItems, 'realPay') }}</span>
              </div>
            </n-gi>
          </n-grid>
        </div>

        <n-data-table
          :columns="wageItemColumns"
          :data="wageItems"
          :pagination="false"
          :scroll-x="1800"
          size="small"
          :bordered="true"
          striped
        />

        <div v-if="wageItems.length === 0" style="padding: 40px; text-align: center">
          <n-empty description="暂无工资明细数据">
            <template #extra>
              <n-button
                v-if="currentWage?.status === '0'"
                type="primary"
                @click="handleImport(currentWage!.id!, currentWage!.title)"
              >
                导入员工工资
              </n-button>
            </template>
          </n-empty>
        </div>
      </n-spin>
    </n-modal>

    <!-- 新建弹窗 -->
    <n-modal
      v-model:show="createVisible"
      title="新建工资单"
      preset="card"
      style="width: 480px"
    >
      <n-form label-placement="left" label-width="100">
        <n-form-item label="工资标题">
          <n-input v-model:value="newWageForm.title" placeholder="如：2026年4月工资单" />
        </n-form-item>
        <n-form-item label="工资月份">
          <n-date-picker
            v-model:formatted-value="newWageForm.wageMonth"
            type="month"
            style="width: 100%"
            placeholder="选择月份"
            value-format="yyyy-MM"
          />
        </n-form-item>
        <n-form-item label="发放说明">
          <n-input
            v-model:value="newWageForm.description"
            type="textarea"
            :rows="3"
            placeholder="填写本次工资发放说明..."
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <n-space justify="end">
          <n-button @click="createVisible = false">取消</n-button>
          <n-button type="primary" :loading="createLoading" @click="handleCreate">创建</n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 编辑工资单弹窗 -->
    <EditWageModal
      v-model:visible="editModalVisible"
      :wage="editingWage"
      @success="loadData"
    />

    <!-- 导入弹窗 -->
    <ImportWageModal
      v-model:visible="importVisible"
      :wage-id="importWageId"
      :wage-title="importWageTitle"
      @success="handleImportSuccess"
    />

    <!-- 导出弹窗 -->
    <n-modal
      v-model:show="exportModalVisible"
      title="导出工资数据"
      preset="card"
      style="width: 600px"
    >
      <n-form label-placement="left" label-width="100">
        <n-form-item label="导出范围">
          <n-radio-group v-model:value="exportType" name="exportType">
            <n-radio-button value="all">全部数据</n-radio-button>
            <n-radio-button value="selected" :disabled="rowKeys.length === 0">
              已选择 ({{ rowKeys.length }})
            </n-radio-button>
            <n-radio-button value="filtered">筛选结果</n-radio-button>
          </n-radio-group>
        </n-form-item>

        <n-form-item label="导出字段">
          <n-checkbox-group v-model:value="exportFields">
            <n-grid :cols="2" :x-gap="8" :y-gap="8">
              <n-gi v-for="opt in exportFieldOptions" :key="opt.value">
                <n-checkbox :value="opt.value" :label="opt.label" />
              </n-gi>
            </n-grid>
          </n-checkbox-group>
        </n-form-item>

        <n-form-item label="已选字段">
          <n-tag
            v-for="field in exportFields"
            :key="field"
            size="small"
            closable
            @close="exportFields = exportFields.filter(f => f !== field)"
            style="margin-right: 4px"
          >
            {{ exportFieldOptions.find(o => o.value === field)?.label }}
          </n-tag>
          <n-button
            text
            type="primary"
            size="small"
            @click="exportFields = exportFieldOptions.map(o => o.value)"
          >
            全选
          </n-button>
        </n-form-item>
      </n-form>

      <template #footer>
        <n-space justify="end">
          <n-button @click="exportModalVisible = false">取消</n-button>
          <n-button
            type="primary"
            :loading="exportLoading"
            @click="handleExport"
          >
            <template #icon><n-icon aria-hidden="true"><i class="i-ant-design-download-outlined" /></n-icon></template>
            确认导出
          </n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.wages-container {
  padding: 20px;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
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

.filter-card {
  margin-bottom: 12px;
}

.filter-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.filter-item label {
  font-size: 13px;
  color: #86909c;
}

.selected-info {
  display: flex;
  align-items: center;
}

.tips-alert {
  margin-bottom: 12px;
}

.detail-summary {
  background: var(--surface-bg-color);
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 16px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.summary-item .label {
  font-size: 13px;
  color: #86909c;
}

.summary-item .value {
  font-size: 18px;
  font-weight: 700;
  color: #1a1a2e;
}

.summary-item .value.income {
  color: #18a058;
}

.summary-item .value.expense {
  color: #d4240e;
}

.summary-item .value.total {
  color: #667eea;
}
</style>
