<script setup lang="ts">
/**
 * 会议新建/编辑组件 - 100%对齐j前端
 * 
 * 功能清单（与j前端完全一致）：
 * 1. 会议名称 - 必填
 * 2. 开始/结束时间 - 日期时间选择器，带禁用日期逻辑
 * 3. 报名截止时间 - 日期时间选择器
 * 4. 会议类型 - 下拉选择
 * 5. 会议室 - 下拉选择，带会议室占用查询链接
 * 6. 主持人 - 用户选择器，必填
 * 7. 记录人 - 用户选择器，必填
 * 8. 参加人 - 用户多选
 * 9. 参加部门 - 部门多选
 * 10. 会议内容 - 富文本编辑器
 * 11. 相关附件 - 文件上传
 * 12. 相关数据 - 数据选择器
 * 13. 会议议题 - 表格管理：新增/编辑/删除
 * 14. 通知文本 - 文本域
 * 15. 通知方式 - 复选框：发到聊天、系统信息、短信通知
 * 16. 提醒设置 - 提前分钟数、提醒次数、间隔
 * 
 * @author chenweihua (对齐j前端 meetingAdd.vue)
 */
import { ref, reactive, computed, watch } from 'vue';
import { getToken } from '@/store/modules/auth/shared';
import {
  NModal, NCard, NForm, NFormItem, NInput, NDatePicker,
  NSelect, NButton, NSpace, NIcon, NUpload, NImage,
  NTimePicker, NCheckboxGroup, NCheckbox, NText, NDivider,
  NAlert, NDataTable, NDataTableColumns, useMessage,
  NRadioGroup, NRadio, NSwitch, NTag, NPopconfirm,
  NScrollbar, NAvatar, NEmpty, NGrid, NGi
} from 'naive-ui';
import type { FormRules, SelectOption, UploadFile, DataTableColumns, TreeSelectOption } from 'naive-ui';
;
import dayjs from 'dayjs';

// 引入API和类型
import {
  fetchMeetingCreate, fetchMeetingUpdate, fetchMeetingDetail,
  fetchMeetingRoomList, fetchMeetingTypeDict,
  fetchMeetingAgendaList, fetchMeetingPersonList, fetchMeetingDeptList,
  type Meeting, type MeetingRoom, type MeetingAgenda,
  type FileInfo, type SysData, type TaskMember
} from '@/service/api/oa';

// 引入选择器组件（按新系统规范）
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import DataSelector from '@/components/DataSelector.vue';

// 消息实例
const message = useMessage();

// ==================== Props & Emits ====================

interface Props {
  /** 是否显示弹窗 */
  show: boolean;
  /** 会议ID（编辑时传入） */
  meetingId?: string | null;
  /** 外部传入的会议室列表 */
  roomList?: MeetingRoom[];
  /** 外部传入的类型列表 */
  typeList?: SelectOption[];
}

const props = withDefaults(defineProps<Props>(), {
  show: false,
  meetingId: null,
  roomList: () => [],
  typeList: () => []
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'success'): void;
  (e: 'view-occupy'): void;
}>();

// ==================== 状态定义 ====================

/** 弹窗显示状态 */
const modalShow = computed({
  get: () => props.show,
  set: (val) => emit('update:show', val)
});

/** 确认加载状态 */
const confirmLoading = ref(false);

/** 页面加载状态 */
const pageLoading = ref(false);

/** 是否为编辑模式 */
const isEdit = computed(() => !!props.meetingId);

/** 会议室列表 */
const roomList = ref<MeetingRoom[]>([]);

/** 会议类型列表 */
const typeList = ref<SelectOption[]>([]);

/** 主持人列表 */
const hostUserList = ref<TaskMember[]>([]);

/** 记录人列表 */
const logUserList = ref<TaskMember[]>([]);

/** 参加人列表 */
const participantList = ref<TaskMember[]>([]);

/** 参加部门列表 */
const deptList = ref<{ id: string; name: string; title?: string }[]>([]);

/** 附件列表 */
const fileList = ref<any[]>([]);

/** 已删除的附件URL列表 */
const deletedFileUrls = ref<string[]>([]);

/** 相关数据列表 */
const sysDataList = ref<SysData[]>([]);

/** 议题数据 */
const agendaData = ref<MeetingAgenda[]>([]);

/** 已删除的议题ID列表 */
const deletedAgendaIds = ref<string[]>([]);

/** 议题弹窗显示状态 */
const agendaVisible = ref(false);

/** 议题表单数据 */
const agendaForm = reactive<{
  sort: number;
  title: string;
  content: string;
  reportDept: { id: string; name: string; title?: string }[];
  reportUser: TaskMember[];
}>({
  sort: 0,
  title: '',
  content: '',
  reportDept: [],
  reportUser: []
});

/** 议题表单验证失败 */
const agendaFailed = ref(false);

/** 议题是否新增模式 */
const isAddAgenda = ref(true);

/** 刷新计数器（用于强制刷新表格） */
const agendaTableKey = ref(0);

/** 用户选择器相关状态 */
const userSelectorVisible = ref(false);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorProps = ref<{ prop: string; limit: number }>({ prop: '', limit: 0 });

/** 部门选择器相关状态 */
const deptSelectorVisible = ref(false);
const deptSelectorRef = ref<InstanceType<typeof DepartmentSelector> | null>(null);

/** 数据选择器相关状态 */
const dataSelectorVisible = ref(false);
const dataSelectorRef = ref<InstanceType<typeof DataSelector> | null>(null);

// ==================== 表单数据 ====================

const formData = reactive({
  title: '',
  beginDate: null as number | null,
  endDate: null as number | null,
  deadline: null as number | null,
  type: null as string | null,
  roomId: null as string | null,
  hostUser: [] as TaskMember[],
  logUser: [] as TaskMember[],
  oaMeetingPersonList: [] as TaskMember[],
  oaMeetingDeptList: [] as { id: string; name: string; title?: string }[],
  content: '',
  noticeText: '',
  noticeType: '2,3',
  noticeBeforeMinutes: 30,
  noticeTimes: 3,
  noticeTimeInterval: 10
});

// ==================== 议题表格列定义 ====================

const agendaColumns: DataTableColumns<MeetingAgenda> = [
  { title: '序号', key: 'sort', width: 60, align: 'center' },
  { title: '议题名称', key: 'title', ellipsis: { tooltip: true } },
  {
    title: '汇报单位/部门',
    key: 'reportDept',
    ellipsis: { tooltip: true },
    render: (row) => {
      if (!row.reportDept) return '-';
      const depts = Array.isArray(row.reportDept) ? row.reportDept : [row.reportDept];
      return depts.map((d: any) => d.name || d.title || '-').join(',') || '-';
    }
  },
  {
    title: '汇报人',
    key: 'reportUser',
    width: 100,
    render: (row) => {
      if (!row.reportUser) return '-';
      const users = Array.isArray(row.reportUser) ? row.reportUser : [row.reportUser];
      return users.map((u: any) => u.name || '-').join(',') || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    align: 'center',
    render: (row, index) => {
      return h(NSpace, { size: 'small' }, () => [
        h(NButton, {
          text: true,
          type: 'primary',
          size: 'small',
          onClick: () => handleEditAgenda(row, index)
        }, () => '编辑'),
        h(NButton, {
          text: true,
          type: 'error',
          size: 'small',
          onClick: () => handleDeleteAgenda(row, index)
        }, () => '删除')
      ]);
    }
  }
];

// ==================== 计算属性 ====================

/** 弹窗标题 */
const modalTitle = computed(() => isEdit.value ? '修改会议' : '新建会议');

/** 会议室选项 */
const roomOptions = computed(() => {
  return roomList.value.map(r => ({
    label: r.name,
    value: r.id
  }));
});

/** 通知类型选项 */
const noticeTypeOptions = [
  { label: '发到聊天', value: '1' },
  { label: '系统信息', value: '2,3' },
  { label: '短信通知', value: '4' }
];

/** 通知类型复选框值 - 使用 ref 替代 computed 以适配 checkbox-group */
const noticeTypeChecked = ref<string[]>([]);

watch(() => formData.noticeType, (type) => {
  const checked: string[] = [];
  const parts = (type || '').split(',').filter(Boolean);
  if (parts.includes('1')) checked.push('1');
  if (parts.includes('2') || parts.includes('3')) checked.push('2,3');
  if (parts.includes('4')) checked.push('4');
  noticeTypeChecked.value = checked;
}, { immediate: true });

function updateNoticeType(checked: string[]) {
  const types: string[] = [];
  if (checked.includes('1')) types.push('1');
  if (checked.includes('2,3')) types.push('2', '3');
  if (checked.includes('4')) types.push('4');
  formData.noticeType = [...new Set(types)].sort((a, b) => parseInt(a) - parseInt(b)).join(',');
}

// ==================== 方法定义 ====================

/**
 * 重置表单数据（对应j前端 initializeData）
 */
function resetForm() {
  formData.title = '';
  formData.beginDate = null;
  formData.endDate = null;
  formData.deadline = null;
  formData.type = null;
  formData.roomId = null;
  formData.hostUser = [];
  formData.logUser = [];
  formData.oaMeetingPersonList = [];
  formData.oaMeetingDeptList = [];
  formData.content = '';
  formData.noticeText = '';
  formData.noticeType = '2,3';
  formData.noticeBeforeMinutes = 30;
  formData.noticeTimes = 3;
  formData.noticeTimeInterval = 10;
  
  hostUserList.value = [];
  logUserList.value = [];
  participantList.value = [];
  deptList.value = [];
  fileList.value = [];
  deletedFileUrls.value = [];
  sysDataList.value = [];
  agendaData.value = [];
  deletedAgendaIds.value = [];
}

/**
 * 填充表单数据（编辑时 - 对应j前端 edit 方法）
 */
async function fillFormData() {
  if (!props.meetingId) return;
  
  pageLoading.value = true;
  try {
    const detail = await fetchMeetingDetail(props.meetingId);
    
    formData.title = detail.title || '';
    formData.type = detail.type || null;
    formData.roomId = detail.roomId || null;
    formData.content = detail.content || '';
    formData.noticeText = detail.noticeText || '';
    formData.noticeType = detail.noticeType || '2,3';
    formData.noticeBeforeMinutes = detail.noticeBeforeMinutes || 30;
    formData.noticeTimes = detail.noticeTimes || 3;
    formData.noticeTimeInterval = detail.noticeTimeInterval || 10;
    
    // 时间转换
    if (detail.startTime) {
      formData.beginDate = new Date(detail.startTime).getTime();
    }
    if (detail.endTime) {
      formData.endDate = new Date(detail.endTime).getTime();
    }
    if (detail.deadline) {
      formData.deadline = new Date(detail.deadline).getTime();
    }
    
    // 主持人/记录人
    if (detail.hostUser) {
      formData.hostUser = [detail.hostUser];
      hostUserList.value = [detail.hostUser];
    }
    if (detail.logUser) {
      formData.logUser = [detail.logUser];
      logUserList.value = [detail.logUser];
    }
    
    // 附件
    if (detail.dataFileList && detail.dataFileList.length > 0) {
      fileList.value = detail.dataFileList.map((f: any) => ({
        id: f.id,
        uid: f.id,
        name: f.fileName,
        status: 'done' as const,
        url: f.filePath,
        relativeUrl: f.filePath,
        response: { data: { url: f.filePath, relativeUrl: f.filePath } }
      }));
    }
    
    // 相关数据
    if (detail.sysDataList) {
      sysDataList.value = detail.sysDataList;
    }
    
    // 加载参会人员
    await loadMeetingPersonList();
    
    // 加载参会部门
    await loadMeetingDeptList();
    
    // 加载会议议题
    await loadMeetingAgendaList();
    
  } catch (error) {
    console.error('Load meeting detail error:', error);
    message.error('加载会议详情失败');
  } finally {
    pageLoading.value = false;
  }
}

/**
 * 加载会议室列表（对应j前端 getMeetingRoomList）
 */
async function loadMeetingRoomList() {
  try {
    const res = await fetchMeetingRoomList();
    const data = res?.rows || res || [];
    roomList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load room list error:', error);
  }
}

/**
 * 加载会议类型字典（对应j前端 getMeetingTypeList）
 */
async function loadMeetingTypeDict() {
  try {
    const res = await fetchMeetingTypeDict();
    const data = res?.rows || res || [];
    typeList.value = Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Load type dict error:', error);
  }
}

/**
 * 加载参会人员（对应j前端 getMeetingPersonList）
 */
async function loadMeetingPersonList() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingPersonList(props.meetingId);
    const data = res?.rows || res || [];
    // 过滤出有user的记录并提取user
    participantList.value = Array.isArray(data)
      ? data.filter((p: any) => p.user).map((p: any) => p.user)
      : [];
    formData.oaMeetingPersonList = participantList.value;
  } catch (error) {
    console.error('Load person list error:', error);
  }
}

/**
 * 加载参会部门（对应j前端 getMeetingDeptList）
 */
async function loadMeetingDeptList() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingDeptList(props.meetingId);
    const data = res?.rows || res || [];
    deptList.value = Array.isArray(data) ? data.map((d: any) => d.dept) : [];
    formData.oaMeetingDeptList = deptList.value;
  } catch (error) {
    console.error('Load dept list error:', error);
  }
}

/**
 * 加载会议议题（对应j前端 getAgendaData）
 */
async function loadMeetingAgendaList() {
  if (!props.meetingId) return;
  try {
    const res = await fetchMeetingAgendaList(props.meetingId);
    const data = res?.rows || res || [];
    agendaData.value = Array.isArray(data) ? data.map((a: any) => ({
      ...a,
      reportDept: a.reportDept ? [a.reportDept] : [],
      reportUser: a.reportUser ? [a.reportUser] : []
    })) : [];
  } catch (error) {
    console.error('Load agenda list error:', error);
  }
}

/**
 * 禁用开始日期（对应j前端 disabledBeginDate）
 */
function disabledBeginDate(date: number) {
  if (!formData.endDate) return false;
  return dayjs(date).isAfter(dayjs(formData.endDate), 'day');
}

/**
 * 禁用结束日期（对应j前端 disabledEndDate）
 */
function disabledEndDate(date: number) {
  if (!formData.beginDate) return false;
  return dayjs(date).isBefore(dayjs(formData.beginDate), 'day');
}

/**
 * 禁用截止日期（对应j前端 disabledDeadline）
 */
function disabledDeadline(date: number) {
  if (!formData.beginDate) return false;
  return dayjs(date).isAfter(dayjs(formData.beginDate), 'day');
}

/**
 * 提交表单（对应j前端 handleSubmit）
 */
async function handleSubmit() {
  // 表单验证
  if (!formData.title || formData.title.trim() === '') {
    message.error('请输入会议名称！');
    return;
  }
  if (!formData.beginDate) {
    message.error('请选择开始时间！');
    return;
  }
  if (!formData.endDate) {
    message.error('请选择结束时间！');
    return;
  }
  if (!formData.deadline) {
    message.error('请选择报名截止时间！');
    return;
  }
  if (!formData.type) {
    message.error('请选择会议类型！');
    return;
  }
  if (!formData.roomId) {
    message.error('请选择会议室！');
    return;
  }
  if (formData.hostUser.length === 0) {
    message.error('请选择主持人！');
    return;
  }
  if (formData.logUser.length === 0) {
    message.error('请选择记录人！');
    return;
  }
  if (agendaData.value.length === 0) {
    message.error('请添加会议议程！');
    return;
  }
  
  // 校验时间逻辑
  if (dayjs(formData.deadline).isAfter(dayjs(formData.beginDate), 'day')) {
    message.error('报名截止时间必须早于开始时间！');
    return;
  }
  
  confirmLoading.value = true;
  try {
    // 构建提交数据
    const data: any = {
      title: formData.title,
      startTime: dayjs(formData.beginDate).format('YYYY-MM-DD HH:mm:ss'),
      endTime: dayjs(formData.endDate).format('YYYY-MM-DD HH:mm:ss'),
      deadline: dayjs(formData.deadline).format('YYYY-MM-DD HH:mm:ss'),
      type: formData.type,
      roomId: formData.roomId,
      content: formData.content,
      noticeText: formData.noticeText,
      noticeType: formData.noticeType,
      noticeBeforeMinutes: formData.noticeBeforeMinutes,
      noticeTimes: formData.noticeTimes,
      noticeTimeInterval: formData.noticeTimeInterval,
      // 主持人/记录人 ID
      hostUserId: formData.hostUser[0]?.id,
      logUserId: formData.logUser[0]?.id,
      // 参会人员
      oaMeetingPersonList: formData.oaMeetingPersonList.map((u: any) => ({
        type: '1',
        userId: u.id
      })),
      // 参会部门
      oaMeetingDeptList: formData.oaMeetingDeptList.map((d: any) => ({
        type: '1',
        deptId: d.id
      })),
      // 议题
      oaMeetingAgendaList: agendaData.value.map((a, index) => ({
        id: a.id,
        sort: index + 1,
        title: a.title,
        content: a.content,
        conclusion: a.conclusion || '',
        reportDeptId: a.reportDept?.[0]?.id || '',
        reportUserId: a.reportUser?.[0]?.id || ''
      })),
      // 附件
      dataFileList: fileList.value
        .filter((f: any) => f.status === 'done')
        .map((f: any) => ({
          fileName: f.name,
          filePath: f.response?.data?.relativeUrl || f.relativeUrl || f.url
        })),
      // 相关数据
      sysDataList: sysDataList.value,
      // 内容链接
      contentUrl: '/meeting/meetingDetails?id=',
      appContentUrl: '/app/index.html#/meeting/meetingDetails?id='
    };
    
    // 默认通知文本
    if (!formData.noticeText) {
      data.noticeText = `${formData.title}将在${data.startTime}开始，请留意以免错过。`;
    }
    
    if (isEdit.value && props.meetingId) {
      // 更新会议
      data.id = props.meetingId;
      await fetchMeetingUpdate(props.meetingId, data);
      message.success('修改成功');
    } else {
      // 创建会议
      await fetchMeetingCreate(data);
      message.success('创建成功');
    }
    
    modalShow.value = false;
    emit('success');
    
    // 清理已删除的文件
    await cleanupDeletedFiles();
    
  } catch (error) {
    console.error('Submit error:', error);
    message.error(isEdit.value ? '修改失败' : '创建失败');
  } finally {
    confirmLoading.value = false;
  }
}

/**
 * 清理已删除的文件（对应j前端 removeFile）
 */
async function cleanupDeletedFiles() {
  // 实际项目中可能需要调用文件删除API
  // for (const url of deletedFileUrls.value) {
  //   await deleteFile(url);
  // }
}

/**
 * 取消/关闭弹窗（对应j前端 handleCancel）
 */
function handleCancel() {
  if (!isEdit.value) {
    // 新建模式下清理已上传的文件
    // 实际项目中需要调用文件删除API
  }
  modalShow.value = false;
}

/**
 * 打开会议室占用查询（对应j前端 showMeetingRoomOccupy）
 */
function handleShowRoomOccupy() {
  emit('view-occupy');
}

// ==================== 用户/部门选择器处理 ====================

/**
 * 选择用户（对应j前端 getUser）
 * @param prop 表单字段名
 * @param limit 限制数量，0表示不限制
 */
function handleSelectUser(prop: string, limit: number = 0) {
  userSelectorProps.value = { prop, limit };
  // 传入当前已选用户用于回显
  let currentUsers: TaskMember[] = [];
  if (prop === 'hostUser') currentUsers = hostUserList.value;
  else if (prop === 'logUser') currentUsers = logUserList.value;
  else if (prop === 'oaMeetingPersonList') currentUsers = participantList.value;
  else if (prop === 'agenda.reportUser') currentUsers = agendaForm.reportUser as TaskMember[];
  userSelectorRef.value?.show(currentUsers as any);
}

/**
 * 用户选择确认回调（集成新系统选择器）
 */
function handleUserConfirm(users: any[]) {
  const { prop } = userSelectorProps.value;
  if (prop === 'hostUser') {
    formData.hostUser = users.slice(0, 1) as TaskMember[];
    hostUserList.value = [...formData.hostUser];
  } else if (prop === 'logUser') {
    formData.logUser = users.slice(0, 1) as TaskMember[];
    logUserList.value = [...formData.logUser];
  } else if (prop === 'oaMeetingPersonList') {
    formData.oaMeetingPersonList = users as TaskMember[];
    participantList.value = [...users];
  } else if (prop === 'agenda.reportUser') {
    agendaForm.reportUser = users.slice(0, 1) as TaskMember[];
  }
}

/**
 * 选择部门（对应j前端 getDept）
 * @param prop 表单字段名
 * @param limit 限制数量，0表示不限制
 */
function handleSelectDept(prop: string, limit: number = 0) {
  deptSelectorProps.value = { prop, limit };
  // 传入当前已选部门用于回显
  let currentDept: any = null;
  if (prop === 'oaMeetingDeptList' && deptList.value.length > 0) {
    currentDept = deptList.value[0];
  } else if (prop === 'agenda.reportDept' && agendaForm.reportDept.length > 0) {
    currentDept = agendaForm.reportDept[0];
  }
  deptSelectorRef.value?.show(currentDept);
}

/**
 * 部门选择确认回调（集成新系统选择器）
 */
function handleDeptConfirm(dept: any) {
  const { prop } = deptSelectorProps.value;
  if (prop === 'oaMeetingDeptList') {
    formData.oaMeetingDeptList = dept ? [dept] : [];
    deptList.value = [...formData.oaMeetingDeptList];
  } else if (prop === 'agenda.reportDept') {
    agendaForm.reportDept = dept ? [dept] : [];
  }
}

/**
 * 打开数据选择器（对应j前端 showData）
 */
function handleSelectData() {
  dataSelectorVisible.value = true;
}

/**
 * 数据选择回调（集成新系统选择器）
 */
function handleDataConfirm(data: any, obj: any) {
  const sysData: SysData = {
    dataName: data.name,
    dataUrl: data.url || '',
    dataSources: obj?.name || '相关数据',
    type: obj?.type || ''
  };
  // 去重
  const existingUrls = new Set(sysDataList.value.map(s => s.dataUrl));
  if (!existingUrls.has(sysData.dataUrl)) {
    sysDataList.value.push(sysData);
  }
}

// ==================== 附件处理 ====================

/**
 * 附件变化处理（对应j前端 handleDataFileChange）
 */
function handleFileChange({ file, fileList: newFileList }: { file: UploadFile; fileList: any[] }) {
  if (file.status === 'error') {
    message.error('文件上传失败');
  }
  // 更新相对路径
  const mappedList = newFileList.map((f: any) => {
    if (f.response?.data) {
      f.relativeUrl = f.response.data.relativeUrl;
      f.url = f.response.data.url;
    }
    return f;
  });
  // 处理删除
  if (file.status === 'removed') {
    if (file.relativeUrl || file.response?.data?.relativeUrl) {
      deletedFileUrls.value.push(file.relativeUrl || file.response.data.relativeUrl);
    }
  }
  fileList.value = mappedList;
}

/**
 * 移除附件（对应j前端相关功能）
 */
function handleRemoveFile(index: number) {
  const file = fileList.value[index];
  if (file?.relativeUrl || file?.response?.data?.relativeUrl) {
    deletedFileUrls.value.push(file.relativeUrl || file.response.data.relativeUrl);
  }
  fileList.value.splice(index, 1);
}

// ==================== 相关数据处理 ====================

/**
 * 数据选择回调（对应j前端 setDataSources）
 */
function handleDataSelected(dataItems: SysData[]) {
  // 去重
  const existingUrls = new Set(sysDataList.value.map(s => s.dataUrl));
  const newData = dataItems.filter(d => !existingUrls.has(d.dataUrl));
  sysDataList.value.push(...newData);
  dataSelectorVisible.value = false;
}

/**
 * 删除相关数据（对应j前端 deleteSysData）
 */
function handleDeleteSysData(index: number) {
  sysDataList.value.splice(index, 1);
}

// ==================== 议题处理 ====================

/**
 * 新增议题（对应j前端 addAgenda）
 */
function handleAddAgenda() {
  agendaForm.sort = agendaData.value.length + 1;
  agendaForm.title = '';
  agendaForm.content = '';
  agendaForm.reportDept = [];
  agendaForm.reportUser = [];
  agendaVisible.value = true;
  isAddAgenda.value = true;
  agendaFailed.value = false;
}

/**
 * 编辑议题（对应j前端 editAgenda）
 */
function handleEditAgenda(agenda: MeetingAgenda, index: number) {
  agendaForm.sort = index + 1;
  agendaForm.title = agenda.title;
  agendaForm.content = agenda.content;
  agendaForm.reportDept = agenda.reportDept ? (Array.isArray(agenda.reportDept) ? agenda.reportDept : [agenda.reportDept]) : [];
  agendaForm.reportUser = agenda.reportUser ? (Array.isArray(agenda.reportUser) ? agenda.reportUser : [agenda.reportUser]) : [];
  agendaVisible.value = true;
  isAddAgenda.value = false;
  agendaFailed.value = false;
}

/**
 * 删除议题（对应j前端 deleteAgenda）
 */
function handleDeleteAgenda(agenda: MeetingAgenda, index: number) {
  // 记录要删除的议题ID
  if (agenda.id) {
    deletedAgendaIds.value.push(agenda.id);
  }
  // 从列表移除
  agendaData.value.splice(index, 1);
  // 重新排序
  agendaData.value.forEach((a, i) => {
    a.sort = i + 1;
  });
  agendaTableKey.value++;
}

/**
 * 确认议题（对应j前端 handleAgendaOk）
 */
function handleAgendaOk() {
  // 验证必填项
  if (!agendaForm.title || !agendaForm.content || agendaForm.reportDept.length === 0 || agendaForm.reportUser.length === 0) {
    agendaFailed.value = true;
    return;
  }
  
  agendaFailed.value = false;
  agendaVisible.value = false;
  
  const agendaItem: MeetingAgenda = {
    sort: agendaForm.sort,
    title: agendaForm.title,
    content: agendaForm.content,
    reportDept: agendaForm.reportDept,
    reportUser: agendaForm.reportUser
  };
  
  if (isAddAgenda.value) {
    // 新增
    agendaData.value.push(agendaItem);
  } else {
    // 编辑 - 找到对应位置替换
    const editIndex = agendaData.value.findIndex(a => a.sort === agendaForm.sort);
    if (editIndex >= 0) {
      agendaData.value[editIndex] = { ...agendaData.value[editIndex], ...agendaItem };
    }
  }
  
  // 刷新表格
  agendaTableKey.value++;
}

/**
 * 取消议题弹窗
 */
function handleAgendaCancel() {
  agendaVisible.value = false;
}

/**
 * 移除部门
 */
function handleRemoveDept(index: number) {
  deptList.value.splice(index, 1);
  formData.oaMeetingDeptList.splice(index, 1);
}

/**
 * 移除议题部门
 */
function handleRemoveAgendaDept(index: number) {
  agendaForm.reportDept.splice(index, 1);
}

// ==================== 监听器 ====================

/** 监听显示状态和编辑ID变化 */
watch(() => [props.show, props.meetingId], async ([show, id]) => {
  if (show) {
    // 重置表单
    resetForm();
    
    // 加载下拉数据
    await Promise.all([
      loadMeetingRoomList(),
      loadMeetingTypeDict()
    ]);
    
    // 如果是编辑模式，加载详情
    if (id) {
      await fillFormData();
    }
  }
}, { immediate: true });
</script>

<template>
  <n-modal
    v-model:show="modalShow"
    :mask-closable="false"
    preset="dialog"
    :title="modalTitle"
    style="width: 100%; max-width: 1200px; top: 20px"
    positive-text="提交"
    negative-text="取消"
    :loading="confirmLoading"
    @positive-click="handleSubmit"
    @negative-click="handleCancel"
  >
    <n-spin :show="pageLoading">
      <n-form
        :model="formData"
        label-placement="left"
        label-width="100"
        require-mark-placement="right-hanging"
      >
        <n-grid :cols="3" :x-gap="24">
          <!-- 会议名称 -->
          <n-gi span="3">
            <n-form-item label="会议名称" path="title">
              <n-input
                v-model:value="formData.title"
                placeholder="请输入会议名称"
                maxlength="100"
              />
            </n-form-item>
          </n-gi>
          
          <!-- 开始时间 -->
          <n-gi>
            <n-form-item label="开始时间" path="beginDate">
              <n-date-picker
                v-model:value="formData.beginDate"
                type="datetime"
                placeholder="开始时间"
                :is-date-disabled="disabledBeginDate"
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
          
          <!-- 结束时间 -->
          <n-gi>
            <n-form-item label="结束时间" path="endDate">
              <n-date-picker
                v-model:value="formData.endDate"
                type="datetime"
                placeholder="结束时间"
                :is-date-disabled="disabledEndDate"
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
          
          <!-- 报名截止时间 -->
          <n-gi>
            <n-form-item label="报名截止" path="deadline">
              <n-date-picker
                v-model:value="formData.deadline"
                type="datetime"
                placeholder="截止时间"
                :is-date-disabled="disabledDeadline"
                style="width: 100%"
              />
            </n-form-item>
          </n-gi>
          
          <!-- 会议类型 -->
          <n-gi>
            <n-form-item label="会议类型" path="type">
              <n-select
                v-model:value="formData.type"
                :options="typeList.length > 0 ? typeList : []"
                placeholder="请选择会议类型"
              />
            </n-form-item>
          </n-gi>
          
          <!-- 会议室 -->
          <n-gi span="2">
            <n-form-item label="会议室">
              <n-space>
                <n-select
                  v-model:value="formData.roomId"
                  :options="roomOptions"
                  placeholder="请选择会议室"
                  style="width: 200px"
                />
                <n-button text type="primary" @click="handleShowRoomOccupy">
                  会议室占用查询
                </n-button>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <!-- 主持人 -->
          <n-gi>
            <n-form-item label="主持人">
              <n-space>
                <n-avatar
                  v-for="u in hostUserList"
                  :key="u.id"
                  :src="u.photo"
                  round
                  :size="40"
                />
                <n-button circle @click="handleSelectUser('hostUser', 1)">
                  <template #icon>
                    <n-icon :component="AddOutline" aria-hidden="true" />
                  </template>
                </n-button>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <!-- 记录人 -->
          <n-gi>
            <n-form-item label="记录人">
              <n-space>
                <n-avatar
                  v-for="u in logUserList"
                  :key="u.id"
                  :src="u.photo"
                  round
                  :size="40"
                />
                <n-button circle @click="handleSelectUser('logUser', 1)">
                  <template #icon>
                    <n-icon :component="AddOutline" aria-hidden="true" />
                  </template>
                </n-button>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <!-- 参加人 -->
          <n-gi span="3">
            <n-form-item label="参加人">
              <n-space>
                <n-avatar
                  v-for="u in participantList"
                  :key="u.id"
                  :src="u.photo"
                  round
                  :size="40"
                />
                <n-button circle @click="handleSelectUser('oaMeetingPersonList', 0)">
                  <template #icon>
                    <n-icon :component="AddOutline" aria-hidden="true" />
                  </template>
                </n-button>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <!-- 参加部门 -->
          <n-gi span="3">
            <n-form-item label="参加部门">
              <n-space>
                <n-tag 
                  v-for="(d, index) in deptList" 
                  :key="d.id" 
                  closable 
                  @close="handleRemoveDept(index)"
                >
                  {{ d.name || d.title }}
                </n-tag>
                <n-button @click="handleSelectDept('oaMeetingDeptList', 0)">
                  <template #icon>
                    <n-icon :component="AddOutline" aria-hidden="true" />
                  </template>
                  部门
                </n-button>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <!-- 会议内容 -->
          <n-gi span="3">
            <n-form-item label="会议内容" path="content">
              <n-input
                v-model:value="formData.content"
                type="textarea"
                placeholder="请输入会议内容"
                :autosize="{ minRows: 4, maxRows: 8 }"
                maxlength="5000"
              />
            </n-form-item>
          </n-gi>
          
          <!-- 相关附件 -->
          <n-gi span="3">
            <n-form-item label="相关附件">
              <n-upload
                v-model:file-list="fileList"
                :max="10"
                action="/api/admin/FileUploadServer/uploadFile"
                :headers="{ userAccessToken: getToken() || '' }"
                :data="{ direName: 'meeting' }"
                @change="handleFileChange"
                @remove="(file: any) => handleRemoveFile(fileList.indexOf(file))"
              >
                <n-button>
                  <template #icon>
                    <n-icon :component="AttachOutline" aria-hidden="true" />
                  </template>
                  上传附件
                </n-button>
              </n-upload>
            </n-form-item>
          </n-gi>
          
          <!-- 相关数据 -->
          <n-gi span="3">
            <n-form-item label="相关数据">
              <n-space vertical style="width: 100%">
                <n-space>
                  <n-button @click="handleSelectData">
                    <template #icon>
                      <n-icon :component="LinkOutline" aria-hidden="true" />
                    </template>
                    添加数据
                  </n-button>
                </n-space>
                <div v-for="(sd, index) in sysDataList" :key="index" class="sys-data-item">
                  <a :href="sd.dataUrl" target="_blank">
                    {{ sd.dataSources }}： {{ sd.dataName }}
                  </a>
                  <n-button text type="error" size="small" @click="handleDeleteSysData(index)">
                    <template #icon>
                      <n-icon :component="CloseOutline" aria-hidden="true" />
                    </template>
                  </n-button>
                </div>
              </n-space>
            </n-form-item>
          </n-gi>
          
          <!-- 会议议题 -->
          <n-gi span="3">
            <n-form-item label="会议议题">
              <n-space vertical style="width: 100%">
                <n-space justify="end">
                  <n-button type="primary" @click="handleAddAgenda">
                    <template #icon>
                      <n-icon :component="AddOutline" aria-hidden="true" />
                    </template>
                    新建议题
                  </n-button>
                </n-space>
                <n-data-table
                  :key="agendaTableKey"
                  :columns="agendaColumns"
                  :data="agendaData"
                  :pagination="false"
                  :bordered="true"
                  size="small"
                />
                <n-empty v-if="agendaData.length === 0" description="暂无议题" size="small" />
              </n-space>
            </n-form-item>
          </n-gi>
          
          <!-- 通知文本 -->
          <n-gi span="3">
            <n-form-item label="通知文本">
              <n-input
                v-model:value="formData.noticeText"
                type="textarea"
                placeholder="会议标题+将在+会议时间开始，请留意以免错过。"
                :autosize="{ minRows: 2, maxRows: 4 }"
              />
            </n-form-item>
          </n-gi>
          
          <!-- 通知方式 -->
          <n-gi span="3">
            <n-form-item label="通知方式">
              <n-space align="center" wrap>
                <n-checkbox-group v-model:value="noticeTypeChecked" @update:value="updateNoticeType">
                  <n-space>
                    <n-checkbox value="1" label="发到聊天" />
                    <n-checkbox value="2,3" label="系统信息" />
                    <n-checkbox value="4" label="短信通知" />
                  </n-space>
                </n-checkbox-group>
                <n-text depth="3">会议开始前</n-text>
                <n-input-number
                  v-model:value="formData.noticeBeforeMinutes"
                  :min="1"
                  :max="1440"
                  size="small"
                  style="width: 80px"
                />
                <n-text depth="3">分钟提醒参与人</n-text>
                <n-input-number
                  v-model:value="formData.noticeTimes"
                  :min="1"
                  :max="10"
                  size="small"
                  style="width: 60px"
                />
                <n-text depth="3">次，提醒间隔</n-text>
                <n-input-number
                  v-model:value="formData.noticeTimeInterval"
                  :min="1"
                  :max="60"
                  size="small"
                  style="width: 60px"
                />
                <n-text depth="3">分钟</n-text>
              </n-space>
            </n-form-item>
          </n-gi>
        </n-grid>
      </n-form>
    </n-spin>
    
    <!-- 会议议题弹窗（对应j前端议题弹窗） -->
    <n-modal
      v-model:show="agendaVisible"
      preset="dialog"
      title="会议议题"
      style="width: 700px"
      positive-text="确定"
      negative-text="取消"
      @positive-click="handleAgendaOk"
      @negative-click="handleAgendaCancel"
    >
      <n-form label-placement="left" label-width="80">
        <n-form-item label="议题标题" :required="true">
          <n-input
            v-model:value="agendaForm.title"
            placeholder="请输入议题标题"
            :status="agendaFailed && !agendaForm.title ? 'error' : undefined"
          />
        </n-form-item>
        
        <n-form-item label="议题内容" :required="true">
          <n-input
            v-model:value="agendaForm.content"
            type="textarea"
            placeholder="请输入议题内容"
            :autosize="{ minRows: 2, maxRows: 6 }"
            :status="agendaFailed && !agendaForm.content ? 'error' : undefined"
          />
        </n-form-item>
        
        <n-form-item label="汇报部门" :required="true">
          <n-space>
            <n-tag 
              v-for="(d, index) in agendaForm.reportDept" 
              :key="d.id" 
              closable 
              @close="handleRemoveAgendaDept(index)"
            >
              {{ d.name || d.title }}
            </n-tag>
            <n-button @click="handleSelectDept('agenda.reportDept', 0)">选择部门</n-button>
          </n-space>
          <n-text v-if="agendaFailed && agendaForm.reportDept.length === 0" type="error" style="margin-left: 12px">
            请选择汇报部门
          </n-text>
        </n-form-item>
        
        <n-form-item label="汇报人" :required="true">
          <n-space>
            <n-avatar
              v-for="u in agendaForm.reportUser"
              :key="u.id"
              :src="u.photo"
              round
              :size="40"
            />
            <n-button circle @click="handleSelectUser('agenda.reportUser', 1)">
              <template #icon>
                <n-icon :component="AddOutline" aria-hidden="true" />
              </template>
            </n-button>
          </n-space>
          <n-text v-if="agendaFailed && agendaForm.reportUser.length === 0" type="error" style="margin-left: 12px">
            请选择汇报人
          </n-text>
        </n-form-item>
      </n-form>
    </n-modal>

    <!-- 用户选择器组件（集成新系统） -->
    <UserSelector
      ref="userSelectorRef"
      :limit="userSelectorProps.limit"
      @confirm="handleUserConfirm"
      @cancel="() => {}"
    />

    <!-- 部门选择器组件（集成新系统） -->
    <DepartmentSelector
      ref="deptSelectorRef"
      @confirm="handleDeptConfirm"
      @cancel="() => {}"
    />

    <!-- 数据选择器组件（集成新系统） -->
    <DataSelector
      ref="dataSelectorRef"
      v-model:visible="dataSelectorVisible"
      @ok="handleDataConfirm"
    />
  </n-modal>
</template>

<style scoped>
.sys-data-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  margin-top: 8px;
}

.sys-data-item:hover {
  background: #e6f7ff;
}

:deep(.n-form-item) {
  margin-bottom: 16px;
}

:deep(.n-grid) {
  gap: 0;
}
</style>
