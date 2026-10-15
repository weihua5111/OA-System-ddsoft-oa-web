<script setup lang="ts">
import { h, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDivider, NSpace, NTag } from 'naive-ui';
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
import { ROLE_PERMS } from './perms';
import RoleTable from './components/RoleTable.vue';
import AddRoleModal from './components/AddRoleModal.vue';
import RoleDataScopeDrawer from './components/RoleDataScopeDrawer.vue';
import RoleAuthUserDrawer from './components/RoleAuthUserDrawer.vue';
import RoleMenuDrawer from './components/RoleMenuDrawer.vue';
import { fetchBatchDeleteRole, fetchGetRoleList, fetchUpdateRoleStatus } from './api';
import { dataScopeOptions } from './types';

defineOptions({
  name: 'RoleListPage'
});

const appStore = useAppStore();
const { download } = useDownload();
const { hasAuth } = useAuth();

const router = useRouter();
function goUserLevel() {
  router.push('/system/user-level');
}

useDict('sys_normal_disable');

const { bool: dataScopeDrawerVisible, setTrue: openDataScopeDrawer } = useBoolean(false);
const { bool: authUserDrawerVisible, setTrue: openAuthUserDrawer } = useBoolean(false);
const { bool: roleModalVisible, setTrue: openRoleModal } = useBoolean(false);
const { bool: roleMenuDrawerVisible, setTrue: openRoleMenuDrawer } = useBoolean(false);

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
  return h(NTag, { type: row.status === '0' ? 'success' : 'error' }, () => (row.status === '0' ? '正常' : '停用'));
}

// 渲染操作单元格
function renderOperate(row: any) {
  if (row.roleId === 1) return null;

  const buttons = [];

  if (hasAuth(ROLE_PERMS.edit.code)) {
    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:drive-file-rename-outline',
        tooltipContent: $t('common.edit'),
        // 20261015-修复：原先调 handleEdit（useTableOperate）只会把 operateType 设为 edit
        // 并打开 drawerVisible，但本页没有绑定任何抽屉、也没传 rowData，导致点编辑毫无反应。
        // 编辑实际走 AddRoleModal，故改调 handleEditNew（设置 editingData + 打开弹框）。
        onClick: () => handleEditNew(row)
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

    buttons.push(
      h(ButtonIcon, {
        text: true,
        type: 'primary',
        icon: 'material-symbols:room-service-outline',
        tooltipContent: '菜单权限',
        onClick: () => handleRoleMenu(row)
      })
    );
  }

  if (hasAuth(ROLE_PERMS.remove.code)) {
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

// 20261015：不再解构 drawerVisible / handleEdit —— 本页编辑/新增统一走 AddRoleModal
// （handleEditNew/handleAddNew），template 里也没有绑定抽屉，留着只会误导。
const { operateType, editingData, checkedRowKeys, onBatchDeleted, onDeleted } = useTableOperate(
  data,
  'roleId',
  getData
);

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

function handleRoleMenu(row: Api.System.Role) {
  const findItem = data.value.find(item => item.roleId === row.roleId) || null;
  editingData.value = jsonClone(findItem);
  openRoleMenuDrawer();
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

async function handleStatusChange(
  row: Api.System.Role,
  value: Api.Common.EnableStatus,
  callback: (flag: boolean) => void
) {
  const { error } = await fetchUpdateRoleStatus({ roleId: row.roleId!, status: value });
  if (!error) {
    window.$message?.success('状态修改成功');
    getData();
  }
  callback(!error);
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <!--
 20261015：搜索筛选行移入卡片头部左侧（原先是表格上方一张独立的筛选卡片），
           标题在最左，筛选行紧随其后；右侧 #header-extra 仍是操作按钮组。 
-->
      <template #header>
        <!--
 标题、筛选控件、搜索按钮、右侧操作按钮组强制同一行：
             外层不换行(flex-nowrap)，min-w-0 允许筛选区在空间不足时收缩而不把 extra 挤下去 
-->
        <div class="min-w-0 flex flex-nowrap items-center gap-x-12px">
          <span class="whitespace-nowrap text-16px font-medium">角色列表</span>
          <RoleFilters v-model="searchParams" @search="getDataByPage" @reset="getDataByPage" />
        </div>
      </template>
      <template #header-extra>
        <!-- 本卡片头部场景：右侧操作按钮组禁止内部折行，保证与标题/筛选/搜索同一行 -->
        <div class="header-ops-nowrap">
          <TableHeaderOperation
            v-model:columns="columnChecks"
            :disabled-delete="checkedRowKeys.length === 0"
            :loading="loading"
            :show-add="hasAuth(ROLE_PERMS.add.code)"
            :show-delete="hasAuth(ROLE_PERMS.remove.code)"
            :show-export="hasAuth(ROLE_PERMS.export.code)"
            @add="handleAddNew"
            @delete="handleBatchDelete"
            @export="handleExport"
            @refresh="getData"
          />
        </div>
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

    <NSpace justify="end">
      <NButton type="primary" @click="goUserLevel">用户上下级管理</NButton>
    </NSpace>

    <AddRoleModal
      v-model:visible="roleModalVisible"
      :operate-type="operateType"
      :row-data="editingData"
      @submitted="getData"
    />

    <RoleDataScopeDrawer v-model:visible="dataScopeDrawerVisible" :row-data="editingData" @submitted="getData" />

    <RoleAuthUserDrawer v-model:visible="authUserDrawerVisible" :row-data="editingData" @submitted="getData" />

    <RoleMenuDrawer v-model:visible="roleMenuDrawerVisible" :row-data="editingData" @submitted="getData" />
  </div>
</template>

<style scoped>
/* 右侧操作按钮组(TableHeaderOperation 内部是 NSpace，默认 flex-wrap:wrap)
   在头部空间紧张时会内部折行成两排，破坏「标题/筛选/搜索/操作按钮同一行」。
   这里仅对本页面的按钮组强制单行；整行超宽时由页面自身的横向滚动兜底。 */
.header-ops-nowrap :deep(.n-space) {
  flex-wrap: nowrap;
}
</style>
