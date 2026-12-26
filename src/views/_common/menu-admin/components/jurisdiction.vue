/** * 权限管理组件 * 用于配置菜单的访问权限（用户/部门/角色） * 参见j前端menuAdmin/components/jurisdiction.vue 实现 */
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NColorPicker,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NPopconfirm,
  NScrollbar,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  type MenuExtendConfig,
  VerifyType,
  fetchGetMenuExtendConfig,
  fetchSaveMenuExtendConfig
} from '@/service/api/system/menu-admin';
import { $t } from '@/locales';

const props = defineProps<{
  /** 菜单ID */
  menuId?: string | number;
  /** 菜单名称 */
  menuName?: string;
}>();

const emit = defineEmits<{
  (e: 'update', users: any[]): void;
  (e: 'close'): void;
  (e: 'saved'): void;
}>();

defineOptions({
  name: 'Jurisdiction'
});

const message = useMessage();

// 加载状态
const loading = ref(false);
const saving = ref(false);

// 验证类型枚举
const verifyTypeEnum = VerifyType;

/**
 * 权限配置表单视图模型。
 * service MenuExtendConfig 仅声明部分字段（verifyUsers 数字数组、selectedFontSize 数字等），
 * 本组件实际使用逗号分隔 ID 串、缓存分钟、字体/图标等表单字段，视图层显式声明完整形状，
 * 与 service 边界用精确断言转换，运行时提交对象保持不变。
 */
interface JurisdictionFormState {
  menuId: string | number;
  verifyType?: number | null;
  verifyPassword?: string;
  verifyCacheMinutes?: number | null;
  verifyUserIds?: string;
  verifyDeptIds?: string;
  verifyRoleIds?: string;
  selectedColor?: string;
  selectedFontSize?: string;
  selectedFontWeight?: string;
  backgroundColor?: string;
  fontSize?: string;
  iconType?: string;
}

// 权限配置表单
const formData = reactive<JurisdictionFormState>({
  menuId: '',
  verifyType: VerifyType.NONE,
  verifyPassword: '',
  verifyCacheMinutes: 30,
  verifyUserIds: '',
  verifyDeptIds: '',
  verifyRoleIds: '',
  selectedColor: '',
  selectedFontSize: '',
  selectedFontWeight: '',
  backgroundColor: '',
  fontSize: '',
  iconType: '1'
});

// 用户列表
const userList = ref<any[]>([]);

// 部门列表
const deptList = ref<any[]>([]);

// 角色列表
const roleList = ref<any[]>([]);

// 预设颜色
const predefineColors = [
  '#ff4500',
  '#ff8c00',
  '#ffd700',
  '#90ee90',
  '#1e90ff',
  '#c71585',
  'rgba(255,69,0,0.68)',
  'rgb(255,120,0)',
  // hsv/hsl formats not supported by naive-ui
  '#e5c100',
  'rgba(120,180,100,0.5)',
  '#008b8b',
  'rgba(80,130,220,0.73)',
  '#c7158577'
];

// 验证类型选项
const verifyTypeOptions = [
  { label: '无需验证', value: VerifyType.NONE },
  { label: '密码验证', value: VerifyType.PASSWORD },
  { label: '用户验证', value: VerifyType.USER },
  { label: '部门验证', value: VerifyType.DEPT },
  { label: '角色验证', value: VerifyType.ROLE }
];

// 是否显示密码输入
const showPasswordInput = computed(() => formData.verifyType === VerifyType.PASSWORD);

// 是否显示用户输入
const showUserInput = computed(() => formData.verifyType === VerifyType.USER);

// 是否显示部门输入
const showDeptInput = computed(() => formData.verifyType === VerifyType.DEPT);

// 是否显示角色输入
const showRoleInput = computed(() => formData.verifyType === VerifyType.ROLE);

// 字体粗细选项
const fontWeightOptions = [
  { label: '正常', value: 'normal' },
  { label: '粗体', value: 'bold' }
];

// 图标类型选项
const iconTypeOptions = [
  { label: '系统图标', value: '1' },
  { label: '自定义图标', value: '2' },
  { label: '图片', value: '3' }
];

// 监听props变化
watch(
  () => props.menuId,
  async newVal => {
    if (newVal) {
      formData.menuId = newVal;
      await loadData();
    }
  },
  { immediate: true }
);

// 加载数据
async function loadData() {
  if (!props.menuId) return;

  loading.value = true;
  try {
    // service 签名把 menuId 声明为 number，但雪花 ID 运行时为字符串，URL 拼接不受影响，边界精确断言
    const res = await fetchGetMenuExtendConfig(props.menuId as unknown as number);
    const config = res.data as unknown as JurisdictionFormState | undefined;
    if (config) {
      Object.assign(formData, config);

      // 解析用户ID列表
      if (config.verifyUserIds) {
        const userIds = config.verifyUserIds.split(',').filter((id: string) => id);
        // 模拟用户数据，实际应从API获取
        userList.value = userIds.map((id: string, index: number) => ({
          id,
          name: `用户${index + 1}`,
          photo: ''
        }));
      }

      // 解析部门ID列表
      if (config.verifyDeptIds) {
        const deptIds = config.verifyDeptIds.split(',').filter((id: string) => id);
        deptList.value = deptIds.map((id: string, index: number) => ({
          id,
          name: `部门${index + 1}`
        }));
      }

      // 解析角色ID列表
      if (config.verifyRoleIds) {
        const roleIds = config.verifyRoleIds.split(',').filter((id: string) => id);
        roleList.value = roleIds.map((id: string, index: number) => ({
          id,
          name: `角色${index + 1}`
        }));
      }
    }
  } catch (error) {
    console.error('加载权限配置失败:', error);
  } finally {
    loading.value = false;
  }
}

// 添加用户
function handleAddUser() {
  // 这里应该打开用户选择器
  // 暂时使用模拟数据
  const mockUser = {
    id: Date.now(),
    name: '新用户',
    photo: ''
  };
  userList.value.push(mockUser);
  updateUserIds();
}

// 移除用户
function handleRemoveUser(user: any) {
  const index = userList.value.findIndex(u => u.id === user.id);
  if (index > -1) {
    userList.value.splice(index, 1);
    updateUserIds();
  }
}

// 添加部门
function handleAddDept() {
  const mockDept = {
    id: Date.now(),
    name: '新部门'
  };
  deptList.value.push(mockDept);
  updateDeptIds();
}

// 移除部门
function handleRemoveDept(dept: any) {
  const index = deptList.value.findIndex(d => d.id === dept.id);
  if (index > -1) {
    deptList.value.splice(index, 1);
    updateDeptIds();
  }
}

// 添加角色
function handleAddRole() {
  const mockRole = {
    id: Date.now(),
    name: '新角色'
  };
  roleList.value.push(mockRole);
  updateRoleIds();
}

// 移除角色
function handleRemoveRole(role: any) {
  const index = roleList.value.findIndex(r => r.id === role.id);
  if (index > -1) {
    roleList.value.splice(index, 1);
    updateRoleIds();
  }
}

// 更新用户ID字符串
function updateUserIds() {
  formData.verifyUserIds = userList.value.map(u => u.id).join(',');
  emit('update', userList.value);
}

// 更新部门ID字符串
function updateDeptIds() {
  formData.verifyDeptIds = deptList.value.map(d => d.id).join(',');
}

// 更新角色ID字符串
function updateRoleIds() {
  formData.verifyRoleIds = roleList.value.map(r => r.id).join(',');
}

// 选择用户（通过用户选择器）
function handleSelectUsers(users: any[]) {
  userList.value = [...users];
  updateUserIds();
}

// 保存配置
async function handleSave() {
  if (!props.menuId) {
    message.warning('请先选择菜单');
    return;
  }

  // 验证密码
  if (formData.verifyType === VerifyType.PASSWORD && !formData.verifyPassword) {
    message.warning('请输入访问密码');
    return;
  }

  saving.value = true;
  try {
    const res = await fetchSaveMenuExtendConfig(formData as unknown as MenuExtendConfig);
    if (res.data) {
      message.success('保存成功');
      emit('saved');
      emit('close');
    }
  } catch (error: any) {
    message.error(`保存失败：${error.message || '未知错误'}`);
  } finally {
    saving.value = false;
  }
}

// 获取验证类型名称
function getVerifyTypeName(type: number): string {
  const typeMap: Record<number, string> = {
    [VerifyType.NONE]: '无需验证',
    [VerifyType.PASSWORD]: '密码验证',
    [VerifyType.USER]: '用户验证',
    [VerifyType.DEPT]: '部门验证',
    [VerifyType.ROLE]: '角色验证'
  };
  return typeMap[type] || '未知';
}
</script>

<template>
  <NCard :bordered="false" class="jurisdiction-card" :loading="loading">
    <template #header>
      <div class="card-header">
        <span>权限配置 - {{ menuName || '未选择菜单' }}</span>
      </div>
    </template>

    <NTabs type="line" animated>
      <!-- 基础配置 -->
      <NTabPane name="basic" tab="基础配置">
        <NForm label-placement="left" label-width="120">
          <NFormItem label="验证类型">
            <NSelect
              v-model:value="formData.verifyType"
              :options="verifyTypeOptions"
              placeholder="请选择验证类型"
              style="width: 200px"
            />
          </NFormItem>

          <!-- 密码验证 -->
          <NFormItem v-if="showPasswordInput" label="访问密码" required>
            <NInput
              v-model:value="formData.verifyPassword"
              type="password"
              placeholder="请输入访问密码"
              show-password-on="click"
              style="width: 300px"
            />
          </NFormItem>

          <!-- 用户验证 -->
          <NFormItem v-if="showUserInput" label="指定用户">
            <NInput
              v-model:value="formData.verifyUserIds"
              placeholder="请输入用户ID，多个用逗号分隔，如: 1,2,3"
              style="width: 400px"
            />
          </NFormItem>

          <!-- 部门验证 -->
          <NFormItem v-if="showDeptInput" label="指定部门">
            <NInput
              v-model:value="formData.verifyDeptIds"
              placeholder="请输入部门ID，多个用逗号分隔，如: 1,2,3"
              style="width: 400px"
            />
          </NFormItem>

          <!-- 角色验证 -->
          <NFormItem v-if="showRoleInput" label="指定角色">
            <NInput
              v-model:value="formData.verifyRoleIds"
              placeholder="请输入角色ID，多个用逗号分隔，如: 1,2,3"
              style="width: 400px"
            />
          </NFormItem>

          <NFormItem label="缓存时间(分钟)">
            <NInputNumber v-model:value="formData.verifyCacheMinutes" :min="1" :max="1440" style="width: 150px" />
          </NFormItem>
        </NForm>
      </NTabPane>

      <!-- 样式配置 -->
      <NTabPane name="style" tab="样式配置">
        <NForm label-placement="left" label-width="120">
          <NFormItem label="默认字体大小">
            <NInput v-model:value="formData.fontSize" placeholder="如: 14px" style="width: 150px" />
          </NFormItem>

          <NFormItem label="默认字体颜色">
            <NColorPicker v-model:value="formData.selectedColor" :show-alpha="true" :swatches="predefineColors" />
          </NFormItem>

          <NFormItem label="选中字体大小">
            <NInput v-model:value="formData.selectedFontSize" placeholder="如: 16px" style="width: 150px" />
          </NFormItem>

          <NFormItem label="选中字体粗细">
            <NSelect
              v-model:value="formData.selectedFontWeight"
              :options="fontWeightOptions"
              placeholder="请选择"
              style="width: 150px"
              clearable
            />
          </NFormItem>

          <NFormItem label="背景颜色">
            <NColorPicker
              v-model:value="formData.backgroundColor"
              :show-alpha="true"
              :swatches="['#FFFFFF', '#F5F5F5', '#1890FF', '#52C41A']"
            />
          </NFormItem>

          <NFormItem label="图标类型">
            <NSelect
              v-model:value="formData.iconType"
              :options="iconTypeOptions"
              placeholder="请选择"
              style="width: 150px"
              clearable
            />
          </NFormItem>
        </NForm>
      </NTabPane>

      <!-- 用户权限 -->
      <NTabPane name="users" tab="用户权限">
        <div class="permission-section">
          <div class="section-header">
            <span>授权用户</span>
            <NButton type="primary" size="small" @click="handleAddUser">
              <template #icon>
                <span class="i-ant-design-plus-outlined" />
              </template>
              添加用户
            </NButton>
          </div>

          <NScrollbar v-if="userList.length > 0" style="max-height: 300px">
            <div class="tag-list">
              <NTag v-for="user in userList" :key="user.id" type="info" closable @close="handleRemoveUser(user)">
                <template #avatar>
                  <NAvatar :size="24" round>
                    {{ user.name?.charAt(0) || '?' }}
                  </NAvatar>
                </template>
                {{ user.name }}
              </NTag>
            </div>
          </NScrollbar>

          <NEmpty v-else description="尚未配置授权用户" />
        </div>
      </NTabPane>

      <!-- 部门权限 -->
      <NTabPane name="depts" tab="部门权限">
        <div class="permission-section">
          <div class="section-header">
            <span>授权部门</span>
            <NButton type="primary" size="small" @click="handleAddDept">
              <template #icon>
                <span class="i-ant-design-plus-outlined" />
              </template>
              添加部门
            </NButton>
          </div>

          <NScrollbar v-if="deptList.length > 0" style="max-height: 300px">
            <div class="tag-list">
              <NTag v-for="dept in deptList" :key="dept.id" type="warning" closable @close="handleRemoveDept(dept)">
                {{ dept.name }}
              </NTag>
            </div>
          </NScrollbar>

          <NEmpty v-else description="尚未配置授权部门" />
        </div>
      </NTabPane>

      <!-- 角色权限 -->
      <NTabPane name="roles" tab="角色权限">
        <div class="permission-section">
          <div class="section-header">
            <span>授权角色</span>
            <NButton type="primary" size="small" @click="handleAddRole">
              <template #icon>
                <span class="i-ant-design-plus-outlined" />
              </template>
              添加角色
            </NButton>
          </div>

          <NScrollbar v-if="roleList.length > 0" style="max-height: 300px">
            <div class="tag-list">
              <NTag v-for="role in roleList" :key="role.id" type="success" closable @close="handleRemoveRole(role)">
                {{ role.name }}
              </NTag>
            </div>
          </NScrollbar>

          <NEmpty v-else description="尚未配置授权角色" />
        </div>
      </NTabPane>
    </NTabs>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('close')">取消</NButton>
        <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
      </NSpace>
    </template>
  </NCard>
</template>

<style scoped>
.jurisdiction-card {
  max-height: 80vh;
}

.card-header {
  font-weight: 600;
  font-size: 16px;
}

.permission-section {
  padding: 16px 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  font-weight: 500;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

:deep(.n-card__footer) {
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

:deep(.n-form-item) {
  margin-bottom: 16px;
}
</style>
