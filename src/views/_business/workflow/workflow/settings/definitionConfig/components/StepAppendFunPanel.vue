/** * StepAppendFunPanel - 附加操作配置面板组件 * * 【对齐旧tr ProcessDefSet.vue: stepAppendFun Tab 100%】 * * 功能： *
1. 指定按钮配置（按钮事件、触发动作，包括数据存储_单元格/列/sheet、执行SQL、执行接口） * 2. 业务被阅读时 * 3. 业务到达时
* 4. 业务离开时 * 5. 业务超时时 * 6. 业务首次提交意见时 */
<script setup lang="ts">
import { computed, defineOptions, onMounted, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopover,
  NSelect,
  NSpace,
  NSwitch,
  NTooltip,
  useMessage
} from 'naive-ui';
import { fetchGetStepSetting as apiFetchGetStepSetting } from '@/service/api/workflow';
import { getFormFields } from '@/service/api/formDesign/formDesign';
import Icon from '@/components/common/Icon.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import StartProcessSet from './StartProcessSet.vue';
import DatabaseConnectionConfig from './DatabaseConnectionConfig.vue';
import AppendFunSqlApiEditor from './AppendFunSqlApiEditor.vue';

const props = withDefaults(defineProps<Props>(), {
  appendFunConfig: () => ({}),
  steps: () => [],
  stepAppendFunDefineList: () => [],
  publicAttStepList: () => [],
  stepDefaultFormList: () => ({}),
  procVersion: 1
});

const emit = defineEmits<{
  (e: 'update:appendFunConfig', value: AppendFunConfig): void;
}>();

defineOptions({ name: 'StepAppendFunPanel' });

interface StepInfo {
  key: string;
  label: string;
}

interface AppendButton {
  button?: string;
  /** 初始占位项 event 为 undefined，用户选择后才回填，故可选 */
  event?: string;
  target?: string;
  value?: string;
  flowName?: string;
  userList?: any[];
  flowParams?: any[];
  example?: string;
  addStepId?: string;
  startLabel?: boolean;
  relationStep?: string;
  relationType?: string;
  copywriting?: string;
  styleType?: string;
  position?: string;
  isFold?: boolean;
  isFlowBack?: boolean;
  showType?: string;
  showName?: string;
  showPosition?: string;
  // 数据存储相关字段 - 【对齐旧tr】
  value2?: string;
  stepId?: string;
  stepFormId?: string;
  stepFormFieldId?: string;
  formList?: { key: string; value?: string; label: string }[];
  formFieldList?: { key: string; value?: string; label: string }[];
  operator?: string;
  valType?: string;
  fixedValOne?: string;
  fixedValTwo?: string;
  cellValOne?: string;
  cellValTwo?: string;
  stepIdOne?: string;
  formIdOne?: string;
  formFieldIdOne?: string;
  formOneList?: { key: string; value?: string; label: string }[];
  formFieldOneList?: { key: string; value?: string; label: string }[];
  stepIdTwo?: string;
  formIdTwo?: string;
  formFieldIdTwo?: string;
  formTwoList?: { key: string; value?: string; label: string }[];
  formFieldTwoList?: { key: string; value?: string; label: string }[];
  // 执行SQL相关字段
  executeSql?: string;
  /** 数据源ID（密码留在数据源管理，不进流程配置） */
  sqlConnectionId?: string;
  sqlDataSource?: string;
  sqlUrl?: string;
  sqlUser?: string;
  sqlPassword?: string;
  sqlDatabase?: string;
  // 执行接口相关字段
  executeInterface?: string;
  apiMethod?: string;
  apiBody?: string;
}

interface TimeOutButton {
  /** 初始占位项 event 为 undefined，故可选 */
  event?: string;
  target?: string;
  value?: string;
  flowName?: string;
  userList?: any[];
  flowParams?: any[];
  example?: string;
  addStepId?: string;
  startLabel?: boolean;
  relationStep?: string;
  relationType?: string;
  copywriting?: string;
  styleType?: string;
  position?: string;
  isFold?: boolean;
  isFlowBack?: boolean;
  showType?: string;
  showName?: string;
  showPosition?: string;
  // 执行SQL相关字段
  executeSql?: string;
  /** 数据源ID（密码留在数据源管理，不进流程配置） */
  sqlConnectionId?: string;
  sqlDataSource?: string;
  sqlUrl?: string;
  sqlUser?: string;
  sqlPassword?: string;
  sqlDatabase?: string;
  // 执行接口相关字段
  executeInterface?: string;
  apiMethod?: string;
  apiBody?: string;
}

interface AppendFunConfig {
  assignButton?: AppendButton[];
  stepRead?: AppendButton[];
  stepArrive?: AppendButton[];
  stepOut?: AppendButton[];
  stepTimeOut?: TimeOutButton[];
  stepFirstSubmitOpinion?: AppendButton[];
}

interface Props {
  appendFunConfig: AppendFunConfig;
  steps: StepInfo[];
  stepAppendFunDefineList?: { label: string; value: string }[];
  publicAttStepList?: StepInfo[];
  // 步骤默认表单列表 - 用于数据存储功能
  stepDefaultFormList?: Record<string, any[]>;
  /** 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion */
  procVersion?: number;
}

/**
 * 【关键修复】把 props.steps（StepInfo[] 结构 {key, label}）转换为 NSelect 期望的 {label, value} 格式。
 * 之前直接 :options="stepOptions" 会让下拉打开后看不到任何选项，与 Bug 56 同根因。
 */
const stepOptions = computed(() =>
  (props.steps || []).map((s: any) => ({
    label: s.label || s.key,
    value: s.key
  }))
);

const message = useMessage();

// 内置兜底：拉步骤/表单/字段
function _parseStepSetForms(stepSetRaw: string) {
  const text = (stepSetRaw || '{}')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&amp;/g, '&');
  let json: any = {};
  try {
    json = JSON.parse(text);
  } catch {
    try {
      json = JSON.parse(text || '{}');
    } catch {
      json = {};
    }
  }
  const formObj: any = (json as any).form || (json as any).formConfig || (json as any).formSetting || {};
  const list: any[] = formObj.formList || formObj.form_list || formObj.formlist || [];
  return list.map((f: any) => {
    const formId = String(f.formId ?? f.id ?? '');
    const formVersion = String(f.formVersion ?? f.version ?? '');
    const fieldsRaw: any[] = f.fields || f.fieldList || [];
    return {
      key: `${formId}.${formVersion}`,
      label: f.formName || f.name || `${formId}#${formVersion}`,
      formId,
      formVersion,
      fields: fieldsRaw.map((fd: any) => ({
        key: String(fd.fieldId ?? fd.id ?? ''),
        label: fd.fieldName || fd.name || String(fd.fieldId ?? fd.id ?? '')
      }))
    };
  });
}

async function _builtinGetStepForms(stepId: string) {
  const modelId =
    (props.appendFunConfig as any)?.modelId || (props as any).flowId || (props.steps?.[0] as any)?.modelId || '';
  if (!stepId || !modelId) return [];
  try {
    const r: any = await apiFetchGetStepSetting(String(modelId), props.procVersion || 1, stepId);
    const dto = r?.data;
    if (!dto) return [];
    return _parseStepSetForms(dto.stepSet || '{}');
  } catch (e) {
    console.warn('[StepAppendFunPanel] builtinGetStepForms failed:', e);
    return [];
  }
}

async function _builtinGetFields(stepId: string, formKey: string) {
  const forms = await _builtinGetStepForms(stepId);
  const t = forms.find(f => f.key === formKey || `${f.formId}` === formKey);
  if (t && t.fields.length > 0) return t.fields;
  // 兜底
  const [fid, fv] = (formKey || '').split('.');
  if (!fid) return [];
  try {
    const res: any = await getFormFields({ formId: fid, formVersion: fv });
    const arr: any[] = res?.data?.rows || res?.data?.records || res?.data || [];
    if (!Array.isArray(arr)) return [];
    return arr.map((fd: any) => ({
      key: String(fd.fieldId ?? fd.id ?? ''),
      label: fd.fieldName || fd.name || fd.fieldId
    }));
  } catch (e) {
    return [];
  }
}

// Refs
const userSelectorRef = ref();
const startProcessSetRef = ref();

// 状态

/** 指定按钮列表 - 【对齐旧tr: stepAppendFun.assignButton】 */
/** 初始状态：event为undefined，不显示任何子选项，用户选择后才显示 */
const assignButtonList = ref<AppendButton[]>(
  props.appendFunConfig?.assignButton ?? [
    {
      button: undefined,
      event: undefined, // 【修改】初始为undefined，不默认选"通知"
      target: undefined,
      userList: [],
      value: '',
      flowName: '',
      value2: '',
      stepId: '',
      stepFormId: '',
      stepFormFieldId: '',
      formList: [],
      formFieldList: [],
      operator: '',
      valType: '',
      fixedValOne: '',
      fixedValTwo: '',
      cellValOne: '',
      cellValTwo: '',
      stepIdOne: '',
      formIdOne: '',
      formFieldIdOne: '',
      formOneList: [],
      formFieldOneList: [],
      stepIdTwo: '',
      formIdTwo: '',
      formFieldIdTwo: '',
      formTwoList: [],
      formFieldTwoList: []
    }
  ]
);

/** 业务被阅读时列表 - 【对齐旧tr: stepAppendFun.stepRead】 */
const stepReadList = ref<AppendButton[]>(
  props.appendFunConfig?.stepRead ?? [{ event: undefined, target: undefined, userList: [], value: '', flowName: '' }]
);

/** 业务到达时列表 - 【对齐旧tr: stepAppendFun.stepArrive】 */
const stepArriveList = ref<AppendButton[]>(
  props.appendFunConfig?.stepArrive ?? [{ event: undefined, target: undefined, userList: [], value: '', flowName: '' }]
);

/** 业务离开时列表 - 【对齐旧tr: stepAppendFun.stepOut】 */
const stepOutList = ref<AppendButton[]>(
  props.appendFunConfig?.stepOut ?? [{ event: undefined, target: undefined, userList: [], value: '', flowName: '' }]
);

/** 超时按钮列表 - 【对齐旧tr: stepAppendFun.stepTimeOut】 */
const stepTimeOutList = ref<TimeOutButton[]>(
  props.appendFunConfig?.stepTimeOut ?? [{ event: undefined, target: undefined, userList: [], value: '', flowName: '' }]
);

/** 业务首次提交意见时列表 - 【对齐旧tr: stepAppendFun.stepFirstSubmitOpinion】 */
const stepFirstSubmitOpinionList = ref<AppendButton[]>(
  props.appendFunConfig?.stepFirstSubmitOpinion ?? [
    { event: undefined, target: undefined, userList: [], value: '', flowName: '' }
  ]
);

// 用户选择相关状态
const currentUserType = ref('');
const currentUserIndex = ref(0);

// 常量 - 【对齐旧tr common/dict.js】

/** 事件选项（扁平结构）- 【对齐旧tr: stepAppendEvents，新增执行SQL和执行接口】 */
/** 注意：Naive UI的NSelect不支持children级联，改为扁平结构+独立目标选择 */
const stepAppendEvents = [
  { value: 'sendMsg', label: '通知' },
  { value: 'copyTo', label: '抄送' },
  { value: 'startFlow', label: '启动业务' },
  { value: 'executeSql', label: '执行SQL' },
  { value: 'executeInterface', label: '执行接口' }
];

/** 通知/抄送的目标选项 - 【对齐旧tr: stepAppendEvents[0].children】 */
const notifyTargetOptions = [
  { value: 'stepUser', label: '指定步骤经办人' },
  { value: 'assignUser', label: '指定用户' }
];

/** 指定按钮事件选项 - 【对齐旧tr: stepAssignBtnAppendEvents，多三个数据存储选项】 */
const stepAssignBtnAppendEvents = computed(() => [
  ...stepAppendEvents,
  { value: 'dataStorage_cell', label: '数据存储_单元格' },
  { value: 'dataStorage_column', label: '数据存储_列' },
  { value: 'dataStorage_sheet', label: '数据存储_sheet' }
]);

/** 超时事件选项 - 【对齐旧tr: stepTimeOutAppendEvents，不含通知】 */
const stepTimeOutAppendEvents = computed(() => stepAppendEvents.filter(e => e.value !== 'sendMsg'));

/** 运算符选项 - 【对齐旧tr: operators】 */
const operators = [
  { value: '==', label: '等于' },
  { value: '!=', label: '不等于' },
  { value: '>', label: '大于' },
  { value: '<', label: '小于' },
  { value: '>=', label: '大于等于' },
  { value: '<=', label: '小于等于' },
  { value: 'LIKE', label: '包含' },
  { value: 'NOT LIKE', label: '不包含' },
  { value: 'IS_NULL', label: '为空' },
  { value: 'IS_NOT_NULL', label: '不为空' },
  { value: 'BETWEEN', label: '介于' }
];

/** 数据存储值类型选项 - 【对齐旧tr: dataStorageValueTypes】 */
const dataStorageValueTypes = [
  { value: 'fixedVal', label: '固定值' },
  { value: 'cellVal', label: '单元格值' },
  { value: 'formComponent', label: '表单组件值' }
];

/** 目标选项 - 通知/抄送时使用notifyTargetOptions - 【对齐旧tr: stepAppendEvents[0].children】 */
const targetOptions = notifyTargetOptions;

/** 新建业务实例份数选项 */
const exampleOptions = [
  { value: '1', label: ' 仅新建一份' },
  { value: '2', label: ' 按当前业务指定步骤经办人数副本份数 ' },
  { value: '3', label: '按被新建业务第一步骤经办人数副本，挨个自动新建 ' }
];

/** 关联类型选项 */
const relationTypeOptions = [
  { value: '1', label: ' 书签' },
  { value: '2', label: ' 按钮' }
];

/** 样式选项 */
const styleOptions = [
  { value: '1', label: ' 样式1' },
  { value: '2', label: ' 样式2' }
];

/** 位置选项 */
const positionOptions = [
  { value: '1', label: ' 左' },
  { value: '2', label: ' 右' }
];

// 计算属性

/** 按钮选项 */
const buttonOptions = computed(() => {
  if (props.stepAppendFunDefineList && props.stepAppendFunDefineList.length > 0) {
    return props.stepAppendFunDefineList;
  }
  return [
    { value: 'hostSubmit', label: '主办人提交' },
    { value: 'hostSave', label: '主办人保存' },
    { value: 'agentSubmit', label: '经办人提交' },
    { value: 'agentSave', label: '经办人保存' },
    { value: 'reject', label: '驳回' },
    { value: 'back', label: '退回' }
  ];
});

/** 公开步骤列表 */
const publicAttStepList = computed(() => {
  const raw: any[] =
    props.publicAttStepList && props.publicAttStepList.length > 0
      ? props.publicAttStepList
      : props.steps.map(s => ({ key: s.key, label: s.label }));
  //
  // 【修复：步骤下拉不管选哪个都显示"结束"】
  // NSelect 取值字段是 valueField（默认 'value'），而步骤数据只有 { key, label }。
  // 缺少 value ⇒ 每个选项的 value 都是 undefined，
  // naive-ui 内部用 `valOptMap.set(option[valueField], option)` 建索引，
  // 全部落到同一个 undefined 键上、后遍历的覆盖先遍历的，
  // 于是回显永远是列表最后一项（步骤列表最后一个就是"结束"）。
  // 这里统一补 value = key（同时保留 key，兼容其它按 key 判断的逻辑）。
  //
  return raw.map((it: any) => ({ ...it, value: it.value ?? it.key }));
});

// 方法

/** 过滤选项 */
function filterOption(input: string, option: any) {
  return option.label.toLowerCase().includes(input.toLowerCase());
}

/** 更新配置 */
function updateConfig() {
  emit('update:appendFunConfig', {
    assignButton: assignButtonList.value,
    stepRead: stepReadList.value,
    stepArrive: stepArriveList.value,
    stepOut: stepOutList.value,
    stepTimeOut: stepTimeOutList.value,
    stepFirstSubmitOpinion: stepFirstSubmitOpinionList.value
  });
}

/** 20261130-chenweihua：SQL / 接口录入值回写并同步配置 */
function updateAppendFunField(item: AppendButton | TimeOutButton, field: string, value: string) {
  (item as unknown as Record<string, string>)[field] = value;
  updateConfig();
}

/**
 * 设置事件后清空相关字段 - 【对齐旧tr: setStepAssignBtnAppendEventsValue】
 * @param type 类型
 * @param event 事件
 * @param index 索引
 */
function setStepAssignBtnAppendEventsValue(type: string, event: string, index: number) {
  const list = getListByType(type);
  if (!list) return;

  const item = list[index];
  if (!item) return;

  if (event === 'sendMsg' || event === 'copyTo') {
    item.target = 'stepUser';
  } else if (event.includes('dataStorage')) {
    // 数据存储事件清空相关字段
    item.target = '';
    item.value2 = '';
    item.stepId = '';
    item.stepFormId = '';
    item.stepFormFieldId = '';
    item.formList = [];
    item.formFieldList = [];
    item.operator = '';
    item.valType = '';
    item.fixedValOne = '';
    item.fixedValTwo = '';
    item.cellValOne = '';
    item.cellValTwo = '';
    item.stepIdOne = '';
    item.formIdOne = '';
    item.formFieldIdOne = '';
    item.formOneList = [];
    item.formFieldOneList = [];
    item.stepIdTwo = '';
    item.formIdTwo = '';
    item.formFieldIdTwo = '';
    item.formTwoList = [];
    item.formFieldTwoList = [];
  } else {
    item.target = '';
  }

  item.userList = [];
  item.value = '';
  item.flowName = '';
  updateConfig();
}

/**
 * 更新目标后清空相关字段 - 【对齐旧tr: updateTargetValue】
 * @param type 类型
 * @param index 索引
 */
function updateTargetValue(type: string, index: number) {
  const list = getListByType(type);
  if (!list) return;

  const item = list[index];
  if (!item) return;

  item.userList = [];
  item.value = '';
  item.flowName = '';
  updateConfig();
}

/**
 * 切换步骤时更新表单列表 - 【对齐旧tr: changeStepAppendFunStep】
 * @param type 类型
 * @param stepId 步骤ID
 * @param index 索引
 * @param level 级别(1:条件步骤, 2:值1步骤, 3:值2步骤)
 */
async function changeStepAppendFunStep(type: string, stepId: string, index: number, level: number) {
  const list = getListByType(type);
  if (!list) return;

  const item = list[index];
  if (!item) return;

  // 先用父组件 stepDefaultFormList；空时退回内置兜底
  let defaultFormObj: any[] | undefined = props.stepDefaultFormList?.[stepId];
  if (!defaultFormObj || defaultFormObj.length === 0) {
    const all = await _builtinGetStepForms(stepId);
    defaultFormObj = all.map(f => ({ key: f.key, label: f.label }));
  }

  if (defaultFormObj !== undefined && defaultFormObj.length > 0) {
    // 【修复下拉回显 Bug】这里剥离 fields 后直接作为 NSelect 的 :options（模板
    // item.formList / formOneList / formTwoList）。表单数据源只有 { key, label }，
    // 缺 value ⇒ 所有选项取值都是 undefined、naive-ui 的 valOptMap 互相覆盖，
    // 表现为"选哪项都回显成最后一项"。统一补 value = key（保留 key 兼容既有按 key 的逻辑）。
    const defaultFormList = JSON.parse(JSON.stringify(defaultFormObj)).map((form: any) => {
      const { fields, ...rest } = form;
      return { ...rest, value: rest.value ?? rest.key };
    });

    if (level === 1) {
      item.formList = defaultFormList;
    } else if (level === 2) {
      item.formOneList = defaultFormList;
    } else if (level === 3) {
      item.formTwoList = defaultFormList;
    }
  }
  updateConfig();
}

/**
 * 切换表单时更新字段列表 - 【对齐旧tr: changeStepAppendFunForm】
 * @param type 类型
 * @param stepId 步骤ID
 * @param formId 表单ID
 * @param index 索引
 * @param level 级别
 */
async function changeStepAppendFunForm(type: string, stepId: string, formId: string, index: number, level: number) {
  const list = getListByType(type);
  if (!list) return;

  const item = list[index];
  if (!item) return;

  // 先从父组件缓存取，兜底回内置
  const cached = props.stepDefaultFormList?.[stepId];
  let formItem: any = cached?.find((f: any) => f.key === formId);

  if (!formItem || !formItem.fields) {
    const fetched = await _builtinGetFields(stepId, formId);
    formItem = { key: formId, fields: fetched };
  }

  if (formItem && formItem.fields) {
    // 【修复下拉回显 Bug】字段列表同样直接喂给 NSelect（item.formFieldList 等），
    // 缺 value 会让所有选项取值都是 undefined ⇒ 回显恒为最后一项。补 value = key。
    const tempFields = formItem.fields.map((f: any) => ({
      key: f.key,
      value: f.value ?? f.key,
      label: f.label
    }));
    if (level === 1) {
      item.formFieldList = tempFields;
    } else if (level === 2) {
      item.formFieldOneList = tempFields;
    } else if (level === 3) {
      item.formFieldTwoList = tempFields;
    }
  }
  updateConfig();
}

/**
 * 复制条目 - 【对齐旧tr: copyStepAppendFun】
 * @param type 类型
 * @param index 索引
 */
function copyStepAppendFun(type: string, index: number) {
  const list = getListByType(type);
  if (!list) return;

  let newItem: any = {};

  if (type === 'assignButton') {
    newItem = {
      button: undefined,
      event: 'sendMsg',
      target: 'stepUser',
      userList: [],
      value: '',
      flowName: '',
      example: '1',
      addStepId: '',
      startLabel: false,
      relationStep: '',
      relationType: '',
      styleType: '1',
      position: '1',
      copywriting: '',
      isFold: false,
      isFlowBack: false,
      showType: '1',
      showPosition: '1',
      value2: '',
      stepId: '',
      stepFormId: '',
      stepFormFieldId: '',
      formList: [],
      formFieldList: [],
      operator: '',
      valType: '',
      fixedValOne: '',
      fixedValTwo: '',
      cellValOne: '',
      cellValTwo: '',
      stepIdOne: '',
      formIdOne: '',
      formFieldIdOne: '',
      formOneList: [],
      formFieldOneList: [],
      stepIdTwo: '',
      formIdTwo: '',
      formFieldIdTwo: '',
      formTwoList: [],
      formFieldTwoList: []
    };
  } else if (type === 'stepRead' || type === 'stepArrive' || type === 'stepOut' || type === 'stepFirstSubmitOpinion') {
    newItem = {
      event: 'sendMsg',
      target: 'stepUser',
      userList: [],
      value: '',
      flowName: '',
      example: '1',
      addStepId: '',
      startLabel: false,
      relationStep: '',
      relationType: '',
      styleType: '1',
      position: '1',
      copywriting: '',
      isFold: false,
      isFlowBack: false,
      showType: '1',
      showPosition: '1'
    };
  } else if (type === 'stepTimeOut') {
    newItem = {
      event: 'copyTo',
      target: 'stepUser',
      userList: [],
      value: '',
      flowName: '',
      example: '1',
      addStepId: '',
      startLabel: false,
      relationStep: '',
      relationType: '',
      styleType: '1',
      position: '1',
      copywriting: '',
      isFold: false,
      isFlowBack: false,
      showType: '1',
      showPosition: '1'
    };
  }

  list.push(newItem);
  updateConfig();
}

/**
 * 删除条目 - 【对齐旧tr: deleteStepAppendFun】
 * @param type 类型
 * @param index 索引
 */
function deleteStepAppendFun(type: string, index: number) {
  const list = getListByType(type);
  if (!list || list.length <= 1) return;

  list.splice(index, 1);
  updateConfig();
}

/**
 * 获取Excel名称 - 【对齐旧tr: getAppendEventDataStorageExcelName】
 * 简化实现：可以在实际使用时通过API获取
 */
function getAppendEventDataStorageExcelName(event: any, value: string | undefined, type: string, index: number, valIdx: string) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
  // 简化实现，实际使用时可通过API获取Excel名称
}

/**
 * 获取单元格值 - 【对齐旧tr: getExcelOneCellVal】
 * 简化实现
 */
function getExcelOneCellVal(cellRef: string | undefined) {
  message.info('验证表达式功能开发中');
}

/**
 * 根据类型获取列表
 */
function getListByType(type: string): any[] | null {
  switch (type) {
    case 'assignButton':
      return assignButtonList.value;
    case 'stepRead':
      return stepReadList.value;
    case 'stepArrive':
      return stepArriveList.value;
    case 'stepOut':
      return stepOutList.value;
    case 'stepTimeOut':
      return stepTimeOutList.value;
    case 'stepFirstSubmitOpinion':
      return stepFirstSubmitOpinionList.value;
    default:
      return null;
  }
}

/** 添加指定按钮 */
function addAssignButton() {
  assignButtonList.value.push({
    button: undefined,
    event: 'sendMsg',
    target: 'stepUser',
    userList: [],
    value: ''
  });
  updateConfig();
}

/** 删除指定按钮 */
function removeAssignButton(index: number) {
  if (assignButtonList.value.length > 1) {
    assignButtonList.value.splice(index, 1);
    updateConfig();
  }
}

/** 复制指定按钮 */
function copyAssignButton(index: number) {
  copyStepAppendFun('assignButton', index);
}

/** 添加业务被阅读时 */
function addStepRead() {
  stepReadList.value.push({ event: 'sendMsg', target: 'stepUser', userList: [], value: '' });
  updateConfig();
}

/** 删除业务被阅读时 */
function removeStepRead(index: number) {
  if (stepReadList.value.length > 1) {
    stepReadList.value.splice(index, 1);
    updateConfig();
  }
}

/** 复制业务被阅读时 */
function copyStepRead(index: number) {
  copyStepAppendFun('stepRead', index);
}

/** 添加业务到达时 */
function addStepArrive() {
  stepArriveList.value.push({ event: 'sendMsg', target: 'stepUser', userList: [], value: '' });
  updateConfig();
}

/** 删除业务到达时 */
function removeStepArrive(index: number) {
  if (stepArriveList.value.length > 1) {
    stepArriveList.value.splice(index, 1);
    updateConfig();
  }
}

/** 复制业务到达时 */
function copyStepArrive(index: number) {
  copyStepAppendFun('stepArrive', index);
}

/** 添加业务离开时 */
function addStepOut() {
  stepOutList.value.push({ event: 'sendMsg', target: 'stepUser', userList: [], value: '' });
  updateConfig();
}

/** 删除业务离开时 */
function removeStepOut(index: number) {
  if (stepOutList.value.length > 1) {
    stepOutList.value.splice(index, 1);
    updateConfig();
  }
}

/** 复制业务离开时 */
function copyStepOut(index: number) {
  copyStepAppendFun('stepOut', index);
}

/** 添加超时操作 */
function addTimeOut() {
  stepTimeOutList.value.push({ event: 'copyTo', target: 'stepUser', userList: [], value: '' });
  updateConfig();
}

/** 删除超时操作 */
function removeTimeOut(index: number) {
  if (stepTimeOutList.value.length > 1) {
    stepTimeOutList.value.splice(index, 1);
    updateConfig();
  }
}

/** 复制超时操作 */
function copyTimeOut(index: number) {
  copyStepAppendFun('stepTimeOut', index);
}

/** 添加业务首次提交意见时 */
function addStepFirstSubmitOpinion() {
  stepFirstSubmitOpinionList.value.push({ event: 'sendMsg', target: 'stepUser', userList: [], value: '' });
  updateConfig();
}

/** 删除业务首次提交意见时 */
function removeStepFirstSubmitOpinion(index: number) {
  if (stepFirstSubmitOpinionList.value.length > 1) {
    stepFirstSubmitOpinionList.value.splice(index, 1);
    updateConfig();
  }
}

/** 复制业务首次提交意见时 */
function copyStepFirstSubmitOpinion(index: number) {
  copyStepAppendFun('stepFirstSubmitOpinion', index);
}

/** 选择指定用户 */
function selectAssignUser(type: string, index: number) {
  currentUserType.value = type;
  currentUserIndex.value = index;
  userSelectorRef.value?.show();
}

/** 用户选择确认 */
function handleUserConfirm(users: any[]) {
  const userNames = users.map(u => u.name || u.userName || u.nickName).join('、');
  const userIds = users.map(u => u.userId || u.id).join(',');

  if (currentUserType.value === 'assignButton-assignUser') {
    assignButtonList.value[currentUserIndex.value].value = userNames;
    assignButtonList.value[currentUserIndex.value].userList = users;
  } else if (currentUserType.value === 'stepRead-assignUser') {
    stepReadList.value[currentUserIndex.value].value = userNames;
    stepReadList.value[currentUserIndex.value].userList = users;
  } else if (currentUserType.value === 'stepArrive-assignUser') {
    stepArriveList.value[currentUserIndex.value].value = userNames;
    stepArriveList.value[currentUserIndex.value].userList = users;
  } else if (currentUserType.value === 'stepOut-assignUser') {
    stepOutList.value[currentUserIndex.value].value = userNames;
    stepOutList.value[currentUserIndex.value].userList = users;
  } else if (currentUserType.value === 'stepTimeOut-assignUser') {
    stepTimeOutList.value[currentUserIndex.value].value = userNames;
    stepTimeOutList.value[currentUserIndex.value].userList = users;
  } else if (currentUserType.value === 'stepFirstSubmitOpinion-assignUser') {
    stepFirstSubmitOpinionList.value[currentUserIndex.value].value = userNames;
    stepFirstSubmitOpinionList.value[currentUserIndex.value].userList = users;
  }
  updateConfig();
}

/** 选择启动业务 */
function selectStartFlow(type: string, index: number) {
  startProcessSetRef.value?.add('', '', [], [], `${type}#${index}`, 'stepAppendFun');
}

/** 启动流程确认回调 */
function handleStartFlowConfirm(result: any) {
  const [type, indexStr] = result.resultType.split('#');
  const index = Number.parseInt(indexStr);

  if (type === 'assignButton') {
    assignButtonList.value[index].value = result.processId;
    assignButtonList.value[index].flowName = result.processName;
    assignButtonList.value[index].flowParams = result.processParams;
  } else if (type === 'stepRead') {
    stepReadList.value[index].value = result.processId;
    stepReadList.value[index].flowName = result.processName;
    stepReadList.value[index].flowParams = result.processParams;
  } else if (type === 'stepArrive') {
    stepArriveList.value[index].value = result.processId;
    stepArriveList.value[index].flowName = result.processName;
    stepArriveList.value[index].flowParams = result.processParams;
  } else if (type === 'stepOut') {
    stepOutList.value[index].value = result.processId;
    stepOutList.value[index].flowName = result.processName;
    stepOutList.value[index].flowParams = result.processParams;
  } else if (type === 'stepTimeOut') {
    stepTimeOutList.value[index].value = result.processId;
    stepTimeOutList.value[index].flowName = result.processName;
    stepTimeOutList.value[index].flowParams = result.processParams;
  } else if (type === 'stepFirstSubmitOpinion') {
    stepFirstSubmitOpinionList.value[index].value = result.processId;
    stepFirstSubmitOpinionList.value[index].flowName = result.processName;
    stepFirstSubmitOpinionList.value[index].flowParams = result.processParams;
  }
  updateConfig();
}

/** 设置启动关联标签 */
function setStartLabel(type: string, index: number) {
  if (type === 'assignButton') {
    assignButtonList.value[index].startLabel = !assignButtonList.value[index].startLabel;
  } else if (type === 'stepRead') {
    stepReadList.value[index].startLabel = !stepReadList.value[index].startLabel;
  } else if (type === 'stepArrive') {
    stepArriveList.value[index].startLabel = !stepArriveList.value[index].startLabel;
  } else if (type === 'stepOut') {
    stepOutList.value[index].startLabel = !stepOutList.value[index].startLabel;
  } else if (type === 'stepTimeOut') {
    stepTimeOutList.value[index].startLabel = !stepTimeOutList.value[index].startLabel;
  } else if (type === 'stepFirstSubmitOpinion') {
    stepFirstSubmitOpinionList.value[index].startLabel = !stepFirstSubmitOpinionList.value[index].startLabel;
  }
  updateConfig();
}

/** 设置被启动业务是否显示标签 */
function setFlowBack(type: string, index: number) {
  if (type === 'assignButton') {
    assignButtonList.value[index].isFlowBack = !assignButtonList.value[index].isFlowBack;
  } else if (type === 'stepRead') {
    stepReadList.value[index].isFlowBack = !stepReadList.value[index].isFlowBack;
  } else if (type === 'stepArrive') {
    stepArriveList.value[index].isFlowBack = !stepArriveList.value[index].isFlowBack;
  } else if (type === 'stepOut') {
    stepOutList.value[index].isFlowBack = !stepOutList.value[index].isFlowBack;
  } else if (type === 'stepTimeOut') {
    stepTimeOutList.value[index].isFlowBack = !stepTimeOutList.value[index].isFlowBack;
  } else if (type === 'stepFirstSubmitOpinion') {
    stepFirstSubmitOpinionList.value[index].isFlowBack = !stepFirstSubmitOpinionList.value[index].isFlowBack;
  }
  updateConfig();
}

/** 设置是否折叠 */
function setFold(type: string, index: number) {
  if (type === 'stepRead') {
    stepReadList.value[index].isFold = !stepReadList.value[index].isFold;
  } else if (type === 'stepArrive') {
    stepArriveList.value[index].isFold = !stepArriveList.value[index].isFold;
  } else if (type === 'stepOut') {
    stepOutList.value[index].isFold = !stepOutList.value[index].isFold;
  } else if (type === 'stepTimeOut') {
    stepTimeOutList.value[index].isFold = !stepTimeOutList.value[index].isFold;
  } else if (type === 'stepFirstSubmitOpinion') {
    stepFirstSubmitOpinionList.value[index].isFold = !stepFirstSubmitOpinionList.value[index].isFold;
  }
  updateConfig();
}

/**
 * 设置标签（兼容旧调用）
 * @param index 索引
 * @param type 类型
 */
function setStepAppendFunLabel(index: number, type: string) {
  setStartLabel(type, index);
}

/**
 * 设置回退（兼容旧调用）
 * @param index 索引
 * @param type 类型
 */
function setStartFlow(index: number, type: string) {
  setFlowBack(type, index);
}

/** 检查是否是数据存储事件 */
function isDataStorageEvent(event: string | undefined): boolean {
  return Boolean(event) && (event === 'dataStorage_cell' || event === 'dataStorage_column' || event === 'dataStorage_sheet');
}

// 监听props变化 - 【修改】event和target初始为undefined，不默认选中任何选项
watch(
  () => props.appendFunConfig,
  newVal => {
    if (newVal) {
      assignButtonList.value = newVal.assignButton ?? [
        {
          button: undefined,
          event: undefined, // 不默认选中
          target: undefined,
          userList: [],
          value: '',
          flowName: '',
          value2: '',
          stepId: '',
          stepFormId: '',
          stepFormFieldId: '',
          formList: [],
          formFieldList: [],
          operator: '',
          valType: '',
          fixedValOne: '',
          fixedValTwo: '',
          cellValOne: '',
          cellValTwo: '',
          stepIdOne: '',
          formIdOne: '',
          formFieldIdOne: '',
          formOneList: [],
          formFieldOneList: [],
          stepIdTwo: '',
          formIdTwo: '',
          formFieldIdTwo: '',
          formTwoList: [],
          formFieldTwoList: []
        }
      ];
      stepReadList.value = newVal.stepRead ?? [
        { event: undefined, target: undefined, userList: [], value: '', flowName: '' }
      ];
      stepArriveList.value = newVal.stepArrive ?? [
        { event: undefined, target: undefined, userList: [], value: '', flowName: '' }
      ];
      stepOutList.value = newVal.stepOut ?? [
        { event: undefined, target: undefined, userList: [], value: '', flowName: '' }
      ];
      stepTimeOutList.value = newVal.stepTimeOut ?? [
        { event: undefined, target: undefined, userList: [], value: '', flowName: '' }
      ];
      stepFirstSubmitOpinionList.value = newVal.stepFirstSubmitOpinion ?? [
        { event: undefined, target: undefined, userList: [], value: '', flowName: '' }
      ];
    }
  },
  { deep: true }
);
</script>

<template>
  <div class="step-append-fun-panel">
    <!-- 【对齐旧tr: stepAppendFun Tab】 -->
    <NForm layout="vertical">
      <!-- 指定按钮配置 - 【对齐旧tr: assignButton】 -->
      <NFormItem label="指定按钮:">
        <div
          v-for="(item, index) in assignButtonList"
          :key="index"
          style="display: flex; flex-wrap: wrap; align-items: center; margin-left: 20px; margin-top: 10px; gap: 5px"
        >
          <!-- 使用flex布局，一行排列，超出换行 - 【对齐旧tr】 -->
          <NSelect
            v-model:value="item.button"
            :options="buttonOptions"
            placeholder="选择按钮"
            style="width: 150px"
            clearable
            filterable
            :filter-option="filterOption"
          />
          <span>点击时</span>
          <NSelect
            v-model:value="item.event"
            :options="stepAssignBtnAppendEvents"
            placeholder="选择事件"
            style="width: 150px"
            clearable
            filterable
            :filter-option="filterOption"
            @update:value="(val: string) => setStepAssignBtnAppendEventsValue('assignButton', val, index)"
          />

          <AppendFunSqlApiEditor
            v-if="item.event === 'executeSql' || item.event === 'executeInterface'"
            :item="item"
            @change="(field: string, value: string) => updateAppendFunField(item, field, value)"
          />

          <!-- 通知/抄送 - 【对齐旧tr】 -->
          <!-- 只有选择"通知"或"抄送"时才显示目标选择 -->
          <div
            v-if="item.event === 'sendMsg' || item.event === 'copyTo'"
            style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px"
          >
            <NSelect
              v-model:value="item.target"
              :options="targetOptions"
              placeholder="选择目标"
              style="width: 150px"
              clearable
              filterable
              :filter-option="filterOption"
              @update:value="() => updateTargetValue('assignButton', index)"
            />
            <NSelect
              v-if="item.target === 'stepUser'"
              v-model:value="item.value"
              :options="publicAttStepList"
              placeholder="请选择步骤"
              style="width: 150px"
              clearable
              filterable
              :filter-option="filterOption"
            />
            <NInput
              v-else-if="item.target === 'assignUser'"
              v-model:value="item.value"
              placeholder="请选择用户"
              style="width: 500px; cursor: pointer"
              readonly
              @click="selectAssignUser('assignButton-assignUser', index)"
            >
              <template #suffix>
                <Icon icon="ph:user" aria-hidden="true" />
                <Icon
                  icon="ant-design:plus-circle-outlined"
                  aria-hidden="true"
                  @click.stop="selectAssignUser('assignButton-assignUser', index)"
                />
              </template>
            </NInput>
          </div>

          <!-- 启动业务 - 【对齐旧tr】 -->
          <div v-if="item.event === 'startFlow'" style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px">
            <NInput v-model:value="item.value" style="display: none" readonly></NInput>
            <NInput
              v-model:value="item.flowName"
              placeholder="选择启动业务"
              style="width: 250px; cursor: pointer"
              readonly
              @click="selectStartFlow('assignButton', index)"
            >
              <template #suffix>
                <Icon icon="ant-design:play-circle-outlined" aria-hidden="true" />
                <Icon
                  icon="ant-design:plus-circle-outlined"
                  aria-hidden="true"
                  @click.stop="selectStartFlow('assignButton', index)"
                />
              </template>
            </NInput>
            <NSelect
              v-model:value="item.example"
              placeholder="新建业务实例份数"
              :options="exampleOptions"
              clearable
              style="width: 400px"
            />
            <NSelect
              v-if="item.example === '2'"
              v-model:value="item.addStepId"
              :options="publicAttStepList"
              placeholder="请选择步骤"
              style="width: 150px"
              clearable
              filterable
              :filter-option="filterOption"
            />
            <!-- 启动关联标签 checkbox - 【对齐旧tr】 -->
            <NCheckbox :checked="item.startLabel" @update:checked="() => setStartLabel('assignButton', index)">
              启动关联标签
            </NCheckbox>
            <div v-if="item.startLabel" style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px">
              <NSelect
                v-model:value="item.relationStep"
                :options="publicAttStepList"
                placeholder="生效步骤"
                style="width: 150px"
                clearable
                filterable
                :filter-option="filterOption"
              />
              <NSelect
                v-model:value="item.relationType"
                :options="relationTypeOptions"
                placeholder="关联类型"
                style="width: 150px"
                clearable
                filterable
                :filter-option="filterOption"
              />
              <NInput
                v-if="item.relationType === '1'"
                v-model:value="item.copywriting"
                placeholder="输入文案"
                style="width: 120px"
              />
              <NSelect
                v-if="item.relationType === '1'"
                v-model:value="item.styleType"
                :options="styleOptions"
                placeholder="选择样式"
                style="width: 100px"
                clearable
                filterable
                :filter-option="filterOption"
              />
              <NSelect
                v-if="item.relationType === '1'"
                v-model:value="item.position"
                :options="positionOptions"
                placeholder="选择位置"
                style="width: 100px"
                clearable
                filterable
                :filter-option="filterOption"
              />
              <NInput
                v-if="item.relationType === '2'"
                v-model:value="item.copywriting"
                placeholder="按钮名称"
                style="width: 120px"
              />
              <NCheckbox :checked="item.isFlowBack" @update:checked="() => setFlowBack('assignButton', index)">
                被启动业务是否显示标签
              </NCheckbox>
              <div v-if="item.isFlowBack" style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px">
                <NSelect
                  v-model:value="item.showType"
                  :options="relationTypeOptions"
                  placeholder="显示类型"
                  style="width: 150px"
                  clearable
                  filterable
                  :filter-option="filterOption"
                />
                <NInput v-model:value="item.showName" placeholder="名称" style="width: 100px" />
                <NSelect
                  v-if="item.showType === '1'"
                  v-model:value="item.showPosition"
                  :options="positionOptions"
                  placeholder="选择位置"
                  style="width: 100px"
                  clearable
                  filterable
                  :filter-option="filterOption"
                />
              </div>
            </div>

            <!-- 复制/删除图标 - 【对齐旧tr】 -->
            <Icon
              icon="ant-design:plus-circle-outlined"
              theme="twoTone"
              style="cursor: pointer; font-size: 18px"
              aria-hidden="true"
              @click="copyStepAppendFun('assignButton', index)"
            />
            <Icon
              v-if="assignButtonList.length > 1"
              aria-hidden="true"
              icon="ant-design:minus-circle-outlined"
              theme="twoTone"
              style="cursor: pointer; font-size: 18px; color: #f56c6c"
              @click="deleteStepAppendFun('assignButton', index)"
            />
          </div>

          <!-- 数据存储UI - 【对齐旧tr: 当xxx时...从...存储到...】 -->
          <!-- 使用flex布局让内容在一行排列 -->
          <div
            v-if="isDataStorageEvent(item.event)"
            style="display: flex; flex-wrap: wrap; align-items: center; margin-left: 70px; margin-top: 10px; gap: 5px"
          >
            <span>当</span>
            <NSelect
              v-model:value="item.stepId"
              :options="stepOptions"
              placeholder="选择业务步骤"
              style="width: 100px"
              clearable
              filterable
              :filter-option="filterOption"
              :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
              @update:value="(val: string) => changeStepAppendFunStep('assignButton', val, index, 1)"
            />
            <span>的</span>
            <NSelect
              v-model:value="item.stepFormId"
              :options="item.formList || []"
              placeholder="选择表单"
              style="width: 120px"
              clearable
              filterable
              :filter-option="filterOption"
              :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
              @update:value="(val: string) => changeStepAppendFunForm('assignButton', item.stepId || '', val, index, 1)"
            />
            <span>的</span>
            <NSelect
              v-model:value="item.stepFormFieldId"
              :options="item.formFieldList || []"
              placeholder="选择组件"
              style="width: 100px"
              clearable
              filterable
              :filter-option="filterOption"
              :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
              @update:value="updateConfig"
            />
            <span>的值</span>
            <NSelect
              v-model:value="item.operator"
              :options="operators"
              placeholder="选择运算符"
              style="width: 100px"
              clearable
              filterable
              :filter-option="filterOption"
            />
            <NSelect
              v-model:value="item.valType"
              :options="dataStorageValueTypes"
              placeholder="选择值类型"
              style="width: 120px"
              clearable
              filterable
              :filter-option="filterOption"
            />

            <!-- 固定值 - 【对齐旧tr】 -->
            <template v-if="item.operator === 'BETWEEN'">值1：</template>
            <NInput
              v-if="item.valType === 'fixedVal'"
              v-model:value="item.fixedValOne"
              placeholder="输入固定值"
              style="width: 220px"
            />
            <NPopover v-if="item.valType === 'fixedVal'" trigger="hover">
              <template #trigger>
                <Icon
                  icon="ant-design:question-circle-outlined"
                  style="font-size: 14px; color: #08c; margin-left: 5px"
                  aria-hidden="true"
                />
              </template>
              <template #default>
                <div>
                  <p>日期格式：yyyy-MM-dd（2020-05-20）</p>
                  <p>日期时间格式(时)：yyyy-MM-dd HH（2020-05-20 14）</p>
                  <p>日期时间格式(时分)：yyyy-MM-dd HH:mm（2020-05-20 14:05）</p>
                  <p>日期时间格式(时分秒)：yyyy-MM-dd HH:mm:ss（2020-05-20 14:05:25）</p>
                </div>
              </template>
            </NPopover>

            <!-- 单元格值 - 【对齐旧tr】 -->
            <NInput
              v-if="item.valType === 'cellVal'"
              v-model:value="item.cellValOne"
              placeholder="表格ID+sheet名称+单元格"
              style="width: 220px"
              @keyup="
                (e: any) => getAppendEventDataStorageExcelName(e, item.cellValOne, 'assignButton', index, 'cellValOne')
              "
            />
            <NTooltip v-if="item.valType === 'cellVal'">
              <template #trigger>
                <Icon
                  icon="ant-design:check-circle-outlined"
                  style="margin-left: 5px; cursor: pointer; color: #08c"
                  aria-hidden="true"
                  @click="getExcelOneCellVal(item.cellValOne)"
                />
              </template>
              验证表达式是否正确
            </NTooltip>

            <!-- 表单组件值 - 【对齐旧tr】 -->
            <NSelect
              v-if="item.valType === 'formComponent'"
              v-model:value="item.stepIdOne"
              :options="stepOptions"
              placeholder="选择步骤"
              style="width: 120px"
              clearable
              filterable
              :filter-option="filterOption"
              :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
              @update:value="(val: string) => changeStepAppendFunStep('assignButton', val, index, 2)"
            />
            <NSelect
              v-if="item.valType === 'formComponent'"
              v-model:value="item.formIdOne"
              :options="item.formOneList || []"
              placeholder="选择表单"
              style="width: 120px"
              clearable
              filterable
              :filter-option="filterOption"
              :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
              @update:value="(val: string) => changeStepAppendFunForm('assignButton', item.stepId || '', val, index, 2)"
            />
            <NSelect
              v-if="item.valType === 'formComponent'"
              v-model:value="item.formFieldIdOne"
              :options="item.formFieldOneList || []"
              placeholder="选择组件"
              style="width: 100px"
              clearable
              filterable
              :filter-option="filterOption"
              :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
              @update:value="updateConfig"
            />

            <!-- BETWEEN 第二个值 - 【对齐旧tr】 -->
            <template v-if="item.operator === 'BETWEEN'">
              与 值2：
              <NInput
                v-if="item.valType === 'fixedVal'"
                v-model:value="item.fixedValTwo"
                placeholder="输入固定值"
                style="width: 220px; margin-top: 5px"
              />
              <NPopover v-if="item.valType === 'fixedVal'" trigger="hover">
                <template #trigger>
                  <Icon
                    icon="ant-design:question-circle-outlined"
                    style="font-size: 14px; color: #08c; margin-left: 5px"
                    aria-hidden="true"
                  />
                </template>
                <template #default>
                  <div>
                    <p>日期格式：yyyy-MM-dd（2020-05-20）</p>
                    <p>日期时间格式(时)：yyyy-MM-dd HH（2020-05-20 14）</p>
                    <p>日期时间格式(时分)：yyyy-MM-dd HH:mm（2020-05-20 14:05）</p>
                    <p>日期时间格式(时分秒)：yyyy-MM-dd HH:mm:ss（2020-05-20 14:05:25）</p>
                  </div>
                </template>
              </NPopover>
              <NInput
                v-if="item.valType === 'cellVal'"
                v-model:value="item.cellValTwo"
                placeholder="表格ID+sheet名称+单元格"
                style="width: 220px; margin-top: 5px"
                @keyup="
                  (e: any) =>
                    getAppendEventDataStorageExcelName(e, item.cellValTwo, 'assignButton', index, 'cellValTwo')
                "
              />
              <NTooltip v-if="item.valType === 'cellVal'">
                <template #trigger>
                  <Icon
                    icon="ant-design:check-circle-outlined"
                    style="margin-left: 5px; cursor: pointer; color: #08c"
                    aria-hidden="true"
                    @click="getExcelOneCellVal(item.cellValTwo)"
                  />
                </template>
                验证表达式是否正确
              </NTooltip>
              <NSelect
                v-if="item.valType === 'formComponent'"
                v-model:value="item.stepIdTwo"
                :options="stepOptions"
                placeholder="选择步骤"
                style="width: 120px; margin-top: 3px"
                clearable
                filterable
                :filter-option="filterOption"
                :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
                @update:value="(val: string) => changeStepAppendFunStep('assignButton', val, index, 3)"
              />
              <NSelect
                v-if="item.valType === 'formComponent'"
                v-model:value="item.formIdTwo"
                :options="item.formTwoList || []"
                placeholder="选择表单"
                style="width: 120px"
                clearable
                filterable
                :filter-option="filterOption"
                :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
                @update:value="
                  (val: string) => changeStepAppendFunForm('assignButton', item.stepId || '', val, index, 3)
                "
              />
              <NSelect
                v-if="item.valType === 'formComponent'"
                v-model:value="item.formFieldIdTwo"
                :options="item.formFieldTwoList || []"
                placeholder="选择组件"
                style="width: 100px"
                clearable
                filterable
                :filter-option="filterOption"
                :dropdown-style="{ minWidth: '180px', overflow: 'auto' }"
                @update:value="updateConfig"
              />
              之间时，
            </template>
            <template v-if="item.operator !== 'BETWEEN'">&nbsp;时，</template>
          </div>

          <!-- 存储行 - 【对齐旧tr】 -->
          <div v-if="isDataStorageEvent(item.event)" style="margin-left: 70px; margin-top: 10px">
            从
            <NInput
              v-model:value="item.value"
              placeholder="表格ID+sheet名称+单元格/列名"
              style="width: 300px"
              @keyup="(e: any) => getAppendEventDataStorageExcelName(e, item.value, 'assignButton', index, 'value')"
            />
            存储到
            <NInput
              v-model:value="item.value2"
              placeholder="表格ID+sheet名称+单元格/列名"
              style="width: 300px"
              @keyup="(e: any) => getAppendEventDataStorageExcelName(e, item.value2, 'assignButton', index, 'value2')"
            />
            <NPopover trigger="hover">
              <template #trigger>
                <Icon
                  icon="ant-design:question-circle-outlined"
                  style="font-size: 14px; color: #08c; margin-left: 5px"
                  aria-hidden="true"
                />
              </template>
              <template #default>
                <div>
                  <p v-if="item.event === 'dataStorage_cell'">
                    复制指定单元格示例：考勤统计表.xlsx.F000020!软件部员工考勤!C2 ==> 统计表.xlsx.F000021!考勤汇总!A5
                  </p>
                  <p v-if="item.event === 'dataStorage_cell'">格式：[文件名].[文件ID]![sheet]![指定单元格]</p>
                  <p v-if="item.event === 'dataStorage_column'">
                    复制指定列示例：考勤统计表.xlsx.F000020!软件部员工考勤!C ==> 统计表.xlsx.F000021!考勤汇总!A
                  </p>
                  <p v-if="item.event === 'dataStorage_column'">格式：[文件名].[文件ID]![sheet]![指定列]</p>
                  <p v-if="item.event === 'dataStorage_sheet'">
                    复制指定sheet示例：考勤统计表.xlsx.F000020!软件部员工考勤 ==> 统计表.xlsx.F000021!考勤汇总
                  </p>
                  <p v-if="item.event === 'dataStorage_sheet'">格式：[文件名].[文件ID]![sheet]</p>
                  <p>备注：写入表格ID加!，系统自动获取表格ID对应的表格名称</p>
                </div>
              </template>
            </NPopover>
          </div>
        </div>
      </NFormItem>

      <!-- 业务被阅读时 - 【对齐旧tr: stepRead】 -->
      <NFormItem label="业务被阅读时:">
        <div style="width: 100%">
          <template v-for="(item, index) in stepReadList" :key="index + 'i'">
            <div
              style="display: flex; flex-wrap: wrap; align-items: center; margin-left: 20px; margin-top: 10px; gap: 5px"
            >
              <!-- 使用flex布局 - 【对齐旧tr】 -->
              <NSelect
                v-model:value="item.event"
                :options="stepAppendEvents"
                placeholder="选择事件"
                style="width: 150px"
                clearable
                filterable
                :filter-option="filterOption"
                @update:value="(val: string) => setStepAssignBtnAppendEventsValue('stepRead', val, index)"
              />

              <AppendFunSqlApiEditor
                v-if="item.event === 'executeSql' || item.event === 'executeInterface'"
                :item="item"
                @change="(field: string, value: string) => updateAppendFunField(item, field, value)"
              />

              <template v-if="item.event === 'sendMsg' || item.event === 'copyTo'">
                <NSelect
                  v-model:value="item.target"
                  :options="targetOptions"
                  placeholder="选择目标"
                  style="width: 150px"
                />
                <template v-if="item.target === 'stepUser'">
                  <NSelect
                    v-model:value="item.value"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <template v-else-if="item.target === 'assignUser'">
                  <NInput
                    v-model:value="item.value"
                    placeholder="请选择用户"
                    style="width: 500px; cursor: pointer"
                    readonly
                    @click="selectAssignUser('stepRead-assignUser', index)"
                  >
                    <template #suffix>
                      <Icon icon="ph:user" aria-hidden="true" />
                      <Icon
                        icon="ant-design:plus-circle-outlined"
                        aria-hidden="true"
                        @click.stop="selectAssignUser('stepRead-assignUser', index)"
                      />
                    </template>
                  </NInput>
                </template>
              </template>

              <template v-if="item.event === 'startFlow'">
                <NInput v-model:value="item.value" style="display: none" readonly></NInput>
                <NInput
                  v-model:value="item.flowName"
                  placeholder="选择启动业务"
                  style="width: 250px; cursor: pointer"
                  readonly
                  @click="selectStartFlow('stepRead', index)"
                >
                  <template #suffix>
                    <Icon icon="ant-design:play-circle-outlined" aria-hidden="true" />
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      aria-hidden="true"
                      @click.stop="selectStartFlow('stepRead', index)"
                    />
                  </template>
                </NInput>
                <NSelect
                  v-model:value="item.example"
                  placeholder="新建业务实例份数"
                  :options="exampleOptions"
                  clearable
                  style="width: 400px"
                />
                <template v-if="item.example === '2'">
                  <NSelect
                    v-model:value="item.addStepId"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <NCheckbox
                  :checked="item.startLabel"
                  style="margin-top: 5px"
                  @update:checked="() => setStartLabel('stepRead', index)"
                >
                  启动关联标签
                </NCheckbox>
                <template v-if="item.startLabel">
                  <NSelect
                    v-model:value="item.relationStep"
                    :options="publicAttStepList"
                    placeholder="生效步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <NSelect
                    v-model:value="item.relationType"
                    :options="relationTypeOptions"
                    placeholder="关联类型"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <template v-if="item.relationType === '1'">
                    <NInput v-model:value="item.copywriting" placeholder="输入文案" style="width: 120px" />
                    <NSelect
                      v-model:value="item.styleType"
                      :options="styleOptions"
                      placeholder="选择样式"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NSelect
                      v-model:value="item.position"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                  <template v-if="item.relationType === '2'">
                    <NInput v-model:value="item.copywriting" placeholder="按钮名称" style="width: 120px" />
                    <NCheckbox
                      :checked="item.isFold"
                      style="margin-top: 5px"
                      @update:checked="() => setFold('stepRead', index)"
                    >
                      是否折叠
                    </NCheckbox>
                  </template>
                  <NCheckbox
                    :checked="item.isFlowBack"
                    style="margin-top: 5px"
                    @update:checked="() => setFlowBack('stepRead', index)"
                  >
                    被启动业务是否显示标签
                  </NCheckbox>
                  <template v-if="item.isFlowBack">
                    <NSelect
                      v-model:value="item.showType"
                      :options="relationTypeOptions"
                      placeholder="显示类型"
                      style="width: 150px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NInput v-model:value="item.showName" placeholder="名称" style="width: 100px" />
                    <NSelect
                      v-if="item.showType === '1'"
                      v-model:value="item.showPosition"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                </template>
              </template>

              <Icon
                icon="ant-design:plus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px"
                aria-hidden="true"
                @click="copyStepAppendFun('stepRead', index)"
              />
              <Icon
                v-if="stepReadList.length > 1"
                aria-hidden="true"
                icon="ant-design:minus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px; color: #f56c6c"
                @click="deleteStepAppendFun('stepRead', index)"
              />
            </div>
          </template>
        </div>
      </NFormItem>

      <!-- 业务到达时 - 【对齐旧tr: stepArrive】 -->
      <NFormItem label="业务到达时:">
        <div style="width: 100%">
          <template v-for="(item, index) in stepArriveList" :key="index + 'j'">
            <div
              style="display: flex; flex-wrap: wrap; align-items: center; margin-left: 20px; margin-top: 10px; gap: 5px"
            >
              <!-- 使用flex布局 - 【对齐旧tr】 -->
              <NSelect
                v-model:value="item.event"
                :options="stepAppendEvents"
                placeholder="选择事件"
                style="width: 150px"
                clearable
                filterable
                :filter-option="filterOption"
                @update:value="(val: string) => setStepAssignBtnAppendEventsValue('stepArrive', val, index)"
              />

              <AppendFunSqlApiEditor
                v-if="item.event === 'executeSql' || item.event === 'executeInterface'"
                :item="item"
                @change="(field: string, value: string) => updateAppendFunField(item, field, value)"
              />

              <template v-if="item.event === 'sendMsg' || item.event === 'copyTo'">
                <NSelect
                  v-model:value="item.target"
                  :options="targetOptions"
                  placeholder="选择目标"
                  style="width: 150px"
                  clearable
                  filterable
                  :filter-option="filterOption"
                  @update:value="() => updateTargetValue('stepArrive', index)"
                />
                <template v-if="item.target === 'stepUser'">
                  <NSelect
                    v-model:value="item.value"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <template v-else-if="item.target === 'assignUser'">
                  <NInput
                    v-model:value="item.value"
                    placeholder="请选择用户"
                    style="width: 500px; cursor: pointer"
                    readonly
                    @click="selectAssignUser('stepArrive-assignUser', index)"
                  >
                    <template #suffix>
                      <Icon icon="ph:user" aria-hidden="true" />
                      <Icon
                        icon="ant-design:plus-circle-outlined"
                        aria-hidden="true"
                        @click.stop="selectAssignUser('stepArrive-assignUser', index)"
                      />
                    </template>
                  </NInput>
                </template>
              </template>

              <template v-if="item.event === 'startFlow'">
                <NInput v-model:value="item.value" style="display: none" readonly></NInput>
                <NInput
                  v-model:value="item.flowName"
                  placeholder="选择启动业务"
                  style="width: 250px; cursor: pointer"
                  readonly
                  @click="selectStartFlow('stepArrive', index)"
                >
                  <template #suffix>
                    <Icon icon="ant-design:play-circle-outlined" aria-hidden="true" />
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      aria-hidden="true"
                      @click.stop="selectStartFlow('stepArrive', index)"
                    />
                  </template>
                </NInput>
                <NSelect
                  v-model:value="item.example"
                  placeholder="新建业务实例份数"
                  :options="exampleOptions"
                  clearable
                  style="width: 400px"
                />
                <template v-if="item.example === '2'">
                  <NSelect
                    v-model:value="item.addStepId"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <NCheckbox
                  :checked="item.startLabel"
                  style="margin-top: 5px"
                  @update:checked="() => setStartLabel('stepArrive', index)"
                >
                  启动关联标签
                </NCheckbox>
                <template v-if="item.startLabel">
                  <NSelect
                    v-model:value="item.relationStep"
                    :options="publicAttStepList"
                    placeholder="生效步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <NSelect
                    v-model:value="item.relationType"
                    :options="relationTypeOptions"
                    placeholder="关联类型"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <template v-if="item.relationType === '1'">
                    <NInput v-model:value="item.copywriting" placeholder="输入文案" style="width: 120px" />
                    <NSelect
                      v-model:value="item.styleType"
                      :options="styleOptions"
                      placeholder="选择样式"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NSelect
                      v-model:value="item.position"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                  <template v-if="item.relationType === '2'">
                    <NInput v-model:value="item.copywriting" placeholder="按钮名称" style="width: 120px" />
                    <NCheckbox
                      :checked="item.isFold"
                      style="margin-top: 5px"
                      @update:checked="() => setFold('stepArrive', index)"
                    >
                      是否折叠
                    </NCheckbox>
                  </template>
                  <NCheckbox
                    :checked="item.isFlowBack"
                    style="margin-top: 5px"
                    @update:checked="() => setFlowBack('stepArrive', index)"
                  >
                    被启动业务是否显示标签
                  </NCheckbox>
                  <template v-if="item.isFlowBack">
                    <NSelect
                      v-model:value="item.showType"
                      :options="relationTypeOptions"
                      placeholder="显示类型"
                      style="width: 150px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NInput v-model:value="item.showName" placeholder="名称" style="width: 100px" />
                    <NSelect
                      v-if="item.showType === '1'"
                      v-model:value="item.showPosition"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                </template>
              </template>

              <Icon
                icon="ant-design:plus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px"
                aria-hidden="true"
                @click="copyStepAppendFun('stepArrive', index)"
              />
              <Icon
                v-if="stepArriveList.length > 1"
                aria-hidden="true"
                icon="ant-design:minus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px; color: #f56c6c"
                @click="deleteStepAppendFun('stepArrive', index)"
              />
            </div>
          </template>
        </div>
      </NFormItem>

      <!-- 业务离开时 - 【对齐旧tr: stepOut】 -->
      <NFormItem label="业务离开时:">
        <div style="width: 100%">
          <template v-for="(item, index) in stepOutList" :key="index + 'k'">
            <div
              style="display: flex; flex-wrap: wrap; align-items: center; margin-left: 20px; margin-top: 10px; gap: 5px"
            >
              <!-- 使用flex布局 - 【对齐旧tr】 -->
              <NSelect
                v-model:value="item.event"
                :options="stepAppendEvents"
                placeholder="选择事件"
                style="width: 150px"
                clearable
                filterable
                :filter-option="filterOption"
                @update:value="(val: string) => setStepAssignBtnAppendEventsValue('stepOut', val, index)"
              />

              <AppendFunSqlApiEditor
                v-if="item.event === 'executeSql' || item.event === 'executeInterface'"
                :item="item"
                @change="(field: string, value: string) => updateAppendFunField(item, field, value)"
              />

              <template v-if="item.event === 'sendMsg' || item.event === 'copyTo'">
                <NSelect
                  v-model:value="item.target"
                  :options="targetOptions"
                  placeholder="选择目标"
                  style="width: 150px"
                  clearable
                  filterable
                  :filter-option="filterOption"
                  @update:value="() => updateTargetValue('stepOut', index)"
                />
                <template v-if="item.target === 'stepUser'">
                  <NSelect
                    v-model:value="item.value"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <template v-else-if="item.target === 'assignUser'">
                  <NInput
                    v-model:value="item.value"
                    placeholder="请选择用户"
                    style="width: 500px; cursor: pointer"
                    readonly
                    @click="selectAssignUser('stepOut-assignUser', index)"
                  >
                    <template #suffix>
                      <Icon icon="ph:user" aria-hidden="true" />
                      <Icon
                        icon="ant-design:plus-circle-outlined"
                        aria-hidden="true"
                        @click.stop="selectAssignUser('stepOut-assignUser', index)"
                      />
                    </template>
                  </NInput>
                </template>
              </template>

              <template v-if="item.event === 'startFlow'">
                <NInput v-model:value="item.value" style="display: none" readonly></NInput>
                <NInput
                  v-model:value="item.flowName"
                  placeholder="选择启动业务"
                  style="width: 250px; cursor: pointer"
                  readonly
                  @click="selectStartFlow('stepOut', index)"
                >
                  <template #suffix>
                    <Icon icon="ant-design:play-circle-outlined" aria-hidden="true" />
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      aria-hidden="true"
                      @click.stop="selectStartFlow('stepOut', index)"
                    />
                  </template>
                </NInput>
                <NSelect
                  v-model:value="item.example"
                  placeholder="新建业务实例份数"
                  :options="exampleOptions"
                  clearable
                  style="width: 400px"
                />
                <template v-if="item.example === '2'">
                  <NSelect
                    v-model:value="item.addStepId"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <NCheckbox
                  :checked="item.startLabel"
                  style="margin-top: 5px"
                  @update:checked="() => setStartLabel('stepOut', index)"
                >
                  启动关联标签
                </NCheckbox>
                <template v-if="item.startLabel">
                  <NSelect
                    v-model:value="item.relationStep"
                    :options="publicAttStepList"
                    placeholder="生效步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <NSelect
                    v-model:value="item.relationType"
                    :options="relationTypeOptions"
                    placeholder="关联类型"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <template v-if="item.relationType === '1'">
                    <NInput v-model:value="item.copywriting" placeholder="输入文案" style="width: 120px" />
                    <NSelect
                      v-model:value="item.styleType"
                      :options="styleOptions"
                      placeholder="选择样式"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NSelect
                      v-model:value="item.position"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                  <template v-if="item.relationType === '2'">
                    <NInput v-model:value="item.copywriting" placeholder="按钮名称" style="width: 120px" />
                    <NCheckbox
                      :checked="item.isFold"
                      style="margin-top: 5px"
                      @update:checked="() => setFold('stepOut', index)"
                    >
                      是否折叠
                    </NCheckbox>
                  </template>
                  <NCheckbox
                    :checked="item.isFlowBack"
                    style="margin-top: 5px"
                    @update:checked="() => setFlowBack('stepOut', index)"
                  >
                    被启动业务是否显示标签
                  </NCheckbox>
                  <template v-if="item.isFlowBack">
                    <NSelect
                      v-model:value="item.showType"
                      :options="relationTypeOptions"
                      placeholder="显示类型"
                      style="width: 150px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NInput v-model:value="item.showName" placeholder="名称" style="width: 100px" />
                    <NSelect
                      v-if="item.showType === '1'"
                      v-model:value="item.showPosition"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                </template>
              </template>

              <Icon
                icon="ant-design:plus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px"
                aria-hidden="true"
                @click="copyStepAppendFun('stepOut', index)"
              />
              <Icon
                v-if="stepOutList.length > 1"
                aria-hidden="true"
                icon="ant-design:minus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px; color: #f56c6c"
                @click="deleteStepAppendFun('stepOut', index)"
              />
            </div>
          </template>
        </div>
      </NFormItem>

      <!-- 业务超时时 - 【对齐旧tr: stepTimeOut，使用stepTimeOutAppendEvents不含通知】 -->
      <NFormItem label="业务超时时:">
        <div style="width: 100%">
          <template v-for="(item, index) in stepTimeOutList" :key="index + 'l'">
            <div
              style="display: flex; flex-wrap: wrap; align-items: center; margin-left: 20px; margin-top: 10px; gap: 5px"
            >
              <!-- 使用flex布局 - 【对齐旧tr】 -->
              <NSelect
                v-model:value="item.event"
                :options="stepTimeOutAppendEvents"
                placeholder="选择事件"
                style="width: 150px"
                clearable
                filterable
                :filter-option="filterOption"
                @update:value="(val: string) => setStepAssignBtnAppendEventsValue('stepTimeOut', val, index)"
              />

              <AppendFunSqlApiEditor
                v-if="item.event === 'executeSql' || item.event === 'executeInterface'"
                :item="item"
                @change="(field: string, value: string) => updateAppendFunField(item, field, value)"
              />

              <template v-if="item.event === 'sendMsg' || item.event === 'copyTo'">
                <NSelect
                  v-model:value="item.target"
                  :options="targetOptions"
                  placeholder="选择目标"
                  style="width: 150px"
                  clearable
                  filterable
                  :filter-option="filterOption"
                  @update:value="() => updateTargetValue('stepTimeOut', index)"
                />
                <template v-if="item.target === 'stepUser'">
                  <NSelect
                    v-model:value="item.value"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <template v-else-if="item.target === 'assignUser'">
                  <NInput
                    v-model:value="item.value"
                    placeholder="请选择用户"
                    style="width: 500px; cursor: pointer"
                    readonly
                    @click="selectAssignUser('stepTimeOut-assignUser', index)"
                  >
                    <template #suffix>
                      <Icon icon="ph:user" aria-hidden="true" />
                      <Icon
                        icon="ant-design:plus-circle-outlined"
                        aria-hidden="true"
                        @click.stop="selectAssignUser('stepTimeOut-assignUser', index)"
                      />
                    </template>
                  </NInput>
                </template>
              </template>

              <template v-if="item.event === 'startFlow'">
                <NInput v-model:value="item.value" style="display: none" readonly></NInput>
                <NInput
                  v-model:value="item.flowName"
                  placeholder="选择启动业务"
                  style="width: 250px; cursor: pointer"
                  readonly
                  @click="selectStartFlow('stepTimeOut', index)"
                >
                  <template #suffix>
                    <Icon icon="ant-design:play-circle-outlined" aria-hidden="true" />
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      aria-hidden="true"
                      @click.stop="selectStartFlow('stepTimeOut', index)"
                    />
                  </template>
                </NInput>
                <NSelect
                  v-model:value="item.example"
                  placeholder="新建业务实例份数"
                  :options="exampleOptions"
                  clearable
                  style="width: 400px"
                />
                <template v-if="item.example === '2'">
                  <NSelect
                    v-model:value="item.addStepId"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <NCheckbox
                  :checked="item.startLabel"
                  style="margin-top: 5px"
                  @update:checked="() => setStartLabel('stepTimeOut', index)"
                >
                  启动关联标签
                </NCheckbox>
                <template v-if="item.startLabel">
                  <NSelect
                    v-model:value="item.relationStep"
                    :options="publicAttStepList"
                    placeholder="生效步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <NSelect
                    v-model:value="item.relationType"
                    :options="relationTypeOptions"
                    placeholder="关联类型"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <template v-if="item.relationType === '1'">
                    <NInput v-model:value="item.copywriting" placeholder="输入文案" style="width: 120px" />
                    <NSelect
                      v-model:value="item.styleType"
                      :options="styleOptions"
                      placeholder="选择样式"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NSelect
                      v-model:value="item.position"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                  <template v-if="item.relationType === '2'">
                    <NInput v-model:value="item.copywriting" placeholder="按钮名称" style="width: 120px" />
                    <NCheckbox
                      :checked="item.isFold"
                      style="margin-top: 5px"
                      @update:checked="() => setFold('stepTimeOut', index)"
                    >
                      是否折叠
                    </NCheckbox>
                  </template>
                  <NCheckbox
                    :checked="item.isFlowBack"
                    style="margin-top: 5px"
                    @update:checked="() => setFlowBack('stepTimeOut', index)"
                  >
                    被启动业务是否显示标签
                  </NCheckbox>
                  <template v-if="item.isFlowBack">
                    <NSelect
                      v-model:value="item.showType"
                      :options="relationTypeOptions"
                      placeholder="显示类型"
                      style="width: 150px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NInput v-model:value="item.showName" placeholder="名称" style="width: 100px" />
                    <NSelect
                      v-if="item.showType === '1'"
                      v-model:value="item.showPosition"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                </template>
              </template>

              <Icon
                icon="ant-design:plus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px"
                aria-hidden="true"
                @click="copyStepAppendFun('stepTimeOut', index)"
              />
              <Icon
                v-if="stepTimeOutList.length > 1"
                aria-hidden="true"
                icon="ant-design:minus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px; color: #f56c6c"
                @click="deleteStepAppendFun('stepTimeOut', index)"
              />
            </div>
          </template>
        </div>
      </NFormItem>

      <!-- 业务首次提交意见时 - 【对齐旧tr: stepFirstSubmitOpinion】 -->
      <NFormItem label="业务首次提交意见时:">
        <div style="width: 100%">
          <template v-for="(item, index) in stepFirstSubmitOpinionList" :key="index + 'm'">
            <div
              style="display: flex; flex-wrap: wrap; align-items: center; margin-left: 20px; margin-top: 10px; gap: 5px"
            >
              <!-- 使用flex布局 - 【对齐旧tr】 -->
              <NSelect
                v-model:value="item.event"
                :options="stepAppendEvents"
                placeholder="选择事件"
                style="width: 150px"
                clearable
                filterable
                :filter-option="filterOption"
                @update:value="(val: string) => setStepAssignBtnAppendEventsValue('stepFirstSubmitOpinion', val, index)"
              />

              <AppendFunSqlApiEditor
                v-if="item.event === 'executeSql' || item.event === 'executeInterface'"
                :item="item"
                @change="(field: string, value: string) => updateAppendFunField(item, field, value)"
              />

              <template v-if="item.event === 'sendMsg' || item.event === 'copyTo'">
                <NSelect
                  v-model:value="item.target"
                  :options="targetOptions"
                  placeholder="选择目标"
                  style="width: 150px"
                  clearable
                  filterable
                  :filter-option="filterOption"
                  @update:value="() => updateTargetValue('stepFirstSubmitOpinion', index)"
                />
                <template v-if="item.target === 'stepUser'">
                  <NSelect
                    v-model:value="item.value"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <template v-else-if="item.target === 'assignUser'">
                  <NInput
                    v-model:value="item.value"
                    placeholder="请选择用户"
                    style="width: 500px; cursor: pointer"
                    readonly
                    @click="selectAssignUser('stepFirstSubmitOpinion-assignUser', index)"
                  >
                    <template #suffix>
                      <Icon icon="ph:user" aria-hidden="true" />
                      <Icon
                        icon="ant-design:plus-circle-outlined"
                        aria-hidden="true"
                        @click.stop="selectAssignUser('stepFirstSubmitOpinion-assignUser', index)"
                      />
                    </template>
                  </NInput>
                </template>
              </template>

              <template v-if="item.event === 'startFlow'">
                <NInput v-model:value="item.value" style="display: none" readonly></NInput>
                <NInput
                  v-model:value="item.flowName"
                  placeholder="选择启动业务"
                  style="width: 250px; cursor: pointer"
                  readonly
                  @click="selectStartFlow('stepFirstSubmitOpinion', index)"
                >
                  <template #suffix>
                    <Icon icon="ant-design:play-circle-outlined" aria-hidden="true" />
                    <Icon
                      icon="ant-design:plus-circle-outlined"
                      aria-hidden="true"
                      @click.stop="selectStartFlow('stepFirstSubmitOpinion', index)"
                    />
                  </template>
                </NInput>
                <NSelect
                  v-model:value="item.example"
                  placeholder="新建业务实例份数"
                  :options="exampleOptions"
                  clearable
                  style="width: 400px"
                />
                <template v-if="item.example === '2'">
                  <NSelect
                    v-model:value="item.addStepId"
                    :options="publicAttStepList"
                    placeholder="请选择步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                </template>
                <NCheckbox
                  :checked="item.startLabel"
                  style="margin-top: 5px"
                  @update:checked="() => setStartLabel('stepFirstSubmitOpinion', index)"
                >
                  启动关联标签
                </NCheckbox>
                <template v-if="item.startLabel">
                  <NSelect
                    v-model:value="item.relationStep"
                    :options="publicAttStepList"
                    placeholder="生效步骤"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <NSelect
                    v-model:value="item.relationType"
                    :options="relationTypeOptions"
                    placeholder="关联类型"
                    style="width: 150px"
                    clearable
                    filterable
                    :filter-option="filterOption"
                  />
                  <template v-if="item.relationType === '1'">
                    <NInput v-model:value="item.copywriting" placeholder="输入文案" style="width: 120px" />
                    <NSelect
                      v-model:value="item.styleType"
                      :options="styleOptions"
                      placeholder="选择样式"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NSelect
                      v-model:value="item.position"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                  <template v-if="item.relationType === '2'">
                    <NInput v-model:value="item.copywriting" placeholder="按钮名称" style="width: 120px" />
                    <NCheckbox
                      :checked="item.isFold"
                      style="margin-top: 5px"
                      @update:checked="() => setFold('stepFirstSubmitOpinion', index)"
                    >
                      是否折叠
                    </NCheckbox>
                  </template>
                  <NCheckbox
                    :checked="item.isFlowBack"
                    style="margin-top: 5px"
                    @update:checked="() => setFlowBack('stepFirstSubmitOpinion', index)"
                  >
                    被启动业务是否显示标签
                  </NCheckbox>
                  <template v-if="item.isFlowBack">
                    <NSelect
                      v-model:value="item.showType"
                      :options="relationTypeOptions"
                      placeholder="显示类型"
                      style="width: 150px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                    <NInput v-model:value="item.showName" placeholder="名称" style="width: 100px" />
                    <NSelect
                      v-if="item.showType === '1'"
                      v-model:value="item.showPosition"
                      :options="positionOptions"
                      placeholder="选择位置"
                      style="width: 100px"
                      clearable
                      filterable
                      :filter-option="filterOption"
                    />
                  </template>
                </template>
              </template>

              <Icon
                icon="ant-design:plus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px"
                aria-hidden="true"
                @click="copyStepAppendFun('stepFirstSubmitOpinion', index)"
              />
              <Icon
                v-if="stepFirstSubmitOpinionList.length > 1"
                aria-hidden="true"
                icon="ant-design:minus-circle-outlined"
                theme="twoTone"
                style="margin-left: 5px; cursor: pointer; font-size: 18px; color: #f56c6c"
                @click="deleteStepAppendFun('stepFirstSubmitOpinion', index)"
              />
            </div>
          </template>
        </div>
      </NFormItem>
    </NForm>

    <!-- 用户选择组件 -->
    <UserSelector ref="userSelectorRef" @confirm="handleUserConfirm" />

    <!-- 启动流程设置组件 -->
    <StartProcessSet ref="startProcessSetRef" @ok="handleStartFlowConfirm" />
  </div>
</template>

<style scoped>
.step-append-fun-panel {
  padding: 8px 0;
  max-height: 85vh;
  overflow-y: auto;
}

.mgr10 {
  margin-right: 10px;
}
</style>
