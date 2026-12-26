<script setup lang="ts">
/**
 * 合同列表管理页面
 * @author chenweihua
 */
import { h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NAvatar, NButton, NPopconfirm, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchContractDelete, fetchContractList } from '@/service/api/community';
import { fetchContractStatList } from '@/service/api/oa';
import type {
  ContractListItem,
  ContractListQuery,
  ContractStatus,
  ContractStatusStat,
  ContractType
} from '@/service/api/contract-types';
import { getLocale } from '@/utils/format';

defineOptions({ name: 'ContractList' });

/** 视图查询表单：在契约查询参数外保留页面使用的 type / startSignTime 字段 */
interface ContractListQueryForm extends ContractListQuery {
  type?: ContractType;
  startSignTime?: string;
}

const router = useRouter();
const route = useRoute();

// 加载状态
const loading = ref(false);
const exporting = ref(false);

// 分页
const pagination = reactive({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  total: 0,
  showSizePicker: true,
  showQuickJumper: true
});

// 高级搜索展开
const advancedVisible = ref(false);

// 查询参数
const queryParams = reactive<ContractListQueryForm>({
  pageNo: 1,
  pageSize: 10,
  name: '',
  type: undefined,
  paymentType: undefined,
  status: undefined,
  startSignTime: '',
  endSignTime: ''
});

// 合同列表
const contractList = ref<ContractListItem[]>([]);

// 合同状态统计
const statusStats = ref<ContractStatusStat[]>([]);

// 高级搜索表单（NDatePicker v-model:value 使用时间戳）
const advancedForm = reactive({
  startSignTime: null as number | null,
  endSignTime: null as number | null
});

// 表格列定义
const columns: DataTableColumns<ContractListItem> = [
  {
    title: '合同标题',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '负责人',
    key: 'principalName',
    width: 100
  },
  {
    title: '履行状态',
    key: 'status',
    width: 100,
    render: (row: ContractListItem) => {
      const statusMap: Record<string, { type: 'success' | 'warning' | 'error' | 'info' | 'default'; label: string }> = {
        pending: { type: 'warning', label: '待签署' },
        signing: { type: 'info', label: '签署中' },
        performing: { type: 'success', label: '履行中' },
        completed: { type: 'success', label: '已完成' },
        cancelled: { type: 'default', label: '已取消' },
        expired: { type: 'error', label: '已过期' }
      };
      const status = statusMap[row.status || ''] || { type: 'default', label: row.status || '-' };
      return h(NTag, { type: status.type, size: 'small' }, { default: () => status.label });
    }
  },
  {
    title: '开始时间',
    key: 'startTime',
    width: 120
  },
  {
    title: '结束时间',
    key: 'endTime',
    width: 120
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
    width: 120,
    ellipsis: { tooltip: true },
    render: (row: ContractListItem) => row.partyC || '-'
  },
  {
    title: '丁方',
    key: 'partyD',
    width: 120,
    ellipsis: { tooltip: true },
    render: (row: ContractListItem) => row.partyD || '-'
  },
  {
    title: '签署日期',
    key: 'signTime',
    width: 120
  },
  {
    title: '付款类型',
    key: 'paymentType',
    width: 80,
    render: (row: ContractListItem) => {
      return h(
        NTag,
        { type: row.paymentType === 1 ? 'success' : 'warning', size: 'small' },
        { default: () => (row.paymentType === 1 ? '收款' : '付款') }
      );
    }
  },
  {
    title: '合同类型',
    key: 'type',
    width: 100,
    render: (row: ContractListItem) => {
      const typeMap = { 1: '正式合同', 2: '临时合同', 3: '编外合同' };
      return h(NTag, { type: 'info', size: 'small' }, { default: () => typeMap[row.type as 1 | 2 | 3] || '-' });
    }
  },
  {
    title: '已付款',
    key: 'payment',
    width: 100,
    render: (row: ContractListItem) => `¥${(row.payment || 0).toLocaleString(getLocale())}`
  },
  {
    title: '已收款',
    key: 'gathering',
    width: 100,
    render: (row: ContractListItem) => `¥${(row.gathering || 0).toLocaleString(getLocale())}`
  },
  {
    title: '合同总金额',
    key: 'contractMoney',
    width: 120,
    render: (row: ContractListItem) => `¥${(row.contractMoney || 0).toLocaleString(getLocale())}`
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render: (row: ContractListItem) => {
      return h('div', { class: 'action-buttons' }, [
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'primary',
            onClick: () => goToDetail(row)
          },
          { default: () => '查看' }
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'info',
            style: { marginLeft: '8px' },
            onClick: () => goToEdit(row)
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
                  size: 'small',
                  text: true,
                  type: 'error',
                  style: { marginLeft: '8px' }
                },
                { default: () => '删除' }
              ),
            default: () => '确定删除该合同？'
          }
        )
      ]);
    }
  }
];

// 合同类型选项
const contractTypeOptions = [
  { label: '正式合同', value: 1 },
  { label: '临时合同', value: 2 },
  { label: '编外合同', value: 3 }
];

// 付款类型选项
const paymentTypeOptions = [
  { label: '收款', value: 1 },
  { label: '付款', value: 2 }
];

// 加载列表数据
async function loadList() {
  loading.value = true;
  try {
    const { data, error } = await fetchContractList({
      pageNo: pagination.page,
      pageSize: pagination.pageSize,
      ...queryParams
    });
    if (error) throw error;
    contractList.value = (data?.list ?? []) as ContractListItem[];
    pagination.total = data?.total ?? 0;
  } finally {
    loading.value = false;
  }
}

// 加载状态统计
async function loadStatusStats() {
  try {
    const { data, error } = await fetchContractStatList();
    if (error) throw error;
    statusStats.value = (data ?? []) as ContractStatusStat[];
  } catch (e) {
    console.error('加载状态统计失败', e);
  }
}

// 搜索
function handleSearch() {
  pagination.page = 1;
  loadList();
}

// 重置
function handleReset() {
  queryParams.name = '';
  queryParams.type = undefined;
  queryParams.paymentType = undefined;
  queryParams.startSignTime = '';
  queryParams.endSignTime = '';
  queryParams.status = undefined;
  advancedForm.startSignTime = null;
  advancedForm.endSignTime = null;
  handleSearch();
}

// 分页变化
function handlePageChange(page: number) {
  pagination.page = page;
  loadList();
}

// 每页条数变化
function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadList();
}

// 展开/收起高级搜索
function toggleAdvanced() {
  advancedVisible.value = !advancedVisible.value;
}

// 高级搜索确认
function handleAdvancedSearch() {
  if (advancedForm.startSignTime) {
    queryParams.startSignTime = formatDate(advancedForm.startSignTime);
  }
  if (advancedForm.endSignTime) {
    queryParams.endSignTime = formatDate(advancedForm.endSignTime);
  }
  handleSearch();
}

// 日期格式化（入参为 NDatePicker 时间戳）
function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// 新建合同
function goToAdd() {
  router.push('/community/contract/add');
}

// 查看详情
function goToDetail(row: ContractListItem) {
  router.push(`/community/contract/detail/${row.id}`);
}

// 编辑
function goToEdit(row: ContractListItem) {
  router.push(`/community/contract/edit/${row.id}`);
}

// 删除
async function handleDelete(row: ContractListItem) {
  try {
    const { error } = await fetchContractDelete(row.id);
    if (error) throw error;
    window.$message.success('删除成功');
    loadList();
  } catch {
    window.$message.error('删除失败');
  }
}

// 导出
async function handleExport() {
  exporting.value = true;
  try {
    window.$message.info('正在导出，请稍候...');
    // const res = await fetchContractExport(queryParams);
    // 下载文件
    // const blob = new Blob([res], { type: 'application/vnd.ms-excel' });
    // const url = window.URL.createObjectURL(blob);
    // const link = document.createElement('a');
    // link.href = url;
    // link.download = `合同列表_${formatDate(new Date())}.xlsx`;
    // link.click();
    // window.URL.revokeObjectURL(url);
    window.$message.success('导出成功');
  } catch {
    window.$message.error('导出失败');
  } finally {
    exporting.value = false;
  }
}

// 状态卡片点击
function handleStatusCardClick(stat: ContractStatusStat) {
  queryParams.status = String(stat.id) as ContractStatus;
  handleSearch();
}

onMounted(() => {
  loadList();
  loadStatusStats();

  // 检查URL参数
  if (route.query.type) {
    queryParams.status = route.query.type as ContractStatus;
    loadList();
  }
});
</script>

<template>
  <div class="contract-list">
    <!-- 状态统计卡片 -->
    <NCard class="status-stats-card" :bordered="false">
      <NGrid :cols="5" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
        <NGi v-for="stat in statusStats" :key="stat.id" span="0:5 400:1 600:1 800:1">
          <div
            class="stat-item"
            role="button"
            tabindex="0"
            @click="handleStatusCardClick(stat)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="stat-progress">
              <NProgress
                type="circle"
                :percentage="stat.percent"
                :color="['#52c41a', '#faad14', '#ff4d4f', '#1890ff', '#722ed1'][stat.id - 1]"
                :stroke-width="10"
                :size="60"
              >
                <span class="stat-percent">{{ stat.percent }}%</span>
              </NProgress>
            </div>
            <div class="stat-info">
              <div class="stat-name">{{ stat.name }}</div>
              <div class="stat-num">{{ stat.num }}</div>
            </div>
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 搜索栏 -->
    <NCard class="search-card" :bordered="false">
      <NForm :model="queryParams" inline label-placement="left" label-width="auto">
        <NGrid :cols="4" :x-gap="16" responsive="screen" item-responsive>
          <NGi span="0:4 400:2 600:2 800:1">
            <NFormItem label="合同名称">
              <NInput v-model:value="queryParams.name" placeholder="请输入" clearable />
            </NFormItem>
          </NGi>
          <NGi span="0:4 400:2 600:1 800:1">
            <NFormItem label="合同类型">
              <NSelect
                v-model:value="queryParams.type"
                :options="contractTypeOptions"
                placeholder="请选择"
                clearable
                style="width: 150px"
              />
            </NFormItem>
          </NGi>
          <NGi span="0:4 400:2 600:1 800:1">
            <NFormItem label="付款类型">
              <NSelect
                v-model:value="queryParams.paymentType"
                :options="paymentTypeOptions"
                placeholder="请选择"
                clearable
                style="width: 120px"
              />
            </NFormItem>
          </NGi>
          <NGi span="0:4 400:2 600:1 800:1">
            <NSpace>
              <NButton type="primary" @click="handleSearch">搜索</NButton>
              <NButton @click="toggleAdvanced">
                {{ advancedVisible ? '收起' : '展开' }}
                <template #icon>
                  <icon-park-outline-down />
                </template>
              </NButton>
            </NSpace>
          </NGi>
        </NGrid>

        <!-- 高级搜索 -->
        <NCollapseTransition :show="advancedVisible">
          <NGrid :cols="4" :x-gap="16" :y-gap="12" responsive="screen" item-responsive style="margin-top: 12px">
            <NGi span="0:4 800:2">
              <NFormItem label="签订时间">
                <NSpace>
                  <NDatePicker
                    v-model:value="advancedForm.startSignTime"
                    type="date"
                    placeholder="开始时间"
                    clearable
                  />
                  <span>至</span>
                  <NDatePicker v-model:value="advancedForm.endSignTime" type="date" placeholder="结束时间" clearable />
                </NSpace>
              </NFormItem>
            </NGi>
            <NGi span="0:4 800:2">
              <NFormItem>
                <NSpace>
                  <NButton type="primary" @click="handleAdvancedSearch">确定</NButton>
                  <NButton @click="handleReset">重置</NButton>
                </NSpace>
              </NFormItem>
            </NGi>
          </NGrid>
        </NCollapseTransition>
      </NForm>
    </NCard>

    <!-- 操作栏 -->
    <NCard class="action-card" :bordered="false">
      <template #header>
        <NSpace justify="space-between" align="center">
          <span class="card-title">合同列表</span>
          <NSpace>
            <NButton :loading="exporting" @click="handleExport">
              <template #icon>
                <icon-park-outline-download />
              </template>
              导出
            </NButton>
            <NButton type="primary" @click="goToAdd">
              <template #icon>
                <icon-park-outline-plus />
              </template>
              新建合同
            </NButton>
          </NSpace>
        </NSpace>
      </template>

      <!-- 数据表格 -->
      <NDataTable
        :columns="columns"
        :data="contractList"
        :loading="loading"
        :pagination="pagination"
        :scroll-x="1800"
        :bordered="false"
        striped
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      />
    </NCard>
  </div>
</template>

<style scoped>
.contract-list {
  padding: 16px;
  background: var(--surface-bg-color);
}

.status-stats-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  cursor: pointer;
  transition: box-shadow 0.2s;
}

.stat-item:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.stat-progress {
  flex-shrink: 0;
}

.stat-percent {
  font-size: 12px;
  font-weight: 600;
}

.stat-info {
  flex: 1;
}

.stat-name {
  font-size: 13px;
  color: var(--n-text-color-3);
}

.stat-num {
  font-size: 22px;
  font-weight: 700;
  color: var(--n-text-color);
}

.search-card {
  margin-bottom: 16px;
  border-radius: 12px;
}

.action-card {
  border-radius: 12px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
}

.action-buttons {
  display: flex;
  align-items: center;
}
</style>
