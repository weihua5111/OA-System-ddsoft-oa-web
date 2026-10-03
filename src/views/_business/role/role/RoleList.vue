<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  NText,
  NTree,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, RefreshOutline } from '@vicons/ionicons5';
import type { RoleInfo, RoleMenuAuth, RoleType, RoleUserInfo } from '@/service/api/system/role';
import {
  DataScope,
  fetchDeleteRole,
  fetchGetAllMenus,
  fetchGetAssignUserList,
  fetchGetMenuTypeList,
  fetchGetRoleList,
  fetchRemoveRoleUser,
  fetchSaveModifyMenus,
  fetchSaveRoleUser
} from '@/service/api/system/role';
import AddRoleModal from './components/AddRoleModal.vue';
import UserSelectorModal from './components/UserSelectorModal.vue';

defineOptions({ name: 'RoleList' });

const message = useMessage();
const dialog = useDialog();

// 状态
const loading = ref(false);
const roleList = ref<RoleInfo[]>([]);
const addRoleVisible = ref(false);
const currentEditRole = ref<RoleInfo | null>(null);

// 分配用户相关
const allotVisible = ref(false);
const currentRole = ref<RoleInfo>({});
const tableData = ref<RoleUserInfo[]>([]);
const userSelectorVisible = ref(false);
const paginationConfig = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    paginationConfig.page = page;
    loadAssignUserList();
  },
  onPageSizeChange: (pageSize: number) => {
    paginationConfig.pageSize = pageSize;
    paginationConfig.page = 1;
    loadAssignUserList();
  }
});

// 权限设置相关
const permissionsVisible = ref(false);
const currentRoleId = ref<string | number | null>(null);
const menuTypeList = ref<{ id: string | number; name: string }[]>([]);
const selectMenuTypeIds = ref<(string | number)[]>([]);
const roleMenuList = ref<RoleMenuAuth[]>([]);

// 角色类型选项
const roleTypeOptions = computed(() => [
  { label: '任务分配角色', value: 'assignment' },
  { label: '管理角色', value: 'security-role' },
  { label: '普通角色', value: 'user' }
]);

// 菜单类型选项
const menuTypeOptions = computed(() => menuTypeList.value.map(item => ({ label: item.name, value: item.id })));

// 数据范围名称
function getDataScopeName(scope: DataScope | number | undefined): string {
  const scopeMap: Record<number, string> = {
    [DataScope.ALL_DATA]: '全部数据',
    [DataScope.COMPANY_FOLLOWING]: '公司及以下数据',
    [DataScope.COMPANY]: '公司数据',
    [DataScope.DEPT_FOLLOWING]: '部门及以下数据',
    [DataScope.DEPT]: '部门数据',
    [DataScope.PERSONAL]: '个人数据',
    [DataScope.CUSTOM]: '按明细设置'
  };
  return scopeMap[Number(scope)] || '-';
}

// 角色类型名称
function getRoleTypeName(type: RoleType | undefined): string {
  const typeMap: Record<string, string> = {
    assignment: '任务分配角色',
    'security-role': '管理角色',
    user: '普通角色'
  };
  return typeMap[type || ''] || '-';
}

// 表格列定义
const columns: DataTableColumns<RoleInfo> = [
  { title: '角色名称', key: 'name', width: 180, ellipsis: { tooltip: true } },
  { title: '英文名称', key: 'enname', width: 150, ellipsis: { tooltip: true } },
  { title: '部门', key: 'officeName', width: 150, ellipsis: { tooltip: true } },
  {
    title: '数据范围',
    key: 'dataScope',
    width: 150,
    render: row => getDataScopeName(row.dataScope)
  },
  {
    title: '操作',
    key: 'actions',
    width: 300,
    align: 'center',
    render: row => {
      return h(
        NSpace,
        { justify: 'center', size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', text: true, type: 'primary', onClick: () => handleEdit(row) },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              { size: 'small', text: true, type: 'error', onClick: () => handleDelete(row) },
              { default: () => '删除' }
            ),
            h(
              NButton,
              { size: 'small', text: true, type: 'info', onClick: () => handlePermissions(row) },
              { default: () => '权限' }
            ),
            h(
              NButton,
              { size: 'small', text: true, type: 'success', onClick: () => handleAllotUser(row) },
              { default: () => '分配用户' }
            )
          ]
        }
      );
    }
  }
];

// 分配用户表格列
const allotColumns: DataTableColumns<RoleUserInfo> = [
  { title: '公司', key: 'companyName', width: 150, ellipsis: { tooltip: true } },
  { title: '部门', key: 'officeName', width: 150, ellipsis: { tooltip: true } },
  { title: '登录名', key: 'loginName', width: 120, ellipsis: { tooltip: true } },
  { title: '姓名', key: 'name', width: 120, ellipsis: { tooltip: true } },
  { title: '电话', key: 'phone', width: 120 },
  { title: '手机', key: 'mobile', width: 120 },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    align: 'center',
    render: row => {
      return h(
        NPopconfirm,
        {
          onPositiveClick: () => handleRemoveUser(row)
        },
        {
          trigger: () => h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '移除' }),
          default: () => '确认移除该用户?'
        }
      );
    }
  }
];

// Tree节点点击事件
function treeNodeProps() {
  return {
    onClick: () => {}
  };
}

// 加载角色列表
async function loadRoleList() {
  loading.value = true;
  try {
    const res = await fetchGetRoleList();
    if (res.code === 0) {
      roleList.value = res.data || [];
    } else {
      message.error(res.msg || '加载角色列表失败');
    }
  } catch {
    message.error('加载角色列表失败');
  } finally {
    loading.value = false;
  }
}

// 编辑角色
function handleEdit(row: RoleInfo | null) {
  currentEditRole.value = row;
  addRoleVisible.value = true;
}

// 删除角色
async function handleDelete(row: RoleInfo) {
  try {
    const res = await fetchDeleteRole(row.id!);
    if (res.code === 0) {
      message.success('删除成功');
      loadRoleList();
    } else {
      message.error(res.msg || '删除失败');
    }
  } catch {
    message.error('删除失败');
  }
}

// 分配用户
async function handleAllotUser(row: RoleInfo) {
  currentRole.value = row;
  paginationConfig.page = 1;
  allotVisible.value = true;
  await loadAssignUserList();
}

// 加载已分配用户列表
async function loadAssignUserList() {
  try {
    const res = await fetchGetAssignUserList({
      id: currentRole.value.id!,
      pageNo: paginationConfig.page,
      pageSize: paginationConfig.pageSize
    });
    if (res.code === 0) {
      tableData.value = res.data || [];
      paginationConfig.page = res.pageNo || 1;
      paginationConfig.pageSize = res.pageSize || 20;
    } else {
      message.error(res.msg || '加载用户列表失败');
    }
  } catch {
    message.error('加载用户列表失败');
  }
}

// 添加用户
function handleAddUser() {
  userSelectorVisible.value = true;
}

// 用户选择确认
async function handleUserSelected(users: any[]) {
  if (users.length === 0) return;

  try {
    const userIds = users.map(u => u.id).join(',');
    const res = await fetchSaveRoleUser({
      roleId: currentRole.value.id!,
      userId: userIds
    });
    if (res.code === 0) {
      message.success('添加成功');
      loadAssignUserList();
    } else {
      message.error(res.msg || '添加失败');
    }
  } catch {
    message.error('添加失败');
  }
}

// 移除用户
async function handleRemoveUser(row: RoleUserInfo) {
  try {
    const res = await fetchRemoveRoleUser({
      roleId: currentRole.value.id!,
      userId: row.id!
    });
    if (res.code === 0) {
      message.success('移除成功');
      loadAssignUserList();
    } else {
      message.error(res.msg || '移除失败');
    }
  } catch {
    message.error('移除失败');
  }
}

// 权限设置
async function handlePermissions(row: RoleInfo) {
  currentRoleId.value = row.id;
  permissionsVisible.value = true;
  selectMenuTypeIds.value = [];
  roleMenuList.value = [];

  // 获取菜单类型列表
  try {
    const res = await fetchGetMenuTypeList();
    if (res.code === 0 && res.data) {
      menuTypeList.value = res.data;
      // 默认选中第一个
      if (menuTypeList.value.length > 0) {
        selectMenuTypeIds.value = [menuTypeList.value[0].id!];
      }
    }
  } catch {
    message.error('加载菜单类型失败');
  }
}

// 菜单类型变更
async function handleMenuTypeChange(ids: (string | number)[]) {
  selectMenuTypeIds.value = ids;
  await loadMenuPermissions();
}

// 加载菜单权限
async function loadMenuPermissions() {
  if (selectMenuTypeIds.value.length === 0) {
    roleMenuList.value = [];
    return;
  }

  try {
    const res = await fetchGetAllMenus({
      ids: selectMenuTypeIds.value.join(','),
      roleId: currentRoleId.value
    });
    if (res.code === 0) {
      roleMenuList.value = res.data || [];
    } else {
      message.error(res.msg || '加载菜单权限失败');
    }
  } catch {
    message.error('加载菜单权限失败');
  }
}

// 树形选择变更
function handleTreeCheck(keys: string[], options: any, item: RoleMenuAuth) {
  item.chooseMenu = keys;
}

// 保存权限
async function handleSavePermissions() {
  try {
    const menuModifyDTO = roleMenuList.value.map(item => ({
      menuTypeId: item.menuTypeId,
      chooseIds: item.chooseMenu || item.chooseIds,
      roleId: currentRoleId.value
    }));

    const res = await fetchSaveModifyMenus({ menuModifyDTO });
    if (res.code === 0) {
      message.success('保存成功');
      permissionsVisible.value = false;
    } else {
      message.error(res.msg || '保存失败');
    }
  } catch {
    message.error('保存失败');
  }
}

// 生命周期
onMounted(() => {
  loadRoleList();
});
</script>

<template>
  <div class="role-list-container">
    <NCard :bordered="false" class="mb-4">
      <NSpace justify="space-between" align="center">
        <NButton type="primary" @click="handleEdit(null)">
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
          新建角色
        </NButton>
        <NSpace>
          <NButton @click="loadRoleList">
            <template #icon>
              <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
            </template>
            刷新
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <NCard :bordered="false">
      <NDataTable
        :columns="columns"
        :data="roleList"
        :loading="loading"
        :row-key="(row: RoleInfo) => row.id"
        :bordered="true"
        :pagination="false"
      />
    </NCard>

    <!-- 分配用户弹窗 -->
    <NModal
      v-model:show="allotVisible"
      preset="dialog"
      title="分配用户"
      :style="{ width: '100%', maxWidth: '1200px' }"
      :mask-closable="false"
    >
      <NCard :bordered="false" class="role-info-card">
        <NGrid :cols="4" :x-gap="16">
          <NGi>
            <span class="info-label">角色名称：</span>
            <span class="info-value">{{ currentRole.name }}</span>
          </NGi>
          <NGi>
            <span class="info-label">英文名称：</span>
            <span class="info-value">{{ currentRole.enname }}</span>
          </NGi>
          <NGi>
            <span class="info-label">角色类型：</span>
            <span class="info-value">{{ getRoleTypeName(currentRole.roleType) }}</span>
          </NGi>
          <NGi>
            <span class="info-label">数据范围：</span>
            <span class="info-value">{{ getDataScopeName(currentRole.dataScope) }}</span>
            <NButton type="primary" size="small" style="float: right" @click="handleAddUser">添加用户</NButton>
          </NGi>
        </NGrid>
      </NCard>

      <NDataTable
        :columns="allotColumns"
        :data="tableData"
        :pagination="paginationConfig"
        :row-key="(row: RoleUserInfo) => row.id"
        class="mt-4"
      />

      <template #action>
        <NButton @click="allotVisible = false">关闭</NButton>
      </template>
    </NModal>

    <!-- 权限设置弹窗 -->
    <NModal
      v-model:show="permissionsVisible"
      preset="dialog"
      title="权限设置"
      :style="{ width: '100%', maxWidth: '800px' }"
      :mask-closable="false"
      positive-text="保存"
      negative-text="取消"
      @positive-click="handleSavePermissions"
      @negative-click="permissionsVisible = false"
    >
      <NSelect
        v-model:value="selectMenuTypeIds"
        multiple
        filterable
        placeholder="请选择菜单类型"
        :options="menuTypeOptions"
        class="mb-4"
        @update:value="handleMenuTypeChange"
      />

      <div class="permission-tree-container">
        <div v-for="item in roleMenuList" :key="item.menuTypeId" class="menu-type-section">
          <div class="menu-type-title">{{ item.menuTypeName }}</div>
          <NTree
            :data="item.menuList"
            checkable
            expand-on-click
            :default-expand-all="true"
            :node-props="treeNodeProps"
            @update:checked-keys="(keys, opts) => handleTreeCheck(keys, opts, item)"
          />
        </div>
      </div>
    </NModal>

    <!-- 新增/编辑角色弹窗 -->
    <AddRoleModal v-model:show="addRoleVisible" :edit-data="currentEditRole" @success="loadRoleList" />

    <!-- 用户选择器 -->
    <UserSelectorModal v-model:show="userSelectorVisible" :limit="0" @confirm="handleUserSelected" />
  </div>
</template>

<style scoped lang="scss">
.role-list-container {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  min-height: calc(100vh - 64px);
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}

.role-info-card {
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.info-label {
  font-weight: 600;
  color: #666;
}

.info-value {
  color: #333;
}

.permission-tree-container {
  max-height: 500px;
  overflow-y: auto;
}

.menu-type-section {
  margin-bottom: 16px;

  .menu-type-title {
    font-weight: 600;
    color: #333;
    margin-bottom: 8px;
    padding: 8px;
    background: var(--hover-bg-color);
    border-radius: 4px;
  }
}
</style>
