<script setup lang="ts">
/**
 * 选择器组件使用示例
 * 高性能弹窗式选择器组件 */
import { ref, h } from 'vue';
import { NButton, NSpace, NCard, NDescriptions, NDescriptionsItem, NAlert } from 'naive-ui';

import {
  DeptSelectorModal,
  RoleSelectorModal,
  UserSelectorModal
} from '@/components/selector';

/** 部门列表类型 */
interface DeptItem {
  id: number;
  name: string;
  deptId?: number;
}

/** 角色列表类型 */
interface RoleItem {
  roleId: number;
  roleName: string;
}

/** 用户列表类型 */
interface UserItem {
  id: number;
  userName: string;
  nickName?: string;
}

/** 部门选择弹窗 */
const deptModalVisible = ref(false);
const selectedDepts = ref<DeptItem[]>([]);

/** 角色选择弹窗 */
const roleModalVisible = ref(false);
const selectedRoles = ref<RoleItem[]>([]);

/** 用户选择弹窗 */
const userModalVisible = ref(false);
const selectedUsers = ref<UserItem[]>([]);

/** 打开部门选择弹窗 */
function openDeptSelector() {
  deptModalVisible.value = true;
}

/** 部门选择确认 */
function handleDeptConfirm(depts: DeptItem[]) {
  selectedDepts.value = depts;
  console.log('选择的部门', depts);
}

/** 打开角色选择弹窗 */
function openRoleSelector() {
  roleModalVisible.value = true;
}

/** 角色选择确认 */
function handleRoleConfirm(roles: RoleItem[]) {
  selectedRoles.value = roles;
  console.log('选择的角色', roles);
}

/** 打开用户选择弹窗 */
function openUserSelector() {
  userModalVisible.value = true;
}

/** 用户选择确认 */
function handleUserConfirm(users: UserItem[]) {
  selectedUsers.value = users;
  console.log('选择的用户', users);
}

/** 移除已选部门 */
function removeDept(deptId: number) {
  selectedDepts.value = selectedDepts.value.filter(d => d.id !== deptId);
}

/** 移除已选角色 */
function removeRole(roleId: number) {
  selectedRoles.value = selectedRoles.value.filter(r => r.roleId !== roleId);
}

/** 移除已选用户 */
function removeUser(userId: number) {
  selectedUsers.value = selectedUsers.value.filter(u => u.id !== userId);
}
</script>

<template>
  <div class="selector-demo">
    <NAlert type="info" title="高性能选择器组件使用示例" style="margin-bottom: 16px">
      这些组件功能完全对齐前端j前端，支持单选/多选模式，具有高性能优化
    </NAlert>
    
    <!-- ==================== 弹窗选择器 ==================== -->
    <NCard title="弹窗选择器" size="small" style="margin-bottom: 16px">
      <NSpace vertical>
        <!-- 部门选择 -->
        <NSpace align="center">
          <NButton type="primary" @click="openDeptSelector">
            选择部门
          </NButton>
          <span v-if="selectedDepts.length > 0">
            已选: {{ selectedDepts.map(d => d.name).join(', ') }}
          </span>
        </NSpace>
        
        <!-- 角色选择 -->
        <NSpace align="center">
          <NButton type="primary" @click="openRoleSelector">
            选择角色
          </NButton>
          <span v-if="selectedRoles.length > 0">
            已选: {{ selectedRoles.map(r => r.roleName || r.name).join(', ') }}
          </span>
        </NSpace>
        
        <!-- 用户选择 -->
        <NSpace align="center">
          <NButton type="primary" @click="openUserSelector">
            选择用户
          </NButton>
          <span v-if="selectedUsers.length > 0">
            已选: {{ selectedUsers.map(u => u.nickName || u.userName || u.name).join(', ') }}
          </span>
        </NSpace>
      </NSpace>
    </NCard>
    
    <!-- ==================== 组件属性说明 ==================== -->
    <NCard title="组件属性说明" size="small">
      <NDescriptions bordered column="1" label-placement="top">
        <NDescriptionsItem label="DeptSelectorModal">
          <b>功能:</b> 部门选择，支持树形结构、搜索、全选、清空<br/>
          <b>属性:</b> single(单选), limit(最大数量), modelValue(绑定值)<br/>
          <b>事件:</b> confirm(确认), cancel(取消)
        </NDescriptionsItem>
        
        <NDescriptionsItem label="RoleSelectorModal">
          <b>功能:</b> 角色选择，支持表格显示、多选<br/>
          <b>属性:</b> single(单选), modelValue(绑定值)<br/>
          <b>事件:</b> confirm(确认), cancel(取消)
        </NDescriptionsItem>
        
        <NDescriptionsItem label="UserSelectorModal">
          <b>功能:</b> 用户选择，支持搜索、分页、全选、头像显示<br/>
          <b>属性:</b> single(单选), limit(最大数量), modelValue(绑定值)<br/>
          <b>事件:</b> confirm(确认), cancel(取消)
        </NDescriptionsItem>
      </NDescriptions>
    </NCard>
    
    <!-- ==================== 弹窗组件 ==================== -->
    <DeptSelectorModal
      v-model:visible="deptModalVisible"
      v-model="selectedDepts"
      @confirm="handleDeptConfirm"
    />
    
    <RoleSelectorModal
      v-model:visible="roleModalVisible"
      v-model="selectedRoles"
      @confirm="handleRoleConfirm"
    />
    
    <UserSelectorModal
      v-model:visible="userModalVisible"
      v-model="selectedUsers"
      @confirm="handleUserConfirm"
    />
  </div>
</template>

<style scoped>
.selector-demo {
  padding: 16px;
}
</style>
