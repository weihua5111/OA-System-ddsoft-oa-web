<template>
  <el-dialog
    v-model="dialogVisible"
    title="表单选择器"
    width="900px"
    :z-index="5000"
    :close-on-click-modal="false"
    append-to-body
    @close="handleClose"
  >
    <div class="form-selector">
      <!-- 搜索区域 -->
      <div class="search-area">
        <el-input
          v-model="searchKeyword"
          placeholder="搜索表单名称"
          clearable
          style="width: 280px"
          @clear="handleSearchClear"
          @keyup.enter="handleSearch"
        >
          <template #append>
            <el-button @click="handleSearch">
              <el-icon><Search /></el-icon>
            </el-button>
          </template>
        </el-input>
      </div>

      <!-- 表格区域 -->
      <div class="table-area">
        <el-table
          ref="tableRef"
          v-loading="loading"
          :data="tableData"
          height="400"
          row-key="id"
          highlight-current-row
          @row-click="handleRowClick"
        >
          <el-table-column label="选择" width="60" align="center">
            <template #default="scope">
              <el-radio
                v-model="selectedId"
                :value="scope.row.id"
                @click.stop
                @change="handleRadioChange(scope.row)"
              >
                &nbsp;
              </el-radio>
            </template>
          </el-table-column>
          <el-table-column prop="name" label="表单名称" min-width="150" show-overflow-tooltip />
          <el-table-column prop="code" label="表单编码" width="150" show-overflow-tooltip />
          <el-table-column prop="version" label="版本" width="80" align="center" />
          <el-table-column prop="createByName" label="创建人" width="120" show-overflow-tooltip />
          <el-table-column prop="createTime" label="创建时间" width="180" />
        </el-table>

        <!-- 分页 -->
        <div class="pagination-area">
          <el-pagination
            v-model:current-page="pagination.current"
            v-model:page-size="pagination.pageSize"
            :total="pagination.total"
            :page-sizes="[10, 20, 50]"
            layout="total, sizes, prev, pager, next, jumper"
            @current-change="handlePageChange"
            @size-change="handleSizeChange"
          />
        </div>
      </div>
    </div>

    <template #footer>
      <el-button @click="handleCancel">取消</el-button>
      <el-button type="primary" @click="handleConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from "vue";
import { Search } from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import { fetchGetFormDesignPage } from "@/service/api/formDesign";

defineOptions({ name: "FormSelector" });

// ==================== Props & Emits ====================

interface FormItem {
  id: string;
  name: string;
  code: string;
  version: number;
  createByName?: string;
  createTime?: string;
}

interface Props {
  limit?: number;
}

const props = withDefaults(defineProps<Props>(), { limit: 1 });

const emit = defineEmits<{
  (e: "confirm", form: FormItem): void;
  (e: "cancel"): void;
}>();

// ==================== 状态 ====================

const dialogVisible = ref(false);
const loading = ref(false);
const searchKeyword = ref("");
const tableData = ref<FormItem[]>([]);
const selectedId = ref<string>("");
const selectedForm = ref<FormItem | null>(null);
const tableRef = ref();

const pagination = reactive({
  current: 1,
  pageSize: 10,
  total: 0
});

// ==================== 方法 ====================

async function loadData() {
  loading.value = true;
  try {
    const res = await fetchGetFormDesignPage({
      pageNo: pagination.current,
      pageSize: pagination.pageSize,
      name: searchKeyword.value || undefined
    });

    if (res.code === 0 || res.code === "0") {
      tableData.value = res.data?.records || [];
      pagination.total = res.data?.total || 0;
    }
  } catch (err) {
    console.error("加载表单列表失败:", err);
    ElMessage.error("加载表单列表失败");
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.current = 1;
  loadData();
}

function handleSearchClear() {
  searchKeyword.value = "";
  handleSearch();
}

function handlePageChange(page: number) {
  pagination.current = page;
  loadData();
}

function handleSizeChange(size: number) {
  pagination.pageSize = size;
  pagination.current = 1;
  loadData();
}

function handleRowClick(row: FormItem) {
  selectedId.value = row.id;
  selectedForm.value = row;
}

function handleRadioChange(row: FormItem) {
  selectedForm.value = row;
}

function handleConfirm() {
  if (!selectedForm.value) {
    ElMessage.warning("请选择表单");
    return;
  }
  emit("confirm", selectedForm.value);
  handleClose();
}

function handleCancel() {
  handleClose();
  emit("cancel");
}

function handleClose() {
  dialogVisible.value = false;
  selectedId.value = "";
  selectedForm.value = null;
  searchKeyword.value = "";
  pagination.current = 1;
}

// ==================== 暴露方法 ====================

function show(preSelectedForm?: FormItem) {
  dialogVisible.value = true;

  if (preSelectedForm) {
    selectedId.value = preSelectedForm.id;
    selectedForm.value = preSelectedForm;
  }

  loadData();
}

defineExpose({ show });
</script>

<style scoped lang="scss">
.form-selector {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 4px 0;
}

.search-area {
  display: flex;
  justify-content: flex-start;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.table-area {
  border: 1px solid #ebeef5;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.pagination-area {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  padding: 12px 16px;
  background: #fafafa;
  border-top: 1px solid #f0f0f0;
}

:deep(.el-table) {
  --el-table-border-color: #f0f0f0;
  --el-table-header-bg-color: #fafafa;

  border-radius: 0;

  th.el-table__cell {
    font-weight: 600;
    color: #303133;
    background-color: #fafafa !important;
  }

  tr:hover > td.el-table__cell {
    background-color: #f5f7fa !important;
  }

  .el-table__row {
    cursor: pointer;
    transition: background-color 0.2s;

    &.current-row,
    &:hover {
      background-color: #ecf5ff;
    }
  }

  .el-radio {
    display: flex;
    justify-content: center;
    align-items: center;
  }
}

:deep(.el-dialog) {
  border-radius: 12px;
  overflow: hidden;
}

:deep(.el-dialog__header) {
  padding: 16px 20px;
  margin: 0;
  border-bottom: 1px solid #f0f0f0;
  background: #fff;
}

:deep(.el-dialog__body) {
  padding: 20px;
  background: #fff;
}

:deep(.el-dialog__footer) {
  padding: 12px 20px;
  border-top: 1px solid #f0f0f0;
  background: #fafafa;
}

:deep(.el-pagination) {
  .el-pagination__total {
    color: #909399;
  }
}
</style>
