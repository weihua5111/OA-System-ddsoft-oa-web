<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import { batchOperation, getFileInfo, operation } from '@/service/api/filemanager';
import { fetchGetAllRoleList as fetchRoles } from '@/service/api/system/role';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import type { DeptItem } from '@/components/DeptSelectorModal.vue';
import { $t } from '@/locales';

/** 授权对象统一的本地结构（id 兼容字符串雪花 ID） */
type AuthTarget = { id: string | number; name: string };

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

// 20260604-100%对齐：权限设置弹窗组件（8个Tab页）

// Tab页定义
const tabList = computed(() => [
  { label: $t('filemanager.auth.accessPermission'), permission: 1 },
  { label: $t('filemanager.auth.downloadPermission'), permission: 2 },
  { label: $t('filemanager.auth.editPermission'), permission: 3 },
  { label: $t('filemanager.auth.deletePermission'), permission: 4 },
  { label: $t('filemanager.auth.createPermission'), permission: 5 },
  { label: $t('filemanager.auth.ownerPermission'), permission: 6 },
  { label: $t('filemanager.auth.batchSetting'), permission: 0 },
  { label: $t('filemanager.auth.filterView'), permission: 0 }
]);

// 批量设置列表（仅存权限类型与开关，名称在渲染时按当前语言派生）
const batchList = reactive([
  { config: true, type: 1 },
  { config: true, type: 2 },
  { config: true, type: 3 },
  { config: true, type: 4 },
  { config: true, type: 5 },
  { config: false, type: 6 }
]);

// 权限类型 → 当前语言的名称
const batchPermissionName = (type: number) => {
  const names: Record<number, string> = {
    1: $t('filemanager.auth.accessPermission'),
    2: $t('filemanager.auth.downloadPermission'),
    3: $t('filemanager.auth.editPermission'),
    4: $t('filemanager.auth.deletePermission'),
    5: $t('filemanager.auth.createPermission'),
    6: $t('filemanager.auth.owner')
  };
  return names[type] || '';
};

// 授权对象类型索引
const AUTH_TYPE_USER = 0; // 用户
const AUTH_TYPE_ROLE = 1; // 角色
const AUTH_TYPE_DEPT = 2; // 部门
const AUTH_TYPE_USER_GRADE = 3; // 用户级别
const AUTH_TYPE_COMPANY_GRADE = 4; // 公司级别
const AUTH_TYPE_DEPT_GRADE = 5; // 部门级别

// Props定义
interface Props {
  visible: boolean;
  fileId: number | null;
  fileName?: string;
  fileHref?: string; // 20260604-100%对齐：添加fileHref用于API调用
}

// 对话框可见性
const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

// 当前激活的Tab
const activeTab = ref(0);
// 加载状态
const loading = ref(false);
const submitLoading = ref(false);

// 实名认证开关
const isRealName = ref(false);
// 认证开关
const isAuthentication = ref(false);

// 权限列表：6种授权对象
// [[用户列表], [角色列表], [部门列表], [用户级别列表], [公司级别列表], [部门级别列表]]
const authList = reactive<Array<Array<{ id: string | number; name: string }>>>([[], [], [], [], [], []]);

// 用户选择器
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const selectedUsers = ref<AuthTarget[]>([]);

// 部门选择器
const deptSelectorVisible = ref(false);
const selectedDepts = ref<AuthTarget[]>([]);
/** DeptSelectorModal 的 model-value 需要完整 DeptItem（含 key/title），仅在绑定边界映射 */
const selectedDeptModel = computed<DeptItem[]>(() =>
  selectedDepts.value.map(d => ({ id: d.id, key: d.id, name: d.name, title: d.name }))
);

// 角色选择器
const roleSelectorVisible = ref(false);
const roleOptions = ref<Array<{ roleId: number | string; roleName: string }>>([]);
const selectedRoleIds = ref<string[]>([]);

// 级别选择器
const levelSelectorVisible = ref(false);
const levelSelectorTitle = ref('');
const currentLevelType = ref(0);
const selectedLevel = ref<number | null>(null);

// 获取当前Tab对应的权限类型（1-6）
const currentPermission = computed(() => tabList.value[activeTab.value]?.permission ?? 0);

// 监听对话框打开
watch(
  () => props.visible,
  val => {
    if (val) {
      loadAuthData();
    }
  }
);

// 加载权限数据
async function loadAuthData() {
  loading.value = true;
  try {
    // 20260604-100%对齐：使用旧系统API路径和参数结构
    // 使用fileHref作为fileName参数
    const fileName = props.fileHref || props.fileName || '';

    // Tab7(批量设置)和Tab8(筛选查看)不需要加载权限数据
    if (activeTab.value === 6 || activeTab.value === 7) {
      loading.value = false;
      return;
    }

    const res = await getFileInfo({
      fileName,
      permission: currentPermission.value
    });

    const data = res.data || [];

    // 清空当前列表
    authList.splice(0, authList.length, [], [], [], [], [], []);

    // 20260604-100%对齐：解析旧系统返回结构
    // [{ type: 'user', data: [...] }, { type: 'role', data: [...] }, ...]
    const userData = data.find((item: any) => item.type === 'user');
    if (userData && userData.data) {
      authList[0] = userData.data.map((item: any) => ({ id: item.id, name: item.name }));
    }

    const roleData = data.find((item: any) => item.type === 'role');
    if (roleData && roleData.data) {
      authList[1] = roleData.data.map((item: any) => ({ id: item.id, name: item.name }));
    }

    const deptData = data.find((item: any) => item.type === 'dept');
    if (deptData && deptData.data) {
      authList[2] = deptData.data.map((item: any) => ({ id: item.id, name: item.name }));
    }

    const userGradeData = data.find((item: any) => item.type === 'userGrade');
    if (userGradeData && userGradeData.data) {
      authList[3] = userGradeData.data.map((item: any) => ({ id: item.id, name: item.name }));
    }

    const companyGradeData = data.find((item: any) => item.type === 'companyGrade');
    if (companyGradeData && companyGradeData.data) {
      authList[4] = companyGradeData.data.map((item: any) => ({ id: item.id, name: item.name }));
    }

    const deptGradeData = data.find((item: any) => item.type === 'deptGrade');
    if (deptGradeData && deptGradeData.data) {
      authList[5] = deptGradeData.data.map((item: any) => ({ id: item.id, name: item.name }));
    }
  } catch (error: any) {
    message.error(error.message || $t('filemanager.auth.loadFailed'));
  } finally {
    loading.value = false;
  }
}

// Tab切换
function handleTabChange(index: number) {
  activeTab.value = index;
  // 20260604-100%对齐：切换Tab时重新加载对应权限数据
  if (index < 6) {
    loadAuthData();
  }
}

// 添加用户
function handleAddUser() {
  selectedUsers.value = [...authList[0]];
  userSelectorRef.value?.show(selectedUsers.value);
}

// 用户选择确认（UserSelector emit 的 UserItem 结构兼容 AuthTarget）
function handleUserSelected(users: AuthTarget[]) {
  authList[0] = [...users];
}

// 添加角色
async function handleAddRole() {
  try {
    const res = await fetchRoles();
    // RoleInfo 的 roleId/roleName 为可选，本页下拉按必填结构使用，边界断言保持运行时原样
    roleOptions.value = (res.data || []) as Array<{ roleId: number | string; roleName: string }>;
    selectedRoleIds.value = authList[1].map(item => String(item.id));
    roleSelectorVisible.value = true;
  } catch (error) {
    message.error($t('filemanager.auth.loadRolesFailed'));
  }
}

// 角色选择确认
function handleRoleConfirm() {
  const selectedRoles = roleOptions.value
    .filter(r => selectedRoleIds.value.includes(String(r.roleId)))
    .map(r => ({ id: r.roleId, name: r.roleName }));
  authList[1] = selectedRoles;
  roleSelectorVisible.value = false;
}

// 添加部门
function handleAddDept() {
  selectedDepts.value = [...authList[2]];
  deptSelectorVisible.value = true;
}

// 部门选择确认（DeptSelectorModal 回传 DeptItem[]，直接透传同一数组引用，仅做类型收敛）
function handleDeptSelected(depts: DeptItem[]) {
  authList[2] = depts as unknown as AuthTarget[];
  deptSelectorVisible.value = false;
}

// 添加级别
function handleAddLevel(type: number) {
  currentLevelType.value = type;
  levelSelectorTitle.value =
    type === AUTH_TYPE_USER_GRADE
      ? $t('filemanager.auth.selectUserGrade')
      : type === AUTH_TYPE_COMPANY_GRADE
        ? $t('filemanager.auth.selectCompanyGrade')
        : $t('filemanager.auth.selectDeptGrade');
  selectedLevel.value = null;
  levelSelectorVisible.value = true;
}

// 级别选择确认
function handleLevelConfirm() {
  if (selectedLevel.value === null) {
    message.warning($t('filemanager.auth.enterLevelValue'));
    return;
  }
  const levelName = $t('filemanager.auth.gradeName', { n: selectedLevel.value });
  // 检查是否已存在
  const existing = authList[currentLevelType.value].find(item => String(item.id) === String(selectedLevel.value));
  if (!existing) {
    authList[currentLevelType.value].push({
      id: String(selectedLevel.value),
      name: levelName
    });
  }
  levelSelectorVisible.value = false;
}

// 移除标签
function handleRemoveTag(item: { id: string | number; name: string }, type: number) {
  const index = authList[type].findIndex(i => String(i.id) === String(item.id));
  if (index > -1) {
    authList[type].splice(index, 1);
  }
}

// 清空指定类型的授权
function handleClearAuth(type: number) {
  authList[type] = [];
}

// 20260604-100%对齐：确认授权（使用旧系统API结构）
async function handleConfirm() {
  // 20261104-chenweihua：请求层的防重提交已整体删除（本模块写接口参数在 query 上、请求体恒为空，误伤严重），
  // 防重下沉到点击这一层：submitLoading 在途时忽略重复点击。Tab7 的批量授权提交只从本入口进来，一并覆盖；
  // submitLoading 在 finally 复位，接口失败不会把「确定」按钮永久卡在 loading。
  if (submitLoading.value) return;
  submitLoading.value = true;
  try {
    const fileName = props.fileHref || props.fileName || '';

    // Tab7-批量设置
    if (activeTab.value === 6) {
      await handleBatchSetAuthority();
      return;
    }

    // Tab8-筛选查看（暂未实现）
    if (activeTab.value === 7) {
      message.info($t('filemanager.auth.filterNotImplemented'));
      return;
    }

    // 普通权限设置
    // 计算差异：需要添加的和需要删除的
    const originalRes = await getFileInfo({
      fileName,
      permission: currentPermission.value
    });
    const originalData = originalRes.data || [];

    // 解析原始数据
    const originalAuths: Record<number, Array<{ id: string | number; name: string }>> = {
      0: [],
      1: [],
      2: [],
      3: [],
      4: [],
      5: []
    };

    const userData = originalData.find((item: any) => item.type === 'user');
    if (userData && userData.data) originalAuths[0] = userData.data;

    const roleData = originalData.find((item: any) => item.type === 'role');
    if (roleData && roleData.data) originalAuths[1] = roleData.data;

    const deptData = originalData.find((item: any) => item.type === 'dept');
    if (deptData && deptData.data) originalAuths[2] = deptData.data;

    const userGradeData = originalData.find((item: any) => item.type === 'userGrade');
    if (userGradeData && userGradeData.data) originalAuths[3] = userGradeData.data;

    const companyGradeData = originalData.find((item: any) => item.type === 'companyGrade');
    if (companyGradeData && companyGradeData.data) originalAuths[4] = companyGradeData.data;

    const deptGradeData = originalData.find((item: any) => item.type === 'deptGrade');
    if (deptGradeData && deptGradeData.data) originalAuths[5] = deptGradeData.data;

    // 构建授权数据
    const permission = currentPermission.value;

    // 计算需要添加的
    for (let typeIndex = 0; typeIndex < 6; typeIndex++) {
      const currentItems = authList[typeIndex] || [];
      const originalItems = originalAuths[typeIndex] || [];

      // 计算需要添加的
      const toAdd = currentItems.filter(
        (item: any) => !originalItems.some((o: any) => String(o.id) === String(item.id))
      );

      // 计算需要删除的
      const toRemove = originalItems.filter(
        (item: any) => !currentItems.some((c: any) => String(c.id) === String(item.id))
      );

      // 执行添加授权
      if (toAdd.length > 0) {
        const data = buildOperationData(fileName, 'add', permission, typeIndex, toAdd);
        await operation(data);
      }

      // 执行删除授权
      if (toRemove.length > 0) {
        const data = buildOperationData(fileName, 'del', permission, typeIndex, toRemove);
        await operation(data);
      }
    }

    message.success($t('filemanager.auth.setSuccess'));
    emit('success');
    handleClose();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.auth.setFailed'));
  } finally {
    submitLoading.value = false;
  }
}

// 20260604-100%对齐：构建旧系统API参数结构
function buildOperationData(
  fileName: string,
  method: 'add' | 'del',
  permission: number,
  typeIndex: number,
  items: Array<{ id: string | number; name: string }>
) {
  const data: any = {
    fileName,
    method,
    type: 1,
    permission
  };

  const ids = items.map(item => Number(item.id));

  switch (typeIndex) {
    case AUTH_TYPE_USER:
      data.managerOpers = ids;
      break;
    case AUTH_TYPE_ROLE:
      data.roleList = ids;
      break;
    case AUTH_TYPE_DEPT:
      data.deptList = ids;
      break;
    case AUTH_TYPE_USER_GRADE:
      data.userGradeList = ids;
      break;
    case AUTH_TYPE_COMPANY_GRADE:
      data.companyGradeList = ids;
      break;
    case AUTH_TYPE_DEPT_GRADE:
      data.deptGradeList = ids;
      break;
  }

  return data;
}

// 20260604-100%对齐：批量设置权限
async function handleBatchSetAuthority() {
  try {
    const fileName = props.fileHref || props.fileName || '';

    // 收集选中的权限类型
    const permissions: number[] = [];
    batchList.forEach(item => {
      if (item.config) {
        permissions.push(item.type);
      }
    });

    if (permissions.length === 0) {
      message.warning($t('filemanager.auth.selectAtLeastOnePermission'));
      return;
    }

    // 收集用户ID列表
    const userIds: number[] = authList[AUTH_TYPE_USER].map(item => Number(item.id));

    // 调用批量设置API
    await batchOperation({
      fileUrl: fileName,
      userLists: userIds.length > 0 ? userIds : undefined,
      roleLists: authList[AUTH_TYPE_ROLE].map(item => Number(item.id)),
      deptLists: authList[AUTH_TYPE_DEPT].map(item => Number(item.id)),
      permissions
    });

    message.success($t('filemanager.auth.batchSetSuccess'));
    emit('success');
    handleClose();
  } catch (error: any) {
    message.error(error.message || $t('filemanager.auth.batchSetFailed'));
  }
}

// 关闭对话框
function handleClose() {
  dialogVisible.value = false;
  // 重置状态
  authList.splice(0, authList.length, [], [], [], [], [], []);
  activeTab.value = 0;
  isRealName.value = false;
  isAuthentication.value = false;
  // 重置批量设置列表
  batchList.forEach(item => {
    if (item.type <= 5) {
      item.config = true;
    } else {
      item.config = false;
    }
  });
}
</script>

<template>
  <NModal
    v-model:show="dialogVisible"
    preset="card"
    :title="$t('filemanager.auth.dialogTitle')"
    style="width: 900px"
    :mask-closable="false"
    class="file-auth-dialog"
    @close="handleClose"
  >
    <!-- 20260604-100%对齐：权限设置弹窗组件 -->
    <!-- 8个Tab页：访问、下载、编辑、删除、新建、所有者、批量设置、筛选查看 -->
    <div class="auth-tabs">
      <NTabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <NTabPane v-for="(tab, index) in tabList" :key="index" :name="index" :tab="tab.label">
          <!-- Tab7-批量设置 -->
          <div v-if="index === 6" class="batch-setting">
            <div v-for="item in batchList" :key="item.type" class="batch-item">
              <span class="batch-label">{{ batchPermissionName(item.type) }}</span>
              <NSwitch v-model:value="item.config" />
            </div>
          </div>

          <!-- 权限内容区域 -->
          <NSpin :show="loading">
            <!-- 授权范围（人员） -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">{{ $t('filemanager.auth.scopePersonnel') }}</span>
                <div class="section-actions">
                  <NButton size="small" @click="handleClearAuth(0)">{{ $t('common.clear') }}</NButton>
                  <NButton type="primary" size="small" @click="handleAddUser">{{ $t('common.add') }}</NButton>
                </div>
              </div>
              <div class="section-body">
                <NSpace>
                  <NTag v-for="item in authList[0]" :key="item.id" closable @close="handleRemoveTag(item, 0)">
                    {{ item.name }}
                  </NTag>
                </NSpace>
                <span v-if="authList[0].length === 0" class="empty-tip">{{ $t('filemanager.auth.notAdded') }}</span>
              </div>
            </div>

            <!-- 授权范围（角色） -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">{{ $t('filemanager.auth.scopeRole') }}</span>
                <div class="section-actions">
                  <NButton size="small" @click="handleClearAuth(1)">{{ $t('common.clear') }}</NButton>
                  <NButton type="primary" size="small" @click="handleAddRole">{{ $t('common.add') }}</NButton>
                </div>
              </div>
              <div class="section-body">
                <NSpace>
                  <NTag v-for="item in authList[1]" :key="item.id" closable @close="handleRemoveTag(item, 1)">
                    {{ item.name }}
                  </NTag>
                </NSpace>
                <span v-if="authList[1].length === 0" class="empty-tip">{{ $t('filemanager.auth.notAdded') }}</span>
              </div>
            </div>

            <!-- 授权范围（部门） -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">{{ $t('filemanager.auth.scopeDept') }}</span>
                <div class="section-actions">
                  <NButton size="small" @click="handleClearAuth(2)">{{ $t('common.clear') }}</NButton>
                  <NButton type="primary" size="small" @click="handleAddDept">{{ $t('common.add') }}</NButton>
                </div>
              </div>
              <div class="section-body">
                <NSpace>
                  <NTag v-for="item in authList[2]" :key="item.id" closable @close="handleRemoveTag(item, 2)">
                    {{ item.name }}
                  </NTag>
                </NSpace>
                <span v-if="authList[2].length === 0" class="empty-tip">{{ $t('filemanager.auth.notAdded') }}</span>
              </div>
            </div>

            <!-- 用户级别 -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">
                  {{ $t('filemanager.auth.userGrade') }}
                  <NSwitch v-model:value="isRealName" />
                </span>
                <div class="section-actions">
                  <NButton size="small" @click="handleClearAuth(3)">{{ $t('common.clear') }}</NButton>
                  <NButton type="primary" size="small" @click="handleAddLevel(3)">{{ $t('common.add') }}</NButton>
                </div>
              </div>
              <div class="section-body">
                <NSpace>
                  <NTag v-for="item in authList[3]" :key="item.id" closable @close="handleRemoveTag(item, 3)">
                    {{ item.name }}
                  </NTag>
                </NSpace>
                <span v-if="authList[3].length === 0" class="empty-tip">{{ $t('filemanager.auth.notAdded') }}</span>
              </div>
            </div>

            <!-- 公司级别 -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">
                  {{ $t('filemanager.auth.companyGrade') }}
                  <NSwitch v-model:value="isAuthentication" />
                </span>
                <div class="section-actions">
                  <NButton size="small" @click="handleClearAuth(4)">{{ $t('common.clear') }}</NButton>
                  <NButton type="primary" size="small" @click="handleAddLevel(4)">{{ $t('common.add') }}</NButton>
                </div>
              </div>
              <div class="section-body">
                <NSpace>
                  <NTag v-for="item in authList[4]" :key="item.id" closable @close="handleRemoveTag(item, 4)">
                    {{ item.name }}
                  </NTag>
                </NSpace>
                <span v-if="authList[4].length === 0" class="empty-tip">{{ $t('filemanager.auth.notAdded') }}</span>
              </div>
            </div>

            <!-- 部门级别 -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">{{ $t('filemanager.auth.deptGrade') }}</span>
                <div class="section-actions">
                  <NButton size="small" @click="handleClearAuth(5)">{{ $t('common.clear') }}</NButton>
                  <NButton type="primary" size="small" @click="handleAddLevel(5)">{{ $t('common.add') }}</NButton>
                </div>
              </div>
              <div class="section-body">
                <NSpace>
                  <NTag v-for="item in authList[5]" :key="item.id" closable @close="handleRemoveTag(item, 5)">
                    {{ item.name }}
                  </NTag>
                </NSpace>
                <span v-if="authList[5].length === 0" class="empty-tip">{{ $t('filemanager.auth.notAdded') }}</span>
              </div>
            </div>
          </NSpin>
        </NTabPane>
      </NTabs>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <NButton @click="handleClose">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="submitLoading" @click="handleConfirm">{{ $t('common.confirm') }}</NButton>
      </div>
    </template>
  </NModal>

  <!-- 用户选择器 -->
  <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserSelected" />

  <!-- 部门选择器 -->
  <DeptSelectorModal
    v-model:visible="deptSelectorVisible"
    :model-value="selectedDeptModel"
    multiple
    @confirm="handleDeptSelected"
  />

  <!-- 角色选择器 -->
  <NModal
    v-model:show="roleSelectorVisible"
    preset="dialog"
    :title="$t('filemanager.auth.selectRole')"
    style="width: 500px"
  >
    <NSelect
      v-model:value="selectedRoleIds"
      multiple
      :placeholder="$t('filemanager.auth.selectRolePlaceholder')"
      :options="roleOptions"
      style="width: 100%"
    />
    <template #action>
      <NButton @click="roleSelectorVisible = false">{{ $t('common.cancel') }}</NButton>
      <NButton type="primary" @click="handleRoleConfirm">{{ $t('common.confirm') }}</NButton>
    </template>
  </NModal>

  <!-- 级别选择器 -->
  <NModal v-model:show="levelSelectorVisible" preset="dialog" :title="levelSelectorTitle" style="width: 400px">
    <NInputNumber
      v-model:value="selectedLevel"
      :min="1"
      :max="100"
      :placeholder="$t('filemanager.auth.enterLevelValuePlaceholder')"
      style="width: 100%"
    />
    <template #action>
      <NButton @click="levelSelectorVisible = false">{{ $t('common.cancel') }}</NButton>
      <NButton type="primary" @click="handleLevelConfirm">{{ $t('common.confirm') }}</NButton>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.file-auth-dialog {
  .auth-tabs {
    min-height: 400px;
  }

  .auth-content {
    padding: 16px;
    min-height: 350px;
  }

  .auth-section {
    margin-bottom: 16px;
    border: 1px solid var(--fm-line);
    border-radius: 4px;
    overflow: hidden;

    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      background: var(--surface-bg-color);
      border-bottom: 1px solid var(--fm-line);

      .section-title {
        font-size: 14px;
        font-weight: 500;
        color: var(--fm-text-title);
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .section-actions {
        display: flex;
        gap: 8px;
      }
    }

    .section-body {
      padding: 12px;
      min-height: 60px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-content: flex-start;

      .auth-tag {
        margin: 4px;
      }

      .empty-tip {
        color: var(--fm-text-3);
        font-size: 13px;
        line-height: 32px;
      }
    }
  }

  // 20260604-100%对齐：批量设置样式
  .batch-setting {
    padding: 16px;
    min-height: 350px;

    .batch-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      margin-bottom: 8px;
      background: var(--surface-bg-color);
      border-radius: 4px;

      .batch-label {
        font-size: 14px;
        color: var(--fm-text-title);
      }
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
