<script setup lang="ts">
/**
 * 综合权限设置组件
 * 支持用户、部门、角色的选择
 * 对应j前端 AuthoritySet.vue
 */
import { computed, nextTick, onMounted, ref, shallowRef, watch } from 'vue';
import { h } from 'vue';
import { NButton, NCard, NGrid, NGridItem, NModal, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import { request } from '@/service/request';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import RoleSelectorModal from '@/components/RoleSelectorModal.vue';
import type { DeptItem as ModalDeptItem } from '@/components/DeptSelectorModal.vue';
import type { RoleItem as ModalRoleItem } from '@/components/RoleSelectorModal.vue';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  show: false,
  data: () => ({}),
  formData: () => ({}),
  authorityObj: () => ({ userList: [], deptList: [], roleList: [] }),
  zIndex: 4000
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'close', userList: AuthorityItem[], deptList: AuthorityItem[], roleList: AuthorityItem[]): void;
}>();

defineOptions({ name: 'AuthoritySetModal' });

interface AuthorityItem {
  id: number | string;
  name: string;
}

interface Props {
  visible?: boolean;
  show?: boolean;
  data?: any;
  formData?: any;
  authorityObj?: {
    userList?: AuthorityItem[];
    deptList?: AuthorityItem[];
    roleList?: AuthorityItem[];
  };
  zIndex?: number;
}

const modalVisible = computed({
  get: () => props.visible || props.show || false,
  set: (val: boolean) => emit('update:visible', val)
});

const modalData = computed(() => props.data || props.formData || props.authorityObj || {});

const message = useMessage();

// 用户列表
const userList = ref<AuthorityItem[]>([]);
// 部门列表
const deptList = ref<AuthorityItem[]>([]);
// 角色列表
const roleList = ref<AuthorityItem[]>([]);

// 选择器引用
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorVisible = ref(false);
const roleSelectorVisible = ref(false);

const loading = ref(false);

function openUserSelector() {
  userSelectorRef.value?.show(userList.value);
}

function openDeptSelector() {
  deptSelectorVisible.value = true;
}

function openRoleSelector() {
  roleSelectorVisible.value = true;
}

function handleUserSelect(users: any[]) {
  users.forEach(user => {
    if (!userList.value.find(u => u.id === user.id)) {
      userList.value.push({
        id: user.id,
        name: user.name || user.nickName || user.userName || user.label || ''
      });
    }
  });
}

function handleDeptSelect(depts: any[]) {
  depts.forEach(dept => {
    if (!deptList.value.find(d => d.id === dept.id)) {
      deptList.value.push({
        id: dept.id,
        name: dept.name || dept.label || ''
      });
    }
  });
}

function handleRoleSelect(roles: any[]) {
  roles.forEach(role => {
    if (!roleList.value.find(r => r.id === role.id)) {
      roleList.value.push({
        id: role.id,
        name: role.name || role.label || ''
      });
    }
  });
}

function removeUser(index: number) {
  userList.value.splice(index, 1);
}

function removeDept(index: number) {
  deptList.value.splice(index, 1);
}

function removeRole(index: number) {
  roleList.value.splice(index, 1);
}

function clearUsers() {
  userList.value = [];
}

function clearDepts() {
  deptList.value = [];
}

function clearRoles() {
  roleList.value = [];
}

function handleClose() {
  emit('close', userList.value, deptList.value, roleList.value);
  emit('update:visible', false);
}

function handleCancel() {
  emit('update:visible', false);
}

watch(
  () => [props.visible, props.show],
  ([newVisible, newShow]) => {
    if (newVisible || newShow) {
      const data = modalData.value;
      userList.value = data.userList ? [...data.userList] : [];
      deptList.value = data.deptList ? [...data.deptList] : [];
      roleList.value = data.roleList ? [...data.roleList] : [];
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="modalVisible"
    :z-index="props.zIndex"
    preset="card"
    title="修改权限"
    :style="{ width: '850px' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="authority-wrapper">
      <NGrid :cols="3" :x-gap="16" :y-gap="16">
        <!-- 用户选择 -->
        <NGridItem>
          <NCard title="授权范围（人员）" size="small" :bordered="true">
            <template #header-extra>
              <NSpace :size="8">
                <NButton size="tiny" @click="clearUsers">清空</NButton>
                <NButton size="tiny" type="primary" @click="openUserSelector">添加</NButton>
              </NSpace>
            </template>

            <div class="tag-container">
              <NSpin :show="loading" size="small">
                <div class="tag-list">
                  <NTag
                    v-for="(item, index) in userList"
                    :key="item.id"
                    type="info"
                    closable
                    @close="removeUser(index)"
                  >
                    {{ item.name }}
                  </NTag>
                  <span v-if="userList.length === 0" class="empty-text">暂无数据</span>
                </div>
              </NSpin>
            </div>
          </NCard>
        </NGridItem>

        <!-- 部门选择 -->
        <NGridItem>
          <NCard title="授权范围（部门）" size="small" :bordered="true">
            <template #header-extra>
              <NSpace :size="8">
                <NButton size="tiny" @click="clearDepts">清空</NButton>
                <NButton size="tiny" type="primary" @click="openDeptSelector">添加</NButton>
              </NSpace>
            </template>

            <div class="tag-container">
              <NSpin :show="loading" size="small">
                <div class="tag-list">
                  <NTag
                    v-for="(item, index) in deptList"
                    :key="item.id"
                    type="info"
                    closable
                    @close="removeDept(index)"
                  >
                    {{ item.name }}
                  </NTag>
                  <span v-if="deptList.length === 0" class="empty-text">暂无数据</span>
                </div>
              </NSpin>
            </div>
          </NCard>
        </NGridItem>

        <!-- 角色选择 -->
        <NGridItem>
          <NCard title="授权范围（角色）" size="small" :bordered="true">
            <template #header-extra>
              <NSpace :size="8">
                <NButton size="tiny" @click="clearRoles">清空</NButton>
                <NButton size="tiny" type="primary" @click="openRoleSelector">添加</NButton>
              </NSpace>
            </template>

            <div class="tag-container">
              <NSpin :show="loading" size="small">
                <div class="tag-list">
                  <NTag
                    v-for="(item, index) in roleList"
                    :key="item.id"
                    type="info"
                    closable
                    @close="removeRole(index)"
                  >
                    {{ item.name }}
                  </NTag>
                  <span v-if="roleList.length === 0" class="empty-text">暂无数据</span>
                </div>
              </NSpin>
            </div>
          </NCard>
        </NGridItem>
      </NGrid>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleClose">确定</NButton>
      </NSpace>
    </template>
  </NModal>

  <!-- 用户选择器 -->
  <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserSelect" />

  <!-- 部门选择器 -->
  <DeptSelectorModal
    v-model:visible="deptSelectorVisible"
    :model-value="deptList as unknown as ModalDeptItem[]"
    multiple
    @confirm="handleDeptSelect"
  />

  <!-- 角色选择器 -->
  <RoleSelectorModal
    v-model:visible="roleSelectorVisible"
    :model-value="roleList as unknown as ModalRoleItem[]"
    multiple
    @confirm="handleRoleSelect"
  />
</template>

<style scoped>
.authority-wrapper {
  padding: 8px;
}

.tag-container {
  min-height: 150px;
  max-height: 200px;
  overflow-y: auto;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.empty-text {
  color: #aaa;
  font-size: 12px;
  line-height: 24px;
}
</style>
