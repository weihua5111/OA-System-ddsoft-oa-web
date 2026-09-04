<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NSpace, NTag, NAvatar, NModal } from 'naive-ui';

import { useLoading } from '@sa/hooks';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { fetchGetRoleAssignUserList, fetchUnassignUserFromRole, fetchAssignUsersToRole } from '../api';
import type { UserItem } from '../types';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({
  name: 'RoleAuthUserDrawer'
});

interface Props {
  visible: boolean;
  rowData?: Api.System.Role | null;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}

const emit = defineEmits<Emits>();

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();

const tableData = ref<UserItem[]>([]);
const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0
});

const searchParams = ref({
  userName: '',
  loginName: ''
});

const selectedRowKeys = ref<CommonType.IdType[]>([]);

const columns = [
  {
    title: $t('page.system.user.loginName'),
    key: 'loginName',
    width: 120
  },
  {
    title: $t('page.system.user.userName'),
    key: 'userName',
    width: 100
  },
  {
    title: $t('page.system.user.phonenumber'),
    key: 'phonenumber',
    width: 120
  },
  {
    title: $t('page.system.dept.deptName'),
    key: 'officeName',
    width: 120
  },
  {
    title: $t('page.system.user.email'),
    key: 'email',
    width: 160
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 80,
    align: 'center'
  }
];

const drawerVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const title = computed(() => (props.rowData ? `分配用户 - ${props.rowData.roleName}` : '分配用户'));

async function loadData() {
  if (!props.rowData?.roleId) return;

  startLoading();
  try {
    const { data, error } = await fetchGetRoleAssignUserList({
      roleId: props.rowData.roleId,
      ...searchParams.value,
      pageNum: pagination.value.page,
      pageSize: pagination.value.pageSize
    });
    if (error) return;
    tableData.value = data?.records || [];
    pagination.value.total = data?.total || 0;
  } finally {
    endLoading();
  }
}

function handleOpenUserSelector() {
  userSelectorRef.value?.show();
}

async function handleAddUsers(userList: UserItem[]) {
  if (!props.rowData?.roleId || userList.length === 0) return;

  const userIds = userList.map(u => u.userId!);
  const { error } = await fetchAssignUsersToRole({
    roleId: props.rowData.roleId,
    userIds
  });
  if (error) return;

  window.$message?.success($t('common.updateSuccess'));
  loadData();
}

async function handleRemove(user: UserItem) {
  if (!props.rowData?.roleId || !user.userId) return;

  const { error } = await fetchUnassignUserFromRole({
    roleId: props.rowData.roleId,
    userId: user.userId
  });
  if (error) return;

  window.$message?.success($t('common.deleteSuccess'));
  loadData();
}

function handlePageChange(page: number) {
  pagination.value.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
  loadData();
}

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

watch(
  () => props.visible,
  val => {
    if (val) {
      loadData();
      searchParams.value = { userName: '', loginName: '' };
      pagination.value.page = 1;
      selectedRowKeys.value = [];
    }
  }
);

const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
</script>

<template>
  <NDrawer v-model:show="drawerVisible" :title="title" display-directive="show" :width="800" class="max-w-90%">
    <NDrawerContent :native-scrollbar="false" closable>
      <template #header>
        <NSpace vertical :size="4">
          <div>{{ title }}</div>
          <NTag v-if="rowData" type="info" size="small">
            角色标识: {{ rowData.roleKey }}
          </NTag>
        </NSpace>
      </template>

      <NSpace vertical :size="16">
        <NCard size="small" :bordered="false">
          <NSpace>
            <NButton
              v-if="hasAuth('system:role:edit')"
              type="primary"
              size="small"
              @click="handleOpenUserSelector"
            >
              <template #icon>
                <n-icon aria-hidden="true"><i class="i-material-symbols-person-add-outline" /></n-icon>
              </template>
              添加用户
            </NButton>
          </NSpace>
        </NCard>

        <NDataTable
          :columns="columns"
          :data="tableData"
          :loading="loading"
          :row-key="row => row.userId"
          :pagination="{
            page: pagination.page,
            pageSize: pagination.pageSize,
            total: pagination.total,
            'onUpdate:page': handlePageChange,
            'onUpdate:pageSize': handlePageSizeChange
          }"
          :max-height="500"
        >
          <template #actions="{ row }">
            <NButton v-if="hasAuth('system:role:edit')" text type="error" size="small" @click="handleRemove(row)">
              {{ $t('common.delete') }}
            </NButton>
          </template>
        </NDataTable>
      </NSpace>
    </NDrawerContent>
  </NDrawer>

  <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleAddUsers" />
</template>

<style scoped></style>
