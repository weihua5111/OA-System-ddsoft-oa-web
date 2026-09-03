<script setup lang="ts">
/**
 * 个人档案页面
 * FlowEngine 人事管理模块
 * 功能：用户信息展示编辑、学历/工作/家庭信息管理、二维码查看、IM集成等
 */
import { defineOptions } from 'vue';
import { ref, reactive, computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NCard,
  NAvatar,
  NTag,
  NButton,
  NSpace,
  NTabs,
  NTabPane,
  NIcon,
  NInput,
  NSelect,
  NDatePicker,
  NTable,
  NTooltip,
  NModal,
  NUpload,
  NSpin,
  NGrid,
  NGi,
  NAlert,
  useMessage,
  useDialog,
  useLoadingBar,
  type UploadFileInfo
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  CreateOutline,
  AddOutline,
  CheckmarkOutline,
  PersonOutline,
  SettingsOutline,
  CloudUploadOutline,
  CameraOutline,
  KeyOutline,
  ShieldCheckmarkOutline,
  TimeOutline,
  CalendarOutline,
  MailOutline,
  ChatbubblesOutline,
  GlobeOutline,
  BusinessOutline,
  LogOutOutline,
  HomeOutline,
  SchoolOutline
} from '@vicons/ionicons5';;;

import { useAuthStore } from '@/store/modules/auth';
import {
  fetchUserArchive,
  saveUserInfo,
  saveUserDegree,
  saveUserWork,
  saveHomePerson,
  saveOrderMessage,
  fetchUserQrCode,
  resetUserPassword,
  uploadUserAvatar
} from '@/service/api/modules/personnel';
import type {
  UserArchiveVO,
  UserDegree,
  UserJobInfo,
  UserContactPerson,
  UserOtherInfo,
  UserInfoForm,
  FileInfo
} from '@/types/api/personnel';
import UserQRCode from './components/UserQRCode.vue';

defineOptions({ name: 'PersonalFiles' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const loadingBar = useLoadingBar();
const authStore = useAuthStore();

const uploadUrl = '/api/fe/FileUploadServer/uploadFile';
const uploadHeaders = {
  Authorization: `Bearer ${localStorage.getItem('token') || ''}`
};

// 当前用户ID
const userId = computed(() => {
  const routeId = route.query.id as string;
  return routeId || authStore.userInfo.user?.userId?.toString() || '1';
});

// 编辑状态标志
const editBtnFlag = ref(false);
const infoFlag = ref(true);
const eduFlag = ref(true);
const workFlag = ref(true);
const contactsFlag = ref(true);
const otherFlag = ref(true);

// Tab
const activeTab = ref('basic');

// 弹窗状态
const showQrCode = ref(false);
const showAvatarUpload = ref(false);
const showLogoutConfirm = ref(false);

// 用户信息
const userInfo = ref<UserArchiveVO>({});
const companyName = ref('');
const secretary = ref('未知');

// 日期时间戳（用于NDatePicker）
const birthdayTimestamp = ref<number | null>(null);

// 字典选项数据
const selectData = reactive<{
  sexOptions: { key: string; label: string }[];
  marrOptions: { key: string; label: string }[];
  eduOptions: { key: string; label: string }[];
}>({
  sexOptions: [
    { key: '0', label: '未知' },
    { key: '1', label: '男' },
    { key: '2', label: '女' },
  ],
  marrOptions: [
    { key: '0', label: '未婚' },
    { key: '1', label: '已婚' },
    { key: '2', label: '离异' },
    { key: '3', label: '丧偶' },
  ],
  eduOptions: [
    { key: '10', label: '博士' },
    { key: '11', label: '硕士' },
    { key: '12', label: '本科' },
    { key: '13', label: '专科' },
    { key: '14', label: '高中' },
    { key: '15', label: '中专' },
    { key: '16', label: '初中' },
    { key: '17', label: '小学' },
  ],
});

// 显示用的选择数据
const infoSelectData = reactive({
  sex: '',
  birthday: '',
  degree: '',
  maritalStatus: '',
  post: '',
  postLevel: '',
});

// 基本信息表单
const infoForm = reactive<UserInfoForm>({
  name: '',
  no: '',
  mobile: '',
  cardId: '',
  nativePlace: '',
  email: '',
  currentAddress: '',
  homeAddress: '',
  maritalStatus: '',
  profession: '',
  sex: '',
  wechatId: '',
  entryDate: '',
  entryYear: '',
  birthday: '',
  degree: '',
  post: '',
  postLevel: '',
});

// 学历信息时间戳
const eduStartTimestamps = ref<(number | null)[]>([]);
const eduEndTimestamps = ref<(number | null)[]>([]);

// 学历信息
const eduForm = ref<UserDegree[]>([]);

// 工作信息时间戳
const workStartTimestamps = ref<(number | null)[]>([]);
const workEndTimestamps = ref<(number | null)[]>([]);

// 工作信息
const workForm = ref<UserJobInfo[]>([]);

// 家庭联系人
const contactsForm = ref<UserContactPerson[]>([]);

// 其他信息
const otherForm = ref<UserOtherInfo[]>([]);

// 创建空对象工厂函数
function createEmptyDegree(): UserDegree {
  return {
    userId: userId.value,
    stratDate: '',
    endDate: '',
    school: '',
    profession: '',
    educationalLevel: '',
    certificat: '',
    remarks: '',
    dataFileList: [],
  };
}

function createEmptyWork(): UserJobInfo {
  return {
    userId: userId.value,
    stratDate: '',
    endDate: '',
    unitName: '',
    certificate: '',
    post: '',
    remarks: '',
  };
}

function createEmptyContact(): UserContactPerson {
  return {
    userId: userId.value,
    name: '',
    sex: '',
    age: undefined,
    relation: '',
    phone: '',
    address: '',
  };
}

function createEmptyOther(): UserOtherInfo {
  return {
    userId: userId.value,
    address: '',
    certificat: '',
    otherCertificates: '',
    bankCard: '',
    socialCard: '',
    other: '',
  };
}

// 计算司龄
function calculateSecretary(entryDate: string | undefined): string {
  if (!entryDate) return '未知';
  const entry = new Date(entryDate);
  const now = new Date();
  const years = now.getFullYear() - entry.getFullYear();
  const months = now.getMonth() - entry.getMonth();
  const totalMonths = years * 12 + months;

  if (totalMonths < 0) return '0个月';
  const y = Math.floor(totalMonths / 12);
  const m = totalMonths % 12;
  if (y === 0) return `${m}个月`;
  if (m === 0) return `${y}年`;
  return `${y}年${m}个月`;
}

// 格式化性别
function formatSex(sex: string | undefined): string {
  if (!sex) return '未知';
  const map: Record<string, string> = {
    '0': '未知',
    '1': '男',
    '2': '女',
  };
  return map[sex] || '未知';
}

// 加载数据
async function loadData() {
  loadingBar.start();
  try {
    const res = await fetchUserArchive(userId.value);
    const data = res.data || res;

    userInfo.value = data;
    companyName.value = data.company?.name || '';

    // 基本信息
    infoForm.name = data.name || '';
    infoForm.no = data.no || '';
    infoForm.mobile = data.mobile || data.phone || '';
    infoForm.cardId = data.idCard || data.cardId || '';
    infoForm.nativePlace = data.nativePlace || '';
    infoForm.email = data.email || '';
    infoForm.currentAddress = data.currentAddress || '';
    infoForm.homeAddress = data.homeAddress || '';
    infoForm.maritalStatus = data.maritalStatus || '';
    infoForm.profession = data.profession || '';
    infoForm.sex = data.sex || data.gender || '';
    infoForm.wechatId = data.wechatId || '';
    infoForm.entryDate = data.entryDate || '';
    infoForm.entryYear = data.entryYear || '';
    infoForm.birthday = data.birthday || '';
    infoForm.degree = data.degree || data.education || '';
    infoForm.post = data.post || data.postName || '';
    infoForm.postLevel = data.postLevel || '';

    // 日期处理
    if (data.birthday) {
      birthdayTimestamp.value = new Date(data.birthday).getTime();
    }

    // 计算司龄
    secretary.value = calculateSecretary(data.entryDate);

    // 选择数据映射
    infoSelectData.sex = selectData.sexOptions.find(o => o.key === data.sex)?.label || '';
    infoSelectData.degree = selectData.eduOptions.find(o => o.key === data.degree)?.label || '';
    infoSelectData.maritalStatus = selectData.marrOptions.find(o => o.key === data.maritalStatus)?.label || '';
    infoSelectData.post = data.post || '';
    infoSelectData.postLevel = data.postLevel || '';

    // 子表数据
    if (data.userDegreeList?.length) {
      eduForm.value = data.userDegreeList.map(item => ({ ...item, userId: userId.value }));
      eduStartTimestamps.value = eduForm.value.map(item =>
        item.stratDate ? new Date(item.stratDate).getTime() : null
      );
      eduEndTimestamps.value = eduForm.value.map(item =>
        item.endDate ? new Date(item.endDate).getTime() : null
      );
    } else {
      eduForm.value = [createEmptyDegree()];
      eduStartTimestamps.value = [null];
      eduEndTimestamps.value = [null];
    }

    if (data.userJobInfoList?.length) {
      workForm.value = data.userJobInfoList.map(item => ({ ...item, userId: userId.value }));
      workStartTimestamps.value = workForm.value.map(item =>
        item.stratDate ? new Date(item.stratDate).getTime() : null
      );
      workEndTimestamps.value = workForm.value.map(item =>
        item.endDate ? new Date(item.endDate).getTime() : null
      );
    } else {
      workForm.value = [createEmptyWork()];
      workStartTimestamps.value = [null];
      workEndTimestamps.value = [null];
    }

    if (data.userContactPersonList?.length) {
      contactsForm.value = data.userContactPersonList.map(item => ({ ...item, userId: userId.value }));
    } else {
      contactsForm.value = [createEmptyContact()];
    }

    if (data.userOtherInfoList?.length) {
      otherForm.value = data.userOtherInfoList.map(item => ({ ...item, userId: userId.value }));
    } else {
      otherForm.value = [createEmptyOther()];
    }

    // 判断是否为自己的档案
    if (authStore.userInfo.user?.userId?.toString() === userId.value) {
      editBtnFlag.value = true;
    }
  } catch (error) {
    console.error('加载数据失败:', error);
    message.error('加载数据失败');
  } finally {
    loadingBar.finish();
  }
}

// 保存基本信息
async function handleSaveInfo() {
  if (!validateBasicInfo()) return;

  loadingBar.start();
  try {
    await saveUserInfo({
      ...infoForm,
      userId: userId.value,
    } as Record<string, unknown>);
    message.success('保存成功');
    infoFlag.value = true;
    loadData();
  } catch (error) {
    message.error('保存失败');
  } finally {
    loadingBar.finish();
  }
}

// 验证基本信息
function validateBasicInfo(): boolean {
  const mobileRules = /^1[3-9]\d{9}$/;
  const idCardRules = /^(([1-9][0-9]{5}(19|20)[0-9]{2}((0[1-9])|(1[0-2]))([0-2][1-9]|10|20|30|31)[0-9]{3}([0-9]|X|x))|([1-9][0-9]{5}[0-9]{2}((0[1-9])|(1[0-2]))([0-2][1-9]|10|20|30|31)[0-9]{3}))$/;
  const emailRules = /^\w[-\w.+]*@([A-Za-z0-9][-A-Za-z0-9]+\.)+[A-Za-z]{2,14}$/;

  if (infoForm.mobile && !mobileRules.test(infoForm.mobile)) {
    message.error('手机号码格式错误');
    return false;
  }

  if (infoForm.cardId && !idCardRules.test(infoForm.cardId)) {
    message.error('身份证号码格式错误');
    return false;
  }

  if (infoForm.email && !emailRules.test(infoForm.email)) {
    message.error('邮箱格式错误');
    return false;
  }

  return true;
}

// 保存学历信息
async function handleSaveEdu() {
  loadingBar.start();
  try {
    await saveUserDegree({
      userDegreeList: eduForm.value.map(item => ({
        ...item,
        userId: userId.value,
      })),
    });
    message.success('保存成功');
    eduFlag.value = true;
    loadData();
  } catch (error) {
    message.error('保存失败');
  } finally {
    loadingBar.finish();
  }
}

// 保存工作信息
async function handleSaveWork() {
  loadingBar.start();
  try {
    await saveUserWork({
      userJobInfoList: workForm.value.map(item => ({
        ...item,
        userId: userId.value,
      })),
    });
    message.success('保存成功');
    workFlag.value = true;
    loadData();
  } catch (error) {
    message.error('保存失败');
  } finally {
    loadingBar.finish();
  }
}

// 保存家庭联系人
async function handleSaveContacts() {
  loadingBar.start();
  try {
    await saveHomePerson({
      userContactPersonList: contactsForm.value.map(item => ({
        ...item,
        userId: userId.value,
      })),
    });
    message.success('保存成功');
    contactsFlag.value = true;
    loadData();
  } catch (error) {
    message.error('保存失败');
  } finally {
    loadingBar.finish();
  }
}

// 保存其他信息
async function handleSaveOther() {
  loadingBar.start();
  try {
    await saveOrderMessage({
      userOtherInfoList: otherForm.value.map(item => ({
        ...item,
        userId: userId.value,
      })),
    });
    message.success('保存成功');
    otherFlag.value = true;
    loadData();
  } catch (error) {
    message.error('保存失败');
  } finally {
    loadingBar.finish();
  }
}

// 新建学历
function handleAddEdu() {
  eduForm.value.push(createEmptyDegree());
  const lastIndex = eduForm.value.length - 1;
  eduStartTimestamps.value.push(null);
  eduEndTimestamps.value.push(null);
}

// 新建工作
function handleAddWork() {
  workForm.value.push(createEmptyWork());
  workStartTimestamps.value.push(null);
  workEndTimestamps.value.push(null);
}

// 新建家庭联系人
function handleAddContacts() {
  contactsForm.value.push(createEmptyContact());
}

// 新建其他信息
function handleAddOther() {
  otherForm.value.push(createEmptyOther());
}

// 删除学历
function handleDeleteEdu(index: number) {
  eduForm.value.splice(index, 1);
  eduStartTimestamps.value.splice(index, 1);
  eduEndTimestamps.value.splice(index, 1);
}

// 删除工作
function handleDeleteWork(index: number) {
  workForm.value.splice(index, 1);
  workStartTimestamps.value.splice(index, 1);
  workEndTimestamps.value.splice(index, 1);
}

// 删除联系人
function handleDeleteContacts(index: number) {
  contactsForm.value.splice(index, 1);
}

// 删除其他信息
function handleDeleteOther(index: number) {
  otherForm.value.splice(index, 1);
}

// 日期变更处理
function handleBirthdayChange(timestamp: number | null) {
  if (timestamp) {
    infoForm.birthday = formatDate(timestamp);
  } else {
    infoForm.birthday = '';
  }
}

function handleEduStartChange(timestamp: number | null, index: number) {
  if (timestamp) {
    eduForm.value[index].stratDate = formatDate(timestamp);
  } else {
    eduForm.value[index].stratDate = '';
  }
}

function handleEduEndChange(timestamp: number | null, index: number) {
  if (timestamp) {
    eduForm.value[index].endDate = formatDate(timestamp);
  } else {
    eduForm.value[index].endDate = '';
  }
}

function handleWorkStartChange(timestamp: number | null, index: number) {
  if (timestamp) {
    workForm.value[index].stratDate = formatDate(timestamp);
  } else {
    workForm.value[index].stratDate = '';
  }
}

function handleWorkEndChange(timestamp: number | null, index: number) {
  if (timestamp) {
    workForm.value[index].endDate = formatDate(timestamp);
  } else {
    workForm.value[index].endDate = '';
  }
}

function handleDegreeChange(value: string) {
  const opt = selectData.eduOptions.find(o => o.key === value);
  infoSelectData.degree = opt?.label || '';
}

function handleMaritalChange(value: string) {
  const opt = selectData.marrOptions.find(o => o.key === value);
  infoSelectData.maritalStatus = opt?.label || '';
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// 学历表格列
const eduColumns: DataTableColumns<UserDegree> = [
  {
    title: '开始时间',
    key: 'stratDate',
    width: 130,
    render: (row, index) => {
      if (!eduFlag.value) {
        return h(NDatePicker, {
          value: eduStartTimestamps.value[index] || null,
          type: 'date',
          format: 'yyyy-MM-dd',
          clearable: true,
          style: 'width: 100%',
          onUpdateValue: (ts: number) => handleEduStartChange(ts, index)
        });
      }
      return row.stratDate || '-';
    }
  },
  {
    title: '结束时间',
    key: 'endDate',
    width: 130,
    render: (row, index) => {
      if (!eduFlag.value) {
        return h(NDatePicker, {
          value: eduEndTimestamps.value[index] || null,
          type: 'date',
          format: 'yyyy-MM-dd',
          clearable: true,
          style: 'width: 100%',
          onUpdateValue: (ts: number) => handleEduEndChange(ts, index)
        });
      }
      return row.endDate || '-';
    }
  },
  {
    title: '学校',
    key: 'school',
    render: (row) => {
      if (!eduFlag.value) {
        return h(NInput, {
          value: row.school,
          placeholder: '学校',
          onUpdateValue: (val) => { row.school = val; }
        });
      }
      return row.school || '-';
    }
  },
  {
    title: '专业',
    key: 'profession',
    render: (row) => {
      if (!eduFlag.value) {
        return h(NInput, {
          value: row.profession,
          placeholder: '专业',
          onUpdateValue: (val) => { row.profession = val; }
        });
      }
      return row.profession || '-';
    }
  },
  {
    title: '教育程度',
    key: 'educationalLevel',
    render: (row) => {
      if (!eduFlag.value) {
        return h(NSelect, {
          value: row.educationalLevel,
          options: selectData.eduOptions.map(o => ({ label: o.label, value: o.key })),
          placeholder: '教育程度',
          style: 'width: 100%',
          onUpdateValue: (val) => { row.educationalLevel = val; }
        });
      }
      const opt = selectData.eduOptions.find(o => o.key === row.educationalLevel);
      return opt?.label || '-';
    }
  },
  {
    title: '学历证书',
    key: 'dataFileList',
    width: 120,
    render: (row, index) => {
      if (!eduFlag.value) {
        return h(NUpload, {
          action: uploadUrl,
          headers: uploadHeaders,
          data: { direName: 'degree' },
          'show-file-list': false,
          onFinish: (options: { file: UploadFileInfo }) => handleCertUpload(options, index)
        }, {
          default: () => h(NButton, { size: 'small' }, {
            icon: () => h(NIcon, null, { default: () => h(CloudUploadOutline) }),
            default: () => row.dataFileList?.length ? '查看' : '上传'
          })
        });
      }
      if (row.dataFileList?.length) {
        return row.dataFileList.map((file, fIdx) =>
          h('a', {
            key: fIdx,
            href: file.fileUrl || `/api${file.filePath}`,
            target: '_blank',
            class: 'file-link'
          }, file.fileName)
        );
      }
      return '-';
    }
  },
  {
    title: '备注',
    key: 'remarks',
    render: (row) => {
      if (!eduFlag.value) {
        return h(NInput, {
          value: row.remarks,
          placeholder: '备注',
          onUpdateValue: (val) => { row.remarks = val; }
        });
      }
      return row.remarks || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: (row, index) => {
      if (!eduFlag.value) {
        return h(NButton, {
          size: 'small',
          type: 'error',
          onClick: () => handleDeleteEdu(index)
        }, {
          icon: () => h(NIcon, null, { default: () => h(TrashOutline) })
        });
      }
      return '-';
    }
  }
];

// 工作表格列
const workColumns: DataTableColumns<UserJobInfo> = [
  {
    title: '入职时间',
    key: 'stratDate',
    width: 130,
    render: (row, index) => {
      if (!workFlag.value) {
        return h(NDatePicker, {
          value: workStartTimestamps.value[index] || null,
          type: 'date',
          format: 'yyyy-MM-dd',
          clearable: true,
          style: 'width: 100%',
          onUpdateValue: (ts: number) => handleWorkStartChange(ts, index)
        });
      }
      return row.stratDate || '-';
    }
  },
  {
    title: '单位名称',
    key: 'unitName',
    render: (row) => {
      if (!workFlag.value) {
        return h(NInput, {
          value: row.unitName,
          placeholder: '单位名称',
          onUpdateValue: (val) => { row.unitName = val; }
        });
      }
      return row.unitName || '-';
    }
  },
  {
    title: '岗位',
    key: 'post',
    render: (row) => {
      if (!workFlag.value) {
        return h(NInput, {
          value: row.post,
          placeholder: '岗位',
          onUpdateValue: (val) => { row.post = val; }
        });
      }
      return row.post || '-';
    }
  },
  {
    title: '离职时间',
    key: 'endDate',
    width: 130,
    render: (row, index) => {
      if (!workFlag.value) {
        return h(NDatePicker, {
          value: workEndTimestamps.value[index] || null,
          type: 'date',
          format: 'yyyy-MM-dd',
          clearable: true,
          style: 'width: 100%',
          onUpdateValue: (ts: number) => handleWorkEndChange(ts, index)
        });
      }
      return row.endDate || '-';
    }
  },
  {
    title: '离职证明',
    key: 'certificate',
    render: (row) => {
      if (!workFlag.value) {
        return h(NInput, {
          value: row.certificate,
          placeholder: '离职证明',
          onUpdateValue: (val) => { row.certificate = val; }
        });
      }
      return row.certificate || '-';
    }
  },
  {
    title: '备注',
    key: 'remarks',
    render: (row) => {
      if (!workFlag.value) {
        return h(NInput, {
          value: row.remarks,
          placeholder: '备注',
          onUpdateValue: (val) => { row.remarks = val; }
        });
      }
      return row.remarks || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: (row, index) => {
      if (!workFlag.value) {
        return h(NButton, {
          size: 'small',
          type: 'error',
          onClick: () => handleDeleteWork(index)
        }, {
          icon: () => h(NIcon, null, { default: () => h(TrashOutline) })
        });
      }
      return '-';
    }
  }
];

// 联系人表格列
const contactsColumns: DataTableColumns<UserContactPerson> = [
  {
    title: '姓名',
    key: 'name',
    render: (row) => {
      if (!contactsFlag.value) {
        return h(NInput, {
          value: row.name,
          placeholder: '姓名',
          onUpdateValue: (val) => { row.name = val; }
        });
      }
      return row.name || '-';
    }
  },
  {
    title: '性别',
    key: 'sex',
    width: 80,
    render: (row) => {
      if (!contactsFlag.value) {
        return h(NSelect, {
          value: row.sex,
          options: selectData.sexOptions.map(o => ({ label: o.label, value: o.key })),
          placeholder: '性别',
          style: 'width: 100%',
          onUpdateValue: (val) => { row.sex = val; }
        });
      }
      return formatSex(row.sex);
    }
  },
  {
    title: '年龄',
    key: 'age',
    width: 80,
    render: (row) => {
      if (!contactsFlag.value) {
        return h(NInput, {
          value: row.age?.toString() || '',
          placeholder: '年龄',
          onUpdateValue: (val) => { row.age = val ? parseInt(val) : undefined; }
        });
      }
      return row.age?.toString() || '-';
    }
  },
  {
    title: '关系',
    key: 'relation',
    render: (row) => {
      if (!contactsFlag.value) {
        return h(NInput, {
          value: row.relation,
          placeholder: '关系',
          onUpdateValue: (val) => { row.relation = val; }
        });
      }
      return row.relation || '-';
    }
  },
  {
    title: '手机',
    key: 'phone',
    render: (row) => {
      if (!contactsFlag.value) {
        return h(NInput, {
          value: row.phone,
          placeholder: '手机',
          onUpdateValue: (val) => { row.phone = val; }
        });
      }
      return row.phone || '-';
    }
  },
  {
    title: '通讯地址',
    key: 'address',
    render: (row) => {
      if (!contactsFlag.value) {
        return h(NInput, {
          value: row.address,
          placeholder: '通讯地址',
          onUpdateValue: (val) => { row.address = val; }
        });
      }
      return row.address || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: (row, index) => {
      if (!contactsFlag.value) {
        return h(NButton, {
          size: 'small',
          type: 'error',
          onClick: () => handleDeleteContacts(index)
        }, {
          icon: () => h(NIcon, null, { default: () => h(TrashOutline) })
        });
      }
      return '-';
    }
  }
];

// 其他信息表格列
const otherColumns: DataTableColumns<UserOtherInfo> = [
  {
    title: '送达学历证书地址',
    key: 'address',
    render: (row) => {
      if (!otherFlag.value) {
        return h(NInput, {
          value: row.address,
          placeholder: '送达学历证书地址',
          onUpdateValue: (val) => { row.address = val; }
        });
      }
      return row.address || '-';
    }
  },
  {
    title: '学历证书',
    key: 'certificat',
    render: (row) => {
      if (!otherFlag.value) {
        return h(NInput, {
          value: row.certificat,
          placeholder: '学历证书',
          onUpdateValue: (val) => { row.certificat = val; }
        });
      }
      return row.certificat || '-';
    }
  },
  {
    title: '其他证书',
    key: 'otherCertificates',
    render: (row) => {
      if (!otherFlag.value) {
        return h(NInput, {
          value: row.otherCertificates,
          placeholder: '其他证书',
          onUpdateValue: (val) => { row.otherCertificates = val; }
        });
      }
      return row.otherCertificates || '-';
    }
  },
  {
    title: '银行卡',
    key: 'bankCard',
    render: (row) => {
      if (!otherFlag.value) {
        return h(NInput, {
          value: row.bankCard,
          placeholder: '银行卡',
          onUpdateValue: (val) => { row.bankCard = val; }
        });
      }
      return row.bankCard || '-';
    }
  },
  {
    title: '社保卡',
    key: 'socialCard',
    render: (row) => {
      if (!otherFlag.value) {
        return h(NInput, {
          value: row.socialCard,
          placeholder: '社保卡',
          onUpdateValue: (val) => { row.socialCard = val; }
        });
      }
      return row.socialCard || '-';
    }
  },
  {
    title: '其他',
    key: 'other',
    render: (row) => {
      if (!otherFlag.value) {
        return h(NInput, {
          value: row.other,
          placeholder: '其他',
          onUpdateValue: (val) => { row.other = val; }
        });
      }
      return row.other || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: (row, index) => {
      if (!otherFlag.value) {
        return h(NButton, {
          size: 'small',
          type: 'error',
          onClick: () => handleDeleteOther(index)
        }, {
          icon: () => h(NIcon, null, { default: () => h(TrashOutline) })
        });
      }
      return '-';
    }
  }
];

// 证书上传处理
function handleCertUpload(options: { file: UploadFileInfo; event?: Event }, index: number) {
  const response = (options.file.response as any);
  if (response?.code === '0' || response?.code === 0) {
    const fileData = response.data;
    if (!eduForm.value[index].dataFileList) {
      eduForm.value[index].dataFileList = [];
    }
    eduForm.value[index].dataFileList!.push({
      fileName: fileData.name,
      filePath: fileData.relativeUrl,
      fileUrl: '/api' + fileData.relativeUrl,
    });
    message.success('上传成功');
  } else {
    message.error('上传失败');
  }
}

// 头像上传处理
function handleAvatarUpload(options: { file: UploadFileInfo; event?: Event }) {
  const response = (options.file.response as any);
  if (response?.code === '0' || response?.code === 0) {
    userInfo.value.avatar = '/api' + response.data.relativeUrl;
    showAvatarUpload.value = false;
    message.success('头像更新成功');
  } else {
    message.error('上传失败');
  }
}

// 查看二维码
async function handleViewQrCode() {
  showQrCode.value = true;
}

// 重置密码
function handleResetPassword() {
  dialog.warning({
    title: '重置密码',
    content: '确定要重置当前用户的密码吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await resetUserPassword(userId.value);
        message.success('密码已重置');
      } catch {
        message.error('重置失败');
      }
    }
  });
}

// 个人设置
function handlePersonalSettings() {
  router.push({ name: 'personalSettings' });
}

// 退出登录
function handleLogout() {
  showLogoutConfirm.value = true;
}

async function confirmLogout() {
  try {
    await authStore.logout();
    message.success('已退出登录');
    router.push('/login');
  } catch (error) {
    message.error('退出失败');
  }
}

// 主页
function handleHomePage() {
  router.push('/');
}

// 社交主页
function handleSocialHome() {
  window.open(`/personalWeibo?id=${userId.value}`, '_blank');
}

// IM聊天
function handleIM() {
  message.info('IM功能集成中...');
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="personal-files-container">
    <!-- 主内容区域 -->
    <div class="personal-content">
      <!-- 顶部信息卡片 -->
      <NCard :bordered="false" class="profile-card">
        <div class="profile-header">
          <!-- 头像区域 -->
          <div class="avatar-section">
            <div class="avatar-wrapper" @click="showAvatarUpload = true" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
              <NAvatar :size="100" :src="userInfo.avatar" round class="avatar">
                {{ userInfo.name?.charAt(0) || '用' }}
              </NAvatar>
              <div class="avatar-overlay">
                <NIcon aria-hidden="true"><CameraOutline /></NIcon>
                <span>更换头像</span>
              </div>
            </div>
          </div>

          <!-- 用户信息区域 -->
          <div class="user-info">
            <div class="info-top">
              <div class="name-row">
                <span class="name">{{ userInfo.name }}</span>
                <NTag v-if="userInfo.verified" color="success" size="small">
                  <template #icon><NIcon aria-hidden="true"><ShieldCheckmarkOutline /></NIcon></template>
                  已实名认证
                </NTag>
              </div>
              <div class="qrcode-btn" @click="handleViewQrCode" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <Icon icon="ion:-qr-code-outline" aria-hidden="true" />
              </div>
            </div>

            <div class="meta-row">
              <span class="meta-item">
                <NIcon aria-hidden="true"><BusinessOutline /></NIcon>
                {{ companyName }}
              </span>
              <span class="meta-item">
                <NIcon aria-hidden="true"><CalendarOutline /></NIcon>
                入职时间：{{ infoForm.entryDate || '未知' }}
              </span>
              <span class="meta-item" v-if="infoSelectData.degree">
                <NIcon aria-hidden="true"><SchoolOutline /></NIcon>
                {{ infoSelectData.degree }}
              </span>
              <span class="meta-item">
                <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                {{ secretary }}司龄
              </span>
            </div>

            <div class="contact-row">
              <span class="contact-item">
                <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                账号：{{ userInfo.loginName || userInfo.no }}
              </span>
              <span class="contact-item">
                <Icon icon="ion:-id-card-outline" aria-hidden="true" />
                {{ userInfo.no || '-' }}
              </span>
              <span class="contact-item">
                <Icon icon="ion:-phone-portrait-outline" aria-hidden="true" />
                {{ infoForm.mobile || '-' }}
              </span>
              <span class="contact-item">
                <NIcon aria-hidden="true"><MailOutline /></NIcon>
                {{ infoForm.email || '-' }}
              </span>
            </div>
          </div>
        </div>

        <!-- 操作按钮 -->
        <div class="action-toolbar">
          <NButton
            v-show="editBtnFlag"
            size="small"
            @click="handleResetPassword"
          >
            <template #icon><NIcon aria-hidden="true"><KeyOutline /></NIcon></template>
            重置密码
          </NButton>
          <NButton
            v-show="editBtnFlag"
            type="primary"
            size="small"
            @click="handlePersonalSettings"
          >
            <template #icon><NIcon aria-hidden="true"><SettingsOutline /></NIcon></template>
            个人设置
          </NButton>
          <NButton
            size="small"
            @click="handleLogout"
            type="warning"
          >
            <template #icon><NIcon aria-hidden="true"><LogOutOutline /></NIcon></template>
            退出登录
          </NButton>
        </div>

        <!-- 功能按钮 -->
        <div class="function-toolbar">
          <NButton size="small" @click="handleHomePage">
            <template #icon><NIcon aria-hidden="true"><HomeOutline /></NIcon></template>
            主页
          </NButton>
          <NButton size="small" @click="handleSocialHome">
            <template #icon><NIcon aria-hidden="true"><GlobeOutline /></NIcon></template>
            社区主页
          </NButton>
          <NButton size="small" type="info" @click="handleIM">
            <template #icon><NIcon aria-hidden="true"><ChatbubblesOutline /></NIcon></template>
            聊天
          </NButton>
        </div>
      </NCard>

      <!-- Tab切换区域 -->
      <NCard :bordered="false" class="content-card">
        <NTabs v-model:value="activeTab" type="line" animated>
          <!-- 基本信息 -->
          <NTabPane name="basic" tab="基本信息">
            <div class="data-section">
              <div class="section-header">
                <span class="section-title">基本信息</span>
                <div class="section-actions">
                  <NButton
                    v-show="editBtnFlag && infoFlag"
                    size="small"
                    type="primary"
                    @click="infoFlag = false"
                  >
                    <template #icon><NIcon aria-hidden="true"><CreateOutline /></NIcon></template>
                    编辑
                  </NButton>
                  <NButton
                    v-show="!infoFlag"
                    size="small"
                    type="success"
                    @click="handleSaveInfo"
                  >
                    <template #icon><NIcon aria-hidden="true"><CheckmarkOutline /></NIcon></template>
                    保存
                  </NButton>
                </div>
              </div>

              <div class="info-grid">
                <div class="info-item">
                  <span class="info-label">姓名</span>
                  <span class="info-value">{{ infoForm.name || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">性别</span>
                  <span class="info-value">{{ infoSelectData.sex || '-' }}</span>
                </div>
                <div class="info-item editable">
                  <span class="info-label">出生年月</span>
                  <NDatePicker
                    v-if="!infoFlag"
                    v-model:value="birthdayTimestamp"
                    type="date"
                    format="yyyy-MM-dd"
                    clearable
                    style="width: 100%"
                    @update:value="handleBirthdayChange"
                  />
                  <span class="info-value" v-else>{{ infoForm.birthday || '-' }}</span>
                </div>
                <div class="info-item editable">
                  <span class="info-label">籍贯</span>
                  <NInput
                    v-if="!infoFlag"
                    v-model:value="infoForm.nativePlace"
                    placeholder="请输入籍贯"
                  />
                  <span class="info-value" v-else>{{ infoForm.nativePlace || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">工号</span>
                  <span class="info-value">{{ infoForm.no || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">司龄</span>
                  <span class="info-value">{{ secretary }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">工龄</span>
                  <span class="info-value">{{ infoForm.entryYear || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">岗位</span>
                  <span class="info-value">{{ infoSelectData.post || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">岗位级别</span>
                  <span class="info-value">{{ infoSelectData.postLevel || '-' }}</span>
                </div>
                <div class="info-item editable">
                  <span class="info-label">学历</span>
                  <NSelect
                    v-if="!infoFlag"
                    v-model:value="infoForm.degree"
                    :options="selectData.eduOptions.map(o => ({ label: o.label, value: o.key }))"
                    placeholder="请选择学历"
                    style="width: 100%"
                    @update:value="handleDegreeChange"
                  />
                  <span class="info-value" v-else>{{ infoSelectData.degree || '-' }}</span>
                </div>
                <div class="info-item editable">
                  <span class="info-label">专业</span>
                  <NInput
                    v-if="!infoFlag"
                    v-model:value="infoForm.profession"
                    placeholder="请输入专业"
                  />
                  <span class="info-value" v-else>{{ infoForm.profession || '-' }}</span>
                </div>
                <div class="info-item">
                  <span class="info-label">入职时间</span>
                  <span class="info-value">{{ infoForm.entryDate || '-' }}</span>
                </div>
                <div class="info-item editable full-width">
                  <span class="info-label">现住址</span>
                  <NInput
                    v-if="!infoFlag"
                    v-model:value="infoForm.currentAddress"
                    placeholder="请输入现住址"
                  />
                  <NTooltip v-else>
                    <template #trigger>{{ infoForm.currentAddress || '-' }}</template>
                    {{ infoForm.currentAddress }}
                  </NTooltip>
                </div>
                <div class="info-item editable full-width">
                  <span class="info-label">家庭住址</span>
                  <NInput
                    v-if="!infoFlag"
                    v-model:value="infoForm.homeAddress"
                    placeholder="请输入家庭住址"
                  />
                  <NTooltip v-else>
                    <template #trigger>{{ infoForm.homeAddress || '-' }}</template>
                    {{ infoForm.homeAddress }}
                  </NTooltip>
                </div>
                <div class="info-item editable">
                  <span class="info-label">手机</span>
                  <NInput
                    v-if="!infoFlag"
                    v-model:value="infoForm.mobile"
                    placeholder="请输入手机号"
                  />
                  <span class="info-value" v-else>{{ infoForm.mobile || '-' }}</span>
                </div>
                <div class="info-item editable">
                  <span class="info-label">婚姻状态</span>
                  <NSelect
                    v-if="!infoFlag"
                    v-model:value="infoForm.maritalStatus"
                    :options="selectData.marrOptions.map(o => ({ label: o.label, value: o.key }))"
                    placeholder="请选择"
                    style="width: 100%"
                    @update:value="handleMaritalChange"
                  />
                  <span class="info-value" v-else>{{ infoSelectData.maritalStatus || '-' }}</span>
                </div>
                <div class="info-item editable">
                  <span class="info-label">身份证</span>
                  <NInput
                    v-if="!infoFlag"
                    v-model:value="infoForm.cardId"
                    placeholder="请输入身份证号"
                  />
                  <NTooltip v-else>
                    <template #trigger>{{ infoForm.cardId || '-' }}</template>
                    {{ infoForm.cardId }}
                  </NTooltip>
                </div>
                <div class="info-item editable">
                  <span class="info-label">邮箱</span>
                  <NInput
                    v-if="!infoFlag"
                    v-model:value="infoForm.email"
                    placeholder="请输入邮箱"
                  />
                  <NTooltip v-else>
                    <template #trigger>{{ infoForm.email || '-' }}</template>
                    {{ infoForm.email }}
                  </NTooltip>
                </div>
                <div class="info-item editable">
                  <span class="info-label">微信</span>
                  <NInput
                    v-if="!infoFlag"
                    v-model:value="infoForm.wechatId"
                    placeholder="请输入微信"
                  />
                  <span class="info-value" v-else>{{ infoForm.wechatId || '-' }}</span>
                </div>
              </div>
            </div>
          </NTabPane>

          <!-- 学历信息 -->
          <NTabPane name="education" tab="学历信息">
            <div class="data-section">
              <div class="section-header">
                <span class="section-title">学历信息</span>
                <div class="section-actions">
                  <NButton
                    v-show="editBtnFlag && !eduFlag"
                    size="small"
                    type="primary"
                    @click="handleAddEdu"
                  >
                    <template #icon><NIcon aria-hidden="true"><AddOutline /></NIcon></template>
                    新建
                  </NButton>
                  <NButton
                    v-show="editBtnFlag && eduFlag"
                    size="small"
                    type="primary"
                    @click="eduFlag = false"
                  >
                    <template #icon><NIcon aria-hidden="true"><CreateOutline /></NIcon></template>
                    编辑
                  </NButton>
                  <NButton
                    v-show="!eduFlag"
                    size="small"
                    type="success"
                    @click="handleSaveEdu"
                  >
                    <template #icon><NIcon aria-hidden="true"><CheckmarkOutline /></NIcon></template>
                    保存
                  </NButton>
                </div>
              </div>

              <NTable :bordered="false" :single-line="false" class="data-table">
                <thead>
                  <tr>
                    <th>开始时间</th>
                    <th>结束时间</th>
                    <th>学校</th>
                    <th>专业</th>
                    <th>教育程度</th>
                    <th>学历证书</th>
                    <th>备注</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in eduForm" :key="index">
                    <td>
                      <NDatePicker
                        v-if="!eduFlag"
                        v-model:value="eduStartTimestamps[index]"
                        type="date"
                        format="yyyy-MM-dd"
                        clearable
                        style="width: 100%"
                        @update:value="(ts: number) => handleEduStartChange(ts, index)"
                      />
                      <span v-else>{{ item.stratDate || '-' }}</span>
                    </td>
                    <td>
                      <NDatePicker
                        v-if="!eduFlag"
                        v-model:value="eduEndTimestamps[index]"
                        type="date"
                        format="yyyy-MM-dd"
                        clearable
                        style="width: 100%"
                        @update:value="(ts: number) => handleEduEndChange(ts, index)"
                      />
                      <span v-else>{{ item.endDate || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!eduFlag"
                        v-model:value="item.school"
                        placeholder="学校"
                      />
                      <span v-else>{{ item.school || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!eduFlag"
                        v-model:value="item.profession"
                        placeholder="专业"
                      />
                      <span v-else>{{ item.profession || '-' }}</span>
                    </td>
                    <td>
                      <NSelect
                        v-if="!eduFlag"
                        v-model:value="item.educationalLevel"
                        :options="selectData.eduOptions.map(o => ({ label: o.label, value: o.key }))"
                        placeholder="教育程度"
                        style="width: 100%"
                      />
                      <span v-else>{{ selectData.eduOptions.find(o => o.key === item.educationalLevel)?.label || '-' }}</span>
                    </td>
                    <td>
                      <div v-if="!eduFlag" class="file-upload-cell">
                        <NUpload
                          :action="uploadUrl"
                          :headers="uploadHeaders"
                          :data="{ direName: 'degree' }"
                          :show-file-list="false"
                          @finish="(options: any) => handleCertUpload(options, index)"
                        >
                          <NButton size="small">
                            <template #icon><NIcon aria-hidden="true"><CloudUploadOutline /></NIcon></template>
                            {{ item.dataFileList?.length ? '查看' : '上传' }}
                          </NButton>
                        </NUpload>
                        <template v-if="item.dataFileList?.length">
                          <a
                            v-for="(file, fIdx) in item.dataFileList"
                            :key="fIdx"
                            :href="file.fileUrl || '/api' + file.filePath"
                            target="_blank"
                            class="file-link"
                          >
                            {{ file.fileName }}
                          </a>
                        </template>
                      </div>
                      <template v-else>
                        <template v-if="item.dataFileList?.length">
                          <a
                            v-for="(file, fIdx) in item.dataFileList"
                            :key="fIdx"
                            :href="file.fileUrl || '/api' + file.filePath"
                            target="_blank"
                            class="file-link"
                          >
                            {{ file.fileName }}
                          </a>
                        </template>
                        <span v-else>-</span>
                      </template>
                    </td>
                    <td>
                      <NInput
                        v-if="!eduFlag"
                        v-model:value="item.remarks"
                        placeholder="备注"
                      />
                      <span v-else>{{ item.remarks || '-' }}</span>
                    </td>
                  </tr>
                </tbody>
              </NTable>
            </div>
          </NTabPane>

          <!-- 工作信息 -->
          <NTabPane name="work" tab="工作信息">
            <div class="data-section">
              <div class="section-header">
                <span class="section-title">工作信息</span>
                <div class="section-actions">
                  <NButton
                    v-show="editBtnFlag && !workFlag"
                    size="small"
                    type="primary"
                    @click="handleAddWork"
                  >
                    <template #icon><NIcon aria-hidden="true"><AddOutline /></NIcon></template>
                    新建
                  </NButton>
                  <NButton
                    v-show="editBtnFlag && workFlag"
                    size="small"
                    type="primary"
                    @click="workFlag = false"
                  >
                    <template #icon><NIcon aria-hidden="true"><CreateOutline /></NIcon></template>
                    编辑
                  </NButton>
                  <NButton
                    v-show="!workFlag"
                    size="small"
                    type="success"
                    @click="handleSaveWork"
                  >
                    <template #icon><NIcon aria-hidden="true"><CheckmarkOutline /></NIcon></template>
                    保存
                  </NButton>
                </div>
              </div>

              <NTable :bordered="false" :single-line="false" class="data-table">
                <thead>
                  <tr>
                    <th>入职时间</th>
                    <th>单位名称</th>
                    <th>岗位</th>
                    <th>离职时间</th>
                    <th>离职证明</th>
                    <th>备注</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in workForm" :key="index">
                    <td>
                      <NDatePicker
                        v-if="!workFlag"
                        v-model:value="workStartTimestamps[index]"
                        type="date"
                        format="yyyy-MM-dd"
                        clearable
                        style="width: 100%"
                        @update:value="(ts: number) => handleWorkStartChange(ts, index)"
                      />
                      <span v-else>{{ item.stratDate || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!workFlag"
                        v-model:value="item.unitName"
                        placeholder="单位名称"
                      />
                      <span v-else>{{ item.unitName || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!workFlag"
                        v-model:value="item.post"
                        placeholder="岗位"
                      />
                      <span v-else>{{ item.post || '-' }}</span>
                    </td>
                    <td>
                      <NDatePicker
                        v-if="!workFlag"
                        v-model:value="workEndTimestamps[index]"
                        type="date"
                        format="yyyy-MM-dd"
                        clearable
                        style="width: 100%"
                        @update:value="(ts: number) => handleWorkEndChange(ts, index)"
                      />
                      <span v-else>{{ item.endDate || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!workFlag"
                        v-model:value="item.certificate"
                        placeholder="离职证明"
                      />
                      <span v-else>{{ item.certificate || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!workFlag"
                        v-model:value="item.remarks"
                        placeholder="备注"
                      />
                      <span v-else>{{ item.remarks || '-' }}</span>
                    </td>
                  </tr>
                </tbody>
              </NTable>
            </div>
          </NTabPane>

          <!-- 家庭联系人 -->
          <NTabPane name="family" tab="家庭联系人">
            <div class="data-section">
              <div class="section-header">
                <span class="section-title">家庭联系人</span>
                <div class="section-actions">
                  <NButton
                    v-show="editBtnFlag && !contactsFlag"
                    size="small"
                    type="primary"
                    @click="handleAddContacts"
                  >
                    <template #icon><NIcon aria-hidden="true"><AddOutline /></NIcon></template>
                    新建
                  </NButton>
                  <NButton
                    v-show="editBtnFlag && contactsFlag"
                    size="small"
                    type="primary"
                    @click="contactsFlag = false"
                  >
                    <template #icon><NIcon aria-hidden="true"><CreateOutline /></NIcon></template>
                    编辑
                  </NButton>
                  <NButton
                    v-show="!contactsFlag"
                    size="small"
                    type="success"
                    @click="handleSaveContacts"
                  >
                    <template #icon><NIcon aria-hidden="true"><CheckmarkOutline /></NIcon></template>
                    保存
                  </NButton>
                </div>
              </div>

              <NTable :bordered="false" :single-line="false" class="data-table">
                <thead>
                  <tr>
                    <th>姓名</th>
                    <th>性别</th>
                    <th>年龄</th>
                    <th>关系</th>
                    <th>手机</th>
                    <th>通讯地址</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in contactsForm" :key="index">
                    <td>
                      <NInput
                        v-if="!contactsFlag"
                        v-model:value="item.name"
                        placeholder="姓名"
                      />
                      <span v-else>{{ item.name || '-' }}</span>
                    </td>
                    <td>
                      <NSelect
                        v-if="!contactsFlag"
                        v-model:value="item.sex"
                        :options="selectData.sexOptions.map(o => ({ label: o.label, value: o.key }))"
                        placeholder="性别"
                        style="width: 100%"
                      />
                      <span v-else>{{ formatSex(item.sex) }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!contactsFlag"
                        v-model:value="item.age"
                        placeholder="年龄"
                      />
                      <span v-else>{{ item.age || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!contactsFlag"
                        v-model:value="item.relation"
                        placeholder="关系"
                      />
                      <span v-else>{{ item.relation || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!contactsFlag"
                        v-model:value="item.phone"
                        placeholder="手机"
                      />
                      <span v-else>{{ item.phone || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!contactsFlag"
                        v-model:value="item.address"
                        placeholder="通讯地址"
                      />
                      <span v-else>{{ item.address || '-' }}</span>
                    </td>
                  </tr>
                </tbody>
              </NTable>
            </div>
          </NTabPane>

          <!-- 其他信息 -->
          <NTabPane name="other" tab="其他信息">
            <div class="data-section">
              <div class="section-header">
                <span class="section-title">其他信息</span>
                <div class="section-actions">
                  <NButton
                    v-show="editBtnFlag && !otherFlag"
                    size="small"
                    type="primary"
                    @click="handleAddOther"
                  >
                    <template #icon><NIcon aria-hidden="true"><AddOutline /></NIcon></template>
                    新建
                  </NButton>
                  <NButton
                    v-show="editBtnFlag && otherFlag"
                    size="small"
                    type="primary"
                    @click="otherFlag = false"
                  >
                    <template #icon><NIcon aria-hidden="true"><CreateOutline /></NIcon></template>
                    编辑
                  </NButton>
                  <NButton
                    v-show="!otherFlag"
                    size="small"
                    type="success"
                    @click="handleSaveOther"
                  >
                    <template #icon><NIcon aria-hidden="true"><CheckmarkOutline /></NIcon></template>
                    保存
                  </NButton>
                </div>
              </div>

              <NTable :bordered="false" :single-line="false" class="data-table">
                <thead>
                  <tr>
                    <th>送达学历证书地址</th>
                    <th>学历证书</th>
                    <th>其他证书</th>
                    <th>银行卡</th>
                    <th>社保卡</th>
                    <th>其他</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, index) in otherForm" :key="index">
                    <td>
                      <NInput
                        v-if="!otherFlag"
                        v-model:value="item.address"
                        placeholder="送达学历证书地址"
                      />
                      <span v-else>{{ item.address || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!otherFlag"
                        v-model:value="item.certificat"
                        placeholder="学历证书"
                      />
                      <span v-else>{{ item.certificat || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!otherFlag"
                        v-model:value="item.otherCertificates"
                        placeholder="其他证书"
                      />
                      <span v-else>{{ item.otherCertificates || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!otherFlag"
                        v-model:value="item.bankCard"
                        placeholder="银行卡"
                      />
                      <span v-else>{{ item.bankCard || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!otherFlag"
                        v-model:value="item.socialCard"
                        placeholder="社保卡"
                      />
                      <span v-else>{{ item.socialCard || '-' }}</span>
                    </td>
                    <td>
                      <NInput
                        v-if="!otherFlag"
                        v-model:value="item.other"
                        placeholder="其他"
                      />
                      <span v-else>{{ item.other || '-' }}</span>
                    </td>
                  </tr>
                </tbody>
              </NTable>
            </div>
          </NTabPane>
        </NTabs>
      </NCard>
    </div>

    <!-- 二维码预览弹窗 -->
    <UserQRCode
      :visible="showQrCode"
      :user-id="userId"
      :user-name="userInfo.name"
      @update:visible="showQrCode = $event"
    />

    <!-- 头像上传弹窗 -->
    <NModal
      v-model:show="showAvatarUpload"
      preset="card"
      title="更换头像"
      style="width: 400px"
      :segmented="{ content: true, footer: true }"
    >
      <div class="avatar-upload-container">
        <NUpload
          action="/api/fe/FileUploadServer/uploadFile"
          :headers="uploadHeaders"
          :data="{ direName: 'avatar' }"
          :show-file-list="false"
          @finish="handleAvatarUpload"
          list-type="picture-card"
        >
          <div class="upload-trigger">
            <NIcon aria-hidden="true"><CloudUploadOutline /></NIcon>
            <span>点击上传</span>
          </div>
        </NUpload>
        <p class="upload-tip">支持 jpg、png 格式，大小不超过 2MB</p>
      </div>
    </NModal>

    <!-- 退出登录确认弹窗 -->
    <NModal
      v-model:show="showLogoutConfirm"
      preset="dialog"
      title="退出登录"
      content="确定要退出登录吗？"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmLogout"
    />
  </div>
</template>

<style scoped>
.personal-files-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

/* 主内容 */
.personal-content {
  max-width: 1200px;
  margin: 0 auto;
}

/* 档案卡片 */
.profile-card {
  border-radius: 8px;
  margin-bottom: 16px;
}

.profile-header {
  display: flex;
  gap: 24px;
  align-items: flex-start;
  margin-bottom: 16px;
}

/* 头像区域 */
.avatar-section {
  flex-shrink: 0;
}

.avatar-wrapper {
  position: relative;
  cursor: pointer;
}

.avatar-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
  opacity: 0;
  transition: opacity 0.3s;
}

.avatar-wrapper:hover .avatar-overlay {
  opacity: 1;
}

.avatar-overlay span {
  font-size: 12px;
  margin-top: 4px;
}

/* 用户信息 */
.user-info {
  flex: 1;
  min-width: 0;
}

.info-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.name {
  font-size: 24px;
  font-weight: 600;
  color: #333;
}

.qrcode-btn {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f0f0f0;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.3s;
}

.qrcode-btn:hover {
  background: #e0e0e0;
}

.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  margin-bottom: 8px;
  color: #666;
  font-size: 14px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.contact-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  color: #999;
  font-size: 13px;
}

.contact-item {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}

/* 操作工具栏 */
.action-toolbar {
  display: flex;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
  margin-bottom: 12px;
}

.function-toolbar {
  display: flex;
  gap: 8px;
}

/* 内容卡片 */
.content-card {
  border-radius: 8px;
}

/* 数据区域 */
.data-section {
  padding: 16px 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.section-actions {
  display: flex;
  gap: 8px;
}

/* 信息网格 */
.info-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-item.full-width {
  grid-column: span 2;
}

.info-item.editable .info-label {
  color: #67c23a;
}

.info-label {
  font-size: 13px;
  color: #909399;
}

.info-value {
  font-size: 14px;
  color: #303133;
  line-height: 32px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 数据表格 */
.data-table {
  margin-top: 8px;
}

.data-table td {
  max-width: 150px;
}

.file-upload-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-link {
  color: #18a058;
  text-decoration: none;
  font-size: 13px;
}

.file-link:hover {
  text-decoration: underline;
}

/* 头像上传 */
.avatar-upload-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 20px;
}

.upload-trigger {
  width: 150px;
  height: 150px;
  border: 1px dashed #d9d9d9;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  transition: border-color 0.3s;
}

.upload-trigger:hover {
  border-color: #18a058;
}

.upload-tip {
  color: #909399;
  font-size: 12px;
}

/* 响应式 */
@media (max-width: 768px) {
  .profile-header {
    flex-direction: column;
    align-items: center;
  }

  .info-grid {
    grid-template-columns: repeat(2, 1fr);
  }

  .info-item.full-width {
    grid-column: span 2;
  }

  .meta-row {
    flex-direction: column;
    gap: 8px;
  }
}
</style>
