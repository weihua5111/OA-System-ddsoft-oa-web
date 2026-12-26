<script setup lang="ts">
/**
 * 合同管理列表页
 * FlowEngine 人事管理模块
 * 功能：合同列表、筛选、导出、详情查看
 */
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NText,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import dayjs from 'dayjs';
import {
  deleteContract,
  exportContractExcel,
  fetchContractList,
  fetchContractStats
} from '@/service/api/modules/personnel';
import { getDeptTree } from '@/service/api/im-contacts';
import {
  CONTRACT_STATUS_OPTIONS,
  CONTRACT_TYPE_OPTIONS,
  type ContractPO,
  type ContractQuery
} from '@/types/api/personnel';
</script>

<script lang="ts">
import ContractModal from './ContractModal.vue';
defineOptions({
  components: { ContractModal }
});

defineOptions({ name: 'PersonnelmanagementContract' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const tableLoading = ref(false);
const statsLoading = ref(false);
const searchExpanded = ref(false);

// 统计数据
const stats = reactive({
  formalCount: 0,
  tempCount: 0,
  internCount: 0,
  laborCount: 0,
  expiringCount: 0,
  expiredCount: 0
});

// 搜索表单
const searchForm = reactive<ContractQuery>({
  keyword: '',
  name: '',
  departmentId: undefined,
  post: undefined,
  type: undefined,
  status: undefined,
  startDate: undefined,
  endDate: undefined,
  YM: undefined,
  pageNum: 1,
  pageSize: 20
});

// 签订时间区间（仅 UI 状态，经 handleDateChange 映射到 startDate/endDate，不属于 ContractQuery）
const dateRange = ref<[number, number] | null>(null);

// 部门树数据
const deptOptions = ref<{ label: string; value: number; children?: any[] }[]>([]);

// 表格数据
const tableData = ref<ContractPO[]>([]);
const pagination = reactive<PaginationProps>({
  page: 1,
  pageSize: 20,
  // naive-ui 分页总数属性为 itemCount（PaginationProps 无 total 字段）
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  showQuickJumper: true,
  onUpdatePage: page => {
    pagination.page = page;
    searchForm.pageNum = page;
    loadData();
  },
  onUpdatePageSize: pageSize => {
    pagination.pageSize = pageSize;
    searchForm.pageSize = pageSize;
    pagination.page = 1;
    searchForm.pageNum = 1;
    loadData();
  }
});

// 总数
const totalCount = ref(0);

// 表格列配置
const columns: DataTableColumns<ContractPO> = [
  {
    title: '合同标题',
    key: 'title',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '姓名',
    key: 'name',
    width: 100
  },
  {
    title: '部门',
    key: 'departmentName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '入职日期',
    key: 'entryTime',
    width: 120
  },
  {
    title: '试用期（月）',
    key: 'probationTime',
    width: 100,
    render: row => row.probationTime ?? '-'
  },
  {
    title: '合同年限',
    key: 'numberOfYears',
    width: 100,
    render: row => (row.numberOfYears ? `${row.numberOfYears}年` : '-')
  },
  {
    title: '合同开始时间',
    key: 'startTime',
    width: 120
  },
  {
    title: '合同结束时间',
    key: 'endTime',
    width: 120
  },
  {
    title: '合同类型',
    key: 'type',
    width: 100,
    render: row => {
      const opt = CONTRACT_TYPE_OPTIONS.find(o => o.value === row.type);
      return opt?.label || row.type || '-';
    }
  },
  {
    title: '合同状态',
    key: 'status',
    width: 100,
    render: row => {
      const statusMap: Record<string, { type: 'error' | 'success' | 'warning'; text: string }> = {
        '0': { type: 'error', text: '已过期' },
        '1': { type: 'success', text: '正常' },
        '2': { type: 'warning', text: '即将过期' }
      };
      const config = statusMap[row.status || ''] || { type: 'default', text: '未知' };
      return h(NTag, { type: config.type, size: 'small' }, { default: () => config.text });
    }
  },
  {
    title: '合同附件',
    key: 'dataFileList',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => {
      const files = row.dataFileList || [];
      if (files.length === 0) return '-';
      const children: ReturnType<typeof h>[] = files.slice(0, 2).map((file, idx) =>
        h(
          'a',
          {
            key: idx,
            href: `/api${file.filePath}`,
            download: file.fileName,
            style: { marginRight: '8px', display: 'block' }
          },
          file.fileName
        )
      );
      if (files.length > 2) {
        children.push(h('span', { style: { color: '#666' } }, `+${files.length - 2} 个文件`));
      }
      return h('div', {}, children);
    }
  },
  {
    title: '说明备注',
    key: 'remarks',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => row.remarks || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 12 },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => handleView(row)
              },
              { default: () => '查看' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'info',
                text: true,
                onClick: () => handleSign(row)
              },
              { default: () => '签署' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'warning',
                text: true,
                onClick: () => handleEdit(row)
              },
              { default: () => '编辑' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '删除' }),
                default: () => '确认删除该合同？'
              }
            )
          ]
        }
      )
  }
];

// 弹窗状态
const modalVisible = ref(false);
const currentContract = ref<ContractPO | null>(null);

// 加载统计数据
async function loadStats() {
  statsLoading.value = true;
  try {
    const { data: res } = await fetchContractStats();
    if (res) {
      stats.formalCount = res.formalCount || 0;
      stats.tempCount = res.tempCount || 0;
      stats.internCount = res.internCount || 0;
      stats.laborCount = res.laborCount || 0;
      stats.expiringCount = res.expiringCount || 0;
      stats.expiredCount = res.expiredCount || 0;
    }
  } catch (e) {
    console.error('加载统计失败', e);
  } finally {
    statsLoading.value = false;
  }
}

// 加载表格数据
async function loadData() {
  tableLoading.value = true;
  try {
    const { data: res } = await fetchContractList(searchForm);
    if (res) {
      tableData.value = res.contractList || [];
      totalCount.value = res.totalCount || 0;
      pagination.page && (pagination.itemCount = res.totalCount || 0);
    }
  } catch (e) {
    message.error('加载数据失败');
  } finally {
    tableLoading.value = false;
  }
}

// 加载部门树
async function loadDeptTree() {
  try {
    const { data } = await getDeptTree();
    if (data) {
      deptOptions.value = formatDeptTree(data);
    }
  } catch (e) {
    console.error('加载部门失败', e);
  }
}

// 格式化部门树
function formatDeptTree(data: any[]): { label: string; value: number; children?: any[] }[] {
  return data.map(item => ({
    label: item.deptName,
    value: item.deptId,
    children: item.children ? formatDeptTree(item.children) : undefined
  }));
}

// 搜索
function handleSearch() {
  pagination.page = 1;
  searchForm.pageNum = 1;
  loadData();
}

// 重置搜索
function handleReset() {
  Object.assign(searchForm, {
    keyword: '',
    name: '',
    departmentId: undefined,
    post: undefined,
    type: undefined,
    status: undefined,
    startDate: undefined,
    endDate: undefined,
    YM: undefined
  });
  dateRange.value = null;
  handleSearch();
}

// 新建合同
function handleAdd() {
  currentContract.value = null;
  modalVisible.value = true;
}

// 查看详情
function handleView(row: ContractPO) {
  router.push(`/personnelmanagement/contract/${row.id}`);
}

// 编辑合同
function handleEdit(row: ContractPO) {
  currentContract.value = row;
  modalVisible.value = true;
}

// 签署合同
function handleSign(row: ContractPO) {
  dialog.info({
    title: '合同签署',
    content: `确认签署员工 "${row.name}" 的合同？`,
    positiveText: '确认签署',
    negativeText: '取消',
    onPositiveClick: async () => {
      message.success('签署功能开发中');
    }
  });
}

// 删除合同
async function handleDelete(row: ContractPO) {
  try {
    await deleteContract(row.id!);
    message.success('删除成功');
    loadData();
    loadStats();
  } catch (e) {
    message.error('删除失败');
  }
}

// 导出Excel
async function handleExport() {
  try {
    message.info('正在导出...');
    await exportContractExcel(searchForm);
    message.success('导出成功');
  } catch (e) {
    message.error('导出失败');
  }
}

// 日期范围选择
function handleDateChange(value: [number, number] | null) {
  if (value) {
    searchForm.startDate = dayjs(value[0]).format('YYYY-MM-DD');
    searchForm.endDate = dayjs(value[1]).format('YYYY-MM-DD');
  } else {
    searchForm.startDate = undefined;
    searchForm.endDate = undefined;
  }
}

// 合同创建/更新成功
function handleModalSuccess() {
  modalVisible.value = false;
  loadData();
  loadStats();
}

// 合同选择弹窗组件
const ContractModalRef = ref<any>(null);

// 打开合同编辑弹窗
function openContractModal(row?: ContractPO) {
  if (ContractModalRef.value) {
    ContractModalRef.value.open(row);
  }
}

onMounted(() => {
  loadStats();
  loadData();
  loadDeptTree();
});
</script>

<template>
  <div class="contract-list-container">
    <!-- 页面标题 -->
    <div class="page-header">
      <h1 class="page-title">
        <NIcon size="24" color="#18a058" aria-hidden="true">
          <i class="i-ant-design-file-text-outlined" />
        </NIcon>
        合同管理
      </h1>
      <NSpace>
        <NButton @click="handleExport">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-ant-design-download-outlined" /></NIcon>
          </template>
          导出
        </NButton>
        <NButton type="primary" @click="handleAdd">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
          </template>
          新建合同
        </NButton>
      </NSpace>
    </div>

    <!-- 统计卡片 -->
    <NGrid :cols="6" :x-gap="12" :y-gap="12" class="stat-grid">
      <NGi>
        <NCard
          size="small"
          class="stat-card"
          @click="
            searchForm.type = 'formal';
            handleSearch();
          "
        >
          <div class="stat-content">
            <div class="stat-value" style="color: #18a058">{{ stats.formalCount }}</div>
            <div class="stat-label">正式合同</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard
          size="small"
          class="stat-card"
          @click="
            searchForm.type = 'temp';
            handleSearch();
          "
        >
          <div class="stat-content">
            <div class="stat-value" style="color: #667eea">{{ stats.tempCount }}</div>
            <div class="stat-label">临时工合同</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard
          size="small"
          class="stat-card"
          @click="
            searchForm.type = 'intern';
            handleSearch();
          "
        >
          <div class="stat-content">
            <div class="stat-value" style="color: #d46b08">{{ stats.internCount }}</div>
            <div class="stat-label">实习协议</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard
          size="small"
          class="stat-card"
          @click="
            searchForm.type = 'labor';
            handleSearch();
          "
        >
          <div class="stat-content">
            <div class="stat-value" style="color: #722ed1">{{ stats.laborCount }}</div>
            <div class="stat-label">劳务合同</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard
          size="small"
          class="stat-card warning"
          @click="
            searchForm.status = '2';
            handleSearch();
          "
        >
          <div class="stat-content">
            <div class="stat-value" style="color: #d4240e">{{ stats.expiringCount }}</div>
            <div class="stat-label">45天内到期</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard
          size="small"
          class="stat-card danger"
          @click="
            searchForm.status = '0';
            handleSearch();
          "
        >
          <div class="stat-content">
            <div class="stat-value" style="color: #999">{{ stats.expiredCount }}</div>
            <div class="stat-label">已过期</div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 搜索区域 -->
    <NCard size="small" class="search-card">
      <NForm :model="searchForm" layout="inline" label-placement="left">
        <NGrid :cols="4" :x-gap="12" :y-gap="8" responsive="screen" item-responsive>
          <NGi span="1">
            <NFormItem label="姓名" path="name">
              <NInput v-model:value="searchForm.name" placeholder="输入姓名" clearable style="width: 100%" />
            </NFormItem>
          </NGi>
          <NGi span="1">
            <NFormItem label="部门" path="departmentId">
              <NCascader
                v-model:value="searchForm.departmentId"
                :options="deptOptions"
                placeholder="请选择"
                clearable
                check-strategy="child"
                style="width: 100%"
              />
            </NFormItem>
          </NGi>
          <NGi span="1">
            <NFormItem label="合同类型" path="type">
              <NSelect
                v-model:value="searchForm.type"
                :options="CONTRACT_TYPE_OPTIONS"
                placeholder="请选择"
                clearable
                style="width: 100%"
              />
            </NFormItem>
          </NGi>
          <NGi span="1">
            <NFormItem label="合同状态" path="status">
              <NSelect
                v-model:value="searchForm.status"
                :options="CONTRACT_STATUS_OPTIONS"
                placeholder="请选择"
                clearable
                style="width: 100%"
              />
            </NFormItem>
          </NGi>
          <NGi span="4">
            <NFormItem label="签订时间" path="dateRange">
              <NDatePicker
                v-model:value="dateRange"
                type="daterange"
                clearable
                style="width: 100%"
                @update:value="handleDateChange"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NSpace justify="end" style="margin-top: 8px">
          <NButton @click="handleReset">重置</NButton>
          <NButton type="primary" @click="handleSearch">搜索</NButton>
        </NSpace>
      </NForm>
    </NCard>

    <!-- 数据表格 -->
    <NCard>
      <NDataTable
        :columns="columns"
        :data="tableData"
        :loading="tableLoading"
        :pagination="pagination"
        :row-key="(row: ContractPO) => row.id || ''"
        :scroll-x="1800"
        striped
      />
    </NCard>

    <!-- 新建/编辑弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="card"
      :title="currentContract ? '编辑合同' : '新建合同'"
      style="width: 1100px; max-height: 90vh"
      :mask-closable="false"
      :segmented="{ content: true, footer: true }"
    >
      <ContractModal
        ref="ContractModalRef"
        :contract="currentContract"
        @success="handleModalSuccess"
        @cancel="modalVisible = false"
      />
    </NModal>
  </div>
</template>

<style scoped>
.contract-list-container {
  padding: 20px;
  min-height: calc(100vh - 120px);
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

.stat-grid {
  margin-bottom: 16px;
}

.stat-card {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-card.warning {
  background: linear-gradient(135deg, #fff9f3 0%, #fff5eb 100%);
}

.stat-card.danger {
  background: linear-gradient(135deg, #fff5f5 0%, #ffebeb 100%);
}

.stat-content {
  text-align: center;
}

.stat-value {
  font-size: 24px;
  font-weight: 700;
}

.stat-label {
  font-size: 13px;
  color: var(--text-3);
  margin-top: 4px;
}

.search-card {
  margin-bottom: 16px;
}
</style>
