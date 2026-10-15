<script setup lang="ts">
import { h, ref } from 'vue';
import { NButton, NCard, NDivider, NInput, NSelect, NSpace, NSwitch } from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import type { FlatResponseData } from '@sa/axios';
import { fetchBatchDeleteUser, fetchGetUserList, fetchUpdateUserStatus } from '@/service/api/system/user';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import { useDict } from '@/hooks/business/dict';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import TableHeaderOperation from '@/components/advanced/table-header-operation.vue';
import UserRoleDrawer from './components/UserRoleDrawer.vue';
import { USER_PERMS } from './perms';

defineOptions({
  name: 'UserListPage'
});

const appStore = useAppStore();
const { hasAuth } = useAuth();

const { options: statusOptions } = useDict('sys_normal_disable');

const { bool: userRoleVisible, setTrue: openUserRole } = useBoolean(false);
const editingUserId = ref<CommonType.IdType | null>(null);
const editingUserName = ref<string>('');

const searchParams = ref<Api.System.UserSearchParams>({
  pageNum: 1,
  pageSize: 10,
  userName: undefined,
  phonenumber: undefined,
  status: undefined
});

// 渲染状态单元格（0=正常 1=停用）
const switchingId = ref<number | null>(null);
function renderStatus(row: Api.System.UserInfo) {
  return h(NSwitch, {
    value: row.status === '0',
    loading: switchingId.value === row.userId,
    checkedChildren: '正常',
    uncheckedChildren: '停用',
    onUpdateValue: (val: boolean) => handleStatusChange(row.userId, val ? '0' : '1')
  });
}

// 渲染操作单元格
function renderOperate(row: Api.System.UserInfo) {
  const buttons = [];

  if (hasAuth(USER_PERMS.edit.code)) {
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:assignment-ind-outline',
        tooltipContent: '分配角色',
        onClick: () => handleAssignRole(row)
      })
    );
  }

  if (hasAuth(USER_PERMS.remove.code)) {
    if (buttons.length > 0) {
      buttons.push(h(NDivider, { vertical: true }));
    }
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'error',
        icon: 'material-symbols:delete-outline',
        tooltipContent: $t('common.delete'),
        popconfirmContent: $t('common.confirmDelete'),
        onPositiveClick: () => handleDelete(row.userId)
      })
    );
  }

  return h('div', { class: 'flex-center gap-8px' }, buttons);
}

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetUserList(searchParams.value),
    transform: (response: FlatResponseData<any, Api.System.UserList>) => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.pageNum = params.page;
      searchParams.value.pageSize = params.pageSize;
    },
    columns: () => [
      {
        type: 'selection',
        align: 'center',
        width: 48
      },
      {
        key: 'index',
        title: $t('common.index'),
        align: 'center',
        width: 64,
        render: (_, index) => index + 1
      },
      {
        key: 'userName',
        title: '用户名称',
        align: 'center',
        minWidth: 120
      },
      {
        key: 'nickName',
        title: '用户昵称',
        align: 'center',
        minWidth: 120
      },
      {
        key: 'deptName',
        title: '部门',
        align: 'center',
        minWidth: 120
      },
      {
        key: 'phonenumber',
        title: '手机号码',
        align: 'center',
        minWidth: 140
      },
      {
        key: 'email',
        title: '邮箱',
        align: 'center',
        minWidth: 160
      },
      {
        key: 'status',
        title: '状态',
        align: 'center',
        minWidth: 100,
        render: renderStatus
      },
      {
        key: 'createTime',
        title: '创建时间',
        align: 'center',
        minWidth: 160
      },
      {
        key: 'operate',
        title: $t('common.operate'),
        align: 'center',
        width: 200,
        render: renderOperate
      }
    ]
  });

const { checkedRowKeys, onBatchDeleted, onDeleted } = useTableOperate(data, 'userId', getData);

async function handleBatchDelete() {
  const { error } = await fetchBatchDeleteUser(checkedRowKeys.value);
  if (error) return;
  onBatchDeleted();
}

async function handleDelete(userId?: number) {
  if (!userId) return;
  const { error } = await fetchBatchDeleteUser([userId]);
  if (error) return;
  onDeleted();
}

function handleAssignRole(row: Api.System.UserInfo) {
  editingUserId.value = row.userId;
  editingUserName.value = row.nickName || row.userName;
  openUserRole();
}

async function handleStatusChange(userId: number, status: string) {
  const { error } = await fetchUpdateUserStatus({ userId, status });
  if (!error) {
    window.$message?.success('状态修改成功');
    getData();
  }
}

function handleSearch() {
  searchParams.value.pageNum = 1;
  getDataByPage(1);
}

function handleReset() {
  searchParams.value = {
    pageNum: 1,
    pageSize: 10,
    userName: undefined,
    phonenumber: undefined,
    status: undefined
  };
  getDataByPage(1);
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-12px overflow-hidden lt-sm:overflow-auto">
    <!-- 紧凑搜索行：去掉 NCard 包裹（其内边距会额外占一截高度），控件统一 size="small" -->
    <div class="flex-y-center flex-wrap gap-8px px-2px">
      <NInput
        v-model:value="searchParams.userName"
        placeholder="用户名称"
        clearable
        size="small"
        class="w-160px"
        @keydown.enter="handleSearch"
      />
      <NInput
        v-model:value="searchParams.phonenumber"
        placeholder="手机号码"
        clearable
        size="small"
        class="w-160px"
        @keydown.enter="handleSearch"
      />
      <NSelect
        v-model:value="searchParams.status"
        :options="statusOptions"
        placeholder="状态"
        clearable
        size="small"
        class="w-130px"
      />
      <NButton size="small" type="primary" @click="handleSearch">搜索</NButton>
      <NButton size="small" @click="handleReset">重置</NButton>
    </div>

    <NCard title="用户列表" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <template #header-extra>
        <TableHeaderOperation
          v-model:columns="columnChecks"
          :disabled-delete="checkedRowKeys.length === 0"
          :loading="loading"
          :show-add="false"
          :show-delete="hasAuth(USER_PERMS.remove.code)"
          @delete="handleBatchDelete"
          @refresh="getData"
        />
      </template>

      <NDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="data"
        size="small"
        :flex-height="!appStore.isMobile"
        :scroll-x="scrollX"
        :loading="loading"
        remote
        :row-key="row => row.userId"
        :pagination="mobilePagination"
        class="sm:h-full"
      />
    </NCard>

    <UserRoleDrawer
      v-model:visible="userRoleVisible"
      :user-id="editingUserId"
      :user-name="editingUserName"
      @submitted="getData"
    />
  </div>
</template>

<style scoped></style>
