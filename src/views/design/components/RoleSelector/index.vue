<template>
  <el-dialog
    v-model="dialogVisible"
    title="角色选择器"
    width="600px"
    :z-index="5000"
    :close-on-click-modal="false"
    append-to-body
    @close="handleClose"
  >
    <div class="role-selector">
      <!-- 搜索区域 -->
      <div class="search-area">
        <el-input
          v-model="searchKeyword"
          placeholder="搜索角色名称"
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
          height="350"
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
          <el-table-column prop="name" label="角色名称" min-width="150" show-overflow-tooltip />
          <el-table-column prop="code" label="角色编码" width="150" show-overflow-tooltip />
          <el-table-column prop="status" label="状态" width="80" align="center">
            <template #default="scope">
              <el-tag :type="scope.row.status === 1 ? 'success' : 'danger'" size="small">
                {{ scope.row.status === 1 ? '正常' : '停用' }}
              </el-tag>
            </template>
          </el-table-column>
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
import { ref, reactive } from "vue";
import { Search } from "@element-plus/icons-vue";
import { ElMessage } from "element-plus";
import setSystemApi from "@/service/api/system/setSystem";

defineOptions({ name: "RoleSelector", inheritAttrs: false });

// ==================== Props & Emits ====================

interface RoleItem {
  id: string | number;
  name: string;
  code?: string;
  status?: number;
}

const props = defineProps<{
  limit?: number;
}>();

const emit = defineEmits<{
  (e: "confirm", role: RoleItem): void;
  (e: "cancel"): void;
}>();

// ==================== 状态 ====================

const dialogVisible = ref(false);
const loading = ref(false);
const searchKeyword = ref("");
const tableData = ref<RoleItem[]>([]);
const selectedId = ref<string | number>("");
const selectedRole = ref<RoleItem | null>(null);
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
    const res = await setSystemApi.findList({
      name: searchKeyword.value || undefined,
      pageNo: pagination.current,
      pageSize: pagination.pageSize
    });

    if (res.code === "0" || res.code === 0) {
      tableData.value = res.data || [];
      pagination.total = res.total || 0;
    }
  } catch (err) {
    console.error("加载角色列表失败:", err);
    ElMessage.error("加载角色列表失败");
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

function handleRowClick(row: RoleItem) {
  selectedId.value = row.id;
  selectedRole.value = row;
}

function handleRadioChange(row: RoleItem) {
  selectedRole.value = row;
}

function handleConfirm() {
  if (!selectedRole.value) {
    ElMessage.warning("请选择角色");
    return;
  }
  emit("confirm", selectedRole.value);
  handleClose();
}

function handleCancel() {
  handleClose();
  emit("cancel");
}

function handleClose() {
  dialogVisible.value = false;
  selectedId.value = "";
  selectedRole.value = null;
  searchKeyword.value = "";
  pagination.current = 1;
}

// ==================== 暴露方法 ====================

function show(preSelectedRole?: RoleItem) {
  dialogVisible.value = true;

  if (preSelectedRole) {
    selectedId.value = preSelectedRole.id;
    selectedRole.value = preSelectedRole;
  }

  loadData();
}

defineExpose({ show });
</script>

<style scoped lang="scss">
.role-selector {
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
