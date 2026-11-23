<script setup lang="ts">
/**
 * AuthoritySettings - 流程权限设置页面
 *
 * 功能：
 * 1. 4个Tab：发起权限、查看权限(实例)、删除权限(实例)、超级管理员权限
 * 2. 每个Tab下有4列：人员、部门、岗位、角色
 * 3. 每列有标签显示 + 清空/添加按钮（按钮在底部）
 * 4. 使用统一选择器组件：UserSelector, DepartmentSelector, PositionSelector, RoleSelector
 */
import { defineOptions } from 'vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NSpin, NTabPane, NTabs, NTag, useMessage } from 'naive-ui';
import { request } from '@/service/request';
import Icon from '@/components/common/Icon.vue';
// 20261102-性能修复：这里只用类型，改成显式 `import type`（原来是在花括号里逐个标 type）。
// 显式 type 导入一定被 esbuild 整条删除；而「全部 specifier 都是 inline type」能否被擦除依赖编译器推断，
// 一旦推断口径变化，这个桶文件就会把 6 个选择器组件（含 element-plus 依赖）拖进本抽屉的运行时请求里。
import type { DeptItem, PositionItem, RoleItem, UserItem } from '@/views/design/components/selectors';

const props = defineProps<{
  definitionId?: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'open-user-selector', users: UserItem[]): void;
  (e: 'open-dept-selector', dept: DeptItem | null): void;
  (e: 'open-post-selector'): void;
  (e: 'open-role-selector'): void;
}>();

defineOptions({ name: 'AuthoritySettingsPage' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

// ==================== 状态 ====================

/** 是否为抽屉模式（通过 props 传入 definitionId） */
const isDrawerMode = computed(() => Boolean(props.definitionId));

/** 流程定义ID（统一用 flowId 与后端对接） */
const flowId = ref(props.definitionId || (route.query.definitionId as string) || '');

/** 加载状态 */
const loading = ref(false);

/** Tab激活状态 */
const activeKey = ref('1');
const currentIndex = ref(0);

/** Tab配置 */
const tabList = ['发起权限', '查看权限(实例)', '删除权限(实例)', '超级管理员权限'];
const authTypes = ['start', 'view', 'delete', 'super'];

// ==================== 人员权限状态 ====================
const userList = ref<Array<{ id: string | number; name: string; loginName?: string }>>([]);

// ==================== 部门权限状态 ====================
const deptList = ref<Array<{ id: string | number; name: string }>>([]);

// ==================== 岗位权限状态 ====================
const postList = ref<Array<{ id: string | number; name: string }>>([]);

// ==================== 角色权限状态 ====================
const roleList = ref<Array<{ id: string | number; name: string }>>([]);

// ==================== 暴露给父组件 ====================
defineExpose({
  handleUserSelectorResult,
  handleDeptSelectorResult,
  handlePostSelectorResult,
  handleRoleSelectorResult
});

// ==================== 加载数据 ====================
async function loadData() {
  if (!flowId.value) return;
  loading.value = true;

  const currentAuthType = authTypes[Number.parseInt(activeKey.value) - 1] || 'start';

  try {
    const res = await request<{
      data?: {
        userList?: any[];
        deptList?: any[];
        postList?: any[];
        roleList?: any[];
      };
    }>({
      url: '/workflow/authority/matrix',
      method: 'get',
      params: { flowId: flowId.value, authorityType: currentAuthType }
    });
    const matrix = res?.data;
    if (matrix) {
      userList.value = (matrix.userList || []).map((e: any) => ({
        id: e.userId,
        name: e.userName,
        loginName: e.userLoginName
      }));
      deptList.value = (matrix.deptList || []).map((e: any) => ({
        id: e.deptId,
        name: e.deptName
      }));
      postList.value = (matrix.postList || []).map((e: any) => ({
        id: e.postId,
        name: e.postName
      }));
      roleList.value = (matrix.roleList || []).map((e: any) => ({
        id: e.roleId,
        name: e.roleName
      }));
    }
  } catch (err) {
    message.error('加载权限数据失败');
  } finally {
    loading.value = false;
  }
}

// ==================== Tab切换 ====================
function handleTabChange(key: string) {
  activeKey.value = key;
  currentIndex.value = Number.parseInt(key) - 1;
  loadData();
}

// ==================== 人员权限操作 ====================
function handleUserAddClick() {
  const selectedUsers: UserItem[] = userList.value.map(u => ({
    id: u.id,
    name: u.name,
    account: u.loginName
  }));
  emit('open-user-selector', selectedUsers);
}

async function handleUserConfirm(users: UserItem[]) {
  if (!users || users.length === 0) return;

  userList.value = users.map(u => ({
    id: u.id,
    name: u.name,
    loginName: u.account
  }));

  try {
    await request({
      url: '/workflow/authority/save',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorities: userList.value.map(u => ({
          userId: u.id,
          userName: u.name,
          userLoginName: u.loginName
        })),
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    await loadData();
    message.success('设置成功');
  } catch (err) {
    message.error('设置失败');
  }
}

// 供父组件调用的方法：处理选择器返回的用户数据
function handleUserSelectorResult(users: UserItem[]) {
  handleUserConfirm(users);
}

async function handleUserClearClick() {
  if (userList.value.length === 0) {
    message.warning('没有可清空的人员');
    return;
  }
  try {
    await request({
      url: '/workflow/authority/delete-all-users',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    userList.value = [];
    message.success('删除成功');
  } catch {
    message.error('删除失败');
  }
}

async function closeUserTag(item: { id: string | number; name: string }) {
  try {
    // 先从本地列表移除，再调后端
    const index = userList.value.indexOf(item);
    if (index > -1) userList.value.splice(index, 1);
    await request({
      url: '/workflow/authority/save',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorities: userList.value.map(u => ({
          userId: u.id,
          userName: u.name,
          userLoginName: u.loginName
        })),
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    await loadData();
    message.success('删除成功');
  } catch {
    message.error('删除失败');
  }
}

// ==================== 部门权限操作 ====================
function handleDeptAddClick() {
  // 传递已选部门用于回显
  emit('open-dept-selector', [...deptList.value]);
}

async function handleDeptConfirm(dept: DeptItem) {
  if (!dept) return;

  const newDept = { id: dept.id, name: dept.name };
  // 检查是否已存在
  if (deptList.value.some(d => String(d.id) === String(dept.id))) {
    return;
  }

  deptList.value.push(newDept);

  // saveDeptList 会显示成功/失败提示
  await saveDeptList();
}

// 供父组件调用的方法：处理选择器返回的部门数据
function handleDeptSelectorResult(depts: DeptItem[]) {
  if (!depts || depts.length === 0) return;

  // 过滤掉已存在的部门
  const newDepts = depts.filter(d => !deptList.value.some(existing => String(existing.id) === String(d.id)));

  if (newDepts.length === 0) {
    message.warning('所选部门已存在');
    return;
  }

  // 添加新部门到列表（保持原始 id 类型，由后端决定）
  newDepts.forEach(dept => {
    deptList.value.push({ id: dept.id, name: dept.name });
  });

  // 发送完整列表到后端（saveDeptList 会显示成功/失败提示）
  saveDeptList();
}

async function saveDeptList() {
  try {
    await request({
      url: '/workflow/authority/save',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorities: deptList.value.map(d => ({
          deptId: d.id,
          deptName: d.name
        })),
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    await loadData();
    message.success('设置成功');
  } catch (err) {
    message.error('设置失败');
  }
}

async function handleDeptClearClick() {
  if (deptList.value.length === 0) {
    message.warning('没有可清空的部门');
    return;
  }
  try {
    await request({
      url: '/workflow/authority/delete-all-depts',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    deptList.value = [];
    message.success('删除成功');
  } catch {
    message.error('删除失败');
  }
}

async function closeDeptTag(item: { id: string | number; name: string }) {
  try {
    const index = deptList.value.indexOf(item);
    if (index > -1) deptList.value.splice(index, 1);
    await request({
      url: '/workflow/authority/delete-one',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start',
        deptId: item.id
      }
    });
    await loadData();
    message.success('删除成功');
  } catch {
    message.error('删除失败');
  }
}

// ==================== 岗位权限操作 ====================
function handlePostAddClick() {
  emit('open-post-selector');
}

async function handlePostConfirm(position: PositionItem) {
  if (!position) return;

  const newPost = { id: position.value, name: position.label };
  // 检查是否已存在
  if (postList.value.some(p => String(p.id) === String(position.value))) {
    return;
  }

  postList.value.push(newPost);

  try {
    await request({
      url: '/workflow/authority/save',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorities: postList.value.map(p => ({
          postId: p.id,
          postName: p.name
        })),
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    await loadData();
    message.success('设置成功');
  } catch (err) {
    message.error('设置失败');
  }
}

async function savePostList() {
  try {
    await request({
      url: '/workflow/authority/save',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorities: postList.value.map(p => ({
          postId: p.id,
          postName: p.name
        })),
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    await loadData();
    message.success('设置成功');
  } catch (err) {
    message.error('设置失败');
  }
}

// 供父组件调用的方法：处理选择器返回的岗位数据（批量一次性保存）
function handlePostSelectorResult(positions: PositionItem[]) {
  if (!positions || positions.length === 0) return;

  const newPositions = positions.filter(pos => !postList.value.some(p => String(p.id) === String(pos.value)));

  if (newPositions.length === 0) {
    message.warning('所选岗位已存在');
    return;
  }

  newPositions.forEach(pos => {
    postList.value.push({ id: pos.value, name: pos.label });
  });

  savePostList();
}

async function handlePostClearClick() {
  if (postList.value.length === 0) {
    message.warning('没有可清空的岗位');
    return;
  }
  try {
    await request({
      url: '/workflow/authority/delete-all-posts',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    postList.value = [];
    message.success('删除成功');
  } catch {
    message.error('删除失败');
  }
}

async function closePostTag(item: { id: string | number; name: string }) {
  try {
    const index = postList.value.indexOf(item);
    if (index > -1) postList.value.splice(index, 1);
    await request({
      url: '/workflow/authority/delete-one',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start',
        postId: item.id
      }
    });
    await loadData();
    message.success('删除成功');
  } catch {
    message.error('删除失败');
  }
}

// ==================== 角色权限操作 ====================
function handleRoleAddClick() {
  emit('open-role-selector');
}

async function handleRoleConfirm(role: RoleItem) {
  if (!role) return;

  const newRole = { id: role.id, name: role.name };
  // 检查是否已存在
  if (roleList.value.some(r => String(r.id) === String(role.id))) {
    return;
  }

  roleList.value.push(newRole);
  await saveRoleList();
}

// 供父组件调用的方法：处理选择器返回的角色数据（批量一次性保存）
function handleRoleSelectorResult(roles: RoleItem[]) {
  if (!roles || roles.length === 0) return;

  const newRoles = roles.filter(role => !roleList.value.some(r => String(r.id) === String(role.id)));

  if (newRoles.length === 0) {
    message.warning('所选角色已存在');
    return;
  }

  newRoles.forEach(role => {
    roleList.value.push({ id: role.id, name: role.name });
  });

  saveRoleList();
}

async function saveRoleList() {
  try {
    await request({
      url: '/workflow/authority/save',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorities: roleList.value.map(r => ({
          roleId: r.id,
          roleName: r.name
        })),
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    await loadData();
    message.success('设置成功');
  } catch (err) {
    message.error('设置失败');
  }
}

async function handleRoleClearClick() {
  if (roleList.value.length === 0) {
    message.warning('没有可清空的角色');
    return;
  }
  try {
    await request({
      url: '/workflow/authority/delete-all-roles',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start'
      }
    });
    roleList.value = [];
    message.success('删除成功');
  } catch {
    message.error('删除失败');
  }
}

async function closeRoleTag(item: { id: string | number; name: string }) {
  try {
    const index = roleList.value.indexOf(item);
    if (index > -1) roleList.value.splice(index, 1);
    await request({
      url: '/workflow/authority/delete-one',
      method: 'post',
      data: {
        flowId: flowId.value,
        authorityType: authTypes[Number.parseInt(activeKey.value) - 1] || 'start',
        roleId: item.id
      }
    });
    await loadData();
    message.success('删除成功');
  } catch {
    message.error('删除失败');
  }
}

// ==================== 返回/关闭 ====================
function handleBack() {
  if (isDrawerMode.value) {
    emit('close');
  } else {
    router.back();
  }
}

// ==================== 生命周期 ====================
onMounted(() => {
  if (flowId.value) {
    // 重置到第一个 Tab，避免 currentIndex 残留上次打开的值
    activeKey.value = '1';
    currentIndex.value = 0;
    loadData();
  }
});

watch(
  () => props.definitionId,
  newId => {
    if (newId) {
      flowId.value = newId;
      activeKey.value = '1';
      currentIndex.value = 0;
      loadData();
    }
  }
);

watch(activeKey, newKey => {
  currentIndex.value = Number.parseInt(newKey) - 1;
});
</script>

<template>
  <div class="authority-settings-page">
    <!-- 右上角关闭按钮（弹框模式） -->
    <div
      v-if="isDrawerMode"
      class="modal-close-btn"
      role="button"
      tabindex="0"
      @click="emit('close')"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <Icon icon="material-symbols:close" aria-hidden="true" />
    </div>

    <!-- 页面头部（非弹框模式） -->
    <NCard v-if="!isDrawerMode" :bordered="false" class="header-card">
      <div class="header-bar">
        <div class="header-left">
          <NButton quaternary :aria-label="$t('common.ariaLabel.back')" @click="handleBack">
            <template #icon>
              <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
            </template>
            {{ isDrawerMode ? '关闭' : '返回' }}
          </NButton>
          <span class="header-title">权限设置</span>
        </div>
      </div>
    </NCard>

    <!-- 主内容区 -->
    <NCard :bordered="false" class="content-card">
      <!-- 权限说明 -->
      <div class="authority-tip">
        <span style="color: #ff4d4f">超级管理员权限：包含发起，查看、删除等权限</span>
      </div>

      <!-- Tab切换 -->
      <NTabs v-model:value="activeKey" type="card" size="small" @update:value="handleTabChange">
        <NTabPane v-for="(item, index) in tabList" :key="String(index + 1)" :name="String(index + 1)" :tab="item">
          <div v-if="currentIndex === index" class="authority-content">
            <NSpin :show="loading">
              <!-- 四列布局：人员、部门、岗位、角色 -->
              <div class="authority-row">
                <!-- 授权范围（人员） -->
                <div class="authority-box">
                  <div class="authority-title">
                    <span class="title-text">授权范围（人员）</span>
                  </div>
                  <div class="authority-tags">
                    <template v-if="userList.length > 0 && !loading">
                      <NTag v-for="item in userList" :key="item.id" type="info" closable @close="closeUserTag(item)">
                        {{ item.name }}
                      </NTag>
                    </template>
                    <NEmpty v-else-if="!loading" description="暂无人员" size="small" />
                  </div>
                  <div class="authority-buttons">
                    <NButton size="small" @click="handleUserClearClick">清空</NButton>
                    <NButton size="small" type="primary" @click="handleUserAddClick">添加</NButton>
                  </div>
                </div>

                <!-- 授权范围（部门） -->
                <div class="authority-box">
                  <div class="authority-title">
                    <span class="title-text">授权范围（部门）</span>
                  </div>
                  <div class="authority-tags">
                    <template v-if="deptList.length > 0 && !loading">
                      <NTag v-for="item in deptList" :key="item.id" type="success" closable @close="closeDeptTag(item)">
                        {{ item.name }}
                      </NTag>
                    </template>
                    <NEmpty v-else-if="!loading" description="暂无部门" size="small" />
                  </div>
                  <div class="authority-buttons">
                    <NButton size="small" @click="handleDeptClearClick">清空</NButton>
                    <NButton size="small" type="primary" @click="handleDeptAddClick">添加</NButton>
                  </div>
                </div>

                <!-- 授权范围（岗位） -->
                <div class="authority-box">
                  <div class="authority-title">
                    <span class="title-text">授权范围（岗位）</span>
                  </div>
                  <div class="authority-tags">
                    <template v-if="postList.length > 0 && !loading">
                      <NTag v-for="item in postList" :key="item.id" type="warning" closable @close="closePostTag(item)">
                        {{ item.name }}
                      </NTag>
                    </template>
                    <NEmpty v-else-if="!loading" description="暂无岗位" size="small" />
                  </div>
                  <div class="authority-buttons">
                    <NButton size="small" @click="handlePostClearClick">清空</NButton>
                    <NButton size="small" type="primary" @click="handlePostAddClick">添加</NButton>
                  </div>
                </div>

                <!-- 授权范围（角色） -->
                <div class="authority-box">
                  <div class="authority-title">
                    <span class="title-text">授权范围（角色）</span>
                  </div>
                  <div class="authority-tags">
                    <template v-if="roleList.length > 0 && !loading">
                      <NTag v-for="item in roleList" :key="item.id" type="error" closable @close="closeRoleTag(item)">
                        {{ item.name }}
                      </NTag>
                    </template>
                    <NEmpty v-else-if="!loading" description="暂无角色" size="small" />
                  </div>
                  <div class="authority-buttons">
                    <NButton size="small" @click="handleRoleClearClick">清空</NButton>
                    <NButton size="small" type="primary" @click="handleRoleAddClick">添加</NButton>
                  </div>
                </div>
              </div>
            </NSpin>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.authority-settings-page {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 12px;
  position: relative;
}

.modal-close-btn {
  position: absolute;
  top: 20px;
  right: 20px;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--text-2);
  font-size: 20px;
  z-index: 10;
  border-radius: 4px;
}

.modal-close-btn:hover {
  color: var(--text-1);
  background: rgba(0, 0, 0, 0.06);
}

.header-card {
  border-radius: 6px;
}

.header-card :deep(.n-card__content) {
  padding: 8px 16px;
}

.header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-title {
  font-size: 15px;
  font-weight: 500;
}

.content-card {
  flex: 1;
  border-radius: 6px;
  overflow: hidden;
}

.content-card :deep(.n-card__content) {
  padding: 12px 16px;
}

.authority-tip {
  margin-bottom: 8px;
  font-size: 13px;
}

/* Tab样式 */
:deep(.n-tabs-nav) {
  border-radius: 6px;
}
:deep(.n-tabs-tab) {
  border-radius: 0 !important;
}
:deep(.n-tabs-tab:first-child) {
  border-radius: 6px 0 0 6px !important;
}
:deep(.n-tabs-tab:last-child) {
  border-radius: 0 6px 6px 0 !important;
}
:deep(.n-tabs-tab--active) {
  border-color: rgb(var(--primary-color)) !important;
  color: rgb(var(--primary-color)) !important;
}

.authority-content {
  padding: 10px 0;
}

/* 四列布局 */
.authority-row {
  display: flex;
  flex-direction: row;
  border: 1px solid #ebebeb;
  border-radius: 6px 6px 0 0;
}

/* 每列 */
.authority-box {
  flex: 1;
  display: flex;
  flex-direction: column;
  border-left: 1px solid #ebebeb;
  min-width: 0;
}

.authority-box:first-child {
  border-left: none;
}

/* 标题 */
.authority-title {
  display: flex;
  justify-content: space-around;
  align-items: center;
  font-size: 14px;
  height: 36px;
  color: var(--text-1);
  font-weight: 400;
  border-bottom: 1px solid #ebebeb;
  background: #f6f6f6;
}

.title-text {
  padding: 0 10px;
}

/* 标签容器 */
.authority-tags {
  flex: 1;
  border-bottom: 1px solid #ebebeb;
  padding: 8px;
  min-height: 100px;
  max-height: calc(100vh - 420px);
  overflow-y: auto;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-content: flex-start;
}

.authority-tags::-webkit-scrollbar {
  width: 4px;
}
.authority-tags::-webkit-scrollbar-thumb {
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.2);
}

/* 按钮容器 - 固定在底部 */
.authority-buttons {
  height: auto;
  min-height: 60px;
  display: flex;
  flex-direction: row;
  justify-content: space-around;
  align-items: center;
  padding: 12px 10px;
  gap: 8px;
}
</style>
