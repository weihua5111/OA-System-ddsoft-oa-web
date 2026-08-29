<script setup lang="ts">
/**
 * 权限设置弹窗组件
 * 功能完全对齐j前端 AuthoritySet.vue
 * - 三列布局：人员/部门/角色
 * - 每个区块有标签显示、清空按钮、添加按钮
 * - 标签可删除
 * - 用于首页Logo、微博默认关注等权限设置
 */
import { ref, watch, computed } from 'vue';
import {
  NModal,
  NCard,
  NGrid,
  NGi,
  NButton,
  NTag,
  NSpin,
  NSpace,
  NEmpty
} from 'naive-ui';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import RoleSelectorModal from '@/components/RoleSelectorModal.vue';

defineOptions({ name: 'AuthorityModal' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 已选中的用户列表 */
  userList?: Array<{ id: string | number; name: string; photo?: string }>;
  /** 已选中的部门列表 */
  deptList?: Array<{ id: string | number; name: string }>;
  /** 已选中的角色列表 */
  roleList?: Array<{ id: string | number; name: string }>;
  /** 弹窗标题 */
  title?: string;
  /** 弹窗宽度 */
  width?: string;
  /** 弹窗层级 */
  zIndex?: number;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  userList: () => [],
  deptList: () => [],
  roleList: () => [],
  title: '修改权限',
  width: '800px',
  zIndex: 2000
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', data: { userList: any[]; deptList: any[]; roleList: any[] }): void;
  (e: 'cancel'): void;
}>();

/** 内部状态 */
const localUserList = ref<Array<{ id: string | number; name: string; photo?: string }>>([]);
const localDeptList = ref<Array<{ id: string | number; name: string }>>([]);
const localRoleList = ref<Array<{ id: string | number; name: string }>>([]);

/** 选择器引用 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorVisible = ref(false);
const roleSelectorVisible = ref(false);

/** 加载状态 */
const loading = ref(false);

/** 初始化数据 */
function initData() {
  localUserList.value = [...props.userList];
  localDeptList.value = [...props.deptList];
  localRoleList.value = [...props.roleList];
}

/** 监听 visible 变化 */
watch(() => props.visible, (newVal) => {
  if (newVal) {
    initData();
  }
}, { immediate: true });

/** 监听外部数据变化 */
watch(() => props.userList, () => {
  if (props.visible) {
    localUserList.value = [...props.userList];
  }
}, { deep: true });

watch(() => props.deptList, () => {
  if (props.visible) {
    localDeptList.value = [...props.deptList];
  }
}, { deep: true });

watch(() => props.roleList, () => {
  if (props.visible) {
    localRoleList.value = [...props.roleList];
  }
}, { deep: true });

// ==================== 用户操作 ====================

/** 打开用户选择器 */
function handleUserAdd() {
  userSelectorRef.value?.show(localUserList.value);
}

/** 清空用户 */
function handleUserClear() {
  localUserList.value = [];
}

/** 删除单个用户 */
function handleUserRemove(user: { id: string | number; name: string }) {
  const index = localUserList.value.findIndex(u => u.id === user.id);
  if (index > -1) {
    localUserList.value.splice(index, 1);
  }
}

/** 用户选择确认 */
function handleUserConfirm(users: Array<{ id: string | number; name: string; photo?: string }>) {
  localUserList.value = [...users];
}

// ==================== 部门操作 ====================

/** 打开部门选择器 */
function handleDeptAdd() {
  deptSelectorVisible.value = true;
}

/** 清空部门 */
function handleDeptClear() {
  localDeptList.value = [];
}

/** 删除单个部门 */
function handleDeptRemove(dept: { id: string | number; name: string }) {
  const index = localDeptList.value.findIndex(d => d.id === dept.id);
  if (index > -1) {
    localDeptList.value.splice(index, 1);
  }
}

/** 部门选择确认 */
function handleDeptConfirm(depts: Array<{ id: string | number; name: string; deptName?: string }>) {
  const newDepts = depts.map(d => ({
    id: d.id,
    name: d.deptName || d.name
  }));
  // 合并去重
  newDepts.forEach(newDept => {
    const exists = localDeptList.value.some(d => d.id === newDept.id);
    if (!exists) {
      localDeptList.value.push(newDept);
    }
  });
  deptSelectorVisible.value = false;
}

// ==================== 角色操作 ====================

/** 打开角色选择器 */
function handleRoleAdd() {
  roleSelectorVisible.value = true;
}

/** 清空角色 */
function handleRoleClear() {
  localRoleList.value = [];
}

/** 删除单个角色 */
function handleRoleRemove(role: { id: string | number; name: string }) {
  const index = localRoleList.value.findIndex(r => r.id === role.id);
  if (index > -1) {
    localRoleList.value.splice(index, 1);
  }
}

/** 角色选择确认 */
function handleRoleConfirm(roles: Array<{ id: string | number; name: string; roleName?: string }>) {
  const newRoles = roles.map(r => ({
    id: r.id,
    name: r.roleName || r.name
  }));
  // 合并去重
  newRoles.forEach(newRole => {
    const exists = localRoleList.value.some(r => r.id === newRole.id);
    if (!exists) {
      localRoleList.value.push(newRole);
    }
  });
  roleSelectorVisible.value = false;
}

// ==================== 确认/取消 ====================

/** 确认 */
function handleConfirm() {
  emit('confirm', {
    userList: [...localUserList.value],
    deptList: [...localDeptList.value],
    roleList: [...localRoleList.value]
  });
  handleClose();
}

/** 取消/关闭 */
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}
</script>

<template>
  <NModal
    :show="visible"
    :z-index="zIndex"
    preset="card"
    :title="title"
    class="authority-modal"
    :style="{ width: width }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="authority-wrapper">
      <!-- 加载状态 -->
      <NSpin :show="loading" class="loading-spin">
        <NGrid :cols="3" :x-gap="0" class="authority-grid">
          <!-- 人员列 -->
          <NGi class="authority-column">
            <div class="column-header">
              <span class="column-title">授权范围（人员）</span>
            </div>
            <div class="column-content">
              <div class="tag-container">
                <template v-if="localUserList.length > 0">
                  <NTag
                    v-for="user in localUserList"
                    :key="user.id"
                    type="info"
                    closable
                    round
                    @close="handleUserRemove(user)"
                    class="user-tag"
                  >
                    <template #avatar>
                      <NAvatar
                        v-if="user.photo"
                        :size="20"
                        :src="user.photo"
                        round
                      />
                    </template>
                    {{ user.name }}
                  </NTag>
                </template>
                <NEmpty v-else description="暂无人员" size="small" />
              </div>
            </div>
            <div class="column-footer">
              <NSpace justify="space-around">
                <NButton size="small" @click="handleUserClear">清空</NButton>
                <NButton type="primary" size="small" @click="handleUserAdd">添加</NButton>
              </NSpace>
            </div>
          </NGi>

          <!-- 部门列 -->
          <NGi class="authority-column">
            <div class="column-header">
              <span class="column-title">授权范围（部门）</span>
            </div>
            <div class="column-content">
              <div class="tag-container">
                <template v-if="localDeptList.length > 0">
                  <NTag
                    v-for="dept in localDeptList"
                    :key="dept.id"
                    type="warning"
                    closable
                    round
                    @close="handleDeptRemove(dept)"
                    class="dept-tag"
                  >
                    {{ dept.name }}
                  </NTag>
                </template>
                <NEmpty v-else description="暂无部门" size="small" />
              </div>
            </div>
            <div class="column-footer">
              <NSpace justify="space-around">
                <NButton size="small" @click="handleDeptClear">清空</NButton>
                <NButton type="primary" size="small" @click="handleDeptAdd">添加</NButton>
              </NSpace>
            </div>
          </NGi>

          <!-- 角色列 -->
          <NGi class="authority-column">
            <div class="column-header">
              <span class="column-title">授权范围（角色）</span>
            </div>
            <div class="column-content">
              <div class="tag-container">
                <template v-if="localRoleList.length > 0">
                  <NTag
                    v-for="role in localRoleList"
                    :key="role.id"
                    type="success"
                    closable
                    round
                    @close="handleRoleRemove(role)"
                    class="role-tag"
                  >
                    {{ role.name }}
                  </NTag>
                </template>
                <NEmpty v-else description="暂无角色" size="small" />
              </div>
            </div>
            <div class="column-footer">
              <NSpace justify="space-around">
                <NButton size="small" @click="handleRoleClear">清空</NButton>
                <NButton type="primary" size="small" @click="handleRoleAdd">添加</NButton>
              </NSpace>
            </div>
          </NGi>
        </NGrid>
      </NSpin>
    </div>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </div>
    </template>

    <!-- 用户选择器 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="0"
      @confirm="handleUserConfirm"
    />

    <!-- 部门选择器 -->
    <DeptSelectorModal
      v-model:visible="deptSelectorVisible"
      :multiple="true"
      @confirm="handleDeptConfirm"
    />

    <!-- 角色选择器 -->
    <RoleSelectorModal
      v-model:visible="roleSelectorVisible"
      v-model="localRoleList"
      :single="false"
      @confirm="handleRoleConfirm"
    />
  </NModal>
</template>

<style scoped>
.authority-modal {
  user-select: none;
}

.authority-wrapper {
  min-height: 400px;
}

.loading-spin {
  width: 100%;
}

.authority-grid {
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  overflow: hidden;
}

.authority-column {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--n-border-color);
  min-height: 350px;
}

.authority-column:last-child {
  border-right: none;
}

.column-header {
  background: var(--hover-bg-color);
  padding: 12px 16px;
  border-bottom: 1px solid var(--n-border-color);
}

.column-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.column-content {
  flex: 1;
  padding: 12px;
  overflow-y: auto;
  min-height: 200px;
}

.tag-container {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-content: flex-start;
}

.user-tag,
.dept-tag,
.role-tag {
  margin: 4px 0;
}

.column-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--n-border-color);
  background: var(--hover-bg-color);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
