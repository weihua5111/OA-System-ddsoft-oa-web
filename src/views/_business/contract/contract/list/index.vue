<script setup lang="ts">
/**
 * 合同列表管理页面
 *
 * 功能说明：
 * 1. 高级搜索（合同名称、类型、状态、时间）
 * 2. 状态筛选
 * 3. 分页展示
 * 4. 导入导出功能
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NModal,
  NPagination,
  NProgress,
  NSpace,
  NSpin,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, RowKey } from 'naive-ui';
// 2026-11-04 chenweihua：工具栏按钮图标未引入导致 NIcon 渲染为空 <i>，SVG 不显示
import { AddOutline, CloudUploadOutline, DownloadOutline, RefreshOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import type { ContractDetail, ContractQuery, ContractStatusItem } from '../types';
import { batchDeleteContract, deleteContract, fetchContractList, fetchContractStatusList } from '../api';
import { mapBackendToContractDetail } from '../types';
import AddContract from '../form/AddContract.vue';
import { BatchActions, ContractTable, SearchFilters } from './components';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

const router = useRouter();
const message = useMessage();

/** 加载状态 */
const loading = ref(false);

/** 合同列表数据 */
const contractList = ref<ContractDetail[]>([]);

/** 状态统计列表 */
const statusList = ref<ContractStatusItem[]>([]);

/** 总数 */
const total = ref(0);

/** 分页参数 */
const pagination = ref({
  pageNo: 1,
  pageSize: 10
});

/** 查询参数 */
const queryParams = ref<ContractQuery>({
  pageNo: 1,
  pageSize: 10
});

/** 已选择的行键 */
const selectedRowKeys = ref<RowKey[]>([]);

/** 已选择的行数据 */
const selectedRows = ref<ContractDetail[]>([]);

/** 状态颜色映射 */
const statusColors = ['#00a744', '#00a744', '#00a744', '#ff0000', '#ff8000'];

/** 加载合同列表 */
async function loadContractList() {
  loading.value = true;

  try {
    const res = await fetchContractList(queryParams.value);
    if (res?.code === '0' || res?.code === 0) {
      // 新后端 /system/contract 返回分页格式 { rows: [], total: number }
      const data = res.data as unknown as
        { rows?: Record<string, unknown>[]; total?: number } | Record<string, unknown>[];
      if (Array.isArray(data)) {
        contractList.value = (data as Record<string, unknown>[]).map(row => mapBackendToContractDetail(row));
        total.value = contractList.value.length;
      } else if (data && 'rows' in data) {
        contractList.value = (data.rows || []).map((row: Record<string, unknown>) => mapBackendToContractDetail(row));
        total.value = data.total || 0;
      } else {
        contractList.value = [];
        total.value = 0;
      }
    }
  } catch (error) {
    console.error('加载合同列表失败:', error);
    message.error('加载合同列表失败');
  } finally {
    loading.value = false;
  }
}

/** 加载状态统计 */
async function loadStatusList() {
  try {
    const res = await fetchContractStatusList();
    if (res?.code === '0' || res?.code === 0) {
      statusList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载状态统计失败:', error);
  }
}

/** 执行搜索 */
function handleSearch(params: ContractQuery) {
  queryParams.value = {
    ...params,
    pageNo: 1,
    pageSize: pagination.value.pageSize
  };
  loadContractList();
}

/** 重置搜索 */
function handleReset() {
  queryParams.value = {
    pageNo: 1,
    pageSize: pagination.value.pageSize
  };
  loadContractList();
}

/** 刷新数据 */
async function handleRefresh() {
  await loadContractList();
  await loadStatusList();
  message.success('刷新成功');
}

/** 新建合同弹窗显隐（2026-11-04 chenweihua：新建改为全屏模态窗口，不再跳转新页面） */
const showAddModal = ref(false);

/** 新建合同 */
function goToAddContract() {
  // 2026-11-04 chenweihua：原跳转 addcontract 路由已不存在会抛 "No match"，改为在全屏弹窗内新建
  showAddModal.value = true;
}

/** 新建合同保存成功：关闭弹窗并刷新列表与状态统计 */
function handleAddContractSuccess() {
  showAddModal.value = false;
  Promise.all([loadContractList(), loadStatusList()]);
}

/** 查看合同详情 */
function goToContractDetail(contract: ContractDetail) {
  router.push({ name: 'contract_contract_detail', query: { id: contract.id } });
}

/** 编辑合同 */
function goToEditContract(contract: ContractDetail) {
  // 2026-11-04 chenweihua：addcontract 已废弃，统一走 oa_contract_add（编辑态由 query.type 区分）
  router.push({ name: 'oa_contract_add', query: { id: contract.id, type: 'edit' } });
}

/** 删除合同 */
async function handleDeleteContract(contract: ContractDetail) {
  try {
    await deleteContract(contract.id!);
    message.success('删除成功');
    await loadContractList();
    await loadStatusList();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

/** 批量删除 */
async function handleBatchDelete() {
  if (selectedRowKeys.value.length === 0) {
    message.warning('请先选择要删除的合同');
    return;
  }

  try {
    await batchDeleteContract(selectedRowKeys.value.join(','));
    message.success(`成功删除 ${selectedRowKeys.value.length} 个合同`);
    selectedRowKeys.value = [];
    selectedRows.value = [];
    await loadContractList();
    await loadStatusList();
  } catch (error) {
    console.error('批量删除失败:', error);
    message.error('批量删除失败');
  }
}

/** 批量导出 */
function handleBatchExport() {
  message.success(`已选择 ${selectedRowKeys.value.length} 条合同数据，准备导出`);
}

/** 取消选择 */
function handleCancelSelect() {
  selectedRowKeys.value = [];
  selectedRows.value = [];
}

/** 选择变化 */
function handleSelectionChange(keys: RowKey[], rows: ContractDetail[]) {
  selectedRowKeys.value = keys;
  selectedRows.value = rows;
}

/** 分页变化 */
async function handlePageChange(page: number) {
  pagination.value.pageNo = page;
  queryParams.value.pageNo = page;
  await loadContractList();
}

/** 每页条数变化 */
async function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  queryParams.value.pageSize = pageSize;
  pagination.value.pageNo = 1;
  queryParams.value.pageNo = 1;
  await loadContractList();
}

/** 状态卡片点击 */
function handleStatusCardClick(status: string) {
  queryParams.value.status = status as any;
  queryParams.value.pageNo = 1;
  pagination.value.pageNo = 1;
  loadContractList();
}

onMounted(async () => {
  await Promise.all([loadContractList(), loadStatusList()]);
});
</script>

<template>
  <div class="contract-list-page">
    <NSpin :show="loading">
      <!-- 状态统计卡片：接口无数据时不渲染，避免空卡片外壳占位 -->
      <!-- 2026-11-04 chenweihua -->
      <NCard v-if="statusList.length > 0" :bordered="false" class="status-card">
        <NGrid :cols="5" :x-gap="12" :y-gap="12">
          <NGi v-for="item in statusList" :key="item.id">
            <div
              class="status-item"
              :style="{ borderColor: statusColors[item.id - 1] || '#00a744' }"
              role="button"
              tabindex="0"
              @click="handleStatusCardClick(String(item.id))"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <div class="status-left">
                <NProgress
                  type="circle"
                  :percentage="item.percent"
                  :color="statusColors[item.id - 1] || '#00a744'"
                  rail-color="#f0f0f0"
                  :stroke-width="10"
                  :size="60"
                />
              </div>
              <div class="status-right">
                <div class="status-money" :style="{ color: statusColors[item.id - 1] || '#00a744' }">
                  ￥{{ formatNumber(item.num) }}
                </div>
                <div class="status-name">{{ item.name }}</div>
              </div>
            </div>
          </NGi>
        </NGrid>
      </NCard>

      <!-- 操作栏：左侧标题 + 搜索筛选，右侧操作按钮（2026-11-04 chenweihua 调整布局） -->
      <NCard :bordered="false" class="toolbar-card">
        <div class="toolbar">
          <div class="toolbar-left">
            <span class="toolbar-title">合同管理</span>
            <SearchFilters :query-params="queryParams" @search="handleSearch" @reset="handleReset" />
          </div>
          <div class="toolbar-right">
            <NButton @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
              刷新
            </NButton>
            <NButton @click="handleBatchExport">
              <template #icon>
                <NIcon :component="DownloadOutline" aria-hidden="true" />
              </template>
              导出
            </NButton>
            <NButton type="info">
              <template #icon>
                <NIcon :component="CloudUploadOutline" aria-hidden="true" />
              </template>
              导入
            </NButton>
            <NButton type="primary" @click="goToAddContract">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              新建合同
            </NButton>
          </div>
        </div>
      </NCard>

      <!-- 批量操作栏 -->
      <BatchActions
        v-if="selectedRowKeys.length > 0"
        :selected-rows="selectedRows"
        @batch-delete="handleBatchDelete"
        @batch-export="handleBatchExport"
        @cancel="handleCancelSelect"
      />

      <!-- 合同列表 -->
      <NCard :bordered="false" class="content-card">
        <ContractTable
          :data="contractList"
          :loading="loading"
          :selected-row-keys="selectedRowKeys"
          @selection-change="handleSelectionChange"
          @view="goToContractDetail"
          @edit="goToEditContract"
          @delete="handleDeleteContract"
        />

        <NEmpty v-if="!loading && contractList.length === 0" description="暂无合同数据" />

        <!-- 分页 -->
        <div v-if="total > 0" class="pagination-wrapper">
          <NPagination
            v-model:page="pagination.pageNo"
            :page-size="pagination.pageSize"
            :page-sizes="[10, 20, 30, 50]"
            :total="total"
            show-size-picker
            show-quick-jumper
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          />
        </div>
      </NCard>
    </NSpin>

    <!-- 新建合同全屏弹窗（2026-11-04 chenweihua：不再跳转新页面） -->
    <NModal v-model:show="showAddModal" :mask-closable="false">
      <div class="add-contract-modal__body">
        <AddContract embedded @success="handleAddContractSuccess" @cancel="showAddModal = false" />
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.contract-list-page {
  padding: 16px;
  min-height: 100%;
}

/* 2026-11-04 chenweihua：全屏弹窗内容区撑满视口并独立滚动
   （NModal 渲染在 body 下，scoped 样式仅命中本组件模板内的这个 div，
     故全屏尺寸直接写在该 div 上，而非 NModal 根节点） */
.add-contract-modal__body {
  width: 100vw;
  height: 100vh;
  overflow: auto;
  background: #f7f9fa;
}

.status-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.status-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.status-left {
  flex-shrink: 0;
}

.status-right {
  flex: 1;
}

.status-money {
  font-size: 18px;
  font-weight: 700;
}

.status-name {
  font-size: 13px;
  color: #666;
  margin-top: 4px;
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* 2026-11-04 chenweihua：标题固定宽度，搜索区占满剩余空间并可换行，按钮组不被挤压 */
.toolbar-left {
  flex: 1 1 auto;
  min-width: 0;
  flex-wrap: wrap;
}

.toolbar-title {
  font-size: 16px;
  font-weight: 600;
  white-space: nowrap;
}

.toolbar-right {
  flex-shrink: 0;
}

.content-card {
  border-radius: 8px;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
