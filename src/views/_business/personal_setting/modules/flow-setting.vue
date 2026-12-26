<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NImage,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTimePicker,
  NTooltip
} from 'naive-ui';
import {
  fetchDeletePlanning,
  fetchGetOaPlanning,
  fetchGetProcessConfig,
  fetchGetSystemConfig,
  fetchSaveFilePlanning,
  fetchSaveProcessConfig,
  fetchSaveTimePlanning,
  fetchSaveUserPlanning,
  fetchUpdateSystemConfig
} from '@/service/api/system/personal-setting';
import { $t } from '@/locales';

// 【对齐旧tr flowSetting.vue: 导入用户选择器和流程选择器】
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import flowModal from '@/views/_business/workflow/workflow/components/FlowSelector.vue';
import appAlicationSelector from '@/views/_business/workflow/workflow/freeflow/appAlicationSelector.vue';

defineOptions({
  name: 'FlowSetting'
});

const loading = ref(false);
const saving = ref(false);
const activeTab = ref('preference');
const userLimitNum = ref(0);
const searchUserType = ref('');
const flowType = ref('');

// 流程偏好设置
interface FlowPreference {
  defaultStartFlow: string;
  defaultStartFlowName: string;
  autoSaveInterval: number;
  showProcessDiagram: boolean;
  confirmBeforeSubmit: boolean;
  enableDraftSave: boolean;
  defaultViewMode: number;
  processSortField: string;
  processSortOrder: string;
}

type ProcessConfig = {
  defaultStartFlow?: string;
  defaultStartFlowName?: string;
  autoSaveInterval?: number;
  showProcessDiagram?: string;
  confirmBeforeSubmit?: string;
  enableDraftSave?: string;
  defaultViewMode?: number;
  processSortField?: string;
  processSortOrder?: string;
  quickComments?: string;
  [key: string]: unknown;
};

const flowPreference = reactive<FlowPreference>({
  defaultStartFlow: '',
  defaultStartFlowName: '',
  autoSaveInterval: 30,
  showProcessDiagram: true,
  confirmBeforeSubmit: true,
  enableDraftSave: true,
  defaultViewMode: 1,
  processSortField: 'createTime',
  processSortOrder: 'desc'
});

const viewModeOptions = [
  { label: $t('page.personalSetting.flowSetting.text1'), value: 1 },
  { label: $t('page.personalSetting.flowSetting.text2'), value: 2 },
  { label: $t('page.personalSetting.flowSetting.text3'), value: 3 }
];

const sortFieldOptions = [
  { label: $t('page.personalSetting.marketConfig.createTime'), value: 'createTime' },
  { label: $t('page.personalSetting.flowSetting.text4'), value: 'processName' },
  { label: $t('page.personalSetting.flowSetting.text5'), value: 'updateTime' },
  { label: $t('page.personalSetting.flowSetting.text6'), value: 'startUserName' }
];

const sortOrderOptions = [
  { label: $t('page.personalSetting.flowSetting.text7'), value: 'desc' },
  { label: $t('page.personalSetting.flowSetting.text8'), value: 'asc' }
];

// 快捷意见管理
interface QuickComment {
  id: string | number | null;
  content: string;
  type: number;
  sortOrder: number;
}

const quickComments = reactive<QuickComment[]>([]);
const isAddingComment = ref(false);
const newCommentContent = ref('');
const newCommentPriority = ref(0);

// 编辑相关状态
const editingComment = ref<QuickComment | null>(null);
const editingIndex = ref<number | null>(null);

// 上移下移按钮列定义
function getActionColumn() {
  return {
    title: $t('page.personalSetting.addBusiness.sort'),
    key: 'sort',
    width: 100,
    align: 'center' as const,
    render: (row: QuickComment, index: number) => {
      const buttons = [];
      if (index > 0) {
        buttons.push(
          h(
            NButton,
            { size: 'tiny', onClick: () => moveComment(index, 'up'), style: { marginRight: '4px' } },
            { default: () => '↑' }
          )
        );
      }
      if (index < quickComments.length - 1) {
        buttons.push(h(NButton, { size: 'tiny', onClick: () => moveComment(index, 'down') }, { default: () => '↓' }));
      }
      return buttons;
    }
  };
}

// 意见列表表格列定义
const commentColumns = computed(() => [
  getActionColumn(),
  { title: $t('page.personalSetting.flowSetting.text9'), key: 'sortOrder', width: 60, align: 'center' as const },
  { title: $t('page.personalSetting.flowSetting.content'), key: 'content' },
  {
    title: $t('page.personalSetting.flowSetting.actions'),
    key: 'actions',
    width: 160,
    align: 'center' as const,
    render: (row: QuickComment, index: number) => {
      return [
        h(
          NButton,
          { size: 'small', type: 'primary', onClick: () => editComment(row, index), style: { marginRight: '4px' } },
          { default: () => '编辑' }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => deleteComment(index)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, { default: () => '删除' }),
            default: () => '确定删除？'
          }
        )
      ];
    }
  }
]);

function addComment() {
  isAddingComment.value = true;
  newCommentContent.value = '';
}

function confirmAddComment() {
  if (!newCommentContent.value.trim()) {
    window.$message?.warning('请输入快捷意见内容');
    return;
  }
  quickComments.push({
    id: null,
    content: newCommentContent.value.trim(),
    type: 1,
    sortOrder: quickComments.length + 1
  });
  isAddingComment.value = false;
  newCommentContent.value = '';
}

function cancelAddComment() {
  isAddingComment.value = false;
  newCommentContent.value = '';
}

function deleteComment(index: number) {
  quickComments.splice(index, 1);
}

function editComment(item: QuickComment, index: number) {
  editingComment.value = { ...item };
  editingIndex.value = index;
}

function confirmEditComment() {
  if (!editingComment.value?.content.trim()) {
    window.$message?.warning('快捷意见内容不能为空');
    return;
  }
  if (editingIndex.value !== null) {
    quickComments[editingIndex.value] = { ...editingComment.value };
  }
  editingComment.value = null;
  editingIndex.value = null;
}

function cancelEditComment() {
  editingComment.value = null;
  editingIndex.value = null;
}

function moveComment(index: number, direction: 'up' | 'down') {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= quickComments.length) return;
  const temp = quickComments[index];
  quickComments[index] = quickComments[targetIndex];
  quickComments[targetIndex] = temp;
}

// 流程通知设置
interface FlowNotifyConfig {
  enable站内信: boolean;
  enable邮件: boolean;
  enable短信: boolean;
  enableAPP推送: boolean;
  enable企业微信: boolean;
  enable钉钉: boolean;
  notifyOnStart: boolean;
  notifyOnApproval: boolean;
  notifyOnComplete: boolean;
  notifyOnReject: boolean;
  notifyOnCancel: boolean;
  notifyOnCC: boolean;
  emailNotifyAddress: string;
  smsNotifyPhones: string;
  notifyFilterKeywords: string;
  enableDndMode: boolean;
  dndStartTime: string;
  dndEndTime: string;
}

const flowNotifyConfig = reactive<FlowNotifyConfig>({
  enable站内信: true,
  enable邮件: false,
  enable短信: false,
  enableAPP推送: true,
  enable企业微信: false,
  enable钉钉: false,
  notifyOnStart: true,
  notifyOnApproval: true,
  notifyOnComplete: true,
  notifyOnReject: true,
  notifyOnCancel: false,
  notifyOnCC: true,
  emailNotifyAddress: '',
  smsNotifyPhones: '',
  notifyFilterKeywords: '',
  enableDndMode: false,
  dndStartTime: '22:00',
  dndEndTime: '08:00'
});

// 加签/减签偏好
interface SignPreference {
  allowAddSign: boolean;
  allowRemoveSign: boolean;
  signNotifyType: number;
  signRequireReason: boolean;
  maxAddSignCount: number;
  autoCompleteAfterSign: boolean;
  keepOriginalApprovers: boolean;
}

const signPreference = reactive<SignPreference>({
  allowAddSign: true,
  allowRemoveSign: true,
  signNotifyType: 1,
  signRequireReason: true,
  maxAddSignCount: 5,
  autoCompleteAfterSign: false,
  keepOriginalApprovers: true
});

const signNotifyTypeOptions = [
  { label: $t('page.personalSetting.flowSetting.text10'), value: 1 },
  { label: $t('page.personalSetting.flowSetting.text11'), value: 2 },
  { label: $t('page.personalSetting.flowSetting.text12'), value: 3 },
  { label: $t('page.personalSetting.flowSetting.text13'), value: 4 }
];

// 数据结构定义（对齐旧tr flowSetting.vue）
interface PlanningValue {
  startFlowId?: string;
  processName?: string;
  sponsorName?: string;
  participantName?: string;
  sponsor?: Record<string, unknown>;
  participantList?: Record<string, unknown>[];
  userIdName?: string;
  userids?: { id: string | number; name: string }[];
  content?: string;
  memberName?: string;
  sendToName?: string;
  executorName?: string;
  member?: { id: string | number; name: string }[];
  sendTo?: { id: string | number; name: string }[];
  executor?: { id: string | number; name: string } | Record<string, unknown>;
  title?: string;
  comment?: string;
  criteria1?: string;
  criteria2?: string;
  addMode?: string;
}

interface OaPlanningItem {
  id?: string | number | null;
  dateType: number;
  week?: number | null;
  planningType: number;
  date?: number | null;
  time?: string | null;
  planningValue: PlanningValue;
}

interface FilePlanningItem {
  id?: string | number | null;
  dateType: number;
  fileTime?: number | null;
  intervalTime?: number | null;
  srcFile?: string;
  compareType: number;
  compareValueType: number;
  compareValue?: string;
  compareValue2?: string;
  fileId?: string;
  fileSheet?: string;
  sheetList?: { label: string; value: string }[];
  fileIds?: string;
  fileSheets?: string;
  sheetLists?: { label: string; value: string }[];
  cell?: string;
  cells?: string;
  planningType: number;
  planningValue: PlanningValue;
}

interface ZdItem {
  zd: string;
  col: string;
  name: string;
}

interface UserPlanningItem {
  id?: string | number | null;
  dateType: number;
  zdList: ZdItem[];
  fileId?: string;
  startRow?: number | null;
}

// 时间类型选项
const dateTypeOptions = [
  { label: $t('page.personalSetting.flowSetting.text14'), value: 1 },
  { label: $t('page.personalSetting.flowSetting.text15'), value: 2 },
  { label: $t('page.personalSetting.flowSetting.text16'), value: 3 },
  { label: $t('page.personalSetting.flowSetting.text17'), value: 4 },
  { label: $t('page.personalSetting.flowSetting.text18'), value: 5 }
];

// 星期选项
const weekOptions = [
  { label: $t('page.personalSetting.flowSetting.text19'), value: 1 },
  { label: $t('page.personalSetting.flowSetting.text20'), value: 2 },
  { label: $t('page.personalSetting.flowSetting.text21'), value: 3 },
  { label: $t('page.personalSetting.flowSetting.text22'), value: 4 },
  { label: $t('page.personalSetting.flowSetting.text23'), value: 5 },
  { label: $t('page.personalSetting.flowSetting.text24'), value: 6 },
  { label: $t('page.personalSetting.flowSetting.text25'), value: 7 }
];

// 日期选项（1-31）
const dayOptions = Array.from({ length: 31 }, (_, i) => ({
  label: String(i + 1),
  value: i + 1
}));

// 启动类型选项
const planningTypeOptions = [
  { label: $t('page.personalSetting.flowSetting.text26'), value: 1 },
  { label: $t('page.personalSetting.flowSetting.text27'), value: 2 },
  { label: $t('page.personalSetting.flowSetting.text28'), value: 3 },
  { label: $t('page.personalSetting.flowSetting.notification'), value: 4 },
  { label: $t('page.personalSetting.flowSetting.text29'), value: 5 },
  { label: $t('page.personalSetting.flowSetting.text30'), value: 6 },
  { label: $t('page.personalSetting.flowSetting.text31'), value: 7 }
];

// 比较类型选项
const compareTypeOptions = [
  { label: $t('page.personalSetting.flowSetting.text32'), value: 1 },
  { label: $t('page.personalSetting.flowSetting.text33'), value: 2 },
  { label: $t('page.personalSetting.flowSetting.text34'), value: 3 },
  { label: $t('page.personalSetting.flowSetting.text35'), value: 4 },
  { label: $t('page.personalSetting.flowSetting.text36'), value: 5 },
  { label: $t('page.personalSetting.flowSetting.text37'), value: 6 },
  { label: $t('page.personalSetting.flowSetting.text38'), value: 7 }
];

// 比较值类型选项
const compareValueTypeOptions = [
  { label: $t('page.personalSetting.flowSetting.text39'), value: 1 },
  { label: $t('page.personalSetting.flowSetting.text40'), value: 2 }
];

// 存储方式选项
const addModeOptions = [
  { label: $t('page.personalSetting.flowSetting.text41'), value: '1' },
  { label: $t('page.personalSetting.flowSetting.text42'), value: '2' }
];

// 创建默认的 planningValue - 【对齐旧tr flowSetting.vue 第576-592行】
function createDefaultPlanningValue(): PlanningValue {
  return {
    startFlowId: '',
    sponsorName: '',
    participantName: '',
    sponsor: {},
    participantList: [],
    processName: '',
    userIdName: '',
    userids: [],
    content: '',
    memberName: '',
    sendToName: '',
    executorName: '',
    member: [],
    sendTo: [],
    executor: {},
    title: '',
    comment: '',
    criteria1: '',
    criteria2: '',
    addMode: ''
  };
}

// 时间计划数据
const oaPlanningList = reactive<OaPlanningItem[]>([
  {
    id: null,
    dateType: 1,
    week: null,
    planningType: 1,
    date: null,
    time: null,
    planningValue: createDefaultPlanningValue()
  }
]);

// 文件计划数据
const filePlanningList = reactive<FilePlanningItem[]>([
  {
    id: null,
    dateType: 9,
    fileTime: null,
    intervalTime: null,
    srcFile: '',
    compareType: 1,
    compareValueType: 1,
    compareValue: '',
    compareValue2: '',
    fileId: '',
    fileSheet: '',
    sheetList: [],
    fileIds: '',
    fileSheets: '',
    sheetLists: [],
    cell: '',
    cells: '',
    planningType: 1,
    planningValue: createDefaultPlanningValue()
  }
]);

// 用户存储计划数据
const userPlanningList = reactive<UserPlanningItem[]>([
  {
    id: null,
    dateType: 10,
    zdList: [
      { zd: 'no', col: '', name: '工号' },
      { zd: 'name', col: '', name: '姓名' },
      { zd: 'dept', col: '', name: '部门' },
      { zd: 'company', col: '', name: '公司' }
    ],
    fileId: '',
    startRow: null
  }
]);

// 数据加载与保存

/**
 * 保存/删除类接口的 flat 响应成功判定。
 * 服务层泛型多声明为 boolean，但响应拦截器在 R.data 为 null 时会把完整 R 信封
 * （{ code, msg }）作为 data 返回；两种运行时形状都需兼容。
 */
function isMutationSuccess(data: unknown): boolean {
  if (data === true) return true;
  if (data && typeof data === 'object' && 'code' in data) {
    const code = (data as { code?: number }).code;
    return code === 0 || code === 200;
  }
  return false;
}

/** 从保存/删除类响应中取后端提示消息，缺省回退到 fallback */
function mutationMessage(data: unknown, fallback: string): string {
  if (data && typeof data === 'object' && 'msg' in data) {
    return (data as { msg?: string }).msg || fallback;
  }
  return fallback;
}

async function loadData() {
  loading.value = true;
  try {
    const { data: configData, error: configError } = await fetchGetProcessConfig();
    if (!configError && configData) {
      if (configData.defaultStartFlow) flowPreference.defaultStartFlow = String(configData.defaultStartFlow);
      if (configData.defaultStartFlowName)
        flowPreference.defaultStartFlowName = String(configData.defaultStartFlowName);
      if (configData.autoSaveInterval) flowPreference.autoSaveInterval = Number(configData.autoSaveInterval);
      if (configData.showProcessDiagram !== undefined)
        flowPreference.showProcessDiagram = configData.showProcessDiagram === '1';
      if (configData.confirmBeforeSubmit !== undefined)
        flowPreference.confirmBeforeSubmit = configData.confirmBeforeSubmit === '1';
      if (configData.enableDraftSave !== undefined) flowPreference.enableDraftSave = configData.enableDraftSave === '1';
      if (configData.defaultViewMode) flowPreference.defaultViewMode = Number(configData.defaultViewMode);
      if (configData.processSortField) flowPreference.processSortField = String(configData.processSortField);
      if (configData.processSortOrder) flowPreference.processSortOrder = String(configData.processSortOrder);

      if (configData.quickComments) {
        try {
          const comments =
            typeof configData.quickComments === 'string'
              ? JSON.parse(configData.quickComments)
              : configData.quickComments;
          if (Array.isArray(comments)) {
            quickComments.splice(0, quickComments.length, ...comments);
          }
        } catch (e) {
          console.error('解析快捷意见失败', e);
        }
      }

      if (configData.enable站内信 !== undefined) flowNotifyConfig.enable站内信 = configData.enable站内信 === '1';
      if (configData.enable邮件 !== undefined) flowNotifyConfig.enable邮件 = configData.enable邮件 === '1';
      if (configData.enable短信 !== undefined) flowNotifyConfig.enable短信 = configData.enable短信 === '1';
      if (configData.enableAPP推送 !== undefined) flowNotifyConfig.enableAPP推送 = configData.enableAPP推送 === '1';
      if (configData.enable企业微信 !== undefined) flowNotifyConfig.enable企业微信 = configData.enable企业微信 === '1';
      if (configData.enable钉钉 !== undefined) flowNotifyConfig.enable钉钉 = configData.enable钉钉 === '1';
      if (configData.notifyOnStart !== undefined) flowNotifyConfig.notifyOnStart = configData.notifyOnStart === '1';
      if (configData.notifyOnApproval !== undefined)
        flowNotifyConfig.notifyOnApproval = configData.notifyOnApproval === '1';
      if (configData.notifyOnComplete !== undefined)
        flowNotifyConfig.notifyOnComplete = configData.notifyOnComplete === '1';
      if (configData.notifyOnReject !== undefined) flowNotifyConfig.notifyOnReject = configData.notifyOnReject === '1';
      if (configData.notifyOnCancel !== undefined) flowNotifyConfig.notifyOnCancel = configData.notifyOnCancel === '1';
      if (configData.notifyOnCC !== undefined) flowNotifyConfig.notifyOnCC = configData.notifyOnCC === '1';
      if (configData.emailNotifyAddress)
        flowNotifyConfig.emailNotifyAddress = String(configData.emailNotifyAddress);
      if (configData.smsNotifyPhones) flowNotifyConfig.smsNotifyPhones = String(configData.smsNotifyPhones);
      if (configData.notifyFilterKeywords)
        flowNotifyConfig.notifyFilterKeywords = String(configData.notifyFilterKeywords);
      if (configData.enableDndMode !== undefined) flowNotifyConfig.enableDndMode = configData.enableDndMode === '1';
      if (configData.dndStartTime) flowNotifyConfig.dndStartTime = String(configData.dndStartTime);
      if (configData.dndEndTime) flowNotifyConfig.dndEndTime = String(configData.dndEndTime);

      if (configData.allowAddSign !== undefined) signPreference.allowAddSign = configData.allowAddSign === '1';
      if (configData.allowRemoveSign !== undefined) signPreference.allowRemoveSign = configData.allowRemoveSign === '1';
      if (configData.signNotifyType) signPreference.signNotifyType = Number(configData.signNotifyType);
      if (configData.signRequireReason !== undefined)
        signPreference.signRequireReason = configData.signRequireReason === '1';
      if (configData.maxAddSignCount) signPreference.maxAddSignCount = Number(configData.maxAddSignCount);
      if (configData.autoCompleteAfterSign !== undefined)
        signPreference.autoCompleteAfterSign = configData.autoCompleteAfterSign === '1';
      if (configData.keepOriginalApprovers !== undefined)
        signPreference.keepOriginalApprovers = configData.keepOriginalApprovers === '1';
    }
  } finally {
    loading.value = false;
  }
}

async function handleSavePreference() {
  saving.value = true;
  try {
    const data: Record<string, unknown> = {
      defaultStartFlow: flowPreference.defaultStartFlow,
      defaultStartFlowName: flowPreference.defaultStartFlowName,
      autoSaveInterval: flowPreference.autoSaveInterval,
      showProcessDiagram: flowPreference.showProcessDiagram ? '1' : '0',
      confirmBeforeSubmit: flowPreference.confirmBeforeSubmit ? '1' : '0',
      enableDraftSave: flowPreference.enableDraftSave ? '1' : '0',
      defaultViewMode: flowPreference.defaultViewMode,
      processSortField: flowPreference.processSortField,
      processSortOrder: flowPreference.processSortOrder
    };
    const saveRes = await fetchSaveProcessConfig(data as ProcessConfig);
    if (isMutationSuccess(saveRes.data)) {
      window.$message?.success($t('common.saveSuccess'));
    } else {
      window.$message?.error(mutationMessage(saveRes.data, '保存失败'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveQuickComments() {
  saving.value = true;
  try {
    const data = { quickComments: JSON.stringify(quickComments) };
    const saveRes = await fetchSaveProcessConfig(data as ProcessConfig);
    if (isMutationSuccess(saveRes.data)) {
      window.$message?.success($t('common.saveSuccess'));
    } else {
      window.$message?.error(mutationMessage(saveRes.data, '保存失败'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveNotifyConfig() {
  saving.value = true;
  try {
    const data: Record<string, unknown> = {
      enable站内信: flowNotifyConfig.enable站内信 ? '1' : '0',
      enable邮件: flowNotifyConfig.enable邮件 ? '1' : '0',
      enable短信: flowNotifyConfig.enable短信 ? '1' : '0',
      enableAPP推送: flowNotifyConfig.enableAPP推送 ? '1' : '0',
      enable企业微信: flowNotifyConfig.enable企业微信 ? '1' : '0',
      enable钉钉: flowNotifyConfig.enable钉钉 ? '1' : '0',
      notifyOnStart: flowNotifyConfig.notifyOnStart ? '1' : '0',
      notifyOnApproval: flowNotifyConfig.notifyOnApproval ? '1' : '0',
      notifyOnComplete: flowNotifyConfig.notifyOnComplete ? '1' : '0',
      notifyOnReject: flowNotifyConfig.notifyOnReject ? '1' : '0',
      notifyOnCancel: flowNotifyConfig.notifyOnCancel ? '1' : '0',
      notifyOnCC: flowNotifyConfig.notifyOnCC ? '1' : '0',
      emailNotifyAddress: flowNotifyConfig.emailNotifyAddress,
      smsNotifyPhones: flowNotifyConfig.smsNotifyPhones,
      notifyFilterKeywords: flowNotifyConfig.notifyFilterKeywords,
      enableDndMode: flowNotifyConfig.enableDndMode ? '1' : '0',
      dndStartTime: flowNotifyConfig.dndStartTime,
      dndEndTime: flowNotifyConfig.dndEndTime
    };
    const saveRes = await fetchSaveProcessConfig(data as ProcessConfig);
    if (isMutationSuccess(saveRes.data)) {
      window.$message?.success($t('common.saveSuccess'));
    } else {
      window.$message?.error(mutationMessage(saveRes.data, '保存失败'));
    }
  } finally {
    saving.value = false;
  }
}

async function handleSaveSignPreference() {
  saving.value = true;
  try {
    const data: Record<string, unknown> = {
      allowAddSign: signPreference.allowAddSign ? '1' : '0',
      allowRemoveSign: signPreference.allowRemoveSign ? '1' : '0',
      signNotifyType: signPreference.signNotifyType,
      signRequireReason: signPreference.signRequireReason ? '1' : '0',
      maxAddSignCount: signPreference.maxAddSignCount,
      autoCompleteAfterSign: signPreference.autoCompleteAfterSign ? '1' : '0',
      keepOriginalApprovers: signPreference.keepOriginalApprovers ? '1' : '0'
    };
    const saveRes = await fetchSaveProcessConfig(data as ProcessConfig);
    if (isMutationSuccess(saveRes.data)) {
      window.$message?.success($t('common.saveSuccess'));
    } else {
      window.$message?.error(mutationMessage(saveRes.data, '保存失败'));
    }
  } finally {
    saving.value = false;
  }
}

// 时间计划/文件计划/用户存储计划 相关方法（对齐旧tr flowSetting.vue）

// 时间转换 - 【对齐旧tr flowSetting.vue setTime方法】
function setTime(time: string | Date | null): string {
  if (!time) return '';
  // 【对齐旧tr: moment(time).format('HH:mm')】
  if (typeof time === 'string') {
    return time; // 如果是字符串直接返回
  }
  const d = new Date(time);
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

// 格式化时间 - 对齐旧tr onChangeTime方法
function formatTime(time: string | null): string {
  if (!time) return '';
  return time;
}

// 解析时间字符串为 Date - 对齐旧tr getAllOaPlanning方法
function parseTime(timeStr: string | null): Date | null {
  if (!timeStr) return null;
  // 【对齐旧tr: moment(this.setPlanning.oaplanning[i].time, 'HH:mm')】
  const [hours, minutes] = timeStr.split(':').map(Number);
  const date = new Date();
  date.setHours(hours || 0, minutes || 0, 0, 0);
  return date;
}

// 添加时间计划项 - 【对齐旧tr flowSetting.vue copyStepRouter方法 - oaplanning分支】
function addOaPlanning() {
  // 【对齐旧tr: stpeRouterConfig.id = null, dateType = 1, week = null, planningType = 1, date = null, time = null】
  oaPlanningList.push({
    id: null,
    dateType: 1,
    week: null,
    planningType: 1,
    date: null,
    time: null,
    planningValue: createDefaultPlanningValue()
  });
}

// 删除时间计划项 - 【对齐旧tr flowSetting.vue deleteStepRouter方法】
function deleteOaPlanning(index: number, id?: string | number | null) {
  if (oaPlanningList.length > 1) {
    if (id) {
      window.$dialog?.warning({
        title: $t('page.personalSetting.flowSetting.text43'),
        content: $t('page.personalSetting.flowSetting.text44'),
        positiveText: '确定',
        negativeText: '取消',
        onPositiveClick: async () => {
          try {
            const res = await fetchDeletePlanning(id);
            // 【20261002-整改: R.SUCCESS=200，保存/删除类 res.data 为整个 R 对象】
            if (isMutationSuccess(res.data)) {
              window.$message?.success('删除成功');
              oaPlanningList.splice(index, 1);
            } else {
              window.$message?.error(mutationMessage(res.data, '保存失败'));
            }
          } catch (e) {
            window.$message?.error('删除失败');
          }
        }
      });
    } else {
      oaPlanningList.splice(index, 1);
    }
  }
}

// 保存时间计划 - 【对齐旧tr flowSetting.vue submitTime方法】
async function saveOaPlanning(index: number) {
  saving.value = true;
  try {
    const item = oaPlanningList[index];
    // 【对齐旧tr: oaplanningData.time = this.setTime(oaplanningData.time)】
    const data = {
      ...item,
      time: item.time ? setTime(typeof item.time === 'string' ? item.time : item.time) : null
    };
    const res = await fetchSaveTimePlanning(data);
    // 【20261002-整改: R.SUCCESS=200，保存/删除类 res.data 为整个 R 对象】
    if (isMutationSuccess(res.data)) {
      window.$message?.success('新增成功');
      loadOaPlanning();
    } else {
      window.$message?.error(mutationMessage(res.data, '保存失败'));
      loadOaPlanning();
    }
  } finally {
    saving.value = false;
  }
}

// 添加文件计划项 - 【对齐旧tr flowSetting.vue copyStepRouter方法 - fileplanning分支】
function addFilePlanning() {
  // 【对齐旧tr: intervalTime='', srcFile=null, sheetLists='', 全部字段都重置】
  filePlanningList.push({
    id: null,
    dateType: 9,
    fileTime: null,
    intervalTime: null,
    srcFile: '',
    compareType: 1,
    compareValueType: 1,
    compareValue: '',
    compareValue2: '',
    fileId: '',
    fileSheet: '',
    sheetList: [],
    fileIds: '',
    fileSheets: '',
    sheetLists: [],
    cell: '',
    cells: '',
    planningType: 1,
    planningValue: createDefaultPlanningValue()
  });
}

// 删除文件计划项 - 【对齐旧tr flowSetting.vue deleteStepRouter方法】
function deleteFilePlanning(index: number, id?: string | number | null) {
  if (filePlanningList.length > 1) {
    if (id) {
      window.$dialog?.warning({
        title: $t('page.personalSetting.flowSetting.text45'),
        content: $t('page.personalSetting.flowSetting.text46'),
        positiveText: '确定',
        negativeText: '取消',
        onPositiveClick: async () => {
          try {
            const res = await fetchDeletePlanning(id);
            // 【20261002-整改: R.SUCCESS=200，保存/删除类 res.data 为整个 R 对象】
            if (isMutationSuccess(res.data)) {
              window.$message?.success('删除成功');
              filePlanningList.splice(index, 1);
            } else {
              window.$message?.error(mutationMessage(res.data, '保存失败'));
            }
          } catch (e) {
            window.$message?.error('删除失败');
          }
        }
      });
    } else {
      filePlanningList.splice(index, 1);
    }
  }
}

// 保存文件计划 - 【对齐旧tr flowSetting.vue submitFile方法】
async function saveFilePlanning(index: number) {
  saving.value = true;
  try {
    const item = filePlanningList[index];
    // 【对齐旧tr: srcFile = fileId + '!' + fileSheet + '!' + cell】
    const srcFile = `${item.fileId || ''}!${item.fileSheet || ''}!${item.cell || ''}`;
    let compareValue = item.compareValue || '';
    // 【对齐旧tr: if (fileplanningData.compareValueType == 2)】
    if (item.compareValueType === 2) {
      compareValue = `${item.fileIds || ''}!${item.fileSheets || ''}!${item.cells || ''}`;
    }
    const data = {
      ...item,
      srcFile,
      compareValue
    };
    const res = await fetchSaveFilePlanning(data);
    // 【20261002-整改: R.SUCCESS=200，保存/删除类 res.data 为整个 R 对象】
    if (isMutationSuccess(res.data)) {
      window.$message?.success('新增成功');
      loadOaPlanning();
    } else {
      window.$message?.error(mutationMessage(res.data, '保存失败'));
      loadOaPlanning();
    }
  } finally {
    saving.value = false;
  }
}

// 添加用户存储计划项 - 【对齐旧tr flowSetting.vue copyStepRouter方法 - userplanning分支】
function addUserPlanning() {
  // 【对齐旧tr: startRow = ''】
  userPlanningList.push({
    id: null,
    dateType: 10,
    zdList: [
      { zd: 'no', col: '', name: '工号' },
      { zd: 'name', col: '', name: '姓名' },
      { zd: 'dept', col: '', name: '部门' },
      { zd: 'company', col: '', name: '公司' }
    ],
    fileId: '',
    startRow: null
  });
}

// 删除用户存储计划项 - 【对齐旧tr flowSetting.vue deleteStepRouter方法】
function deleteUserPlanning(index: number, id?: string | number | null) {
  if (userPlanningList.length > 1) {
    if (id) {
      window.$dialog?.warning({
        title: $t('page.personalSetting.flowSetting.text47'),
        content: $t('page.personalSetting.flowSetting.text48'),
        positiveText: '确定',
        negativeText: '取消',
        onPositiveClick: async () => {
          try {
            const res = await fetchDeletePlanning(id);
            // 【20261002-整改: R.SUCCESS=200，保存/删除类 res.data 为整个 R 对象】
            if (isMutationSuccess(res.data)) {
              window.$message?.success('删除成功');
              userPlanningList.splice(index, 1);
            } else {
              window.$message?.error(mutationMessage(res.data, '保存失败'));
            }
          } catch (e) {
            window.$message?.error('删除失败');
          }
        }
      });
    } else {
      userPlanningList.splice(index, 1);
    }
  }
}

// 保存用户存储计划 - 【对齐旧tr flowSetting.vue submit方法】
async function saveUserPlanning(index: number) {
  saving.value = true;
  try {
    const item = userPlanningList[index];
    const res = await fetchSaveUserPlanning(item);
    // 【20261002-整改: R.SUCCESS=200，保存/删除类 res.data 为整个 R 对象】
    if (isMutationSuccess(res.data)) {
      window.$message?.success('新增成功');
      loadOaPlanning();
    } else {
      window.$message?.error(mutationMessage(res.data, '保存失败'));
      loadOaPlanning();
    }
  } finally {
    saving.value = false;
  }
}

// 加载所有计划数据 - 【对齐旧tr flowSetting.vue getAllOaPlanning方法】
async function loadOaPlanning() {
  try {
    const res = await fetchGetOaPlanning();
    // 【20261002-整改: 查询类 res.data 已剥壳为 {oaplanning,fileplanning,userplanning}】
    if (res.data) {
      // 服务层泛型声明为 OaPlanning[]，但后端实际返回三计划聚合对象，按真实形状局部断言
      const data = res.data as unknown as {
        oaplanning?: Record<string, unknown>[];
        fileplanning?: Record<string, unknown>[];
        userplanning?: Record<string, unknown>[];
      };
      if (data) {
        const oaplanning = data.oaplanning || [];
        const fileplanning = data.fileplanning || [];
        const userplanning = data.userplanning || [];

        // 【对齐旧tr: if (oaplanning.length > 0) 而不是 if (data.oaplanning && data.oaplanning.length > 0)】
        if (oaplanning.length > 0) {
          // 后端聚合记录为无类型 JSON，dateType/planningType 等必填字段由后端下发，边界处按 UI 模型精确断言
          const mappedOaPlanning = oaplanning.map((item: Record<string, unknown>) => ({
            ...item,
            // 【对齐旧tr: moment(item.time, 'HH:mm')】
            time: item.time ? parseTime(item.time as string) : null,
            planningValue: {
              ...createDefaultPlanningValue(),
              ...((item.planningValue as Record<string, unknown>) || {})
            }
          })) as unknown as OaPlanningItem[];
          oaPlanningList.splice(0, oaPlanningList.length, ...mappedOaPlanning);
        }
        // 【对齐旧tr: if (fileplanning.length > 0) 循环内部逐项解析，最后统一赋值】
        if (fileplanning.length > 0) {
          const processedFileplanning = fileplanning.map((item: Record<string, unknown>) => {
            const srcFile = (item.srcFile as string) || '';
            const srcParts = srcFile.split('!');
            const processedItem = {
              ...item,
              fileId: srcParts[0] || '',
              fileSheet: srcParts[1] || '',
              cell: srcParts[2] || '',
              compareValueType: item.compareValueType || 1,
              // 【对齐旧tr: compareValueType != 2 时 compareValue 取原值】
              compareValue: item.compareValueType === 2 ? '' : (item.compareValue as string) || '',
              planningValue: {
                ...createDefaultPlanningValue(),
                ...((item.planningValue as Record<string, unknown>) || {})
              }
            };
            // 【对齐旧tr: if (fileplanning[i].compareValueType == 2) 单独处理 compareValue 分割】
            if (item.compareValueType === 2) {
              const compareValueStr = (item.compareValue as string) || '';
              const list = compareValueStr.split('!');
              (processedItem as Record<string, unknown>).fileIds = list[0] || '';
              (processedItem as Record<string, unknown>).fileSheets = list[1] || '';
              (processedItem as Record<string, unknown>).cells = list[2] || '';
            }
            return processedItem;
          });
          filePlanningList.splice(
            0,
            filePlanningList.length,
            ...(processedFileplanning as unknown as FilePlanningItem[])
          );
        }
        // 【对齐旧tr: if (userplanning.length > 0) 直接赋值】
        if (userplanning.length > 0) {
          userPlanningList.splice(
            0,
            userPlanningList.length,
            ...(userplanning as unknown as UserPlanningItem[])
          );
        }
      }
    }
  } catch (e) {
    console.error('加载计划数据失败', e);
  }
}

// 【对齐旧tr flowSetting.vue: 用户选择器相关方法】
// 用户选择回调
function userSelectorFun(data: { id: string | number; name: string }[]) {
  let userName = '';
  const userArr: { id: string | number; name: string }[] = [];
  for (const i in data) {
    if (userName.length > 0) {
      userName += '、';
    }
    userName += data[i].name;
    if (data.length > 0) {
      userArr.push({
        id: data[i].id,
        name: data[i].name
      });
    }
  }

  // 选择时间计划主办人 - 【对齐旧tr: sponsor】
  if (searchUserType.value.includes('sponsor')) {
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      oaPlanningList[idx].planningValue.sponsorName = userName;
      if (userArr.length > 0) {
        oaPlanningList[idx].planningValue.sponsor = userArr[0];
      } else {
        oaPlanningList[idx].planningValue.sponsor = {};
      }
    }
  } else if (searchUserType.value.includes('participants')) {
    // 选择时间计划经办人 - 【对齐旧tr: participants】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      oaPlanningList[idx].planningValue.participantName = userName;
      oaPlanningList[idx].planningValue.participantList = userArr;
    }
  } else if (searchUserType.value.includes('userIdName')) {
    // 选择时间计划通知人 - 【对齐旧tr: userIdName】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      oaPlanningList[idx].planningValue.userIdName = userName;
      oaPlanningList[idx].planningValue.userids = userArr;
    }
  } else if (searchUserType.value.includes('member')) {
    // 选择时间计划任务成员 - 【对齐旧tr: member】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      oaPlanningList[idx].planningValue.memberName = userName;
      oaPlanningList[idx].planningValue.member = userArr;
    }
  } else if (searchUserType.value.includes('sendTo')) {
    // 选择时间计划抄送成员 - 【对齐旧tr: sendTo】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      oaPlanningList[idx].planningValue.sendToName = userName;
      oaPlanningList[idx].planningValue.sendTo = userArr;
    }
  } else if (searchUserType.value.includes('executor')) {
    // 选择时间计划负责人 - 【对齐旧tr: executor】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      oaPlanningList[idx].planningValue.executorName = userName;
      if (userArr.length > 0) {
        oaPlanningList[idx].planningValue.executor = userArr[0];
      } else {
        oaPlanningList[idx].planningValue.executor = {};
      }
    }
  }

  // 选择文件计划主办人 - 【对齐旧tr: fileplanningSponsor】
  else if (searchUserType.value.includes('fileplanningSponsor')) {
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      filePlanningList[idx].planningValue.sponsorName = userName;
      if (userArr.length > 0) {
        filePlanningList[idx].planningValue.sponsor = userArr[0];
      } else {
        filePlanningList[idx].planningValue.sponsor = {};
      }
    }
  } else if (searchUserType.value.includes('fileplanningParticipants')) {
    // 选择文件计划经办人 - 【对齐旧tr: fileplanningParticipants】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      filePlanningList[idx].planningValue.participantName = userName;
      filePlanningList[idx].planningValue.participantList = userArr;
    }
  } else if (searchUserType.value.includes('fileUserIdName')) {
    // 选择文件计划通知人员 - 【对齐旧tr: fileUserIdName】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      filePlanningList[idx].planningValue.userIdName = userName;
      filePlanningList[idx].planningValue.userids = userArr;
    }
  } else if (searchUserType.value.includes('fileMember')) {
    // 选择文件计划任务成员 - 【对齐旧tr: fileMember】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      filePlanningList[idx].planningValue.memberName = userName;
      filePlanningList[idx].planningValue.member = userArr;
    }
  } else if (searchUserType.value.includes('fileSendTo')) {
    // 选择文件计划抄送成员 - 【对齐旧tr: fileSendTo】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      filePlanningList[idx].planningValue.sendToName = userName;
      filePlanningList[idx].planningValue.sendTo = userArr;
    }
  } else if (searchUserType.value.includes('fileExecutor')) {
    // 选择文件计划负责人 - 【对齐旧tr: fileExecutor】
    const searchUserTypeArr = searchUserType.value.split('#');
    if (searchUserTypeArr.length == 2) {
      const idx = Number(searchUserTypeArr[1]);
      filePlanningList[idx].planningValue.executorName = userName;
      if (userArr.length > 0) {
        filePlanningList[idx].planningValue.executor = userArr[0];
      } else {
        filePlanningList[idx].planningValue.executor = {};
      }
    }
  }
}

// 选择主办人 - 【对齐旧tr flowSetting.vue setSponsor方法】
function setSponsor(userType: string, index: number, type: string) {
  searchUserType.value = `${userType}#${index}`;
  userLimitNum.value = 1;
  const arr: { id: string | number; name: string }[] = [];
  if (type === 'oaplanning') {
    const obj = oaPlanningList[index].planningValue.sponsor;
    if (obj != undefined && Object.keys(obj).length != 0) {
      arr.push(obj as { id: string | number; name: string });
    }
  } else if (type === 'fileplanning') {
    const obj = filePlanningList[index].planningValue.sponsor;
    if (obj != undefined && Object.keys(obj).length != 0) {
      arr.push(obj as { id: string | number; name: string });
    }
  }
  userSelectorModel.value?.show(arr);
}

// 选择经办人 - 【对齐旧tr flowSetting.vue setParticipants方法】
function setParticipants(userType: string, index: number, type: string) {
  searchUserType.value = `${userType}#${index}`;
  userLimitNum.value = 0;
  if (type === 'oaplanning') {
    userSelectorModel.value?.show(
      (oaPlanningList[index].planningValue.participantList as { id: string | number; name: string }[]) || []
    );
  } else if (type === 'fileplanning') {
    userSelectorModel.value?.show(
      (filePlanningList[index].planningValue.participantList as { id: string | number; name: string }[]) || []
    );
  }
}

// 选择通知人员 - 【对齐旧tr flowSetting.vue setUserIdName方法】
function setUserIdName(userType: string, index: number, type: string) {
  searchUserType.value = `${userType}#${index}`;
  userLimitNum.value = 0;
  if (type === 'oaplanning') {
    userSelectorModel.value?.show(oaPlanningList[index].planningValue.userids || []);
  } else if (type === 'fileplanning') {
    userSelectorModel.value?.show(filePlanningList[index].planningValue.userids || []);
  }
}

// 选择任务成员 - 【对齐旧tr flowSetting.vue setTsakUser方法】
function setTsakUser(userType: string, index: number, type: string) {
  searchUserType.value = `${userType}#${index}`;
  userLimitNum.value = 0;
  if (type === 'oaplanning') {
    userSelectorModel.value?.show(
      (oaPlanningList[index].planningValue.member as { id: string | number; name: string }[]) || []
    );
  } else if (type === 'fileplanning') {
    userSelectorModel.value?.show(
      (filePlanningList[index].planningValue.member as { id: string | number; name: string }[]) || []
    );
  }
}

// 选择抄送成员 - 【对齐旧tr flowSetting.vue setCopeUser方法】
function setCopeUser(userType: string, index: number, type: string) {
  searchUserType.value = `${userType}#${index}`;
  userLimitNum.value = 0;
  if (type === 'oaplanning') {
    userSelectorModel.value?.show(
      (oaPlanningList[index].planningValue.sendTo as { id: string | number; name: string }[]) || []
    );
  } else if (type === 'fileplanning') {
    userSelectorModel.value?.show(
      (filePlanningList[index].planningValue.sendTo as { id: string | number; name: string }[]) || []
    );
  }
}

// 选择负责人 - 【对齐旧tr flowSetting.vue setExecutorUser方法】
function setExecutorUser(userType: string, index: number, type: string) {
  searchUserType.value = `${userType}#${index}`;
  userLimitNum.value = 1;
  const arr: { id: string | number; name: string }[] = [];
  if (type === 'oaplanning') {
    const obj = oaPlanningList[index].planningValue.executor;
    if (obj != undefined && Object.keys(obj).length != 0) {
      arr.push(obj as { id: string | number; name: string });
    }
  } else if (type === 'fileplanning') {
    const obj = filePlanningList[index].planningValue.executor;
    if (obj != undefined && Object.keys(obj).length != 0) {
      arr.push(obj as { id: string | number; name: string });
    }
  }
  userSelectorModel.value?.show(arr);
}

// 流程选择回调 - 【对齐旧tr flowSetting.vue setFlowModal方法】
function setFlowModal(value: { id: string; name: string }[]) {
  if (value.length > 0) {
    const flowData = value[0];
    // 旧版选择器回调把行下标放在数组第二位；保持原取值逻辑，仅做精确类型断言
    const index = value[1] as unknown as number;
    if (flowType.value === 'oaplanning') {
      oaPlanningList[index].planningValue.processName = flowData.name;
      oaPlanningList[index].planningValue.startFlowId = flowData.id;
    } else if (flowType.value === 'fileplanning') {
      filePlanningList[index].planningValue.processName = flowData.name;
      filePlanningList[index].planningValue.startFlowId = flowData.id;
    }
  }
}

// 应用选择回调 - 【对齐旧tr flowSetting.vue setAppcation方法】
function setAppcation(value: { id: string; appName: string }[]) {
  if (value.length > 0) {
    const flowData = value[0];
    // 旧版选择器回调把行下标放在数组第二位；保持原取值逻辑，仅做精确类型断言
    const index = value[1] as unknown as number;
    if (flowType.value === 'oaplanning') {
      oaPlanningList[index].planningValue.processName = flowData.appName;
      oaPlanningList[index].planningValue.startFlowId = flowData.id;
    } else if (flowType.value === 'fileplanning') {
      filePlanningList[index].planningValue.processName = flowData.appName;
      filePlanningList[index].planningValue.startFlowId = flowData.id;
    }
  }
}

// 打开流程选择器 - 【对齐旧tr flowSetting.vue changeFlowModel方法】
function changeFlowModel(index: number, type: string) {
  flowType.value = type;
  flowModalRef.value?.open(index);
}

// 打开应用选择器 - 【对齐旧tr flowSetting.vue changeAppliaction方法】
function changeAppliaction(index: number, type: string) {
  flowType.value = type;
  appAlicationSelectorRef.value?.open(index);
}

// 组件引用
const userSelectorModel = ref<InstanceType<typeof UserSelector> | null>(null);
const flowModalRef = ref();
const appAlicationSelectorRef = ref();

onMounted(() => {
  loadData();
  loadOaPlanning();
});
</script>

<template>
  <NSpin :show="loading">
    <NCard :bordered="false" size="small" class="mb-16px">
      <template #header>
        <span class="text-16px font-500">{{ $t('page.personalSetting.flowSetting.text1') }}</span>
      </template>
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- 流程偏好设置 -->
        <NTabPane name="preference" tab="流程偏好">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">偏好配置</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem label="默认发起流程">
                  <NInput
                    v-model:value="flowPreference.defaultStartFlowName"
                    placeholder="选择默认发起流程"
                    readonly
                    class="w-200px"
                  />
                  <NButton size="small" type="primary" class="ml-8px">选择</NButton>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="自动保存间隔">
                  <NInputNumber v-model:value="flowPreference.autoSaveInterval" :min="10" :max="300" class="w-100px" />
                  <span class="ml-8px">秒</span>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="默认视图模式">
                  <NSelect v-model:value="flowPreference.defaultViewMode" :options="viewModeOptions" class="w-150px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="流程排序">
                  <NSelect
                    v-model:value="flowPreference.processSortField"
                    :options="sortFieldOptions"
                    class="w-120px"
                  />
                  <NSelect
                    v-model:value="flowPreference.processSortOrder"
                    :options="sortOrderOptions"
                    class="ml-8px w-100px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="显示流程图">
                  <NSwitch v-model:value="flowPreference.showProcessDiagram" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="提交前确认">
                  <NSwitch v-model:value="flowPreference.confirmBeforeSubmit" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="启用草稿保存">
                  <NSwitch v-model:value="flowPreference.enableDraftSave" />
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="mt-16px">
              <NButton type="primary" :loading="saving" @click="handleSavePreference">保存</NButton>
            </div>
          </NCard>
        </NTabPane>

        <!-- 快捷意见管理 -->
        <NTabPane name="quickComment" tab="快捷意见">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <div class="flex items-center justify-between">
                <span class="text-14px font-500">快捷意见管理</span>
                <NButton size="small" type="primary" @click="addComment">
                  <template #icon>
                    <span class="i-ant-design-plus-outlined" />
                  </template>
                  添加
                </NButton>
              </div>
            </template>
            <NAlert type="info" class="mb-16px">快捷意见可在流程审批时快速选择使用，支持增删改和排序。</NAlert>

            <!-- 添加新意见 -->
            <div v-if="isAddingComment" class="border-radius-8px mb-16px border bg-gray-50 p-16px">
              <NInput
                v-model:value="newCommentContent"
                type="textarea"
                placeholder="请输入快捷意见内容"
                :rows="2"
                class="mb-12px"
              />
              <NSpace>
                <NButton size="small" type="primary" @click="confirmAddComment">确定</NButton>
                <NButton size="small" @click="cancelAddComment">取消</NButton>
              </NSpace>
            </div>

            <!-- 编辑意见 -->
            <div v-if="editingComment" class="border-radius-8px mb-16px border bg-gray-50 p-16px">
              <NInput
                v-model:value="editingComment.content"
                type="textarea"
                placeholder="请输入快捷意见内容"
                :rows="2"
                class="mb-12px"
              />
              <NSpace>
                <NButton size="small" type="primary" @click="confirmEditComment">确定</NButton>
                <NButton size="small" @click="cancelEditComment">取消</NButton>
              </NSpace>
            </div>

            <!-- 意见列表 -->
            <div v-if="quickComments.length > 0">
              <NDataTable
                :bordered="false"
                :single-line="false"
                size="small"
                :columns="commentColumns"
                :data="quickComments"
              />
            </div>
            <NEmpty v-else description="暂无快捷意见" />

            <div v-if="quickComments.length > 0" class="mt-16px">
              <NButton type="primary" :loading="saving" @click="handleSaveQuickComments">保存</NButton>
            </div>
          </NCard>
        </NTabPane>

        <!-- 流程通知设置 -->
        <NTabPane name="notification" tab="流程通知">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">通知方式</span>
            </template>
            <NGrid :cols="3" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem label="站内信">
                  <NSwitch v-model:value="flowNotifyConfig.enable站内信" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="邮件">
                  <NSwitch v-model:value="flowNotifyConfig.enable邮件" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="短信">
                  <NSwitch v-model:value="flowNotifyConfig.enable短信" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="APP推送">
                  <NSwitch v-model:value="flowNotifyConfig.enableAPP推送" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="企业微信">
                  <NSwitch v-model:value="flowNotifyConfig.enable企业微信" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="钉钉">
                  <NSwitch v-model:value="flowNotifyConfig.enable钉钉" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">通知事件</span>
            </template>
            <NGrid :cols="3" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem label="流程发起">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnStart" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="流程审批">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnApproval" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="流程完成">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnComplete" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="流程驳回">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnReject" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="流程撤销">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnCancel" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="抄送人">
                  <NSwitch v-model:value="flowNotifyConfig.notifyOnCC" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCard>

          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">高级设置</span>
            </template>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem label="邮件通知地址">
                  <NInput
                    v-model:value="flowNotifyConfig.emailNotifyAddress"
                    placeholder="请输入邮箱地址"
                    class="w-300px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="短信通知手机">
                  <NInput
                    v-model:value="flowNotifyConfig.smsNotifyPhones"
                    placeholder="请输入手机号码"
                    class="w-300px"
                  />
                </NFormItem>
              </NGi>
              <NGi :span="2">
                <NFormItem label="过滤关键词">
                  <NInput
                    v-model:value="flowNotifyConfig.notifyFilterKeywords"
                    placeholder="多个关键词用逗号分隔"
                    class="w-400px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="免打扰模式">
                  <NSwitch v-model:value="flowNotifyConfig.enableDndMode" />
                </NFormItem>
              </NGi>
              <NGi v-if="flowNotifyConfig.enableDndMode">
                <NFormItem label="免打扰时间段">
                  <NInput v-model:value="flowNotifyConfig.dndStartTime" class="w-80px" />
                  <span class="mx-8px">-</span>
                  <NInput v-model:value="flowNotifyConfig.dndEndTime" class="w-80px" />
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="mt-16px">
              <NButton type="primary" :loading="saving" @click="handleSaveNotifyConfig">保存</NButton>
            </div>
          </NCard>
        </NTabPane>

        <!-- 加签/减签偏好 -->
        <NTabPane name="signPreference" tab="加签/减签">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">加签/减签配置</span>
            </template>
            <NAlert type="info" class="mb-16px">配置流程加签和减签的偏好设置，包括权限、通知方式和限制条件。</NAlert>
            <NGrid :cols="2" :x-gap="24" :y-gap="16">
              <NGi>
                <NFormItem label="允许加签">
                  <NSwitch v-model:value="signPreference.allowAddSign" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="允许减签">
                  <NSwitch v-model:value="signPreference.allowRemoveSign" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="加签通知方式">
                  <NSelect
                    v-model:value="signPreference.signNotifyType"
                    :options="signNotifyTypeOptions"
                    class="w-150px"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="最大加签次数">
                  <NInputNumber v-model:value="signPreference.maxAddSignCount" :min="1" :max="20" class="w-100px" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="加签需填写原因">
                  <NSwitch v-model:value="signPreference.signRequireReason" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="加签后自动完成">
                  <NSwitch v-model:value="signPreference.autoCompleteAfterSign" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="保留原审批人">
                  <NSwitch v-model:value="signPreference.keepOriginalApprovers" />
                </NFormItem>
              </NGi>
            </NGrid>
            <div class="mt-16px">
              <NButton type="primary" :loading="saving" @click="handleSaveSignPreference">保存</NButton>
            </div>
          </NCard>
        </NTabPane>

        <!-- 时间计划 -->
        <NTabPane name="oaplanning" tab="时间计划">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">时间计划</span>
            </template>
            <NAlert type="info" class="mb-16px">配置定时执行的任务计划，按指定时间自动触发流程、任务或通知。</NAlert>
            <div v-for="(item, index) in oaPlanningList" :key="index" class="planning-item">
              <div class="planning-row">
                <NSelect
                  v-model:value="item.dateType"
                  :options="dateTypeOptions"
                  placeholder="选择时间类型"
                  class="w-120px"
                />
                <!-- 每周选项 -->
                <NSelect
                  v-if="item.dateType === 2"
                  v-model:value="item.week"
                  :options="weekOptions"
                  placeholder="选择星期"
                  clearable
                  class="ml-8px w-130px"
                />
                <!-- 每月选项 -->
                <NSelect
                  v-if="item.dateType === 3"
                  v-model:value="item.date"
                  :options="dayOptions"
                  placeholder="选择日期"
                  clearable
                  class="ml-8px w-130px"
                />
                <!-- 季度/每年选项 -->
                <span v-if="item.dateType === 4 || item.dateType === 5" class="ml-8px">
                  第
                  <NInputNumber v-model:value="item.date" :min="1" :max="31" class="mx-4px w-80px" />
                  天执行
                </span>
                <!-- 时间选择 -->
                <span v-if="item.dateType !== 4 && item.dateType !== 5" class="ml-8px">
                  时间:
                  <NTimePicker
                    v-model:formatted-value="item.time"
                    value-format="HH:mm"
                    format="HH:mm"
                    class="ml-8px w-120px"
                    clearable
                  />
                </span>
              </div>

              <div class="planning-row mt-8px">
                <span>启动:</span>
                <NSelect
                  v-model:value="item.planningType"
                  :options="planningTypeOptions"
                  placeholder="选择启动类型"
                  clearable
                  class="ml-8px w-160px"
                />
              </div>

              <!-- 自由流程 - 【对齐旧tr: @click="changeAppliaction(index,'oaplanning')"】 -->
              <div v-if="item.planningType === 1" class="planning-row mt-8px">
                <NInput
                  v-model:value="item.planningValue.processName"
                  placeholder="选择启动自由流程"
                  readonly
                  class="ml-8px w-270px"
                  @click="changeAppliaction(index, 'oaplanning')"
                />
                <NButton size="small" class="ml-4px" @click="changeAppliaction(index, 'oaplanning')">
                  <template #icon>
                    <span class="i-ant-design-plus-circle-outlined" />
                  </template>
                </NButton>
              </div>

              <!-- 业务流程 - 【对齐旧tr: @click="changeFlowModel(index,'oaplanning')"】 -->
              <div v-if="item.planningType === 2" class="planning-row mt-8px">
                <NInput
                  v-model:value="item.planningValue.processName"
                  placeholder="选择启动流程"
                  readonly
                  class="ml-8px w-270px"
                  @click="changeFlowModel(index, 'oaplanning')"
                />
                <NButton size="small" class="ml-4px" @click="changeFlowModel(index, 'oaplanning')">
                  <template #icon>
                    <span class="i-ant-design-plus-circle-outlined" />
                  </template>
                </NButton>
                <span class="ml-8px">默认主办人:</span>
                <NInput
                  v-model:value="item.planningValue.sponsorName"
                  placeholder="请选择主办人"
                  readonly
                  class="ml-8px w-160px"
                  @click="setSponsor('sponsor', index, 'oaplanning')"
                />
                <span class="ml-8px">默认经办人:</span>
                <NInput
                  v-model:value="item.planningValue.participantName"
                  placeholder="请选择经办人"
                  readonly
                  class="ml-8px w-200px"
                  @click="setParticipants('participants', index, 'oaplanning')"
                />
              </div>

              <!-- 任务 - 【对齐旧tr: setTsakUser/setCopeUser/setExecutorUser】 -->
              <div v-if="item.planningType === 3" class="planning-row-wrap mt-8px">
                <span>任务标题:</span>
                <NInput v-model:value="item.planningValue.title" placeholder="请填写标题" class="ml-8px w-160px" />
                <span class="ml-8px">任务内容:</span>
                <NInput v-model:value="item.planningValue.comment" placeholder="请填写内容" class="ml-8px w-160px" />
                <span class="ml-8px">任务成员:</span>
                <NInput
                  v-model:value="item.planningValue.memberName"
                  placeholder="请选择成员"
                  readonly
                  class="ml-8px w-160px"
                  @click="setTsakUser('member', index, 'oaplanning')"
                />
                <span class="ml-8px">抄送人:</span>
                <NInput
                  v-model:value="item.planningValue.sendToName"
                  placeholder="请选择抄送人"
                  readonly
                  class="ml-8px w-160px"
                  @click="setCopeUser('sendTo', index, 'oaplanning')"
                />
                <span class="ml-8px">责任人:</span>
                <NInput
                  v-model:value="item.planningValue.executorName"
                  placeholder="请选择责任人"
                  readonly
                  class="ml-8px w-160px"
                  @click="setExecutorUser('executor', index, 'oaplanning')"
                />
              </div>

              <!-- 通知 - 【对齐旧tr: setUserIdName】 -->
              <div v-if="item.planningType === 4" class="planning-row mt-8px">
                <span>通知人员:</span>
                <NInput
                  v-model:value="item.planningValue.userIdName"
                  placeholder="请选择人员"
                  readonly
                  class="ml-8px w-160px"
                  @click="setUserIdName('userIdName', index, 'oaplanning')"
                />
                <NInput
                  v-model:value="item.planningValue.content"
                  type="textarea"
                  placeholder="自定义通知内容"
                  :rows="2"
                  class="ml-8px w-300px"
                />
              </div>

              <!-- 复制单元格/复制sheet页 -->
              <div v-if="item.planningType === 5 || item.planningType === 7" class="planning-row mt-8px">
                <NInput
                  v-model:value="item.planningValue.criteria1"
                  placeholder="文件ID+Sheet表+单元格"
                  class="ml-8px w-220px"
                />
                <span class="mx-8px">存储到</span>
                <NInput
                  v-model:value="item.planningValue.criteria2"
                  placeholder="文件ID+Sheet表+单元格"
                  class="w-220px"
                />
              </div>

              <!-- 复制指定区域 -->
              <div v-if="item.planningType === 6" class="planning-row mt-8px">
                <NInput
                  v-model:value="item.planningValue.criteria1"
                  placeholder="文件ID+Sheet表+单元格:单元格"
                  class="ml-8px w-220px"
                />
                <span class="mx-8px">存储到</span>
                <NInput
                  v-model:value="item.planningValue.criteria2"
                  placeholder="文件ID+Sheet表+单元格:单元格"
                  class="w-220px"
                />
                <NSelect
                  v-model:value="item.planningValue.addMode"
                  :options="addModeOptions"
                  placeholder="选择存储方式"
                  clearable
                  class="ml-8px w-150px"
                />
              </div>

              <div class="planning-actions mt-16px">
                <NButton size="small" type="primary" @click="addOaPlanning">
                  <template #icon>
                    <span class="i-ant-design-plus-outlined" />
                  </template>
                </NButton>
                <NButton
                  v-if="oaPlanningList.length > 1"
                  size="small"
                  type="error"
                  class="ml-8px"
                  @click="deleteOaPlanning(index, item.id)"
                >
                  <template #icon>
                    <span class="i-ant-design-minus-outlined" />
                  </template>
                </NButton>
                <NButton type="primary" size="small" :loading="saving" class="ml-8px" @click="saveOaPlanning(index)">
                  提交
                </NButton>
              </div>
            </div>
          </NCard>
        </NTabPane>

        <!-- 文件计划 -->
        <NTabPane name="fileplanning" tab="文件计划">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">文件计划</span>
            </template>
            <NAlert type="info" class="mb-16px">
              配置文件变化触发计划，当指定文件的数据满足条件时自动触发相应操作。
            </NAlert>
            <div v-for="(item, index) in filePlanningList" :key="index" class="planning-item">
              <div class="planning-row">
                <span>查询频次</span>
                每
                <NInputNumber v-model:value="item.fileTime" :min="1" :max="9999" class="mx-8px w-80px" />
                分，查询一次;
                <span>间隔时间:</span>
                <NInputNumber v-model:value="item.intervalTime" :min="1" :max="9999" class="mx-8px w-80px" />
                分钟
              </div>

              <div class="planning-row mt-8px">
                <span>当</span>
                <NInput v-model="item.fileId" placeholder="输入文件ID" class="ml-8px w-200px" />
                <span class="mx-4px text-red-500">*</span>
                <span>sheet表:</span>
                <NSelect
                  v-model:value="item.fileSheet"
                  :options="item.sheetList || []"
                  placeholder="选择sheet表"
                  class="ml-8px w-150px"
                />
                <NInput v-model="item.cell" placeholder="单元格" class="ml-8px w-120px" />
                <NSelect v-model:value="item.compareType" :options="compareTypeOptions" class="ml-8px w-120px" />
                <NSelect
                  v-model:value="item.compareValueType"
                  :options="compareValueTypeOptions"
                  class="ml-8px w-120px"
                />
                <NInput
                  v-if="item.compareValueType === 1"
                  v-model="item.compareValue"
                  placeholder="固定值"
                  class="ml-8px w-120px"
                />
              </div>

              <div v-if="item.compareValueType === 2" class="planning-row mt-8px">
                <NInput v-model="item.fileIds" placeholder="输入文件ID" class="ml-32px w-200px" />
                <span class="mx-4px text-red-500">*</span>
                <span>sheet表:</span>
                <NSelect
                  v-model:value="item.fileSheets"
                  :options="item.sheetLists || []"
                  placeholder="选择sheet表"
                  class="ml-8px w-120px"
                />
                <NInput v-model="item.cells" placeholder="单元格" class="ml-8px w-120px" />
              </div>

              <div class="planning-row mt-8px">
                <span>条件为真时启动</span>
                <NSelect
                  v-model:value="item.planningType"
                  :options="planningTypeOptions"
                  placeholder="请选择"
                  clearable
                  class="ml-8px w-150px"
                />
              </div>

              <!-- 业务流程 - 【对齐旧tr: @click="changeFlowModel(index,'fileplanning')"】 -->
              <div v-if="item.planningType === 2" class="planning-row mt-8px">
                <NInput
                  v-model:value="item.planningValue.processName"
                  placeholder="选择启动流程"
                  readonly
                  class="ml-8px w-270px"
                  @click="changeFlowModel(index, 'fileplanning')"
                />
                <NButton size="small" class="ml-4px" @click="changeFlowModel(index, 'fileplanning')">
                  <template #icon>
                    <span class="i-ant-design-plus-circle-outlined" />
                  </template>
                </NButton>
                <span class="ml-8px">默认主办人:</span>
                <NInput
                  v-model:value="item.planningValue.sponsorName"
                  placeholder="请选择主办人"
                  readonly
                  class="ml-8px w-160px"
                  @click="setSponsor('fileplanningSponsor', index, 'fileplanning')"
                />
                <span class="ml-8px">默认经办人:</span>
                <NInput
                  v-model:value="item.planningValue.participantName"
                  placeholder="请选择经办人"
                  readonly
                  class="ml-8px w-200px"
                  @click="setParticipants('fileplanningParticipants', index, 'fileplanning')"
                />
              </div>

              <!-- 任务 - 【对齐旧tr: setTsakUser/setCopeUser/setExecutorUser】 -->
              <div v-if="item.planningType === 3" class="planning-row-wrap mt-8px">
                <span>任务标题:</span>
                <NInput v-model:value="item.planningValue.title" placeholder="请填写标题" class="ml-8px w-160px" />
                <span class="ml-8px">任务内容:</span>
                <NInput v-model:value="item.planningValue.comment" placeholder="请填写内容" class="ml-8px w-160px" />
                <span class="ml-8px">任务成员:</span>
                <NInput
                  v-model:value="item.planningValue.memberName"
                  placeholder="请选择成员"
                  readonly
                  class="ml-8px w-160px"
                  @click="setTsakUser('fileMember', index, 'fileplanning')"
                />
                <span class="ml-8px">抄送人:</span>
                <NInput
                  v-model:value="item.planningValue.sendToName"
                  placeholder="请选择抄送人"
                  readonly
                  class="ml-8px w-160px"
                  @click="setCopeUser('fileSendTo', index, 'fileplanning')"
                />
                <span class="ml-8px">责任人:</span>
                <NInput
                  v-model:value="item.planningValue.executorName"
                  placeholder="请选择责任人"
                  readonly
                  class="ml-8px w-160px"
                  @click="setExecutorUser('fileExecutor', index, 'fileplanning')"
                />
              </div>

              <!-- 通知 - 【对齐旧tr: setUserIdName】 -->
              <div v-if="item.planningType === 4" class="planning-row mt-8px">
                <span>通知人员:</span>
                <NInput
                  v-model:value="item.planningValue.userIdName"
                  placeholder="请选择人员"
                  readonly
                  class="ml-8px w-160px"
                  @click="setUserIdName('fileUserIdName', index, 'fileplanning')"
                />
                <NInput
                  v-model:value="item.planningValue.content"
                  type="textarea"
                  placeholder="自定义通知内容"
                  :rows="2"
                  class="ml-8px w-300px"
                />
              </div>

              <!-- 复制指定区域 -->
              <div v-if="item.planningType === 6" class="planning-row mt-8px">
                <NInput
                  v-model.value="item.planningValue.criteria1"
                  placeholder="文件ID+Sheet表+单元格:单元格"
                  class="ml-8px w-220px"
                />
                <span class="mx-8px">存储到</span>
                <NInput
                  v-model.value="item.planningValue.criteria2"
                  placeholder="文件ID+Sheet表+单元格:单元格"
                  class="w-220px"
                />
                <NSelect
                  v-model:value="item.planningValue.addMode"
                  :options="addModeOptions"
                  placeholder="选择存储方式"
                  clearable
                  class="ml-8px w-150px"
                />
              </div>

              <!-- 复制单元格/复制sheet页 -->
              <div v-if="item.planningType === 5 || item.planningType === 7" class="planning-row mt-8px">
                <NInput
                  v-model="item.planningValue.criteria1"
                  placeholder="文件ID+Sheet表+单元格"
                  class="ml-8px w-220px"
                />
                <span class="mx-8px">存储到</span>
                <NInput v-model="item.planningValue.criteria2" placeholder="文件ID+Sheet表+单元格" class="w-220px" />
              </div>

              <div class="planning-actions mt-16px">
                <NButton size="small" type="primary" @click="addFilePlanning">
                  <template #icon>
                    <span class="i-ant-design-plus-outlined" />
                  </template>
                </NButton>
                <NButton
                  v-if="filePlanningList.length > 1"
                  size="small"
                  type="error"
                  class="ml-8px"
                  @click="deleteFilePlanning(index, item.id)"
                >
                  <template #icon>
                    <span class="i-ant-design-minus-outlined" />
                  </template>
                </NButton>
                <NButton type="primary" size="small" :loading="saving" class="ml-8px" @click="saveFilePlanning(index)">
                  提交
                </NButton>
              </div>
            </div>
          </NCard>
        </NTabPane>

        <!-- 用户存储计划 -->
        <NTabPane name="userplanning" tab="用户存储计划">
          <NCard :bordered="false" size="small" class="mt-16px">
            <template #header>
              <span class="text-14px font-500">用户存储计划</span>
            </template>
            <NAlert type="info" class="mb-16px">发生一次人员新建时，存储一次。可配置字段映射到Excel文件的列。</NAlert>
            <div v-for="(item, index) in userPlanningList" :key="index" class="planning-item">
              <div class="planning-row">
                <span class="mr-8px text-gray-500">说明：发生一次人员新建时，存储一次</span>
              </div>
              <div class="planning-row mt-8px">
                <template v-for="zd in item.zdList" :key="zd.zd">
                  <span class="mr-8px">{{ zd.name }}:</span>
                  <NInput v-model="zd.col" placeholder="存储列" class="mr-8px w-100px" />
                </template>
              </div>
              <div class="planning-row mt-8px">
                <span>存储到</span>
                <NInput v-model="item.fileId" placeholder="文件ID+sheet" class="ml-8px w-200px" />
                <span class="ml-8px">开始行</span>
                <NInputNumber v-model:value="item.startRow" placeholder="行号" :min="1" class="ml-8px w-120px" />
              </div>
              <div class="planning-actions mt-16px">
                <NButton size="small" type="primary" @click="addUserPlanning">
                  <template #icon>
                    <span class="i-ant-design-plus-outlined" />
                  </template>
                </NButton>
                <NButton
                  v-if="userPlanningList.length > 1"
                  size="small"
                  type="error"
                  class="ml-8px"
                  @click="deleteUserPlanning(index, item.id)"
                >
                  <template #icon>
                    <span class="i-ant-design-minus-outlined" />
                  </template>
                </NButton>
                <NButton type="primary" size="small" :loading="saving" class="ml-8px" @click="saveUserPlanning(index)">
                  提交
                </NButton>
              </div>
            </div>
          </NCard>
        </NTabPane>
      </NTabs>
    </NCard>
  </NSpin>

  <!-- 【对齐旧tr flowSetting.vue: 用户选择器组件】 -->
  <UserSelector ref="userSelectorModel" :limit="userLimitNum" @ok="userSelectorFun" />
  <!-- 【对齐旧tr flowSetting.vue: 流程选择器组件】 -->
  <FlowModal ref="flowModalRef" @ok="setFlowModal" />
  <!-- 【对齐旧tr flowSetting.vue: 应用选择器组件】 -->
  <AppAlicationSelector ref="appAlicationSelectorRef" @ok="setAppcation" />
</template>

<style scoped>
.border-radius-8px {
  border-radius: 8px;
}
.bg-gray-50 {
  background-color: var(--hover-bg-color);
}
.planning-item {
  padding: 16px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  margin-bottom: 16px;
  background-color: var(--hover-bg-color);
}
.planning-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.planning-row-wrap {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.planning-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
