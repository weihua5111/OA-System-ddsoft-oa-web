<script setup lang="ts">
/**
 * AuthoritySet - 权限设置组件
 * @description 用于看板统计的权限设置
 * 【对齐旧tr 旧tr/src/views/businessPortfolio/AuthoritySet.vue 100%】
 * 水平布局，三个框并排显示
 */
import { ref, watch } from 'vue';
import { NButton, NDrawer, NEmpty, NSpin, NTag } from 'naive-ui';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelector from '@/views/design/components/DepartmentSelector/index.vue';
import RoleSelector from '@/views/design/components/RoleSelector/index.vue';

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  authorityObj: () => ({
    userList: [],
    deptList: [],
    roleList: []
  })
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'close', args: any[]): void;
}>();

defineOptions({ name: 'AuthoritySet' });

interface UserItem {
  id: number | string;
  name: string;
  loginName?: string;
  loginame?: string;
  photo?: string;
}

interface DeptItem {
  id: number | string;
  key?: number | string;
  name?: string;
  title?: string;
}

interface RoleItem {
  id: number | string;
  cloumId?: number | string;
  name?: string;
  roleName?: string;
}

interface Props {
  visible: boolean;
  authorityObj?: {
    userList?: UserItem[];
    deptList?: DeptItem[];
    roleList?: RoleItem[];
  };
}

// 【对齐旧tr: data()】
const userList = ref<UserItem[]>([]);
const deptList = ref<DeptItem[]>([]);
const roleList = ref<RoleItem[]>([]);
const loading = ref(false);

// Refs
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorRef = ref<InstanceType<typeof DeptSelector> | null>(null);
const roleSelectorRef = ref<InstanceType<typeof RoleSelector> | null>(null);

// 【对齐旧tr: watch authorityObj】
watch(
  () => props.authorityObj,
  data => {
    if (data) {
      // 【对齐旧tr: this.userList = this.authorityObj.userList】
      userList.value = data.userList || [];
      deptList.value = data.deptList || [];
      roleList.value = data.roleList || [];
    }
  },
  { immediate: true, deep: true }
);

// 【对齐旧tr: watch authorityShowFlag】
watch(
  () => props.visible,
  data => {
    if (data) {
      // 打开时重新加载数据
      if (props.authorityObj) {
        userList.value = props.authorityObj.userList || [];
        deptList.value = props.authorityObj.deptList || [];
        roleList.value = props.authorityObj.roleList || [];
      }
    }
  }
);

// 【对齐旧tr: handleHideAuthority - 关闭抽屉】
function handleHideAuthority() {
  emit('update:visible', false);
  // 2026-10-16 审计 N11：原先 emit 了 3 个独立实参，但本文件的 emits 声明是单个数组，
  // 消费方 kanban.vue 的 close(data) 也按 data[0]/data[1]/data[2] 取值，
  // 于是 data 实际是 userList，被当成数组下标取出了 userList[0]/[1]/[2] 三个"用户"，
  // 分别写进 userList / deptList / roleList —— 选一个人就把三类权限全写错，
  // 只选部门/角色时 userList 为空还会把已选的用户清掉。统一按声明传单个数组。
  emit('close', [userList.value, deptList.value, roleList.value]);
}

// 人员操作
// 【对齐旧tr: handleUserCLearClick - 清空人员】
function handleUserClearClick() {
  userList.value = [];
}

// 【对齐旧tr: handleUserAddClick - 添加人员】
function handleUserAddClick() {
  userSelectorRef.value?.show(userList.value.map(u => ({ id: u.id, name: u.name })));
}

// 【对齐旧tr: closeUserTag - 删除人员】
function closeUserTag(e: UserItem) {
  const index = userList.value.indexOf(e);
  if (index > -1) {
    userList.value.splice(index, 1);
  }
}

// 【对齐旧tr: handleAuthorityUsers - 确认人员】
function handleAuthorityUsers(e: any[]) {
  userList.value = [];
  if (Array.isArray(e)) {
    e.forEach((item: any) => {
      userList.value.push({
        id: item.id,
        name: item.name,
        loginName: item.loginame || item.loginName,
        photo: item.photo
      });
    });
  }
}

// 部门操作
// 【对齐旧tr: handleDeptAddClick - 添加部门】
function handleDeptAddClick() {
  // DepartmentSelector.show 入参为其内部 DeptItem[]（id/name），回显时按该契约映射
  deptSelectorRef.value?.show(deptList.value.map(d => ({ id: d.key || d.id, name: d.title || d.name || '' })));
}

// 【对齐旧tr: handleDeptCLearClick - 清空部门】
function handleDeptClearClick() {
  deptList.value = [];
}

// 【对齐旧tr: closeDeptTag - 删除部门】
function closeDeptTag(e: DeptItem) {
  const index = deptList.value.indexOf(e);
  if (index > -1) {
    deptList.value.splice(index, 1);
  }
}

// 【对齐旧tr: setSelectDept - 确认部门】
// DepartmentSelector confirm 回传 DeptItem[]（id/name），按真实契约去重写回
function setSelectDept(data: Array<{ id: number | string; name: string }>) {
  if (!Array.isArray(data)) return;

  // 【对齐旧tr: 避免重复添加】
  const deptIds: Array<number | string | undefined> = [];
  deptList.value.forEach((e: DeptItem) => {
    deptIds.push(e.id || e.key);
  });

  data.forEach(e => {
    if (!deptIds.includes(e.id)) {
      deptList.value.push({ id: e.id, name: e.name, title: e.name });
    }
  });
}

// 角色操作
// 【对齐旧tr: handleRoleAddClick - 添加角色】
// RoleSelector 为单选组件，仅暴露 show(preSelectedRole?)，按真实契约回显首个已选角色
function handleRoleAddClick() {
  const first = roleList.value[0];
  if (!first) {
    roleSelectorRef.value?.show(undefined);
    return;
  }
  // RoleItem.id 为必填，旧数据可能缺 id/cloumId，缺省时按未选中回显
  const roleId = first.id || first.cloumId;
  roleSelectorRef.value?.show(
    roleId !== undefined && roleId !== null ? { id: roleId, name: first.roleName || first.name || '' } : undefined
  );
}

// 【对齐旧tr: handleRoleCLearClick - 清空角色】
function handleRoleClearClick() {
  roleList.value = [];
}

// 【对齐旧tr: closeRoleTag - 删除角色】
function closeRoleTag(e: RoleItem) {
  const index = roleList.value.indexOf(e);
  if (index > -1) {
    roleList.value.splice(index, 1);
  }
}

// 【对齐旧tr: selectRole - 确认角色】
// RoleSelector confirm 回传单个 RoleItem（单选），按真实契约追加并去重
function selectRole(data: { id: number | string; name: string }) {
  if (!data) return;

  const roleIds: Array<number | string | undefined> = [];
  roleList.value.forEach((e: RoleItem) => {
    roleIds.push(e.id || e.cloumId);
  });

  if (!roleIds.includes(data.id)) {
    roleList.value.push({ id: data.id, name: data.name });
  }
}

// 布局相关
// 【对齐旧tr: mainBoxWidth - 固定宽度235px】
const mainBoxWidth = '235px';
</script>

<template>
  <!-- 【对齐旧tr: a-drawer class="authordrawer" title="修改权限"】 -->
  <NDrawer
    class="authordrawer"
    title="修改权限"
    placement="right"
    :show="visible"
    :width="750"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="authoritywrapper">
      <!-- 【对齐旧tr: header - 水平布局】 -->
      <div class="header">
        <!-- 人员授权框 -->
        <div class="mainbox" :style="{ width: mainBoxWidth }">
          <div class="title title1">
            <span class="textbox">授权范围（人员）</span>
          </div>
          <div class="spancontainer spancontainer1">
            <NSpin :show="loading" class="spin">
              <div v-if="!loading && userList.length > 0" class="spanjar">
                <NTag
                  v-for="item in userList"
                  :key="item.id"
                  type="info"
                  closable
                  class="usertag"
                  @close="closeUserTag(item)"
                >
                  {{ item.name }}
                </NTag>
              </div>
              <NEmpty v-else-if="!loading" description="尚未选择人员" size="small" />
            </NSpin>
          </div>
          <div class="buttoncontainer buttoncontainer1">
            <NButton size="small" @click="handleUserClearClick">清空</NButton>
            <NButton size="small" type="primary" @click="handleUserAddClick">添加</NButton>
          </div>
        </div>

        <!-- 部门授权框 -->
        <div class="mainbox" :style="{ width: mainBoxWidth }">
          <div class="title">
            <span class="textbox">授权范围（部门）</span>
          </div>
          <div class="spancontainer">
            <NSpin :show="loading" class="spin">
              <div v-if="!loading && deptList.length > 0" class="spanjar">
                <NTag
                  v-for="item in deptList"
                  :key="item.id || item.key"
                  type="info"
                  closable
                  class="usertag"
                  @close="closeDeptTag(item)"
                >
                  {{ item.name || item.title }}
                </NTag>
              </div>
              <NEmpty v-else-if="!loading" description="尚未选择部门" size="small" />
            </NSpin>
          </div>
          <div class="buttoncontainer">
            <NButton size="small" @click="handleDeptClearClick">清空</NButton>
            <NButton size="small" type="primary" @click="handleDeptAddClick">添加</NButton>
          </div>
        </div>

        <!-- 角色授权框 -->
        <div class="mainbox" :style="{ width: mainBoxWidth }">
          <div class="title">
            <span class="textbox">授权范围（角色）</span>
          </div>
          <div class="spancontainer">
            <NSpin :show="loading" class="spin">
              <div v-if="!loading && roleList.length > 0" class="spanjar">
                <NTag
                  v-for="item in roleList"
                  :key="item.id || item.cloumId"
                  type="info"
                  closable
                  class="usertag"
                  @close="closeRoleTag(item)"
                >
                  {{ item.name || item.roleName }}
                </NTag>
              </div>
              <NEmpty v-else-if="!loading" description="尚未选择角色" size="small" />
            </NSpin>
          </div>
          <div class="buttoncontainer">
            <NButton size="small" @click="handleRoleClearClick">清空</NButton>
            <NButton size="small" type="primary" @click="handleRoleAddClick">添加</NButton>
          </div>
        </div>
      </div>

      <!-- 选择器组件 -->
      <!-- 【对齐旧tr: user-selector ref="userSelectorModal" @ok="handleAuthorityUsers"】 -->
      <UserSelector ref="userSelectorRef" :multiple="true" @confirm="handleAuthorityUsers" />

      <!-- 【对齐旧tr: dept-selector ref="deptSelector" @ok="setSelectDept"】 -->
      <DeptSelector ref="deptSelectorRef" :multiple="true" @confirm="setSelectDept" />

      <!-- 【对齐旧tr: roleSelector ref="roleSelector" @ok="selectRole"】 -->
      <RoleSelector ref="roleSelectorRef" :multiple="true" @confirm="selectRole" />
    </div>
  </NDrawer>
</template>

<style scoped lang="less">
/* 【对齐旧tr: 滚动条样式】 */
.spanjar::-webkit-scrollbar {
  width: 4px;
}

.spanjar::-webkit-scrollbar-thumb {
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.2);
}

.spanjar::-webkit-scrollbar-track {
  border-radius: 0;
  background: rgba(0, 0, 0, 0.1);
}

/* 【对齐旧tr: authoritywrapper - 垂直布局】 */
.authoritywrapper {
  height: calc(100vh - 152px);
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  margin-top: 10px;
}

/* 【对齐旧tr: 标签样式】 */
.usertag {
  position: relative;
  padding-right: 14px;
  margin-right: 5px;
  margin-top: 2px;
  margin-bottom: 2px;
}

:deep(.usertag .n-tag__close) {
  color: rgb(var(--primary-color));
  position: absolute;
  right: 2px;
  top: 4px;
}

/* 【对齐旧tr: header - 水平布局】 */
.header {
  flex-grow: 1;
  display: flex;
  flex-direction: row;
  border-radius: 6px 6px 0 0;
  border: 1px solid rgba(235, 235, 235, 1);
}

/* 【对齐旧tr: mainbox - 垂直布局】 */
.mainbox {
  display: flex;
  flex-direction: column;
}

/* 【对齐旧tr: title - 标题栏】 */
.title {
  display: flex;
  justify-content: space-around;
  align-items: center;
  font-size: 14px;
  height: 36px;
  color: var(--text-1);
  font-weight: 400;
  border-left: 1px solid rgba(235, 235, 235, 1);
  border-bottom: 1px solid rgba(235, 235, 235, 1);
  text-align: center;
  background: rgba(246, 246, 246, 1);
}

.title1 {
  border-left: none;
}

/* 【对齐旧tr: spancontainer - 内容区】 */
.spancontainer {
  flex-grow: 1;
  border-left: 1px solid rgba(235, 235, 235, 1);
  border-bottom: 1px solid rgba(235, 235, 235, 1);
  padding: 4px 0 4px 10px;

  .spanjar {
    overflow: auto;
    height: calc(100vh - 455px);
  }
}

.spancontainer1 {
  border-left: none;
}

/* 【对齐旧tr: buttoncontainer - 按钮区】 */
.buttoncontainer {
  height: 75px;
  flex-shrink: 0;
  display: flex;
  flex-direction: row;
  justify-content: space-around;
  align-items: center;
  border-left: 1px solid rgba(235, 235, 235, 1);
  padding: 0 20px;
}

.buttoncontainer1 {
  border-left: none;
}

/* 【对齐旧tr: spin - 加载样式】 */
.spin {
  height: 100%;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-around;
}
</style>
