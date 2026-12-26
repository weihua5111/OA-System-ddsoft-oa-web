<script setup lang="ts">
/**
 * 合同列表页面
 *
 * 功能：
 * 1. 合同状态统计概览
 * 2. 多条件筛选（姓名、部门、岗位、合同类型、签订时间）
 * 3. 合同列表展示（编号、标题、甲乙丙丁方、金额、状态等）
 * 4. 新建、编辑、删除、查看合同
 * 5. 导出、导入合同
 *
 * @author chenweihua
 * @version 1.0.0
 */
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
// NDropdownItem 在 naive-ui 2.45 不存在，本文件模板也未使用下拉项子组件，故删除该无效导入
import {
  NAvatar,
  NButton,
  NButtonGroup,
  NCard,
  NDataTable,
  NDatePicker,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NPopover,
  NProgress,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useLoadingBar,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormRules, SelectOption } from 'naive-ui';
import dayjs from 'dayjs';
import {
  AddOutline,
  ArrowDownOutline,
  ArrowUpOutline,
  CloudDownloadOutline,
  CloudUploadOutline,
  RefreshOutline,
  SearchOutline
} from '@vicons/ionicons5';

// 引入API和类型
import {
  CONTRACT_STATUS_MAP,
  CONTRACT_TYPE_OPTIONS,
  type Contract,
  type ContractQuery,
  type ContractStatItem,
  type ContractStatus,
  type ContractType,
  PAYMENT_TYPE_OPTIONS,
  type PaymentType,
  fetchContractDelete,
  fetchContractDetail,
  fetchContractExport,
  fetchContractList,
  fetchContractStatList,
  fetchContractTypeDict
} from '@/service/api/oa';
import { getLocale } from '@/utils/format';

const props = withDefaults(defineProps<Props>(), {
  mode: 'list',
  selectedIds: () => []
});

// Emits定义
const emit = defineEmits<{
  (e: 'select', contract: Contract): void;
  (e: 'batch-select', contracts: Contract[]): void;
}>();

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

// Props定义
interface Props {
  mode?: 'list' | 'select';
  selectedIds?: string[];
}

// 路由
const router = useRouter();
const route = useRoute();

// 消息实例
const message = useMessage();
const dialog = useDialog();
const loadingBar = useLoadingBar();

// 状态定义

/** 加载状态 */
const loading = ref(false);

/** 表格加载状态 */
const tableLoading = ref(false);

/** 高级搜索展开状态 */
const advanced = ref(false);

/** 合同列表数据 */
const contractList = ref<Contract[]>([]);

/** 合同统计列表 */
const statList = ref<ContractStatItem[]>([]);

/** 合同类型选项 */
const contractTypeOptions = ref<SelectOption[]>([
  { label: '正式合同', value: 1 },
  { label: '临时合同', value: 2 },
  { label: '编外合同', value: 3 }
]);

/** 岗位选项 */
const postOptions = ref<SelectOption[]>([]);

/** 部门树选项 */
const deptOptions = ref<SelectOption[]>([]);

/** 统计卡片颜色 */
const statColors = ['#00a744', '#00a744', '#00a744', '#ff0000', '#ff8000'];

/** 分页信息 */
const pagination = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  pageSizes: [10, 20, 30, 50]
});

/** 搜索参数 */
const searchParams = reactive<{
  keyword: string;
  name: string;
  status: ContractStatus | '';
  type: ContractType | null;
  paymentType: PaymentType | null;
  principalName: string;
  principalOffice: string;
  principalPost: string;
  startSignTime: number | null;
  endSignTime: number | null;
  signYear: string;
  signMonth: string;
}>({
  keyword: '',
  name: '',
  status: '',
  type: null,
  paymentType: null,
  principalName: '',
  principalOffice: '',
  principalPost: '',
  startSignTime: null,
  endSignTime: null,
  signYear: String(dayjs().year()),
  signMonth: ''
});

/** 搜索时间范围 */
const signDateRange = ref<[number, number] | null>(null);

/** 定时器（防抖） */
let searchTimer: ReturnType<typeof setTimeout> | null = null;

/** 年份选项 */
const yearOptions = computed(() => {
  const currentYear = dayjs().year();
  const years: SelectOption[] = [];
  for (let i = currentYear - 5; i <= currentYear + 1; i++) {
    years.push({ label: String(i), value: String(i) });
  }
  return years;
});

/** 月份选项 */
const monthOptions: SelectOption[] = [
  { label: '1月', value: '1' },
  { label: '2月', value: '2' },
  { label: '3月', value: '3' },
  { label: '4月', value: '4' },
  { label: '5月', value: '5' },
  { label: '6月', value: '6' },
  { label: '7月', value: '7' },
  { label: '8月', value: '8' },
  { label: '9月', value: '9' },
  { label: '10月', value: '10' },
  { label: '11月', value: '11' },
  { label: '12月', value: '12' }
];

// 表格列定义

/** 表格列 */
const columns: DataTableColumns<Contract> = [
  ...(props.mode === 'select'
    ? [
        {
          type: 'selection' as const,
          width: 50,
          fixed: 'left' as const
        }
      ]
    : []),
  {
    title: '合同编号',
    key: 'contractNo',
    width: 140,
    fixed: 'left',
    ellipsis: { tooltip: true }
  },
  {
    title: '合同标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true },
    render: row => h('strong', row.title || row.name)
  },
  {
    title: '负责人',
    key: 'principalName',
    width: 100,
    render: row => {
      if (!row.principalName) return '-';
      return h(
        NPopover,
        { trigger: 'hover', placement: 'right' },
        {
          trigger: () =>
            h('div', { class: 'user-info-cell' }, [
              h(NAvatar, {
                size: 'small',
                src: row.principalImage,
                round: true,
                style: 'margin-right: 6px; vertical-align: middle;'
              }),
              h('span', { style: 'vertical-align: middle;' }, row.principalName)
            ]),
          default: () =>
            h('div', { style: 'padding: 4px;' }, [
              h('div', `姓名: ${row.principalName}`),
              h('div', `工号: ${row.principal}`)
            ])
        }
      );
    }
  },
  {
    title: '履行状态',
    key: 'status',
    width: 100,
    render: row => {
      const statusConfig = CONTRACT_STATUS_MAP[row.status] || { label: row.status, color: 'default' };
      return h(NTag, { type: statusConfig.color as any, size: 'small' }, { default: () => statusConfig.label });
    }
  },
  {
    title: '开始时间',
    key: 'startTime',
    width: 120,
    render: row => (row.startTime ? dayjs(row.startTime).format('YYYY-MM-DD') : '-')
  },
  {
    title: '结束时间',
    key: 'endTime',
    width: 120,
    render: row => (row.endTime ? dayjs(row.endTime).format('YYYY-MM-DD') : '-')
  },
  {
    title: '甲方',
    key: 'partyA',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '乙方',
    key: 'partyB',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '丙方',
    key: 'partyC',
    width: 100,
    ellipsis: { tooltip: true },
    render: row => row.partyC || '-'
  },
  {
    title: '丁方',
    key: 'partyD',
    width: 100,
    ellipsis: { tooltip: true },
    render: row => row.partyD || '-'
  },
  {
    title: '签署日期',
    key: 'signTime',
    width: 120,
    render: row => (row.signTime ? dayjs(row.signTime).format('YYYY-MM-DD') : '-')
  },
  {
    title: '付款类型',
    key: 'paymentType',
    width: 80,
    render: row => (row.paymentType === 1 ? '收款' : row.paymentType === 2 ? '付款' : '-')
  },
  {
    title: '合同类型',
    key: 'type',
    width: 100,
    render: row => {
      const typeMap: Record<number, string> = { 1: '正式合同', 2: '临时合同', 3: '编外合同' };
      return typeMap[row.type] || '-';
    }
  },
  {
    title: '签订状态',
    key: 'signStatus',
    width: 100,
    render: row => {
      const signMap: Record<string, string> = { unsigned: '未签署', signed: '已签署', cancelled: '已取消' };
      return signMap[row.signStatus || ''] || '-';
    }
  },
  {
    title: '已付金额',
    key: 'payment',
    width: 100,
    render: row => `¥${(row.payment || 0).toLocaleString(getLocale())}`
  },
  {
    title: '已收金额',
    key: 'gathering',
    width: 100,
    render: row => `¥${(row.gathering || 0).toLocaleString(getLocale())}`
  },
  {
    title: '合同总金额',
    key: 'contractMoney',
    width: 120,
    render: row => `¥${(row.contractMoney || row.amount || 0).toLocaleString(getLocale())}`
  },
  {
    title: '合同附件',
    key: 'fileList',
    width: 150,
    ellipsis: { tooltip: true },
    render: row => {
      if (!row.fileList || row.fileList.length === 0) return '-';
      return h('span', {}, row.fileList.map(f => f.fileName).join(', '));
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row => {
      if (props.mode === 'select') {
        return h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            onClick: () => handleSelect(row)
          },
          { default: () => '选择' }
        );
      }
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                quaternary: true,
                onClick: () => handleView(row)
              },
              { default: () => '查看' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                type: 'info',
                quaternary: true,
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
                trigger: () =>
                  h(
                    NButton,
                    {
                      size: 'tiny',
                      type: 'error',
                      quaternary: true
                    },
                    { default: () => '删除' }
                  ),
                default: () => '确定删除该合同吗？'
              }
            )
          ]
        }
      );
    }
  }
];

// 计算属性

/** 状态选项 */
const statusOptions = computed(() => [
  { label: '全部状态', value: '' },
  { label: '草稿', value: 'draft' },
  { label: '待审批', value: 'pending' },
  { label: '已通过', value: 'approved' },
  { label: '已签署', value: 'signed' },
  { label: '已到期', value: 'expired' },
  { label: '已终止', value: 'terminated' }
]);

/** 筛选后的合同列表 */
const filteredContracts = computed(() => {
  let result = [...contractList.value];

  // 关键词筛选
  if (searchParams.keyword) {
    const keyword = searchParams.keyword.toLowerCase();
    result = result.filter(
      c =>
        (c.title && c.title.toLowerCase().includes(keyword)) ||
        (c.name && c.name.toLowerCase().includes(keyword)) ||
        c.contractNo.toLowerCase().includes(keyword)
    );
  }

  return result;
});

// 方法定义

/**
 * 加载合同列表
 */
async function loadContractList() {
  tableLoading.value = true;
  try {
    const params: ContractQuery = {
      pageNo: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchParams.keyword || undefined,
      name: searchParams.name || undefined,
      status: searchParams.status || undefined,
      type: searchParams.type || undefined,
      paymentType: searchParams.paymentType || undefined,
      principalName: searchParams.principalName || undefined,
      principalOffice: searchParams.principalOffice || undefined,
      principalPost: searchParams.principalPost || undefined,
      startSignTime: searchParams.startSignTime ? dayjs(searchParams.startSignTime).format('YYYY-MM-DD') : undefined,
      endSignTime: searchParams.endSignTime ? dayjs(searchParams.endSignTime).format('YYYY-MM-DD') : undefined,
      signYear: searchParams.signYear || undefined,
      signMonth: searchParams.signMonth || undefined
    };

    const { data, error } = await fetchContractList(params);
    if (error || !data) {
      contractList.value = [];
      pagination.itemCount = 0;
      return;
    }
    contractList.value = data.list;
    pagination.itemCount = data.total;
  } catch (error) {
    message.error('加载合同列表失败');
    console.error('Contract list load error:', error);
  } finally {
    tableLoading.value = false;
  }
}

/**
 * 加载合同统计
 */
async function loadContractStat() {
  try {
    const { data, error } = await fetchContractStatList();
    statList.value = error || !data ? [] : data;
  } catch (error) {
    console.error('Contract stat load error:', error);
  }
}

/**
 * 搜索处理（防抖300ms）
 */
function handleSearch() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    pagination.page = 1;
    loadContractList();
  }, 300);
}

/**
 * 重置搜索
 */
function handleReset() {
  searchParams.keyword = '';
  searchParams.name = '';
  searchParams.status = '';
  searchParams.type = null;
  searchParams.paymentType = null;
  searchParams.principalName = '';
  searchParams.principalOffice = '';
  searchParams.principalPost = '';
  searchParams.startSignTime = null;
  searchParams.endSignTime = null;
  signDateRange.value = null;
  pagination.page = 1;
  loadContractList();
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  loadingBar.start();
  try {
    await loadContractList();
    await loadContractStat();
    message.success('刷新成功');
  } finally {
    loadingBar.finish();
  }
}

/**
 * 切换高级搜索
 */
function toggleAdvanced() {
  advanced.value = !advanced.value;
}

/**
 * 签署日期范围变化
 */
function handleDateRangeChange(value: [number, number] | null) {
  if (value && value.length === 2) {
    searchParams.startSignTime = value[0];
    searchParams.endSignTime = value[1];
  } else {
    searchParams.startSignTime = null;
    searchParams.endSignTime = null;
  }
  handleSearch();
}

/**
 * 查看合同详情
 */
function handleView(contract: Contract) {
  router.push({ name: 'oa_contract_detail', params: { id: contract.id } });
}

/**
 * 编辑合同
 */
function handleEdit(contract: Contract) {
  router.push({ name: 'oa_contract_add', query: { id: contract.id, type: 'edit' } });
}

/**
 * 删除合同
 */
async function handleDelete(contract: Contract) {
  try {
    await fetchContractDelete(contract.id);
    message.success('删除成功');
    loadContractList();
    loadContractStat();
  } catch (error) {
    message.error('删除失败');
  }
}

/**
 * 新建合同
 */
function handleAdd() {
  router.push({ name: 'oa_contract_add', query: { type: 'add' } });
}

/**
 * 选择合同（选择模式）
 */
function handleSelect(contract: Contract) {
  emit('select', contract);
}

/**
 * 导出合同
 */
async function handleExport() {
  try {
    const { data: blob, error } = await fetchContractExport({
      keyword: searchParams.keyword || undefined,
      status: searchParams.status || undefined,
      type: searchParams.type || undefined
    });
    if (error || !blob) {
      message.error('导出失败');
      return;
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `合同列表_${dayjs().format('YYYYMMDDHHmmss')}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
    message.success('导出成功');
  } catch (error) {
    message.error('导出失败');
  }
}

/**
 * 分页变化
 */
function handlePageChange(page: number) {
  pagination.page = page;
  loadContractList();
}

/**
 * 每页条数变化
 */
function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadContractList();
}

/**
 * 统计卡片点击
 */
function handleStatClick(stat: ContractStatItem) {
  searchParams.status = getStatusByName(stat.name);
  handleSearch();
}

/**
 * 根据统计名称获取状态
 */
function getStatusByName(name: string): ContractStatus {
  const statusMap: Record<string, ContractStatus> = {
    履行中合同: 'signed',
    有风险合同: 'terminated',
    已违约合同: 'terminated',
    即将到期合同: 'expired',
    已到期合同: 'expired'
  };
  return statusMap[name] || '';
}

// 监听器

/**
 * 监听路由变化
 */
watch(
  () => route.query,
  query => {
    if (query.status) {
      searchParams.status = query.status as ContractStatus;
    }
    if (query.refresh) {
      loadContractList();
      loadContractStat();
    }
  },
  { immediate: true }
);

// 生命周期

onMounted(async () => {
  loading.value = true;
  try {
    await Promise.all([loadContractList(), loadContractStat()]);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="contract-list-container">
    <!-- 统计卡片区域 -->
    <NGrid :cols="5" :x-gap="12" class="stats-grid">
      <NGi v-for="(stat, index) in statList" :key="stat.id">
        <NCard class="stat-card" hoverable @click="handleStatClick(stat)">
          <div class="stat-content">
            <div class="stat-progress">
              <NProgress
                type="circle"
                :percentage="stat.percent"
                :stroke-width="8"
                :width="70"
                :color="statColors[index] || '#00a744'"
              />
            </div>
            <div class="stat-info">
              <div class="stat-value" :style="{ color: statColors[index] || '#00a744' }">
                ¥{{ formatNumber(stat.num) }}
              </div>
              <div class="stat-name">{{ stat.name }}</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 主内容区域 -->
    <NCard class="main-card" :bordered="false">
      <!-- 搜索筛选区 -->
      <div class="search-bar">
        <NSpace vertical :size="12">
          <!-- 基础搜索行 -->
          <NSpace wrap :size="[12, 12]">
            <NInput
              v-model:value="searchParams.keyword"
              placeholder="搜索合同编号/标题"
              clearable
              style="width: 180px"
              @input="handleSearch"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NInput>

            <NInput
              v-model:value="searchParams.name"
              placeholder="姓名"
              clearable
              style="width: 120px"
              @input="handleSearch"
            />

            <NSelect
              v-model:value="searchParams.type"
              :options="contractTypeOptions"
              placeholder="合同类型"
              clearable
              style="width: 120px"
              @update:value="handleSearch"
            />

            <NSelect
              v-model:value="searchParams.status"
              :options="statusOptions"
              placeholder="合同状态"
              clearable
              style="width: 120px"
              @update:value="handleSearch"
            />

            <NButton type="primary" @click="handleSearch">
              <template #icon>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
              搜索
            </NButton>

            <NButton @click="toggleAdvanced">
              {{ advanced ? '收起' : '展开' }}
              <template #icon>
                <NIcon :component="advanced ? ArrowUpOutline : ArrowDownOutline" aria-hidden="true" />
              </template>
            </NButton>

            <!-- 操作按钮 -->
            <NSpace style="margin-left: auto">
              <NButton type="primary" @click="handleAdd">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                新建合同
              </NButton>

              <NButtonGroup>
                <NButton @click="handleExport">
                  <template #icon>
                    <NIcon :component="CloudDownloadOutline" aria-hidden="true" />
                  </template>
                  导出
                </NButton>
                <NButton>
                  <template #icon>
                    <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                  </template>
                  导入
                </NButton>
              </NButtonGroup>
            </NSpace>
          </NSpace>

          <!-- 高级搜索区域 -->
          <NSpace v-if="advanced" wrap :size="[12, 12]">
            <NSelect
              v-model:value="searchParams.paymentType"
              :options="PAYMENT_TYPE_OPTIONS"
              placeholder="付款类型"
              clearable
              style="width: 120px"
              @update:value="handleSearch"
            />

            <NSelect
              v-model:value="searchParams.principalPost"
              :options="postOptions"
              placeholder="岗位"
              clearable
              style="width: 120px"
              @update:value="handleSearch"
            />

            <NSelect
              v-model:value="searchParams.signYear"
              :options="yearOptions"
              placeholder="签订年份"
              clearable
              style="width: 100px"
              @update:value="handleSearch"
            />

            <NSelect
              v-model:value="searchParams.signMonth"
              :options="monthOptions"
              placeholder="签订月份"
              clearable
              style="width: 100px"
              @update:value="handleSearch"
            />

            <NDatePicker
              v-model:value="signDateRange"
              type="daterange"
              placeholder="签订时间"
              clearable
              style="width: 260px"
              @update:value="handleDateRangeChange"
            />

            <NButton @click="handleReset">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
              重置
            </NButton>
          </NSpace>
        </NSpace>
      </div>

      <!-- 表格区域 -->
      <div class="table-container">
        <NDataTable
          :columns="columns"
          :data="filteredContracts"
          :loading="tableLoading"
          :pagination="pagination"
          :row-key="(row: Contract) => row.id"
          :scroll-x="2000"
          :max-height="600"
          striped
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.contract-list-container {
  padding: 16px;
  min-height: 100%;
}

/* 统计卡片 */
.stats-grid {
  margin-bottom: 12px;
}

.stat-card {
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  border-radius: 8px;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-progress {
  flex-shrink: 0;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
}

.stat-name {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}

/* 主卡片 */
.main-card {
  border-radius: 8px;
}

/* 搜索栏 */
.search-bar {
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
}

/* 表格容器 */
.table-container {
  margin-top: 16px;
}

/* 用户信息单元格 */
.user-info-cell {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

/* 表格样式优化 */
:deep(.n-data-table) {
  border-radius: 8px;
  overflow: hidden;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color);
  font-weight: 600;
}

:deep(.n-data-table-tr:hover) {
  background: var(--hover-bg-color) !important;
}

/* 响应式 */
@media (max-width: 1200px) {
  .stats-grid {
    flex-wrap: wrap;
  }

  .stats-grid > :deep(.n-gi) {
    flex: 0 0 50%;
  }
}
</style>
