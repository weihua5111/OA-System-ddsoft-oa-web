<script setup lang="ts">
/**
 * DataOperation - 数据操作组件
 *
 * 【对齐旧tr src/views/flow/dataOperation/index.vue 100%】
 *
 * 功能：
 * 1. 动作类型选择（指定按钮、业务被阅读/到达/离开/超时/首次提交意见时）
 * 2. 条件配置 - 当某步骤某表单某字段的值满足条件时执行动作
 * 3. 选择动作（新建一行数据库数据、编辑数据库数据、新建业务实体、编辑业务实体、创建数据库表）
 * 4. 数据库连接配置
 * 5. 表格数据编辑（字段映射、条件设置等）
 *
 * 【20250624】重新实现，修复空白问题，100%对齐旧tr
 */
import { type VNode, computed, h, ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NForm, NIcon, NInput, NSelect, useMessage } from 'naive-ui';
import { AddOutline, RemoveOutline } from '@vicons/ionicons5';
import debounce from 'lodash/debounce';
import { getCloums, getTables } from '@/api-legacy/databaseApi';
import { operators } from '../common/dict';
import { deepCloneOr } from '../common/deepClone';
import DatabaseConnectionConfig from '../components/DatabaseConnectionConfig.vue';
import LinkExpression from '../components/LinkExpression.vue';

// ==================== Props定义 ====================
/**
 * 【对齐旧tr Props定义】
 */
const props = defineProps<{
  /** 步骤列表 */
  stepList?: any[];
  /** 所有流程节点数据 */
  allFlowNodeData?: Record<string, any>;
  /** 模型ID */
  modelid?: string;
  /**
   * 流程配置数据
   *
   * 【20261013-P0-fix】放宽为 Array | Object：
   * 约定形态是数组（每项一张操作卡片），但父组件 ProcessDefSet 在后端 batch-get
   * 回填 dataOperationConfig 后，可能把对象形态直接透传进来。若这里只声明 Array，
   * Vue 会抛 "Invalid prop: type check failed ... Expected Array, got Object"，
   * 而组件内部 normalizeFlowSet 已能安全归一 —— 类型声明应反映真实契约，
   * 而不是靠一条必然触发的警告去提醒调用方。
   */
  flowSet?: any[] | Record<string, any>;
  /** 步骤附加功能定义列表（按钮列表） */
  stepAppendFunDefineList?: any[];
  /** 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion */
  procVersion?: number;
}>();

const emit = defineEmits<{
  (e: 'update:flowSet', val: any[]): void;
}>();

defineOptions({ name: 'DataOperation' });

const message = useMessage();

// ==================== 响应式数据 ====================
// 【对齐旧tr: flowSet数据流】
const flowSet = ref<any[]>([]);
// 20260805-P0-fix：步骤配置三元组隔离必需的 procVersion
const procVersionVal = ref<number>(props.procVersion && props.procVersion >= 1 ? props.procVersion : 1);

// 监听props.flowSet变化
// 【20260806-P1-fix #9】合并 4 个 watch 为 2 个，移除 deep:true（用 JSON.stringify 比较）
// 【20261013-P0-fix】两处修复：
//   1) props.flowSet 可能被传成普通对象（ProcessDefSet 的 curFlowNodeData.flowSet
//      在后端 batch-get 回填 dataOperationConfig 时拿到的是对象形态，而非约定的数组），
//      直接 structuredClone 会抛 DataCloneError（Proxy 不可克隆）且 prop 校验报
//      "Expected Array, got Object"。统一在 normalizeFlowSet 边界归一为数组。
//   2) structuredClone 无法克隆 Vue 响应式 Proxy —— 这是 DataCloneError 的直接原因。
//      flowSet 是纯 JSON 配置数据，改用 JSON 往返深拷贝（项目内既有惯例，见
//      ProcessDefSet.updateDataOperationConfigs）。
function normalizeFlowSet(input: unknown): any[] {
  if (Array.isArray(input)) return input;
  // 对象形态：优先取常见容器字段；都没有时按单条配置包一层数组，避免整块 Tab 空白
  if (input && typeof input === 'object') {
    const obj = input as Record<string, unknown>;
    for (const key of ['flowSet', 'dataOperation', 'list', 'items']) {
      if (Array.isArray(obj[key])) return obj[key] as any[];
    }
    if (Object.keys(obj).length > 0) return [obj];
  }
  return [];
}

/** 对响应式 Proxy 安全的深拷贝（structuredClone 不可用，见 common/deepClone.ts） */
function deepClone<T>(value: T): T {
  return deepCloneOr(value, [] as unknown as T);
}

watch(
  () => JSON.stringify(props.flowSet ?? null),
  () => {
    // 【对齐旧tr: 如果flowSet为空或undefined，初始化为一个空的操作卡片】
    const normalized = normalizeFlowSet(props.flowSet);
    if (normalized.length === 0) {
      flowSet.value = [createEmptyFlowSetItem()];
    } else {
      flowSet.value = deepClone(normalized);
    }
  },
  { immediate: true }
);

// 监听 flowSet 变化，同步到父组件（合并后唯一 watch）
// 【20260806-P1-fix #9】30ms debounce + 深拷贝，避免 deep watch + 父组件回流导致的 N² 循环
// 【20261013-P0-fix】emit 侧同样不能用 structuredClone：flowSet.value 是响应式数组，
// 原样 clone 抛 DataCloneError，改为 JSON 往返。
let _emitTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  flowSet,
  val => {
    // 2026-10-16 审计 N16：删光最后一张卡片时，这里原本补一张空卡片后直接 return，
    // 既不 emit 又把用户删掉的数组留在父缓存里 —— 界面上卡片"自己长回来了"，
    // 但保存出去的仍是删除前的旧数据。补一张空卡是合理的交互，缺的是 emit。
    if (val.length === 0) {
      flowSet.value = [createEmptyFlowSetItem()];
    }
    if (_emitTimer) clearTimeout(_emitTimer);
    _emitTimer = setTimeout(() => {
      emit('update:flowSet', deepClone(flowSet.value));
    }, 30);
  },
  { deep: true }
);

// 步骤列表
/**
 * 【关键修复】把 props.stepList（StepInfo[] 结构 {key, label}）转换为 NSelect 期望的 {label, value} 格式。
 * 之前直接 :options="stepList" / stepList.value 会让下拉打开后看不到任何选项，与 Bug 56 同根因。
 * （handoff render: NSelect 需要 label+value；StepInfo 是 key+label）
 */
const stepList = computed(() => {
  const raw = props.stepList || [];
  return raw.map((s: any) => ({
    label: s.label || s.stepName || s.name || s.key || s.stepId || s.id,
    value: s.key || s.stepId || s.id || s.value
  }));
});

// 所有节点数据
const allFlowNodeData = computed(() => props.allFlowNodeData || {});

// ==================== 初始化检查 ====================
/**
 * 初始化检查 - 确保至少有一个数据操作卡片
 * 【对齐旧tr: 确保flowSet不为空】
 */
function ensureFlowSetNotEmpty() {
  if (flowSet.value.length === 0) {
    flowSet.value = [createEmptyFlowSetItem()];
  }
}

// 立即检查并初始化
ensureFlowSetNotEmpty();

const fetching = ref(false);
// 【对齐旧tr: lastFetchId - 只取最后一次结果】
const lastFetchId = ref(0);
// 【对齐旧tr: dataSheet - 数据库表列表】
const dataSheet = ref<any[]>([]);
// 【对齐旧tr: selectType - 选择类型（condition/expressionTwo/expressionBetween/table）】
const selectType = ref('condition');
// 【对齐旧tr: selectIdx - 当前操作的卡片索引】
const selectIdx = ref(0);
// 【对齐旧tr: sheetIdx - 当前操作的数据库配置索引】
const sheetIdx = ref(0);

// LinkExpression弹窗引用
const linkExpressionModal = ref<any>(null);

// ==================== 选项列表定义 ====================
// 【对齐旧tr: valueTypes - 条件配置中的值类型选项】
const valueTypes = ref([
  { value: 'fixedVal', label: '固定值' },
  { value: 'formComponent', label: '表单字段' },
  { value: 'expression', label: '自动表达式' },
  { value: 'sql', label: 'SQL值' },
  { value: 'Interface', label: '接口值' }
]);

// 【对齐旧tr: editValueTypes - 编辑数据库数据时的值类型选项（多了entityField）】
const editValueTypes = ref([
  { value: 'fixedVal', label: '固定值' },
  { value: 'formComponent', label: '表单字段' },
  { value: 'expression', label: '自动表达式' },
  { value: 'sql', label: 'SQL值' },
  { value: 'Interface', label: '接口值' },
  { value: 'entityField', label: '实体字段' }
]);

// 【对齐旧tr: needList - 是否需要条件选项】
const needList = ref([
  { value: 1, label: '需要' },
  { value: 2, label: '不需要' }
]);

// 【对齐旧tr: actionList - 动作类型选项】
const actionList = ref([
  { value: 1, label: '指定按钮' },
  { value: 2, label: '业务被阅读时' },
  { value: 3, label: '业务到达时' },
  { value: 4, label: '业务离开时' },
  { value: 5, label: '业务超时时' },
  { value: 6, label: '本步骤首次提交意见时' }
]);

// 【对齐旧tr: movementList - 选择动作选项】
const movementList = ref([
  { value: 1, label: '新建一行数据库数据' },
  { value: 2, label: '编辑数据库数据' },
  { value: 3, label: '新建业务实体' },
  { value: 4, label: '编辑业务实体' },
  { value: 5, label: '创建数据库表' }
]);

// 【对齐旧tr: businessList - 业务实体类型选项】
const businessList = ref([
  { value: 1, label: '新建会议' },
  { value: 2, label: '新建账号' },
  { value: 3, label: '新建项目' },
  { value: 4, label: '新建任务' },
  { value: 5, label: '新建文章' },
  { value: 6, label: '新建业务业务' },
  { value: 7, label: '新建表单' },
  { value: 8, label: '新建合同' }
]);

// 【对齐旧tr: valueTypeList - 启动业务时发起人值来源类型选项】
const valueTypeList = ref([
  { value: 'formComponent', label: '表单字段' },
  { value: 'expression', label: '自动表达式' },
  { value: 'sql', label: 'SQL值' },
  { value: 'fixedVal', label: '固定值' },
  { value: 'businessForm', label: '业务表单字段' }
]);

// 【对齐旧tr: fieldTypeList - 字段类型选项】
const fieldTypeList = ref([
  { value: 'int', label: '数值类型' },
  { value: 'double', label: '小数类型' },
  { value: 'varcher', label: '字符串类型' },
  { value: 'text', label: '长字符串类型' },
  { value: 'datetime', label: '日期类型' }
]);

// ==================== 方法定义 ====================

/**
 * 【对齐旧tr: copyFlowSet - 添加数据操作卡片】
 * 创建一个新的数据操作卡片并添加到flowSet数组
 */
function copyFlowSet() {
  flowSet.value.push(createEmptyFlowSetItem());
}

/**
 * 【对齐旧tr: deleteflowSet - 删除数据操作卡片】
 * @param idx - 要删除的卡片索引
 */
function deleteflowSet(idx: number) {
  flowSet.value.splice(idx, 1);
  // 确保至少保留一个卡片
  if (flowSet.value.length === 0) {
    flowSet.value.push(createEmptyFlowSetItem());
  }
}

/**
 * 【对齐旧tr: createEmptyFlowSetItem - 创建空的数据操作卡片对象】
 * 100%对齐旧tr中的obj对象结构
 */
function createEmptyFlowSetItem() {
  return {
    // 【对齐旧tr: showConnectConfigModal - 数据库连接配置模态框显示状态】
    showConnectConfigModal: false,
    // 【对齐旧tr: databaseConnectionConfig - 数据库连接配置信息】
    databaseConnectionConfig: {},
    // 【对齐旧tr: valueType - 设置启动业务时发起人的值来源类型】
    valueType: '',
    // 【对齐旧tr: businessType - 业务实体类型】
    businessType: 1,
    // 【对齐旧tr: movement - 选择动作类型】
    movement: 1,
    // 【对齐旧tr: action - 动作类型】
    action: undefined,
    // 【对齐旧tr: button - 选择的按钮】
    button: undefined,
    // 【对齐旧tr: sheet - 数据表名称】
    sheet: undefined,
    // 【对齐旧tr: explain - 表说明】
    explain: '',
    // 【对齐旧tr: columns - 表格列配置】
    columns: [
      { title: '选择存值表单字段', align: 'center', dataIndex: 'formFields', key: 'formFields', width: 400 },
      { title: '选择被赋值数据库表字段', dataIndex: 'sqlField', key: 'sqlField', width: 180 },
      { title: '操作', dataIndex: 'action', key: 'action', width: 80 }
    ],
    // 【对齐旧tr: conditionList - 条件配置列表】
    conditionList: [createEmptyConditionItem()],
    // 【对齐旧tr: tableData - 表格数据列表】
    tableData: [createEmptyTableDataItem()]
  };
}

/**
 * 【对齐旧tr: createEmptyConditionItem - 创建空的条件配置对象】
 * 100%对齐旧tr中的conditionList item对象结构
 */
function createEmptyConditionItem() {
  return {
    // 是否需要条件
    isNeed: 1,
    // 步骤ID
    stepId: '',
    // 表单ID
    formId: '',
    // 表单字段ID
    formFieldId: '',
    // 表单列表
    formList: [],
    // 表单字段列表
    formFieldList: [],
    // 值类型
    valType: 'fixedVal',
    // 运算符
    operator: '',
    // 固定值
    fixedVal: '',
    // SQL值
    sqlVal: '',
    // 接口值
    InterfaceVal: '',
    // 表达式
    expression: '',
    // 第二个固定值（用于BETWEEN）
    fixedValTwo: '',
    // 第二个SQL值
    sqlValTwo: '',
    // 第二个接口值
    InterfaceValTwo: '',
    // 第二个表达式
    expressionTwo: '',
    // 第二步骤ID
    stepIdTwo: '',
    // 第二表单字段ID
    formFieldIdTwo: '',
    // 第二表单ID
    formIdTwo: '',
    // 第二表单列表
    formListTwo: [],
    // 第二表单字段列表
    formFieldListTwo: [],
    // BETWEEN步骤ID
    stepIdBetween: '',
    // BETWEEN表单ID
    formIdBetween: '',
    // BETWEEN表单字段ID
    formFieldIdBetween: '',
    // BETWEEN表单列表
    formListBetween: [],
    // BETWEEN表单字段列表
    formFieldListBetween: []
  };
}

/**
 * 【对齐旧tr: createEmptyTableDataItem - 创建空的表格数据对象】
 * 100%对齐旧tr中的tableData item对象结构
 */
function createEmptyTableDataItem() {
  return {
    // 步骤ID
    stepId: '',
    // 表单ID
    stepFormId: '',
    // 表单字段ID
    stepFormFieldId: '',
    // 表单列表
    formList: [],
    // 表单字段列表
    formFieldList: [],
    // 数据筛选步骤ID
    stepIdTwo: '',
    // 第二个表单ID
    stepFormIdTwo: '',
    // 第二个表单列表
    formListTwo: [],
    // 第二个表单字段列表
    formFieldListTwo: '',
    // 第二个表单字段ID
    stepFormFieldIdTwo: '',
    // 字段列表
    fieldList: [],
    // 字段值
    fieldVal: '',
    // SQL字段值
    sqlfieldVal: '',
    // SQL字段列表
    sqlfieldList: [],
    // 表达式
    expression: '',
    // BETWEEN表达式
    expressionBetween: '',
    // 运算符
    operator: '',
    // 值类型
    valType: 'fixedVal',
    // 固定值
    fixedVal: '',
    // 第二个固定值
    fixedValTwo: '',
    // SQL值
    sqlVal: '',
    // 第二个SQL值
    sqlValTwo: '',
    // 接口值
    InterfaceVal: '',
    // 第二个接口值
    InterfaceValTwo: '',
    // 第三个步骤ID
    stepIdThree: '',
    // 第三个表单ID
    stepFormIdThree: '',
    // 第三个表单列表
    formListThree: [],
    // 第三个表单字段列表
    stepFormFieldListThree: [],
    // 第三个表单字段ID
    stepFormFieldIdThree: '',
    // BETWEEN步骤ID
    stepIdBetween: '',
    // BETWEEN表单ID
    stepFormIdBetween: '',
    // BETWEEN表单列表
    formListBetween: [],
    // BETWEEN表单字段列表
    stepFormFieldListBetween: [],
    // BETWEEN表单字段ID
    stepFormFieldIdBetween: '',
    // 实体字段值
    entityFieldVal: '',
    // BETWEEN实体字段值
    entityFieldValBetween: '',
    // 表字段名
    fieldName: '',
    // 表字段类型
    fieldType: '',
    // 表字段长度
    fieldLength: '',
    // 表字段说明
    fieldExplain: '',
    // 字段步骤ID
    fieldStepId: '',
    // 字段表单列表
    fieldFormList: [],
    // 字段表单字段列表
    fieldFormFieldList: [],
    // 字段步骤表单ID
    fieldStepFormId: '',
    // 字段步骤表单字段ID
    fieldStepFormFieldId: ''
  };
}

/**
 * 【对齐旧tr: showConfigModal - 显示数据库连接配置弹窗】
 * @param idx - 卡片索引
 */
function showConfigModal(idx: number) {
  sheetIdx.value = idx;
  flowSet.value[idx].showConnectConfigModal = true;
}

/**
 * 【对齐旧tr: confirm - 确认数据库连接配置】
 * @param data - 数据库配置数据
 */
function confirm(data: any) {
  flowSet.value[sheetIdx.value].databaseConnectionConfig = data;
}

/**
 * 【对齐旧tr: doSearchList - 搜索数据库表列表】
 * @param value - 搜索关键字
 */
const doSearchList = (value: string) => {
  dataSheet.value = [];
  fetching.value = true;
  lastFetchId.value += 1;
  const fetchId = lastFetchId.value;
  const data = flowSet.value[sheetIdx.value]?.databaseConnectionConfig;
  if (!data || !data.url) {
    fetching.value = false;
    message.warning('请先配置数据库连接');
    return;
  }
  getTables({
    drive: data.dataSource,
    url: data.url,
    name: data.user,
    password: data.password,
    dataName: data.database,
    key: value
  })
    .then((res: any) => {
      // 【对齐旧tr: for fetch callback order，只取最后一次结果】
      if (fetchId !== lastFetchId.value) {
        return;
      }
      fetching.value = false;
      if (res.code == 0) {
        dataSheet.value = res.data || [];
      } else {
        message.error('请测试连接是否正常');
      }
    })
    .catch(() => {
      fetching.value = false;
      message.error('请测试连接是否正常');
      dataSheet.value = [];
    });
};

// 【对齐旧tr: fetchBankName - 防抖搜索】
const fetchBankName = debounce(doSearchList, 800);

/**
 * 【对齐旧tr: sheetFocus - 表获取焦点时加载表列表】
 * @param index - 卡片索引
 */
const sheetFocus = (index: number) => {
  sheetIdx.value = index;
  doSearchList('');
};

/**
 * 【对齐旧tr: changeSheet - 切换数据库表】
 * @param value - 表名
 * @param index - 卡片索引
 */
const changeSheet = (value: string, index: number) => {
  sheetIdx.value = index;
  const data = flowSet.value[sheetIdx.value]?.databaseConnectionConfig;
  if (!data || !data.url) {
    message.error('请设置连接');
    return;
  }
  getCloums({
    drive: data.dataSource,
    url: data.url,
    name: data.user,
    password: data.password,
    dataName: data.database,
    table: value
  })
    .then((res: any) => {
      if (res.code == 0) {
        const tableData = flowSet.value[sheetIdx.value]?.tableData;
        if (tableData) {
          for (const i in tableData) {
            tableData[i].sqlfieldList = res.data;
          }
        }
      }
    })
    .catch(() => {
      message.error('请设置连接');
    });
};

/**
 * 【对齐旧tr: changeMotion - 选择动作】
 * @param val - 动作类型值
 * @param idx - 卡片索引
 *
 * 根据动作类型切换表格列配置：
 * 1-新建一行数据库数据：formFields + sqlField + action
 * 2-编辑数据库数据：formFields + sqlField + setDataScreen + action
 * 3-新建业务实体：formFields + assignment + action
 * 4-编辑业务实体：formFields + assignment + setDataScreen + action
 * 5-创建数据库表：formFields + (fieldName/fieldNotes/fieldType/fieldLength/fieldExplain) + action
 */
const changeMotion = (val: number, idx: number) => {
  if (val == 1) {
    // 【对齐旧tr: 新建一行数据库数据】
    flowSet.value[idx].columns = [
      { title: '选择存值表单字段', align: 'center', dataIndex: 'formFields', key: 'formFields', width: 400 },
      { title: '选择被赋值数据库表字段', dataIndex: 'sqlField', key: 'sqlField', width: 180 },
      { title: '操作', dataIndex: 'action', key: 'action', width: 80 }
    ];
  } else if (val == 2) {
    // 【对齐旧tr: 编辑数据库数据】
    flowSet.value[idx].columns = [
      { title: '选择存值表单字段', align: 'center', dataIndex: 'formFields', key: 'formFields', width: 400 },
      { title: '选择被编辑的数据库表字段', dataIndex: 'sqlField', key: 'sqlField', width: 180 },
      { title: '设置数据筛选', dataIndex: 'setDataScreen', key: 'setDataScreen', width: 800 },
      { title: '操作', dataIndex: 'action', key: 'action', width: 80 }
    ];
  } else if (val == 3) {
    // 【对齐旧tr: 新建业务实体】
    flowSet.value[idx].columns = [
      { title: '选择新建时默认值来源', align: 'center', dataIndex: 'formFields', key: 'formFields', width: 400 },
      { title: '选择被默认赋值的字段', dataIndex: 'assignment', key: 'assignment', width: 400 },
      { title: '操作', dataIndex: 'action', key: 'action', width: 80 }
    ];
  } else if (val == 4) {
    // 【对齐旧tr: 编辑业务实体】
    flowSet.value[idx].columns = [
      { title: '选择编辑时默认值来源', align: 'center', dataIndex: 'formFields', key: 'formFields', width: 400 },
      { title: '选择被修改的字段', dataIndex: 'assignment', key: 'assignment', width: 400 },
      { title: '设置数据筛选', dataIndex: 'setDataScreen', key: 'setDataScreen', width: 800 },
      { title: '操作', dataIndex: 'action', key: 'action', width: 80 }
    ];
  } else if (val == 5) {
    // 【对齐旧tr: 创建数据库表】
    flowSet.value[idx].columns = [
      { title: '选择存值表单字段', align: 'center', dataIndex: 'formFields', key: 'formFields', width: 400 },
      {
        title: '设计数据库列属性',
        children: [
          { title: '设置表字段名', dataIndex: 'fieldName', key: 'fieldName', width: 120 },
          { title: '设置表字段备注', dataIndex: 'fieldNotes', key: 'fieldNotes', width: 120 },
          { title: '设置字段类型', dataIndex: 'fieldType', key: 'fieldType', width: 120 },
          { title: '设置长度', dataIndex: 'fieldLength', key: 'fieldLength', width: 100 },
          { title: '字段说明', dataIndex: 'fieldExplain', key: 'fieldExplain', width: 120 }
        ]
      },
      { title: '操作', dataIndex: 'action', key: 'action', width: 80 }
    ];
  }
};

/**
 * 【对齐旧tr: changeOperators - 选择运算符】
 */
const changeOperators = (_e: any, _operator: string, _index: number) => {};

/**
 * 【对齐旧tr: changeValueTypes - 选择值类型】
 */
const changeValueTypes = (_type: string, _valueType: string, _index: number, _idx?: number) => {};

/**
 * 【对齐旧tr: copyOperation - 条件配置中复制一行】
 * @param idx - 卡片索引
 * @param _index - 条件行索引
 */
const copyOperation = (idx: number, _index: number) => {
  flowSet.value[idx].conditionList.push(createEmptyConditionItem());
};

/**
 * 【对齐旧tr: deleteStepRouter - 删除条件配置行】
 * @param idx - 卡片索引
 * @param index - 条件行索引
 */
const deleteStepRouter = (idx: number, index: number) => {
  flowSet.value[idx].conditionList.splice(index, 1);
  // 确保至少保留一行条件
  if (flowSet.value[idx].conditionList.length === 0) {
    flowSet.value[idx].conditionList.push(createEmptyConditionItem());
  }
};

/**
 * 【对齐旧tr: changeStep - 选择步骤（条件配置第一组）】
 * @param stepId - 步骤ID
 * @param index - 条件行索引
 * @param idx - 卡片索引
 */
const changeStep = (stepId: string, index: number, idx: number) => {
  flowSet.value[idx].conditionList[index].formId = '';
  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) return;
  const formArr = flowNodeData.form?.formList;
  if (formArr != undefined && formArr != null) {
    const formList: any[] = [];
    const formFieldList: any[] = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        if (i == '0') {
          flowSet.value[idx].conditionList[index].formId = key;
          const fields = formArr[i].fields;
          for (const j in fields) {
            formFieldList.push({ label: fields[j].fieldName, value: fields[j].fieldId });
          }
          const formFieldId = flowSet.value[idx].conditionList[index].formFieldId;
          if (formFieldId == '') {
            flowSet.value[idx].conditionList[index].formFieldId = fields[0].fieldId;
          }
          flowSet.value[idx].conditionList[index].formFieldList = formFieldList;
        }
        formList.push({ label: formArr[i].formName, value: key });
      }
    }
    flowSet.value[idx].conditionList[index].formList = formList;
  }
};

/**
 * updateConfig - 仅用于 NSelect 等表单控件的 @update:value 回调
 * 因为有 watch(flowSet, deep:true) 监听，修改 flowSet 任意字段会自动同步到父组件
 * 此函数无需做任何操作，仅作为占位让模板 @update:value="updateConfig" 通过编译/运行时不报"未定义"
 */
function updateConfig() {
  // noop: 依赖 watcher(flowSet, deep:true) 自动 emit
}

/**
 * 【对齐旧tr: changeStepValTwo - 选择步骤2（条件配置第二组-表单字段）】
 * @param stepId - 步骤ID
 * @param index - 条件行索引
 * @param idx - 卡片索引
 */
const changeStepValTwo = (stepId: string, index: number, idx: number) => {
  flowSet.value[idx].conditionList[index].formIdTwo = '';
  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) return;
  const formArr = flowNodeData.form?.formList;
  if (formArr != undefined && formArr != null) {
    const formList: any[] = [];
    const formFieldList: any[] = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        if (i == '0') {
          flowSet.value[idx].conditionList[index].formIdTwo = key;
          const fields = formArr[i].fields;
          for (const j in fields) {
            formFieldList.push({ label: fields[j].fieldName, value: fields[j].fieldId });
          }
          const formFieldIdTwo = flowSet.value[idx].conditionList[index].formFieldIdTwo;
          if (formFieldIdTwo == '' || formFieldIdTwo == null) {
            flowSet.value[idx].conditionList[index].formFieldIdTwo = fields[0].fieldId;
          }
          flowSet.value[idx].conditionList[index].formFieldListTwo = formFieldList;
        }
        formList.push({ label: formArr[i].formName, value: key });
      }
    }
    flowSet.value[idx].conditionList[index].formListTwo = formList;
  }
};

/**
 * 【对齐旧tr: changeStepValBetween - 选择步骤Between（条件配置第三组-BETWEEN）】
 * @param stepId - 步骤ID
 * @param index - 条件行索引
 * @param idx - 卡片索引
 */
const changeStepValBetween = (stepId: string, index: number, idx: number) => {
  flowSet.value[idx].conditionList[index].formIdBetween = '';
  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) return;
  const formArr = flowNodeData.form?.formList;
  if (formArr != undefined && formArr != null) {
    const formList: any[] = [];
    const formFieldList: any[] = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        if (i == '0') {
          flowSet.value[idx].conditionList[index].formIdBetween = key;
          const fields = formArr[i].fields;
          for (const j in fields) {
            formFieldList.push({ label: fields[j].fieldName, value: fields[j].fieldId });
          }
          const formFieldIdBetween = flowSet.value[idx].conditionList[index].formFieldIdBetween;
          if (formFieldIdBetween == '' || formFieldIdBetween == null) {
            flowSet.value[idx].conditionList[index].formFieldIdBetween = fields[0].fieldId;
          }
          flowSet.value[idx].conditionList[index].formFieldListBetween = formFieldList;
        }
        formList.push({ label: formArr[i].formName, value: key });
      }
    }
    flowSet.value[idx].conditionList[index].formListBetween = formList;
  }
};

/**
 * 【对齐旧tr: copyTableData - 表格数据中复制一行】
 * @param idx - 卡片索引
 * @param _index - 表格数据行索引
 */
const copyTableData = (idx: number, _index: number) => {
  const newItem = createEmptyTableDataItem();
  newItem.sqlfieldList = flowSet.value[idx].tableData[0]?.sqlfieldList || [];
  flowSet.value[idx].tableData.push(newItem);
};

/**
 * 【对齐旧tr: deleteTableData - 表格数据中删除一行】
 * @param idx - 卡片索引
 * @param index - 表格数据行索引
 */
const deleteTableData = (idx: number, index: number) => {
  flowSet.value[idx].tableData.splice(index, 1);
  // 确保至少保留一行数据
  if (flowSet.value[idx].tableData.length === 0) {
    flowSet.value[idx].tableData.push(createEmptyTableDataItem());
  }
};

/**
 * 【对齐旧tr: changeTableStep - 表格数据中选择步骤】
 * @param stepId - 步骤ID
 * @param index - 表格数据行索引
 * @param type - 类型（1/2/3/4/Between）
 * @param idx - 卡片索引
 */
const changeTableStep = (stepId: string, index: number, type: number | string, idx: number) => {
  // 【对齐旧tr: 根据type清空对应的表单ID】
  if (type == 1) {
    flowSet.value[idx].tableData[index].stepFormId = '';
  } else if (type == 2) {
    flowSet.value[idx].tableData[index].stepFormIdTwo = '';
  } else if (type == 3) {
    flowSet.value[idx].tableData[index].stepFormIdThree = '';
  } else if (type == 4) {
    flowSet.value[idx].tableData[index].fieldStepFormId = '';
  } else if (type == 'Between') {
    flowSet.value[idx].tableData[index].stepFormIdBetween = '';
  }

  const flowNodeData = allFlowNodeData.value[stepId];
  if (flowNodeData == undefined) {
    // 【对齐旧tr: 如果节点数据为空，清空相关字段并返回】
    if (type == 1) {
      flowSet.value[idx].tableData[index].formList = [];
      flowSet.value[idx].tableData[index].formFieldList = [];
      flowSet.value[idx].tableData[index].formId = '';
      flowSet.value[idx].tableData[index].formFieldId = '';
    } else if (type == 2) {
      flowSet.value[idx].tableData[index].formListTwo = [];
      flowSet.value[idx].tableData[index].formFieldListTwo = [];
      flowSet.value[idx].tableData[index].stepFormIdTwo = '';
      flowSet.value[idx].tableData[index].stepFormFieldIdTwo = '';
    } else if (type == 3) {
      flowSet.value[idx].tableData[index].formListThree = [];
      flowSet.value[idx].tableData[index].stepFormFieldListThree = [];
      flowSet.value[idx].tableData[index].stepFormIdThree = '';
      flowSet.value[idx].tableData[index].stepFormFieldIdThree = '';
    } else if (type == 4) {
      flowSet.value[idx].tableData[index].fieldFormList = [];
      flowSet.value[idx].tableData[index].fieldFormFieldList = [];
      flowSet.value[idx].tableData[index].fieldStepFormId = '';
      flowSet.value[idx].tableData[index].fieldStepFormFieldId = '';
    } else if (type == 'Between') {
      flowSet.value[idx].tableData[index].formListBetween = [];
      flowSet.value[idx].tableData[index].formFieldListBetween = [];
      flowSet.value[idx].tableData[index].formIdBetween = '';
      flowSet.value[idx].tableData[index].formFieldIdBetween = '';
    }
    return;
  }

  const formArr = flowNodeData.form?.formList;
  if (formArr != undefined && formArr != null) {
    const formList: any[] = [];
    const formFieldList: any[] = [];
    for (const i in formArr) {
      if (formArr[i].defaultForm) {
        const key = `${formArr[i].formId}.${formArr[i].formVersion}`;
        if (i == '0') {
          // 【对齐旧tr: 根据type设置对应的表单ID】
          if (type == 1) {
            flowSet.value[idx].tableData[index].stepFormId = key;
          } else if (type == 2) {
            flowSet.value[idx].tableData[index].stepFormIdTwo = key;
          } else if (type == 3) {
            flowSet.value[idx].tableData[index].stepFormIdThree = key;
          } else if (type == 4) {
            flowSet.value[idx].tableData[index].fieldStepFormId = key;
          } else if (type == 'Between') {
            flowSet.value[idx].tableData[index].stepFormIdBetween = key;
          }

          const fields = formArr[i].fields;
          if (fields && fields.length > 0) {
            for (const j in fields) {
              formFieldList.push({ label: fields[j].fieldName, value: fields[j].fieldId });
            }
            // 【对齐旧tr: 根据type设置对应的表单字段ID】
            if (type == 1) {
              const stepFormFieldId = flowSet.value[idx].tableData[index].stepFormFieldId;
              if (stepFormFieldId == '' || typeof stepFormFieldId === 'undefined') {
                flowSet.value[idx].tableData[index].stepFormFieldId = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].formFieldList = formFieldList;
            } else if (type == 2) {
              const stepFormFieldIdTwo = flowSet.value[idx].tableData[index].stepFormFieldIdTwo;
              if (stepFormFieldIdTwo == '' || typeof stepFormFieldIdTwo === 'undefined') {
                flowSet.value[idx].tableData[index].stepFormFieldIdTwo = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].formFieldListTwo = formFieldList;
            } else if (type == 3) {
              const stepFormFieldIdThree = flowSet.value[idx].tableData[index].stepFormFieldIdThree;
              if (stepFormFieldIdThree == '' || typeof stepFormFieldIdThree === 'undefined') {
                flowSet.value[idx].tableData[index].stepFormFieldIdThree = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].stepFormFieldListThree = formFieldList;
            } else if (type == 4) {
              const fieldStepFormFieldId = flowSet.value[idx].tableData[index].fieldStepFormFieldId;
              if (fieldStepFormFieldId == '' || typeof fieldStepFormFieldId === 'undefined') {
                flowSet.value[idx].tableData[index].fieldStepFormFieldId = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].stepFormFieldListThree = formFieldList;
            } else if (type == 'Between') {
              const stepFormFieldIdBetween = flowSet.value[idx].tableData[index].stepFormFieldIdBetween;
              if (stepFormFieldIdBetween == '' || typeof stepFormFieldIdBetween === 'undefined') {
                flowSet.value[idx].tableData[index].stepFormFieldIdBetween = fields[0].fieldId;
              }
              flowSet.value[idx].tableData[index].stepFormFieldListBetween = formFieldList;
            }
          }
        }
        formList.push({ label: formArr[i].formName, value: key });
      }
    }
    // 【对齐旧tr: 根据type设置对应的表单列表】
    if (type == 1) {
      flowSet.value[idx].tableData[index].formList = formList;
    } else if (type == 2) {
      flowSet.value[idx].tableData[index].formListTwo = formList;
    } else if (type == 3) {
      flowSet.value[idx].tableData[index].formListThree = formList;
    } else if (type == 4) {
      flowSet.value[idx].tableData[index].fieldFormList = formList;
    } else if (type == 'Between') {
      flowSet.value[idx].tableData[index].formListBetween = formList;
    }
  }
};

/**
 * 【对齐旧tr: changeField - 字段变更】
 */
const changeField = () => {};

/**
 * 更新表格行的字段值 - 确保响应式更新
 * @param row - 表格行数据
 * @param field - 字段名
 * @param value - 新值
 */
function updateRowField(row: any, field: string, value: any) {
  row[field] = value;
  // 强制触发响应式更新
  flowSet.value.forEach((card: any) => {
    card.tableData.forEach((item: any) => {
      if (item === row) {
        card.tableData.splice(0, 0);
      }
    });
  });
}

/**
 * 【对齐旧tr: setLinkExp - 确认表达式】
 * @param values - 表达式数据，包含index和linkExpression
 */
const setLinkExp = (values: any) => {
  const index = values.index;
  const linkExpressionValue = values.linkExpression;
  if (selectType.value == 'condition') {
    flowSet.value[selectIdx.value].conditionList[index].expression = linkExpressionValue;
  } else if (selectType.value == 'expressionTwo') {
    flowSet.value[selectIdx.value].conditionList[index].expressionTwo = linkExpressionValue;
  } else if (selectType.value == 'expressionBetween') {
    flowSet.value[selectIdx.value].tableData[index].expressionBetween = linkExpressionValue;
  } else {
    flowSet.value[selectIdx.value].tableData[index].expression = linkExpressionValue;
  }
};

/**
 * 【对齐旧tr: showLinkExpression - 打开表达式弹窗】
 * @param index - 数据行索引
 * @param type - 类型（condition/expressionTwo/expressionBetween/table）
 * @param idx - 卡片索引
 */
const showLinkExpression = (index: number, type: string, idx: number) => {
  selectType.value = type;
  selectIdx.value = idx;
  let expression = '';
  if (type == 'condition') {
    expression = flowSet.value[idx].conditionList[index].expression;
  } else if (type == 'expressionTwo') {
    expression = flowSet.value[idx].conditionList[index].expressionTwo;
  } else if (type == 'expressionBetween') {
    expression = flowSet.value[idx].tableData[index].expressionBetween;
  } else {
    expression = flowSet.value[idx].tableData[index].expression;
  }
  linkExpressionModal.value?.initData(props.modelid, index, expression, procVersionVal.value);
};

/**
 * 【对齐旧tr: selectBusiness - 选择业务实体】
 * @param value - 业务实体类型值
 * @param idx - 卡片索引
 */
const selectBusiness = (value: any, idx: number) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

/**
 * 【对齐旧tr: filterOption - 过滤选项】
 */
const filterOption = (input: string, option: any) => {
  return (option.label as string).toLowerCase().includes(input.toLowerCase());
};

// ==================== 表格列渲染函数 ====================
// 【对齐旧tr: 使用render函数实现自定义列】

/**
 * 【对齐旧tr: renderFormFields - 渲染选择存值表单字段列】
 */
function renderFormFields(row: any, index: number, idx: number) {
  return h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, [
    h(NSelect, {
      placeholder: '请选择步骤',
      style: { width: '120px' },
      value: row.stepId,
      options: stepList.value,
      'on-update:value': (val: string) => {
        updateRowField(row, 'stepId', val);
        changeTableStep(val, index, 1, idx);
      },
      clearable: true,
      filterable: true,
      size: 'small'
    }),
    h(NSelect, {
      placeholder: '选择表单',
      style: { width: '120px' },
      value: row.stepFormId,
      options: row.formList || [],
      'on-update:value': (val: string) => {
        updateRowField(row, 'stepFormId', val);
      },
      clearable: true,
      filterable: true,
      size: 'small'
    }),
    h(NSelect, {
      placeholder: '选择字段',
      style: { width: '120px' },
      value: row.stepFormFieldId,
      options: row.formFieldList || [],
      'on-update:value': (val: string) => {
        updateRowField(row, 'stepFormFieldId', val);
      },
      clearable: true,
      filterable: true,
      size: 'small'
    })
  ]);
}

/**
 * 【对齐旧tr: renderSqlField - 渲染选择数据库表字段列】
 */
function renderSqlField(row: any) {
  return h(NSelect, {
    placeholder: '请选择字段',
    style: { width: '140px' },
    value: row.sqlfieldVal,
    options: (row.sqlfieldList || []).map((i: any) => ({
      label: i['COLUMNS.COLUMN_NAME'],
      value: i['COLUMNS.COLUMN_NAME']
    })),
    'on-update:value': (val: any) => {
      updateRowField(row, 'sqlfieldVal', val);
    },
    clearable: true,
    filterable: true,
    size: 'small'
  });
}

/**
 * 【对齐旧tr: renderAssignment - 渲染选择被默认赋值的字段列】
 */
function renderAssignment(row: any, index: number, idx: number) {
  // 【对齐旧tr: 当businessType为6时，显示步骤/表单/字段选择】
  if (flowSet.value[idx]?.businessType == 6) {
    return h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, [
      h(NSelect, {
        placeholder: '请选择步骤',
        style: { width: '120px' },
        value: row.fieldStepId,
        options: stepList.value,
        'on-update:value': (val: string) => {
          updateRowField(row, 'fieldStepId', val);
          changeTableStep(val, index, 4, idx);
        },
        clearable: true,
        filterable: true,
        size: 'small'
      }),
      h(NSelect, {
        placeholder: '选择表单',
        style: { width: '120px' },
        value: row.fieldStepFormId,
        options: row.fieldFormList || [],
        'on-update:value': (val: string) => {
          updateRowField(row, 'fieldStepFormId', val);
        },
        clearable: true,
        filterable: true,
        size: 'small'
      }),
      h(NSelect, {
        placeholder: '请选择字段',
        style: { width: '120px' },
        value: row.fieldStepFormFieldId,
        options: row.fieldFormFieldList || [],
        'on-update:value': (val: string) => {
          updateRowField(row, 'fieldStepFormFieldId', val);
          changeField();
        },
        clearable: true,
        filterable: true,
        size: 'small'
      })
    ]);
  }
  return h(NSelect, {
    placeholder: '请选择字段',
    style: { width: '140px' },
    value: row.fieldVal,
    options: row.fieldList || [],
    'on-update:value': (val: string) => {
      updateRowField(row, 'fieldVal', val);
    },
    clearable: true,
    filterable: true,
    size: 'small'
  });
}

/**
 * 【对齐旧tr: renderSetDataScreen - 渲染设置数据筛选列】
 */
function renderSetDataScreen(row: any, index: number, idx: number, movement: number) {
  const children: VNode[] = [
    // 步骤选择
    h(NSelect, {
      placeholder: '请选择步骤',
      style: { width: '120px' },
      value: row.stepIdTwo,
      options: stepList.value,
      'on-update:value': (val: string) => {
        updateRowField(row, 'stepIdTwo', val);
        changeTableStep(val, index, 2, idx);
      },
      clearable: true,
      filterable: true,
      size: 'small'
    }),
    // 表单选择
    h(NSelect, {
      placeholder: '选择表单',
      style: { width: '120px' },
      value: row.stepFormIdTwo,
      options: row.formListTwo || [],
      'on-update:value': (val: string) => {
        updateRowField(row, 'stepFormIdTwo', val);
      },
      clearable: true,
      filterable: true,
      size: 'small'
    }),
    // 字段选择
    h(NSelect, {
      placeholder: '请选择字段',
      style: { width: '100px' },
      value: row.stepFormFieldIdTwo,
      options: row.formFieldListTwo || [],
      'on-update:value': (val: string) => {
        updateRowField(row, 'stepFormFieldIdTwo', val);
        changeField();
      },
      clearable: true,
      filterable: true,
      size: 'small'
    }),
    // "的值"标签
    h('span', { style: { marginLeft: '4px' } }, '的值'),
    // 运算符选择
    h(NSelect, {
      placeholder: '选择运算符',
      style: { width: '100px', marginLeft: '4px' },
      value: row.operator,
      options: operators,
      'on-update:value': (val: string) => {
        updateRowField(row, 'operator', val);
        changeOperators('stepRouter', val, index);
      },
      clearable: true,
      filterable: true,
      size: 'small'
    }),
    // 值类型选择
    h(NSelect, {
      placeholder: '请选择表达式',
      style: { width: '100px' },
      value: row.valType,
      options: movement == 2 ? editValueTypes.value : valueTypes.value,
      'on-update:value': (val: string) => {
        updateRowField(row, 'valType', val);
        changeValueTypes('stepRouter', val, index);
      },
      clearable: true,
      filterable: true,
      size: 'small'
    })
  ];

  // 【对齐旧tr: BETWEEN 值1】
  if (row.operator == 'BETWEEN') {
    children.push(h('span', { style: { marginLeft: '4px' } }, ' 值1： '));
  }

  // 【对齐旧tr: 根据valType渲染值输入】
  if (row.valType == 'fixedVal') {
    children.push(
      h(NInput, {
        placeholder: '输入固定值',
        style: { width: '120px' },
        value: row.fixedVal,
        'on-update:value': (val: string) => {
          updateRowField(row, 'fixedVal', val);
        },
        size: 'small'
      })
    );
  } else if (row.valType == 'sql') {
    children.push(
      h(NInput, {
        placeholder: '输入SQL值',
        style: { width: '120px' },
        value: row.sqlVal,
        'on-update:value': (val: string) => {
          updateRowField(row, 'sqlVal', val);
        },
        size: 'small'
      })
    );
  } else if (row.valType == 'Interface') {
    children.push(
      h(NInput, {
        placeholder: '输入接口值',
        style: { width: '120px' },
        value: row.InterfaceVal,
        'on-update:value': (val: string) => {
          updateRowField(row, 'InterfaceVal', val);
        },
        size: 'small'
      })
    );
  }

  // 【对齐旧tr: 表单字段类型 - 显示步骤/表单/字段选择】
  if (row.valType == 'formComponent') {
    children.push(
      h('div', { style: { marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '4px' } }, [
        h(NSelect, {
          placeholder: '选择步骤',
          style: { width: '120px' },
          value: row.stepIdThree,
          options: stepList.value,
          'on-update:value': (val: string) => {
            updateRowField(row, 'stepIdThree', val);
            changeTableStep(val, index, 3, idx);
          },
          clearable: true,
          filterable: true,
          size: 'small'
        }),
        h(NSelect, {
          placeholder: '选择表单',
          style: { width: '120px' },
          value: row.stepFormIdThree,
          options: row.formListThree || [],
          'on-update:value': (val: string) => {
            updateRowField(row, 'stepFormIdThree', val);
          },
          clearable: true,
          filterable: true,
          size: 'small'
        }),
        h(NSelect, {
          placeholder: '选择字段',
          style: { width: '100px' },
          value: row.stepFormFieldIdThree,
          options: row.stepFormFieldListThree || [],
          'on-update:value': (val: string) => {
            updateRowField(row, 'stepFormFieldIdThree', val);
          },
          clearable: true,
          filterable: true,
          size: 'small'
        })
      ])
    );
  }

  // 【对齐旧tr: 表达式类型 - 显示只读输入框，点击打开表达式弹窗】
  if (row.valType == 'expression') {
    children.push(
      h(NInput, {
        placeholder: '输入表达式',
        style: { width: '120px', marginTop: '4px' },
        value: row.expression,
        readonly: true,
        onClick: () => showLinkExpression(index, 'table', idx),
        size: 'small'
      })
    );
  }

  // 【对齐旧tr: 实体字段类型 - 只在movement==2时显示】
  if (movement == 2 && row.valType == 'entityField') {
    children.push(
      h(NSelect, {
        placeholder: '请选择字段',
        style: { width: '140px' },
        value: row.entityFieldVal,
        options: (row.sqlfieldList || []).map((i: any) => ({
          label: i['COLUMNS.COLUMN_NAME'],
          value: i['COLUMNS.COLUMN_NAME']
        })),
        'on-update:value': (val: string) => {
          updateRowField(row, 'entityFieldVal', val);
        },
        clearable: true,
        filterable: true,
        size: 'small'
      })
    );
  }

  // 【对齐旧tr: BETWEEN 值2】
  if (row.operator == 'BETWEEN') {
    children.push(h('span', { style: { marginLeft: '4px' } }, ' 与 值2： '));

    if (row.valType == 'fixedVal') {
      children.push(
        h(NInput, {
          placeholder: '输入固定值',
          style: { width: '120px' },
          value: row.fixedValTwo,
          'on-update:value': (val: string) => {
            updateRowField(row, 'fixedValTwo', val);
          },
          size: 'small'
        })
      );
    } else if (row.valType == 'sql') {
      children.push(
        h(NInput, {
          placeholder: '输入SQL值',
          style: { width: '120px' },
          value: row.sqlValTwo,
          'on-update:value': (val: string) => {
            updateRowField(row, 'sqlValTwo', val);
          },
          size: 'small'
        })
      );
    } else if (row.valType == 'Interface') {
      children.push(
        h(NInput, {
          placeholder: '输入接口值',
          style: { width: '120px' },
          value: row.InterfaceValTwo,
          'on-update:value': (val: string) => {
            updateRowField(row, 'InterfaceValTwo', val);
          },
          size: 'small'
        })
      );
    }

    if (row.valType == 'formComponent') {
      children.push(
        h('div', { style: { marginTop: '4px', display: 'flex', flexWrap: 'wrap', gap: '4px' } }, [
          h(NSelect, {
            placeholder: '选择步骤',
            style: { width: '120px' },
            value: row.stepIdBetween,
            options: stepList.value,
            'on-update:value': (val: string) => {
              updateRowField(row, 'stepIdBetween', val);
              changeTableStep(val, index, 'Between', idx);
            },
            clearable: true,
            filterable: true,
            size: 'small'
          }),
          h(NSelect, {
            placeholder: '选择表单',
            style: { width: '120px' },
            value: row.stepFormIdBetween,
            options: row.formListBetween || [],
            'on-update:value': (val: string) => {
              updateRowField(row, 'stepFormIdBetween', val);
            },
            clearable: true,
            filterable: true,
            size: 'small'
          }),
          h(NSelect, {
            placeholder: '选择字段',
            style: { width: '100px' },
            value: row.stepFormFieldIdBetween,
            options: row.stepFormFieldListBetween || [],
            'on-update:value': (val: string) => {
              updateRowField(row, 'stepFormFieldIdBetween', val);
              changeField();
            },
            clearable: true,
            filterable: true,
            size: 'small'
          })
        ])
      );
    }

    if (row.valType == 'expression') {
      children.push(
        h(NInput, {
          placeholder: '输入表达式',
          style: { width: '120px', marginTop: '4px' },
          value: row.expressionBetween,
          readonly: true,
          onClick: () => showLinkExpression(index, 'expressionBetween', idx),
          size: 'small'
        })
      );
    }

    if (movement == 2 && row.valType == 'entityField') {
      children.push(
        h(NSelect, {
          placeholder: '请选择字段',
          style: { width: '140px' },
          value: row.entityFieldValBetween,
          options: (row.sqlfieldList || []).map((i: any) => ({
            label: i['COLUMNS.COLUMN_NAME'],
            value: i['COLUMNS.COLUMN_NAME']
          })),
          'on-update:value': (val: string) => {
            updateRowField(row, 'entityFieldValBetween', val);
          },
          clearable: true,
          filterable: true,
          size: 'small'
        })
      );
    }
  }

  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px' } }, children);
}

/**
 * 【对齐旧tr: renderFieldName - 渲染设置表字段名列】
 */
function renderFieldName(row: any) {
  return h(NInput, {
    placeholder: '输入字段名',
    value: row.fieldName,
    style: { width: '100px' },
    size: 'small'
  });
}

/**
 * 【对齐旧tr: renderFieldNotes - 渲染设置表字段备注列】
 */
function renderFieldNotes(row: any) {
  return h(NInput, {
    placeholder: '请输入字段备注',
    value: row.fieldNotes,
    style: { width: '100px' },
    size: 'small'
  });
}

/**
 * 【对齐旧tr: renderFieldType - 渲染设置字段类型列】
 */
function renderFieldType(row: any) {
  return h(NSelect, {
    placeholder: '请选择类型',
    style: { width: '100px' },
    value: row.fieldType,
    options: fieldTypeList.value,
    'on-update:value': (val: string) => {
      updateRowField(row, 'fieldType', val);
    },
    clearable: true,
    filterable: true,
    size: 'small'
  });
}

/**
 * 【对齐旧tr: renderFieldLength - 渲染设置长度列】
 */
function renderFieldLength(row: any) {
  return h(NInput, {
    placeholder: '请输入',
    value: row.fieldLength,
    style: { width: '80px' },
    size: 'small'
  });
}

/**
 * 【对齐旧tr: renderFieldExplain - 渲染字段说明列】
 */
function renderFieldExplain(row: any) {
  return h(NInput, {
    placeholder: '请输入说明',
    value: row.fieldExplain,
    style: { width: '100px' },
    size: 'small'
  });
}

/**
 * 【对齐旧tr: renderAction - 渲染操作列】
 */
function renderAction(row: any, index: number, idx: number) {
  return h('div', {}, [
    h(NIcon, {
      component: AddOutline,
      style: { marginRight: '8px', cursor: 'pointer', fontSize: '18px' },
      onClick: () => copyTableData(idx, index)
    }),
    h(NIcon, {
      component: RemoveOutline,
      style: { cursor: 'pointer', fontSize: '18px', color: 'red' },
      onClick: () => deleteTableData(idx, index)
    })
  ]);
}

/**
 * 【对齐旧tr: getColumnsWithRender - 获取带渲染函数的列配置】
 * @param items - 数据操作卡片配置
 * @param idx - 卡片索引
 */
function getColumnsWithRender(items: any, idx: number) {
  return items.columns.map((col: any) => {
    const newCol = { ...col };

    switch (col.key) {
      case 'formFields':
        newCol.render = (row: any, _rowIndex: number) => renderFormFields(row, _rowIndex, idx);
        break;
      case 'sqlField':
        newCol.render = (_row: any) => renderSqlField(_row);
        break;
      case 'assignment':
        newCol.render = (row: any, rowIndex: number) => renderAssignment(row, rowIndex, idx);
        break;
      case 'setDataScreen':
        newCol.render = (row: any, rowIndex: number) => renderSetDataScreen(row, rowIndex, idx, items.movement);
        break;
      case 'fieldName':
        newCol.render = (_row: any) => renderFieldName(_row);
        break;
      case 'fieldNotes':
        newCol.render = (_row: any) => renderFieldNotes(_row);
        break;
      case 'fieldType':
        newCol.render = (_row: any) => renderFieldType(_row);
        break;
      case 'fieldLength':
        newCol.render = (_row: any) => renderFieldLength(_row);
        break;
      case 'fieldExplain':
        newCol.render = (_row: any) => renderFieldExplain(_row);
        break;
      case 'action':
        newCol.render = (row: any, rowIndex: number) => renderAction(row, rowIndex, idx);
        break;
    }

    return newCol;
  });
}
</script>

<template>
  <NForm label-placement="left" label-width="auto">
    <!-- 【对齐旧tr: 遍历flowSet数据操作卡片】 -->
    <NCard v-for="(items, idx) in flowSet" :key="idx" style="margin-top: 10px">
      <!-- ========== 动作类型选择 ========== -->
      <div
        style="margin-left: 20px; margin-bottom: 15px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px"
      >
        <span>动作类型：</span>
        <NSelect
          v-model:value="items.action"
          style="width: 150px"
          placeholder="请选择"
          :options="actionList"
          clearable
          filterable
          :filter="filterOption"
        />
        <!-- 【对齐旧tr: 当动作类型为"指定按钮"时，显示按钮选择】 -->
        <NSelect
          v-if="items.action == 1"
          v-model:value="items.button"
          style="width: 150px"
          placeholder="选择按钮"
          :options="stepAppendFunDefineList"
          clearable
          filterable
          :filter="filterOption"
        />
      </div>

      <!-- ========== 条件配置 ========== -->
      <!-- 【对齐旧tr: 遍历conditionList条件列表】 -->
      <div
        v-for="(item, index) in items.conditionList"
        :key="index"
        style="margin-left: 20px; margin-bottom: 10px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px"
      >
        <span>是否需要条件:</span>
        <NSelect
          v-model:value="item.isNeed"
          style="width: 100px"
          :options="needList"
          clearable
          filterable
          :filter="filterOption"
        />
        <span>当</span>
        <NSelect
          v-model:value="item.stepId"
          placeholder="选择步骤"
          style="width: 120px"
          :options="stepList"
          clearable
          filterable
          :filter="filterOption"
          @update:value="(val: string) => changeStep(val, index, idx)"
        />
        <!-- 表单层 NSelect：选表单后通过 updateConfig 保存（字段列表由 changeStep 提前拉好） -->
        <NSelect
          v-model:value="item.formId"
          placeholder="请选择表单"
          style="width: 120px"
          :options="item.formList"
          clearable
          filterable
          :filter="filterOption"
          @update:value="updateConfig"
        />
        <!-- 字段层 NSelect：选字段后只触发 updateConfig 保存，不再调 changeStep（避免清空字段ID） -->
        <NSelect
          v-model:value="item.formFieldId"
          placeholder="请选择字段"
          style="width: 120px"
          :options="item.formFieldList"
          clearable
          filterable
          :filter="filterOption"
          @update:value="updateConfig"
        />
        <span>的值</span>
        <NSelect
          v-model:value="item.operator"
          placeholder="请选择运算符"
          style="width: 120px"
          :options="operators"
          clearable
          filterable
          :filter="filterOption"
          @update:value="changeOperators('stepRouter', item.operator, index)"
        />
        <template v-if="item.operator == 'BETWEEN'"><span>值1：</span></template>
        <NSelect
          v-model:value="item.valType"
          placeholder="请选择表达式"
          style="width: 120px"
          :options="valueTypes"
          clearable
          filterable
          :filter="filterOption"
          @update:value="changeValueTypes('stepRouter', item.valType, index, idx)"
        />
        <NInput
          v-if="item.valType == 'fixedVal'"
          v-model:value="item.fixedVal"
          placeholder="输入固定值"
          style="width: 120px"
        ></NInput>
        <NInput
          v-if="item.valType == 'sql'"
          v-model:value="item.sqlVal"
          placeholder="输入SQL值"
          style="width: 120px"
        ></NInput>
        <NInput
          v-if="item.valType == 'Interface'"
          v-model:value="item.InterfaceVal"
          placeholder="输入接口值"
          style="width: 120px"
        ></NInput>
        <template v-if="item.valType == 'expression'">
          <NInput
            v-model:value="item.expression"
            placeholder="输入表达式"
            style="width: 120px"
            readonly
            @click="showLinkExpression(index, 'condition', idx)"
          ></NInput>
        </template>
        <template v-if="item.valType == 'formComponent'">
          <NSelect
            v-model:value="item.stepIdTwo"
            placeholder="选择步骤"
            style="width: 120px"
            :options="stepList"
            clearable
            filterable
            :filter="filterOption"
            @update:value="(val: string) => changeStepValTwo(val, index, idx)"
          />
          <!-- 表单层 NSelect -->
          <NSelect
            v-model:value="item.formIdTwo"
            placeholder="请选择表单"
            style="width: 120px"
            :options="item.formListTwo"
            clearable
            filterable
            :filter="filterOption"
            @update:value="updateConfig"
          />
          <!-- 字段层 NSelect -->
          <NSelect
            v-model:value="item.formFieldIdTwo"
            placeholder="请选择字段"
            style="width: 100px"
            :options="item.formFieldListTwo"
            clearable
            filterable
            :filter="filterOption"
            @update:value="updateConfig"
          />
        </template>
        <template v-if="item.operator == 'BETWEEN'">
          <span>与 值2：</span>
          <NInput
            v-if="item.valType == 'fixedVal'"
            v-model:value="item.fixedValTwo"
            placeholder="输入固定值"
            style="width: 120px"
          ></NInput>
          <NInput
            v-if="item.valType == 'sql'"
            v-model:value="item.sqlValTwo"
            placeholder="输入SQL值"
            style="width: 120px"
          ></NInput>
          <NInput
            v-if="item.valType == 'Interface'"
            v-model:value="item.InterfaceValTwo"
            placeholder="输入接口值"
            style="width: 120px"
          ></NInput>
          <template v-if="item.valType == 'expression'">
            <NInput
              v-model:value="item.expressionTwo"
              placeholder="输入表达式"
              style="width: 120px"
              readonly
              @click="showLinkExpression(index, 'expressionTwo', idx)"
            ></NInput>
          </template>
          <template v-if="item.valType == 'formComponent'">
            <NSelect
              v-model:value="item.stepIdBetween"
              placeholder="选择步骤"
              style="width: 120px"
              :options="stepList"
              clearable
              filterable
              :filter="filterOption"
              @update:value="(val: string) => changeStepValBetween(val, index, idx)"
            />
            <!-- 表单层 NSelect -->
            <NSelect
              v-model:value="item.formIdBetween"
              placeholder="请选择表单"
              style="width: 120px"
              :options="item.formListBetween"
              clearable
              filterable
              :filter="filterOption"
              @update:value="updateConfig"
            />
            <!-- 字段层 NSelect -->
            <NSelect
              v-model:value="item.formFieldIdBetween"
              placeholder="请选择字段"
              style="width: 100px"
              :options="item.formFieldListBetween"
              clearable
              filterable
              :filter="filterOption"
              @update:value="updateConfig"
            />
          </template>
        </template>
        <NIcon
          :component="AddOutline"
          style="cursor: pointer; font-size: 18px"
          aria-hidden="true"
          @click="copyOperation(idx, index)"
        />
        <NIcon
          v-if="items.conditionList.length > 1"
          aria-hidden="true"
          :component="RemoveOutline"
          style="cursor: pointer; font-size: 18px; color: red"
          @click="deleteStepRouter(idx, index)"
        />
      </div>

      <!-- ========== 选择动作 ========== -->
      <div style="margin-left: 20px; display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
        <span>选择动作：</span>
        <NSelect
          v-model:value="items.movement"
          placeholder="请选择"
          style="width: 200px"
          :options="movementList"
          clearable
          filterable
          :filter="filterOption"
          @update:value="changeMotion(items.movement, idx)"
        />

        <!-- 【对齐旧tr: 当动作不为新建业务实体/编辑业务实体时，显示数据库配置】 -->
        <template v-if="items.movement != 3 && items.movement != 4">
          <span>设置连接：</span>
          <NInput
            readonly
            :value="items.databaseConnectionConfig?.database || ''"
            placeholder="点击设置"
            style="width: 200px"
            @click="showConfigModal(idx)"
          />

          <!-- 【对齐旧tr: 选择表】 -->
          <template v-if="items.databaseConnectionConfig && items.movement != 5">
            <span>选择表</span>
            <NSelect
              v-model:value="items.sheet"
              placeholder="请输入表名"
              style="width: 200px"
              :options="dataSheet.map(i => ({ label: i['TABLES.TABLE_NAME'], value: i['TABLES.TABLE_NAME'] }))"
              clearable
              filterable
              :show-arrow="false"
              :filter="() => false"
              :loading="fetching"
              @search="fetchBankName"
              @focus="sheetFocus(idx)"
              @update:value="changeSheet(items.sheet, idx)"
            />
          </template>

          <!-- 【对齐旧tr: 创建数据库表时显示表名和表说明输入】 -->
          <template v-if="items.databaseConnectionConfig && items.movement == 5">
            <span>设置表名</span>
            <NInput v-model:value="items.sheet" placeholder="输入表名" style="width: 200px"></NInput>
            <span>设置表说明</span>
            <NInput v-model:value="items.explain" placeholder="输入表说明" style="width: 200px"></NInput>
          </template>
        </template>

        <!-- 【对齐旧tr: 当动作为新建业务实体/编辑业务实体时，显示业务实体选择】 -->
        <template v-else>
          <span>选择新建业务实体：</span>
          <NSelect
            v-model:value="items.businessType"
            placeholder="请选择"
            style="width: 200px"
            :options="businessList"
            clearable
            filterable
            :filter="filterOption"
            @update:value="selectBusiness(items.businessType, idx)"
          />
          <!-- 【对齐旧tr: 当业务类型为"新建业务业务"时，显示启动业务时发起人设置】 -->
          <template v-if="items.businessType == 6">
            <span>设置启动业务时发起人：</span>
            <NSelect
              v-model:value="items.valueType"
              placeholder="请选择值来源类型"
              style="width: 200px"
              :options="valueTypeList"
              clearable
              filterable
              :filter="filterOption"
            />
          </template>
        </template>
      </div>

      <!-- ========== 表格 ========== -->
      <div style="margin-left: 20px; margin-top: 20px; overflow-x: auto">
        <NDataTable
          bordered
          :columns="getColumnsWithRender(items, idx)"
          :data="items.tableData"
          :pagination="false"
          :max-height="500"
          scroll-x="1600"
        >
          <!-- action列自定义渲染 -->
          <template #action="{ row, index }">
            <div>
              <NIcon
                :component="AddOutline"
                style="margin-right: 8px; cursor: pointer; font-size: 18px"
                aria-hidden="true"
                @click="copyTableData(idx, index)"
              />
              <NIcon
                :component="RemoveOutline"
                style="cursor: pointer; font-size: 18px; color: red"
                aria-hidden="true"
                @click="deleteTableData(idx, index)"
              />
            </div>
          </template>
        </NDataTable>
      </div>

      <!-- ========== 数据库连接配置组件 ========== -->
      <DatabaseConnectionConfig
        :visible="items.showConnectConfigModal"
        :data="items.databaseConnectionConfig"
        @confirm="confirm"
        @update:visible="(val: boolean) => (items.showConnectConfigModal = val)"
      />

      <!-- ========== 添加/删除数据操作卡片 ========== -->
      <div style="margin-top: 20px">
        <NIcon
          :component="AddOutline"
          style="margin-left: 5px; cursor: pointer; font-size: 18px"
          aria-hidden="true"
          @click="copyFlowSet"
        />
        <NIcon
          v-if="flowSet.length > 1"
          :component="RemoveOutline"
          style="margin-left: 5px; cursor: pointer; font-size: 18px; color: red"
          aria-hidden="true"
          @click="deleteflowSet(idx)"
        />
      </div>
    </NCard>

    <!-- ========== 表达式弹窗 ========== -->
    <!-- 【对齐旧tr: linkExpression @ok事件】 -->
    <LinkExpression ref="linkExpressionModal" @ok="setLinkExp" />
  </NForm>
</template>

<style lang="less" scoped>
.mgr10 {
  margin-right: 10px;
}
</style>
