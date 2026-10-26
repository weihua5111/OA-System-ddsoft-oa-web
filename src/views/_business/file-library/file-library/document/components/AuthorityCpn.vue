<script setup lang="ts">
/**
 * 权限管理组件
 * 管理文件/文件夹的访问权限
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NEmpty,
  NIcon,
  NSpace,
  NTag,
  NText,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { fetchGetFileAuthUsers, fetchSetFileAuth } from '@/service/api/file';
import type { AuthUserItem, FileItem } from '@/types/api/file';
import { $t } from '@/locales';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

defineOptions({
  name: 'AuthorityCpn'
});

interface Props {
  /** 文件ID */
  fileId?: string | number;
  /** 是否显示 */
  visible: boolean;
}

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const saving = ref(false);
const authUsers = ref<AuthUserItem[]>([]);
const selectedRowKeys = ref<(string | number)[]>([]);

// 权限选项
const permissionOptions = computed(() => [
  { label: $t('common.check'), value: 'view' },
  { label: $t('common.download'), value: 'download' },
  { label: $t('common.edit'), value: 'edit' },
  { label: $t('common.delete'), value: 'delete' },
  { label: $t('fileLibrary.contextMenu.share'), value: 'share' }
]);

// 渲染角色单元格
function renderRole(row: AuthUserItem) {
  return h(
    NTag,
    {
      size: 'small',
      type: row.role === 'admin' ? 'error' : 'info'
    },
    () => (row.role === 'admin' ? $t('fileLibrary.authority.admin') : $t('fileLibrary.authority.normalUser'))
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
    () =>
      h(NSpace, { size: 'small' }, () =>
        permissionOptions.value.map(opt => h(NCheckbox, { key: opt.value, value: opt.value }, () => opt.label))
      )
  );
}

// 渲染操作按钮
function renderActions(row: AuthUserItem) {
  return h(
    NButton,
    {
      size: 'small',
      type: 'error',
      onClick: () => handleRemove(row.id)
    },
    () => $t('fileLibrary.authority.remove')
  );
}

// 表格列定义
const columns = computed<DataTableColumns<AuthUserItem>>(() => [
  {
    title: $t('fileLibrary.authority.userName'),
    key: 'nickName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('fileLibrary.authority.username'),
    key: 'userName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('fileLibrary.authority.role'),
    key: 'role',
    width: 100,
    render: renderRole
  },
  {
    title: $t('fileLibrary.authority.permission'),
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
]);

// 加载权限用户列表
async function loadAuthUsers() {
  if (!props.fileId) return;

  loading.value = true;
  try {
    const res = await fetchGetFileAuthUsers({ fileId: props.fileId });
    if (res.code === 0 || res.code === '0') {
      authUsers.value = res.data || [];
    } else {
      message.error(res.message || res.msg || $t('fileLibrary.authority.loadUsersFailed'));
    }
  } catch (error) {
    console.error('获取权限用户失败:', error);
    message.error($t('fileLibrary.authority.loadUsersFailed'));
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
  message.info($t('fileLibrary.authority.userPickerInDevelopment'));
}

// 移除用户
function handleRemove(userId: string | number) {
  dialog.warning({
    title: $t('fileLibrary.authority.confirmRemoveTitle'),
    content: $t('fileLibrary.authority.confirmRemoveContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: () => {
      authUsers.value = authUsers.value.filter(u => u.id !== userId);
      message.success($t('fileLibrary.authority.userRemoved'));
    }
  });
}

// 保存权限设置
async function handleSave() {
  if (!props.fileId) {
    message.warning($t('fileLibrary.log.invalidFileId'));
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
      message.success($t('fileLibrary.authority.saveSuccess'));
      emit('success');
      handleClose();
    } else {
      message.error(res.message || res.msg || $t('common.saveFailed'));
    }
  } catch (error) {
    console.error('保存权限失败:', error);
    message.error($t('fileLibrary.authority.saveFailed'));
  } finally {
    saving.value = false;
  }
}

// 关闭
function handleClose() {
  emit('update:visible', false);
}

// 监听显示状态
watch(
  () => props.visible,
  visible => {
    if (visible) {
      loadAuthUsers();
    }
  }
);
</script>

<template>
  <NModal
    :show="props.visible"
    preset="card"
    :title="$t('fileLibrary.authority.title')"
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
          {{ $t('fileLibrary.authority.addUser') }}
        </NButton>
        <NButton size="small" type="success" :loading="saving" @click="handleSave">
          <template #icon>
            <Icon icon="ion:-save" aria-hidden="true" />
          </template>
          {{ $t('fileLibrary.authority.saveSettings') }}
        </NButton>
      </NSpace>
    </div>

    <!-- 权限列表 -->
    <NDataTable
      v-if="authUsers.length > 0"
      v-model:selected-row-keys="selectedRowKeys"
      :columns="columns"
      :data="authUsers"
      :loading="loading"
      :row-key="(row: AuthUserItem) => row.id"
    />

    <!-- 空状态 -->
    <NEmpty v-if="!loading && authUsers.length === 0" :description="$t('fileLibrary.authority.noPermissionSettings')" />

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">{{ $t('common.close') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.toolbar {
  margin-bottom: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>
