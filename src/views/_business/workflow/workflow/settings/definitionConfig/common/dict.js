export const formColumnList = [
  {
    title: '#',
    scopedSlots: {
      customRender: 'serial'
    }
  },
  {
    title: '表单名称',
    dataIndex: 'formName',
    scopedSlots: {
      customRender: 'formName'
    }
  },
  {
    title: '表单版本',
    dataIndex: 'formVersion',
    scopedSlots: {
      customRender: 'formVersion'
    }
  },
  {
    title: '共享步骤',
    dataIndex: 'shareStepName'
  },
  {
    title: '默认表单',
    dataIndex: 'defaultForm',
    scopedSlots: {
      customRender: 'defaultForm'
    }
  },
  {
    title: '操作',
    dataIndex: 'action',
    width: '300px',
    scopedSlots: {
      customRender: 'action'
    }
  }
];

export const formFieldList = [
  {
    title: '#',
    scopedSlots: {
      customRender: 'serial'
    }
  },
  {
    title: '字段名称',
    dataIndex: 'fieldName'
  },

  {
    dataIndex: 'attriSett',
    scopedSlots: {
      customRender: 'attriSett',
      title: 'attriSetts'
    }
  },
  {
    title: '设置链接',
    dataIndex: 'attriLink',
    width: '100px',
    scopedSlots: {
      customRender: 'attriLink'
    }
  },
  {
    title: '初始数据来源',
    dataIndex: 'initDataSource',
    width: '680px',
    scopedSlots: {
      customRender: 'initDataSource'
    }
  },
  {
    title: '数据存储',
    dataIndex: 'dataStorage',
    width: '120px',
    scopedSlots: {
      customRender: 'dataStorage'
    }
  }
  /* {
    title: '设置业务变量',
    dataIndex: 'setProcessVar',
    scopedSlots: {
      customRender: 'setProcessVar'
    }
  } */
];

export const formopts = [
  {
    // title: '业务表单',
    value: '业务表单',
    key: 'flowform',
    scopedSlots: { title: 'title' },
    selectable: false,
    children: []
  },
  {
    // title: '功能表单',
    value: '功能表单',
    key: 'funcform',
    scopedSlots: { title: 'title' },
    selectable: false,
    children: []
  }
];

// 操作运算符
//
// 【修复下拉回显 Bug】原本只有 { key, label }。NSelect 的取值字段是 valueField
// （默认 'value'），缺 value ⇒ 所有选项取值都是 undefined，naive-ui 内部
// `valOptMap.set(option[valueField], option)` 全部落在同一个 undefined 键上、
// 后者覆盖前者 ⇒ 表现为"无论选哪一项都回显成列表最后一项"。
// 统一补 value = key：既保留按 key 取值的既有逻辑（operators.find(o => o.key === x)），
// 又让字典可直接作为 :options 使用。
// 注意：本文件是 `import '../common/dict'` 的实际解析目标（Vite 默认扩展名顺序中
// .js 先于 .ts，同名 dict.ts 被本文件屏蔽），修改必须落在 .js 上才会生效。
export const operators = [
  { key: 'GT', label: '大于' },
  { key: 'GE', label: '大于等于' },
  { key: 'LT', label: '小于' },
  { key: 'LE', label: '小于等于' },
  { key: 'EQ', label: '等于' },
  { key: 'NE', label: '不等于' },
  { key: 'BETWEEN', label: '介于' }
].map(it => ({ ...it, value: it.key }));

// 值类型
export const valueTypes = [
  { key: 'not', label: '无' },
  { key: 'fixedVal', label: '固定值' },
  { key: 'cellVal', label: '指定单元格' },
  { key: 'formComponent', label: '指定表单组件' }
];

export const conditionValueList = [
  { key: 'fixedVal', label: '固定值' },
  { key: 'formComponent', label: '指定表单组件' },
  { key: 'Interface', label: '接口值' },
  { key: 'sql', label: 'sql值' },
  { key: 'user', label: '用户' },
  { key: 'dept', label: '部门' },
  { key: 'promoter', label: '发起人' },
  { key: 'sponsor', label: '指定步骤主办人' },
  { key: 'partnerUser', label: '指定步骤经办人' }
];
// 提交结果
export const submitResults = [
  { key: 'nextStep', label: '业务下一步步骤为' },
  { key: 'end', label: '结束' },
  { key: 'ccUser', label: '抄送给指定人' },
  { key: 'startPro', label: '启动业务' },
  { key: 'noticeUser', label: '通知指定人' }
];

// 步骤表单字段数据源初始定义
export const stepFormFieldDataSource = {
  valType: 'not',
  fixedVal: '',
  cellVal: '',
  stepId: '',
  formId: '',
  formFieldId: '',
  database: '',
  sql: '',
  Interface: '',
  showConnectConfigModal: false, // 数据库连接配置模态框
  databaseConnectionConfig: {} // 数据库连接配置信息
};

// 步骤表单字段数据源初始定义
export const stepFormFieldDataSourceList = {
  stepList: [],
  formList: [],
  formFieldList: []
};

// 步骤表单字段数据源初始定义
export const stepPublicAttStatusList = [
  { key: 'do', label: '待办时' },
  { key: 'done', label: '已办时' }
];

/**
 * 业务实例功能定义
 *
 * @param {key}  功能编码
 * @param {label}  功能名称
 * @param {value}  是否显示
 * @param {foldFlag}  功能折叠
 */
export const instFunDefineList = [
  { key: 'submit', label: '提交', value: false, foldFlag: false },
  { key: 'saveDraft', label: '暂存', value: false, foldFlag: false },
  { key: 'addTempSignUser', label: '临时增加经办人', value: false, foldFlag: false },
  { key: 'copyTo', label: '抄送', value: false, foldFlag: false },
  { key: 'sendBack', label: '退回', value: false, foldFlag: false },
  { key: 'entrust', label: '委托', value: false, foldFlag: false },
  { key: 'instLog', label: '日志', value: false, foldFlag: false },
  { key: 'procImage', label: '业务图', value: false, foldFlag: false },
  { key: 'freeSubmit', label: '自由跳转', value: false, foldFlag: false },
  { key: 'instEnd', label: '结束', value: false, foldFlag: false },
  { key: 'deleteFlow', label: '删除流程', value: false, foldFlag: false },
  // {key:"favorite", label: "收藏",value:false,  foldFlag: false},
  { key: 'holdUp', label: '挂起', value: false, foldFlag: false, disabled: true },
  { key: 'instInfo', label: '业务处理详情', value: false, foldFlag: false },
  // {key:"urge", label: "催办",value:false,  foldFlag: false},
  { key: 'print', label: '打印', value: false, foldFlag: false },
  { key: 'subscribeTo', label: '订阅动态', value: false, foldFlag: false, disabled: true }
];

/**
 * 步骤附件操作功能
 */
export const stepAppendEvents = [
  {
    key: 'sendMsg',
    label: '通知',
    children: [
      { key: 'stepUser', label: '指定步骤经办人' },
      { key: 'assignUser', label: '指定用户' }
      /* {key:"logicUser", label: "逻辑人员"} */
    ]
  },
  {
    key: 'copyTo',
    label: '抄送',
    children: [
      { key: 'stepUser', label: '指定步骤经办人' },
      { key: 'assignUser', label: '指定用户' }
      /* {key:"logicUser", label: "逻辑人员"} */
    ]
  },
  { key: 'startFlow', label: '启动业务' }
  /* {key:"executeInterface", label: "执行接口"},
  {key:"executeEVent", label: "执行事件"} */
];

/**
 * PC步骤条的显示位置
 */
export const pcStepShowPositionList = [
  { key: 'up', label: '上' },
  { key: 'down', label: '下' },
  { key: 'left', label: '左' },
  { key: 'right', label: '右' }
];

/**
 * PC步骤条的样式
 */
export const pcStepShowStyleList = [
  { key: '1', label: '默认' },
  { key: '2', label: '步骤1' },
  { key: '3', label: 'tab' }
];

// 公共列表头
export const columnSetList = [
  { key: 'sn', label: '流水号' },
  { key: 'name', label: '工作名称' },
  { key: 'userName', label: '发起人' },
  { key: 'startdate', label: '创建日期' },
  { key: 'urgency', label: '紧急程度' },
  { key: 'curstep', label: '办理步骤' },
  { key: 'status', label: '状态' },
  { key: 'action', label: '操作' }
];

export const dataStorageColumns = [
  { title: '#', scopedSlots: { customRender: 'serial' } },
  { title: '存储条件', dataIndex: 'operator', key: 'operator', scopedSlots: { customRender: 'operator' } },
  {
    title: '存储类型',
    dataIndex: 'storageValType',
    key: 'storageValType',
    scopedSlots: { customRender: 'storageValType' },
    width: '100px'
  },
  { title: '重写值', dataIndex: 'rewrite', key: 'rewrite', scopedSlots: { customRender: 'rewrite' }, width: '100px' },
  {
    dataIndex: 'saveTableTitle',
    key: 'saveTableTitle',
    scopedSlots: { customRender: 'saveTableTitle', title: 'saveTableTitleName' },
    width: '100px'
  },
  {
    title: '存储地址',
    dataIndex: 'storageAddress',
    key: 'storageAddress',
    width: '380px',
    scopedSlots: { customRender: 'storageAddress' }
  }
];

// 步骤表单字段数据存储
export const stepFormFieldDataStorage = {
  stepId: '',
  stepFormId: '',
  stepFormFieldId: '',
  formList: [],
  formFieldList: [],
  operator: '',
  valType: '',
  fixedValOne: '',
  fixedValTwo: '',
  stepIdOne: '',
  formIdOne: '',
  formFieldIdOne: '',
  formOneList: [],
  formFieldOneList: [],
  stepIdTwo: '',
  formIdTwo: '',
  formFieldIdTwo: '',
  formTwoList: [],
  formFieldTwoList: [],
  cellValOne: '',
  cellValTwo: '',
  storageValType: 'text',
  rewrite: false,
  storageAddress: '',
  saveTableTitle: false,
  fieldColumns: [{ fieldId: undefined, column: '', storageValType: 'text' }]
};

// 步骤人员组定义
export const stepUserGroupDefine = [
  { key: 'user', label: '指定用户' },
  { key: 'headOfDept', label: '指定部门负责人' },
  { key: 'deputyHeadOfDept', label: '指定部门副负责人' },
  { key: 'deptClerk', label: '指定部门文员' },
  { key: 'flowStarter', label: '业务发起人' },
  { key: 'starterSuperior', label: '发起人用户直接上级' },
  { key: 'starterDeptHead', label: '发起人所在部门负责人' },
  { key: 'starterDeptDeputyHead', label: '发起人所在部门副负责人' },
  { key: 'starterDeptClerk', label: '发起人所在部门文员' },
  { key: 'role', label: '指定角色' },
  { key: 'position', label: '指定职位' },
  { key: 'stepSponsor', label: '指定步骤的主办人' },
  { key: 'stepParticipant', label: '指定步骤的经办人' },
  { key: 'stepformUser', label: '指定步骤的表单字段设为人员' },
  { key: 'conditionUser', label: '条件用户' }
];

// 存储值类型
export const storageValTypeList = [
  { key: 'text', label: '文本' },
  { key: 'date', label: '日期时间' },
  { key: 'int', label: '数字' }
];

// 会议字段
export const meetingList = [
  { key: 'text', label: '文本' },
  { key: 'date', label: '日期时间' },
  { key: 'int', label: '数字' }
];
