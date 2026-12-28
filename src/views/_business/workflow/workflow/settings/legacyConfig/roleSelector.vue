<script setup lang="ts">
/**
 * 角色选择器组件
 * @description 从j前端旧tr完整迁移100%功能，使用真实API
 * @author 2026-06-08
 */
import { computed, h, ref, watch } from 'vue';
import { NButton, NDataTable, NIcon, NInput, NModal, NPagination, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { SearchOutline } from '@vicons/ionicons5';
// 2026-06-08 从j前端旧tr迁移：引入真实API（之前是mock数据）
import { fetchGetRoleList } from '@/service/api/system/role';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  multiple: false,
  limit: 0,
  defaultSelected: () => []
});

const emit = defineEmits<Emits>();

defineOptions({
  name: 'RoleSelector',
  inheritAttrs: false
});

const message = useMessage();

// Types
interface RoleItem {
  id: string | number;
  name: string;
  roleName?: string;
  roleKey?: string;
}

interface Props {
  visible?: boolean;
  multiple?: boolean;
  limit?: number;
  defaultSelected?: RoleItem[];
}

interface Emits {
  (e: 'confirm', value: RoleItem[]): void;
  (e: 'cancel'): void;
  (e: 'update:visible', value: boolean): void;
}

// Refs
const dialogVisible = ref(false);
const searchKeyword = ref('');
const tableRef = ref();
const selectedRoles = ref<RoleItem[]>([]);
const currentPage = ref(1);
const pageSize = ref(10);
const total = ref(0);
const checkedRowKeys = ref<(string | number)[]>([]);
const loading = ref(false);

// 2026-06-08 从j前端旧tr迁移：存储所有角色数据（用于客户端搜索）
const allRoles = ref<RoleItem[]>([]);

// Table columns
const columns = computed<DataTableColumns<RoleItem>>(() => {
  // 显式标注局部数组，使 type 字面量与 render 行参数按 naive 列契约上下文推断
  const cols: DataTableColumns<RoleItem> = [];
  if (props.multiple) {
    cols.push({
      type: 'selection',
      width: 55,
      align: 'center'
    });
  }
  cols.push({
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center',
    render: (_row, index) => index + 1
  });
  cols.push({
    title: '角色名称',
    key: 'name',
    width: 150,
    ellipsis: {
      tooltip: true
    },
    render: row => row.name || row.roleName || '-'
  });
  cols.push({
    title: '角色标识',
    key: 'roleKey',
    width: 150,
    ellipsis: {
      tooltip: true
    }
  });
  return cols;
});

// 2026-06-08 从j前端旧tr迁移：从API获取角色列表（之前是mock数据）
async function fetchRoles() {
  loading.value = true;
  try {
    const res = await fetchGetRoleList({
      pageNum: 1,
      pageSize: 9999, // 获取所有数据用于搜索
      roleName: searchKeyword.value || undefined
    });

    if (res.data && res.data.rows) {
      // 转换数据格式，统一字段名
      allRoles.value = res.data.rows.map((item: any) => ({
        id: item.roleId || item.id,
        name: item.roleName || item.name,
        roleName: item.roleName,
        roleKey: item.roleKey
      }));
      total.value = res.data.total || res.data.rows.length;
    } else if (Array.isArray(res.data)) {
      allRoles.value = res.data.map((item: any) => ({
        id: item.roleId || item.id,
        name: item.roleName || item.name,
        roleName: item.roleName,
        roleKey: item.roleKey
      }));
      total.value = res.data.length;
    } else {
      allRoles.value = [];
      total.value = 0;
    }
  } catch (error) {
    console.error('获取角色列表失败:', error);
    message.error('获取角色列表失败');
    allRoles.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

// Computed
const filteredRoles = computed(() => {
  let result = allRoles.value;

  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    result = result.filter(
      role =>
        (role.name || '').toLowerCase().includes(keyword) ||
        (role.roleName || '').toLowerCase().includes(keyword) ||
        (role.roleKey || '').toLowerCase().includes(keyword)
    );
  }

  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return result.slice(start, end);
});

// Watch
watch(
  () => props.visible,
  newVal => {
    dialogVisible.value = newVal;
    if (newVal) {
      initData();
    }
  }
);

watch(dialogVisible, newVal => {
  emit('update:visible', newVal);
});

// Methods
function initData() {
  currentPage.value = 1;
  selectedRoles.value = [...props.defaultSelected];
  checkedRowKeys.value = props.defaultSelected.map(role => role.id);
  // 2026-06-08 从j前端旧tr迁移：获取真实数据
  fetchRoles();
}

function handleSearch() {
  currentPage.value = 1;
  // 2026-06-08 从j前端旧tr迁移：搜索时重新获取数据
  fetchRoles();
}

function handleSelectionChange(rowKeys: (string | number)[]) {
  if (props.multiple) {
    if (props.limit > 0 && rowKeys.length > props.limit) {
      message.warning(`最多只能选择 ${props.limit} 项`);
      checkedRowKeys.value = rowKeys.slice(0, props.limit);
      return;
    }
    checkedRowKeys.value = rowKeys;
    selectedRoles.value = allRoles.value.filter(role => rowKeys.includes(role.id));
  }
}

function handleRemoveSelected(role: RoleItem) {
  const index = selectedRoles.value.findIndex(item => item.id === role.id);
  if (index > -1) {
    selectedRoles.value.splice(index, 1);
    checkedRowKeys.value = checkedRowKeys.value.filter(key => key !== role.id);
  }
}

function handleSizeChange() {
  currentPage.value = 1;
}

function handleCurrentChange() {
  // Page change handled by computed
}

function handleConfirm() {
  if (selectedRoles.value.length === 0) {
    message.warning('请选择角色');
    return;
  }
  emit('confirm', [...selectedRoles.value]);
  handleClose();
}

function handleCancel() {
  emit('cancel');
  handleClose();
}

function handleClose() {
  dialogVisible.value = false;
  searchKeyword.value = '';
}

// Expose
defineExpose({
  showSelect() {
    dialogVisible.value = true;
    initData();
  },
  close() {
    handleClose();
  }
});
</script>

<template>
  <NModal
    v-model:show="dialogVisible"
    preset="card"
    title="选择角色"
    :style="{ width: '700px' }"
    :mask-closable="false"
    @close="handleClose"
  >
    <div class="role-selector-content">
      <div class="search-bar">
        <NInput v-model:value="searchKeyword" placeholder="搜索角色名称或标识" clearable @input="handleSearch">
          <template #prefix>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
        </NInput>
      </div>

      <div class="table-container">
        <NDataTable
          ref="tableRef"
          :loading="loading"
          :columns="columns"
          :data="filteredRoles"
          :row-key="(row: RoleItem) => row.id"
          :row-props="
            (row: RoleItem) => ({
              style: 'cursor: pointer',
              class: selectedRoles.some(role => role.id === row.id) ? 'selected-row' : ''
            })
          "
          :pagination="false"
          @update:checked-row-keys="handleSelectionChange"
        />
      </div>

      <div v-if="multiple && selectedRoles.length > 0" class="selected-info">
        <NTag
          v-for="role in selectedRoles"
          :key="role.id"
          closable
          class="selected-tag"
          @close="handleRemoveSelected(role)"
        >
          {{ role.name || role.roleName }}
        </NTag>
      </div>

      <div v-if="total > pageSize" class="pagination-container">
        <NPagination
          v-model:page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :item-count="total"
          show-size-picker
          @update:page="handleCurrentChange"
          @update:page-size="handleSizeChange"
        />
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <span v-if="multiple && limit > 0" class="selection-hint">
          已选择 {{ selectedRoles.length }} / {{ limit }} 项
        </span>
        <NSpace justify="end">
          <NButton @click="handleCancel">取消</NButton>
          <NButton type="primary" :disabled="multiple && selectedRoles.length === 0" @click="handleConfirm">
            确定
          </NButton>
        </NSpace>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.role-selector-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.search-bar {
  display: flex;
  gap: 12px;
}

.search-bar :deep(.n-input) {
  max-width: 300px;
}

.table-container {
  border: 1px solid var(--line-color);
  border-radius: 4px;
}

.selected-info {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 4px;
  min-height: 40px;
}

.selected-tag {
  margin: 0;
}

.pagination-container {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}

.selection-hint {
  color: var(--text-3);
  font-size: 14px;
  margin-right: auto;
}

:deep(.selected-row) {
  background-color: #ecf5ff;
}
</style>
