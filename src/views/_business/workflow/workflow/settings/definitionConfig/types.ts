/**
 * 流程定义设置 - 类型定义
 */

// 基础类型

/** 步骤信息 */
export interface StepInfo {
  key: string;
  /**
   * NSelect 取值字段（= key）。
   * 步骤对象历史上只有 { key, label }，直接喂给 NSelect 会因缺 value
   * 导致"选任何一项都回显成列表最后一项"。ProcessDefSet 构建 steps 时统一补上。
   */
  value?: string;
  label: string;
  icon?: string;
  iconType?: number;
}

/** 表单字段 */
export interface FormField {
  fieldId: string;
  fieldName: string;
  fieldType: string;
}

/** 表单信息 */
export interface FormInfo {
  formId: string;
  formName: string;
  formVersion: string;
  defaultForm?: boolean;
  fields: FormField[];
}

// 基本属性配置

/** 意见框配置 */
export interface OpinionConfig {
  /** 自定义意见名称 */
  customOpinionName: string;
  /** 意见提示文字 */
  opinionTip: string;
  /** 反馈文案 */
  feedbackCopywriting: string;
  /** 评价器名称 */
  evaluateName: string;
  /** 提前通知时间 */
  noticeTime: string;
  /** 通知表达式 */
  noticeExpression: string;
  /** 超时通知表达式 */
  timeOutNoticeExpression: string;
  /** 自动@人员列表（逗号分隔的userId） */
  autoUserList: string;
  /** 超时反馈抄送人列表（逗号分隔的userId） */
  timeOutFeedbackUserList: string;
}

/** 基本选项配置 */
export interface BasicOptions {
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

/** PC步骤条配置 */
export interface PcStepConfig {
  showPosition: string;
  showStyle: string;
}

/** 意见样式 */
export type OpinionStyle = 'default' | 'compact' | 'expand';

/** 可见性配置 */
export interface VisibilityConfig {
  /** 步骤可见性 */
  stepShow: 'allStep' | 'curStep' | 'assignStep' | 'noAssignStep';
  /** 指定可见步骤列表 */
  showStepList: string[];
  /** 附件可见性 */
  stepAttShow: 'allStep' | 'curStep' | 'assignStep' | 'noAssignStep';
  /** 指定附件可见步骤列表 */
  showAttStepList: string[];
  /** 意见可见性 */
  opinionShow: 'allStep' | 'curStep' | 'assignStep' | 'noAssignStep';
  /** 指定意见可见步骤列表 */
  showOpinionStepList: string[];
}

/** 限时设置 */
export interface TimeLimitConfig {
  /** 限办时间（小时） */
  limitTime: number;
  /** 限时起算方式 */
  limitTimeCalMode: 'submitTime' | 'receiveTime';
  /** 超时提醒时间（分钟） */
  reminderTime: number;
  /** 提醒次数 */
  reminderNumber: number;
  /** 提醒间隔（分钟） */
  reminderInterval: number;
  /** 下一步办理人 */
  nextStepUser: boolean;
  /** 全部经办人 */
  allStepUser: boolean;
  /** 发起人 */
  flowSponsor: boolean;
  /** 指定步骤办理人 */
  assignStepUser: boolean;
  /** 指定步骤列表 */
  assignStepUserList: string[];
  /** 指定人 */
  assignUser: boolean;
  /** 指定人列表 */
  assignUserList: string[];
  /** 排除周日期 */
  weekDayExclude: number[];
}

/** 公共附件权限 */
export interface PublicAttAuthority {
  /** 是否启用 */
  enabled: boolean;
  /** 上传权限 */
  uploadAuthority: 'startUser' | 'currentHandler' | 'allHandler' | 'startAndHandler';
  /** 指定步骤办理人权限 */
  assignStepAuthority: boolean;
  /** 指定步骤列表 */
  assignStepAuthorityList: string[];
  /** 可见性权限 */
  visibleAuthority: 'startUser' | 'currentHandler' | 'allHandler' | 'startAndHandler';
  /** 指定步骤可见 */
  assignStepVisible: boolean;
  /** 可见步骤列表 */
  visibleStepList: string[];
  /** 下载权限 */
  downloadAuthority: 'startUser' | 'currentHandler' | 'allHandler' | 'startAndHandler';
  /** 删除权限 */
  deleteAuthority: 'startUser' | 'currentHandler' | 'allHandler' | 'startAndHandler';
  /** 仅上传者可删除 */
  onlyUploaderCanDelete: boolean;
}

/** 自定义标签 */
export interface CustomLabelConfig {
  menuTypeId: string;
  menuTypeName: string;
  menuList: Array<{ id: string; name: string }>;
}

// 启动流程配置

/** 启动流程参数 */
export interface ProcessParam {
  valType: 'value' | 'name';
  sourceFieldId: string;
  targetFieldId: string;
}

/** 启动流程配置 */
export interface StartProcessConfig {
  processId: string;
  processName: string;
  formFields: FormField[];
  processFormFields: FormField[];
  processParams: ProcessParam[];
}

// 编号配置

/** 编号配置 */
export interface NumberConfig {
  /** 自动编号起始值 */
  autoBeginNumber: number;
  /** 自动编号显示长度 */
  autoNumberLength: number;
  /** 编号表达式 */
  workNameExpression: string;
}

/** 编号表达式变量 */
export interface ExpressionVariable {
  key: string;
  label: string;
  insertValue: string;
}

/** 表单字段选择器配置 */
export interface FormFieldSelectorConfig {
  stepVal: string;
  formVal: string;
  formFieldVal: string;
  allSteps: StepInfo[];
  formList: Array<{ key: string; label: string }>;
  formFieldList: FormField[];
}

// 附件存储名称配置

/** 标签类型 */
export type TagType = 'fixedVal' | 'formComponent';

/** 附件标签 */
export interface AttachTag {
  key: string;
  value: string;
}

/** 附件存储配置 */
export interface AttachStorageConfig {
  storageTag: {
    name: string;
    config: AttachTag[];
  };
  chooseTag: {
    name: string;
    config: AttachTag[];
  };
}

/** 标签选择器配置 */
export interface TagSelectorConfig {
  title: string;
  valType: TagType;
  fixedVal: string;
  step: StepInfo | undefined;
  form: { key: string; label: string } | undefined;
  field: FormField | undefined;
  curFlowStepList: StepInfo[];
  formList: Array<{ key: string; label: string }>;
  formFieldList: FormField[];
  attachNameList: AttachTag[];
  dataGroup: 'storageTag' | 'chooseTag';
}

// Excel配置

/** Excel筛选条件 */
export interface ExcelFilterParam {
  filterColumn: string;
  filterOperator: 'eq' | 'neq' | 'in' | 'nin';
  valueType: '1' | '2' | '3' | '4';
  /** 固定值 */
  fixedVal: string;
  /** 步骤ID */
  filterStepId: string;
  /** 表单ID */
  filterStepFormID: string;
  /** 字段ID */
  filterStepFormField: string;
  /** 步骤名称 */
  filterStepIdName: string;
  /** 表单名称 */
  filterStepFormIDName: string;
  /** 字段名称 */
  filterStepFormFieldName: string;
  /** 自动表达式 */
  autoExpression: string;
  /** 定位文件ID */
  filterFileId: string;
  /** Sheet页 */
  filterFileSheet: string;
  /** 单元格 */
  filterFileSheetCell: string;
  /** Sheet列表 */
  sheetList: Array<{ key: string; label: string }>;
}

/** Excel数据源配置 */
export interface ExcelDataSourceConfig {
  modelId: string;
  stepId: string;
  stepFormId: string;
  stepFormVersion: string;
  stepFormField: string;
  dataSourceType: 'column';
  fileId: string;
  fileSheet: string;
  fileBeginArea: string;
  fileEndArea: string;
  resultValueType: 'all' | 'newStr';
  filterParam: ExcelFilterParam[];
}

/** Excel值类型选项 */
export const EXCEL_VALUE_TYPE_LIST = [
  { key: 1, label: '固定值' },
  { key: 2, label: '表单字段' },
  { key: 3, label: '自动表达式' },
  { key: 4, label: '单元格数据' }
] as const;

/** 结果值类型选项 */
export const RESULT_VALUE_TYPE_LIST = [
  { value: 'all', label: '所有' },
  { value: 'newStr', label: '最新值' }
] as const;

/** 筛选操作符选项 */
export const FILTER_OPERATOR_LIST = [
  { value: 'eq', label: '等于' },
  { value: 'neq', label: '不等于' },
  { value: 'in', label: '包含' },
  { value: 'nin', label: '不包含' }
] as const;

// 效率评价配置

/** 效率评价操作符 */
export type EfficiencyOperator = 'GT' | 'GTE' | 'LT' | 'LTE' | 'BETWEEN';

/** 效率评价规则项 */
export interface EfficiencyRuleItem {
  /** 操作符 */
  operator: EfficiencyOperator;
  /** 最小值（分钟） */
  min: number;
  /** 最大值（分钟，用于BETWEEN） */
  minTwo?: number;
  /** 评星数（1-5） */
  starNum: number;
  /** 评星别名 */
  starAlias: string;
  /** 评星别名颜色 */
  starAliasColor: string;
}

/** 效率评价配置 */
export interface EfficiencyConfig {
  /** 是否启用效率评价 */
  enabled: boolean;
  /** 效率规则列表 */
  rules: EfficiencyRuleItem[];
}

/** 效率评价操作符选项 */
export const EFFICIENCY_OPERATOR_LIST = [
  { value: 'GT', label: '大于' },
  { value: 'GTE', label: '大于等于' },
  { value: 'LT', label: '小于' },
  { value: 'LTE', label: '小于等于' },
  { value: 'BETWEEN', label: '介于' }
] as const;

// 图标配置

/** 步骤图标配置 */
export interface StepIconConfig {
  /** 图标类型：1=默认图标，2=自定义图标 */
  iconType: 1 | 2;
  /** 待办时图标URL */
  imgurl: string;
  /** 已办时图标URL */
  imgurl2: string;
  /** 进行时图标URL */
  imgurl3: string;
}

// 按钮配置

/** 按钮类型 */
export type ButtonType = 'submit' | 'reject' | 'back' | 'delegate' | 'transfer' | 'custom';

/** 按钮位置 - 【对齐trunk: 上='1', 下='2'】 */
export type ButtonPosition = '1' | '2';

/** 按钮状态 */
export type ButtonStatus = 'do' | 'done';

/** 按钮配置项 */
export interface ButtonConfigItem {
  /** 唯一标识 */
  key: string;
  /** 按钮名称 */
  label: string;
  /** 是否启用 */
  value: boolean;
  /** 是否可编辑 */
  editable: boolean;
  /** 是否折叠 */
  foldFlag: boolean;
  /** 显示位置 */
  position: ButtonPosition;
}

/** 主办人/经办人按钮配置 */
export interface OperatorButtonConfig {
  do: ButtonConfigItem[];
  done: ButtonConfigItem[];
  /**
   * 20261115-chenweihua：该角色「按钮配置」区域是否展开。
   * 由按钮配置卡片标题后的勾选框控制，勾选后才显示下方设置区域，
   * 随 button_config 一起落库，默认值见 buttonConfigDefaults.ROLE_CONFIG_ENABLED_DEFAULTS。
   */
  enableConfig?: boolean;
  /**
   * 20261115-chenweihua：经办人是否直接复用主办人的按钮配置。
   * 仅 signUser 使用：true 时隐藏经办人设置区并让扁平列表取主办人配置；
   * 取消勾选后恢复经办人自己的独立配置（不覆盖其原数据）。
   */
  sameAsSponsor?: boolean;
}

/** 自定义按钮配置 */
export interface CustomButtonConfig {
  key: string;
  label: string;
  placeholder: string;
  value: boolean;
  foldFlag: boolean;
  position: ButtonPosition;
  scene: 0 | 1 | 2;
  type: 0 | 1;
  appName?: string;
  url?: string;
}

/** 按钮功能配置 */
export interface ButtonFunctionConfig {
  sponsor: OperatorButtonConfig;
  signUser: OperatorButtonConfig;
  sponsorActionList: CustomButtonConfig[];
  sponsorBtnList: CustomButtonConfig[];
  signUserActionList: CustomButtonConfig[];
  signUserBtnList: CustomButtonConfig[];
}

// 附件标签配置

/** 附件标签类型 */
export type AttTagType = 'fixedVal' | 'formComponent';

/** 附件标签项 */
export interface AttTagItem {
  key: string;
  value: string;
}

// 主配置类型

/** 流程定义设置完整配置 */
export interface ProcessDefConfig {
  // 基本属性
  opinionConfig: OpinionConfig;
  basicOptions: BasicOptions;
  pcStepConfig: PcStepConfig;
  opinionStyle: OpinionStyle;
  visibilityConfig: VisibilityConfig;
  timeLimitConfig: TimeLimitConfig;
  publicAttAuthority: PublicAttAuthority;
  customLabelConfig: CustomLabelConfig;
  efficiencyConfig: EfficiencyConfig;
  stepIconConfig: StepIconConfig;
  buttonFunctionConfig: ButtonFunctionConfig;

  // 启动流程
  startProcessConfig: StartProcessConfig;

  // 编号
  numberConfig: NumberConfig;

  // 附件存储
  attachStorageConfig: AttachStorageConfig;

  // Excel
  excelDataSourceConfig: ExcelDataSourceConfig;
}

/** 组件Props */
export interface ProcessDefSetProps {
  visible: boolean;
  flowId: string;
  modelId: string;
  procId?: string;
}

/** 组件Emits */
export interface ProcessDefSetEmits {
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}

// 扩展按钮配置 - 【对齐trunk: funConfig完整结构】

/** 临时经办人按钮配置 */
export interface OperatorButtonConfig {
  do: ButtonConfigItem[];
  done: ButtonConfigItem[];
}

/** 抄送人按钮配置 */
export interface CcSignUserConfig {
  do: ButtonConfigItem[];
  done: ButtonConfigItem[];
  /** 20261115-chenweihua：卡片设置区域是否展开，false 时只显示标题 */
  enableConfig?: boolean;
}

/** 指定人员按钮配置 */
export interface AssignUserConfig {
  userList: string[];
  userName: string;
  do: ButtonConfigItem[];
  done: ButtonConfigItem[];
  /** 20261115-chenweihua：卡片设置区域是否展开，false 时只显示标题 */
  enableConfig?: boolean;
}

/** 完整按钮功能配置 - 【对齐trunk: funConfig完整结构】 */
export interface FullButtonFunctionConfig {
  sponsor: OperatorButtonConfig;
  signUser: OperatorButtonConfig;
  tempSignUser: OperatorButtonConfig;
  ccSignUser: CcSignUserConfig;
  assignUser: AssignUserConfig;
  sponsorBtnList: CustomButtonConfig[];
  signBtnList: CustomButtonConfig[];
  tempSignBtnList: CustomButtonConfig[];
  ccSignBtnList: CustomButtonConfig[];
  assignBtnList: CustomButtonConfig[];
  sponsorActionList: CustomButtonConfig[];
  signActionList: CustomButtonConfig[];
  tempSignActionList: CustomButtonConfig[];
  ccSignActionList: CustomButtonConfig[];
  assignActionList: CustomButtonConfig[];
}

// 公共附件权限扩展 - 【对齐trunk: publicAtt完整结构】

/** 附件功能权限 */
export interface AttFunConfig {
  edit: boolean;
  read: boolean;
  download: boolean;
}

/** 公共附件权限 - 完整结构 */
export interface FullPublicAttAuthority {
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
    stepId: string | undefined;
    status: 'do' | 'done';
    attFun: AttFunConfig;
  }>;
}

// 步骤用户配置 - 【对齐trunk: stepUser完整结构】

/** 20261130-chenweihua：用户设置里人员值有两种真实形态 —— 指定人是对象，步骤/角色/职位是 id 字符串 */
export type StepUserValue = { id: string; name: string; loginame?: string; photo?: string } | string;

/** 条件用户单条规则（与 UserConfigPanel 内部 ConditionUserItem 对齐） */
export interface ConditionUserItem {
  type: number; // 1-表单字段，2-步骤审批人
  stepId?: string;
  formId?: string;
  formList?: Array<{ label: string; value: string }>;
  formFieldId?: string;
  formFieldList?: Array<{ label: string; value: string }>;
  approvalType?: number; // 1-主办人，2-经办人，3-抄送人
  operator?: string;
  valType?: string;
  fixedVal?: string;
  fixedValTwo?: string;
  stepIdCompare?: string;
  formIdCompare?: string;
  formFieldIdCompare?: string;
  stepIdCompareTwo?: string;
  formIdCompareTwo?: string;
  formFieldIdCompareTwo?: string;
  databaseConnectionConfig?: unknown;
  databaseConnectionConfigTwo?: unknown;
  sql?: string;
  sqlTwo?: string;
  Interface?: string;
  InterfaceTwo?: string;
  userName?: string;
  deptName?: string;
  user?: Array<{ id: string; name: string }>;
  dept?: Array<{ id: string; title: string }>;
  appointStepId?: string;
  result?: number; // 1-为真时，2-为假时
}

/** 用户类型条目的公共字段 */
export interface StepUserItemBase {
  deptType: number; // 1-部门，2-表单字段
  stepId?: string;
  formId?: string;
  formList?: Array<{ label: string; value: string }>;
  formFieldId?: string;
  formFieldList?: Array<{ label: string; value: string }>;
  userType?: string;
  /** 条件用户「人员为」：指定人/部门走 userList；角色/职位/步骤系存 id（单选字符串或多选数组） */
  userName?: string | string[];
  userList?: Array<{ id: string; name: string; title?: string }>;
  userStepId?: string;
  userFormId?: string;
  userFormList?: Array<{ label: string; value: string }>;
  userFormFieldId?: string;
  userFormFieldList?: Array<{ label: string; value: string }>;
  conditionUserList?: ConditionUserItem[];
}

/** 主办人项 */
export interface SponsorItem extends StepUserItemBase {
  sponsorUserGroup: string;
  sponsorUserName: string | string[];
  sponsor: StepUserValue[];
}

/** 经办人项 */
export interface ParticipantItem extends StepUserItemBase {
  partnerUserGroup: string;
  participantUserName: string | string[];
  participants: StepUserValue[];
}

/** 抄送人项 */
export interface CopyItem extends StepUserItemBase {
  copyUserGroup: string;
  copyUserName: string | string[];
  copy: StepUserValue[];
}

/** 完整步骤用户配置 */
export interface FullStepUserConfig {
  showSponsor: boolean;
  checkSponsor: boolean;
  checkParticipantUser: boolean;
  checkCopyUser: boolean;
  sponsorList: SponsorItem[];
  participantList: ParticipantItem[];
  copyList: CopyItem[];
  allowSelectUser: boolean;
  noPopModel: boolean;
  skip: string;
  handleType: string;
  handleTypeUserName: string;
  handleTypeUser: Array<{ id: string; name: string; loginame?: string }>;
}

// 表单配置 - 【对齐trunk: form完整结构】

/** 完整表单配置 */
export interface FullFormConfig {
  formDisplay: 'splice' | 'tab' | 'split';
  formTitleDisplay: ('PC' | 'APP')[];
  tabPosition: 'top' | 'bottom' | 'left' | 'right';
  publicMode: ('attachment' | 'opinion' | 'relatedData')[];
  moreFormPosition: 'formRight' | 'formLeft';
  spliceStepList: StepInfo[];
  formList: FormInfo[];
  tableConfig: string[];
  showRange: string;
  editRange: string;
  sheet: string;
  documentMode: string[];
}

// 会签配置 - 【对齐 ProcessDefSet.vue handleCollaborationConfigUpdate 实际落库结构】

/** 会签配置 */
export interface SignConfig {
  signOrder: 'free' | 'queue' | 'reverse';
  signNoticeRule: 'all' | 'order';
  sponsorSubmitRule: {
    type: 'num' | 'rate';
    value: number;
    forceSubmit: boolean;
  };
  notSponsorSubmitRule: {
    type: 'lastUser' | 'allUser' | 'userIndex' | 'userId' | 'userRule';
    /** userIndex 为序号，userId 为经办人用户 ID，userRule 为与 participantList[0] 同构的规则对象 */
    value: string | number | ParticipantItem;
  };
  signOpinionOption: boolean;
  signOpinionMaskFlag: boolean;
}

// 路由配置 - 【对齐trunk: processRouterInitConfig完整结构】

/** 路由条件项 */
export interface RouterConditionItem {
  stepId: string;
  stepList: StepInfo[];
  formId: string;
  formList: Array<{ key: string; label: string }>;
  formFieldId: string;
  formFieldList: Array<{ key: string; label: string }>;
  operator: 'GT' | 'GTE' | 'LT' | 'LTE' | 'EQ' | 'NEQ' | 'BETWEEN';
  valType: 'fixedVal' | 'formComponent' | 'cellVal' | 'sql';
  fixedValOne: string;
  fixedValTwo: string;
  cellValOne: string;
  cellValTwo: string;
}

/** 路由结果项 */
export interface RouterResultItem {
  submitType: 'nextStep' | 'ccUser' | 'noticeUser' | 'startPro';
  nextStepId: string;
  opinionExpression: string;
}

/** 完整路由配置 */
export interface FullRouterConfig {
  conditionList: RouterConditionItem[];
  resultTrue: RouterResultItem;
  resultFalse: RouterResultItem;
}

// 附加操作配置 - 【对齐trunk: stepAppendFun完整结构】

/** 附加操作按钮 */
export interface AppendButton {
  button: string;
  event: string;
  target?: string;
  value?: string;
  flowName?: string;
  flowId?: string;
}

/** 完整附加操作配置 */
export interface FullAppendFunConfig {
  assignButton: AppendButton[];
}
