<script setup lang="ts">
/**
 * 人员/部门/角色三级权限设置抽屉组件
 * @author chenweihua
 * 功能：支持添加/删除人员、部门、角色的权限配置
 */
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NDivider, NDrawer, NDrawerContent, NEmpty, NIcon, NSpace, NSpin, NTag } from 'naive-ui';
import type { DrawerProps } from 'naive-ui';

interface AuthorityItem {
  id: string | number;
  name: string;
  [key: string]: any;
}

interface Props {
  visible: boolean;
  /** 业务配置ID */
  businessId?: string;
  /** 初始数据 */
  userList?: AuthorityItem[];
  deptList?: AuthorityItem[];
  roleList?: AuthorityItem[];
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  businessId: '',
  userList: () => [],
  deptList: () => [],
  roleList: () => []
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', data: { userList: AuthorityItem[]; deptList: AuthorityItem[]; roleList: AuthorityItem[] }): void;
  (e: 'cancel'): void;
}>();

const loading = ref(false);
const showUserSelector = ref(false);
const showDeptSelector = ref(false);
const showRoleSelector = ref(false);

// 权限列表
const selectedUsers = ref<AuthorityItem[]>([...props.userList]);
const selectedDepts = ref<AuthorityItem[]>([...props.deptList]);
const selectedRoles = ref<AuthorityItem[]>([...props.roleList]);

// 模拟选择器数据
const mockUsers = [
  { id: '1', name: '张三', loginName: 'zhangsan' },
  { id: '2', name: '李四', loginName: 'lisi' },
  { id: '3', name: '王五', loginName: 'wangwu' },
  { id: '4', name: '赵六', loginName: 'zhaoliu' }
];

const mockDepts = [
  { id: 'd1', name: '技术部' },
  { id: 'd2', name: '市场部' },
  { id: 'd3', name: '财务部' },
  { id: 'd4', name: '人事部' }
];

const mockRoles = [
  { id: 'r1', name: '系统管理员' },
  { id: 'r2', name: '普通用户' },
  { id: 'r3', name: '部门经理' },
  { id: 'r4', name: '超级管理员' }
];

// 用户选择器相关
const userSearch = ref('');
const userSelectVisible = ref(false);
const userSelectList = ref<AuthorityItem[]>([...mockUsers]);
const userSelectedIds = ref<string[]>([]);

function isUserSelected(id: string | number) {
  return userSelectedIds.value.includes(String(id));
}

/** 点击选择器条目切换勾选（模板此前引用了不存在的处理函数，导致点击无反应） */
function handleUserClick(id: string | number) {
  const key = String(id);
  const idx = userSelectedIds.value.indexOf(key);
  if (idx >= 0) userSelectedIds.value.splice(idx, 1);
  else userSelectedIds.value.push(key);
}

function openUserSelector() {
  userSelectList.value = [...mockUsers];
  userSelectedIds.value = [];
  userSelectVisible.value = true;
}

function confirmUserSelection() {
  const selected = mockUsers.filter(u => userSelectedIds.value.includes(String(u.id)));
  selected.forEach(user => {
    if (!selectedUsers.value.find(u => u.id === user.id)) {
      selectedUsers.value.push(user);
    }
  });
  userSelectVisible.value = false;
}

// 部门选择器相关
const deptSelectVisible = ref(false);
const deptSelectList = ref<AuthorityItem[]>([...mockDepts]);
const deptSelectedIds = ref<string[]>([]);

function isDeptSelected(id: string | number) {
  return deptSelectedIds.value.includes(String(id));
}

/** 点击部门条目切换勾选 */
function handleDeptClick(id: string | number) {
  const key = String(id);
  const idx = deptSelectedIds.value.indexOf(key);
  if (idx >= 0) deptSelectedIds.value.splice(idx, 1);
  else deptSelectedIds.value.push(key);
}

function openDeptSelector() {
  deptSelectList.value = [...mockDepts];
  deptSelectedIds.value = [];
  deptSelectVisible.value = true;
}

function confirmDeptSelection() {
  const selected = mockDepts.filter(d => deptSelectedIds.value.includes(String(d.id)));
  selected.forEach(dept => {
    if (!selectedDepts.value.find(d => d.id === dept.id)) {
      selectedDepts.value.push(dept);
    }
  });
  deptSelectVisible.value = false;
}

// 角色选择器相关
const roleSelectVisible = ref(false);
const roleSelectList = ref<AuthorityItem[]>([...mockRoles]);
const roleSelectedIds = ref<string[]>([]);

function isRoleSelected(id: string | number) {
  return roleSelectedIds.value.includes(String(id));
}

/** 点击角色条目切换勾选 */
function handleRoleClick(id: string | number) {
  const key = String(id);
  const idx = roleSelectedIds.value.indexOf(key);
  if (idx >= 0) roleSelectedIds.value.splice(idx, 1);
  else roleSelectedIds.value.push(key);
}

function openRoleSelector() {
  roleSelectList.value = [...mockRoles];
  roleSelectedIds.value = [];
  roleSelectVisible.value = true;
}

function confirmRoleSelection() {
  const selected = mockRoles.filter(r => roleSelectedIds.value.includes(String(r.id)));
  selected.forEach(role => {
    if (!selectedRoles.value.find(r => r.id === role.id)) {
      selectedRoles.value.push(role);
    }
  });
  roleSelectVisible.value = false;
}

// 删除操作
function removeUser(user: AuthorityItem) {
  selectedUsers.value = selectedUsers.value.filter(u => u.id !== user.id);
}

function removeDept(dept: AuthorityItem) {
  selectedDepts.value = selectedDepts.value.filter(d => d.id !== dept.id);
}

function removeRole(role: AuthorityItem) {
  selectedRoles.value = selectedRoles.value.filter(r => r.id !== role.id);
}

// 清空操作
function clearUsers() {
  selectedUsers.value = [];
}

function clearDepts() {
  selectedDepts.value = [];
}

function clearRoles() {
  selectedRoles.value = [];
}

// 确认保存
function handleConfirm() {
  emit('confirm', {
    userList: selectedUsers.value,
    deptList: selectedDepts.value,
    roleList: selectedRoles.value
  });
  emit('update:visible', false);
}

// 关闭抽屉
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

// 监听visible变化，重置数据
watch(
  () => props.visible,
  val => {
    if (val) {
      selectedUsers.value = [...props.userList];
      selectedDepts.value = [...props.deptList];
      selectedRoles.value = [...props.roleList];
    }
  }
);
</script>

<template>
  <NDrawer :show="props.visible" :width="500" placement="right" @update:show="val => emit('update:visible', val)">
    <NDrawerContent title="权限设置" :native-scrollbar="false" closable>
      <template #header>
        <div class="drawer-header">
          <NIcon size="20" color="#667eea" aria-hidden="true"><i class="i-ant-design-safety-outlined" /></NIcon>
          <span>业务配置权限设置</span>
        </div>
      </template>

      <NSpin :show="loading">
        <!-- 人员权限 -->
        <NCard size="small" class="auth-card">
          <template #header>
            <div class="auth-card-header">
              <NIcon size="16" color="#18a058" aria-hidden="true"><i class="i-ant-design-user-outlined" /></NIcon>
              <span>授权人员</span>
              <NTag type="success" size="small" round>{{ selectedUsers.length }}</NTag>
            </div>
          </template>

          <div class="auth-tags">
            <template v-if="selectedUsers.length > 0">
              <NTag v-for="user in selectedUsers" :key="user.id" type="info" closable @close="removeUser(user)">
                {{ user.name }}
              </NTag>
            </template>
            <NEmpty v-else description="暂未添加人员" size="small" />
          </div>

          <template #footer>
            <NSpace justify="space-between">
              <NButton size="small" :disabled="selectedUsers.length === 0" @click="clearUsers">清空</NButton>
              <NButton type="primary" size="small" @click="openUserSelector">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
                </template>
                添加人员
              </NButton>
            </NSpace>
          </template>
        </NCard>

        <NDivider />

        <!-- 部门权限 -->
        <NCard size="small" class="auth-card">
          <template #header>
            <div class="auth-card-header">
              <NIcon size="16" color="#d46b08" aria-hidden="true"><i class="i-ant-design-bank-outlined" /></NIcon>
              <span>授权部门</span>
              <NTag type="warning" size="small" round>{{ selectedDepts.length }}</NTag>
            </div>
          </template>

          <div class="auth-tags">
            <template v-if="selectedDepts.length > 0">
              <NTag v-for="dept in selectedDepts" :key="dept.id" type="warning" closable @close="removeDept(dept)">
                {{ dept.name }}
              </NTag>
            </template>
            <NEmpty v-else description="暂未添加部门" size="small" />
          </div>

          <template #footer>
            <NSpace justify="space-between">
              <NButton size="small" :disabled="selectedDepts.length === 0" @click="clearDepts">清空</NButton>
              <NButton type="primary" size="small" @click="openDeptSelector">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
                </template>
                添加部门
              </NButton>
            </NSpace>
          </template>
        </NCard>

        <NDivider />

        <!-- 角色权限 -->
        <NCard size="small" class="auth-card">
          <template #header>
            <div class="auth-card-header">
              <NIcon size="16" color="#722ed1" aria-hidden="true">
                <i class="i-ant-design-safety-certificate-outlined" />
              </NIcon>
              <span>授权角色</span>
              <NTag type="error" size="small" round>{{ selectedRoles.length }}</NTag>
            </div>
          </template>

          <div class="auth-tags">
            <template v-if="selectedRoles.length > 0">
              <NTag v-for="role in selectedRoles" :key="role.id" type="error" closable @close="removeRole(role)">
                {{ role.name }}
              </NTag>
            </template>
            <NEmpty v-else description="暂未添加角色" size="small" />
          </div>

          <template #footer>
            <NSpace justify="space-between">
              <NButton size="small" :disabled="selectedRoles.length === 0" @click="clearRoles">清空</NButton>
              <NButton type="primary" size="small" @click="openRoleSelector">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-ant-design-plus-outlined" /></NIcon>
                </template>
                添加角色
              </NButton>
            </NSpace>
          </template>
        </NCard>
      </NSpin>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleConfirm">保存配置</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>

  <!-- 用户选择弹窗 -->
  <NDrawer v-model:show="userSelectVisible" :width="400" placement="right" title="选择人员">
    <NDrawerContent>
      <div class="selector-content">
        <div class="selector-list">
          <div
            v-for="user in userSelectList"
            :key="user.id"
            class="selector-item"
            :class="[{ selected: isUserSelected(user.id) }]"
            role="button"
            tabindex="0"
            @click="handleUserClick(user.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon v-if="isUserSelected(user.id)" size="16" color="#18a058" aria-hidden="true">
              <i class="i-ant-design-check-circle-filled" />
            </NIcon>
            <span v-else class="checkbox-placeholder"></span>
            <span class="item-name">{{ user.name }}</span>
            <span class="item-extra">{{ user.loginName }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="userSelectVisible = false">取消</NButton>
          <NButton type="primary" @click="confirmUserSelection">确定</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>

  <!-- 部门选择弹窗 -->
  <NDrawer v-model:show="deptSelectVisible" :width="400" placement="right" title="选择部门">
    <NDrawerContent>
      <div class="selector-content">
        <div class="selector-list">
          <div
            v-for="dept in deptSelectList"
            :key="dept.id"
            class="selector-item"
            :class="[{ selected: isDeptSelected(dept.id) }]"
            role="button"
            tabindex="0"
            @click="handleDeptClick(dept.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon v-if="isDeptSelected(dept.id)" size="16" color="#18a058" aria-hidden="true">
              <i class="i-ant-design-check-circle-filled" />
            </NIcon>
            <span v-else class="checkbox-placeholder"></span>
            <span class="item-name">{{ dept.name }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="deptSelectVisible = false">取消</NButton>
          <NButton type="primary" @click="confirmDeptSelection">确定</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>

  <!-- 角色选择弹窗 -->
  <NDrawer v-model:show="roleSelectVisible" :width="400" placement="right" title="选择角色">
    <NDrawerContent>
      <div class="selector-content">
        <div class="selector-list">
          <div
            v-for="role in roleSelectList"
            :key="role.id"
            class="selector-item"
            :class="[{ selected: isRoleSelected(role.id) }]"
            role="button"
            tabindex="0"
            @click="handleRoleClick(role.id)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <NIcon v-if="isRoleSelected(role.id)" size="16" color="#18a058" aria-hidden="true">
              <i class="i-ant-design-check-circle-filled" />
            </NIcon>
            <span v-else class="checkbox-placeholder"></span>
            <span class="item-name">{{ role.name }}</span>
          </div>
        </div>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="roleSelectVisible = false">取消</NButton>
          <NButton type="primary" @click="confirmRoleSelection">确定</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.drawer-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.auth-card {
  margin-bottom: 0;
}

.auth-card-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.auth-tags {
  min-height: 60px;
  padding: 8px 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.selector-content {
  padding: 16px;
}

.selector-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.selector-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  background: var(--hover-bg-color);
}

.selector-item:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.selector-item.selected {
  background: rgb(var(--primary-color) / 0.06);
  border: 1px solid #18a058;
}

.checkbox-placeholder {
  width: 16px;
  height: 16px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
}

.item-name {
  flex: 1;
  font-weight: 500;
}

.item-extra {
  color: var(--text-3);
  font-size: 12px;
}
</style>
