/** * UserPermission - 用户权限配置组件 * @description 用于选择指定用户作为办理权限 */
<script setup lang="ts">
import { computed, h, ref, watch } from 'vue';
import { NAvatar, NButton, NDataTable, NEmpty, NSelect, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchGetUserList } from '@/service/api/system/user';
import Icon from '@/components/common/Icon.vue';
import type { UserOption } from '../types';

// 导入 h 函数用于渲染

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => []
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: number[]): void;
}>();

defineOptions({ name: 'UserPermission' });

interface Props {
  /** 选中的用户ID列表 */
  modelValue?: number[];
}

/** 选中的用户ID列表 */
const selectedUsers = ref<number[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 用户选项列表 */
const userOptions = ref<Array<{ label: string; value: number; entry?: UserOption }>>([]);

/** 已选项列表 */
const selectedUserList = computed(() => {
  return userOptions.value
    .filter(u => selectedUsers.value.includes(u.value))
    .map(u => u.entry || { userId: u.value, userName: '', nickName: u.label });
});

/** 表格列定义 */
const columns: DataTableColumns<UserOption> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => index + 1
  },
  {
    title: '用户名称',
    key: 'nickName',
    ellipsis: { tooltip: true }
  },
  {
    title: '用户名',
    key: 'userName',
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: row => {
      return h(
        NButton,
        {
          text: true,
          type: 'error',
          size: 'small',
          onClick: () => removeUser(row.userId)
        },
        { default: () => '移除' }
      );
    }
  }
];

/** 加载用户列表 */
async function loadUsers() {
  loading.value = true;
  try {
    const res = await fetchGetUserList({ pageNum: 1, pageSize: 100 });
    // 用户分页接口返回 { rows, total }
    const list = res.data?.rows || [];
    userOptions.value = list.map((u: any) => ({
      label: u.nickName || u.userName,
      value: u.userId,
      entry: {
        userId: u.userId,
        userName: u.userName || '',
        nickName: u.nickName || u.userName || '',
        deptId: u.deptId,
        deptName: u.dept?.deptName || ''
      }
    }));
  } finally {
    loading.value = false;
  }
}

/** 移除用户 */
function removeUser(userId: number) {
  const index = selectedUsers.value.indexOf(userId);
  if (index > -1) {
    selectedUsers.value.splice(index, 1);
    emit('update:modelValue', [...selectedUsers.value]);
  }
}

/** 监听选中用户变化 */
watch(
  () => props.modelValue,
  val => {
    if (val) {
      selectedUsers.value = [...val];
    }
  },
  { immediate: true }
);

/** 监听选择器变化 */
watch(selectedUsers, val => {
  emit('update:modelValue', [...val]);
});
</script>

<template>
  <div class="user-permission">
    <NSpace vertical :size="12">
      <!-- 用户选择器 -->
      <NSelect
        v-model:value="selectedUsers"
        multiple
        filterable
        placeholder="请选择用户"
        :options="userOptions"
        :loading="loading"
        :render-label="(option: any) => option.label"
        @scroll="() => {}"
        @focus="loadUsers"
      />

      <!-- 已选用户列表 -->
      <div v-if="selectedUserList.length > 0" class="selected-list">
        <div class="list-header">
          <span class="count">已选择 {{ selectedUserList.length }} 个用户</span>
          <NButton
            text
            type="error"
            size="small"
            @click="
              selectedUsers = [];
              emit('update:modelValue', []);
            "
          >
            清空全部
          </NButton>
        </div>

        <NDataTable
          :columns="columns"
          :data="selectedUserList"
          :bordered="false"
          size="small"
          :pagination="false"
          :max-height="200"
        />
      </div>

      <!-- 空状态 -->
      <NEmpty v-else description="请从上方选择用户" />
    </NSpace>
  </div>
</template>

<style scoped>
.user-permission {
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
