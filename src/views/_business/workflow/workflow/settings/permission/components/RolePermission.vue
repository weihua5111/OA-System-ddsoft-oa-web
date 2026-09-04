/**
 * RolePermission - 角色权限配置组件
 * @description 用于选择指定角色作为办理权限
 */
<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { NSpace, NSelect, NDataTable, NButton, NTag, NEmpty } from 'naive-ui';

import Icon from '@/components/Icon';
import { fetchGetRoleList } from '@/service/api/system/role';
import type { RoleOption } from '../types';

defineOptions({ name: 'RolePermission' });

interface Props {
  /** 选中的角色ID列表 */
  modelValue?: number[];
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => [],
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: number[]): void;
}>();

/** 选中的角色ID列表 */
const selectedRoles = ref<number[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 角色选项列表 */
const roleOptions = ref<Array<{ label: string; value: number; entry?: RoleOption }>>([]);

/** 已选项列表 */
const selectedRoleList = computed(() => {
  return roleOptions.value
    .filter((r) => selectedRoles.value.includes(r.value))
    .map((r) => r.entry || { roleId: r.value, roleName: '', roleKey: '' });
});

/** 表格列定义 */
const columns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row: any, index: number) => index + 1,
  },
  {
    title: '角色名称',
    key: 'roleName',
    ellipsis: { tooltip: true },
  },
  {
    title: '角色标识',
    key: 'roleKey',
    ellipsis: { tooltip: true },
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: (_row: any, _index: number, row: RoleOption) => {
      return h(
        NButton,
        {
          text: true,
          type: 'error',
          size: 'small',
          onClick: () => removeRole(row.roleId),
        },
        { default: () => '移除' }
      );
    },
  },
];

/** 加载角色列表 */
async function loadRoles() {
  loading.value = true;
  try {
    const res = await fetchGetRoleList({ page: 1, pageSize: 100 });
    const list = res.data?.list || [];
    roleOptions.value = list.map((r: any) => ({
      label: r.roleName,
      value: r.roleId,
      entry: {
        roleId: r.roleId,
        roleName: r.roleName || '',
        roleKey: r.roleKey || '',
      },
    }));
  } finally {
    loading.value = false;
  }
}

/** 移除角色 */
function removeRole(roleId: number) {
  const index = selectedRoles.value.indexOf(roleId);
  if (index > -1) {
    selectedRoles.value.splice(index, 1);
    emit('update:modelValue', [...selectedRoles.value]);
  }
}

/** 监听选中角色变化 */
watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      selectedRoles.value = [...val];
    }
  },
  { immediate: true }
);

/** 监听选择器变化 */
watch(selectedRoles, (val) => {
  emit('update:modelValue', [...val]);
});

// 导入 h 函数用于渲染
import { h } from 'vue';
</script>

<template>
  <div class="role-permission">
    <NSpace vertical :size="12">
      <!-- 角色选择器 -->
      <NSelect
        v-model:value="selectedRoles"
        multiple
        filterable
        placeholder="请选择角色"
        :options="roleOptions"
        :loading="loading"
        @focus="loadRoles"
      />

      <!-- 已选角色列表 -->
      <div v-if="selectedRoleList.length > 0" class="selected-list">
        <div class="list-header">
          <span class="count">已选择 {{ selectedRoleList.length }} 个角色</span>
          <NButton text type="error" size="small" @click="selectedRoles = []; emit('update:modelValue', [])">
            清空全部
          </NButton>
        </div>

        <NDataTable
          :columns="columns"
          :data="selectedRoleList"
          :bordered="false"
          size="small"
          :pagination="false"
          :max-height="200"
        />
      </div>

      <!-- 空状态 -->
      <NEmpty v-else description="请从上方选择角色" />
    </NSpace>
  </div>
</template>

<style scoped>
.role-permission {
  padding: 8px 0;
}

.selected-list {
  background: var(--n-color);
  border-radius: 4px;
  padding: 12px;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.count {
  font-size: 12px;
  color: var(--text-color-3);
}
</style>
