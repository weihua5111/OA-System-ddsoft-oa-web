<script setup lang="ts">
/**
 * FlowEngine IM 编辑用户弹窗组件
 * 通讯录编辑用户表单
 * @author chenweihua
 */
import { ref, watch, computed } from 'vue';
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSelect,
  NInputNumber,
  NDatePicker,
  NUpload,
  NImage,
  NSpace,
  NGrid,
  NGi,
  NSpin,
  NDivider,
  useMessage,
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  fetchUpdateUser,
  fetchUserDetail,
  fetchCompanyList,
  fetchDeptTree,
  fetchRoleList,
  fetchPositionList,
  fetchUploadFile,
} from '../../api';

interface AddressUser {
  id: string;
  name: string;
  loginName?: string;
  no?: string;
  mobile?: string;
  email?: string;
  phone?: string;
  wechatId?: string;
  photo?: string;
  loginFlag?: string;
  onTheJob?: number;
  userRoles?: string[];
  roleIdList?: string[];
  post?: { id?: string; name?: string };
  officeId?: string;
  companyId?: string;
  officeName?: string;
  companyName?: string;
}

interface Props {
  show: boolean;
  user: AddressUser | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

// 加载状态
const loading = ref(false);
const submitting = ref(false);
const avatarLoading = ref(false);

// 表单数据
const formData = ref({
  id: '',
  loginName: '',
  name: '',
  no: '',
  mobile: '',
  email: '',
  phone: '',
  wechatId: '',
  photo: '',
  loginFlag: '1',
  onTheJob: 1,
  userRoles: [] as string[],
  post: null as string | null,
  officeId: null as string | null,
  companyId: null as string | null,
  address: '',
});

// 下拉选项
const companyOptions = ref<{ label: string; value: string }[]>([]);
const deptOptions = ref<{ label: string; value: string; children?: any[] }[]>([]);
const roleOptions = ref<{ label: string; value: string }[]>([]);
const positionOptions = ref<{ label: string; value: string }[]>([]);
const loginFlagOptions = [
  { label: '是', value: '1' },
  { label: '否', value: '0' },
];
const onTheJobOptions = [
  { label: '在职', value: 1 },
  { label: '离职', value: 0 },
  { label: '停职', value: 2 },
];

// 加载下拉选项
async function loadOptions() {
  loading.value = true;
  try {
    // 加载公司列表
    const companyRes = await fetchCompanyList({ type: 1 });
    if (companyRes.data) {
      companyOptions.value = companyRes.data.map((c: any) => ({
        label: c.name,
        value: c.id,
      }));
    }

    // 加载部门树
    const deptRes = await fetchDeptTree({ parentId: '' });
    deptOptions.value = convertDeptToOptions(deptRes.data?.children || []);

    // 加载角色列表
    const roleRes = await fetchRoleList();
    if (roleRes.data) {
      roleOptions.value = roleRes.data.map((r: any) => ({
        label: r.name,
        value: r.id,
      }));
    }

    // 加载岗位列表
    const positionRes = await fetchPositionList();
    if (positionRes.data) {
      positionOptions.value = positionRes.data.map((p: any) => ({
        label: p.name,
        value: p.value,
      }));
    }
  } catch (error) {
    message.error('加载选项失败');
  } finally {
    loading.value = false;
  }
}

// 转换部门数据为选项
function convertDeptToOptions(depts: any[]): any[] {
  return depts.map((d) => ({
    label: d.name,
    value: d.id,
    children: d.children ? convertDeptToOptions(d.children) : undefined,
  }));
}

// 公司变化
function handleCompanyChange(companyId: string | null) {
  formData.value.companyId = companyId;
  formData.value.officeId = null;
  if (companyId) {
    loadDepts(companyId);
  }
}

// 加载部门
async function loadDepts(companyId: string) {
  try {
    const res = await fetchDeptTree({ parentId: '' });
    const allDepts = res.data?.children || [];
    deptOptions.value = convertDeptToOptions(allDepts);
  } catch (error) {
    console.error('加载部门失败', error);
  }
}

// 上传头像
async function handleUploadAvatar(options: { file: File }) {
  const { file } = options;
  avatarLoading.value = true;
  try {
    const formDataUpload = new FormData();
    formDataUpload.append('file', file);
    const res = await fetchUploadFile(formDataUpload);
    formData.value.photo = res.relativeUrl;
    message.success('头像上传成功');
  } catch (error) {
    message.error('头像上传失败');
  } finally {
    avatarLoading.value = false;
  }
}

// 删除头像
function handleRemoveAvatar() {
  formData.value.photo = '';
}

// 加载用户详情
async function loadUserDetail() {
  if (!props.user?.id) return;

  loading.value = true;
  try {
    const res = await fetchUserDetail({ id: props.user.id });
    const userData = res.data;
    formData.value = {
      id: userData.id || '',
      loginName: userData.loginName || '',
      name: userData.name || '',
      no: userData.no || '',
      mobile: userData.mobile || '',
      email: userData.email || '',
      phone: userData.phone || '',
      wechatId: userData.wechatId || '',
      photo: userData.photo || '',
      loginFlag: userData.loginFlag || '1',
      onTheJob: userData.onTheJob ?? 1,
      userRoles: userData.roleIdList || [],
      post: userData.position?.id || null,
      officeId: userData.officeId || null,
      companyId: userData.companyId || null,
      address: userData.address || '',
    };
  } catch (error) {
    message.error('加载用户详情失败');
  } finally {
    loading.value = false;
  }
}

// 提交表单
async function handleSubmit() {
  if (!formData.value.name) {
    message.warning('请输入姓名');
    return;
  }
  if (!formData.value.mobile) {
    message.warning('请输入手机号');
    return;
  }

  submitting.value = true;
  try {
    const submitData = {
      ...formData.value,
      company: { id: formData.value.companyId },
      office: { id: formData.value.officeId },
      roleList: formData.value.userRoles.map((id) => ({ id })),
      updateType: 'updateOne',
    };
    await fetchUpdateUser(submitData);
    message.success('更新用户成功');
    handleClose();
    emit('success');
  } catch (error) {
    message.error('更新用户失败');
  } finally {
    submitting.value = false;
  }
}

// 关闭弹窗
function handleClose() {
  emit('update:show', false);
  // 重置表单
  formData.value = {
    id: '',
    loginName: '',
    name: '',
    no: '',
    mobile: '',
    email: '',
    phone: '',
    wechatId: '',
    photo: '',
    loginFlag: '1',
    onTheJob: 1,
    userRoles: [],
    post: null,
    officeId: null,
    companyId: null,
    address: '',
  };
}

// 监听显示状态和用户数据
watch(
  () => props.show,
  async (val) => {
    if (val) {
      await loadOptions();
      await loadUserDetail();
    }
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="编辑用户"
    style="width: 900px; max-height: 80vh; overflow-y: auto"
    :mask-closable="false"
    @update:show="(val) => emit('update:show', val)"
    @close="handleClose"
  >
    <NSpin :show="loading">
      <NForm :model="formData" label-placement="left" label-width="100">
        <NGrid :x-gap="16" :cols="3">
          <!-- 登录账号（只读） -->
          <NGi>
            <NFormItem label="登录账号">
              <NInput :value="formData.loginName" disabled placeholder="登录账号不可修改" />
            </NFormItem>
          </NGi>

          <!-- 姓名 -->
          <NGi>
            <NFormItem label="姓名" path="name" required>
              <NInput v-model:value="formData.name" placeholder="请输入姓名" />
            </NFormItem>
          </NGi>

          <!-- 工号 -->
          <NGi>
            <NFormItem label="工号" path="no">
              <NInput v-model:value="formData.no" placeholder="请输入工号" />
            </NFormItem>
          </NGi>

          <!-- 手机号 -->
          <NGi>
            <NFormItem label="手机号" path="mobile" required>
              <NInput v-model:value="formData.mobile" placeholder="请输入手机号" />
            </NFormItem>
          </NGi>

          <!-- 邮箱 -->
          <NGi>
            <NFormItem label="邮箱" path="email">
              <NInput v-model:value="formData.email" placeholder="请输入邮箱" />
            </NFormItem>
          </NGi>

          <!-- 电话 -->
          <NGi>
            <NFormItem label="电话" path="phone">
              <NInput v-model:value="formData.phone" placeholder="请输入电话" />
            </NFormItem>
          </NGi>

          <!-- 微信 -->
          <NGi>
            <NFormItem label="微信" path="wechatId">
              <NInput v-model:value="formData.wechatId" placeholder="请输入微信号" />
            </NFormItem>
          </NGi>

          <!-- 地址 -->
          <NGi>
            <NFormItem label="地址" path="address">
              <NInput v-model:value="formData.address" placeholder="请输入地址" />
            </NFormItem>
          </NGi>

          <!-- 公司 -->
          <NGi>
            <NFormItem label="公司" path="companyId">
              <NSelect
                v-model:value="formData.companyId"
                :options="companyOptions"
                placeholder="请选择公司"
                clearable
                @update:value="handleCompanyChange"
              />
            </NFormItem>
          </NGi>

          <!-- 部门 -->
          <NGi>
            <NFormItem label="部门" path="officeId">
              <NSelect
                v-model:value="formData.officeId"
                :options="deptOptions"
                placeholder="请选择部门"
                clearable
                :disabled="!formData.companyId"
              />
            </NFormItem>
          </NGi>

          <!-- 岗位 -->
          <NGi>
            <NFormItem label="岗位" path="post">
              <NSelect
                v-model:value="formData.post"
                :options="positionOptions"
                placeholder="请选择岗位"
                clearable
              />
            </NFormItem>
          </NGi>

          <!-- 角色 -->
          <NGi>
            <NFormItem label="角色" path="userRoles">
              <NSelect
                v-model:value="formData.userRoles"
                :options="roleOptions"
                placeholder="请选择角色"
                multiple
                clearable
              />
            </NFormItem>
          </NGi>

          <!-- 允许登录 -->
          <NGi>
            <NFormItem label="允许登录" path="loginFlag">
              <NSelect
                v-model:value="formData.loginFlag"
                :options="loginFlagOptions"
                placeholder="请选择"
              />
            </NFormItem>
          </NGi>

          <!-- 在职状态 -->
          <NGi>
            <NFormItem label="在职状态" path="onTheJob">
              <NSelect
                v-model:value="formData.onTheJob"
                :options="onTheJobOptions"
                placeholder="请选择"
              />
            </NFormItem>
          </NGi>
        </NGrid>

        <NDivider />

        <!-- 头像上传 -->
        <NFormItem label="头像" path="photo">
          <div class="avatar-upload">
            <NImage
              v-if="formData.photo"
              :src="`/api${formData.photo}`"
              width="80"
              height="80"
              round
            />
            <div v-else class="avatar-placeholder">
              <i class="i-carbon-person text-2xl" />
            </div>
            <div class="avatar-actions">
              <NUpload
                :show-file-list="false"
                accept="image/*"
                :custom-request="handleUploadAvatar"
              >
                <NButton size="small" :loading="avatarLoading">
                  {{ formData.photo ? '更换头像' : '上传头像' }}
                </NButton>
              </NUpload>
              <NButton
                v-if="formData.photo"
                size="small"
                type="error"
                @click="handleRemoveAvatar"
              >
                删除
              </NButton>
            </div>
          </div>
        </NFormItem>
      </NForm>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.avatar-upload {
  display: flex;
  align-items: center;
  gap: 16px;
}

.avatar-placeholder {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: var(--hover-bg-color);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}

.avatar-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
