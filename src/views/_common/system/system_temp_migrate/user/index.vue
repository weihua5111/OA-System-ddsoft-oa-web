<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { NAvatar, NButton, NDivider, NEllipsis } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import { jsonClone } from '@sa/utils';
import { fetchBatchDeleteUser, fetchGetDeptTree, fetchGetUserList, fetchUpdateUserStatus } from '@/service/api/system';
import { useAppStore } from '@/store/modules/app';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
import { useDict } from '@/hooks/business/dict';
import { useAuth } from '@/hooks/business/auth';
import { useDownload } from '@/hooks/business/download';
import { getDefaultAvatarBySex } from '@/utils/avatar';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import ButtonIcon from '@/components/custom/button-icon.vue';
import { $t } from '@/locales';
import StatusSwitch from '@/components/custom/status-switch.vue';
import DictTag from '@/components/custom/dict-tag.vue';
import UserOperateDrawer from './modules/user-operate-drawer.vue';
import UserImportModal from './modules/user-import-modal.vue';
import UserPasswordDrawer from './modules/user-password-drawer.vue';
import UserSearch from './modules/user-search.vue';

defineOptions({
  name: 'UserList'
});

useDict('sys_user_sex');
useDict('sys_normal_disable');

const { hasAuth } = useAuth();
const { record: sexRecord } = useDict('sys_user_sex');
const appStore = useAppStore();
const { download } = useDownload();

const { bool: importVisible, setTrue: openImportModal } = useBoolean();
const { bool: passwordVisible, setTrue: openPasswordDrawer } = useBoolean();

// 搜索表单：保留 nickName/params（全局 UserSearchParams 暂未声明），deptId 允许树选择清空为 null/字符串
type UserSearchModel = Omit<Api.System.UserSearchParams, 'deptId'> & {
  deptId?: number | string | null;
  nickName?: string | null;
  params?: Record<string, unknown>;
};

const searchParams = ref<UserSearchModel>({
  pageNum: 1,
  pageSize: 10,
  deptId: null,
  userName: null,
  nickName: null,
  phonenumber: null,
  status: null,
  params: {}
} as unknown as UserSearchModel);

// 渲染用户名称单元格
function renderUserName(row: any) {
  const sexText = sexRecord.value[row.sex?.toString() || ''] || '';
  return h('div', { class: 'flex items-center justify-center gap-2' }, [
    h(NAvatar, { src: (row.avatar as string) || getDefaultAvatarBySex(row as Api.System.User) }),
    h('div', { class: 'max-w-160px flex flex-col' }, [
      h(NEllipsis, {}, () => [row.userName, sexText ? ` (${sexText})` : '']),
      h(NEllipsis, {}, () => row.nickName)
    ])
  ]);
}

// 渲染性别单元格
function renderSex(row: any) {
  return h(DictTag, { value: row.sex, dictCode: 'sys_user_sex' });
}

// 渲染状态单元格
function renderStatus(row: any) {
  // StatusSwitch 契约：value 属性 + submitted(value, callback) 事件（组件内部确认弹窗后回调）
  return h(StatusSwitch, {
    value: row.status,
    disabled: row.userId === 1,
    info: row.userName,
    onSubmitted: (value: Api.Common.EnableStatus, callback: (flag: boolean) => void) =>
      handleStatusChange(row, value, callback)
  });
}

// 渲染编辑按钮
function renderEditBtn(row: any) {
  return h(ButtonIcon, {
    text: true,
    type: 'primary',
    icon: 'material-symbols:drive-file-rename-outline-outline',
    tooltipContent: $t('common.edit'),
    onClick: () => edit(row.userId)
  });
}

// 渲染重置密码按钮
function renderPasswordBtn(row: any) {
  return h(ButtonIcon, {
    text: true,
    type: 'primary',
    icon: 'material-symbols:key-vertical-outline',
    tooltipContent: '重置密码',
    onClick: () => handleResetPwd(row.userId)
  });
}

// 渲染删除按钮
function renderDeleteBtn(row: any) {
  return h(ButtonIcon, {
    text: true,
    type: 'error',
    icon: 'material-symbols:delete-outline',
    tooltipContent: $t('common.delete'),
    popconfirmContent: $t('common.confirmDelete'),
    onPositiveClick: () => handleDelete(row.userId)
  });
}

// 渲染操作单元格
function renderOperate(row: any) {
  if (row.userId === 1) return null;

  const buttons = [];

  if (hasAuth('system:user:edit')) {
    buttons.push(renderEditBtn(row));
  }
  if (hasAuth('system:user:resetPwd')) {
    if (buttons.length > 0) buttons.push(h(NDivider, { vertical: true }));
    buttons.push(renderPasswordBtn(row));
  }
  if (hasAuth('system:user:remove')) {
    if (buttons.length > 0) buttons.push(h(NDivider, { vertical: true }));
    buttons.push(renderDeleteBtn(row));
  }

  return h('div', { class: 'flex-center gap-8px' }, buttons);
}

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetUserList(searchParams.value as unknown as Api.System.UserSearchParams),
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
        key: 'userName',
        title: $t('page.system.user.userName'),
        align: 'left',
        width: 220,
        ellipsis: true,
        render: renderUserName
      },
      {
        key: 'employeeNo',
        title: '工号',
        align: 'center',
        width: 100,
        ellipsis: true
      },
      {
        key: 'nickName',
        title: '姓名',
        align: 'center',
        width: 100,
        ellipsis: true
      },
      {
        key: 'sex',
        title: $t('page.system.user.sex'),
        align: 'center',
        width: 80,
        ellipsis: true,
        render: renderSex
      },
      {
        key: 'userLevel',
        title: '级别',
        align: 'center',
        width: 70,
        ellipsis: true,
        render: (row: any) => (row.userLevel ? `${row.userLevel}级` : '-')
      },
      {
        key: 'extUserType',
        title: '用户类型',
        align: 'center',
        width: 100,
        ellipsis: true
      },
      {
        key: 'deptName',
        title: $t('page.system.user.deptName'),
        align: 'center',
        width: 120,
        ellipsis: true
      },
      {
        key: 'phonenumber',
        title: $t('page.system.user.phonenumber'),
        align: 'center',
        width: 120,
        ellipsis: true
      },
      {
        key: 'email',
        title: $t('page.system.user.email'),
        align: 'center',
        width: 120,
        ellipsis: true
      },
      {
        key: 'status',
        title: $t('page.system.user.status'),
        align: 'center',
        width: 80,
        render: renderStatus
      },
      {
        key: 'entryDate',
        title: '入职日期',
        align: 'center',
        width: 110,
        ellipsis: true
      },
      {
        key: 'createTime',
        title: $t('page.system.user.createTime'),
        align: 'center',
        width: 120,
        // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
        render: (row: any) => formatCellTime(row.createTime)
      },
      {
        key: 'operate',
        title: $t('common.operate'),
        align: 'center',
        width: 150,
        render: renderOperate
      }
    ]
  });

const { drawerVisible, operateType, editingData, handleAdd, handleEdit, checkedRowKeys, onBatchDeleted, onDeleted } =
  useTableOperate(data, 'userId', getData);

async function handleBatchDelete() {
  // request
  const { error } = await fetchBatchDeleteUser(checkedRowKeys.value);
  if (error) return;
  onBatchDeleted();
}

async function handleDelete(userId: CommonType.IdType) {
  // request
  const { error } = await fetchBatchDeleteUser([userId]);
  if (error) return;
  onDeleted();
}

async function edit(userId: CommonType.IdType) {
  handleEdit(userId);
}

async function handleResetPwd(userId: CommonType.IdType) {
  const findItem = data.value.find(item => item.userId === userId) || null;
  editingData.value = jsonClone(findItem);
  openPasswordDrawer();
}

const { loading: treeLoading, startLoading: startTreeLoading, endLoading: endTreeLoading } = useLoading();
const deptPattern = ref<string>();
const deptData = ref<Api.Common.CommonTreeRecord>([]);
const selectedKeys = ref<string[]>([]);

async function getTreeData() {
  startTreeLoading();
  const { data: tree, error } = await fetchGetDeptTree();
  if (!error) {
    deptData.value = tree;
  }
  endTreeLoading();
}

getTreeData();

function handleClickTree(keys: string[]) {
  searchParams.value.deptId = keys.length ? keys[0] : null;
  checkedRowKeys.value = [];
  getDataByPage();
}

function handleResetTreeData() {
  deptPattern.value = undefined;
  getTreeData();
}

function handleImport() {
  openImportModal();
}

/** 处理状态切换 */
async function handleStatusChange(
  row: Api.System.User,
  value: Api.Common.EnableStatus,
  callback: (flag: boolean) => void
) {
  const { error } = await fetchUpdateUserStatus({
    userId: row.userId,
    status: value
  });

  callback(!error);

  if (!error) {
    window.$message?.success($t('page.system.user.statusChangeSuccess'));
    getData();
  }
}

function handleExport() {
  download('/system/user/export', searchParams.value, `${$t('page.system.user.title')}_${new Date().getTime()}.xlsx`);
}

const expandedKeys = ref<CommonType.IdType[]>([100]);

const selectable = computed(() => {
  return !loading.value;
});

function handleResetSearch() {
  selectedKeys.value = [];
  getDataByPage();
}
</script>

<template>
  <TableSiderLayout :sider-title="$t('page.system.dept.title')">
    <template #header-extra>
      <NButton size="small" text class="h-18px" @click.stop="() => handleResetTreeData()">
        <template #icon>
          <SvgIcon icon="ic:round-refresh" />
        </template>
      </NButton>
    </template>
    <template #sider>
      <NInput v-model:value="deptPattern" clearable :placeholder="$t('common.keywordSearch')" />
      <NSpin class="dept-tree" :show="treeLoading">
        <NTree
          v-model:expanded-keys="expandedKeys"
          v-model:selected-keys="selectedKeys"
          block-node
          show-line
          :data="deptData as []"
          :show-irrelevant-nodes="false"
          :pattern="deptPattern"
          class="infinite-scroll h-full min-h-200px py-3"
          key-field="id"
          label-field="label"
          virtual-scroll
          :selectable="selectable"
          @update:selected-keys="handleClickTree"
        >
          <template #empty>
            <NEmpty :description="$t('page.system.dept.empty')" class="h-full min-h-200px justify-center" />
          </template>
        </NTree>
      </NSpin>
    </template>
    <div class="h-full flex-col-stretch gap-12px overflow-hidden lt-sm:overflow-auto">
      <TableRowCheckAlert v-model:checked-row-keys="checkedRowKeys" />
      <!-- 20261104-chenweihua：搜索栏统一形态——卡片头部只放标题+操作按钮，筛选条作为卡片内容区第一行 -->
      <NCard
        :title="$t('page.system.user.title')"
        :bordered="false"
        size="small"
        class="list-card card-wrapper sm:flex-1-hidden"
      >
        <template #header-extra>
          <TableHeaderOperation
            v-model:columns="columnChecks"
            :disabled-delete="checkedRowKeys.length === 0"
            :loading="loading"
            :show-add="hasAuth('system:user:add')"
            :show-delete="hasAuth('system:user:remove')"
            :show-export="hasAuth('system:user:export')"
            @add="handleAdd"
            @delete="handleBatchDelete"
            @export="handleExport"
            @refresh="getData"
          >
            <template #after>
              <NButton v-if="hasAuth('system:user:import')" size="small" ghost @click="handleImport">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-upload-rounded" /></NIcon>
                </template>
                {{ $t('common.import') }}
              </NButton>
            </template>
          </TableHeaderOperation>
        </template>
        <UserSearch v-model:model="searchParams" @reset="handleResetSearch" @search="getDataByPage" />
        <NDataTable
          v-model:checked-row-keys="checkedRowKeys"
          :columns="columns as DataTableColumns<any>"
          :data="data"
          size="small"
          :flex-height="!appStore.isMobile"
          :scroll-x="scrollX"
          :loading="loading"
          remote
          :row-key="row => row.userId"
          :pagination="mobilePagination"
          class="h-full"
        />
        <UserImportModal v-model:visible="importVisible" @submitted="getData" />
        <UserOperateDrawer
          v-model:visible="drawerVisible"
          :operate-type="operateType"
          :row-data="editingData"
          :dept-data="deptData"
          :dept-id="searchParams.deptId"
          @submitted="getDataByPage"
        />
        <UserPasswordDrawer v-model:visible="passwordVisible" :row-data="editingData" />
      </NCard>
    </div>
  </TableSiderLayout>
</template>

<style scoped lang="scss">
.dept-tree {
  .n-button {
    --n-padding: 8px !important;
  }

  :deep(.n-tree__empty) {
    height: 100%;
    justify-content: center;
  }

  :deep(.n-spin-content) {
    height: 100%;
  }

  :deep(.infinite-scroll) {
    height: calc(100vh - 228px - var(--calc-footer-height, 0px)) !important;
    max-height: calc(100vh - 228px - var(--calc-footer-height, 0px)) !important;
  }

  @media screen and (max-width: 1024px) {
    :deep(.infinite-scroll) {
      height: calc(100vh - 227px - var(--calc-footer-height, 0px)) !important;
      max-height: calc(100vh - 227px - var(--calc-footer-height, 0px)) !important;
    }
  }

  :deep(.n-tree-node) {
    height: 30px;
  }

  :deep(.n-tree-node-switcher) {
    height: 30px;
  }

  :deep(.n-tree-node-switcher__icon) {
    font-size: 16px !important;
    height: 16px !important;
    width: 16px !important;
  }
}

:deep(.n-data-table-wrapper),
:deep(.n-data-table-base-table),
:deep(.n-data-table-base-table-body) {
  height: 100%;
}

@media screen and (max-width: 800px) {
  :deep(.n-data-table-base-table-body) {
    max-height: calc(100vh - 400px - var(--calc-footer-height, 0px));
  }
}

@media screen and (max-width: 802px) {
  :deep(.n-data-table-base-table-body) {
    max-height: calc(100vh - 473px - var(--calc-footer-height, 0px));
  }
}

:deep(.n-card-header__main) {
  min-width: 69px !important;
}
</style>
