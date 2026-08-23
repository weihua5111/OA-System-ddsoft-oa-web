<script setup lang="ts">
/**
 * 权限设置弹窗组件
 * 功能完全对齐j前端 AuthoritySet.vue
 * - 三列布局：用户、部门、角色
 * - 添加/清空/删除功能
 * - 右侧滑出抽屉样式
 */
import { ref, watch, computed } from 'vue';
import {
  NModal,
  NCard,
  NButton,
  NTag,
  NSpace,
  NGrid,
  NGi,
  NSpin,
  NEmpty
} from 'naive-ui';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import RoleSelectorModal from '@/components/RoleSelectorModal.vue';

defineOptions({ name: 'AuthoritySet' });

interface UserItem {
  id: number | string;
  name: string;
  loginName?: string;
  photo?: string;
}

interface DeptItem {
  id: number | string;
  name: string;
  deptName?: string;
}

interface RoleItem {
  id: number | string;
  name: string;
  roleName?: string;
}

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 权限对象 */
  authorityObj?: {
    userList?: UserItem[];
    deptList?: DeptItem[];
    roleList?: RoleItem[];
  };
  /** 弹窗层级 */
  zIndex?: number;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  authorityObj: () => ({
    userList: [],
    deptList: [],
    roleList: []
  }),
  zIndex: 2000
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'close', userList: UserItem[], deptList: DeptItem[], roleList: RoleItem[]): void;
}>();

/** 用户列表 */
const userList = ref<UserItem[]>([]);
/** 部门列表 */
const deptList = ref<DeptItem[]>([]);
/** 角色列表 */
const roleList = ref<RoleItem[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 用户选择器引用 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 部门选择器可见性 */
const deptSelectorVisible = ref(false);
/** 角色选择器可见性 */
const roleSelectorVisible = ref(false);

/** 弹窗宽度 */
const modalWidth = computed(() => '900px');

/** 监听 authorityObj 变化 */
watch(
  () => props.authorityObj,
  (data) => {
    if (data) {
      userList.value = [...(data.userList || [])];
      deptList.value = [...(data.deptList || [])];
      roleList.value = [...(data.roleList || [])];
    }
  },
  { immediate: true, deep: true }
);

/** 监听 visible 变化 */
watch(
  () => props.visible,
  (newVal) => {
    if (newVal) {
      // 打开时同步数据
      userList.value = [...(props.authorityObj?.userList || [])];
      deptList.value = [...(props.authorityObj?.deptList || [])];
      roleList.value = [...(props.authorityObj?.roleList || [])];
    }
  }
);

// ==================== 用户操作 ====================

/** 添加用户 */
function handleUserAddClick() {
  userSelectorRef.value?.show(userList.value);
}

/** 清空用户 */
function handleUserClearClick() {
  userList.value = [];
}

/** 删除用户标签 */
function closeUserTag(item: UserItem) {
  const index = userList.value.findIndex((u) => u.id === item.id);
  if (index > -1) {
    userList.value.splice(index, 1);
  }
}

/** 用户选择确认 */
function onUserConfirm(users: UserItem[]) {
  userList.value = [...users];
}

// ==================== 部门操作 ====================

/** 添加部门 */
function handleDeptAddClick() {
  deptSelectorVisible.value = true;
}

/** 清空部门 */
function handleDeptClearClick() {
  deptList.value = [];
}

/** 删除部门标签 */
function closeDeptTag(item: DeptItem) {
  const index = deptList.value.findIndex((d) => d.id === item.id);
  if (index > -1) {
    deptList.value.splice(index, 1);
  }
}

/** 部门选择确认 */
function onDeptConfirm(depts: DeptItem[]) {
  // 合并部门（去重）
  const existingIds = new Set(deptList.value.map((d) => d.id));
  depts.forEach((dept) => {
    if (!existingIds.has(dept.id)) {
      deptList.value.push(dept);
    }
  });
  deptSelectorVisible.value = false;
}

// ==================== 角色操作 ====================

/** 添加角色 */
function handleRoleAddClick() {
  roleSelectorVisible.value = true;
}

/** 清空角色 */
function handleRoleClearClick() {
  roleList.value = [];
}

/** 删除角色标签 */
function closeRoleTag(item: RoleItem) {
  const index = roleList.value.findIndex((r) => r.id === item.id);
  if (index > -1) {
    roleList.value.splice(index, 1);
  }
}

/** 角色选择确认 */
function onRoleConfirm(roles: RoleItem[]) {
  // 合并角色（去重）
  const existingIds = new Set(roleList.value.map((r) => r.id));
  roles.forEach((role) => {
    if (!existingIds.has(role.id)) {
      roleList.value.push(role);
    }
  });
  roleSelectorVisible.value = false;
}

// ==================== 弹窗操作 ====================

/** 关闭弹窗 */
function handleHideAuthority() {
  emit('update:visible', false);
  emit('close', userList.value, deptList.value, roleList.value);
}

/** 取消 */
function handleCancel() {
  handleHideAuthority();
}
</script>

<template>
  <NModal
    :show="visible"
    :z-index="zIndex"
    preset="card"
    title="修改权限"
    class="authority-set-modal"
    :style="{ width: modalWidth }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="authority-wrapper">
      <!-- 用户权限 -->
      <div class="authority-section">
        <div class="section-header">
          <span class="section-title">授权范围（人员）</span>
        </div>
        <div class="section-content">
          <NSpin :show="loading">
            <div class="tag-container" v-if="userList.length > 0">
              <NTag
                v-for="item in userList"
                :key="item.id"
                type="info"
                closable
                @close="closeUserTag(item)"
              >
                {{ item.name }}
              </NTag>
            </div>
            <NEmpty v-else description="尚未选择人员" size="small" />
          </NSpin>
        </div>
        <div class="section-footer">
          <NSpace>
            <NButton size="small" @click="handleUserClearClick">清空</NButton>
            <NButton size="small" type="primary" @click="handleUserAddClick">添加</NButton>
          </NSpace>
        </div>
      </div>

      <!-- 部门权限 -->
      <div class="authority-section">
        <div class="section-header">
          <span class="section-title">授权范围（部门）</span>
        </div>
        <div class="section-content">
          <NSpin :show="loading">
            <div class="tag-container" v-if="deptList.length > 0">
              <NTag
                v-for="item in deptList"
                :key="item.id"
                type="info"
                closable
                @close="closeDeptTag(item)"
              >
                {{ item.name }}
              </NTag>
            </div>
            <NEmpty v-else description="尚未选择部门" size="small" />
          </NSpin>
        </div>
        <div class="section-footer">
          <NSpace>
            <NButton size="small" @click="handleDeptClearClick">清空</NButton>
            <NButton size="small" type="primary" @click="handleDeptAddClick">添加</NButton>
          </NSpace>
        </div>
      </div>

      <!-- 角色权限 -->
      <div class="authority-section">
        <div class="section-header">
          <span class="section-title">授权范围（角色）</span>
        </div>
        <div class="section-content">
          <NSpin :show="loading">
            <div class="tag-container" v-if="roleList.length > 0">
              <NTag
                v-for="item in roleList"
                :key="item.id"
                type="info"
                closable
                @close="closeRoleTag(item)"
              >
                {{ item.name }}
              </NTag>
            </div>
            <NEmpty v-else description="尚未选择角色" size="small" />
          </NSpin>
        </div>
        <div class="section-footer">
          <NSpace>
            <NButton size="small" @click="handleRoleClearClick">清空</NButton>
            <NButton size="small" type="primary" @click="handleRoleAddClick">添加</NButton>
          </NSpace>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="modal-footer">
        <NButton @click="handleCancel">关闭</NButton>
      </div>
    </template>

    <!-- 用户选择器 -->
    <UserSelector
      ref="userSelectorRef"
      :limit="0"
      @confirm="onUserConfirm"
    />

    <!-- 部门选择器 -->
    <DeptSelectorModal
      v-model:visible="deptSelectorVisible"
      v-model="deptList"
      :multiple="true"
      @confirm="onDeptConfirm"
    />

    <!-- 角色选择器 -->
    <RoleSelectorModal
      v-model:visible="roleSelectorVisible"
      v-model="roleList"
      :multiple="true"
      @confirm="onRoleConfirm"
    />
  </NModal>
</template>

<style scoped>
.authority-set-modal {
  user-select: none;
}

.authority-wrapper {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 400px;
}

.authority-section {
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  overflow: hidden;
}

.section-header {
  background: var(--n-color);
  padding: 12px 16px;
  border-bottom: 1px solid var(--n-border-color);
}

.section-title {
  font-weight: 500;
  font-size: 14px;
  color: var(--n-text-color-1);
}

.section-content {
  padding: 16px;
  min-height: 100px;
  max-height: 150px;
  overflow-y: auto;
}

.tag-container {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.section-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--n-border-color);
  background: var(--n-color);
}

.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
