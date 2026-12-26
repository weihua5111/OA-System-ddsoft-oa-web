<script setup lang="ts">
/**
 * 合同管理主页面
 * @author chenweihua
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NSplit,
  NStatistic,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchContractCreate,
  fetchContractDelete,
  fetchContractDetail,
  fetchContractList
} from '@/service/api/community';
import type { CommunityContractCreateDTO } from '@/service/api/community';
import type { ContractDetail } from '@/service/api/contract-types';
import { getLocale } from '@/utils/format';

const contractStatusTextMap: Record<string, string> = {
  draft: '草稿',
  active: '履约中',
  completed: '已完成',
  terminated: '已终止'
};

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

defineOptions({ name: 'CommunityContractIndex' });

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 统计数据
const statsData = reactive({
  totalAmount: 0,
  receivedAmount: 0,
  pendingAmount: 0,
  overdueAmount: 0,
  normalCount: 0,
  activeCount: 0,
  expiringCount: 0,
  overdueCount: 0,
  draftCount: 0
});

// 列表数据
const loading = ref(false);
const contractList = ref<any[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

// 筛选条件
const searchForm = reactive({
  keyword: '',
  type: null as string | null,
  status: null as string | null
});

// 新建合同弹窗
const createModalVisible = ref(false);
const createLoading = ref(false);
const createForm = reactive({
  name: '',
  paymentType: '1',
  type: '1',
  startDate: null as number | null,
  endDate: null as number | null,
  contractMoney: 0,
  remark: ''
});

// 详情弹窗
const detailVisible = ref(false);
const detailData = ref<ContractDetail | null>(null);

// 合同类型选项
const contractTypeOptions = [
  { label: '正式合同', value: '1' },
  { label: '临时合同', value: '2' },
  { label: '编外合同', value: '3' }
];

const paymentTypeOptions = [
  { label: '收款', value: '1' },
  { label: '付款', value: '2' }
];

const statusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '履约中', value: 'active' },
  { label: '已完成', value: 'completed' },
  { label: '已终止', value: 'terminated' }
];

// 表格列
const columns: DataTableColumns<any> = [
  { title: '合同编号', key: 'contractNo', width: 150 },
  { title: '合同名称', key: 'name', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '甲方', key: 'partyA', width: 150, ellipsis: true },
  { title: '乙方', key: 'partyB', width: 150, ellipsis: true },
  { title: '合同金额', key: 'amount', width: 120, render: row => `¥${(row.amount || 0).toLocaleString(getLocale())}` },
  { title: '签订日期', key: 'signDate', width: 120, render: row => row.signDate?.substring(0, 10) || '-' },
  { title: '到期日期', key: 'endDate', width: 120, render: row => row.endDate?.substring(0, 10) || '-' },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      const statusMap: Record<string, { type: string; label: string }> = {
        draft: { type: 'default', label: '草稿' },
        active: { type: 'success', label: '履约中' },
        completed: { type: 'info', label: '已完成' },
        terminated: { type: 'warning', label: '已终止' }
      };
      const s = statusMap[row.status] || { type: 'default', label: row.status || '未知' };
      return h(NTag, { type: s.type as any, size: 'small' }, { default: () => s.label });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row =>
      h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', text: true, type: 'primary', onClick: () => handleViewDetail(row.id) },
              { default: () => '查看' }
            ),
            h(
              NButton,
              { size: 'small', text: true, type: 'error', onClick: () => handleDelete(row.id) },
              { default: () => '删除' }
            )
          ]
        }
      )
  }
];

// 加载列表
async function loadContractList() {
  loading.value = true;
  try {
    const { data, error } = await fetchContractList({
      pageNo: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchForm.keyword,
      status: searchForm.status || undefined
    });
    if (error) throw error;
    if (data) {
      contractList.value = (data.list ?? []) as any[];
      pagination.total = data.total || 0;
      // 计算统计数据
      statsData.totalAmount = contractList.value.reduce((sum, c) => sum + (c.amount || 0), 0);
    }
  } catch (e) {
    message.error('加载合同列表失败');
  } finally {
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  pagination.page = 1;
  loadContractList();
}

// 重置
function handleReset() {
  Object.assign(searchForm, { keyword: '', type: null, status: null });
  handleSearch();
}

// 新建合同
function handleCreate() {
  createModalVisible.value = true;
}

// 提交新建
async function handleCreateSubmit() {
  if (!createForm.name.trim()) {
    message.warning('请输入合同名称');
    return;
  }
  createLoading.value = true;
  try {
    // 视图表单含 OA DTO 未声明的日期/金额/备注字段，整体透传并在边界精确断言
    const payload = {
      name: createForm.name,
      paymentType: createForm.paymentType,
      type: createForm.type,
      startDate: createForm.startDate ? new Date(createForm.startDate).toISOString().substring(0, 10) : '',
      endDate: createForm.endDate ? new Date(createForm.endDate).toISOString().substring(0, 10) : '',
      amount: createForm.contractMoney,
      remark: createForm.remark
    } as unknown as CommunityContractCreateDTO;
    await fetchContractCreate(payload);
    message.success('创建成功');
    createModalVisible.value = false;
    Object.assign(createForm, {
      name: '',
      paymentType: '1',
      type: '1',
      startDate: null,
      endDate: null,
      contractMoney: 0,
      remark: ''
    });
    loadContractList();
  } catch (e: any) {
    message.error(e.message || '创建失败');
  } finally {
    createLoading.value = false;
  }
}

// 查看详情
async function handleViewDetail(id: number) {
  try {
    const { data, error } = await fetchContractDetail(id);
    if (error || !data) throw error ?? new Error('合同详情加载失败');
    detailData.value = data as unknown as ContractDetail;
    detailVisible.value = true;
  } catch (e) {
    message.error('加载详情失败');
  }
}

// 删除
function handleDelete(id: number) {
  dialog.warning({
    title: '确认删除',
    content: '确定要删除该合同吗？删除后不可恢复。',
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        const { error } = await fetchContractDelete(id);
        if (error) throw error;
        message.success('删除成功');
        loadContractList();
      } catch (e) {
        message.error('删除失败');
      }
    }
  });
}

// 分页变化
function handlePageChange(page: number) {
  pagination.page = page;
  loadContractList();
}

onMounted(() => {
  loadContractList();
});
</script>

<template>
  <div class="community-contract-index p-16px">
    <!-- 统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-16px">
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="合同总额">
            <template #suffix>
              <NTag type="primary" size="small">元</NTag>
            </template>
            <div class="text-20px font-bold">¥{{ formatNumber(statsData.totalAmount) }}</div>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="履约中">
            <div class="text-20px text-green font-bold">{{ statsData.activeCount }}</div>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="即将到期">
            <div class="text-20px text-orange font-bold">{{ statsData.expiringCount }}</div>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="已逾期">
            <div class="text-20px text-red font-bold">{{ statsData.overdueCount }}</div>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 合同列表 -->
    <NCard>
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-medium">合同列表</span>
          <NSpace>
            <NButton type="primary" @click="handleCreate">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-icon-park-outline-add" /></NIcon>
              </template>
              新建合同
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 搜索栏 -->
      <div class="mb-16px flex items-center gap-12px">
        <NInput
          v-model:value="searchForm.keyword"
          placeholder="搜索合同名称/编号"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        />
        <NSelect
          v-model:value="searchForm.type"
          :options="contractTypeOptions"
          placeholder="合同类型"
          clearable
          style="width: 140px"
        />
        <NSelect
          v-model:value="searchForm.status"
          :options="statusOptions"
          placeholder="合同状态"
          clearable
          style="width: 140px"
        />
        <NButton type="primary" @click="handleSearch">搜索</NButton>
        <NButton @click="handleReset">重置</NButton>
      </div>

      <!-- 表格 -->
      <NSpin :show="loading">
        <NDataTable
          :columns="columns"
          :data="contractList"
          :pagination="{
            page: pagination.page,
            pageSize: pagination.pageSize,
            pageSizes: [10, 20, 50],
            showSizePicker: true,
            showQuickJumper: true,
            itemCount: pagination.total,
            onUpdatePage: handlePageChange,
            onUpdatePageSize: (size: number) => {
              pagination.pageSize = size;
              pagination.page = 1;
              loadContractList();
            }
          }"
          :row-key="(row: any) => row.id"
          :bordered="true"
          :scroll-x="1200"
        />
      </NSpin>
    </NCard>

    <!-- 新建合同弹窗 -->
    <NModal
      v-model:show="createModalVisible"
      preset="card"
      title="新建合同"
      style="width: 600px"
      :mask-closable="false"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="合同名称" required>
          <NInput v-model:value="createForm.name" placeholder="请输入合同名称" />
        </NFormItem>
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="付款类型">
              <NSelect v-model:value="createForm.paymentType" :options="paymentTypeOptions" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="合同类型">
              <NSelect v-model:value="createForm.type" :options="contractTypeOptions" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="签订日期">
          <NDatePicker v-model:value="createForm.startDate" type="date" style="width: 100%" />
        </NFormItem>
        <NFormItem label="到期日期">
          <NDatePicker v-model:value="createForm.endDate" type="date" style="width: 100%" />
        </NFormItem>
        <NFormItem label="合同金额(元)">
          <NInputNumber v-model:value="createForm.contractMoney" :min="0" :precision="2" style="width: 100%" />
        </NFormItem>
        <NFormItem label="备注">
          <NInput v-model:value="createForm.remark" type="textarea" placeholder="请输入备注" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="createModalVisible = false">取消</NButton>
          <NButton type="primary" :loading="createLoading" @click="handleCreateSubmit">创建</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 详情弹窗 -->
    <NModal v-model:show="detailVisible" preset="card" title="合同详情" style="width: 700px">
      <NDescriptions v-if="detailData" :column="2" label-placement="left" bordered>
        <NDescriptionsItem label="合同名称">{{ detailData.name }}</NDescriptionsItem>
        <NDescriptionsItem label="合同编号">{{ detailData.contractNo }}</NDescriptionsItem>
        <NDescriptionsItem label="合同金额">
          <span class="text-16px text-primary font-bold">¥{{ formatNumber(detailData.amount || 0) }}</span>
        </NDescriptionsItem>
        <NDescriptionsItem label="合同状态">
          <NTag :type="String(detailData.status ?? '') === 'active' ? 'success' : 'default'" size="small">
            {{ contractStatusTextMap[detailData.status ?? ''] || detailData.status }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="甲方">{{ detailData.partyA || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="乙方">{{ detailData.partyB || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="签订日期">{{ detailData.signDate?.substring(0, 10) || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="到期日期">{{ detailData.endDate?.substring(0, 10) || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="备注" :span="2">{{ detailData.remark || '-' }}</NDescriptionsItem>
      </NDescriptions>
    </NModal>
  </div>
</template>

<style scoped lang="scss">
.community-contract-index {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}
</style>
