<script setup lang="ts">
import { ref, shallowRef, h } from 'vue';
import { NCard, NTag, NDivider } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


import { jsonClone } from '@sa/utils';
import { useBoolean } from '@sa/hooks';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useDownload } from '@/hooks/business/download';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import { useDict } from '@/hooks/business/dict';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import RoleFilters from './components/RoleFilters.vue';
import RoleTable from './components/RoleTable.vue';
import AddRoleModal from './components/AddRoleModal.vue';
import RoleDataScopeDrawer from './components/RoleDataScopeDrawer.vue';
import RoleAuthUserDrawer from './components/RoleAuthUserDrawer.vue';
import UserControl from './components/UserControl.vue';
import { fetchGetRoleList, fetchBatchDeleteRole, fetchUpdateRoleStatus } from './api';
import { dataScopeOptions } from './types';

defineOptions({
  name: 'RoleListPage'
});

const appStore = useAppStore();
const { download } = useDownload();
const { hasAuth } = useAuth();

useDict('sys_normal_disable');

const { bool: dataScopeDrawerVisible, setTrue: openDataScopeDrawer } = useBoolean(false);
const { bool: authUserDrawerVisible, setTrue: openAuthUserDrawer } = useBoolean(false);
const { bool: userControlVisible, setTrue: openUserControl, setFalse: closeUserControl } = useBoolean(false);
const { bool: roleModalVisible, setTrue: openRoleModal } = useBoolean(false);

const searchParams = ref<Api.System.RoleSearchParams>({
  pageNum: 1,
  pageSize: 10,
  roleName: null,
  roleKey: null,
  status: null,
  params: {}
});

// 渲染数据范围单元格
function renderDataScope(row: any) {
  const label = dataScopeOptions.find(opt => opt.value === row.dataScope)?.label || '-';
  return h(NTag, { type: 'info' }, () => label);
}

// 渲染状态单元格
function renderStatus(row: any) {
  return h(
    NTag,
    { type: row.status === '0' ? 'success' : 'error' },
    () => (row.status === '0' ? '正常' : '停用')
  );
}

// 渲染操作单元格
function renderOperate(row: any) {
  if (row.roleId === 1) return null;

  const buttons = [];

  if (hasAuth('system:role:edit')) {
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:drive-file-rename-outline',
        tooltipContent: $t('common.edit'),
        onClick: () => handleEdit(row)
      })
    );

    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:database',
        tooltipContent: '数据范围',
        onClick: () => handleDataScope(row)
      })
    );

    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:assignment-ind-outline',
        tooltipContent: '分配用户',
        onClick: () => handleAuthUser(row)
      })
    );
  }

  if (hasAuth('system:role:remove')) {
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
        onPositiveClick: () => handleDelete(row.roleId!)
      })
    );
  }

  return h('div', { class: 'flex-center gap-8px' }, buttons);
}

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetRoleList(searchParams.value),
    transform: response => defaultTransform(response),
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
        key: 'roleName',
        title: '角色名称',
        align: 'center',
        minWidth: 120
      },
      {
        key: 'roleKey',
        title: '角色标识',
        align: 'center',
        minWidth: 120
      },
      {
        key: 'roleSort',
        title: '显示顺序',
        align: 'center',
        minWidth: 100
      },
      {
        key: 'dataScope',
        title: '数据范围',
        align: 'center',
        minWidth: 140,
        render: renderDataScope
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
        width: 280,
        render: renderOperate
      }
    ]
  });

const { drawerVisible, operateType, editingData, handleAdd, handleEdit, checkedRowKeys, onBatchDeleted, onDeleted } =
  useTableOperate(data, 'roleId', getData);

async function handleBatchDelete() {
  const { error } = await fetchBatchDeleteRole(checkedRowKeys.value);
  if (error) return;
  onBatchDeleted();
}

async function handleDelete(roleId: CommonType.IdType) {
  const { error } = await fetchBatchDeleteRole([roleId]);
  if (error) return;
  onDeleted();
}

function handleDataScope(row: Api.System.Role) {
  const findItem = data.value.find(item => item.roleId === row.roleId) || null;
  editingData.value = jsonClone(findItem);
  openDataScopeDrawer();
}

function handleAuthUser(row: Api.System.Role) {
  const findItem = data.value.find(item => item.roleId === row.roleId) || null;
  editingData.value = jsonClone(findItem);
  openAuthUserDrawer();
}

function handleExport() {
  download('/system/role/export', searchParams.value, `角色_${new Date().getTime()}.xlsx`);
}

function handleAddNew() {
  operateType.value = 'add';
  openRoleModal();
}

function handleEditNew(row: Api.System.Role) {
  editingData.value = row;
  operateType.value = 'edit';
  openRoleModal();
}

function handleStatusChange(
  row: Api.System.Role,
  value: Api.Common.EnableStatus,
  callback: (flag: boolean) => void
) {
  // Status change implementation placeholder
  callback(false);
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <RoleFilters v-model="searchParams" @search="getDataByPage" @reset="getDataByPage" />

    <NCard title="角色列表" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <template #header-extra>
        <TableHeaderOperation
          v-model:columns="columnChecks"
          :disabled-delete="checkedRowKeys.length === 0"
          :loading="loading"
          :show-add="hasAuth('system:role:add')"
          :show-delete="hasAuth('system:role:remove')"
          :show-export="hasAuth('system:role:export')"
          @add="handleAddNew"
          @delete="handleBatchDelete"
          @export="handleExport"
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
        :row-key="row => row.roleId"
        :pagination="mobilePagination"
        class="sm:h-full"
      />
    </NCard>

    <NCard title="用户上下级管理" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <ButtonIcon
          icon="material-symbols:manage-accounts-outline"
          tooltip-content="打开用户上下级管理"
          @click="openUserControl"
        />
      </template>
      <NEmpty v-if="!userControlVisible" description="点击右上角按钮打开用户上下级管理" />
    </NCard>

    <AddRoleModal
      v-model:visible="roleModalVisible"
      :operate-type="operateType"
      :row-data="editingData"
      @submitted="getData"
    />

    <RoleDataScopeDrawer
      v-model:visible="dataScopeDrawerVisible"
      :row-data="editingData"
      @submitted="getData"
    />

    <RoleAuthUserDrawer
      v-model:visible="authUserDrawerVisible"
      :row-data="editingData"
      @submitted="getData"
    />

    <UserControl v-model:visible="userControlVisible" @submitted="getData" />
  </div>
</template>

<style scoped></style>
