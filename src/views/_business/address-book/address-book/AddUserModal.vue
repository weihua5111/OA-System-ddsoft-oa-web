<script setup lang="tsx">
/**
 * 添加/编辑用户弹窗组件
 */
import { computed, onMounted, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NDatePicker,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NModal,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NUpload,
  useMessage
} from 'naive-ui';
import type { FormRules, UploadFileInfo } from 'naive-ui';
import {
  fetchCreateAddressBookUser,
  fetchGetDeptTree,
  fetchGetPoliticalList,
  fetchGetPostLevels,
  fetchGetUserPositions,
  fetchGetUserRoles,
  fetchGetUserTypes,
  fetchUpdateAddressBookUser
} from '@/service/api/address-book';
import type { AddressBookUser } from '@/service/api/address-book';
import { $t } from '@/locales';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import type { DeptItem } from '@/components/DeptSelectorModal.vue';

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'AddUserModal' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 用户数据（编辑时传入） */
  userData?: AddressBookUser | null;
}

const message = useMessage();

/** 表单引用 */
const formRef = ref<any>(null);

/** 提交loading */
const submitLoading = ref(false);

/** 头像上传loading */
const avatarLoading = ref(false);

/** 是否为编辑模式 */
const isEdit = computed(() => Boolean(props.userData?.id) || Boolean(props.userData?.userId));

/** 部门选择器 */
const deptSelectorVisible = ref(false);

/** 表单数据 */
const formData = ref<Partial<AddressBookUser>>({
  id: undefined,
  userId: undefined,
  loginName: '',
  userName: '',
  nickName: '',
  name: '',
  phonenumber: '',
  mobile: '',
  email: '',
  wechatId: '',
  photo: '',
  avatar: '',
  deptId: undefined,
  deptName: '',
  officeId: undefined,
  officeName: '',
  post: undefined,
  position: '',
  positionName: '',
  userType: undefined,
  loginFlag: '1',
  onTheJob: '1',
  sex: undefined,
  cardId: '',
  birthday: '',
  nativePlace: '',
  currentAddress: '',
  homeAddress: '',
  maritalStatus: undefined,
  political: undefined,
  degree: undefined,
  profession: '',
  workerDate: '',
  joinDate: '',
  roleIdList: [],
  companyId: undefined,
  companyName: '',
  no: '',
  grade: 1,
  postLevel: undefined,
  sortNum: 0
});

/** 表单验证规则 */
const rules: FormRules = {
  name: [{ required: true, message: '请输入用户名称', trigger: 'blur' }],
  nickName: [{ required: true, message: '请输入用户昵称', trigger: 'blur' }],
  loginName: [{ required: true, message: '请输入登录账号', trigger: 'blur' }],
  mobile: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号', trigger: 'blur' }
  ],
  email: [{ type: 'email', message: '请输入正确的邮箱', trigger: 'blur' }],
  deptId: [{ required: true, message: '请选择部门', trigger: 'change' }]
};

/** 部门选项（value 兼容后端字符串雪花 ID） */
interface DeptOptionNode {
  value: number | string;
  label: string;
  children?: DeptOptionNode[];
}
const deptOptions = ref<DeptOptionNode[]>([]);

/** 岗位选项 */
const positionOptions = ref<Array<{ value: string; label: string }>>([]);

/** 岗位级别选项 */
const postLevelOptions = ref<Array<{ value: string; label: string }>>([]);

/** 用户类型选项 */
const userTypeOptions = ref<Array<{ value: string; label: string }>>([]);

/** 政治面貌选项 */
const politicalOptions = ref<Array<{ value: string; label: string }>>([]);

/** 角色选项 */
const roleOptions = ref<Array<{ id: number; name: string }>>([]);

/** 角色选项（用于NSelect） */
const roleSelectOptions = computed(() => roleOptions.value.map(r => ({ value: r.id, label: r.name })));

/** 加载选项数据 */
async function loadOptions() {
  try {
    // 加载部门树（不传 parentId 获取所有顶级部门）
    const { data: deptData } = await fetchGetDeptTree();
    if (deptData) {
      deptOptions.value = transformDeptOptions(deptData);
    }

    // 加载岗位（API 泛型声明为 R 信封，flat 解包后运行时为字典数组，边界处按实际载荷收敛类型）
    const { data: positionBody } = await fetchGetUserPositions();
    if (positionBody) {
      const positionData = positionBody as unknown as Array<{ value: string; name: string }>;
      positionOptions.value = positionData.map(item => ({
        value: item.value,
        label: item.name
      }));
    }

    // 加载岗位级别
    const { data: postLevelBody } = await fetchGetPostLevels();
    if (postLevelBody) {
      const postLevelData = postLevelBody as unknown as Array<{ value: string; name: string }>;
      postLevelOptions.value = postLevelData.map(item => ({
        value: item.value,
        label: item.name
      }));
    }

    // 加载用户类型
    const { data: userTypeBody } = await fetchGetUserTypes();
    if (userTypeBody) {
      const userTypeData = userTypeBody as unknown as Array<{ value: string; name: string }>;
      userTypeOptions.value = userTypeData.map(item => ({
        value: item.value,
        label: item.name
      }));
    }

    // 加载政治面貌
    const { data: politicalBody } = await fetchGetPoliticalList();
    if (politicalBody) {
      const politicalData = politicalBody as unknown as Array<{ value: string; name: string }>;
      politicalOptions.value = politicalData.map(item => ({
        value: item.value,
        label: item.name
      }));
    }

    // 加载角色
    const { data: roleData } = await fetchGetUserRoles();
    if (roleData) {
      // 适配返回格式：可能是数组或 { code, data } 结构
      const roles = Array.isArray(roleData) ? roleData : (roleData as any)?.data || [];
      roleOptions.value = roles;
    }
  } catch (err) {
    console.error('加载选项失败', err);
  }
}

/** 转换部门选项 - 适配 Hutool Tree 格式 */
function transformDeptOptions(data: any[]): DeptOptionNode[] {
  return (data || []).map(item => {
    const nodeId = item.id || item.deptId;
    // 优先使用 label（Hutool Tree 格式），其次 name 或 deptName
    const nodeName = item.label || item.name || item.deptName || '未知部门';
    const nodeChildren = item.children || [];

    return {
      value: nodeId,
      label: nodeName,
      children: nodeChildren.length > 0 ? transformDeptOptions(nodeChildren) : undefined
    };
  });
}

/** 初始化表单数据 */
function initFormData() {
  if (props.userData) {
    // 编辑模式
    formData.value = {
      ...formData.value,
      ...props.userData
    };
  } else {
    // 新增模式
    formData.value = {
      loginName: '',
      userName: '',
      nickName: '',
      name: '',
      phonenumber: '',
      mobile: '',
      email: '',
      wechatId: '',
      photo: '',
      avatar: '',
      deptId: undefined,
      deptName: '',
      officeId: undefined,
      officeName: '',
      post: undefined,
      position: '',
      positionName: '',
      userType: undefined,
      loginFlag: '1',
      onTheJob: '1',
      sex: undefined,
      cardId: '',
      birthday: '',
      nativePlace: '',
      currentAddress: '',
      homeAddress: '',
      maritalStatus: undefined,
      political: undefined,
      degree: undefined,
      profession: '',
      workerDate: '',
      joinDate: '',
      roleIdList: [],
      companyId: undefined,
      companyName: '',
      no: '',
      grade: 1,
      postLevel: undefined,
      sortNum: 0
    };
  }
}

/** 提交表单 */
async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  submitLoading.value = true;

  try {
    const data = { ...formData.value };

    // 处理岗位
    if (data.post && typeof data.post === 'string') {
      // 已经是字符串值
    }

    // 历史代码按 R 信封（code/msg）读取返回值；flat 请求的静态类型为信封包装，
    // 这里仅在调用边界做类型收敛，运行时访问路径保持不变。
    let result: { code: number; msg?: string } | undefined;
    if (isEdit.value) {
      result = (await fetchUpdateAddressBookUser(data)) as unknown as { code: number; msg?: string };
    } else {
      result = (await fetchCreateAddressBookUser(data)) as unknown as { code: number; msg?: string };
    }

    if (result?.code === 200 || result?.code === 0) {
      message.success(isEdit.value ? '修改成功' : '新增成功');
      emit('submitted');
      handleClose();
    } else {
      message.error(result?.msg || '操作失败');
    }
  } catch (err) {
    console.error('提交失败', err);
    message.error('操作失败');
  } finally {
    submitLoading.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
  emit('cancel');
}

/** 头像上传前 */
function beforeAvatarUpload(options: { file: File }) {
  const isImage = options.file.type.startsWith('image/');
  if (!isImage) {
    message.error('只能上传图片文件');
    return false;
  }
  const isLt2M = options.file.size / 1024 / 1024 < 2;
  if (!isLt2M) {
    message.error('头像大小不能超过 2MB');
    return false;
  }
  return true;
}

/** 头像上传成功（NUpload finish 回调入参为 { file, event }，历史实现按响应体读取，保持原访问方式） */
function handleAvatarSuccess(finishOptions: unknown) {
  const result = finishOptions as {
    code: number;
    msg?: string;
    data?: { relativeUrl?: string; url?: string };
  };
  if (result.code === 200 || result.code === 0) {
    formData.value.photo = result.data?.relativeUrl || result.data?.url || '';
    message.success('上传成功');
  } else {
    message.error(result.msg || '上传失败');
  }
  avatarLoading.value = false;
}

/** 上传请求头：在脚本中访问 window，避免模板类型检查取不到全局变量 */
function getUploadHeaders(): Record<string, string> {
  return { Authorization: `Bearer ${window.localStorage?.getItem('token') || ''}` };
}

/** 删除头像 */
function handleRemoveAvatar() {
  formData.value.photo = '';
  formData.value.avatar = '';
}

/** 打开部门选择器 */
function handleOpenDeptSelector() {
  deptSelectorVisible.value = true;
}

/** 部门选择回调 */
function handleDeptSelect(depts: DeptItem[]) {
  if (depts.length > 0) {
    // AddressBookUser 历史声明为 number，部门树主键实际可能是字符串雪花 ID；
    // 仅在赋值边界收敛类型，原样透传不做 Number 转换以免丢精度。
    formData.value.deptId = depts[0].id as number;
    formData.value.deptName = depts[0].name;
    formData.value.officeId = depts[0].id as number;
    formData.value.officeName = depts[0].name;
  }
  deptSelectorVisible.value = false;
}

/** 监听visible变化 */
watch(
  () => props.visible,
  newVal => {
    if (newVal) {
      initFormData();
      loadOptions();
    }
  }
);

/** 监听userData变化 */
watch(
  () => props.userData,
  () => {
    if (props.visible) {
      initFormData();
    }
  },
  { deep: true }
);
</script>

<template>
  <NModal
    :show="visible"
    :z-index="2100"
    preset="card"
    :title="isEdit ? '编辑用户' : '新增用户'"
    class="add-user-modal"
    :style="{ width: '900px', maxHeight: '90vh' }"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    :content-style="{ overflow: 'auto' }"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <NForm ref="formRef" :model="formData" :rules="rules" label-placement="top" class="user-form">
      <NGrid :cols="3" :x-gap="16" :y-gap="16">
        <!-- 基本信息 -->
        <NGridItem :span="3">
          <div class="form-section-title">基本信息</div>
        </NGridItem>

        <NGridItem>
          <NFormItem label="用户名称" path="name" required>
            <NInput v-model:value="formData.name" placeholder="请输入用户名称" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="用户昵称" path="nickName" required>
            <NInput v-model:value="formData.nickName" placeholder="请输入用户昵称" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="登录账号" path="loginName" :disabled="isEdit">
            <NInput v-model:value="formData.loginName" placeholder="请输入登录账号" :disabled="isEdit" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="工号" path="no">
            <NInput v-model:value="formData.no" placeholder="请输入工号" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="性别" path="sex">
            <NSelect
              v-model:value="formData.sex"
              placeholder="请选择性别"
              :options="[
                { value: '0', label: '男' },
                { value: '1', label: '女' }
              ]"
              clearable
            />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="排序号" path="sortNum">
            <NInputNumber v-model:value="formData.sortNum" :min="0" :max="9999" placeholder="排序号" />
          </NFormItem>
        </NGridItem>

        <!-- 联系方式 -->
        <NGridItem :span="3">
          <div class="form-section-title">联系方式</div>
        </NGridItem>

        <NGridItem>
          <NFormItem label="手机号码" path="mobile" required>
            <NInput v-model:value="formData.mobile" placeholder="请输入手机号码" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="邮箱" path="email">
            <NInput v-model:value="formData.email" placeholder="请输入邮箱" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="微信号" path="wechatId">
            <NInput v-model:value="formData.wechatId" placeholder="请输入微信号" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="座机" path="phonenumber">
            <NInput v-model:value="formData.phonenumber" placeholder="请输入座机号码" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="现住址" path="currentAddress">
            <NInput v-model:value="formData.currentAddress" placeholder="请输入现住址" />
          </NFormItem>
        </NGridItem>

        <!-- 组织信息 -->
        <NGridItem :span="3">
          <div class="form-section-title">组织信息</div>
        </NGridItem>

        <NGridItem>
          <NFormItem label="部门" path="deptId" required>
            <NInput
              :value="formData.deptName || formData.officeName || ''"
              placeholder="请选择部门"
              readonly
              @click="handleOpenDeptSelector"
            />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="岗位" path="post">
            <NSelect v-model:value="formData.post" placeholder="请选择岗位" :options="positionOptions" clearable />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="岗位级别" path="postLevel">
            <NSelect
              v-model:value="formData.postLevel"
              placeholder="请选择岗位级别"
              :options="postLevelOptions"
              clearable
            />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="用户类型" path="userType">
            <NSelect
              v-model:value="formData.userType"
              placeholder="请选择用户类型"
              :options="userTypeOptions"
              clearable
            />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="职级" path="grade">
            <NSelect
              v-model:value="formData.grade"
              placeholder="请选择职级"
              :options="[
                { value: 1, label: '一级' },
                { value: 2, label: '二级' },
                { value: 3, label: '三级' },
                { value: 4, label: '四级' }
              ]"
              clearable
            />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="是否允许登录" path="loginFlag">
            <NSwitch v-model:value="formData.loginFlag" checked-value="1" unchecked-value="0" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="在职状态" path="onTheJob">
            <NSelect
              v-model:value="formData.onTheJob"
              placeholder="请选择在职状态"
              :options="[
                { value: '1', label: '在职' },
                { value: '0', label: '离职' },
                { value: '2', label: '挂起' }
              ]"
            />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="角色" path="roleIdList">
            <NSelect
              v-model:value="formData.roleIdList"
              placeholder="请选择角色"
              :options="roleSelectOptions"
              multiple
              clearable
            />
          </NFormItem>
        </NGridItem>

        <!-- 个人信息 -->
        <NGridItem :span="3">
          <div class="form-section-title">个人信息</div>
        </NGridItem>

        <NGridItem>
          <NFormItem label="身份证号" path="cardId">
            <NInput v-model:value="formData.cardId" placeholder="请输入身份证号" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="籍贯" path="nativePlace">
            <NInput v-model:value="formData.nativePlace" placeholder="请输入籍贯" />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="婚姻状态" path="maritalStatus">
            <NSelect
              v-model:value="formData.maritalStatus"
              placeholder="请选择婚姻状态"
              :options="[
                { value: '0', label: '未婚' },
                { value: '1', label: '已婚' },
                { value: '2', label: '离异' },
                { value: '3', label: '丧偶' }
              ]"
              clearable
            />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="政治面貌" path="political">
            <NSelect
              v-model:value="formData.political"
              placeholder="请选择政治面貌"
              :options="politicalOptions"
              clearable
            />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="学历" path="degree">
            <NSelect
              v-model:value="formData.degree"
              placeholder="请选择学历"
              :options="[
                { value: '6', label: '博士' },
                { value: '5', label: '硕士' },
                { value: '4', label: '本科' },
                { value: '3', label: '大专' },
                { value: '2', label: '高中' },
                { value: '1', label: '中专' },
                { value: '0', label: '初中及以下' }
              ]"
              clearable
            />
          </NFormItem>
        </NGridItem>

        <NGridItem>
          <NFormItem label="专业" path="profession">
            <NInput v-model:value="formData.profession" placeholder="请输入专业" />
          </NFormItem>
        </NGridItem>

        <!-- 头像 -->
        <NGridItem :span="3">
          <div class="form-section-title">头像</div>
        </NGridItem>

        <NGridItem :span="3">
          <div class="avatar-upload-wrapper">
            <NUpload
              action="/api/common/upload?direName=userAvatar"
              :headers="getUploadHeaders()"
              :show-file-list="false"
              :before-upload="beforeAvatarUpload"
              @finish="handleAvatarSuccess"
            >
              <div v-if="formData.photo" class="avatar-preview">
                <img :src="`/api${formData.photo}`" alt="avatar" />
                <div class="avatar-mask">
                  <NButton size="small" @click.stop>重新上传</NButton>
                  <NButton size="small" type="error" @click.stop="handleRemoveAvatar">删除</NButton>
                </div>
              </div>
              <div v-else class="avatar-placeholder">
                <i class="i-tabler:plus" />
                <span>上传头像</span>
              </div>
            </NUpload>
          </div>
        </NGridItem>
      </NGrid>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitLoading" @click="handleSubmit">
          {{ isEdit ? '保存' : '新增' }}
        </NButton>
      </NSpace>
    </template>

    <!-- 部门选择器 -->
    <DeptSelectorModal
      v-model:visible="deptSelectorVisible"
      :single="true"
      :model-value="
        formData.deptId
          ? [
              {
                id: formData.deptId,
                key: formData.deptId,
                name: formData.deptName || '',
                title: formData.deptName || ''
              }
            ]
          : []
      "
      @confirm="handleDeptSelect"
    />
  </NModal>
</template>

<style scoped lang="scss">
.add-user-modal {
  :deep(.n-card__content) {
    max-height: calc(90vh - 120px);
    overflow-y: auto;
  }
}

.user-form {
  padding: 8px 0;
}

.form-section-title {
  font-size: 14px;
  font-weight: 600;
  color: #34365f;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  margin-bottom: 8px;
}

.avatar-upload-wrapper {
  .avatar-preview {
    position: relative;
    width: 120px;
    height: 120px;
    border-radius: 8px;
    overflow: hidden;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .avatar-mask {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 8px;
      opacity: 0;
      transition: opacity 0.3s;
    }

    &:hover .avatar-mask {
      opacity: 1;
    }
  }

  .avatar-placeholder {
    width: 120px;
    height: 120px;
    border: 2px dashed var(--line-color);
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: border-color 0.3s;

    &:hover {
      border-color: #18a058;
    }

    i {
      font-size: 32px;
      color: var(--text-3);
      margin-bottom: 8px;
    }

    span {
      font-size: 14px;
      color: var(--text-2);
    }
  }
}

/* 暗色主题适配（20261228-chenweihua）：分组标题的 #34365f 是深藏青，暗色底上不可读，改走 --text-1 */
html.dark .form-section-title {
  color: var(--text-1);
}
</style>
