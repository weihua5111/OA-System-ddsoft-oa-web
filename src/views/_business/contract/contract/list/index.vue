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
  NDropdown,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NModal,
  NPagination,
  NSpace,
  NSpin,
  useMessage
} from 'naive-ui';
// 2026-11-04 chenweihua：工具栏按钮图标未引入导致 NIcon 渲染为空 <i>，SVG 不显示
import {
  AddOutline,
  AlertCircleOutline,
  ArchiveOutline,
  CheckmarkCircleOutline,
  CloudUploadOutline,
  DocumentTextOutline,
  DownloadOutline,
  RefreshOutline,
  SyncOutline,
  TimeOutline
} from '@vicons/ionicons5';
import { useDownload } from '@/hooks/business/download';
import { getLocale } from '@/utils/format';
import type { ContractDetail, ContractQuery, ContractStatusItem } from '../types';
import {
  CONTRACT_EXPORT_URL,
  CONTRACT_IMPORT_TEMPLATE_URL,
  batchDeleteContract,
  deleteContract,
  fetchContractListWithPage,
  fetchContractStatusList,
  importContractData
} from '../api';
import AddContract from '../form/AddContract.vue';
import { BatchActions, ContractTable, SearchFilters } from './components';

/** 当前 naive-ui 版本未从包入口导出 RowKey，按其内部定义在视图侧补齐 */
type RowKey = string | number;

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

const router = useRouter();
const message = useMessage();
/** 全站统一的文件下载 hook：负责 blob 落地、文件名、加载态与失败提示 */
const { download } = useDownload();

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

/** 状态卡片图标+配色映射（20261105-chenweihua 参考 dashboard StatsCards 样式） */
const statusIconMap: Record<number, { icon: any; color: string; bgColor: string }> = {
  1: { icon: DocumentTextOutline, color: '#0088fe', bgColor: '#e6f7ff' },
  2: { icon: SyncOutline, color: '#00a744', bgColor: '#f6ffed' },
  3: { icon: AlertCircleOutline, color: '#f5222d', bgColor: '#fff1f0' },
  4: { icon: TimeOutline, color: '#fa8c16', bgColor: '#fff7e6' },
  5: { icon: CheckmarkCircleOutline, color: '#13c2c2', bgColor: '#e6fffb' },
  6: { icon: ArchiveOutline, color: '#8e8e93', bgColor: '#f5f5f5' }
};

/**
 * 加载合同列表
 *
 * 20261104-chenweihua 改用 fetchContractListWithPage：分页器的 total 必须是后端总行数，
 * 原写法把当页条数当总数（total = 当前数组长度），第 2 页起就翻不过去；
 * 返回值已由 api 层归一成 { list, total, page, pageSize }，页面直接取用。
 * 行数据不再过 mapBackendToContractDetail：新后端 /list 出参字段名与本页表格列名
 * 逐一对应（name / principalName / status / contractMoney…），那个映射函数服务于
 * 另一套 contractNo / contractName / amount 命名的旧接口，套上去反而把子表字段全丢掉。
 */
async function loadContractList() {
  loading.value = true;

  try {
    const res = await fetchContractListWithPage(queryParams.value);
    if (res?.code === '0' || res?.code === 0) {
      contractList.value = res.data?.list || [];
      // 后端全局把数字序列化成字符串（防雪花ID丢精度），total 到手是 "27"，
      // 必须显式转数字：NPagination 拿字符串去做 Math.ceil 虽然也能算，
      // 但 total 还会流到「共 x 条」文案与状态判断里，转一次才不会有隐性拼接。
      total.value = Number(res.data?.total) || 0;
    } else {
      message.error(res?.message || '加载合同列表失败');
      contractList.value = [];
      total.value = 0;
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
      // 20261105-chenweihua 后端把 percent 以 "0.0" 这类字符串返回（DECIMAL 直出），而
      // ContractStatusItem.percent 声明的是 number，NProgress 的 percentage 也要求 Number。
      // 不在此收口的话每个状态卡片每次渲染都会报「Invalid prop: type check failed for
      // prop "percentage"」，且百分比进度条按字符串比较算不出宽度。这里在边界处转成数字，
      // 空值/非数字一律按 0 处理，避免 NaN 把进度条渲染成空白。
      statusList.value = (res.data || [])
        .filter(item => item.name !== '草稿') // 20261105-chenweihua 草稿状态不展示卡片
        .map(item => ({
          ...item,
          percent: Number(item.percent) || 0
        }));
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

/**
 * 导入下拉的两项（20261104-chenweihua）：下载模板与选文件是两个动作，
 * 合进一个「导入」按钮既省一个工具栏位，也避免用户在没模板时直接传一份列不对的表。
 */
const importOptions = [
  { label: '下载导入模板', key: 'template' },
  { label: '选择 Excel 文件导入', key: 'file' }
];

/** 隐藏的 file input：导入只有一个 xlsx，用不上 NUpload 的文件列表与并发管理 */
const importInputRef = ref<HTMLInputElement | null>(null);

/** 导入进行中：后端同步解析并整批落库，期间置 loading 防止重复提交同一份表 */
const importing = ref(false);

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

/**
 * 导出（20261104-chenweihua 接入后端 /system/contract/export）
 * 勾选了就只导选中行，未勾选按当前筛选条件导全部——与用户在表格里看到的口径一致。
 * contractIds 会被序列化成 contractIds[0]=1&contractIds[1]=2，Spring 按下标绑定到 List<Long>。
 * 导出是 POST + 表单参数，对应后端 @PostMapping；文件名优先取响应头 Download-Filename，
 * 这里的「合同数据.xlsx」只是兜底。
 */
function handleBatchExport() {
  const params: Record<string, unknown> = { ...queryParams.value };
  if (selectedRowKeys.value.length > 0) {
    params.contractIds = selectedRowKeys.value;
  }
  download(CONTRACT_EXPORT_URL, params, '合同数据.xlsx');
}

/** 导入下拉：模板走下载，选文件走隐藏的 file input */
function handleImportSelect(key: string | number) {
  if (key === 'template') {
    download(CONTRACT_IMPORT_TEMPLATE_URL, {}, '合同导入模板.xlsx');
    return;
  }
  importInputRef.value?.click();
}

/**
 * 选中文件后上传导入。
 * input.value 必须清空：否则用户改完 Excel 再选同一个文件，浏览器认为值没变，change 不再触发。
 * 后端同步解析并整批落库，成功返回一句结果文案；失败文案是「第x行：原因」的列表，
 * 默认 3 秒的 toast 读不完，这里放宽到 12 秒。
 */
async function handleImportFileChange(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  importing.value = true;
  try {
    const res = await importContractData(file);
    if (res?.code === '0' || res?.code === 0) {
      message.success(res.data || '导入完成');
      await Promise.all([loadContractList(), loadStatusList()]);
    } else {
      message.error(res?.message || '导入失败', { duration: 12000 });
    }
  } finally {
    importing.value = false;
  }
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
      <!-- 状态统计卡片：参考 dashboard StatsCards 样式（20261105-chenweihua） -->
      <div v-if="statusList.length > 0" class="status-cards">
        <NGrid :cols="5" :x-gap="12" :y-gap="12">
          <NGi v-for="item in statusList" :key="item.id">
            <NCard :bordered="false" hoverable class="stat-card" @click="handleStatusCardClick(String(item.id))">
              <div class="stat-content">
                <div class="stat-icon" :style="{ background: statusIconMap[item.id]?.bgColor || '#f5f5f5' }">
                  <NIcon
                    :component="statusIconMap[item.id]?.icon || DocumentTextOutline"
                    :size="24"
                    :color="statusIconMap[item.id]?.color || '#8e8e93'"
                    aria-hidden="true"
                  />
                </div>
                <div class="stat-info">
                  <div class="stat-value" :style="{ color: statusIconMap[item.id]?.color || '#8e8e93' }">
                    ￥{{ formatNumber(item.num) }}
                  </div>
                  <div class="stat-label">{{ item.name }}</div>
                </div>
              </div>
            </NCard>
          </NGi>
        </NGrid>
      </div>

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
            <NDropdown trigger="click" :options="importOptions" @select="handleImportSelect">
              <NButton type="info" :loading="importing">
                <template #icon>
                  <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                </template>
                导入
              </NButton>
            </NDropdown>
            <!-- 导入用的隐藏文件选择框，由「导入」下拉的「选择 Excel 文件导入」触发 -->
            <input
              ref="importInputRef"
              type="file"
              accept=".xlsx,.xls"
              class="import-file-input"
              @change="handleImportFileChange"
            />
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
        <!--
 20261105-chenweihua 修复：NPagination 没有 total 这个 prop（只有 itemCount / pageCount），
             原来传 :total 是无效属性，分页只显示 1 页，第二页以后的合同翻不出来
-->
        <div v-if="total > 0" class="pagination-wrapper">
          <NPagination
            v-model:page="pagination.pageNo"
            :page-size="pagination.pageSize"
            :page-sizes="[10, 20, 30, 50]"
            :item-count="total"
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
  /* 20261108-chenweihua:页面四周间距由布局层 page-host（p-16px）统一注入，
     根元素不再自带 16px，避免内外两层留白叠加 */
  padding: 0;
  margin: 0;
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

.status-cards {
  margin-bottom: 16px;
}

.stat-card {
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

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-value {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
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

/* 导入用的 file input 只负责弹系统选择框，不参与布局 */
.import-file-input {
  display: none;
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
