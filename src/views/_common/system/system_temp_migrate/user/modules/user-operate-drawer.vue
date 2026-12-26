<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NGi, NGrid } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { jsonClone } from '@sa/utils';
import { useLoading } from '@sa/hooks';
import { fetchCreateUser, fetchGetUserInfo, fetchUpdateUser } from '@/service/api/system';
import { fetchUploadFile } from '@/service/api/system/oss';
import { useFormRules, useNaiveForm } from '@/hooks/common/form';
import defaultMaleAvatar from '@/assets/imgs/im-avatar-male.svg';
import defaultFemaleAvatar from '@/assets/imgs/im-avatar-female.svg';
import soybeanAvatar from '@/assets/imgs/soybean.jpg';
import { $t } from '@/locales';

const props = defineProps<Props>();

const emit = defineEmits<Emits>();

defineOptions({
  name: 'UserOperateDrawer'
});

interface Props {
  /** the type of operation */
  operateType: NaiveUI.TableOperateType;
  /** the edit row data */
  rowData?: Api.System.User | null;
  /** the dept tree data */
  deptData?: Api.Common.CommonTreeRecord;
  /** the dept id */
  deptId?: CommonType.IdType | null;
}

interface Emits {
  (e: 'submitted'): void;
}

const visible = defineModel<boolean>('visible', {
  default: false
});

const { loading, startLoading, endLoading } = useLoading();
const { loading: deptLoading, startLoading: startDeptLoading, endLoading: endDeptLoading } = useLoading();
const { formRef, validate, restoreValidation } = useNaiveForm();
const { createRequiredRule, patternRules } = useFormRules();

const title = computed(() => {
  const titles: Record<NaiveUI.TableOperateType, string> = {
    add: $t('page.system.user.addUser'),
    edit: $t('page.system.user.editUser'),
    view: $t('common.view')
  };
  return titles[props.operateType];
});

/**
 * 用户表单模型：全局 UserOperateParams 暂未声明 remark，且部门/级别/主岗部门清空时为 null，
 * 这里在视图内补齐并放宽，提交时在边界断言为服务层参数。
 */
type UserFormModel = Omit<
  Api.System.UserOperateParams,
  'deptId' | 'userLevel' | 'mainPostDeptId'
> & {
  deptId?: number | null;
  userLevel?: number | null;
  mainPostDeptId?: number | null;
  remark?: string;
};

type Model = UserFormModel;

const model = ref<Model>(createDefaultModel());

const roleOptions = ref<CommonType.Option<CommonType.IdType>[]>([]);
const avatarUploadLoading = ref(false);

// 用户类型选项
const userTypeOptions = [
  { label: '普通用户', value: '普通用户' },
  { label: '部门经理', value: '部门经理' },
  { label: '分管领导', value: '分管领导' },
  { label: '部门负责人', value: '部门负责人' },
  { label: '公司负责人', value: '公司负责人' }
];

// 用户级别选项（1-10级）
const userLevelOptions = Array.from({ length: 10 }, (_, i) => ({
  label: `${i + 1}级`,
  value: i + 1
}));

// 学历选项
const educationOptions = [
  { label: '初中及以下', value: '初中及以下' },
  { label: '高中/中专', value: '高中/中专' },
  { label: '大专', value: '大专' },
  { label: '本科', value: '本科' },
  { label: '硕士', value: '硕士' },
  { label: '博士', value: '博士' }
];

function getDefaultAvatarBySex(sex: string | number | null | undefined) {
  const sexValue = Number(sex ?? -1);
  if (sexValue === 1) return defaultMaleAvatar;
  if (sexValue === 0) return defaultFemaleAvatar;
  return soybeanAvatar;
}

const avatarDisplayUrl = ref(getDefaultAvatarBySex('0'));

function createDefaultModel(): Model {
  return {
    deptId: null,
    userName: '',
    nickName: '',
    email: '',
    phonenumber: '',
    sex: '0',
    avatar: '',
    password: '',
    status: '0',
    roleIds: [],
    postIds: [],
    remark: '',
    // 新增扩展字段
    employeeNo: '',
    userLevel: null,
    education: '',
    address: '',
    idCard: '',
    userSignature: '',
    wechat: '',
    entryDate: '',
    formalDate: '',
    idCardFront: '',
    idCardBack: '',
    extUserType: '',
    mainPostDeptId: null,
    otherPostDeptIds: ''
  };
}

type RuleKey = Extract<keyof Model, 'userName' | 'nickName' | 'password' | 'status' | 'phonenumber' | 'roleIds'>;

const rules: Record<RuleKey, App.Global.FormRule[]> = {
  userName: [createRequiredRule($t('page.system.user.form.userName.required'))],
  nickName: [createRequiredRule($t('page.system.user.form.nickName.required'))],
  password: [{ ...patternRules.pwd, required: props.operateType === 'add' }],
  phonenumber: [patternRules.phone],
  status: [createRequiredRule($t('page.system.user.form.status.required'))],
  roleIds: [{ ...createRequiredRule('请选择角色'), type: 'array' }]
};

/**
 * GET /system/user/{id} 实际返回用户详情聚合（含 roleIds/postIds/roles/user），
 * 服务层泛型暂声明为 UserInfo，这里按真实契约在边界收窄。
 */
// 与全局 Api.System.AuthRole 同构（roles.roleKey 可选），额外承接 postIds；不再 extends UserInfo 以避免 roles 收窄冲突
interface UserInfoDetail extends Api.System.AuthRole {
  postIds?: number[];
}

async function getUserInfo(id: CommonType.IdType = '') {
  startLoading();
  const { error, data } = await fetchGetUserInfo(id);
  if (!error) {
    const detail = data as unknown as UserInfoDetail;
    model.value.roleIds = detail.roleIds;
    model.value.postIds = detail.postIds;
    avatarDisplayUrl.value = detail.user?.avatar || getDefaultAvatarBySex(model.value.sex);
    roleOptions.value = detail.roles.map(role => ({
      label: role.roleName,
      value: role.roleId
    }));
  }
  endLoading();
}

function handleUpdateModelWhenEdit() {
  model.value = createDefaultModel();

  if (props.operateType === 'add') {
    getUserInfo();
    // 全局 UserOperateParams.deptId 声明为 number，实际雪花 ID 为 string，编译期断言，运行时值不变
    model.value.deptId = props.deptId as number | null | undefined;
    avatarDisplayUrl.value = getDefaultAvatarBySex(model.value.sex);
    return;
  }

  if (props.operateType === 'edit' && props.rowData) {
    startDeptLoading();
    // 复制 rowData 到 model，同时处理新增字段
    const row = jsonClone(props.rowData);
    Object.assign(model.value, {
      userId: row.userId,
      deptId: row.deptId,
      userName: row.userName,
      nickName: row.nickName,
      email: row.email,
      phonenumber: row.phonenumber,
      sex: row.sex,
      avatar: row.avatar,
      status: row.status,
      remark: row.remark,
      // 新增扩展字段
      employeeNo: row.employeeNo || '',
      userLevel: row.userLevel || null,
      education: row.education || '',
      address: row.address || '',
      idCard: row.idCard || '',
      userSignature: row.userSignature || '',
      wechat: row.wechat || '',
      entryDate: row.entryDate || '',
      formalDate: row.formalDate || '',
      idCardFront: row.idCardFront || '',
      idCardBack: row.idCardBack || '',
      extUserType: row.extUserType || '',
      mainPostDeptId: row.mainPostDeptId || null,
      otherPostDeptIds: row.otherPostDeptIds || ''
    });
    model.value.password = '';
    getUserInfo(props.rowData.userId);
    endDeptLoading();
  }
}

function closeDrawer() {
  visible.value = false;
}

async function handleSubmit() {
  await validate();

  const {
    userId,
    deptId,
    userName,
    nickName,
    email,
    phonenumber,
    sex,
    avatar,
    password,
    status,
    roleIds,
    postIds,
    remark,
    employeeNo,
    userLevel,
    education,
    address,
    idCard,
    userSignature,
    wechat,
    entryDate,
    formalDate,
    idCardFront,
    idCardBack,
    extUserType,
    mainPostDeptId,
    otherPostDeptIds
  } = model.value;

  if (props.operateType === 'add') {
    const { error } = await fetchCreateUser({
      deptId,
      userName,
      password,
      nickName,
      email,
      phonenumber,
      sex,
      avatar,
      status,
      roleIds,
      postIds,
      remark,
      employeeNo,
      userLevel,
      education,
      address,
      idCard,
      userSignature,
      wechat,
      entryDate,
      formalDate,
      idCardFront,
      idCardBack,
      extUserType,
      mainPostDeptId,
      otherPostDeptIds
    } as unknown as Api.System.UserOperateParams);
    if (error) return;
  }

  if (props.operateType === 'edit') {
    const { error } = await fetchUpdateUser({
      userId,
      deptId,
      userName,
      nickName,
      email,
      phonenumber,
      sex,
      avatar,
      status,
      roleIds,
      postIds,
      remark,
      employeeNo,
      userLevel,
      education,
      address,
      idCard,
      userSignature,
      wechat,
      entryDate,
      formalDate,
      idCardFront,
      idCardBack,
      extUserType,
      mainPostDeptId,
      otherPostDeptIds
    } as unknown as Api.System.UserOperateParams);
    if (error) return;
  }

  window.$message?.success($t('common.updateSuccess'));
  closeDrawer();
  emit('submitted');
}

async function handleAvatarBeforeUpload(data: { file: UploadFileInfo }) {
  const file = data.file.file;
  if (!file) return false;

  if (!file.type.startsWith('image/')) {
    window.$message?.error('请上传图片格式文件');
    return false;
  }

  avatarUploadLoading.value = true;
  try {
    const { data: uploadData, error } = await fetchUploadFile(file);
    if (error) return false;
    model.value.avatar = String(uploadData.ossId);
    avatarDisplayUrl.value = uploadData.url;
    window.$message?.success('头像上传成功');
  } finally {
    avatarUploadLoading.value = false;
  }

  return false;
}

async function handleIdCardFrontUpload(data: { file: UploadFileInfo }) {
  const file = data.file.file;
  if (!file) return false;

  avatarUploadLoading.value = true;
  try {
    const { data: uploadData, error } = await fetchUploadFile(file);
    if (error) return false;
    model.value.idCardFront = String(uploadData.ossId);
    window.$message?.success('身份证正面上传成功');
  } finally {
    avatarUploadLoading.value = false;
  }

  return false;
}

async function handleIdCardBackUpload(data: { file: UploadFileInfo }) {
  const file = data.file.file;
  if (!file) return false;

  avatarUploadLoading.value = true;
  try {
    const { data: uploadData, error } = await fetchUploadFile(file);
    if (error) return false;
    model.value.idCardBack = String(uploadData.ossId);
    window.$message?.success('身份证反面上传成功');
  } finally {
    avatarUploadLoading.value = false;
  }

  return false;
}

async function handleUserSignatureUpload(data: { file: UploadFileInfo }) {
  const file = data.file.file;
  if (!file) return false;

  if (!file.type.startsWith('image/')) {
    window.$message?.error('请上传图片格式文件');
    return false;
  }

  avatarUploadLoading.value = true;
  try {
    const { data: uploadData, error } = await fetchUploadFile(file);
    if (error) return false;
    model.value.userSignature = uploadData.url ?? String(uploadData.ossId);
    window.$message?.success('签名图片上传成功');
  } finally {
    avatarUploadLoading.value = false;
  }

  return false;
}

function handleRemoveAvatar() {
  model.value.avatar = '';
  avatarDisplayUrl.value = getDefaultAvatarBySex(model.value.sex);
}

watch(
  () => model.value.sex,
  () => {
    if (!model.value.avatar) {
      avatarDisplayUrl.value = getDefaultAvatarBySex(model.value.sex);
    }
  }
);

watch(visible, () => {
  if (visible.value) {
    handleUpdateModelWhenEdit();
    restoreValidation();
  }
});
</script>

<template>
  <NDrawer v-model:show="visible" display-directive="show" :width="1200" class="max-w-90%">
    <NDrawerContent :title="title" :native-scrollbar="false" closable>
      <NSpin :show="loading">
        <NForm ref="formRef" :model="model" :rules="rules" label-placement="left" label-width="100px">
          <NGrid :cols="3" :x-gap="16" :y-gap="4">
            <!-- 账号（永远排在第一列：新增时可编辑，编辑时只读显示） -->
            <NGi>
              <NFormItem v-if="operateType === 'add'" :label="$t('page.system.user.userName')" path="userName">
                <NInput v-model:value="model.userName" :placeholder="$t('page.system.user.form.userName.required')" />
              </NFormItem>
              <NFormItem v-else label="账号">
                <NInput :value="model.userName" disabled />
              </NFormItem>
            </NGi>

            <!-- 密码（仅新增时显示，编辑模式下连列位一起隐藏，避免空占位） -->
            <NGi v-if="operateType === 'add'">
              <NFormItem :label="$t('page.system.user.password')" path="password">
                <NInput
                  v-model:value="model.password"
                  type="password"
                  show-password-on="click"
                  :input-props="{ autocomplete: 'off' }"
                  :placeholder="$t('page.system.user.form.password.required')"
                />
              </NFormItem>
            </NGi>

            <!-- 姓名（原昵称改为姓名） -->
            <NGi>
              <NFormItem :label="$t('page.system.user.nickName')" path="nickName">
                <NInput v-model:value="model.nickName" :placeholder="$t('page.system.user.form.nickName.required')" />
              </NFormItem>
            </NGi>

            <!-- 工号 -->
            <NGi>
              <NFormItem label="工号" path="employeeNo">
                <NInput v-model:value="model.employeeNo" placeholder="请输入工号" />
              </NFormItem>
            </NGi>

            <!-- 部门 -->
            <NGi>
              <NFormItem :label="$t('page.system.user.deptName')" path="deptId">
                <NTreeSelect
                  v-model:value="model.deptId"
                  :loading="deptLoading"
                  clearable
                  :options="deptData as []"
                  label-field="label"
                  key-field="id"
                  :default-expanded-keys="deptData?.length ? [deptData[0].id] : []"
                  :placeholder="$t('page.system.user.form.deptId.required')"
                />
              </NFormItem>
            </NGi>

            <!-- 主岗位公司部门 -->
            <NGi>
              <NFormItem label="主岗位公司部门" path="mainPostDeptId">
                <NTreeSelect
                  v-model:value="model.mainPostDeptId"
                  clearable
                  :options="deptData as []"
                  label-field="label"
                  key-field="id"
                  :default-expanded-keys="deptData?.length ? [deptData[0].id] : []"
                  placeholder="请选择主岗位公司部门"
                />
              </NFormItem>
            </NGi>

            <!-- 手机号码 -->
            <NGi>
              <NFormItem :label="$t('page.system.user.phonenumber')" path="phonenumber">
                <NInput
                  v-model:value="model.phonenumber"
                  :placeholder="$t('page.system.user.form.phonenumber.required')"
                />
              </NFormItem>
            </NGi>

            <!-- 邮箱 -->
            <NGi>
              <NFormItem :label="$t('page.system.user.email')" path="email">
                <NInput v-model:value="model.email" :placeholder="$t('page.system.user.form.email.required')" />
              </NFormItem>
            </NGi>

            <!-- 性别 -->
            <NGi>
              <NFormItem :label="$t('page.system.user.sex')" path="sex">
                <DictRadio
                  v-model:value="model.sex"
                  dict-code="sys_user_sex"
                  :placeholder="$t('page.system.user.form.sex.required')"
                />
              </NFormItem>
            </NGi>

            <!-- 岗位 -->
            <NGi>
              <NFormItem :label="$t('page.system.user.postIds')" path="postIds">
                <PostSelect v-model:value="model.postIds" :dept-id="model.deptId" multiple clearable />
              </NFormItem>
            </NGi>

            <!-- 角色 -->
            <NGi>
              <NFormItem :label="$t('page.system.user.roleIds')" path="roleIds">
                <NSelect
                  v-model:value="model.roleIds"
                  :loading="loading"
                  :options="roleOptions"
                  multiple
                  clearable
                  placeholder="请选择角色"
                />
              </NFormItem>
            </NGi>

            <!-- 状态 -->
            <NGi>
              <NFormItem :label="$t('page.system.user.status')" path="status">
                <DictRadio v-model:value="model.status" dict-code="sys_normal_disable" />
              </NFormItem>
            </NGi>

            <!-- 兼任岗位公司部门 -->
            <NGi :span="3">
              <NFormItem label="兼任岗位公司部门" path="otherPostDeptIds">
                <NInput
                  v-model:value="model.otherPostDeptIds"
                  type="textarea"
                  :rows="2"
                  placeholder="请输入兼任岗位公司部门ID，多个用逗号分隔"
                />
              </NFormItem>
            </NGi>

            <!-- 头像 -->
            <NGi :span="3">
              <NFormItem label="头像" path="avatar">
                <div class="flex items-center gap-12px">
                  <NAvatar :src="avatarDisplayUrl" :size="60" round />
                  <NUpload
                    accept=".jpg,.jpeg,.png,.gif,.webp"
                    :max="1"
                    :show-file-list="false"
                    @before-upload="handleAvatarBeforeUpload"
                  >
                    <NButton :loading="avatarUploadLoading">上传头像</NButton>
                  </NUpload>
                  <NButton quaternary type="warning" @click="handleRemoveAvatar">移除</NButton>
                </div>
              </NFormItem>
            </NGi>

            <!-- 个人信息 -->
            <NGi :span="3">
              <NDivider title-placement="left">个人信息</NDivider>
            </NGi>

            <!-- 用户级别 -->
            <NGi>
              <NFormItem label="用户级别" path="userLevel">
                <NSelect
                  v-model:value="model.userLevel"
                  :options="userLevelOptions"
                  placeholder="请选择用户级别"
                  clearable
                />
              </NFormItem>
            </NGi>

            <!-- 学历 -->
            <NGi>
              <NFormItem label="学历" path="education">
                <NSelect
                  v-model:value="model.education"
                  :options="educationOptions"
                  placeholder="请选择学历"
                  clearable
                />
              </NFormItem>
            </NGi>

            <!-- 用户类型 -->
            <NGi>
              <NFormItem label="用户类型" path="extUserType">
                <NSelect
                  v-model:value="model.extUserType"
                  :options="userTypeOptions"
                  placeholder="请选择用户类型"
                  clearable
                />
              </NFormItem>
            </NGi>

            <!-- 微信 -->
            <NGi>
              <NFormItem label="微信" path="wechat">
                <NInput v-model:value="model.wechat" placeholder="请输入微信号" />
              </NFormItem>
            </NGi>

            <!-- 入职日期 -->
            <NGi>
              <NFormItem label="入职日期" path="entryDate">
                <NDatePicker
                  v-model:formatted-value="model.entryDate"
                  type="date"
                  clearable
                  value-format="yyyy-MM-dd"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>

            <!-- 转正日期 -->
            <NGi>
              <NFormItem label="转正日期" path="formalDate">
                <NDatePicker
                  v-model:formatted-value="model.formalDate"
                  type="date"
                  clearable
                  value-format="yyyy-MM-dd"
                  style="width: 100%"
                />
              </NFormItem>
            </NGi>

            <!-- 身份证号 -->
            <NGi>
              <NFormItem label="身份证号" path="idCard">
                <NInput v-model:value="model.idCard" placeholder="请输入身份证号" />
              </NFormItem>
            </NGi>

            <!-- 身份证正面 -->
            <NGi>
              <NFormItem label="身份证正面" path="idCardFront">
                <NSpace vertical>
                  <NSpace align="center">
                    <img
                      v-if="model.idCardFront"
                      :src="model.idCardFront"
                      style="width: 120px; height: 80px; object-fit: cover; border: 1px solid #ddd; border-radius: 4px"
                      alt=""
                    />
                    <NUpload
                      accept=".jpg,.jpeg,.png"
                      :max="1"
                      :show-file-list="false"
                      @before-upload="handleIdCardFrontUpload"
                    >
                      <NButton size="small">上传身份证正面</NButton>
                    </NUpload>
                  </NSpace>
                </NSpace>
              </NFormItem>
            </NGi>

            <!-- 身份证反面 -->
            <NGi>
              <NFormItem label="身份证反面" path="idCardBack">
                <NSpace vertical>
                  <NSpace align="center">
                    <img
                      v-if="model.idCardBack"
                      :src="model.idCardBack"
                      style="width: 120px; height: 80px; object-fit: cover; border: 1px solid #ddd; border-radius: 4px"
                      alt=""
                    />
                    <NUpload
                      accept=".jpg,.jpeg,.png"
                      :max="1"
                      :show-file-list="false"
                      @before-upload="handleIdCardBackUpload"
                    >
                      <NButton size="small">上传身份证反面</NButton>
                    </NUpload>
                  </NSpace>
                </NSpace>
              </NFormItem>
            </NGi>

            <!-- 用户签名（图片上传） -->
            <NGi :span="3">
              <NFormItem label="用户签名" path="userSignature">
                <NSpace align="center">
                  <img
                    v-if="model.userSignature"
                    :src="model.userSignature"
                    style="
                      max-height: 100px;
                      max-width: 300px;
                      object-fit: contain;
                      border: 1px solid #ddd;
                      border-radius: 4px;
                      padding: 4px;
                      background: rgb(var(--container-bg-color));
                    "
                    alt="用户签名"
                  />
                  <NUpload
                    accept=".jpg,.jpeg,.png,.gif,.webp"
                    :max="1"
                    :show-file-list="false"
                    @before-upload="handleUserSignatureUpload"
                  >
                    <NButton :loading="avatarUploadLoading">上传签名图片</NButton>
                  </NUpload>
                  <NButton v-if="model.userSignature" quaternary type="warning" @click="model.userSignature = ''">
                    移除
                  </NButton>
                </NSpace>
              </NFormItem>
            </NGi>

            <!-- 地址 -->
            <NGi :span="3">
              <NFormItem label="地址" path="address">
                <NInput v-model:value="model.address" type="textarea" :rows="2" placeholder="请输入地址" />
              </NFormItem>
            </NGi>

            <!-- 备注 -->
            <NGi :span="3">
              <NFormItem :label="$t('page.system.user.remark')" path="remark">
                <NInput v-model:value="model.remark" :placeholder="$t('page.system.user.form.remark.required')" />
              </NFormItem>
            </NGi>
          </NGrid>
        </NForm>
      </NSpin>
      <template #footer>
        <NSpace :size="16">
          <NButton @click="closeDrawer">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleSubmit">{{ $t('common.save') }}</NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped></style>
