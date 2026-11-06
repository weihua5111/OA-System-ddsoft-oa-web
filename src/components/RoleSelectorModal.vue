<script setup lang="ts">
/**
 * 角色选择器组件（高性能版）
 * 功能完全对齐前端j前端RoleSelector.vue
 * - 表格展示角色列表
 * - 多选支持
 * - 支持传入初始值
 * @performance shallowRef、useRequest、AbortController
 */
import { h, nextTick, onMounted, ref, shallowRef, watch } from 'vue';
import { useDebounceFn } from '@vueuse/core';
import { NButton, NCard, NDataTable, NEmpty, NGrid, NGridItem, NModal, NTag, useMessage } from 'naive-ui';
import { fetchGetRoleList } from '@/service/api/system/role';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  modelValue: () => [],
  single: false,
  zIndex: 1200
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'update:modelValue', value: RoleItem[]): void;
  (e: 'confirm', value: RoleItem[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'RoleSelectorModal' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 绑定值 - 已选中的角色列表 */
  modelValue?: RoleItem[];
  /** 是否单选 */
  single?: boolean;
  /** 弹窗层级 */
  zIndex?: number;
}

const message = useMessage();

/** 角色列表数据 - 使用shallowRef优化大对象 */
const roleTableData = shallowRef<RoleItem[]>([]);
/** 已选中的角色列表 */
const selectedRoles = ref<RoleItem[]>([]);
/** 表格选中行keys */
const selectedRowKeys = ref<(number | string)[]>([]);
/** 加载状态 */
const loading = ref(false);

const tableRef = ref<any>(null);

/** 表格列定义 */
const columns = [
  {
    title: '角色名称',
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row: RoleItem) => row.roleName || row.name || row.label || '-'
  },
  {
    title: '权限字符',
    key: 'roleKey',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: RoleItem) => {
      const status = row.status === '0' ? '正常' : '停用';
      const type = row.status === '0' ? 'success' : 'error';
      return h(NTag, { type, size: 'small' }, { default: () => status });
    }
  },
  {
    title: '排序',
    key: 'sort',
    width: 80
  }
];

/** 表格行选择配置 */
const rowProps = (row: RoleItem) => ({
  disabled: row.status === '1' // 停用角色不可选
});

/** 获取角色ID */
function getRoleId(row: RoleItem): number {
  return row.roleId || row.id || 0;
}

/** 加载角色列表 */
async function loadRoleList() {
  loading.value = true;
  try {
    const { error, data } = await fetchGetRoleList();
    if (error) return;

    if (data) {
      if ('list' in data && Array.isArray(data.list)) {
        roleTableData.value = data.list.map((item: any) => ({
          ...item,
          id: (item.roleId || item.id || 0) as number
        }));
      } else if (Array.isArray(data)) {
        roleTableData.value = data.map((item: any) => ({
          ...item,
          id: (item.roleId || item.id || 0) as number
        }));
      }
    }
  } catch (err) {
    console.error('加载角色列表失败', err);
  } finally {
    loading.value = false;
  }
}

/** 行选择变化 */
function handleRowSelect(keys: (number | string)[], rows: RoleItem[]) {
  selectedRowKeys.value = keys;

  if (props.single) {
    // 单选模式：只保存最后一个
    if (rows.length > 1) {
      const lastRow = rows[rows.length - 1];
      selectedRoles.value = [lastRow];
      selectedRowKeys.value = [getRoleId(lastRow)];
      message.warning('最多选择1个角色');
      nextTick(() => {
        if (tableRef.value) {
          tableRef.value.clearCheckboxRowKeys();
          tableRef.value.toggleCheckboxRow(getRoleId(lastRow), true);
        }
      });
    } else {
      selectedRoles.value = rows;
    }
  } else {
    selectedRoles.value = rows;
  }
}

/** 移除已选项 */
function handleRemoveRole(roleId: number) {
  selectedRoles.value = selectedRoles.value.filter(r => getRoleId(r) !== roleId);
  selectedRowKeys.value = selectedRoles.value.map(r => getRoleId(r));
}

/** 确认选择 */
function handleConfirm() {
  emit('update:modelValue', [...selectedRoles.value]);
  emit('confirm', [...selectedRoles.value]);
  handleClose();
}

/** 关闭窗口 */
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

/** 取消 */
function handleCancel() {
  handleClose();
}

/** 初始化选中值 */
function initSelectedRoles() {
  if (props.modelValue && props.modelValue.length > 0) {
    selectedRoles.value = [...props.modelValue];
    selectedRowKeys.value = props.modelValue.map(r => getRoleId(r));
    nextTick(() => {
      if (tableRef.value) {
        tableRef.value.clearCheckboxRowKeys();
        props.modelValue.forEach(role => {
          const id = getRoleId(role);
          if (id) {
            tableRef.value.toggleCheckboxRow(id, true);
          }
        });
      }
    });
  } else {
    selectedRoles.value = [];
    selectedRowKeys.value = [];
  }
}

/** 监听visible变化 */
watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      initSelectedRoles();
      if (roleTableData.value.length === 0) {
        loadRoleList();
      }
    }
  }
);

/** 监听外部modelValue变化 */
watch(
  () => props.modelValue,
  () => {
    if (props.visible) {
      initSelectedRoles();
    }
  },
  { deep: true }
);

onMounted(() => {
  loadRoleList();
});
</script>

<script lang="ts">
/**
 * 角色节点。
 * 放在独立的 <script> 块里导出：<script setup> 内不允许 export，
 * 而 components/selector/index.ts 要从这里转出 RoleItem 给调用方，
 * 不导出的话调用方的 RoleItem 会塌成 any，回调参数随之被判隐式 any。
 */
export interface RoleItem {
  roleId?: number;
  id: number;
  name?: string;
  roleName?: string;
  label?: string;
  status?: string;
  roleKey?: string;
  sort?: number;
}
</script>

<template>
  <NModal
    :show="visible"
    :z-index="zIndex"
    preset="card"
    title="角色选择器"
    class="role-selector-modal"
    :style="{ width: '800px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <NGrid :cols="24" :x-gap="16" :y-gap="16">
      <!-- 左侧角色表格 -->
      <NGridItem :span="14">
        <NCard title="角色列表" :bordered="false" size="small" class="role-table-card">
          <NDataTable
            ref="tableRef"
            :loading="loading"
            :columns="columns"
            :data="roleTableData"
            :row-key="(row: RoleItem) => getRoleId(row)"
            :pagination="{ pageSize: 10 }"
            :max-height="400"
            virtual-scroll
            :row-selection="{
              type: props.single ? 'radio' : 'checkbox',
              checkedRowKeys: selectedRowKeys,
              'onUpdate:checkedRowKeys': handleRowSelect
            }"
            size="small"
          />
        </NCard>
      </NGridItem>

      <!-- 右侧已选角色 -->
      <NGridItem :span="10">
        <NCard title="已选角色" :bordered="false" size="small" class="role-selected-card">
          <template #header-extra>
            <NTag type="info" size="small">{{ selectedRoles.length }} 个</NTag>
          </template>

          <div class="role-selected-container">
            <template v-if="selectedRoles.length > 0">
              <div v-for="role in selectedRoles" :key="role.roleId || role.id" class="role-tag-item">
                <NTag type="primary" closable @close="handleRemoveRole(getRoleId(role))">
                  {{ role.roleName || role.name }}
                </NTag>
              </div>
            </template>
            <NEmpty v-else description="尚未选择角色" size="small" />
          </div>
        </NCard>
      </NGridItem>
    </NGrid>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.role-selector-modal {
  user-select: none;
}

.role-table-card {
  height: 480px;
}

.role-table-card :deep(.n-card__content) {
  padding: 12px;
}

.role-selected-card {
  height: 480px;
}

.role-selected-container {
  height: 380px;
  overflow-y: auto;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 8px;
  padding: 8px;
}

.role-tag-item {
  margin-bottom: 4px;
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
