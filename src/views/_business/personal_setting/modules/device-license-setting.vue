<script setup lang="ts">
/**
 * 设备许可设置组件
 * 功能对齐j前端 EqLicense.vue
 * - PC端使用限制（角色、用户、部门）
 * - 桌面端使用限制（角色、用户、部门）
 * - 移动端使用限制（角色、用户、部门）
 * - 不设置为全员可使用
 */
import { onMounted, reactive, ref } from 'vue';
import { NAvatar, NButton, NCard, NIcon, NSelect, NSpin } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import { request } from '@/service/request';
import { $t } from '@/locales';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';

defineOptions({ name: 'DeviceLicenseSetting' });

// ========== 类型定义 ==========

interface UserItem {
  id: string | number;
  name?: string;
  userName?: string;
  photo?: string;
}

interface DeptItem {
  key: string | number;
  title: string;
}

interface DeviceUserRole {
  userList: UserItem[];
  deptList: DeptItem[];
  roleList: (string | number)[];
}

// ========== 状态定义 ==========

const loading = ref(false);

// 用户选择器类型
const userType = ref('');
// 部门选择器类型
const deptType = ref('');

// PC端使用限制配置
const pcUserRole = reactive<DeviceUserRole>({
  userList: [],
  deptList: [],
  roleList: []
});

// 桌面端使用限制配置
const zmUserRole = reactive<DeviceUserRole>({
  userList: [],
  deptList: [],
  roleList: []
});

// 移动端使用限制配置
const iphoneUserRole = reactive<DeviceUserRole>({
  userList: [],
  deptList: [],
  roleList: []
});

// 角色选项
// 【对齐旧tr EqLicense.vue: findList接口】
// 旧tr使用 /admin/api/role/findList 返回 {id, name} 结构
const roleOptions = ref<Array<{ id: string | number; name: string }>>([]);

// 用户选择器状态
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

// 部门选择器状态
const deptSelectorVisible = ref(false);
const deptSelectorRef = ref<InstanceType<typeof DeptSelectorModal> | null>(null);

// ========== 数据加载 ==========

/**
 * 获取角色列表
 */
// 【对齐旧tr EqLicense.vue: initOptions方法】
async function loadRoleOptions() {
  try {
    // 旧tr使用 findList -> /admin/api/role/findList
    const res = await request<{ data: Array<{ id: string | number; name: string }> }>({
      url: '/admin/api/role/findList',
      method: 'get'
    });
    if (res.code === 200 || res.code === 0) {
      // 旧tr直接使用 res.data
      roleOptions.value = res.data || [];
    }
  } catch (error) {
    console.error('获取角色列表失败:', error);
  }
}

/**
 * 获取初始配置
 */
// 20261002-改造：改用专用 KV 接口 /system/device-license/get（真实落库，避免 /admin/config/findData 空实现假成功）
async function loadConfig() {
  loading.value = true;
  try {
    const res = await request<{
      pcUserRole?: string;
      zmUserRole?: string;
      iphoneUserRole?: string;
    }>({
      url: '/system/device-license/get',
      method: 'get'
    });
    if (res.code === 200 || res.code === 0) {
      const data = res.data;
      if (data) {
        if (data.pcUserRole) {
          pcUserRole.userList = JSON.parse(data.pcUserRole).userList || [];
          pcUserRole.deptList = JSON.parse(data.pcUserRole).deptList || [];
          pcUserRole.roleList = JSON.parse(data.pcUserRole).roleList || [];
        }
        if (data.zmUserRole) {
          zmUserRole.userList = JSON.parse(data.zmUserRole).userList || [];
          zmUserRole.deptList = JSON.parse(data.zmUserRole).deptList || [];
          zmUserRole.roleList = JSON.parse(data.zmUserRole).roleList || [];
        }
        if (data.iphoneUserRole) {
          iphoneUserRole.userList = JSON.parse(data.iphoneUserRole).userList || [];
          iphoneUserRole.deptList = JSON.parse(data.iphoneUserRole).deptList || [];
          iphoneUserRole.roleList = JSON.parse(data.iphoneUserRole).roleList || [];
        }
      }
    }
  } catch (error) {
    console.error('获取设备许可配置失败:', error);
  } finally {
    loading.value = false;
  }
}

// ========== 用户选择器 ==========

/**
 * 打开用户选择器
 */
// 【对齐旧tr EqLicense.vue: changeUser方法】
function changeUser(data: UserItem[], type: 'pc' | 'zm' | 'phone') {
  userType.value = type;
  if (userSelectorRef.value) {
    userSelectorRef.value.show(data);
  }
}

/**
 * 用户选择器确认回调
 */
// 【对齐旧tr EqLicense.vue: selectusr方法】
function selectUser(users: UserItem[]) {
  let list: UserItem[] = [];
  if (users.length) {
    // 【对齐旧tr EqLicense.vue: 直接使用 item.id, item.name, item.photo】
    list = users.map(item => {
      return { id: item.id, name: item.name, photo: item.photo };
    });
  }
  switch (userType.value) {
    case 'pc':
      pcUserRole.userList = list;
      break;
    case 'zm':
      zmUserRole.userList = list;
      break;
    case 'phone':
      iphoneUserRole.userList = list;
      break;
    default:
      break;
  }
}

/**
 * 移除用户
 */
// 【对齐旧tr EqLicense.vue: 直接操作对应类型的userList】
function removeUser(type: 'pc' | 'zm' | 'phone', index: number) {
  switch (type) {
    case 'pc':
      pcUserRole.userList.splice(index, 1);
      break;
    case 'zm':
      zmUserRole.userList.splice(index, 1);
      break;
    case 'phone':
      iphoneUserRole.userList.splice(index, 1);
      break;
    default:
      break;
  }
}

// ========== 部门选择器 ==========

/**
 * 打开部门选择器
 */
// 【对齐旧tr EqLicense.vue: changeDept方法】
function changeDept(data: DeptItem[], type: 'pc' | 'zm' | 'phone') {
  deptType.value = type;
  if (deptSelectorRef.value) {
    deptSelectorRef.value.show(data);
  }
}

/**
 * 部门选择器确认回调
 */
// 【对齐旧tr EqLicense.vue: selectDept方法】
function selectDept(depts: DeptItem[]) {
  let list: DeptItem[] = [];
  if (depts.length) {
    // 【对齐旧tr EqLicense.vue: 直接使用 item.key, item.title】
    list = depts.map(item => {
      return { key: item.key, title: item.title };
    });
  }
  switch (deptType.value) {
    case 'pc':
      pcUserRole.deptList = list;
      break;
    case 'zm':
      zmUserRole.deptList = list;
      break;
    case 'phone':
      iphoneUserRole.deptList = list;
      break;
    default:
      break;
  }
}

/**
 * 移除部门
 */
// 【对齐旧tr EqLicense.vue: 直接操作对应类型的deptList】
function removeDept(type: 'pc' | 'zm' | 'phone', index: number) {
  switch (type) {
    case 'pc':
      pcUserRole.deptList.splice(index, 1);
      break;
    case 'zm':
      zmUserRole.deptList.splice(index, 1);
      break;
    case 'phone':
      iphoneUserRole.deptList.splice(index, 1);
      break;
    default:
      break;
  }
}

// ========== 提交保存 ==========

/**
 * 保存配置
 */
// 【对齐旧tr EqLicense.vue: onSumbit方法】
async function onSubmit(type: 'pc' | 'zm' | 'phone') {
  loading.value = true;
  try {
    let params: Record<string, string> = new Object();

    switch (type) {
      case 'pc':
        params = { pcUserRole: JSON.stringify(pcUserRole) };
        break;
      case 'zm':
        params = { zmUserRole: JSON.stringify(zmUserRole) };
        break;
      case 'phone':
        params = { iphoneUserRole: JSON.stringify(iphoneUserRole) };
        break;
      default:
        break;
    }

    // 20261002-改造：改用专用 KV 接口 /system/device-license/save（真实落库，
    // 原 /config/updateInfo 固定 id=1 更新 sys_configuration，会静默丢弃 pc_user_role 等字段造成假成功）
    const res = await request({
      url: '/system/device-license/save',
      method: 'post',
      data: params
    });

    if (res.code === 200 || res.code === 0) {
      window.$message?.success('保存成功');
    } else {
      window.$message?.error(res.message || '保存失败');
    }
  } catch (error) {
    console.error('保存失败:', error);
    window.$message?.error('保存失败');
  } finally {
    loading.value = false;
  }
}

// ========== 头像加载失败 ==========

function onAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  if (img) {
    img.style.display = 'none';
  }
}

// ========== 初始化 ==========

onMounted(async () => {
  await Promise.all([loadRoleOptions(), loadConfig()]);
});
</script>

<template>
  <NSpin :show="loading">
    <!-- PC端使用限制 -->
    <NCard :title="$t('page.personalSetting.device.text1')" :bordered="false" size="small" class="mb-16px">
      <template #header-extra>
        <NButton type="primary" @click="onSubmit('pc')">{{ $t('page.personalSetting.device.text2') }}</NButton>
      </template>
      <div class="license-box">
        <div class="license-section">
          <div class="section-title">
            <b>限制PC端使用</b>
            <small>（不设置为全员可使用）</small>
          </div>

          <!-- 生效角色 -->
          <div class="license-row">
            <div class="license-label">生效角色：</div>
            <div class="license-content">
              <NSelect
                v-model:value="pcUserRole.roleList"
                multiple
                :options="roleOptions.map(r => ({ label: r.name, value: r.id }))"
                placeholder="请选择"
                style="min-width: 710px"
              />
            </div>
          </div>

          <!-- 生效用户 -->
          <div class="license-row">
            <div class="license-label">生效用户：</div>
            <div class="license-content">
              <div class="user-list">
                <div v-for="(user, idx) in pcUserRole.userList" :key="user.id" class="user-item">
                  <NAvatar :src="user.photo ? '/api' + user.photo : undefined" :size="38" round @error="onAvatarError">
                    {{ (user.name || user.userName || 'U').charAt(0) }}
                  </NAvatar>
                  <span class="user-name">{{ user.name ? user.name : user.userName }}</span>
                </div>
                <div
                  class="user-list-add"
                  role="button"
                  tabindex="0"
                  @click="changeUser(pcUserRole.userList, 'pc')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </div>
              </div>
            </div>
          </div>

          <!-- 生效部门 -->
          <div class="license-row">
            <div class="license-label">生效部门：</div>
            <div class="license-content">
              <div class="dept-list">
                <div v-for="(dept, idx) in pcUserRole.deptList" :key="idx" class="dept-item">
                  {{ dept.title }}
                  <span v-if="idx + 1 < pcUserRole.deptList.length" style="margin-right: 4px">，</span>
                </div>
                <div
                  class="dept-list-add"
                  role="button"
                  tabindex="0"
                  @click="changeDept(pcUserRole.deptList, 'pc')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 桌面端使用限制 -->
    <NCard title="桌面端使用限制" :bordered="false" size="small" class="mb-16px">
      <template #header-extra>
        <NButton type="primary" @click="onSubmit('zm')">保存</NButton>
      </template>
      <div class="license-box">
        <div class="license-section">
          <div class="section-title">
            <b>限制桌面端使用</b>
            <small>（不设置为全员可使用）</small>
          </div>

          <!-- 生效角色 -->
          <div class="license-row">
            <div class="license-label">生效角色：</div>
            <div class="license-content">
              <NSelect
                v-model:value="zmUserRole.roleList"
                multiple
                :options="roleOptions.map(r => ({ label: r.name, value: r.id }))"
                placeholder="请选择"
                style="min-width: 710px"
              />
            </div>
          </div>

          <!-- 生效用户 -->
          <div class="license-row">
            <div class="license-label">生效用户：</div>
            <div class="license-content">
              <div class="user-list">
                <div v-for="(user, idx) in zmUserRole.userList" :key="user.id" class="user-item">
                  <NAvatar :src="user.photo ? '/api' + user.photo : undefined" :size="38" round @error="onAvatarError">
                    {{ (user.name || user.userName || 'U').charAt(0) }}
                  </NAvatar>
                  <span class="user-name">{{ user.name ? user.name : user.userName }}</span>
                </div>
                <div
                  class="user-list-add"
                  role="button"
                  tabindex="0"
                  @click="changeUser(zmUserRole.userList, 'zm')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </div>
              </div>
            </div>
          </div>

          <!-- 生效部门 -->
          <div class="license-row">
            <div class="license-label">生效部门：</div>
            <div class="license-content">
              <div class="dept-list">
                <div v-for="(dept, idx) in zmUserRole.deptList" :key="idx" class="dept-item">
                  {{ dept.title }}
                  <span v-if="idx + 1 < zmUserRole.deptList.length" style="margin-right: 4px">，</span>
                </div>
                <div
                  class="dept-list-add"
                  role="button"
                  tabindex="0"
                  @click="changeDept(zmUserRole.deptList, 'zm')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 移动端使用限制 -->
    <NCard title="移动端使用限制" :bordered="false" size="small">
      <template #header-extra>
        <NButton type="primary" @click="onSubmit('phone')">保存</NButton>
      </template>
      <div class="license-box">
        <div class="license-section">
          <div class="section-title">
            <b>限制移动端使用</b>
            <small>（不设置为全员可使用）</small>
          </div>

          <!-- 生效角色 -->
          <div class="license-row">
            <div class="license-label">生效角色：</div>
            <div class="license-content">
              <NSelect
                v-model:value="iphoneUserRole.roleList"
                multiple
                :options="roleOptions.map(r => ({ label: r.name, value: r.id }))"
                placeholder="请选择"
                style="min-width: 710px"
              />
            </div>
          </div>

          <!-- 生效用户 -->
          <div class="license-row">
            <div class="license-label">生效用户：</div>
            <div class="license-content">
              <div class="user-list">
                <div v-for="(user, idx) in iphoneUserRole.userList" :key="user.id" class="user-item">
                  <NAvatar :src="user.photo ? '/api' + user.photo : undefined" :size="38" round @error="onAvatarError">
                    {{ (user.name || user.userName || 'U').charAt(0) }}
                  </NAvatar>
                  <span class="user-name">{{ user.name ? user.name : user.userName }}</span>
                </div>
                <div
                  class="user-list-add"
                  role="button"
                  tabindex="0"
                  @click="changeUser(iphoneUserRole.userList, 'phone')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </div>
              </div>
            </div>
          </div>

          <!-- 生效部门 -->
          <div class="license-row">
            <div class="license-label">生效部门：</div>
            <div class="license-content">
              <div class="dept-list">
                <div v-for="(dept, idx) in iphoneUserRole.deptList" :key="idx" class="dept-item">
                  {{ dept.title }}
                  <span v-if="idx + 1 < iphoneUserRole.deptList.length" style="margin-right: 4px">，</span>
                </div>
                <div
                  class="dept-list-add"
                  role="button"
                  tabindex="0"
                  @click="changeDept(iphoneUserRole.deptList, 'phone')"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <NIcon aria-hidden="true"><AddOutline /></NIcon>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 用户选择器弹窗 -->
    <UserSelector ref="userSelectorRef" :limit="0" @confirm="selectUser" />

    <!-- 部门选择器弹窗 -->
    <DeptSelectorModal ref="deptSelectorRef" v-model:show="deptSelectorVisible" @confirm="selectDept" />
  </NSpin>
</template>

<style scoped>
.mb-16px {
  margin-bottom: 16px;
}

.license-box {
  display: flex;
  align-items: center;
}

.license-section {
  border: 1px dashed #cccccc;
  background: #f8fcff;
  padding: 20px 15px;
  margin-right: 15px;
  width: 828px;
}

.section-title {
  margin-bottom: 16px;
}

.section-title b {
  color: #000000d9;
}

.section-title small {
  font-weight: normal;
  color: var(--text-3);
  margin-left: 8px;
}

.license-row {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
}

.license-label {
  color: #000000d9;
  white-space: nowrap;
  min-width: 80px;
}

.license-content {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.user-list {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.user-item {
  text-align: center;
}

.user-name {
  display: block;
  max-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 4px;
  font-size: 12px;
}

.user-list-add {
  margin-left: 10px;
  cursor: pointer;
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.user-list-add:hover {
  color: rgb(var(--primary-color));
}

.dept-list {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.dept-item {
  color: #000000d9;
}

.dept-list-add {
  margin-left: 10px;
  cursor: pointer;
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dept-list-add:hover {
  color: rgb(var(--primary-color));
}
</style>
