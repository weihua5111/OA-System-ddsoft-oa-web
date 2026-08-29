<template>
  <n-modal
    v-model:show="dialogVisible"
    preset="card"
    title="设置权限"
    style="width: 900px"
    :mask-closable="false"
    class="file-auth-dialog"
    @close="handleClose"
  >
    <!-- ✅ 20260604-100%对齐：权限设置弹窗组件 -->
    <!-- 8个Tab页：访问、下载、编辑、删除、新建、所有者、批量设置、筛选查看 -->
    <div class="auth-tabs">
      <n-tabs v-model:value="activeTab" type="line" @update:value="handleTabChange">
        <n-tab-pane
          v-for="(tab, index) in tabList"
          :key="index"
          :name="index"
          :tab="tab.label"
        >
          <!-- Tab7-批量设置 -->
          <div v-if="index === 6" class="batch-setting">
            <div class="batch-item" v-for="item in batchList" :key="item.type">
              <span class="batch-label">{{ item.name }}</span>
              <n-switch v-model:value="item.config" />
            </div>
          </div>

          <!-- 权限内容区域 -->
          <n-spin :show="loading">
            <!-- 授权范围（人员） -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">授权范围（人员）</span>
                <div class="section-actions">
                  <n-button size="small" @click="handleClearAuth(0)">清空</n-button>
                  <n-button type="primary" size="small" @click="handleAddUser">添加</n-button>
                </div>
              </div>
              <div class="section-body">
                <n-space>
                  <n-tag
                    v-for="item in authList[0]"
                    :key="item.id"
                    closable
                    @close="handleRemoveTag(item, 0)"
                  >
                    {{ item.name }}
                  </n-tag>
                </n-space>
                <span v-if="authList[0].length === 0" class="empty-tip">暂未添加</span>
              </div>
            </div>

            <!-- 授权范围（角色） -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">授权范围（角色）</span>
                <div class="section-actions">
                  <n-button size="small" @click="handleClearAuth(1)">清空</n-button>
                  <n-button type="primary" size="small" @click="handleAddRole">添加</n-button>
                </div>
              </div>
              <div class="section-body">
                <n-space>
                  <n-tag
                    v-for="item in authList[1]"
                    :key="item.id"
                    closable
                    @close="handleRemoveTag(item, 1)"
                  >
                    {{ item.name }}
                  </n-tag>
                </n-space>
                <span v-if="authList[1].length === 0" class="empty-tip">暂未添加</span>
              </div>
            </div>

            <!-- 授权范围（部门） -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">授权范围（部门）</span>
                <div class="section-actions">
                  <n-button size="small" @click="handleClearAuth(2)">清空</n-button>
                  <n-button type="primary" size="small" @click="handleAddDept">添加</n-button>
                </div>
              </div>
              <div class="section-body">
                <n-space>
                  <n-tag
                    v-for="item in authList[2]"
                    :key="item.id"
                    closable
                    @close="handleRemoveTag(item, 2)"
                  >
                    {{ item.name }}
                  </n-tag>
                </n-space>
                <span v-if="authList[2].length === 0" class="empty-tip">暂未添加</span>
              </div>
            </div>

            <!-- 用户级别 -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">
                  用户级别
                  <n-switch v-model:value="isRealName" />
                </span>
                <div class="section-actions">
                  <n-button size="small" @click="handleClearAuth(3)">清空</n-button>
                  <n-button type="primary" size="small" @click="handleAddLevel(3)">添加</n-button>
                </div>
              </div>
              <div class="section-body">
                <n-space>
                  <n-tag
                    v-for="item in authList[3]"
                    :key="item.id"
                    closable
                    @close="handleRemoveTag(item, 3)"
                  >
                    {{ item.name }}
                  </n-tag>
                </n-space>
                <span v-if="authList[3].length === 0" class="empty-tip">暂未添加</span>
              </div>
            </div>

            <!-- 公司级别 -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">
                  公司级别
                  <n-switch v-model:value="isAuthentication" />
                </span>
                <div class="section-actions">
                  <n-button size="small" @click="handleClearAuth(4)">清空</n-button>
                  <n-button type="primary" size="small" @click="handleAddLevel(4)">添加</n-button>
                </div>
              </div>
              <div class="section-body">
                <n-space>
                  <n-tag
                    v-for="item in authList[4]"
                    :key="item.id"
                    closable
                    @close="handleRemoveTag(item, 4)"
                  >
                    {{ item.name }}
                  </n-tag>
                </n-space>
                <span v-if="authList[4].length === 0" class="empty-tip">暂未添加</span>
              </div>
            </div>

            <!-- 部门级别 -->
            <div class="auth-section">
              <div class="section-header">
                <span class="section-title">部门级别</span>
                <div class="section-actions">
                  <n-button size="small" @click="handleClearAuth(5)">清空</n-button>
                  <n-button type="primary" size="small" @click="handleAddLevel(5)">添加</n-button>
                </div>
              </div>
              <div class="section-body">
                <n-space>
                  <n-tag
                    v-for="item in authList[5]"
                    :key="item.id"
                    closable
                    @close="handleRemoveTag(item, 5)"
                  >
                    {{ item.name }}
                  </n-tag>
                </n-space>
                <span v-if="authList[5].length === 0" class="empty-tip">暂未添加</span>
              </div>
            </div>
          </n-spin>
        </n-tab-pane>
      </n-tabs>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" @click="handleConfirm" :loading="submitLoading">确定</n-button>
      </div>
    </template>
  </n-modal>

  <!-- 用户选择器 -->
  <UserSelector
    ref="userSelectorRef"
    :limit="0"
    @confirm="handleUserSelected"
  />

  <!-- 部门选择器 -->
  <DeptSelectorModal
    v-model:visible="deptSelectorVisible"
    :model-value="selectedDepts"
    multiple
    @confirm="handleDeptSelected"
  />

  <!-- 角色选择器 -->
  <n-modal v-model:show="roleSelectorVisible" preset="dialog" title="选择角色" style="width: 500px">
    <n-select
      v-model:value="selectedRoleIds"
      multiple
      placeholder="请选择角色"
      :options="roleOptions"
      style="width: 100%"
    />
    <template #action>
      <n-button @click="roleSelectorVisible = false">取消</n-button>
      <n-button type="primary" @click="handleRoleConfirm">确定</n-button>
    </template>
  </n-modal>

  <!-- 级别选择器 -->
  <n-modal v-model:show="levelSelectorVisible" preset="dialog" :title="levelSelectorTitle" style="width: 400px">
    <n-input-number
      v-model:value="selectedLevel"
      :min="1"
      :max="100"
      placeholder="请输入级别值"
      style="width: 100%"
    />
    <template #action>
      <n-button @click="levelSelectorVisible = false">取消</n-button>
      <n-button type="primary" @click="handleLevelConfirm">确定</n-button>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import {
  NModal, NButton, NSwitch, NTag, NSpin, NTabs, NTabPane, NSpace,
  NSelect, NInputNumber, useMessage
} from 'naive-ui';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import {
  getFileInfo,
  operation,
  batchOperation,
  fetchGetAllRoleList
} from '@/service/api/filemanager';
import { fetchGetAllRoleList as fetchRoles } from '@/service/api/system/role';

const message = useMessage();

// ✅ 20260604-100%对齐：权限设置弹窗组件（8个Tab页）

// Tab页定义
const tabList = [
  { label: '访问权限', permission: 1 },
  { label: '下载权限', permission: 2 },
  { label: '编辑权限', permission: 3 },
  { label: '删除权限', permission: 4 },
  { label: '新建权限', permission: 5 },
  { label: '所有者权限', permission: 6 },
  { label: '批量设置', permission: 0 },
  { label: '筛选查看', permission: 0 },
];

// 批量设置列表
const batchList = reactive([
  { name: '访问权限', config: true, type: 1 },
  { name: '下载权限', config: true, type: 2 },
  { name: '编辑权限', config: true, type: 3 },
  { name: '删除权限', config: true, type: 4 },
  { name: '新建权限', config: true, type: 5 },
  { name: '所有者', config: false, type: 6 },
]);

// 授权对象类型索引
const AUTH_TYPE_USER = 0;      // 用户
const AUTH_TYPE_ROLE = 1;      // 角色
const AUTH_TYPE_DEPT = 2;       // 部门
const AUTH_TYPE_USER_GRADE = 3; // 用户级别
const AUTH_TYPE_COMPANY_GRADE = 4; // 公司级别
const AUTH_TYPE_DEPT_GRADE = 5;  // 部门级别

// Props定义
interface Props {
  visible: boolean;
  fileId: number | null;
  fileName?: string;
  fileHref?: string;  // ✅ 20260604-100%对齐：添加fileHref用于API调用
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

// 对话框可见性
const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val),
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
const selectedUsers = ref<Array<{ id: number; name: string }>>([]);

// 部门选择器
const deptSelectorVisible = ref(false);
const selectedDepts = ref<Array<{ id: number; name: string }>>([]);

// 角色选择器
const roleSelectorVisible = ref(false);
const roleOptions = ref<Array<{ roleId: number; roleName: string }>>([]);
const selectedRoleIds = ref<string[]>([]);

// 级别选择器
const levelSelectorVisible = ref(false);
const levelSelectorTitle = ref('');
const currentLevelType = ref(0);
const selectedLevel = ref<number | null>(null);

// 获取当前Tab对应的权限类型（1-6）
const currentPermission = computed(() => tabList[activeTab.value].permission);

// 监听对话框打开
watch(() => props.visible, (val) => {
  if (val) {
    loadAuthData();
  }
});

// 加载权限数据
async function loadAuthData() {
  loading.value = true;
  try {
    // ✅ 20260604-100%对齐：使用旧系统API路径和参数结构
    // 使用fileHref作为fileName参数
    const fileName = props.fileHref || props.fileName || '';
    
    // Tab7(批量设置)和Tab8(筛选查看)不需要加载权限数据
    if (activeTab.value === 6 || activeTab.value === 7) {
      loading.value = false;
      return;
    }
    
    const res = await getFileInfo({
      fileName: fileName,
      permission: currentPermission.value
    });
    
    const data = res.data || [];
    
    // 清空当前列表
    authList.splice(0, authList.length, [], [], [], [], [], []);
    
    // ✅ 20260604-100%对齐：解析旧系统返回结构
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
    message.error(error.message || '加载权限数据失败');
  } finally {
    loading.value = false;
  }
}

// Tab切换
function handleTabChange(index: number) {
  activeTab.value = index;
  // ✅ 20260604-100%对齐：切换Tab时重新加载对应权限数据
  if (index < 6) {
    loadAuthData();
  }
}

// 添加用户
function handleAddUser() {
  selectedUsers.value = [...authList[0]];
  userSelectorRef.value?.show(selectedUsers.value);
}

// 用户选择确认
function handleUserSelected(users: Array<{ id: number; name: string }>) {
  authList[0] = [...users];
}

// 添加角色
async function handleAddRole() {
  try {
    const res = await fetchRoles();
    roleOptions.value = res.data || [];
    selectedRoleIds.value = authList[1].map((item) => String(item.id));
    roleSelectorVisible.value = true;
  } catch (error) {
    message.error('加载角色列表失败');
  }
}

// 角色选择确认
function handleRoleConfirm() {
  const selectedRoles = roleOptions.value
    .filter((r) => selectedRoleIds.value.includes(String(r.roleId)))
    .map((r) => ({ id: r.roleId, name: r.roleName }));
  authList[1] = selectedRoles;
  roleSelectorVisible.value = false;
}

// 添加部门
function handleAddDept() {
  selectedDepts.value = [...authList[2]];
  deptSelectorVisible.value = true;
}

// 部门选择确认
function handleDeptSelected(depts: Array<{ id: number; name: string }>) {
  authList[2] = depts;
  deptSelectorVisible.value = false;
}

// 添加级别
function handleAddLevel(type: number) {
  currentLevelType.value = type;
  levelSelectorTitle.value = type === AUTH_TYPE_USER_GRADE ? '选择用户级别' :
                              type === AUTH_TYPE_COMPANY_GRADE ? '选择公司级别' : '选择部门级别';
  selectedLevel.value = null;
  levelSelectorVisible.value = true;
}

// 级别选择确认
function handleLevelConfirm() {
  if (selectedLevel.value === null) {
    message.warning('请输入级别值');
    return;
  }
  const levelName = '等级' + selectedLevel.value;
  // 检查是否已存在
  const existing = authList[currentLevelType.value].find((item) => String(item.id) === String(selectedLevel.value));
  if (!existing) {
    authList[currentLevelType.value].push({
      id: String(selectedLevel.value),
      name: levelName,
    });
  }
  levelSelectorVisible.value = false;
}

// 移除标签
function handleRemoveTag(item: { id: string | number; name: string }, type: number) {
  const index = authList[type].findIndex((i) => String(i.id) === String(item.id));
  if (index > -1) {
    authList[type].splice(index, 1);
  }
}

// 清空指定类型的授权
function handleClearAuth(type: number) {
  authList[type] = [];
}

// ✅ 20260604-100%对齐：确认授权（使用旧系统API结构）
async function handleConfirm() {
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
      message.info('筛选查看功能暂未实现');
      return;
    }
    
    // 普通权限设置
    // 计算差异：需要添加的和需要删除的
    const originalRes = await getFileInfo({
      fileName: fileName,
      permission: currentPermission.value
    });
    const originalData = originalRes.data || [];
    
    // 解析原始数据
    const originalAuths: Record<number, Array<{ id: string | number; name: string }>> = {
      0: [], 1: [], 2: [], 3: [], 4: [], 5: []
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
      const toAdd = currentItems.filter((item: any) =>
        !originalItems.some((o: any) => String(o.id) === String(item.id))
      );
      
      // 计算需要删除的
      const toRemove = originalItems.filter((item: any) =>
        !currentItems.some((c: any) => String(c.id) === String(item.id))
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
    
    message.success('权限设置成功');
    emit('success');
    handleClose();
  } catch (error: any) {
    message.error(error.message || '权限设置失败');
  } finally {
    submitLoading.value = false;
  }
}

// ✅ 20260604-100%对齐：构建旧系统API参数结构
function buildOperationData(
  fileName: string,
  method: 'add' | 'del',
  permission: number,
  typeIndex: number,
  items: Array<{ id: string | number; name: string }>
) {
  const data: any = {
    fileName: fileName,
    method: method,
    type: 1,
    permission: permission,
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

// ✅ 20260604-100%对齐：批量设置权限
async function handleBatchSetAuthority() {
  try {
    const fileName = props.fileHref || props.fileName || '';
    
    // 收集选中的权限类型
    const permissions: number[] = [];
    batchList.forEach((item) => {
      if (item.config) {
        permissions.push(item.type);
      }
    });
    
    if (permissions.length === 0) {
      message.warning('请至少选择一个权限类型');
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
      permissions: permissions,
    });
    
    message.success('批量权限设置成功');
    emit('success');
    handleClose();
  } catch (error: any) {
    message.error(error.message || '批量权限设置失败');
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
    border: 1px solid #e4e7ed;
    border-radius: 4px;
    overflow: hidden;

    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      background: var(--surface-bg-color);
      border-bottom: 1px solid #e4e7ed;

      .section-title {
        font-size: 14px;
        font-weight: 500;
        color: #333;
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
        color: #909399;
        font-size: 13px;
        line-height: 32px;
      }
    }
  }

  // ✅ 20260604-100%对齐：批量设置样式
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
        color: #333;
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
