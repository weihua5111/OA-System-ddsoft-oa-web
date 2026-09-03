<script setup lang="ts">
/**
 * 权限管理组件
 * 管理文件/文件夹的访问权限
 */
import { ref, computed, onMounted, h } from 'vue';
import {
  NCard,
  NDataTable,
  NButton,
  NSpace,
  NTag,
  NIcon,
  NEmpty,
  NText,
  NCheckbox,
  NCheckboxGroup,
  useMessage,
  useDialog
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';;
import { fetchGetFileAuthUsers, fetchSetFileAuth } from '@/service/api/file';
import type { FileItem, AuthUserItem } from '@/types/api/file';

defineOptions({
  name: 'AuthorityCpn'
});

interface Props {
  /** 文件ID */
  fileId?: string | number;
  /** 是否显示 */
  visible: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const saving = ref(false);
const authUsers = ref<AuthUserItem[]>([]);
const selectedRowKeys = ref<(string | number)[]>([]);

// 权限选项
const permissionOptions = [
  { label: '查看', value: 'view' },
  { label: '下载', value: 'download' },
  { label: '编辑', value: 'edit' },
  { label: '删除', value: 'delete' },
  { label: '分享', value: 'share' }
];

// 渲染角色单元格
function renderRole(row: AuthUserItem) {
  return h(
    NTag,
    {
      size: 'small',
      type: row.role === 'admin' ? 'error' : 'info'
    },
    () => row.role === 'admin' ? '管理员' : '普通用户'
  );
}

// 渲染权限单元格
function renderPermissions(row: AuthUserItem) {
  return h(
    NCheckboxGroup,
    {
      value: row.permissions || [],
      'onUpdate:value': (val: string[]) => handlePermissionChange(row.id, val)
    },
    () => h(NSpace, { size: 'small' }, () =>
      permissionOptions.map(opt =>
        h(NCheckbox, { key: opt.value, value: opt.value }, () => opt.label)
      )
    )
  );
}

// 渲染操作按钮
function renderActions(row: AuthUserItem) {
  return h(NButton, {
    size: 'small',
    type: 'error',
    onClick: () => handleRemove(row.id)
  }, () => '移除');
}

// 表格列定义
const columns: DataTableColumns<AuthUserItem> = [
  {
    title: '用户名称',
    key: 'nickName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '用户名',
    key: 'userName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '角色',
    key: 'role',
    width: 100,
    render: renderRole
  },
  {
    title: '权限',
    key: 'permissions',
    render: renderPermissions
  },
  {
    title: $t('common.action'),
    key: 'actions',
    width: 100,
    align: 'center',
    render: renderActions
  }
];

// 加载权限用户列表
async function loadAuthUsers() {
  if (!props.fileId) return;

  loading.value = true;
  try {
    const res = await fetchGetFileAuthUsers({ fileId: props.fileId });
    if (res.code === 0 || res.code === '0') {
      authUsers.value = res.data || [];
    } else {
      message.error(res.message || res.msg || '获取权限用户失败');
    }
  } catch (error) {
    console.error('获取权限用户失败:', error);
    message.error('获取权限用户失败');
  } finally {
    loading.value = false;
  }
}

// 权限变更
function handlePermissionChange(userId: string | number, permissions: string[]) {
  const user = authUsers.value.find(u => u.id === userId);
  if (user) {
    user.permissions = permissions;
  }
}

// 添加用户
function handleAddUser() {
  // TODO: 打开用户选择器
  message.info('用户选择功能开发中');
}

// 移除用户
function handleRemove(userId: string | number) {
  dialog.warning({
    title: '确认移除',
    content: '确定要移除该用户的权限吗？',
    positiveText: '确认',
    negativeText: '取消',
    onPositiveClick: () => {
      authUsers.value = authUsers.value.filter(u => u.id !== userId);
      message.success('已移除用户权限');
    }
  });
}

// 保存权限设置
async function handleSave() {
  if (!props.fileId) {
    message.warning('文件ID无效');
    return;
  }

  saving.value = true;
  try {
    const authData = authUsers.value.map(user => ({
      userId: user.id,
      permissions: user.permissions || []
    }));

    const res = await fetchSetFileAuth({
      fileId: props.fileId,
      authList: authData
    });

    if (res.code === 0 || res.code === '0') {
      message.success('权限设置成功');
      emit('success');
      handleClose();
    } else {
      message.error(res.message || res.msg || '保存失败');
    }
  } catch (error) {
    console.error('保存权限失败:', error);
    message.error('保存权限失败');
  } finally {
    saving.value = false;
  }
}

// 关闭
function handleClose() {
  emit('update:visible', false);
}

// 监听显示状态
watch(() => props.visible, (visible) => {
  if (visible) {
    loadAuthUsers();
  }
});
</script>

<template>
  <n-modal
    :show="props.visible"
    preset="card"
    title="权限管理"
    :style="{ width: '900px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <!-- 工具栏 -->
    <div class="toolbar">
      <NSpace>
        <NButton size="small" type="primary" @click="handleAddUser">
          <template #icon>
            <Icon icon="ion:-user-add" aria-hidden="true" />
          </template>
          添加用户
        </NButton>
        <NButton
          size="small"
          type="success"
          :loading="saving"
          @click="handleSave"
        >
          <template #icon>
            <Icon icon="ion:-save" aria-hidden="true" />
          </template>
          保存设置
        </NButton>
      </NSpace>
    </div>

    <!-- 权限列表 -->
    <n-data-table
      v-if="authUsers.length > 0"
      :columns="columns"
      :data="authUsers"
      :loading="loading"
      :row-key="(row: AuthUserItem) => row.id"
      v-model:selected-row-keys="selectedRowKeys"
    />

    <!-- 空状态 -->
    <n-empty v-if="!loading && authUsers.length === 0" description="暂无权限设置" />

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
      </NSpace>
    </template>
  </n-modal>
</template>

<style scoped lang="scss">
.toolbar {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>
