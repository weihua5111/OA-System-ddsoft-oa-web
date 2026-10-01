<script setup lang="ts">
/**
 * FlowEngine IM 通讯录主页面
 * 企业通讯录管理界面，支持部门筛选、用户搜索、详情查看
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import {
  NButton,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
  NDrawer,
  NDrawerContent,
  NImage,
  NInput,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NModal,
  NSpace,
  NSpin,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import ImEmpty from '../components/ImEmpty.vue';
import UserList from './components/UserList.vue';
import UserFilters from './components/UserFilters.vue';
import UserDetail from './components/UserDetail.vue';
import AddUserModal from './components/AddUserModal.vue';
import EditUserModal from './components/EditUserModal.vue';
import ImportUsers from './components/ImportUsers.vue';
import ExportUsers from './components/ExportUsers.vue';
// 20261001-chenweihua：本文件在模块根目录，接口统一走模块自带 api；
//   components/ 下的子组件才用 '../api'（相对 components 目录）。
import { fetchAddressBookUsers, fetchDeleteUser, fetchDeptTree } from './api';

// 消息提示
const message = useMessage();

// 用户类型定义
interface AddressUser {
  id: string;
  name: string;
  photo?: string;
  mobile?: string;
  phone?: string;
  email?: string;
  wechatId?: string;
  officeName?: string;
  viceOfficeName?: string;
  companyName?: string;
  roleName?: string;
  position?: string;
  address?: string;
  post?: { id?: string; name?: string };
}

interface DeptNode {
  id: string;
  name: string;
  parentId?: string;
  userCount?: number;
  hasChildren?: boolean;
  children?: DeptNode[];
}

// Refs
const loading = ref(false);
const userList = ref<AddressUser[]>([]);
const totalCount = ref(0);
const deptTree = ref<DeptNode[]>([]);
const expandedKeys = ref<string[]>([]);
const selectedDeptId = ref<string | null>(null);
const selectedDeptName = ref<string>('');

// 搜索和筛选
const searchName = ref('');
const selectedPosition = ref<string | null>(null);

// 分页
const pageNo = ref(1);
const pageSize = ref(30);

// 用户详情抽屉
const showUserDetail = ref(false);
const currentUser = ref<AddressUser | null>(null);

// 新增/编辑用户弹窗
const showAddModal = ref(false);
const showEditModal = ref(false);
const editingUser = ref<AddressUser | null>(null);

// 导入导出弹窗
const showImportModal = ref(false);
const showExportModal = ref(false);

// 表格加载状态
const tableLoading = ref(false);

// 树形数据转换为 Naive UI 格式
function convertToTreeData(depts: DeptNode[]): TreeOption[] {
  return depts.map(dept => ({
    key: dept.id,
    label: dept.name,
    userCount: dept.userCount,
    isLeaf: !dept.hasChildren,
    children: dept.children ? convertToTreeData(dept.children) : undefined
  }));
}

// 加载部门树
async function loadDeptTree(parentId: string = '') {
  try {
    const res = await fetchDeptTree({ parentId });
    if (parentId === '') {
      deptTree.value = res.data?.children || [];
    }
    return res.data?.children || [];
  } catch (error) {
    message.error('加载部门树失败');
    return [];
  }
}

// 懒加载子部门
async function handleLoadDeptTree({ option }: { option: TreeOption }) {
  try {
    const children = await loadDeptTree(option.key as string);
    const parentNode = findTreeNode(deptTree.value, option.key as string);
    if (parentNode) {
      parentNode.children = children;
    }
  } catch (error) {
    message.error('加载子部门失败');
  }
}

// 查找树节点
function findTreeNode(nodes: DeptNode[], key: string): DeptNode | null {
  for (const node of nodes) {
    if (node.id === key) return node;
    if (node.children) {
      const found = findTreeNode(node.children, key);
      if (found) return found;
    }
  }
  return null;
}

// 加载用户列表
async function loadUsers() {
  loading.value = true;
  tableLoading.value = true;
  try {
    const res = await fetchAddressBookUsers({
      name: searchName.value || undefined,
      officeId: selectedDeptId.value || undefined,
      position: selectedPosition.value || undefined,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    });
    userList.value = res.data?.data || [];
    totalCount.value = res.data?.totalCount || 0;
  } catch (error) {
    message.error('加载用户列表失败');
    userList.value = [];
  } finally {
    loading.value = false;
    tableLoading.value = false;
  }
}

// 部门树选择
function handleDeptSelect(keys: string[], option: TreeOption[]) {
  if (keys.length > 0) {
    selectedDeptId.value = keys[0] as string;
    selectedDeptName.value = (option[0] as any)?.label || '';
  } else {
    selectedDeptId.value = null;
    selectedDeptName.value = '';
  }
  pageNo.value = 1;
  loadUsers();
}

// 搜索用户
function handleSearch() {
  pageNo.value = 1;
  loadUsers();
}

// 筛选变化
function handleFilterChange(position: string | null) {
  selectedPosition.value = position;
  pageNo.value = 1;
  loadUsers();
}

// 分页变化
function handlePageChange(page: number) {
  pageNo.value = page;
  loadUsers();
}

function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNo.value = 1;
  loadUsers();
}

// 查看用户详情
function handleViewUser(user: AddressUser) {
  currentUser.value = user;
  showUserDetail.value = true;
}

// 新增用户
function handleAddUser() {
  showAddModal.value = true;
}

// 编辑用户
function handleEditUser(user: AddressUser) {
  editingUser.value = user;
  showEditModal.value = true;
}

// 删除用户
async function handleDeleteUser(user: AddressUser) {
  try {
    await fetchDeleteUser({ id: user.id });
    message.success('删除成功');
    loadUsers();
  } catch (error) {
    message.error('删除失败');
  }
}

// 发起聊天
function handleChat(user: AddressUser) {
  message.info(`发起与 ${user.name} 的聊天`);
}

// 刷新列表
function handleRefresh() {
  loadUsers();
}

// 导入用户
function handleImport() {
  showImportModal.value = true;
}

// 导出用户
function handleExport() {
  showExportModal.value = true;
}

// 初始化
onMounted(async () => {
  await loadDeptTree();
  await loadUsers();
});
</script>

<template>
  <div class="address-book-container">
    <!-- 左侧部门树 -->
    <div class="dept-sidebar">
      <div class="sidebar-header">
        <span class="header-title">
          <i class="i-carbon-folders text-primary" />
          组织架构
        </span>
      </div>
      <div class="dept-tree-wrapper">
        <NTree
          v-model:expanded-keys="expandedKeys"
          :data="convertToTreeData(deptTree)"
          :load-data="handleLoadDeptTree"
          block-line
          selectable
          virtual-scroll
          @update:selected-keys="handleDeptSelect"
        />
      </div>
    </div>

    <!-- 右侧用户列表 -->
    <div class="user-content">
      <!-- 顶部工具栏 -->
      <div class="content-header">
        <div class="header-left">
          <span v-if="selectedDeptName" class="current-dept">
            <i class="i-carbon-folder-details text-primary" />
            {{ selectedDeptName }}
          </span>
          <span v-else class="current-dept">
            <i class="i-carbon-document text-primary" />
            全部用户
          </span>
          <span class="user-count">共 {{ totalCount }} 人</span>
        </div>
        <div class="header-actions">
          <NButton type="primary" size="small" @click="handleAddUser">
            <i class="i-carbon-add mr-1" />
            新增用户
          </NButton>
          <NButton type="info" size="small" @click="handleImport">
            <i class="i-carbon-upload mr-1" />
            导入
          </NButton>
          <NButton type="warning" size="small" @click="handleExport">
            <i class="i-carbon-download mr-1" />
            导出
          </NButton>
          <NButton size="small" @click="handleRefresh">
            <i class="i-carbon-renew mr-1" />
            刷新
          </NButton>
        </div>
      </div>

      <!-- 搜索筛选区 -->
      <UserFilters
        v-model:search-name="searchName"
        v-model:position="selectedPosition"
        @search="handleSearch"
        @filter-change="handleFilterChange"
      />

      <!-- 用户列表 -->
      <UserList
        :users="userList"
        :loading="tableLoading"
        :total="totalCount"
        :page="pageNo"
        :page-size="pageSize"
        @view="handleViewUser"
        @edit="handleEditUser"
        @delete="handleDeleteUser"
        @chat="handleChat"
        @page-change="handlePageChange"
        @page-size-change="handlePageSizeChange"
      />
    </div>

    <!-- 用户详情抽屉 -->
    <NDrawer v-model:show="showUserDetail" :width="320" placement="right">
      <NDrawerContent title="用户详情" closable>
        <UserDetail v-if="currentUser" :user="currentUser" @chat="handleChat" />
      </NDrawerContent>
    </NDrawer>

    <!-- 新增用户弹窗 -->
    <AddUserModal v-model:show="showAddModal" @success="loadUsers" />

    <!-- 编辑用户弹窗 -->
    <EditUserModal v-model:show="showEditModal" :user="editingUser" @success="loadUsers" />

    <!-- 导入用户弹窗 -->
    <ImportUsers v-model:show="showImportModal" @success="loadUsers" />

    <!-- 导出用户弹窗 -->
    <ExportUsers v-model:show="showExportModal" />
  </div>
</template>

<style scoped>
.address-book-container {
  display: flex;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.dept-sidebar {
  width: 260px;
  min-width: 260px;
  background: rgb(var(--container-bg-color));
  border-right: 1px solid var(--line-color);
  display: flex;
  flex-direction: column;
}

.sidebar-header {
  padding: 16px;
  border-bottom: 1px solid var(--line-color);
}

.header-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.dept-tree-wrapper {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

.user-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 16px;
}

.content-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px 8px 0 0;
  border-bottom: 1px solid var(--line-color);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.current-dept {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.user-count {
  font-size: 12px;
  color: var(--text-3);
  padding: 2px 8px;
  background: var(--hover-bg-color);
  border-radius: 10px;
}

.header-actions {
  display: flex;
  gap: 8px;
}
</style>
