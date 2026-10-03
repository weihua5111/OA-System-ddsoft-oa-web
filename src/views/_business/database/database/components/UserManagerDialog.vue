<script setup lang="ts">
/**
 * 数据库用户管理（Navicat 风格）
 * - 用户列表
 * - 创建/删除用户
 * - 修改密码
 * - 权限管理
 */
import { h, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchAlterUserPassword,
  fetchCreateUser,
  fetchDropUser,
  fetchGrantPrivileges,
  fetchUserList
} from '@/service/api/database';
import type { DatabaseUser } from '@/service/api/database';

interface Props {
  visible: boolean;
  connectionId: string | null;
}
const props = defineProps<Props>();
const emit = defineEmits<{ (e: 'update:visible', v: boolean): void }>();

const message = useMessage();
const userList = ref<DatabaseUser[]>([]);
const loading = ref(false);

const newUserForm = reactive({
  username: '',
  host: 'localhost',
  password: ''
});

const pwdForm = reactive({
  username: '',
  host: 'localhost',
  newPassword: ''
});

const grantForm = reactive({
  username: '',
  host: 'localhost',
  privileges: [] as string[],
  database: '',
  tableName: '*'
});

const privilegeOptions = [
  { label: 'ALL PRIVILEGES (全部)', value: 'ALL PRIVILEGES' },
  { label: 'SELECT (查询)', value: 'SELECT' },
  { label: 'INSERT (插入)', value: 'INSERT' },
  { label: 'UPDATE (更新)', value: 'UPDATE' },
  { label: 'DELETE (删除)', value: 'DELETE' },
  { label: 'CREATE (建库/表)', value: 'CREATE' },
  { label: 'DROP (删除)', value: 'DROP' },
  { label: 'ALTER (修改)', value: 'ALTER' },
  { label: 'INDEX (索引)', value: 'INDEX' },
  { label: 'REFERENCES (外键)', value: 'REFERENCES' }
];

const userColumns: DataTableColumns<DatabaseUser> = [
  { title: '用户名', key: 'username' },
  { title: '主机', key: 'host' },
  {
    title: '权限',
    key: 'privileges',
    width: 240,
    ellipsis: { tooltip: true },
    render: r =>
      h(
        NSpace,
        { size: 4 },
        {
          default: () =>
            (r.privileges || [])
              .slice(0, 5)
              .map((p: string) => h(NTag, { size: 'tiny', type: 'info', bordered: false }, () => p))
              .concat(
                (r.privileges || []).length > 5
                  ? [h('span', { class: 'text-12px' }, `+${r.privileges.length - 5}`)]
                  : []
              )
        }
      )
  },
  {
    title: '操作',
    key: 'op',
    width: 100,
    render: r =>
      h(
        NPopconfirm,
        {
          onPositiveClick: () => handleDelete(r)
        },
        {
          trigger: () => h(NButton, { size: 'tiny', type: 'error' }, () => '删除'),
          default: () => `确定删除用户 ${r.username}@${r.host}？`
        }
      )
  }
];

async function loadUsers() {
  if (!props.connectionId) return;
  loading.value = true;
  try {
    userList.value = await fetchUserList({ connectionId: props.connectionId });
  } catch {
    userList.value = [];
  } finally {
    loading.value = false;
  }
}

async function handleCreateUser() {
  if (!props.connectionId) return;
  if (!newUserForm.username || !newUserForm.password) {
    message.warning('请填写完整');
    return;
  }
  try {
    await fetchCreateUser({ connectionId: props.connectionId, ...newUserForm });
    message.success('创建成功');
    Object.assign(newUserForm, { username: '', host: 'localhost', password: '' });
    loadUsers();
  } catch {
    message.error('创建失败');
  }
}

async function handleDelete(u: DatabaseUser) {
  if (!props.connectionId || !u.username) return;
  try {
    await fetchDropUser({ connectionId: props.connectionId, username: u.username, host: u.host || '%' });
    message.success('已删除');
    loadUsers();
  } catch {
    message.error('删除失败');
  }
}

async function handleChangePassword() {
  if (!props.connectionId) return;
  if (!pwdForm.username || !pwdForm.newPassword) {
    message.warning('请填写完整');
    return;
  }
  try {
    await fetchAlterUserPassword({ connectionId: props.connectionId, ...pwdForm });
    message.success('密码已修改');
    pwdForm.newPassword = '';
  } catch {
    message.error('修改失败');
  }
}

async function handleGrant() {
  if (!props.connectionId) return;
  if (!grantForm.username || !grantForm.privileges.length) {
    message.warning('请选择用户和权限');
    return;
  }
  try {
    await fetchGrantPrivileges({
      connectionId: props.connectionId,
      username: grantForm.username,
      host: grantForm.host,
      privileges: grantForm.privileges,
      database: grantForm.database || undefined,
      tableName: grantForm.tableName
    });
    message.success('授权成功');
  } catch {
    message.error('授权失败');
  }
}

watch(
  () => props.visible,
  v => {
    if (v) loadUsers();
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="用户管理"
    style="width: 1000px; max-width: 95vw"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NTabs type="line" default-value="users">
      <NTabPane name="users" tab="用户列表">
        <NSpace vertical>
          <NSpace>
            <NButton type="primary" @click="loadUsers">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-refresh" /></NIcon>
              </template>
              刷新
            </NButton>
            <NTag :bordered="false" type="info">共 {{ userList.length }} 个用户</NTag>
          </NSpace>
          <NSpin :show="loading">
            <NDataTable :columns="userColumns" :data="userList" :bordered="true" size="small" :max-height="450" />
            <NEmpty v-if="!loading && !userList.length" description="暂无用户" />
          </NSpin>
        </NSpace>
      </NTabPane>

      <NTabPane name="create" tab="新建用户">
        <NCard size="small" hoverable>
          <NForm label-placement="left" label-width="100">
            <NFormItem label="用户名" required>
              <NInput v-model:value="newUserForm.username" placeholder="用户名" />
            </NFormItem>
            <NFormItem label="主机" required>
              <NInput v-model:value="newUserForm.host" placeholder="默认 localhost" />
            </NFormItem>
            <NFormItem label="密码" required>
              <NInput v-model:value="newUserForm.password" type="password" show-password-on="click" />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" @click="handleCreateUser">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-person-add" /></NIcon>
                </template>
                创建用户
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <NTabPane name="password" tab="修改密码">
        <NCard size="small" hoverable>
          <NForm label-placement="left" label-width="100">
            <NFormItem label="用户名" required>
              <NInput v-model:value="pwdForm.username" placeholder="用户名" />
            </NFormItem>
            <NFormItem label="主机">
              <NInput v-model:value="pwdForm.host" />
            </NFormItem>
            <NFormItem label="新密码" required>
              <NInput v-model:value="pwdForm.newPassword" type="password" show-password-on="click" />
            </NFormItem>
            <NFormItem>
              <NButton type="primary" @click="handleChangePassword">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-key" /></NIcon>
                </template>
                修改密码
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>

      <NTabPane name="grant" tab="授权管理">
        <NCard size="small" hoverable>
          <NForm label-placement="left" label-width="100">
            <NFormItem label="用户名" required>
              <NInput v-model:value="grantForm.username" placeholder="用户名" />
            </NFormItem>
            <NFormItem label="主机">
              <NInput v-model:value="grantForm.host" />
            </NFormItem>
            <NFormItem label="数据库">
              <NInput v-model:value="grantForm.database" placeholder="留空表示所有数据库" />
            </NFormItem>
            <NFormItem label="表">
              <NInput v-model:value="grantForm.tableName" placeholder="默认 *" />
            </NFormItem>
            <NFormItem label="权限">
              <NCheckboxGroup v-model:value="grantForm.privileges">
                <NSpace>
                  <NCheckbox v-for="p in privilegeOptions" :key="p.value" :value="p.value">
                    {{ p.label }}
                  </NCheckbox>
                </NSpace>
              </NCheckboxGroup>
            </NFormItem>
            <NFormItem>
              <NButton type="primary" @click="handleGrant">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-verified-user" /></NIcon>
                </template>
                授权
              </NButton>
            </NFormItem>
          </NForm>
        </NCard>
      </NTabPane>
    </NTabs>
  </NModal>
</template>

<style scoped>
.text-12px {
  font-size: 12px;
}
</style>
