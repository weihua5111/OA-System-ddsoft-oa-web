<script setup lang="ts">
/**
 * Excel数据面板组件
 * 导入Excel数据并展示的面板组件
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NIcon,
  NInput,
  NLayout,
  NLayoutSider,
  NModal,
  NSpace,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, UploadCustomRequestOptions } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { CloudUploadOutline, ReloadOutline, SearchOutline } from '@vicons/ionicons5';
import PanelContainer from '../../components/PanelContainer.vue';

interface ColumnCondition {
  column: string;
  tableName: string;
  show: boolean;
  searchType?: string;
  searchValue?: string;
}

interface ExcelRow {
  $index: number;
  [key: string]: any;
}

const props = withDefaults(defineProps<Props>(), {
  config: () => ({}),
  panelData: () => ({})
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'select', rows: ExcelRow[], columns: ColumnCondition[]): void;
}>();

const message = useMessage();

interface Props {
  config?: Record<string, any>;
  panelData?: Record<string, any>;
}

// 状态
const loading = ref(false);
const showSider = ref(false);
const selectorName = ref('');
const modalTitle = ref('');
const searchValue = ref('');
const columnConditions = ref<ColumnCondition[]>([]);
const selectedRows = ref<ExcelRow[]>([]);
const excelData = ref<ExcelRow[]>([]);
const sourceMenus = ref<any[]>([]);

// 分页
const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0,
  pageSizes: [5, 10, 20, 50]
});

// 行选择
const rowSelection = ref({
  selectable: (row: ExcelRow) => true,
  selectedRowKeys: [] as (string | number)[]
});

// 表格列
const columns = computed<DataTableColumns<ExcelRow>>(() => {
  return columnConditions.value
    .filter(c => c.show !== false)
    .map(c => ({
      title: c.tableName,
      key: c.column,
      width: 150,
      ellipsis: { tooltip: true },
      resizable: true
    }));
});

// 方法
// naive-ui custom-request 回调入参为 UploadCustomRequestOptions（旧实现误把 options 当 UploadFileInfo，
// 运行时取 name 必抛错）；按真实契约修正，保持本地模拟解析、不发起真实上传的业务语义。
function handleUpload(options: UploadCustomRequestOptions) {
  const uploadFile = options.file;
  const nativeFile = uploadFile.file;
  if (!nativeFile) {
    options.onError?.();
    return;
  }

  const isExcel = uploadFile.name.endsWith('.xlsx') || uploadFile.name.endsWith('.xls');
  if (!isExcel) {
    message.error('只能上传 Excel 文件');
    options.onError?.();
    return;
  }

  const formData = new FormData();
  formData.append('file', nativeFile);

  loading.value = true;
  // 模拟上传和解析
  setTimeout(() => {
    loading.value = false;
    message.success('Excel数据导入成功');
    loadMockData();
    options.onFinish?.();
  }, 1000);
}

function loadMockData() {
  const mockColumns: ColumnCondition[] = [
    { column: 'name', tableName: '姓名', show: true },
    { column: 'department', tableName: '部门', show: true },
    { column: 'position', tableName: '职位', show: true },
    { column: 'email', tableName: '邮箱', show: true },
    { column: 'phone', tableName: '电话', show: true },
    { column: 'status', tableName: '状态', show: true }
  ];

  columnConditions.value = mockColumns;
  modalTitle.value = props.config?.title || 'Excel数据';
  selectorName.value = props.config?.selectorName || '数据选择器';

  excelData.value = [
    {
      $index: 0,
      name: '张三',
      department: '技术部',
      position: '高级工程师',
      email: 'zhangsan@example.com',
      phone: '13800138000',
      status: '在职'
    },
    {
      $index: 1,
      name: '李四',
      department: '市场部',
      position: '市场经理',
      email: 'lisi@example.com',
      phone: '13800138001',
      status: '在职'
    },
    {
      $index: 2,
      name: '王五',
      department: '财务部',
      position: '财务主管',
      email: 'wangwu@example.com',
      phone: '13800138002',
      status: '在职'
    },
    {
      $index: 3,
      name: '赵六',
      department: '人力资源',
      position: '招聘专员',
      email: 'zhaoliu@example.com',
      phone: '13800138003',
      status: '在职'
    }
  ];

  pagination.value.total = excelData.value.length;
}

function handleSearch() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    if (searchValue.value) {
      excelData.value = excelData.value.filter(row =>
        Object.values(row).some(val => String(val).toLowerCase().includes(searchValue.value.toLowerCase()))
      );
    } else {
      loadMockData();
    }
  }, 500);
}

function handleReset() {
  searchValue.value = '';
  loadMockData();
}

function handlePageChange(page: number) {
  pagination.value.page = page;
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
}

function handleSelectionChange(_keys: Array<string | number>, rows: unknown[]) {
  selectedRows.value = rows as ExcelRow[];
}

function handleRefresh() {
  loading.value = true;
  setTimeout(() => {
    loading.value = false;
    message.success('刷新成功');
    loadMockData();
    emit('refresh');
  }, 500);
}

function handleSubmit() {
  if (selectedRows.value.length === 0) {
    message.warning('请选择至少一行数据');
    return;
  }
  emit('select', selectedRows.value, columnConditions.value);
  message.success(`已选择 ${selectedRows.value.length} 条数据`);
}

function menuSelect(menu: any) {
  if (menu.orderId) {
    pagination.value.page = 1;
    selectedRows.value = [];
    rowSelection.value.selectedRowKeys = [];
    searchValue.value = '';
  }
}

onMounted(() => {
  // 如果有初始数据则加载
  if (props.config?.data) {
    loadMockData();
  }
});
</script>

<template>
  <PanelContainer
    :title="modalTitle || 'Excel数据面板'"
    icon="i-carbon-table"
    :loading="loading"
    @refresh="handleRefresh"
  >
    <template #actions>
      <NUpload :show-file-list="false" :custom-request="handleUpload" accept=".xlsx,.xls" :show-upload-button="false">
        <NButton size="small" quaternary>
          <template #icon>
            <NIcon :component="CloudUploadOutline" aria-hidden="true" />
          </template>
          导入
        </NButton>
      </NUpload>
    </template>

    <div class="excel-data-panel">
      <!-- 侧边栏（多选择器时显示） -->
      <NLayout v-if="showSider" has-sider class="excel-layout">
        <NLayoutSider bordered :width="200" class="selector-sider">
          <div class="sider-menu">
            <div
              v-for="menu in sourceMenus"
              :key="menu.orderId"
              class="sider-item"
              :class="{ active: selectorName === menu.selectorName }"
              role="button"
              tabindex="0"
              @click="menuSelect(menu)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ menu.selectorName || '选择器' }}
            </div>
          </div>
        </NLayoutSider>
        <NLayoutContent class="excel-content">
          <!-- 工具栏 -->
          <div class="excel-toolbar">
            <NSpace align="center">
              <NInput
                v-model:value="searchValue"
                placeholder="搜索数据..."
                clearable
                style="width: 250px"
                @keyup.enter="handleSearch"
              >
                <template #prefix>
                  <NIcon :component="SearchOutline" aria-hidden="true" />
                </template>
              </NInput>
              <NButton size="small" type="primary" @click="handleSearch">搜索</NButton>
              <NButton size="small" quaternary @click="handleReset">
                <template #icon>
                  <NIcon :component="ReloadOutline" aria-hidden="true" />
                </template>
                重置
              </NButton>
            </NSpace>
            <NSpace>
              <NTag v-if="selectedRows.length > 0" type="info">已选择 {{ selectedRows.length }} 项</NTag>
            </NSpace>
          </div>

          <!-- 数据表格 -->
          <div class="excel-table">
            <NDataTable
              v-model:checked-row-keys="rowSelection.selectedRowKeys"
              :columns="columns"
              :data="excelData"
              :loading="loading"
              :pagination="pagination"
              :row-key="(row: ExcelRow) => row.$index"
              striped
              :scroll-x="columns.length * 150 + 50"
              @update:page="handlePageChange"
              @update:page-size="handlePageSizeChange"
              @update:checked-row-keys="handleSelectionChange"
            />
          </div>

          <!-- 提交按钮 -->
          <div v-if="selectedRows.length > 0" class="excel-footer">
            <NButton type="primary" @click="handleSubmit">确认选择 ({{ selectedRows.length }})</NButton>
          </div>
        </NLayoutContent>
      </NLayout>

      <!-- 无侧边栏布局 -->
      <NLayout v-else class="excel-layout-single">
        <!-- 工具栏 -->
        <div class="excel-toolbar">
          <NSpace align="center">
            <NInput
              v-model:value="searchValue"
              placeholder="搜索数据..."
              clearable
              style="width: 250px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NInput>
            <NButton size="small" type="primary" @click="handleSearch">搜索</NButton>
            <NButton size="small" quaternary @click="handleReset">
              <template #icon>
                <NIcon :component="ReloadOutline" aria-hidden="true" />
              </template>
              重置
            </NButton>
          </NSpace>
          <NSpace>
            <NTag v-if="selectedRows.length > 0" type="info">已选择 {{ selectedRows.length }} 项</NTag>
          </NSpace>
        </div>

        <!-- 数据表格 -->
        <div class="excel-table">
          <NDataTable
            v-model:checked-row-keys="rowSelection.selectedRowKeys"
            :columns="columns"
            :data="excelData"
            :loading="loading"
            :pagination="pagination"
            :row-key="(row: ExcelRow) => row.$index"
            striped
            :scroll-x="columns.length * 150 + 50"
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
            @update:checked-row-keys="handleSelectionChange"
          />
        </div>

        <!-- 提交按钮 -->
        <div v-if="selectedRows.length > 0" class="excel-footer">
          <NButton type="primary" @click="handleSubmit">确认选择 ({{ selectedRows.length }})</NButton>
        </div>
      </NLayout>

      <!-- 空状态 -->
      <div v-if="excelData.length === 0 && !loading" class="empty-state">
        <Icon icon="ion:-qr-code-outline" aria-hidden="true" />
        <p>暂无数据</p>
        <p class="empty-hint">点击上方"导入"按钮上传Excel文件</p>
      </div>
    </div>
  </PanelContainer>
</template>

<style scoped>
.excel-data-panel {
  height: 100%;
}

.excel-layout {
  height: 400px;
  background: transparent;
}

.excel-layout-single {
  height: 400px;
  display: flex;
  flex-direction: column;
}

.selector-sider {
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.sider-menu {
  padding: 8px;
}

.sider-item {
  padding: 10px 16px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  color: var(--text-1);
}

.sider-item:hover {
  background: #e8f4ff;
}

.sider-item.active {
  background: rgb(var(--primary-color));
  color: #fff;
}

.excel-content {
  padding: 0 12px;
  display: flex;
  flex-direction: column;
}

.excel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  flex-wrap: wrap;
  gap: 12px;
}

.excel-table {
  flex: 1;
  overflow: auto;
}

.excel-footer {
  padding: 12px 0;
  text-align: center;
  border-top: 1px solid var(--line-color);
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px;
  color: var(--text-3);
}

.empty-state p {
  margin: 8px 0;
}

.empty-hint {
  font-size: 12px;
}
</style>
