/** * BasicOptionsPanel - 基本属性面板组件 * *
包含：意见框配置、样式设置、可见性设置、限时设置、公共附件权限、效率评价、图标设置 * * UI 框架：Naive UI * 数据流：props
传入，emit 事件同步到父组件 */
<script setup lang="ts">
import { computed, defineOptions, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NColorPicker,
  NEmpty,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NPopover,
  NRadio,
  NRadioGroup,
  NRate,
  NScrollbar,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import Icon from '@/components/common/Icon.vue';
// 用户选择器组件 - 【对接选择器组件】
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import StepMultiSelect from './StepMultiSelect.vue';

const props = withDefaults(defineProps<Props>(), {
  basicOptions: () => ({
    showQuick: true,
    showAgree: true,
    showEvaluate: false,
    showFeedbackTime: false,
    enableNotice: false,
    showCustomLabel: false,
    showProcessStepChart: true,
    showPublicAtt: true,
    showOpinionEdit: true,
    backUpOpinionAbled: false,
    showRelatedData: true,
    showAutographPhoto: true,
    showStartTime: false,
    showConsumeTime: false,
    showEditDelOption: true,
    opinionPosition: false,
    userSelectInDetail: false,
    requiredOption: false,
    requiredOpinion: false,
    agreeRequired: false,
    disagreeRequired: false
  }),
  opinionConfig: () => ({
    customOpinionName: '',
    opinionTip: '请输入审批意见',
    evaluateName: '',
    feedbackCopywriting: '',
    noticeTime: '',
    noticeExpression: '',
    timeOutNoticeExpression: '',
    autoUserList: '',
    timeOutFeedbackUserList: ''
  }),
  menuList: () => [],
  menuTypeId: '',
  pcStepShowPosition: 'up',
  pcStepShowStyle: '1',
  opinionStyle: '1',
  stepShow: 'allStep',
  stepAttShow: 'allStep',
  opinionShow: 'allStep',
  showStepList: () => [],
  showAttStepList: () => [],
  showOpinionStepList: () => [],
  steps: () => [],
  publicAtt: () => ({
    // value=true：UI 移除"启用"勾选框后默认启用
    userCrossAuthority: { value: true, attFun: { edit: false, read: false, download: false } },
    ccUser: { value: true, attFun: { edit: false, read: false, download: false } },
    tempSignUser: [
      { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
      { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
    ],
    otherStep: [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }] // value=true：UI 移除"启用"勾选框后默认启用
  }),
  stepOpinionEfficiency: () => [
    { operator: 'GT', min: 120, minTwo: 0, starNum: 3, starAlias: '拖延', starAliasColor: '#F41E11' },
    { operator: 'GT', min: 60, minTwo: 0, starNum: 4, starAlias: '正常', starAliasColor: '#0376F6' },
    { operator: 'LT', min: 60, minTwo: 0, starNum: 5, starAlias: '很好', starAliasColor: '#1AD295' }
  ],
  stepIconList: () => ({ iconType: 1, imgurl: '', imgurl2: '', imgurl3: '' }),
  limitTime: 0,
  limitTimeCalMode: 'submitTime',
  reminderTime: 0,
  reminderNumber: 0,
  reminderInterval: 0,
  nextStepUser: false,
  allStepUser: false,
  flowSponsor: false,
  assignStepUser: false,
  assignUser: false,
  assignStepUserModel: () => [],
  assignUserModel: null,
  weekDayExclude: () => [],
  autoUserList: () => [],
  timeOutFeedbackUserList: () => [],
  assignUserList: () => [],
  formhost: ''
});

// ==================== Emits 定义 ====================

const emit = defineEmits<{
  (e: 'update:basicOptions', val: BasicOptions): void;
  (e: 'update:opinionConfig', val: OpinionConfig): void;
  (e: 'update:menuTypeId', val: string): void;
  (e: 'update:pcStepShowPosition', val: string): void;
  (e: 'update:pcStepShowStyle', val: string): void;
  (e: 'update:opinionStyle', val: string): void;
  (e: 'update:stepShow', val: string): void;
  (e: 'update:stepAttShow', val: string): void;
  (e: 'update:opinionShow', val: string): void;
  (e: 'update:showStepList', val: any[]): void;
  (e: 'update:showAttStepList', val: any[]): void;
  (e: 'update:showOpinionStepList', val: any[]): void;
  (e: 'update:publicAtt', val: FullPublicAttAuthority): void;
  (e: 'update:stepOpinionEfficiency', val: EfficiencyRuleItem[]): void;
  (e: 'update:stepIconList', val: StepIconConfig): void;
  (e: 'update:limitTime', val: number): void;
  (e: 'update:limitTimeCalMode', val: string): void;
  (e: 'update:reminderTime', val: number): void;
  (e: 'update:reminderNumber', val: number): void;
  (e: 'update:reminderInterval', val: number): void;
  (e: 'update:nextStepUser', val: boolean): void;
  (e: 'update:allStepUser', val: boolean): void;
  (e: 'update:flowSponsor', val: boolean): void;
  (e: 'update:assignStepUser', val: boolean): void;
  (e: 'update:assignUser', val: boolean): void;
  (e: 'update:assignStepUserModel', val: any[]): void;
  (e: 'update:assignUserModel', val: any): void;
  (e: 'update:weekDayExclude', val: number[]): void;
  (e: 'update:autoUserList', val: UserItem[]): void;
  (e: 'update:timeOutFeedbackUserList', val: UserItem[]): void;
  (e: 'update:assignUserList', val: UserItem[]): void;
  (e: 'openUserSelector', val: string): void;
  (e: 'copyPublicAttOtherStep', val: number): void;
  (e: 'deletePublicAttOtherStep', val: number): void;
  (e: 'copyStepOpinionEfficiency'): void;
  (e: 'deleteStepOpinionEfficiency', val: number): void;
  (e: 'triggerIconUpload', val: string): void;
  (e: 'clearIcon', val: string): void;
}>();

defineOptions({ name: 'BasicOptionsPanel' });

// ==================== 类型定义 ====================

interface UserItem {
  id: string | number;
  name: string;
  account?: string;
  organize?: string;
  organizeId?: string;
  headIcon?: string;
  gender?: number;
  enabledMark?: number;
}

// ==================== 选择器相关状态 ====================

/** 用户选择器 ref */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);

/** 当前选择的用户类型（autoUser/timeOutFeedbackUser/assignUser） */
const currentUserType = ref<string>('');

interface BasicOptions {
  showQuick: boolean;
  showAgree: boolean;
  showEvaluate: boolean;
  showFeedbackTime: boolean;
  enableNotice: boolean;
  showCustomLabel: boolean;
  showProcessStepChart: boolean;
  showPublicAtt: boolean;
  showOpinionEdit: boolean;
  backUpOpinionAbled: boolean;
  showRelatedData: boolean;
  showAutographPhoto: boolean;
  showStartTime: boolean;
  showConsumeTime: boolean;
  showEditDelOption: boolean;
  opinionPosition: boolean;
  userSelectInDetail: boolean;
  requiredOption: boolean;
  requiredOpinion: boolean;
  agreeRequired: boolean;
  disagreeRequired: boolean;
}

interface OpinionConfig {
  customOpinionName: string;
  opinionTip: string;
  evaluateName: string;
  feedbackCopywriting: string;
  noticeTime: string;
  noticeExpression: string;
  timeOutNoticeExpression: string;
  autoUserList: string;
  timeOutFeedbackUserList: string;
}

interface AttFunConfig {
  edit: boolean;
  read: boolean;
  download: boolean;
}

interface FullPublicAttAuthority {
  userCrossAuthority: {
    value: boolean;
    attFun: AttFunConfig;
  };
  tempSignUser: Array<{
    type: 'do' | 'done';
    value: boolean;
    attFun: AttFunConfig;
  }>;
  ccUser: {
    value: boolean;
    attFun: AttFunConfig;
  };
  otherStep: Array<{
    stepIds: string[];
    value?: boolean;
    attFun: AttFunConfig;
  }>;
}

interface EfficiencyRuleItem {
  operator: string;
  min: number;
  minTwo?: number;
  starNum: number;
  starAlias: string;
  starAliasColor: string;
}

interface StepInfo {
  key: string;
  label: string;
  icon?: string;
  iconType?: number;
}

interface StepIconConfig {
  iconType: number;
  imgurl: string;
  imgurl2: string;
  imgurl3: string;
}

// ==================== Props 定义 ====================

interface Props {
  /** 基本选项配置 */
  basicOptions: BasicOptions;
  /** 意见框配置 */
  opinionConfig: OpinionConfig;
  /** 菜单列表 */
  menuList: Array<{ id: string; name: string }>;
  /** 菜单类型ID */
  menuTypeId: string;
  /** PC步骤条位置 */
  pcStepShowPosition: string;
  /** PC步骤条样式 */
  pcStepShowStyle: string;
  /** 意见样式 */
  opinionStyle: string;
  /** 步骤可见性 */
  stepShow: string;
  /** 附件可见性 */
  stepAttShow: string;
  /** 意见可见性 */
  opinionShow: string;
  /** 显示步骤列表 */
  showStepList: any[];
  /** 显示附件步骤列表 */
  showAttStepList: any[];
  /** 显示意见步骤列表 */
  showOpinionStepList: any[];
  /** 步骤列表 */
  steps: StepInfo[];
  /** 公共附件权限 */
  publicAtt: FullPublicAttAuthority;
  /** 效率评价配置 */
  stepOpinionEfficiency: EfficiencyRuleItem[];
  /** 步骤图标配置 */
  stepIconList: StepIconConfig;
  /** 限办时间 */
  limitTime: number;
  /** 限时起算方式 */
  limitTimeCalMode: string;
  /** 超时提醒时间 */
  reminderTime: number;
  /** 超时提醒次数 */
  reminderNumber: number;
  /** 超时提醒间隔 */
  reminderInterval: number;
  /** 下一步办理人 */
  nextStepUser: boolean;
  /** 全部经办人 */
  allStepUser: boolean;
  /** 发起人 */
  flowSponsor: boolean;
  /** 指定步骤办理人 */
  assignStepUser: boolean;
  /** 指定人 */
  assignUser: boolean;
  /** 指定步骤列表 */
  assignStepUserModel: any[];
  /** 指定人模型 */
  assignUserModel: any;
  /** 周排除日期 */
  weekDayExclude: number[];
  /** 自动@人员列表 */
  autoUserList: UserItem[];
  /** 超时反馈抄送人列表 */
  timeOutFeedbackUserList: UserItem[];
  /** 指定人员列表 */
  assignUserList: UserItem[];
  /** 图片路径前缀 */
  formhost: string;
}

// ==================== 常量定义 ====================

/** PC步骤条位置选项 */
const pcStepShowPositionList = [
  { label: '上方', value: 'up' },
  { label: '下方', value: 'down' },
  { label: '左侧', value: 'left' },
  { label: '右侧', value: 'right' }
];

/** PC步骤条样式选项 */
const pcStepShowStyleList = [
  { label: '样式一', value: '1' },
  { label: '样式二', value: '2' },
  { label: '样式三', value: '3' }
];

/** 意见样式选项 */
const opinionStyleList = [
  { label: '默认样式', value: '1' },
  { label: '简洁样式', value: '2' },
  { label: '卡片样式', value: '3' }
];

/** 效率评价操作符 */
const stepOpinionEfficiencyOperators = [
  { label: '大于', value: 'GT' },
  { label: '大于等于', value: 'GTE' },
  { label: '小于', value: 'LT' },
  { label: '小于等于', value: 'LTE' },
  { label: '介于', value: 'BETWEEN' }
];

/** 公共附件状态列表 */
const stepPublicAttStatusList = [
  { label: '待办', value: 'do' },
  { label: '已办', value: 'done' }
];

// ==================== publicAtt 双绑 computed ====================
// 用 computed setter 让 v-model:checked 直接双向绑定到 props.publicAtt 的深路径
function makePaField(getter: () => any, setter: (val: any) => void) {
  return computed({
    get: getter,
    set: setter
  });
}

function emitPa(pa: any) {
  emit('update:publicAtt', JSON.parse(JSON.stringify(pa)));
}

// 本步骤成员交叉权限
// 【字段变更】移除"启用"复选框，userCrossAuthority.value 字段固定为 true，由数据兜底保证。
// 不再维护 userCrossValue 这个本地 computed。
const userCrossEdit = makePaField(
  () => Boolean(props.publicAtt?.userCrossAuthority?.attFun?.edit),
  val => {
    const pa = JSON.parse(JSON.stringify(props.publicAtt));
    if (!pa.userCrossAuthority)
      pa.userCrossAuthority = { value: false, attFun: { edit: false, read: false, download: false } };
    pa.userCrossAuthority.attFun = pa.userCrossAuthority.attFun || { edit: false, read: false, download: false };
    pa.userCrossAuthority.attFun.edit = val;
    emitPa(pa);
  }
);
const userCrossRead = makePaField(
  () => Boolean(props.publicAtt?.userCrossAuthority?.attFun?.read),
  val => {
    const pa = JSON.parse(JSON.stringify(props.publicAtt));
    if (!pa.userCrossAuthority)
      pa.userCrossAuthority = { value: false, attFun: { edit: false, read: false, download: false } };
    pa.userCrossAuthority.attFun = pa.userCrossAuthority.attFun || { edit: false, read: false, download: false };
    pa.userCrossAuthority.attFun.read = val;
    emitPa(pa);
  }
);
const userCrossDownload = makePaField(
  () => Boolean(props.publicAtt?.userCrossAuthority?.attFun?.download),
  val => {
    const pa = JSON.parse(JSON.stringify(props.publicAtt));
    if (!pa.userCrossAuthority)
      pa.userCrossAuthority = { value: false, attFun: { edit: false, read: false, download: false } };
    pa.userCrossAuthority.attFun = pa.userCrossAuthority.attFun || { edit: false, read: false, download: false };
    pa.userCrossAuthority.attFun.download = val;
    emitPa(pa);
  }
);

// 抄送人
// 【字段变更】移除"启用"复选框，ccUser.value 字段固定为 true。
const ccUserEdit = makePaField(
  () => Boolean(props.publicAtt?.ccUser?.attFun?.edit),
  val => {
    const pa = JSON.parse(JSON.stringify(props.publicAtt));
    if (!pa.ccUser) pa.ccUser = { value: false, attFun: { edit: false, read: false, download: false } };
    pa.ccUser.attFun = pa.ccUser.attFun || { edit: false, read: false, download: false };
    pa.ccUser.attFun.edit = val;
    emitPa(pa);
  }
);
const ccUserRead = makePaField(
  () => Boolean(props.publicAtt?.ccUser?.attFun?.read),
  val => {
    const pa = JSON.parse(JSON.stringify(props.publicAtt));
    if (!pa.ccUser) pa.ccUser = { value: false, attFun: { edit: false, read: false, download: false } };
    pa.ccUser.attFun = pa.ccUser.attFun || { edit: false, read: false, download: false };
    pa.ccUser.attFun.read = val;
    emitPa(pa);
  }
);
const ccUserDownload = makePaField(
  () => Boolean(props.publicAtt?.ccUser?.attFun?.download),
  val => {
    const pa = JSON.parse(JSON.stringify(props.publicAtt));
    if (!pa.ccUser) pa.ccUser = { value: false, attFun: { edit: false, read: false, download: false } };
    pa.ccUser.attFun = pa.ccUser.attFun || { edit: false, read: false, download: false };
    pa.ccUser.attFun.download = val;
    emitPa(pa);
  }
);

// 临时经办人（数组）- 用 ref 数组 + watch 同步
const tempSignUserValue = ref<boolean[]>([]);
const tempSignUserEdit = ref<boolean[]>([]);
const tempSignUserRead = ref<boolean[]>([]);
const tempSignUserDownload = ref<boolean[]>([]);

/**
 * 给模板 v-for 用的临时经办人列表：
 * 和 syncTempSignUserArrays 里的兜底一致，
 * 保证哪怕 props.publicAtt.tempSignUser 缺失或是空数组，
 * 模板也能至少渲染出"待办时 / 已办时"两行开关。
 */
const tempSignUserList = computed<any[]>(() => {
  const list = props.publicAtt?.tempSignUser;
  if (!Array.isArray(list) || list.length === 0) {
    return [
      { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
      { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
    ];
  }
  return list;
});

// 【诊断】监听 props.basicOptions 变化，仅在调试开启时输出
// 调试入口：window.__STEP_SYNC_DEBUG__ = true; location.reload();
function dbgOn(): boolean {
  if (typeof window !== 'undefined' && typeof (window as any).__STEP_SYNC_DEBUG__ === 'boolean') {
    return (window as any).__STEP_SYNC_DEBUG__;
  }
  return false;
}
watch(
  () => props.basicOptions,
  (val, oldVal) => {
    if (!dbgOn()) return;
    console.groupCollapsed('[__stepSync] BasicOptionsPanel: props.basicOptions CHANGED');
    console.groupEnd();
  },
  { deep: true }
);

function syncTempSignUserArrays() {
  //
  // 兜底：若 props.publicAtt.tempSignUser 缺失或是空数组，
  //       默认补两条（待办时 do / 已办时 done），和 withDefaults 里的初始形状一致。
  //       否则模板 v-for 会渲染零项，用户看到"临时经办人"那一格完全是空的。
  //       原因：withDefaults 只在 prop 本身 undefined 时生效，
  //             但 ProcessDefSet 传给本组件的 publicAtt 是克隆后的对象，
  //             某些老数据里 tempSignUser 本来就是 []，withDefaults 不会介入。
  //
  let list: any[] = props.publicAtt?.tempSignUser;
  if (!Array.isArray(list) || list.length === 0) {
    list = [
      { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
      { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
    ];
  }
  tempSignUserValue.value = list.map((it: any) => Boolean(it?.value));
  tempSignUserEdit.value = list.map((it: any) => Boolean(it?.attFun?.edit));
  tempSignUserRead.value = list.map((it: any) => Boolean(it?.attFun?.read));
  tempSignUserDownload.value = list.map((it: any) => Boolean(it?.attFun?.download));
}
watch(() => props.publicAtt?.tempSignUser, syncTempSignUserArrays, { deep: true, immediate: true });

function setTempSignUserField(index: number, field: string, val: boolean) {
  const pa = JSON.parse(JSON.stringify(props.publicAtt));
  if (!pa.tempSignUser) pa.tempSignUser = [];
  if (!pa.tempSignUser[index]) {
    pa.tempSignUser[index] = { type: 'do', value: false, attFun: { edit: false, read: false, download: false } };
  }
  if (field === 'value') {
    pa.tempSignUser[index].value = val;
  } else {
    pa.tempSignUser[index].attFun = pa.tempSignUser[index].attFun || { edit: false, read: false, download: false };
    (pa.tempSignUser[index].attFun as any)[field] = val;
  }
  emitPa(pa);
}
watch(
  tempSignUserValue,
  nv =>
    nv.forEach((v, i) => {
      if (v !== Boolean(props.publicAtt?.tempSignUser?.[i]?.value)) setTempSignUserField(i, 'value', v);
    }),
  { deep: true }
);
watch(
  tempSignUserEdit,
  nv =>
    nv.forEach((v, i) => {
      if (v !== Boolean(props.publicAtt?.tempSignUser?.[i]?.attFun?.edit)) setTempSignUserField(i, 'edit', v);
    }),
  { deep: true }
);
watch(
  tempSignUserRead,
  nv =>
    nv.forEach((v, i) => {
      if (v !== Boolean(props.publicAtt?.tempSignUser?.[i]?.attFun?.read)) setTempSignUserField(i, 'read', v);
    }),
  { deep: true }
);
watch(
  tempSignUserDownload,
  nv =>
    nv.forEach((v, i) => {
      if (v !== Boolean(props.publicAtt?.tempSignUser?.[i]?.attFun?.download)) setTempSignUserField(i, 'download', v);
    }),
  { deep: true }
);

// 其它步骤权限（数组）。
// 每条记录可关联多个其它步骤（stepIds）、一个启用标志（value）和一份附件权限（attFun：edit/read/download）。
// 改动原因：原来用单字段 stepId（String）+ status（'do'|'done'），与本面板其他三个权限区域
// （本步骤成员交叉权限 / 抄送人 / 临时经办人）的"启用 + 三个权限位"风格不一致，
// 且无法对多个其它步骤统一配一份权限。改为现在的结构后风格统一、字段含义更清晰。
const otherStepStepIds = ref<any[]>([]);
// 【字段变更】移除"启用"勾选框，otherStep 数据结构的 value 字段固定为 true。
// 不再维护 otherStepValue 这个本地 ref，也不再让用户在 UI 里切换。
// 用户原始需求："启用这个不要了，设置了就是默认启用"。
const otherStepEdit = ref<boolean[]>([]);
const otherStepRead = ref<boolean[]>([]);
const otherStepDownload = ref<boolean[]>([]);

function syncOtherStepArrays() {
  // 把后端 publicAtt.otherStep 数组同步成本组件的四个本地 ref 数组（已不包含"启用"），
  // 模板里 v-model:checked 直接绑这些 ref，watcher 负责回写到 props。
  let list = props.publicAtt?.otherStep;
  if (!Array.isArray(list) || list.length === 0) {
    // 兜底：props 缺 otherStep 时也保证本地 ref 至少有 1 条占位，
    // 让模板能正常 v-for 渲染出"启用/编辑/阅读/下载"四个复选框。
    list = [{ stepIds: [], value: false, attFun: { edit: false, read: false, download: false } }];
  }
  otherStepStepIds.value = list.map((it: any) => it?.stepIds || []);
  otherStepEdit.value = list.map((it: any) => Boolean(it?.attFun?.edit));
  otherStepRead.value = list.map((it: any) => Boolean(it?.attFun?.read));
  otherStepDownload.value = list.map((it: any) => Boolean(it?.attFun?.download));
}
watch(() => props.publicAtt?.otherStep, syncOtherStepArrays, { deep: true, immediate: true });

function setOtherStepField(index: number, field: string, val: any) {
  // 通用回写函数：先深拷贝 props.publicAtt，再修改对应字段后 emit 给父组件。
  // field 支持 'stepIds' / 'edit' | 'read' | 'download'（value 已移除，由数据兜底为 true）。
  const pa = JSON.parse(JSON.stringify(props.publicAtt));
  if (!pa.otherStep) pa.otherStep = [];
  if (!pa.otherStep[index]) {
    // 第一次修改某一行时初始化。value 字段默认 true 表示"启用"，UI 已不再让用户切换。
    pa.otherStep[index] = { stepIds: [], value: true, attFun: { edit: false, read: false, download: false } };
  } else if (pa.otherStep[index].value === undefined || pa.otherStep[index].value === null) {
    // 兼容：旧数据缺 value 字段
    pa.otherStep[index].value = true;
  }
  if (field === 'stepIds') {
    pa.otherStep[index].stepIds = val;
  } else {
    pa.otherStep[index].attFun = pa.otherStep[index].attFun || { edit: false, read: false, download: false };
    (pa.otherStep[index].attFun as any)[field] = val;
  }
  emitPa(pa);
}
// 每个 watcher 监听本地 ref 数组的变化，对比 props 当前值，
// 不一致时回写，避免 prop 流回覆盖本地状态造成死循环。
// stepIds 是数组，用 JSON.stringify 对比；其他是 boolean，用 !== 对比。
watch(
  otherStepStepIds,
  nv =>
    nv.forEach((v, i) => {
      const cur = props.publicAtt?.otherStep?.[i]?.stepIds;
      if (JSON.stringify(v) !== JSON.stringify(cur)) setOtherStepField(i, 'stepIds', v);
    }),
  { deep: true }
);
watch(
  otherStepEdit,
  nv =>
    nv.forEach((v, i) => {
      if (v !== Boolean(props.publicAtt?.otherStep?.[i]?.attFun?.edit)) setOtherStepField(i, 'edit', v);
    }),
  { deep: true }
);
watch(
  otherStepRead,
  nv =>
    nv.forEach((v, i) => {
      if (v !== Boolean(props.publicAtt?.otherStep?.[i]?.attFun?.read)) setOtherStepField(i, 'read', v);
    }),
  { deep: true }
);
watch(
  otherStepDownload,
  nv =>
    nv.forEach((v, i) => {
      if (v !== Boolean(props.publicAtt?.otherStep?.[i]?.attFun?.download)) setOtherStepField(i, 'download', v);
    }),
  { deep: true }
);

onMounted(() => {
  const pa: any = JSON.parse(JSON.stringify(props.publicAtt || {}));
  let changed = false;
  if (!pa.userCrossAuthority) {
    pa.userCrossAuthority = { value: true, attFun: { edit: false, read: false, download: false } };
    changed = true;
  } else if (pa.userCrossAuthority.value === undefined || pa.userCrossAuthority.value === null) {
    pa.userCrossAuthority.value = true;
    changed = true;
  }
  if (!pa.ccUser) {
    pa.ccUser = { value: true, attFun: { edit: false, read: false, download: false } };
    changed = true;
  } else if (pa.ccUser.value === undefined || pa.ccUser.value === null) {
    pa.ccUser.value = true;
    changed = true;
  }
  if (!Array.isArray(pa.tempSignUser) || pa.tempSignUser.length === 0) {
    pa.tempSignUser = [
      { type: 'do', value: false, attFun: { edit: false, read: false, download: false } },
      { type: 'done', value: false, attFun: { edit: false, read: false, download: false } }
    ];
    changed = true;
  }
  if (!Array.isArray(pa.otherStep) || pa.otherStep.length === 0) {
    pa.otherStep = [{ stepIds: [], value: true, attFun: { edit: false, read: false, download: false } }];
    changed = true;
  } else if (pa.otherStep.some((it: any) => it && (it.value === undefined || it.value === null))) {
    // 兼容旧数据：value 缺省时补 true（UI 不再有"启用"勾选框）
    pa.otherStep.forEach((it: any) => {
      if (it && (it.value === undefined || it.value === null)) it.value = true;
    });
    changed = true;
  }
  if (changed) {
    emit('update:publicAtt', pa);
  }
});

// ==================== 图标上传 Refs ====================

const iconUploadInput = ref<HTMLInputElement | null>(null);
const iconUploadInput2 = ref<HTMLInputElement | null>(null);
const iconUploadInput3 = ref<HTMLInputElement | null>(null);

// ==================== 方法 ====================

const filterOption = (input: string, option: { label: string; value: string }) => {
  return option.label.toLowerCase().includes(input.toLowerCase());
};

// 统一 NSelect 弹层挂载到 document.body
// 之前各 NSelect 内联 (triggerNode) => triggerNode.parentNode 会把弹层挂到 NCard 内容内，
// 而 NCard content 父链路上多处 overflow:hidden（.n-tabs-pane-wrapper/.scroll-content）
// 会把弹层裁掉，表现为"下拉弹出后选项选择不了"。
// 改为挂到 body：配合 NCard overflow:visible + teleport，弹层能正常显示且不被裁剪。
// Naive UI 2.40+ 使用 to 属性，值为 'body' 字符串

function onOpinionFieldChangeFromPanel(
  field: 'customOpinionName' | 'opinionTip' | 'evaluateName' | 'feedbackCopywriting' | 'noticeTime',
  val: string
) {
  emit('update:opinionConfig', { ...props.opinionConfig, [field]: val });
}

// PC步骤条位置
function setPcStepShowPosition(value: string) {
  emit('update:pcStepShowPosition', value);
}

// PC步骤条样式
function setPcStepShowStyle(value: string) {
  emit('update:pcStepShowStyle', value);
}

// 意见样式
function setOpinionStyle(value: string) {
  emit('update:opinionStyle', value);
}

// 【关键修复】把 props.steps 转换为 NSelect/StepMultiSelect 期望的 {label, value} 格式
// 历史问题：
//   1. props.steps 加载后有些步骤 label 为空（fallback 到英文 stepId）
//   2. 之前保存的 showStepList 含有 stepKey，但刷新后 props.steps 里少了这些 stepKey，
//      导致弹层里这些步骤不显示，但 trigger 区域显示 stepId —— 看起来"英文选中"
// 修复：
//   (a) label fallback 增强：空值时根据 stepKey 末段或索引生成"步骤N"
//   (b) 【关键】把 props.steps 合并 props.showStepList + props.showAttStepList + props.showOpinionStepList
//       —— 凡是被选中过的 stepKey 必须出现在弹层里，否则不能打勾
//   (c) 弹层只显示 props.steps 内的步骤（用户可选择的范围），但合并进来的孤儿 stepKey
//       只用于"恢复打勾"和"显示 trigger"，不强制加入可选项
const stepOptions = computed(() => {
  const list = props.steps || [];
  return list
    .map((s, idx) => {
      const sid = String(s.key || '');
      const labelText = s.label || s.stepName || s.name || (sid ? `步骤${idx + 1}` : `步骤${idx + 1}`);
      return {
        label: labelText,
        value: sid
      };
    })
    .filter(opt => opt.value);
});

/**
 * 把 props.steps 与所有"已选中的 stepKey（孤儿 key）"合并：
 *   - props.steps 里有的，从 stepOptions 取
 *   - 没有的，用"步骤N(key 末段)"作为 fallback label 追加进 options
 *   - 这样 trigger 区域显示中文而不是英文，且弹层里孤儿步骤也能打勾
 * 用于把基础 steps.value + 当前所有 showStepList 合并，避免刷新后"选中的英文步骤"看不到
 */
function mergeOptionsWithOrphans(baseOpts: Array<{ label: string; value: string }>, orphanKeys: Array<string>) {
  const optMap = new Map<string, { label: string; value: string }>();
  for (const o of baseOpts) optMap.set(String(o.value), o);
  for (const key of orphanKeys) {
    const sk = String(key);
    if (!optMap.has(sk)) {
      // 孤儿 key：用 stepKey 末段 + 序号作 fallback label
      const seg = sk.split(/[_-]/).pop() || sk;
      optMap.set(sk, { label: `已选步骤（${seg}）`, value: sk });
    }
  }
  return Array.from(optMap.values());
}

// 步骤可见性
function setCurStepShow(value: string) {
  emit('update:stepShow', value);
}

/**
 * 【关键修复】NSelect multi 模式不能直接用 :value="props.showStepList" + @update:value
 * 也不能用 computed(get/set) —— naive-ui 内部在 mount 时克隆了 value，
 * 后续 setter emit 后 prop 流回时 getter 返回的是新数组（引用不同），NSelect
 * 对比失败就不刷新 tag 显示。
 *
 * 改成本地 ref + watch(prop) 同步 + @update:value 更新本地的形式：
 *   - NSelect 直接绑本地 ref，选项变化时 NSelect 内部状态与 ref 一致 → tag 立刻显示
 *   - 本地 ref 变化时 emit 给父组件
 *   - 监听 props 变化时，把 prop 值同步到本地 ref（其他步骤/外部重置时跟进）
 */
function toIdArray(v: any): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((x: any) => (x && typeof x === 'object' ? (x.value ?? x.key ?? x) : x))
    .filter((x: any) => x !== undefined && x !== null) as string[];
}

function toObjectArray(v: any, options?: any[]): any[] {
  if (!Array.isArray(v)) return [];
  const optMap = new Map<string, string>();
  if (Array.isArray(options)) {
    for (const o of options) {
      if (o && o.value != null) optMap.set(String(o.value), String(o.label ?? o.value));
    }
  }
  return v
    .map((x: any) => {
      if (x && typeof x === 'object') {
        if ('label' in x && 'value' in x) return x;
        const val = x.value ?? x.key ?? x;
        return { label: optMap.get(String(val)) ?? String(val), value: val };
      }
      return { label: optMap.get(String(x)) ?? String(x), value: x };
    })
    .filter((x: any) => x.value !== undefined && x.value !== null);
}

function idsFromObjects(arr: any[]): string[] {
  return (arr || [])
    .map((x: any) => (x && typeof x === 'object' ? (x.value ?? x.key) : x))
    .filter((x: any) => x !== undefined && x !== null);
}

/**
 * 【根治】NSelect multi 模式反复出现"点击选项但 UI 不显示 tag"。
 * 根因：naive-ui 内部对 :value 做严格相等比较 + 自己维护 selected 数组，
 * 当外部以新引用/不同形态（字符串数组 vs options 内的 {label,value}）来回覆盖时，
 * 内部状态与 prop 失同步。
 *
 * 解决：本地 ref 持有字符串 id 数组，NSelect 用 :value 绑字符串数组；
 * 每次更新时只读不写 props；watch(prop) 只在外部重置时同步一次；
 * 关键：onChange 写 ref 后不再让 prop 流回覆盖 ref（避免循环对比）。
 */
/**
 * 步骤可见性多选 - 直接用 StepMultiSelect 组件（自实现，避免 naive-ui NSelect multi bug）。
 * 父组件传 :value="字符串[]"，本组件 emit 'update:value' 时直接 emit 字符串数组。
 */
function onShowStepListChange(values: any[]) {
  const arr = normalizeToArray(values);
  const normalized = toIdArray(arr);
  emit('update:showStepList', normalized);
}
function onShowAttStepListChange(values: any[]) {
  const arr = normalizeToArray(values);
  const normalized = toIdArray(arr);
  emit('update:showAttStepList', normalized);
}
function onShowOpinionStepListChange(values: any[]) {
  const arr = normalizeToArray(values);
  const normalized = toIdArray(arr);
  emit('update:showOpinionStepList', normalized);
}

/**
 * 【关键修复】规范化 NSelect 更新事件的值数组。
 * NSelect 在多种场景下会传非数组的值：
 * 1. clearable 清空时：null / undefined
 * 2. multiple 模式下用户选第一个之前某些事件：单个对象
 * 3. 历史数据里被错误存为非数组的值
 * 必须统一处理成数组后再 map，否则 .map is not a function。
 */
function normalizeToArray<T = any>(values: any): T[] {
  if (values == null) return [];
  if (Array.isArray(values)) return values;
  // 单个值（对象或字符串）—— 包成数组
  return [values];
}

function setShowStepList(values: any[]) {
  // 【修复】label-in-value 模式下 NSelect 传过来的是 {label, value} 对象数组
  // 正确做法：v.value（label-in-value 模式）/ 直接值（非 label-in-value 模式）
  const arr = normalizeToArray(values);
  const ids = arr
    .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
    .filter((x: any) => x !== undefined && x !== null);
  emit('update:showStepList', ids);
}

// 附件可见性
function setCurStepAttShow(value: string) {
  emit('update:stepAttShow', value);
}

function setShowAttStepList(values: any[]) {
  const arr = normalizeToArray(values);
  const ids = arr
    .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
    .filter((x: any) => x !== undefined && x !== null);
  emit('update:showAttStepList', ids);
}

// 意见可见性
function setOpinionShow(value: string) {
  emit('update:opinionShow', value);
}

function setShowOpinionStepList(values: any[]) {
  const arr = normalizeToArray(values);
  const ids = arr
    .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
    .filter((x: any) => x !== undefined && x !== null);
  emit('update:showOpinionStepList', ids);
}

// 限办时间
function setLimitTime(value: number | null) {
  emit('update:limitTime', value ?? 0);
}

// 限时起算方式
function setLimitTimeCalMode(value: string) {
  emit('update:limitTimeCalMode', value);
}

// 超时提醒
function setReminderTime(value: number | null) {
  emit('update:reminderTime', value ?? 0);
}

function setReminderNumber(value: number | null) {
  emit('update:reminderNumber', value ?? 0);
}

function setReminderInterval(value: number | null) {
  emit('update:reminderInterval', value ?? 0);
}

// 周排除日期
function setWeekDayExclude(values: number[]) {
  emit('update:weekDayExclude', values);
}

// 用户选择器 - 【对接选择器组件】
// 旧tr逻辑：emit('openUserSelector', type)，由父组件 ProcessDefSet.vue 调用 userSelectorModel.show()
// 新前端直接在此组件内打开选择器
function openUserSelector(type: string) {
  currentUserType.value = type;
  userSelectorRef.value?.show(getPreSelectedUsers(type));
}

/**
 * 根据类型获取预选用户列表
 * 【对齐旧tr: setAssignUser 方法中的 userSelectorModel.show(userList)】
 */
function getPreSelectedUsers(type: string): UserItem[] {
  switch (type) {
    case 'autoUser':
      return props.autoUserList;
    case 'timeOutFeedbackUser':
      return props.timeOutFeedbackUserList;
    case 'assignUser':
      return props.assignUserList;
    default:
      return [];
  }
}

/**
 * 用户选择器确认回调
 * 【对齐旧tr: userSelectorFun 方法中对不同 searchUserType 的处理】
 */
function handleUserConfirm(users: UserItem[]) {
  switch (currentUserType.value) {
    case 'autoUser':
      emit('update:autoUserList', users);
      break;
    case 'timeOutFeedbackUser':
      emit('update:timeOutFeedbackUserList', users);
      break;
    case 'assignUser':
      emit('update:assignUserList', users);
      break;
  }
}

function togglePublicAttFun(category: string, key: string) {
  const pa = JSON.parse(JSON.stringify(props.publicAtt)) as FullPublicAttAuthority;
  if (category === 'userCrossAuthority') {
    (pa.userCrossAuthority.attFun as any)[key] = !(pa.userCrossAuthority.attFun as any)[key];
  } else if (category === 'ccUser') {
    (pa.ccUser.attFun as any)[key] = !(pa.ccUser.attFun as any)[key];
  }
  emit('update:publicAtt', pa);
}

function updateTempSignUser(index: number, field: string, value: boolean) {
  const pa = JSON.parse(JSON.stringify(props.publicAtt)) as FullPublicAttAuthority;
  if (field === 'value') {
    pa.tempSignUser[index].value = value;
  } else {
    (pa.tempSignUser[index].attFun as any)[field] = value;
  }
  emit('update:publicAtt', pa);
}

function updatePublicAttOtherStep(index: number, field: string, value: any) {
  // 【字段变更】otherStep 不再有"启用"切换，保留此函数为历史兼容（外部可能调用），去除 value 分支。
  const pa = JSON.parse(JSON.stringify(props.publicAtt)) as FullPublicAttAuthority;
  if (field === 'stepIds') {
    pa.otherStep[index].stepIds = value;
  } else if (field !== 'value') {
    // value 字段已废弃，UI 不再触发
    (pa.otherStep[index].attFun as any)[field] = value;
  }
  emit('update:publicAtt', pa);
}

function copyPublicAttOtherStep(index: number) {
  emit('copyPublicAttOtherStep', index);
}

function deletePublicAttOtherStep(index: number) {
  emit('deletePublicAttOtherStep', index);
}

// 效率评价
function updateStepOpinionEfficiency(index: number, field: string, value: any) {
  const list = JSON.parse(JSON.stringify(props.stepOpinionEfficiency)) as EfficiencyRuleItem[];
  (list[index] as any)[field] = value;
  emit('update:stepOpinionEfficiency', list);
}

function copyStepOpinionEfficiency() {
  emit('copyStepOpinionEfficiency');
}

function deleteStepOpinionEfficiency(index: number) {
  emit('deleteStepOpinionEfficiency', index);
}

// 图标上传
function triggerIconUpload(field: string) {
  emit('triggerIconUpload', field);
}

function clearIcon(field: string) {
  emit('clearIcon', field);
}
</script>

<template>
  <div class="basic-options-panel">
    <!-- 意见框配置 -->
    <NCard title="意见框配置" class="config-group-card">
      <!--
        整卡改为单列逐行排列（原来的 NGrid 两列只给内容区留下约 330px，
        任何一行超过 3 个控件就必须折行，这正是「一行变两行 / 对齐不齐」的根因）。
        单列后内容区宽度约 700~900px，除「显示功能」这种 11 个复选框的长列表外，
        每一行都能完整放在一条水平线上。
      -->
      <!-- 20261115-chenweihua：「意见框自定义」与「显示选项」合并为同一行，空间不足时自动换行 -->
      <div class="config-item-inline-pair">
        <!-- 意见框自定义 -->
        <div class="config-item">
          <div class="config-item-label">意见框自定义:</div>
          <div class="config-item-content">
            <div class="input-group">
              <NInput
                style="width: 150px"
                placeholder="输入自定义名称"
                :value="opinionConfig.customOpinionName"
                @update:value="val => onOpinionFieldChangeFromPanel('customOpinionName', val)"
              />
              <NInput
                style="width: 150px"
                placeholder="提示文字"
                :value="opinionConfig.opinionTip"
                @update:value="val => onOpinionFieldChangeFromPanel('opinionTip', val)"
              />
            </div>
          </div>
        </div>

        <!-- 显示选项 -->
        <div class="config-item">
          <div class="config-item-label">显示选项:</div>
          <div class="config-item-content">
            <!--
                三个 checkbox + 评价器名称 NInput 同一行显示，不要换行。
                NInput 宽度缩到 140px，配合 checkbox-group--nowrap 的 flex 行内布局。
              -->
            <div class="checkbox-group checkbox-group--nowrap">
              <NCheckbox
                :checked="basicOptions.showQuick"
                @update:checked="val => emit('update:basicOptions', { ...basicOptions, showQuick: val })"
              >
                显示快捷意见
              </NCheckbox>
              <NCheckbox
                :checked="basicOptions.showAgree"
                @update:checked="val => emit('update:basicOptions', { ...basicOptions, showAgree: val })"
              >
                显示同意不同意
              </NCheckbox>
              <NCheckbox
                :checked="basicOptions.showEvaluate"
                @update:checked="val => emit('update:basicOptions', { ...basicOptions, showEvaluate: val })"
              >
                显示评价器
              </NCheckbox>
              <NInput
                style="width: 130px; flex-shrink: 0"
                placeholder="评价器名称"
                :value="opinionConfig.evaluateName"
                @update:value="val => onOpinionFieldChangeFromPanel('evaluateName', val)"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- 自定义标签 -->
      <div class="config-item">
        <div class="config-item-label">自定义标签:</div>
        <div class="config-item-content">
          <!-- 20261115-chenweihua：勾选框 + 下拉框保持同一行，避免下拉换行后把标签挤到中间 -->
          <div class="checkbox-group checkbox-group--nowrap">
            <NCheckbox
              :checked="basicOptions.showCustomLabel"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, showCustomLabel: val })"
            >
              显示自定标签
            </NCheckbox>
            <NSelect
              placeholder="请选择"
              allow-clear
              style="width: 200px; flex-shrink: 0"
              :value="menuTypeId"
              to="body"
              :options="menuList.map(item => ({ label: item.name, value: item.id }))"
              @update:value="val => emit('update:menuTypeId', val)"
            />
          </div>
        </div>
      </div>
      <!-- 显示功能 -->
      <div class="config-item">
        <div class="config-item-label">显示功能:</div>
        <div class="config-item-content">
          <!-- 11 个复选框：横向排满一行，宽度不够再自动换行 -->
          <div class="checkbox-group">
            <NCheckbox
              :checked="basicOptions.showProcessStepChart"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, showProcessStepChart: val })"
            >
              业务步骤图对本步骤可见
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.showPublicAtt"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, showPublicAtt: val })"
            >
              显示公共附件
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.showOpinionEdit"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, showOpinionEdit: val })"
            >
              显示意见编辑区
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.backUpOpinionAbled"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, backUpOpinionAbled: val })"
            >
              允许后补意见
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.showRelatedData"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, showRelatedData: val })"
            >
              显示相关数据
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.showAutographPhoto"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, showAutographPhoto: val })"
            >
              显示意见签名
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.showStartTime"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, showStartTime: val })"
            >
              显示开始时间
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.showConsumeTime"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, showConsumeTime: val })"
            >
              显示消耗时间
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.showEditDelOption"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, showEditDelOption: val })"
            >
              允许编辑删除意见
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.opinionPosition"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, opinionPosition: val })"
            >
              意见在提交
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.userSelectInDetail"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, userSelectInDetail: val })"
            >
              选择人员在详情
            </NCheckbox>
          </div>
        </div>
      </div>

      <!-- 必填设置 -->
      <div class="config-item">
        <div class="config-item-label">必填设置:</div>
        <div class="config-item-content">
          <div class="checkbox-group">
            <NCheckbox
              :checked="basicOptions.requiredOption"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, requiredOption: val })"
            >
              同意不同意必选
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.requiredOpinion"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, requiredOpinion: val })"
            >
              意见框必填
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.agreeRequired"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, agreeRequired: val })"
            >
              同意必填
            </NCheckbox>
            <NCheckbox
              :checked="basicOptions.disagreeRequired"
              @update:checked="val => emit('update:basicOptions', { ...basicOptions, disagreeRequired: val })"
            >
              不同意必填
            </NCheckbox>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 样式设置 -->
    <NCard title="样式设置" class="config-group-card style-settings-card">
      <!-- 20261115-chenweihua：PC步骤条设置与审批意见样式取消两列网格，改为同一行铺满，避免左侧内容换行 -->
      <div class="config-item-inline-pair">
        <div class="config-item">
          <div class="config-item-label">PC步骤条设置:</div>
          <div class="config-item-content">
            <div class="select-with-label">
              <span>显示位置：</span>
              <NSelect
                style="width: 140px"
                placeholder="步骤条的显示位置"
                :options="pcStepShowPositionList"
                :value="pcStepShowPosition"
                show-search
                :filter-option="filterOption"
                to="body"
                @update:value="setPcStepShowPosition"
              />
            </div>
            <div class="select-with-label">
              <span>步骤条样式：</span>
              <NSelect
                style="width: 140px"
                placeholder="选择步骤条的样式"
                :options="pcStepShowStyleList"
                :value="pcStepShowStyle"
                show-search
                :filter-option="filterOption"
                to="body"
                @update:value="setPcStepShowStyle"
              />
            </div>
          </div>
        </div>
        <div class="config-item">
          <div class="config-item-label">审批意见样式:</div>
          <div class="config-item-content">
            <NSelect
              style="width: 140px"
              placeholder="选择审批意见的样式"
              :options="opinionStyleList"
              :value="opinionStyle"
              show-search
              :filter-option="filterOption"
              to="body"
              @update:value="setOpinionStyle"
            />
          </div>
        </div>
      </div>
    </NCard>

    <!-- 可见性设置 -->
    <NCard title="可见性设置" class="config-group-card">
      <NGrid :x-gap="16" :cols="24">
        <NGi :span="24">
          <div class="config-item">
            <div class="config-item-label">本步骤对以下步骤可见:</div>
            <div class="config-item-content">
              <NRadioGroup :value="stepShow" @update:value="setCurStepShow">
                <NSpace :size="16">
                  <NRadio value="allStep">所有步骤可见</NRadio>
                  <NRadio value="curStep">仅本步骤可见</NRadio>
                  <NRadio value="assignStep">指定步骤可见</NRadio>
                  <NRadio value="noAssignStep">除指定步骤外可见</NRadio>
                </NSpace>
              </NRadioGroup>
              <StepMultiSelect
                :visible="stepShow == 'assignStep' || stepShow == 'noAssignStep'"
                :options="stepOptions"
                :value="showStepList || []"
                placeholder="请选择步骤"
                @update:value="onShowStepListChange"
              />
            </div>
          </div>
        </NGi>
        <NGi :span="24">
          <div class="config-item">
            <div class="config-item-label">本步骤的附件对以下步骤可见:</div>
            <div class="config-item-content">
              <NRadioGroup :value="stepAttShow" @update:value="setCurStepAttShow">
                <NSpace :size="16">
                  <NRadio value="allStep">所有步骤可见</NRadio>
                  <NRadio value="curStep">仅本步骤可见</NRadio>
                  <NRadio value="assignStep">指定步骤可见</NRadio>
                  <NRadio value="noAssignStep">除指定步骤外可见</NRadio>
                </NSpace>
              </NRadioGroup>
              <StepMultiSelect
                :visible="stepAttShow == 'assignStep' || stepAttShow == 'noAssignStep'"
                :options="stepOptions"
                :value="showAttStepList || []"
                placeholder="请选择步骤"
                @update:value="onShowAttStepListChange"
              />
            </div>
          </div>
        </NGi>
        <NGi :span="24">
          <div class="config-item">
            <div class="config-item-label">审批意见可见:</div>
            <div class="config-item-content">
              <NRadioGroup :value="opinionShow" @update:value="setOpinionShow">
                <NSpace :size="16">
                  <NRadio value="allStep">总是可见</NRadio>
                  <NRadio value="curStep">仅本步骤可见</NRadio>
                  <NRadio value="assignStep">指定步骤可见</NRadio>
                  <NRadio value="noAssignStep">除指定步骤外可见</NRadio>
                </NSpace>
              </NRadioGroup>
              <StepMultiSelect
                :visible="opinionShow == 'assignStep' || opinionShow == 'noAssignStep'"
                :options="stepOptions"
                :value="showOpinionStepList || []"
                placeholder="请选择步骤"
                @update:value="onShowOpinionStepListChange"
              />
            </div>
          </div>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 限时设置 -->
    <NCard title="限时设置" class="config-group-card">
      <!--
 限时设置整卡也改为单列：原来 12/24 的半列只有约 330px 内容区，
           「超时提醒」这一行有 3 个数字框 + 3 段说明文字，必然折成两行 
-->
      <div class="config-item">
        <div class="config-item-label">本步骤限办时间:</div>
        <!-- bo-inline-tip：数字框 + 单位 + 说明文字同一行显示（覆盖全局 config-tip 的整行块级布局） -->
        <div class="config-item-content bo-inline-tip">
          <div class="input-group">
            <NInputNumber :min="0" :value="Number(limitTime)" @update:value="setLimitTime" />
            <span>小时</span>
          </div>
          <span class="config-tip">按完整小时算，如：1小时，2小时等。设置0小时表示不限时</span>
        </div>
      </div>
      <div class="config-item">
        <div class="config-item-label">限时起算方式:</div>
        <div class="config-item-content">
          <NRadioGroup :value="limitTimeCalMode" @update:value="setLimitTimeCalMode">
            <NRadio value="submitTime">按上一步转交时间起算</NRadio>
            <NRadio value="receiveTime">按接收时间起算</NRadio>
          </NRadioGroup>
        </div>
      </div>
      <div class="config-item">
        <div class="config-item-label">超时提醒:</div>
        <div class="config-item-content">
          <div class="input-group">
            <span>超时前</span>
            <NInputNumber :min="0" :value="Number(reminderTime)" @update:value="setReminderTime" />
            <span>分钟开始提醒，共提醒</span>
            <NInputNumber :min="0" :value="Number(reminderNumber)" @update:value="setReminderNumber" />
            <span>次，间隔提醒时间</span>
            <NInputNumber :min="0" :value="Number(reminderInterval)" @update:value="setReminderInterval" />
            <span>分钟</span>
          </div>
        </div>
      </div>
      <div class="config-item">
        <div class="config-item-label">超时后提醒人员:</div>
        <div class="config-item-content">
          <div class="checkbox-group checkbox-group--nowrap">
            <NCheckbox :checked="nextStepUser" @update:checked="val => emit('update:nextStepUser', val)">
              下一步办理人
            </NCheckbox>
            <NCheckbox :checked="allStepUser" @update:checked="val => emit('update:allStepUser', val)">
              全部经办人
            </NCheckbox>
            <NCheckbox :checked="flowSponsor" @update:checked="val => emit('update:flowSponsor', val)">
              发起人
            </NCheckbox>
          </div>
          <!--
            "指定步骤办理人" 行：NCheckbox + 多选 NSelect。
            父 flex 保证基线对齐；NSelect 用 flex:1 吃剩余宽度（不再写死 65%），
            这样无论父容器多宽，输入框都能撑满到"指定步骤"的右边。
          -->
          <div class="alarm-sub-row">
            <NCheckbox :checked="assignStepUser" @update:checked="val => emit('update:assignStepUser', val)">
              指定步骤办理人
            </NCheckbox>
            <NSelect
              allow-clear
              show-search
              :filter-option="filterOption"
              to="body"
              label-in-value
              mode="multiple"
              placeholder="请选择指定步骤"
              class="alarm-sub-row__step-select"
              :value="assignStepUserModel"
              :options="stepOptions"
              @update:value="
                val => {
                  const arr = normalizeToArray(val);
                  const ids = arr
                    .map((v: any) => (v && typeof v === 'object' ? (v.value ?? v.key ?? v) : v))
                    .filter((x: any) => x !== undefined && x !== null);
                  emit('update:assignStepUserModel', ids);
                }
              "
            />
          </div>
          <!--
            "指定人" 行：NCheckbox + 标签 + "选择人员" 按钮。
            和上一行用同一条基线（父 flex align-items:center），
            避免按钮因 NCheckbox 的基线对齐显得"偏高"。
          -->
          <div class="alarm-sub-row">
            <NCheckbox :checked="assignUser" @update:checked="val => emit('update:assignUser', val)">指定人</NCheckbox>
            <div class="user-selector-item alarm-sub-row__selector">
              <NTag
                v-if="assignUserList.length > 0"
                closable
                style="margin-right: 4px"
                @close="emit('update:assignUserList', [])"
              >
                {{ assignUserList.map(u => u.name).join('、') }}
              </NTag>
              <NButton size="small" @click="openUserSelector('assignUser')">
                <template #icon><Icon icon="ant-design:plus-outlined" aria-hidden="true" /></template>
                选择人员
              </NButton>
            </div>
          </div>
        </div>
      </div>

      <div class="config-item">
        <div class="config-item-label">周排除日期:</div>
        <div class="config-item-content">
          <NCheckboxGroup :value="weekDayExclude" @update:value="setWeekDayExclude">
            <NCheckbox :value="1">周一</NCheckbox>
            <NCheckbox :value="2">周二</NCheckbox>
            <NCheckbox :value="3">周三</NCheckbox>
            <NCheckbox :value="4">周四</NCheckbox>
            <NCheckbox :value="5">周五</NCheckbox>
            <NCheckbox :value="6">周六</NCheckbox>
            <NCheckbox :value="7">周日</NCheckbox>
          </NCheckboxGroup>
        </div>
      </div>
    </NCard>

    <!-- 公共附件权限 -->
    <NCard title="公共附件权限" class="config-group-card">
      <!--
 公共附件权限整卡改为单列：原来 8/24 的三分之一列只有约 300px 内容区，
           「临时经办人」一行 4 个复选框放不下，会被 overflow:hidden 裁掉，
           看起来就像"没有选项"。单列后每行都在一条水平线上。 
-->
      <div class="config-item">
        <div class="config-item-label">本步骤成员交叉权限:</div>
        <div class="config-item-content">
          <div class="checkbox-group">
            <NCheckbox v-model:checked="userCrossEdit">在线编辑</NCheckbox>
            <NCheckbox v-model:checked="userCrossRead">仅阅读</NCheckbox>
            <NCheckbox v-model:checked="userCrossDownload">仅下载</NCheckbox>
          </div>
        </div>
      </div>

      <div class="config-item">
        <div class="config-item-label">抄送人:</div>
        <div class="config-item-content">
          <div class="checkbox-group">
            <NCheckbox v-model:checked="ccUserEdit">在线编辑</NCheckbox>
            <NCheckbox v-model:checked="ccUserRead">仅阅读</NCheckbox>
            <NCheckbox v-model:checked="ccUserDownload">仅下载</NCheckbox>
          </div>
        </div>
      </div>
      <div class="config-item">
        <div class="config-item-label">临时经办人:</div>
        <div class="config-item-content">
          <template v-for="(item, index) in tempSignUserList" :key="index">
            <!--
                  每行是"待办时 / 已办时"的启用开关 + 三个权限位，一行显示不换行。
                  用 .checkbox-group 覆盖全局 wrap，改为 nowrap，
                  让 1 个启用 checkbox + 3 个权限 checkbox 始终处在同一条基线上。
                -->
            <!-- bo-line：让每一行"待办时/已办时"独占一行，行距由父级 gap 统一控制 -->
            <div class="bo-line">
              <div class="checkbox-group checkbox-group--nowrap">
                <NCheckbox v-model:checked="tempSignUserValue[index]">
                  <template v-if="item.type == 'do'">待办时</template>
                  <template v-else-if="item.type == 'done'">已办时</template>
                  <template v-else>{{ item.type || '启用' }}</template>
                </NCheckbox>
                <NCheckbox v-model:checked="tempSignUserEdit[index]">在线编辑</NCheckbox>
                <NCheckbox v-model:checked="tempSignUserRead[index]">仅阅读</NCheckbox>
                <NCheckbox v-model:checked="tempSignUserDownload[index]">仅下载</NCheckbox>
              </div>
            </div>
          </template>
        </div>
      </div>
      <div class="config-item">
        <div class="config-item-label">其它步骤权限:</div>
        <div class="config-item-content">
          <!--
            其它步骤权限：每行是一条独立的"对哪些其它步骤配什么附件权限"。
            一行内含：步骤多选（StepMultiSelect，可多选）、启用复选框、在线编辑、仅阅读、仅下载、增/删图标。
            和本卡里的"本步骤成员交叉权限 / 抄送人 / 临时经办人"三块结构对齐：
            每行都是 4 个开关（启用 / 三个权限位），只不过其它步骤多了"多选步骤"和"增删多行"。
          -->
          <template v-for="(item, index) in publicAtt?.otherStep" :key="index">
            <!--
 其他步骤权限一行：步骤多选 + 启用/编辑/阅读/下载 四个权限复选框 + 增删图标。
                 统一在一条水平基线上显示，不再因空间不足换行。
                 StepMultiSelect 用 flex:1 吃剩余宽度，
                 权限 checkbox 与增删图标用 flex-shrink:0 保持原尺寸。
-->
            <div class="config-row config-row--nowrap">
              <StepMultiSelect
                class="config-row__step-select"
                placeholder="请选择步骤"
                :options="stepOptions"
                :value="otherStepStepIds[index] || []"
                @update:value="(v: any[]) => setOtherStepField(index, 'stepIds', v)"
              />
              <NCheckbox v-model:checked="otherStepEdit[index]">在线编辑</NCheckbox>
              <NCheckbox v-model:checked="otherStepRead[index]">仅阅读</NCheckbox>
              <NCheckbox v-model:checked="otherStepDownload[index]">仅下载</NCheckbox>
              <Icon icon="plus-circle" theme="twoTone" aria-hidden="true" @click="copyPublicAttOtherStep(index)" />
              <Icon
                v-if="publicAtt?.otherStep?.length > 1"
                icon="minus-circle"
                theme="twoTone"
                two-tone-color="red"
                aria-hidden="true"
                @click="deletePublicAttOtherStep(index)"
              />
            </div>
          </template>
        </div>
      </div>
    </NCard>

    <!-- 效率评价设置 -->
    <NCard title="办理意见耗时效率功能设置" class="config-group-card">
      <div class="config-item">
        <div class="config-item-label">启用效率评价:</div>
        <!-- bo-inline-tip：勾选框与说明文字同一行显示（覆盖全局 config-tip 的整行块级布局） -->
        <div class="config-item-content bo-inline-tip">
          <NCheckbox
            :checked="basicOptions.showEvaluate"
            @update:checked="val => emit('update:basicOptions', { ...basicOptions, showEvaluate: val })"
          >
            启用
          </NCheckbox>
          <span class="config-tip">按大于、大于等于、小于、小于等于、介于顺序进行配置</span>
        </div>
      </div>

      <div class="config-item">
        <div class="config-item-label">效率规则:</div>
        <div class="config-item-content">
          <template v-for="(item, index) in stepOpinionEfficiency" :key="index">
            <div class="input-group bo-line">
              <span>当办理耗时</span>
              <NSelect
                style="width: 120px"
                allow-clear
                :options="stepOpinionEfficiencyOperators"
                :value="item.operator"
                show-search
                :filter-option="filterOption"
                to="body"
                @update:value="val => updateStepOpinionEfficiency(index, 'operator', val)"
              />
              <NInputNumber
                :min="0"
                :value="Number(item.min)"
                style="width: 100px"
                @update:value="val => updateStepOpinionEfficiency(index, 'min', val)"
              />
              <template v-if="item.operator == 'BETWEEN'">
                <span>与</span>
                <NInputNumber
                  :min="0"
                  :value="Number(item.minTwo)"
                  style="width: 100px"
                  @update:value="val => updateStepOpinionEfficiency(index, 'minTwo', val)"
                />
              </template>
              <span>分钟时，评星为：</span>
              <NRate
                :value="Number(item.starNum)"
                @update:value="val => updateStepOpinionEfficiency(index, 'starNum', val)"
              />
              <span>文字为：</span>
              <NInput
                :value="item.starAlias"
                style="width: 100px"
                @update:value="val => updateStepOpinionEfficiency(index, 'starAlias', val)"
              />
              <NColorPicker
                :value="item.starAliasColor"
                style="width: 95px"
                @update:value="val => updateStepOpinionEfficiency(index, 'starAliasColor', val)"
              />
              <Icon icon="plus-circle" theme="twoTone" aria-hidden="true" @click="copyStepOpinionEfficiency" />
              <Icon
                v-if="stepOpinionEfficiency.length > 1"
                icon="minus-circle"
                theme="twoTone"
                two-tone-color="red"
                aria-hidden="true"
                @click="deleteStepOpinionEfficiency(index)"
              />
            </div>
          </template>
        </div>
      </div>
    </NCard>

    <!-- 图标设置 -->
    <NCard title="图标设置" class="config-group-card icon-settings-card">
      <div class="config-item">
        <div class="config-item-label">图标类型:</div>
        <div class="config-item-content">
          <!--
 bo-radios：naive 的 NRadioGroup 默认不是 flex，两个选项间距不固定、
               基线也不稳，这里强制 flex + 16px 间距，和左侧标签同一水平中线 
-->
          <NRadioGroup
            class="bo-radios"
            :value="stepIconList.iconType"
            @update:value="val => emit('update:stepIconList', { ...stepIconList, iconType: val })"
          >
            <NRadio :value="1">使用默认图标</NRadio>
            <NRadio :value="2">自定义图标</NRadio>
          </NRadioGroup>
        </div>
      </div>

      <div v-show="stepIconList.iconType == 2" class="config-item">
        <div class="config-item-label">自定义图标:</div>
        <div class="config-item-content">
          <div class="input-group">
            <span>待办时:</span>
            <span class="iconsMain">
              <div class="avatar-uploader" :class="{ 'has-image': stepIconList.imgurl }">
                <img
                  v-if="stepIconList.imgurl"
                  :src="formhost + stepIconList.imgurl"
                  alt="icons"
                  width="40"
                  height="40"
                  title="点击替换，长按删除"
                  @click="triggerIconUpload('imgurl')"
                />
                <Icon
                  v-else
                  icon="ant-design:plus-circle-outlined"
                  aria-hidden="true"
                  @click="triggerIconUpload('imgurl')"
                />
                <Icon
                  v-if="stepIconList.imgurl"
                  icon="ant-design:close-circle-filled"
                  class="icon-delete-btn"
                  aria-hidden="true"
                  @click.stop="clearIcon('imgurl')"
                />
              </div>
              <input ref="iconUploadInput" type="file" style="display: none" accept="image/*" />
            </span>
            <span>已办时:</span>
            <span class="iconsMain">
              <div class="avatar-uploader" :class="{ 'has-image': stepIconList.imgurl2 }">
                <img
                  v-if="stepIconList.imgurl2"
                  :src="formhost + stepIconList.imgurl2"
                  alt="icons"
                  width="40"
                  height="40"
                  title="点击替换，长按删除"
                  @click="triggerIconUpload('imgurl2')"
                />
                <Icon
                  v-else
                  icon="ant-design:plus-circle-outlined"
                  aria-hidden="true"
                  @click="triggerIconUpload('imgurl2')"
                />
                <Icon
                  v-if="stepIconList.imgurl2"
                  icon="ant-design:close-circle-filled"
                  class="icon-delete-btn"
                  aria-hidden="true"
                  @click.stop="clearIcon('imgurl2')"
                />
              </div>
              <input ref="iconUploadInput2" type="file" style="display: none" accept="image/*" />
            </span>
            <span>进行时:</span>
            <span class="iconsMain">
              <div class="avatar-uploader" :class="{ 'has-image': stepIconList.imgurl3 }">
                <img
                  v-if="stepIconList.imgurl3"
                  :src="formhost + stepIconList.imgurl3"
                  alt="icons"
                  width="40"
                  height="40"
                  title="点击替换，长按删除"
                  @click="triggerIconUpload('imgurl3')"
                />
                <Icon
                  v-else
                  icon="ant-design:plus-circle-outlined"
                  aria-hidden="true"
                  @click="triggerIconUpload('imgurl3')"
                />
                <Icon
                  v-if="stepIconList.imgurl3"
                  icon="ant-design:close-circle-filled"
                  class="icon-delete-btn"
                  aria-hidden="true"
                  @click.stop="clearIcon('imgurl3')"
                />
              </div>
              <input ref="iconUploadInput3" type="file" style="display: none" accept="image/*" />
            </span>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 用户选择器 - 用于自动@人员、超时反馈抄送人、指定人 -->
    <UserSelector ref="userSelectorRef" @confirm="handleUserConfirm" />
  </div>
</template>

<style scoped>
/* ==================== 行布局统一（本面板专用） ==================== */
/*
 * 1) 行距统一：父级 ProcessDefSet 给 .config-item 是 margin-bottom:16px，
 *    而本模板里还散落着 inline 的 margin-top:10px/20px，
 *    造成"同列上下间距忽大忽小"。这里统一成 12px。
 */
.basic-options-panel :deep(.config-item) {
  margin-bottom: 12px;
  /*
   * 20261115-chenweihua：改用基线对齐（baseline）而不是 center。
   * center 只在内容区单行时成立；一旦右侧控件换行成两行，
   * 标签会被垂直居中到整块高度上，看起来就"沉"到第二行、与第一行输入框不在同一水平线。
   * baseline 取的是第一行文字基线，无论内容区折几行，标签都严格与第一行控件横对齐。
   */
  align-items: baseline;
  /* 父级是 overflow:hidden，会把 NSelect / StepMultiSelect 的弹层裁掉 */
  overflow: visible;
}
.basic-options-panel :deep(.config-item:last-child) {
  margin-bottom: 0;
}

/*
 * 2) 标签：父级给 .config-item-label 加了 padding-top:4px，
 *    单行布局下会把文字往下推 4px，视觉上就是"标签没和右侧控件对齐"。
 *    去掉后标签文字才能和右侧首行控件共用同一条基线。
 */
.basic-options-panel :deep(.config-item-label) {
  padding-top: 0;
}

/*
 * 3) 内容区：子元素垂直居中、间距统一 12px，并放开 overflow 防止弹层被裁。
 */
.basic-options-panel :deep(.config-item-content) {
  align-items: center;
  gap: 12px;
  overflow: visible;
}

/*
 * 20261115-chenweihua：「意见框自定义」+「显示选项」合并到同一行。
 * 关键点：这里禁止 .config-item 与内容区被压缩（flex:0 0 auto），
 * 否则内部控件会被迫换行或裁切，导致左侧文字和右侧输入框不在同一水平线。
 * 空间不足时由容器整体换行，而不是压缩单个配置项。
 */
.basic-options-panel .config-item-inline-pair {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.basic-options-panel .config-item-inline-pair > .config-item {
  width: auto;
  flex: 0 0 auto;
  margin-bottom: 0;
  align-items: center;
}
.basic-options-panel .config-item-inline-pair > .config-item > .config-item-content {
  flex: 0 0 auto;
  flex-wrap: nowrap;
}
/* 并排时标签按文字自适应，并强制 32px 行高，与右侧 32px 输入框严格同一水平线 */
.basic-options-panel .config-item-inline-pair > .config-item > .config-item-label {
  width: auto;
  flex-shrink: 0;
  margin-right: 8px;
  line-height: 32px;
  text-align: left;
}
/* 并排时复选框间距收紧，省出宽度保证一行放下 */
.basic-options-panel .config-item-inline-pair .checkbox-group {
  gap: 8px;
  flex: 0 0 auto;
}

/*
 * 20261115-chenweihua：本步骤限办时间——数字框 + 「小时」 + 说明文字同一行。
 * 全局 .config-tip 是 display:block + width:100%（强制说明文字独占一行），
 * 这里覆盖成行内元素，并禁止内容区换行。
 */
.basic-options-panel .config-item-content.bo-inline-tip {
  flex-wrap: nowrap;
}
.basic-options-panel .config-item-content.bo-inline-tip .config-tip {
  display: inline;
  width: auto;
  margin-top: 0;
  flex: 0 0 auto;
  white-space: nowrap;
}

/*
 * 3.1) 需要独占一整行的子行（临时经办人的待办时/已办时、效率规则的每条规则）。
 *      父级 .config-item-content 是 flex-wrap + gap，子项默认按内容宽度并排，
 *      加 flex:0 0 100% 后每项占满一行，行与行之间的距离自动等于 gap（12px），
 *      不用再写 inline 的 margin-bottom。
 */
.bo-line {
  flex: 0 0 100%;
}

/*
 * 4) 复选框组：横向排满一行，放不下才换行。
 *    之前给"显示功能"用了 grid(auto-fill, minmax(190px, 1fr))，
 *    但它的父级 .config-item-content 是 flex，grid 容器拿不到确定宽度，
 *    auto-fill 只能算出 1 列 —— 表现就是"一行一个"。
 *    这里让它作为 flex 子项吃满剩余宽度（flex:1），内部仍用 .checkbox-group
 *    自带的 flex-wrap:wrap 自然流式排列。
 */
.basic-options-panel .checkbox-group {
  flex: 1 1 auto;
  min-width: 0;
  /*
   * 20261115-chenweihua：子项垂直居中。
   * .checkbox-group 默认 align-items:stretch，行内只要有 32px 的输入框/下拉框，
   * NCheckbox 就会被拉伸到 32px 高；而 naive 的 .n-checkbox 内部是 align-items:flex-start
   * （勾选框绝对定位在自身 22px 行的中间），于是勾选框和文字整体偏上约 5px。
   * 改为 center 后每个勾选框按自身高度居中，与同行输入框处于同一水平中线。
   */
  align-items: center;
}

/*
 * 5) 图标类型单选：naive 的 NRadioGroup 根节点默认不是 flex，
 *    两个选项之间没有固定间距，和左侧标签的基线也对不齐。
 */
.bo-radios {
  display: flex;
  align-items: center;
  gap: 16px;
}
.bo-radios :deep(.n-radio) {
  margin-right: 0;
}

/* 其它步骤权限行：步骤多选 + 四个权限复选框 + 增减图标，宽度不足时换行 */
.config-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  /* 每一条"其它步骤权限"独占一整行，行距由 .config-item-content 的 gap 统一控制 */
  flex: 0 0 100%;
}

/*
 * 一行显示不换行（给需要强制水平排列的 config-row 用）。
 * 覆盖 flex-wrap: nowrap，让所有子元素（StepMultiSelect + 权限 checkbox + 增删图标）
 * 始终处在同一条基线上，避免因 8 列卡片空间不够被折成两行。
 */
.config-row--nowrap {
  flex-wrap: nowrap;
}
/*
 * 步骤多选不要再 flex:1 撑满整行。
 * 撑满后选项框右侧会留一大片空白，把"在线编辑/仅阅读/仅下载"和增删图标推到最右边，
 * 看起来就是"步骤框和复选框之间隔得老远"。
 * 改为按内容宽度显示（最小 180px），所有控件紧挨着排在左侧。
 */
.config-row--nowrap .config-row__step-select {
  flex: 0 0 auto;
  min-width: 180px;
}
.config-row--nowrap :deep(.n-checkbox),
.config-row--nowrap svg[theme='twoTone'] {
  flex-shrink: 0;
}

/*
 * 子模块水平对齐工具：
 * 全局 .checkbox-group 是 flex + flex-wrap: wrap + gap，
 * 这里覆盖为 nowrap 让特定行强制一行、基线对齐。
 * 典型用途：显示选项行（3 checkbox + NInput）、
 *          超时后提醒人员的"下一步/全部/发起人"三选、
 *          临时经办人每行的启用 + 三个权限。
 */
.checkbox-group.checkbox-group--nowrap {
  flex-wrap: nowrap;
}

/*
 * "超时后提醒人员" 卡片的两条子行（指定步骤办理人 / 指定人）。
 * flex + align-items:center 保证 NCheckbox 和右边输入/按钮处于同一条水平基线，
 * 解决"选择人员按钮偏高"的视觉问题；子项用 margin-top 拉开与上一行的间距，
 * 不再用 inline style 统一写在 scoped 里。
 */
.alarm-sub-row {
  display: flex;
  align-items: center;
  margin-top: 10px;
  gap: 10px;
}
.alarm-sub-row__step-select {
  flex: 1 1 auto;
  min-width: 180px;
  /* 去掉原来 65% 的 width，让它吃父容器剩余宽度，父变宽变窄都自适应 */
  width: auto !important;
  margin-left: 0 !important;
}
.alarm-sub-row__selector {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/*
 * 卡片标题栏 .n-card-header 与内容区之间的上间距。
 * 面板里的配置项只写了 margin-bottom、没有 margin-top，
 * 所以每个卡片的第一行会直接贴住标题栏，这里统一补 12px 内边距。
 * 注意：naive-ui 实际渲染的类名是 .n-card-content（见 DOM），
 * 不是 .n-card__content；写错类名这条规则就完全不生效。
 * 用 .basic-options-panel 前缀 + :deep() 是为了压过页面级样式，
 * 同时保证只影响本面板的卡片，不波及别的面板。
 */
.basic-options-panel :deep(.n-card-content) {
  padding-top: 12px;
}

/*
 * 20261115-chenweihua：「样式设置」卡片只有一行配置，内容区上下留白收窄、末行不再留 12px 下边距，
 * 让整卡高度更紧凑。只作用于该卡片，不影响其他卡片。
 */
.basic-options-panel :deep(.style-settings-card .n-card-content) {
  padding-top: 8px;
  padding-bottom: 8px;
}
.basic-options-panel .style-settings-card .config-item-inline-pair {
  margin-bottom: 0;
}

/* 20261115-chenweihua：「图标设置」卡片内容区上下留白同样收窄，整卡更紧凑 */
.basic-options-panel :deep(.icon-settings-card .n-card-content) {
  padding-top: 8px;
  padding-bottom: 8px;
}

/*
 * 20261115-chenweihua：本面板所有配置卡片（.config-group-card）的标题栏统一：
 * 高度 35px、标题字号 16px，与「意见框配置」卡片保持一致。
 * 只作用于本面板内的卡片，不改全局样式，不影响其他面板。
 * naive-ui 的 .n-card-header 默认带 12px 上下内边距，若只写 height 会把标题顶出可视区，
 * 所以同时把上下内边距清零，并用 flex 居中让标题在 35px 高度内垂直居中；
 * 字号要写在 __main 上才会覆盖 naive-ui 的标题字号变量。
 */
.basic-options-panel :deep(.config-group-card .n-card-header) {
  height: 35px;
  display: flex;
  align-items: center;
  padding-top: 0;
  padding-bottom: 0;
  font-size: 16px;
}
.basic-options-panel :deep(.config-group-card .n-card-header__main) {
  font-size: 16px;
}
</style>
