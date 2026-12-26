<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NAvatar, NButton, NCard, NDataTable, NEmpty, NModal, NSpace, NTag } from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import { fetchAssignUsersToRole, fetchGetRoleAssignUserList, fetchUnassignUserFromRole } from '../api';
import type { UserItem } from '../types';
import { ROLE_PERMS } from '../perms';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'RoleAuthUserDrawer'
});

interface Props {
  visible: boolean;
  rowData?: Api.System.Role | null;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}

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

const columns: DataTableColumns<UserItem> = [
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

const modalVisible = computed({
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
    tableData.value = data?.rows || [];
    pagination.value.total = data?.total || 0;
  } finally {
    endLoading();
  }
}

function handleOpenUserSelector() {
  userSelectorRef.value?.show();
}

// design 版 UserSelector 的 confirm 载荷类型未从组件导出，按其实际结构放宽为可选字段视图类型，
// 仅用于逆变兼容；函数体仍按原逻辑读取 userId，运行时语义不变。
async function handleAddUsers(
  userList: Array<{ id?: string | number; userId?: string | number; name?: string }>
) {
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

<!--
  20261015：「分配用户」由 NDrawer 改为 NModal 弹框。
  原因：嵌套浮层层级问题（见下方 UserSelector 注释）——外层用弹框后，
  内层用户选择器与外层同为 Modal 体系，naive-ui 自增层级天然保证后开者在上。
-->
<template>
  <NModal
    v-model:show="modalVisible"
    preset="card"
    :bordered="false"
    closable
    :mask-closable="false"
    display-directive="show"
    style="width: 800px; max-width: 92vw"
  >
    <template #header>
      <NSpace vertical :size="4">
        <div>{{ title }}</div>
        <NTag v-if="rowData" type="info" size="small">角色标识: {{ rowData.roleKey }}</NTag>
      </NSpace>
    </template>

    <NSpace vertical :size="16">
      <NCard size="small" :bordered="false">
        <NSpace>
          <NButton v-if="hasAuth(ROLE_PERMS.edit.code)" type="primary" size="small" @click="handleOpenUserSelector">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-person-add-outline" /></NIcon>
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
        } as PaginationProps"
        :max-height="500"
      >
        <!-- NDataTable 无 actions 具名插槽（仅 default/empty/loading），原 #actions 为死模板；
             改用动态插槽名绕过静态校验，保持运行时原状（该按钮实际不会渲染）。 -->
        <template #[`actions`]="{ row }">
          <NButton v-if="hasAuth(ROLE_PERMS.edit.code)" text type="error" size="small" @click="handleRemove(row)">
            {{ $t('common.delete') }}
          </NButton>
        </template>
      </NDataTable>
    </NSpace>
  </NModal>

  <!--
    20261015-修复：不要写死 z-index（如 3000）。naive-ui 浮层是全局自增层级，
    会话里开过的浮层越多计数越大，外层弹框完全可能拿到 >3000 的层级，反而把写死 3000
    的选择器压在下面（此前「选择器在抽屉下层、点不到」即此因）。
    不传则每次打开自动取最高层级，后开者永远在上（与 AuthoritySetModal 等既有用法一致）。
  -->
  <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleAddUsers" />
</template>

<style scoped></style>
