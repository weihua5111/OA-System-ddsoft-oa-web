<script setup lang="ts">
/**
 * PropertiesPanel - BPMN 属性面板组件
 *
 * 功能：
 * 1. 显示当前选中元素的基本属性（ID、名称、文档）
 * 2. 显示用户任务的分配规则（办理人、候选用户、候选组）
 * 3. 显示服务任务的执行监听器
 * 4. 支持表单配置、跳转规则、多实例配置、超时配置等
 * 5. 支持网关配置和连线条件
 * 6. 支持节点监听器配置
 * 7. 支持事件配置（开始事件、结束事件）
 * 8. 支持服务任务完整配置
 *
 * 使用方式：
 * ```vue
 * <PropertiesPanel
 *   :modeler="modeler"
 * />
 * ```
 */
import { defineOptions } from 'vue';
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import {
  NCard,
  NForm,
  NFormItem,
  NInput,
  NTabs,
  NTabPane,
  NDivider,
  NEmpty,
  NButton,
  NInputGroup,
  NScrollbar,
  NPopconfirm,
  NCollapse,
  NCollapseItem,
  NSelect,
  NRadio,
  NRadioGroup,
  NCheckbox,
  NSpace,
  NText,
  NAlert,
  NInputNumber,
  NIcon,
  NSwitch,
  NDatePicker,
  NModal,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AddOutline
} from '@vicons/ionicons5';;;
import type { BpmnModeler as BpmnModelerType } from 'bpmn-js';
import type { Element as BpmnElement, Modeling } from 'bpmn-js';
import { getFormList } from '@/service/api/workflow/form';
import { fetchGetRoleSelect } from '@/service/api/system/role';
import { fetchProcessDefinitionList } from '@/service/api/workflow/processDefinition';

defineOptions({ name: 'PropertiesPanel' });

interface Props {
  /** bpmn.js modeler 实例 */
  modeler: BpmnModelerType | null;
}

const props = defineProps<Props>();

// ==================== 消息提示 ====================
const message = useMessage();

// ==================== 状态 ====================

/** 当前选中的元素 */
const selectedElement = ref<BpmnElement | null>(null);

/** 元素类型 */
const elementType = ref<string>('');

/** 元素 ID */
const elementId = ref<string>('');

/** 元素名称 */
const elementName = ref<string>('');

/** 元素文档 */
const documentation = ref<string>('');

/** 监听选择变化 */
let isSelectionChanging = false;

// ==================== 用户任务属性状态 ====================

/** 分配类型 */
const assignType = ref<'user' | 'candidateUsers' | 'candidateGroups' | 'expression' | 'initiator'>('user');

/** 指定用户 */
const assignee = ref<string>('');

/** 候选用户（多个逗号分隔） */
const candidateUsersStr = ref<string>('');

/** 候选角色 */
const candidateGroups = ref<string[]>([]);

/** 表达式 */
const expression = ref<string>('');

// ==================== 表单配置状态 ====================

/** 表单选项列表 */
const formOptions = ref<{ label: string; value: string | number }[]>([]);

/** 关联表单ID */
const formId = ref<string | number | null>(null);

/** 字段权限 - 可读 */
const fieldsRead = ref<boolean>(true);

/** 字段权限 - 可写 */
const fieldsWrite = ref<boolean>(true);

/** 字段权限 - 必填 */
const fieldsRequired = ref<boolean>(false);

// ==================== 跳转规则状态 ====================

/** 允许回退 */
const allowBack = ref<boolean>(true);

/** 允许转交 */
const allowDelegate = ref<boolean>(true);

/** 允许撤回 */
const allowWithdraw = ref<boolean>(true);

/** 允许驳回 */
const allowReject = ref<boolean>(true);

// ==================== 多实例配置状态 ====================

/** 多实例类型 */
const multiInstanceType = ref<'none' | 'parallel' | 'sequential'>('none');

/** 循环特性类型 */
const loopCharacteristicsType = ref<'num' | 'expression'>('num');

/** 实例数量/表达式值 */
const loopCharacteristicsValue = ref<number>(0);

/** 完成条件表达式 */
const completionCondition = ref<string>('');

// ==================== 超时配置状态 ====================

/** 是否启用时限 */
const hasTimeLimit = ref<boolean>(false);

/** 时限类型 */
const timeLimitType = ref<'hours' | 'days'>('hours');

/** 时限值 */
const timeLimitValue = ref<number>(24);

/** 超时动作 */
const timeLimitAction = ref<'autoPass' | 'autoReject' | 'notify' | 'transfer'>('notify');

// ==================== 连线条件状态 ====================

/** 条件类型 */
const conditionType = ref<'none' | 'expression' | 'script'>('none');

/** 条件表达式 */
const conditionExpression = ref<string>('');

/** 条件脚本 */
const conditionScript = ref<string>('');

// ==================== 监听器配置状态 ====================

/** 监听器列表 */
const listeners = ref<
  Array<{
    event: string;
    type: 'class' | 'expression' | 'delegateExpression';
    class: string;
    expression: string;
    delegateExpression: string;
  }>
>([]);

/** 监听器弹窗是否可见 */
const listenerModalVisible = ref(false);

/** 当前编辑的监听器 */
const currentListener = ref<{
  event: string;
  type: 'class' | 'expression' | 'delegateExpression';
  class: string;
  expression: string;
  delegateExpression: string;
} | null>(null);

/** 正在编辑的监听器索引 */
const editingListenerIndex = ref<number | null>(null);

/** 监听器事件选项 - 基础事件 */
const listenerEventOptions = [
  { label: '创建', value: 'create' },
  { label: '激活', value: 'activation' },
  { label: '完成', value: 'complete' },
  { label: '删除', value: 'delete' },
];

/** 监听器事件选项 - 任务事件 */
const taskEventOptions = [
  { label: '创建', value: 'create' },
  { label: '激活', value: 'activation' },
  { label: '完成', value: 'complete' },
  { label: '删除', value: 'delete' },
  { label: '分配', value: 'assignment' },
  { label: '委派', value: 'delegate' },
  { label: '超时', value: 'timeout' },
];

/** 监听器事件选项 - 服务任务事件 */
const serviceTaskEventOptions = [
  { label: '创建', value: 'create' },
  { label: '激活', value: 'activation' },
  { label: '完成', value: 'complete' },
  { label: '删除', value: 'delete' },
  { label: '执行', value: 'execute' },
];

/** 监听器事件选项 - 事件监听器事件 */
const executionEventOptions = [
  { label: '创建', value: 'create' },
  { label: '激活', value: 'activation' },
  { label: '开始', value: 'start' },
  { label: '结束', value: 'end' },
  { label: '完成', value: 'complete' },
  { label: '删除', value: 'delete' },
  { label: '执行', value: 'execute' },
  { label: '采取', value: 'take' },
];

// ==================== 服务任务配置状态 ====================

/** 服务任务实现类型 */
const implementationType = ref<'class' | 'expression' | 'delegateExpression' | 'callActivity' | 'script'>('class');

/** 服务任务 Java 类 */
const serviceClass = ref<string>('');

/** 服务任务表达式 */
const serviceExpression = ref<string>('');

/** 服务任务委托表达式 */
const serviceDelegateExpression = ref<string>('');

/** 服务任务调用的流程 */
const calledElement = ref<string>('');

/** 服务任务异步执行 */
const async = ref<boolean>(false);

/** 服务任务排除 */
const exclusive = ref<boolean>(false);

// ==================== 事件配置状态 ====================

/** 开始事件类型 */
const startEventType = ref<'none' | 'timer' | 'signal' | 'message' | 'error'>('none');

/** 定时器类型 */
const timerType = ref<'date' | 'cycle'>('cycle');

/** 定时器日期 */
const timerDate = ref<number | null>(null);

/** 定时器周期表达式 */
const timerCycle = ref<string>('');

/** 信号编码 */
const signalRef = ref<string>('');

/** 消息编码 */
const messageRef = ref<string>('');

/** 结束事件类型 */
const endEventType = ref<'none' | 'error' | 'terminate' | 'cancel'>('none');

/** 错误编码 */
const errorRef = ref<string>('');

// ==================== 网关配置状态 ====================

/** 默认流出路径 */
const defaultFlow = ref<string>('');

/** 网关方向 */
const gatewayDirection = ref<'mixed' | 'diverging' | 'converging' | 'Diverging' | 'Converging'>('mixed');

// ==================== 连线条件扩展状态 ====================

/** 脚本类型 */
const scriptType = ref<'javascript' | 'groovy'>('javascript');

/** 脚本内容 */
const scriptContent = ref<string>('');

// ==================== 超时配置扩展状态 ====================

/** 时限单位 */
const timeLimitUnit = ref<'hour' | 'day' | 'minute'>('hour');

/** 重复提醒开关 */
const reminderEnabled = ref<boolean>(false);

/** 提醒间隔 */
const reminderInterval = ref<number>(1);

/** 提醒单位 */
const reminderUnit = ref<'hour' | 'day'>('hour');

// ==================== 调用流程选项 ====================

/** 调用流程选项列表 */
const calledProcessOptions = ref<{ label: string; value: string }[]>([]);

// ==================== 角色选项 ====================

/** 角色选项列表 */
const roleOptions = ref<{ label: string; value: string }[]>([]);

// ==================== 计算属性 ====================

/** 是否为用户任务 */
const isUserTask = computed(() => elementType.value === 'bpmn:UserTask');

/** 是否为服务任务 */
const isServiceTask = computed(() => elementType.value === 'bpmn:ServiceTask');

/** 是否为开始事件 */
const isStartEvent = computed(() => elementType.value === 'bpmn:StartEvent');

/** 是否为结束事件 */
const isEndEvent = computed(() => elementType.value === 'bpmn:EndEvent');

/** 是否为排他网关 */
const isExclusiveGateway = computed(() => elementType.value === 'bpmn:ExclusiveGateway');

/** 是否为包容网关 */
const isInclusiveGateway = computed(() => elementType.value === 'bpmn:InclusiveGateway');

/** 是否为并行网关 */
const isParallelGateway = computed(() => elementType.value === 'bpmn:ParallelGateway');

/** 是否为网关 */
const isGateway = computed(() => {
  return [
    'bpmn:ExclusiveGateway',
    'bpmn:ParallelGateway',
    'bpmn:InclusiveGateway',
    'bpmn:EventGateway'
  ].includes(elementType.value);
});

/** 是否为顺序流/连线 */
const isSequenceFlow = computed(() => elementType.value === 'bpmn:SequenceFlow');

/** 是否为流程 */
const isProcess = computed(() => elementType.value === 'bpmn:Process');

/** 元素类型中文名 */
const elementTypeName = computed(() => {
  const typeMap: Record<string, string> = {
    'bpmn:StartEvent': '开始事件',
    'bpmn:EndEvent': '结束事件',
    'bpmn:UserTask': '用户任务',
    'bpmn:ServiceTask': '服务任务',
    'bpmn:Task': '任务',
    'bpmn:ExclusiveGateway': '排他网关',
    'bpmn:ParallelGateway': '并行网关',
    'bpmn:InclusiveGateway': '包容网关',
    'bpmn:EventGateway': '事件网关',
    'bpmn:SequenceFlow': '顺序流',
    'bpmn:Process': '流程'
  };
  return typeMap[elementType.value] || elementType.value;
});

/** 获取元素图标 */
const getElementIcon = computed(() => {
  if (isUserTask.value) return UserOutlined;
  if (isServiceTask.value) return SettingOutlined;
  if (isStartEvent.value || isEndEvent.value) return FieldTimeOutlined;
  return SettingOutlined;
});

/** 获取流出路径选项 */
const outgoingFlows = computed(() => {
  if (!selectedElement.value) return [];

  const element = selectedElement.value;
  const outgoing = element.outgoing || [];

  return outgoing.map((flow: any, index: number) => ({
    label: flow.target?.name || flow.target?.id || `分支 ${index + 1}`,
    value: flow.id
  }));
});

/** 获取监听器事件选项 */
function getListenerEventOptions(elementType: string) {
  if (elementType === 'bpmn:UserTask') {
    return taskEventOptions;
  }
  if (elementType === 'bpmn:ServiceTask') {
    return serviceTaskEventOptions;
  }
  if (elementType === 'bpmn:StartEvent' || elementType === 'bpmn:EndEvent') {
    return executionEventOptions;
  }
  return listenerEventOptions;
}

// ==================== 生命周期 ====================

onMounted(() => {
  if (props.modeler) {
    setupEventListeners();
  }
  loadFormOptions();
  loadRoleOptions();
  loadCalledProcessOptions();
});

onBeforeUnmount(() => {
  removeEventListeners();
});

// ==================== 监听 ====================

watch(
  () => props.modeler,
  (newModeler) => {
    if (newModeler) {
      removeEventListeners();
      setupEventListeners();
    }
  }
);

// ==================== 加载选项数据 ====================

/**
 * 加载表单选项列表
 */
async function loadFormOptions() {
  try {
    const res = await getFormList({ status: 1, pageSize: 100 });
    const list = res.data?.list || res.data?.rows || res.list || [];
    formOptions.value = list.map((item: any) => ({
      label: item.name || item.formName || `表单-${item.id}`,
      value: item.id
    }));
  } catch (error) {
    console.error('加载表单选项失败:', error);
  }
}

/**
 * 加载角色选项列表
 */
async function loadRoleOptions() {
  try {
    const res = await fetchGetRoleSelect();
    roleOptions.value = (res || []).map((role: any) => ({
      label: role.roleName || role.name || `角色-${role.roleId}`,
      value: String(role.roleId || role.id)
    }));
  } catch (error) {
    console.error('加载角色选项失败:', error);
  }
}

/**
 * 加载调用流程选项列表
 */
async function loadCalledProcessOptions() {
  try {
    const res = await fetchProcessDefinitionList({ status: 1, pageSize: 100 });
    const list = res.data?.list || res.data?.rows || res.list || [];
    calledProcessOptions.value = list.map((item: any) => ({
      label: item.name || item.processDefinitionName || `流程-${item.id}`,
      value: item.key || item.processDefinitionKey || String(item.id)
    }));
  } catch (error) {
    console.error('加载调用流程选项失败:', error);
  }
}

// ==================== 方法 ====================

/**
 * 设置事件监听
 */
function setupEventListeners() {
  if (!props.modeler) return;

  props.modeler.on('selection.changed', handleSelectionChanged);
  props.modeler.on('element.changed', handleElementChanged);
}

/**
 * 移除事件监听
 */
function removeEventListeners() {
  if (!props.modeler) return;

  props.modeler.off('selection.changed', handleSelectionChanged);
  props.modeler.off('element.changed', handleElementChanged);
}

/**
 * 处理元素选择变化
 * @param event - 选择事件对象
 */
function handleSelectionChanged(event: { newSelection: BpmnElement[] }) {
  if (isSelectionChanging) return;

  const { newSelection } = event;

  if (newSelection && newSelection.length > 0) {
    selectedElement.value = newSelection[0];
    loadElementProperties();
  } else {
    selectedElement.value = null;
    clearProperties();
  }
}

/**
 * 处理元素变化
 * @param event - 元素变化事件
 */
function handleElementChanged(event: { element: BpmnElement }) {
  if (!selectedElement.value) return;

  const { element } = event;
  if (element.id === selectedElement.value.id) {
    loadElementProperties();
  }
}

/**
 * 从 BPMN 扩展属性中获取值
 */
function getExtensionValue(businessObject: any, key: string, defaultValue: any = null): any {
  if (!businessObject?.extensionElements?.values) return defaultValue;

  for (const ext of businessObject.extensionElements.values) {
    if (ext.$type === key || ext.name === key || ext[key]) {
      return ext.value || ext[key] || ext;
    }
  }
  return defaultValue;
}

/**
 * 获取 Flowable 扩展属性
 */
function getFlowableProperty(businessObject: any, key: string): string {
  const extProps = businessObject?.extensionElements?.values || [];
  for (const ext of extProps) {
    if (ext.$type === 'flowable:FlowableProperties') {
      return (ext as any)[key] || '';
    }
  }
  return '';
}

/**
 * 加载元素属性
 */
function loadElementProperties() {
  if (!selectedElement.value) return;

  const element = selectedElement.value;
  const businessObject = element.businessObject;

  // 基本属性
  elementType.value = businessObject.$type || '';
  elementId.value = businessObject.id || '';
  elementName.value = businessObject.name || '';

  // 获取文档说明
  if (businessObject.documentation && businessObject.documentation.length > 0) {
    documentation.value = businessObject.documentation[0].text || '';
  } else {
    documentation.value = '';
  }

  // 用户任务属性加载
  if (isUserTask.value) {
    loadUserTaskProperties(businessObject);
  }

  // 连线条件加载
  if (isSequenceFlow.value) {
    loadSequenceFlowProperties(businessObject);
  }

  // 网关属性加载
  if (isGateway.value) {
    loadGatewayProperties(businessObject);
  }

  // 服务任务属性加载
  if (isServiceTask.value) {
    loadServiceTaskProperties(businessObject);
  }

  // 开始事件属性加载
  if (isStartEvent.value) {
    loadStartEventProperties(businessObject);
  }

  // 结束事件属性加载
  if (isEndEvent.value) {
    loadEndEventProperties(businessObject);
  }

  // 监听器加载
  if (isUserTask.value || isServiceTask.value || isStartEvent.value || isEndEvent.value) {
    loadListenerProperties(businessObject);
  }
}

/**
 * 加载用户任务属性
 */
function loadUserTaskProperties(businessObject: any) {
  // 分配类型判断
  if (businessObject.assignee) {
    assignType.value = 'user';
    assignee.value = businessObject.assignee || '';
  } else if (businessObject.candidateUsers) {
    assignType.value = 'candidateUsers';
    const users = businessObject.candidateUsers;
    candidateUsersStr.value = Array.isArray(users) ? users.join(',') : users;
  } else if (businessObject.candidateGroups) {
    assignType.value = 'candidateGroups';
    const groups = businessObject.candidateGroups;
    candidateGroups.value = Array.isArray(groups)
      ? groups.map((g: string) => g.replace('flowable:', ''))
      : [groups];
  } else if (businessObject.expression) {
    assignType.value = 'expression';
    expression.value = businessObject.expression || '';
  } else {
    assignType.value = 'initiator';
  }

  // 从扩展属性加载 Flowable 配置
  const extProps = businessObject?.extensionElements?.values || [];
  for (const ext of extProps) {
    if (ext.$type === 'flowable:FlowableProperties') {
      formId.value = (ext as any).formKey || null;
      fieldsRead.value = (ext as any).fieldsRead !== 'false';
      fieldsWrite.value = (ext as any).fieldsWrite !== 'false';
      fieldsRequired.value = (ext as any).fieldsRequired === 'true';
      allowBack.value = (ext as any).allowBack !== 'false';
      allowDelegate.value = (ext as any).allowDelegate !== 'false';
      allowWithdraw.value = (ext as any).allowWithdraw !== 'false';
      allowReject.value = (ext as any).allowReject !== 'false';
      hasTimeLimit.value = (ext as any).hasTimeLimit === 'true';
      timeLimitType.value = (ext as any).timeLimitType || 'hours';
      timeLimitValue.value = parseInt((ext as any).timeLimitValue) || 24;
      timeLimitAction.value = (ext as any).timeLimitAction || 'notify';
      multiInstanceType.value = (ext as any).multiInstanceType || 'none';
      loopCharacteristicsType.value = (ext as any).loopCharacteristicsType || 'num';
      loopCharacteristicsValue.value = parseInt((ext as any).loopCharacteristicsValue) || 0;
      completionCondition.value = (ext as any).completionCondition || '';
      break;
    }
  }
}

/**
 * 加载连线属性
 */
function loadSequenceFlowProperties(businessObject: any) {
  if (businessObject.conditionExpression) {
    conditionType.value = 'expression';
    conditionExpression.value = businessObject.conditionExpression.body || '';
  } else if (businessObject.conditionScript) {
    conditionType.value = 'script';
    conditionScript.value = businessObject.conditionScript.scriptFormat || '';
  } else {
    conditionType.value = 'none';
  }
}

/**
 * 加载监听器属性
 */
function loadListenerProperties(businessObject: any) {
  const extListeners = businessObject?.extensionElements?.values || [];
  const taskListeners: typeof listeners.value = [];

  for (const ext of extListeners) {
    if (ext.$type === 'flowable:TaskListener' || ext.$type === 'flowable:ExecutionListener') {
      let type: 'class' | 'expression' | 'delegateExpression' = 'class';
      if (ext.expression) {
        type = 'expression';
      } else if (ext.delegateExpression) {
        type = 'delegateExpression';
      }

      taskListeners.push({
        event: ext.event || 'create',
        type,
        class: ext.class || '',
        expression: ext.expression || '',
        delegateExpression: ext.delegateExpression || ''
      });
    }
  }

  listeners.value = taskListeners;
}

/**
 * 加载网关属性
 */
function loadGatewayProperties(businessObject: any) {
  // 从扩展属性加载网关配置
  const extProps = businessObject?.extensionElements?.values || [];
  for (const ext of extProps) {
    if (ext.$type === 'flowable:FlowableProperties') {
      defaultFlow.value = (ext as any).defaultFlow || '';
      gatewayDirection.value = (ext as any).gatewayDirection || 'mixed';
      break;
    }
  }
}

/**
 * 加载服务任务属性
 */
function loadServiceTaskProperties(businessObject: any) {
  // 实现类型判断
  if (businessObject.class) {
    implementationType.value = 'class';
    serviceClass.value = businessObject.class || '';
  } else if (businessObject.expression) {
    implementationType.value = 'expression';
    serviceExpression.value = businessObject.expression || '';
  } else if (businessObject.delegateExpression) {
    implementationType.value = 'delegateExpression';
    serviceDelegateExpression.value = businessObject.delegateExpression || '';
  } else if (businessObject.calledElement) {
    implementationType.value = 'callActivity';
    calledElement.value = businessObject.calledElement || '';
  } else if (businessObject.script) {
    implementationType.value = 'script';
  } else {
    implementationType.value = 'class';
  }

  // 从扩展属性加载配置
  const extProps = businessObject?.extensionElements?.values || [];
  for (const ext of extProps) {
    if (ext.$type === 'flowable:FlowableProperties') {
      async.value = (ext as any).async === 'true';
      exclusive.value = (ext as any).exclusive === 'true';
      break;
    }
  }
}

/**
 * 加载开始事件属性
 */
function loadStartEventProperties(businessObject: any) {
  // 判断开始事件类型
  if (businessObject.eventDefinitions) {
    for (const eventDef of businessObject.eventDefinitions) {
      if (eventDef.$type === 'bpmn:TimerEventDefinition') {
        startEventType.value = 'timer';
        if (eventDef.timeDate) {
          timerType.value = 'date';
          timerDate.value = eventDef.timeDate;
        } else if (eventDef.timeCycle) {
          timerType.value = 'cycle';
          timerCycle.value = eventDef.timeCycle.body || '';
        }
        break;
      } else if (eventDef.$type === 'bpmn:SignalEventDefinition') {
        startEventType.value = 'signal';
        signalRef.value = eventDef.signalRef || '';
        break;
      } else if (eventDef.$type === 'bpmn:MessageEventDefinition') {
        startEventType.value = 'message';
        messageRef.value = eventDef.messageRef || '';
        break;
      } else if (eventDef.$type === 'bpmn:ErrorEventDefinition') {
        startEventType.value = 'error';
        errorRef.value = eventDef.errorRef || '';
        break;
      }
    }
  } else {
    startEventType.value = 'none';
  }
}

/**
 * 加载结束事件属性
 */
function loadEndEventProperties(businessObject: any) {
  // 判断结束事件类型
  if (businessObject.eventDefinitions) {
    for (const eventDef of businessObject.eventDefinitions) {
      if (eventDef.$type === 'bpmn:ErrorEventDefinition') {
        endEventType.value = 'error';
        errorRef.value = eventDef.errorRef || '';
        break;
      } else if (eventDef.$type === 'bpmn:TerminateEventDefinition') {
        endEventType.value = 'terminate';
        break;
      } else if (eventDef.$type === 'bpmn:CancelEventDefinition') {
        endEventType.value = 'cancel';
        break;
      }
    }
  } else {
    endEventType.value = 'none';
  }
}

/**
 * 清空属性
 */
function clearProperties() {
  elementType.value = '';
  elementId.value = '';
  elementName.value = '';
  documentation.value = '';

  // 清空分配规则
  assignType.value = 'user';
  assignee.value = '';
  candidateUsersStr.value = '';
  candidateGroups.value = [];
  expression.value = '';

  // 清空表单配置
  formId.value = null;
  fieldsRead.value = true;
  fieldsWrite.value = true;
  fieldsRequired.value = false;

  // 清空跳转规则
  allowBack.value = true;
  allowDelegate.value = true;
  allowWithdraw.value = true;
  allowReject.value = true;

  // 清空多实例配置
  multiInstanceType.value = 'none';
  loopCharacteristicsType.value = 'num';
  loopCharacteristicsValue.value = 0;
  completionCondition.value = '';

  // 清空超时配置
  hasTimeLimit.value = false;
  timeLimitType.value = 'hours';
  timeLimitValue.value = 24;
  timeLimitAction.value = 'notify';
  timeLimitUnit.value = 'hour';
  reminderEnabled.value = false;
  reminderInterval.value = 1;
  reminderUnit.value = 'hour';

  // 清空连线条件
  conditionType.value = 'none';
  conditionExpression.value = '';
  conditionScript.value = '';
  scriptType.value = 'javascript';
  scriptContent.value = '';

  // 清空监听器
  listeners.value = [];

  // 清空服务任务配置
  implementationType.value = 'class';
  serviceClass.value = '';
  serviceExpression.value = '';
  serviceDelegateExpression.value = '';
  calledElement.value = '';
  async.value = false;
  exclusive.value = false;

  // 清空事件配置
  startEventType.value = 'none';
  timerType.value = 'cycle';
  timerDate.value = null;
  timerCycle.value = '';
  signalRef.value = '';
  messageRef.value = '';
  endEventType.value = 'none';
  errorRef.value = '';

  // 清空网关配置
  defaultFlow.value = '';
  gatewayDirection.value = 'mixed';
}

// ==================== 更新属性方法 ====================

/**
 * 更新元素名称
 */
function updateElementName() {
  updateProperty('name', elementName.value);
}

/**
 * 更新文档说明
 */
function updateDocumentation() {
  if (!props.modeler || !selectedElement.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;

    if (documentation.value) {
      modeling.updateProperties(element, {
        documentation: [{ $type: 'bpmn:Documentation', text: documentation.value }]
      });
    } else {
      modeling.updateProperties(element, {
        documentation: []
      });
    }
  } catch (error) {
    console.error('更新文档失败:', error);
    message.error('更新文档失败');
  }
}

/**
 * 更新办理人
 */
function updateAssignee() {
  if (assignType.value !== 'user') return;
  updateProperty('assignee', assignee.value);
}

/**
 * 更新候选用户
 */
function updateCandidateUsers() {
  if (assignType.value !== 'candidateUsers') return;
  const users = candidateUsersStr.value
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
  updateProperty('candidateUsers', users.join(','));
}

/**
 * 更新候选组
 */
function updateCandidateGroups() {
  if (assignType.value !== 'candidateGroups') return;
  updateProperty('candidateGroups', candidateGroups.value.map((g) => 'flowable:' + g).join(','));
}

/**
 * 更新表达式
 */
function updateExpression() {
  if (assignType.value !== 'expression') return;
  updateProperty('expression', expression.value);
}

/**
 * 监听分配类型变化
 */
function handleAssignTypeChange() {
  if (!props.modeler || !selectedElement.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;

    // 先清空所有分配相关属性
    modeling.updateProperties(element, {
      assignee: null,
      candidateUsers: null,
      candidateGroups: null,
      expression: null
    });

    // 根据类型设置对应属性
    switch (assignType.value) {
      case 'user':
        assignee.value && updateProperty('assignee', assignee.value);
        break;
      case 'candidateUsers':
        candidateUsersStr.value && updateCandidateUsers();
        break;
      case 'candidateGroups':
        candidateGroups.value.length && updateCandidateGroups();
        break;
      case 'expression':
        expression.value && updateProperty('expression', expression.value);
        break;
      case 'initiator':
        // initiator 不需要设置值，使用 ${initiator}
        break;
    }

    // 同时更新扩展属性
    updateFlowableExtensionProperties();
  } catch (error) {
    console.error('更新分配类型失败:', error);
    message.error('更新分配类型失败');
  }
}

/**
 * 更新 Flowable 扩展属性
 */
function updateFlowableExtensionProperties() {
  if (!props.modeler || !selectedElement.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;
    const businessObject = element.businessObject;

    // 构建扩展属性对象
    const flowableProps: Record<string, any> = {
      formKey: formId.value,
      fieldsRead: String(fieldsRead.value),
      fieldsWrite: String(fieldsWrite.value),
      fieldsRequired: String(fieldsRequired.value),
      allowBack: String(allowBack.value),
      allowDelegate: String(allowDelegate.value),
      allowWithdraw: String(allowWithdraw.value),
      allowReject: String(allowReject.value),
      hasTimeLimit: String(hasTimeLimit.value),
      timeLimitType: timeLimitType.value,
      timeLimitValue: String(timeLimitValue.value),
      timeLimitAction: timeLimitAction.value,
      multiInstanceType: multiInstanceType.value,
      loopCharacteristicsType: loopCharacteristicsType.value,
      loopCharacteristicsValue: String(loopCharacteristicsValue.value),
      completionCondition: completionCondition.value
    };

    // 查找或创建扩展元素容器
    let extensionElements = businessObject.extensionElements;
    if (!extensionElements) {
      modeling.updateProperties(element, {
        extensionElements: {
          $type: 'bpmn:ExtensionElements',
          values: []
        }
      });
    }

    // 更新到 BPMN XML 的扩展属性中
    // 这里通过 BPMN 建模 API 设置自定义属性
    modeling.updateProperties(element, flowableProps);

    console.log('Flowable 扩展属性已更新');
  } catch (error) {
    console.error('更新扩展属性失败:', error);
  }
}

/**
 * 更新连线条件
 */
function updateSequenceFlowCondition() {
  if (!props.modeler || !selectedElement.value || !isSequenceFlow.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;

    if (conditionType.value === 'expression') {
      modeling.updateProperties(element, {
        conditionExpression: {
          $type: 'bpmn:FormalExpression',
          body: conditionExpression.value
        }
      });
    } else if (conditionType.value === 'script') {
      modeling.updateProperties(element, {
        conditionScript: {
          $type: 'bpmn:FormalExpression',
          scriptFormat: conditionScript.value
        }
      });
    } else {
      modeling.updateProperties(element, {
        conditionExpression: null,
        conditionScript: null
      });
    }
  } catch (error) {
    console.error('更新连线条件失败:', error);
    message.error('更新连线条件失败');
  }
}

/**
 * 更新元素属性
 * @param property - 属性名
 * @param value - 属性值
 */
function updateProperty(property: string, value: any) {
  if (!props.modeler || !selectedElement.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;

    modeling.updateProperties(element, {
      [property]: value
    });

    console.log(`属性 ${property} 已更新为:`, value);
  } catch (error) {
    console.error('更新属性失败:', error);
    message.error('更新属性失败');
  }
}

/**
 * 重置属性
 */
function resetProperty(property: string) {
  updateProperty(property, '');
}

/**
 * 更新网关配置
 */
function updateGatewayProperties() {
  if (!props.modeler || !selectedElement.value || !isGateway.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;

    // 设置默认流出路径
    if (defaultFlow.value) {
      modeling.updateProperties(element, {
        default: defaultFlow.value
      });
    } else {
      modeling.updateProperties(element, {
        default: null
      });
    }

    // 更新扩展属性
    updateFlowableExtensionProperties();
    console.log('网关配置已更新');
  } catch (error) {
    console.error('更新网关配置失败:', error);
    message.error('更新网关配置失败');
  }
}

/**
 * 更新服务任务配置
 */
function updateServiceTaskProperties() {
  if (!props.modeler || !selectedElement.value || !isServiceTask.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;

    // 清空所有实现类型
    const clearProps: Record<string, any> = {
      class: null,
      expression: null,
      delegateExpression: null,
      calledElement: null,
      script: null
    };

    // 根据实现类型设置对应属性
    switch (implementationType.value) {
      case 'class':
        clearProps.class = serviceClass.value;
        break;
      case 'expression':
        clearProps.expression = serviceExpression.value;
        break;
      case 'delegateExpression':
        clearProps.delegateExpression = serviceDelegateExpression.value;
        break;
      case 'callActivity':
        clearProps.calledElement = calledElement.value;
        break;
      case 'script':
        clearProps.script = {
          $type: 'bpmn:Script',
          scriptFormat: scriptType.value,
          content: scriptContent.value
        };
        break;
    }

    modeling.updateProperties(element, clearProps);

    // 更新扩展属性
    updateFlowableExtensionProperties();
    console.log('服务任务配置已更新');
  } catch (error) {
    console.error('更新服务任务配置失败:', error);
    message.error('更新服务任务配置失败');
  }
}

/**
 * 更新开始事件配置
 */
function updateStartEventProperties() {
  if (!props.modeler || !selectedElement.value || !isStartEvent.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;

    // 清空事件定义
    modeling.updateProperties(element, {
      eventDefinitions: []
    });

    // 根据类型设置对应事件定义
    let eventDefinition: any = null;
    switch (startEventType.value) {
      case 'timer':
        if (timerType.value === 'date') {
          eventDefinition = {
            $type: 'bpmn:TimerEventDefinition',
            timeDate: timerDate.value
          };
        } else {
          eventDefinition = {
            $type: 'bpmn:TimerEventDefinition',
            timeCycle: {
              $type: 'bpmn:FormalExpression',
              body: timerCycle.value
            }
          };
        }
        break;
      case 'signal':
        eventDefinition = {
          $type: 'bpmn:SignalEventDefinition',
          signalRef: signalRef.value
        };
        break;
      case 'message':
        eventDefinition = {
          $type: 'bpmn:MessageEventDefinition',
          messageRef: messageRef.value
        };
        break;
      case 'error':
        eventDefinition = {
          $type: 'bpmn:ErrorEventDefinition',
          errorRef: errorRef.value
        };
        break;
    }

    if (eventDefinition) {
      modeling.updateProperties(element, {
        eventDefinitions: [eventDefinition]
      });
    }

    console.log('开始事件配置已更新');
  } catch (error) {
    console.error('更新开始事件配置失败:', error);
    message.error('更新开始事件配置失败');
  }
}

/**
 * 更新结束事件配置
 */
function updateEndEventProperties() {
  if (!props.modeler || !selectedElement.value || !isEndEvent.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;

    // 清空事件定义
    modeling.updateProperties(element, {
      eventDefinitions: []
    });

    // 根据类型设置对应事件定义
    let eventDefinition: any = null;
    switch (endEventType.value) {
      case 'error':
        eventDefinition = {
          $type: 'bpmn:ErrorEventDefinition',
          errorRef: errorRef.value
        };
        break;
      case 'terminate':
        eventDefinition = {
          $type: 'bpmn:TerminateEventDefinition'
        };
        break;
      case 'cancel':
        eventDefinition = {
          $type: 'bpmn:CancelEventDefinition'
        };
        break;
    }

    if (eventDefinition) {
      modeling.updateProperties(element, {
        eventDefinitions: [eventDefinition]
      });
    }

    console.log('结束事件配置已更新');
  } catch (error) {
    console.error('更新结束事件配置失败:', error);
    message.error('更新结束事件配置失败');
  }
}

// ==================== 监听器方法 ====================

/**
 * 添加监听器
 */
function addListener() {
  currentListener.value = {
    event: 'create',
    type: 'class',
    class: '',
    expression: '',
    delegateExpression: ''
  };
  editingListenerIndex.value = null;
  listenerModalVisible.value = true;
}

/**
 * 打开监听器编辑弹窗
 */
function openListenerModal(listener?: typeof currentListener.value, index?: number) {
  currentListener.value = listener ? { ...listener } : {
    event: 'create',
    type: 'class',
    class: '',
    expression: '',
    delegateExpression: ''
  };
  editingListenerIndex.value = index ?? null;
  listenerModalVisible.value = true;
}

/**
 * 关闭监听器编辑弹窗
 */
function closeListenerModal() {
  listenerModalVisible.value = false;
  currentListener.value = null;
  editingListenerIndex.value = null;
}

/**
 * 保存监听器
 */
function saveListener() {
  if (!currentListener.value) return;

  // 验证必填项
  if (currentListener.value.type === 'class' && !currentListener.value.class) {
    message.warning('请输入Java类名');
    return;
  }
  if (currentListener.value.type === 'expression' && !currentListener.value.expression) {
    message.warning('请输入表达式');
    return;
  }
  if (currentListener.value.type === 'delegateExpression' && !currentListener.value.delegateExpression) {
    message.warning('请输入委托表达式');
    return;
  }

  if (editingListenerIndex.value !== null) {
    // 编辑模式：更新指定索引的监听器
    listeners.value[editingListenerIndex.value] = { ...currentListener.value };
  } else {
    // 新增模式：添加到列表末尾
    listeners.value.push({ ...currentListener.value });
  }

  updateListenerProperties();
  closeListenerModal();
  message.success(editingListenerIndex.value !== null ? '监听器已更新' : '监听器已添加');
}

/**
 * 编辑监听器
 */
function editListener(index: number) {
  const listener = listeners.value[index];
  if (listener) {
    openListenerModal(listener, index);
  }
}

/**
 * 删除监听器
 */
function removeListener(index: number) {
  listeners.value.splice(index, 1);
  updateListenerProperties();
  message.success('监听器已删除');
}

/**
 * 移动监听器
 */
function moveListener(index: number, direction: 'up' | 'down') {
  const newIndex = direction === 'up' ? index - 1 : index + 1;
  if (newIndex < 0 || newIndex >= listeners.value.length) return;

  const temp = listeners.value[index];
  listeners.value[index] = listeners.value[newIndex];
  listeners.value[newIndex] = temp;
  updateListenerProperties();
}

/**
 * 更新监听器属性
 */
function updateListenerProperties() {
  if (!props.modeler || !selectedElement.value) return;

  try {
    const modeling: Modeling = props.modeler.get('modeling');
    const element = selectedElement.value;

    // 构建监听器配置
    const listenerConfigs = listeners.value.map((listener) => {
      const config: Record<string, any> = {
        $type: isServiceTask.value ? 'flowable:ExecutionListener' : 'flowable:TaskListener',
        event: listener.event
      };

      switch (listener.type) {
        case 'class':
          config.class = listener.class;
          break;
        case 'expression':
          config.expression = listener.expression;
          break;
        case 'delegateExpression':
          config.delegateExpression = listener.delegateExpression;
          break;
      }

      return config;
    });

    modeling.updateProperties(element, {
      taskListeners: listenerConfigs
    });

    console.log('监听器属性已更新');
  } catch (error) {
    console.error('更新监听器失败:', error);
    message.error('更新监听器失败');
  }
}

// ==================== 暴露 ====================

defineExpose({
  selectedElement,
  elementType,
  elementId,
  elementName
});
</script>

<template>
  <div class="properties-panel-wrapper">
    <div class="properties-panel">
      <!-- 面板头部 -->
      <div class="panel-header">
        <span class="panel-title">属性面板</span>
      </div>

      <!-- 面板内容 -->
      <div class="panel-content" v-if="selectedElement">
        <NScrollbar>
          <!-- 元素类型 -->
          <div class="element-type">
            <component :is="getElementIcon" :size="20" class="type-icon" />
            <span>{{ elementTypeName }}</span>
          </div>

          <NDivider />

          <!-- 基本属性 -->
          <div class="section">
            <div class="section-title">基本信息</div>

            <NForm label-placement="top" :show-feedback="false">
              <!-- 元素 ID (只读) -->
              <NFormItem label="元素ID">
                <NInput :value="elementId" disabled />
              </NFormItem>

              <!-- 元素名称 -->
              <NFormItem label="名称">
                <NInput
                  v-model:value="elementName"
                  placeholder="请输入名称"
                  @change="updateElementName"
                />
              </NFormItem>

              <!-- 文档说明 -->
              <NFormItem v-if="!isProcess" label="文档说明">
                <NInput
                  v-model:value="documentation"
                  type="textarea"
                  placeholder="请输入文档说明"
                  :rows="2"
                  @blur="updateDocumentation"
                />
              </NFormItem>
            </NForm>
          </div>

          <!-- 用户任务属性 -->
          <template v-if="isUserTask">
            <NDivider />

            <!-- 分配规则 -->
            <div class="section">
              <div class="section-title">分配规则</div>

              <NForm label-placement="top" :show-feedback="false">
                <!-- 分配类型 -->
                <NFormItem label="分配方式">
                  <NRadioGroup v-model:value="assignType" @update:value="handleAssignTypeChange">
                    <NSpace vertical>
                      <NRadio value="user">指定用户</NRadio>
                      <NRadio value="candidateUsers">候选用户</NRadio>
                      <NRadio value="candidateGroups">候选角色</NRadio>
                      <NRadio value="expression">表达式</NRadio>
                      <NRadio value="initiator">发起人</NRadio>
                    </NSpace>
                  </NRadioGroup>
                </NFormItem>

                <!-- 指定用户 -->
                <NFormItem v-if="assignType === 'user'" label="办理人">
                  <NInput
                    v-model:value="assignee"
                    placeholder="例如: ${assignee}"
                    @change="updateAssignee"
                  />
                </NFormItem>

                <!-- 候选用户 -->
                <NFormItem v-if="assignType === 'candidateUsers'" label="候选用户">
                  <NInput
                    v-model:value="candidateUsersStr"
                    type="textarea"
                    placeholder="多个用户用逗号分隔"
                    :rows="2"
                    @change="updateCandidateUsers"
                  />
                </NFormItem>

                <!-- 候选角色 -->
                <NFormItem v-if="assignType === 'candidateGroups'" label="候选角色">
                  <NSelect
                    v-model:value="candidateGroups"
                    :options="roleOptions"
                    multiple
                    placeholder="请选择角色"
                    @update:value="updateCandidateGroups"
                  />
                </NFormItem>

                <!-- 表达式 -->
                <NFormItem v-if="assignType === 'expression'" label="表达式">
                  <NInput
                    v-model:value="expression"
                    placeholder="请输入表达式，如 ${assignee}"
                    @change="updateExpression"
                  />
                </NFormItem>
              </NForm>
            </div>

            <NDivider />

            <!-- 表单配置 -->
            <div class="section">
              <div class="section-title">表单配置</div>

              <NForm label-placement="top" :show-feedback="false">
                <!-- 关联表单 -->
                <NFormItem label="关联表单">
                  <NSelect
                    v-model:value="formId"
                    :options="formOptions"
                    placeholder="请选择关联表单"
                    filterable
                    clearable
                    @update:value="updateFlowableExtensionProperties"
                  />
                </NFormItem>

                <!-- 字段权限 -->
                <NFormItem label="字段权限">
                  <NSpace vertical>
                    <NCheckbox v-model:checked="fieldsRead" @update:checked="updateFlowableExtensionProperties">
                      可读字段
                    </NCheckbox>
                    <NCheckbox v-model:checked="fieldsWrite" @update:checked="updateFlowableExtensionProperties">
                      可写字段
                    </NCheckbox>
                    <NCheckbox v-model:checked="fieldsRequired" @update:checked="updateFlowableExtensionProperties">
                      必填字段
                    </NCheckbox>
                  </NSpace>
                </NFormItem>
              </NForm>
            </div>

            <NDivider />

            <!-- 跳转规则 -->
            <div class="section">
              <div class="section-title">跳转规则</div>

              <NForm label-placement="top" :show-feedback="false">
                <NFormItem label="允许操作">
                  <NSpace vertical>
                    <NCheckbox v-model:checked="allowBack" @update:checked="updateFlowableExtensionProperties">
                      允许回退
                    </NCheckbox>
                    <NCheckbox v-model:checked="allowDelegate" @update:checked="updateFlowableExtensionProperties">
                      允许转交
                    </NCheckbox>
                    <NCheckbox v-model:checked="allowWithdraw" @update:checked="updateFlowableExtensionProperties">
                      允许撤回
                    </NCheckbox>
                    <NCheckbox v-model:checked="allowReject" @update:checked="updateFlowableExtensionProperties">
                      允许驳回
                    </NCheckbox>
                  </NSpace>
                </NFormItem>
              </NForm>
            </div>

            <NDivider />

            <!-- 多实例配置 -->
            <div class="section">
              <div class="section-title">多实例配置</div>

              <NForm label-placement="top" :show-feedback="false">
                <!-- 多实例类型 -->
                <NFormItem label="多实例类型">
                  <NRadioGroup v-model:value="multiInstanceType" @update:value="updateFlowableExtensionProperties">
                    <NSpace vertical>
                      <NRadio value="none">
                        <NSpace vertical>
                          <span>无</span>
                          <NText depth="3" style="font-size: 11px">普通任务节点</NText>
                        </NSpace>
                      </NRadio>
                      <NRadio value="parallel">
                        <NSpace vertical>
                          <span>并行（会签）</span>
                          <NText depth="3" style="font-size: 11px">所有实例同时执行</NText>
                        </NSpace>
                      </NRadio>
                      <NRadio value="sequential">
                        <NSpace vertical>
                          <span>串行（加签）</span>
                          <NText depth="3" style="font-size: 11px">实例按顺序依次执行</NText>
                        </NSpace>
                      </NRadio>
                    </NSpace>
                  </NRadioGroup>
                </NFormItem>

                <!-- 实例配置 -->
                <template v-if="multiInstanceType !== 'none'">
                  <NAlert type="info" :show-icon="false" style="margin-bottom: 12px">
                    <span style="font-size: 12px">
                      <b>多实例说明：</b><br>
                      并行：所有实例同时执行，等待全部完成后继续<br>
                      串行：实例按顺序执行，一个完成后才开始下一个
                    </span>
                  </NAlert>

                  <NFormItem label="实例类型">
                    <NSelect
                      v-model:value="loopCharacteristicsType"
                      :options="[
                        { label: '用户数', value: 'num' },
                        { label: '表达式', value: 'expression' }
                      ]"
                      @update:value="updateFlowableExtensionProperties"
                    />
                  </NFormItem>

                  <NFormItem v-if="loopCharacteristicsType === 'num'" label="实例数量">
                    <NInputNumber
                      v-model:value="loopCharacteristicsValue"
                      :min="2"
                      placeholder="请输入实例数量"
                      @update:value="updateFlowableExtensionProperties"
                    />
                  </NFormItem>

                  <NFormItem v-if="loopCharacteristicsType === 'expression'" label="实例表达式">
                    <NInput
                      v-model:value="loopCharacteristicsValue"
                      placeholder="${nrOfInstances}"
                      @blur="updateFlowableExtensionProperties"
                    />
                    <NText depth="3" style="font-size: 12px; display: block; margin-top: 4px">
                      支持表达式，如 ${assigneeList.size()}
                    </NText>
                  </NFormItem>

                  <NFormItem label="完成条件" label-placement="top">
                    <NInput
                      v-model:value="completionCondition"
                      placeholder="如 ${nrOfCompletedInstances/nrOfInstances >= 0.6}"
                      @blur="updateFlowableExtensionProperties"
                    />
                  </NFormItem>

                  <NAlert type="info" :show-icon="false">
                    <span style="font-size: 12px">
                      <b>表达式说明：</b><br>
                      ${nrOfInstances} - 总实例数<br>
                      ${nrOfCompletedInstances} - 已完成实例数<br>
                      ${nrOfActiveInstances} - 进行中实例数<br>
                      <br>
                      <b>常用完成条件：</b><br>
                      全部完成：${nrOfCompletedInstances == nrOfInstances}<br>
                      完成60%：${nrOfCompletedInstances/nrOfInstances >= 0.6}<br>
                      完成1个：${nrOfCompletedInstances >= 1}
                    </span>
                  </NAlert>
                </template>
              </NForm>
            </div>

            <NDivider />

            <!-- 超时配置 -->
            <div class="section">
              <div class="section-title">时限配置</div>

              <NForm label-placement="top" :show-feedback="false">
                <!-- 是否启用时限 -->
                <NFormItem label="时限设置">
                  <NSwitch v-model:value="hasTimeLimit" @update:checked="updateFlowableExtensionProperties" />
                  <NText depth="3" style="margin-left: 8px">
                    {{ hasTimeLimit ? '已启用' : '未启用' }}
                  </NText>
                </NFormItem>

                <!-- 时限配置 -->
                <template v-if="hasTimeLimit">
                  <NFormItem label="时限值" label-placement="top">
                    <NSpace vertical>
                      <NSpace>
                        <NInputNumber
                          v-model:value="timeLimitValue"
                          :min="1"
                          placeholder="请输入时限值"
                          @update:value="updateFlowableExtensionProperties"
                        />
                        <NSelect
                          v-model:value="timeLimitUnit"
                          :options="[
                            { label: '分钟', value: 'minute' },
                            { label: '小时', value: 'hour' },
                            { label: '天', value: 'day' }
                          ]"
                          style="width: 100px"
                          @update:value="updateFlowableExtensionProperties"
                        />
                      </NSpace>
                      <NText depth="3" style="font-size: 12px">
                        设置任务的最长处理时间，超时后将执行指定动作
                      </NText>
                    </NSpace>
                  </NFormItem>

                  <NFormItem label="超时动作" label-placement="top">
                    <NSelect
                      v-model:value="timeLimitAction"
                      :options="[
                        { label: '发送通知', value: 'notify' },
                        { label: '自动通过', value: 'autoPass' },
                        { label: '自动拒绝', value: 'autoReject' },
                        { label: '转交主管', value: 'transfer' },
                        { label: '挂起流程', value: 'suspend' },
                        { label: '发送邮件', value: 'email' },
                        { label: '执行脚本', value: 'script' }
                      ]"
                      @update:value="updateFlowableExtensionProperties"
                    />
                  </NFormItem>

                  <NAlert type="info" :show-icon="false" style="margin-top: 8px">
                    <span style="font-size: 12px">
                      <b>超时动作说明：</b><br>
                      发送通知：提醒办理人有待处理任务<br>
                      自动通过：自动完成审批操作<br>
                      自动拒绝：自动驳回申请<br>
                      转交主管：转给上级处理<br>
                      挂起流程：暂停流程执行<br>
                      发送邮件：发送邮件通知<br>
                      执行脚本：执行自定义处理逻辑
                    </span>
                  </NAlert>

                  <NDivider />

                  <!-- 重复提醒 -->
                  <NFormItem label="重复提醒">
                    <NSwitch v-model:value="reminderEnabled" @update:checked="updateFlowableExtensionProperties" />
                    <NText depth="3" style="margin-left: 8px">
                      {{ reminderEnabled ? '已启用' : '未启用' }}
                    </NText>
                  </NFormItem>

                  <template v-if="reminderEnabled">
                    <NFormItem label="提醒间隔" label-placement="top">
                      <NSpace vertical>
                        <NSpace>
                          <NInputNumber
                            v-model:value="reminderInterval"
                            :min="1"
                            placeholder="间隔"
                            @update:value="updateFlowableExtensionProperties"
                          />
                          <NSelect
                            v-model:value="reminderUnit"
                            :options="[
                              { label: '分钟', value: 'minute' },
                              { label: '小时', value: 'hour' },
                              { label: '天', value: 'day' }
                            ]"
                            style="width: 80px"
                            @update:value="updateFlowableExtensionProperties"
                          />
                        </NSpace>
                        <NText depth="3" style="font-size: 12px">
                          在时限到达前定期发送提醒
                        </NText>
                      </NSpace>
                    </NFormItem>
                  </template>

                  <!-- 时限警告 -->
                  <NAlert type="warning" :show-icon="false" style="margin-top: 8px">
                    <span style="font-size: 12px">
                      <b>注意：</b><br>
                      超时动作需要后端服务支持，请确保已配置相应的定时任务或监听器。
                    </span>
                  </NAlert>
                </template>
              </NForm>
            </div>

            <NDivider />

            <!-- 监听器配置 -->
            <div class="section">
              <div class="section-title">监听器</div>

              <NForm label-placement="top" :show-feedback="false">
                <NButton block @click="addListener" style="margin-bottom: 12px">
                  <template #icon><NIcon><AddOutline /></NIcon></template>
                  添加监听器
                </NButton>

                <template v-if="listeners.length > 0">
                  <!-- 监听器列表 -->
                  <div class="listener-list">
                    <div
                      v-for="(listener, index) in listeners"
                      :key="index"
                      class="listener-item"
                    >
                      <div class="listener-item-header">
                        <NTag size="small" type="info">{{ listener.event }}</NTag>
                        <NText depth="3" style="font-size: 12px">{{ listener.type }}</NText>
                      </div>
                      <div class="listener-item-content">
                        <NText>
                          {{ listener.type === 'class' ? listener.class :
                             listener.type === 'expression' ? listener.expression :
                             listener.delegateExpression }}
                        </NText>
                      </div>
                      <div class="listener-item-actions">
                        <NButton
                          size="tiny"
                          quaternary
                          @click="moveListener(index, 'up')"
                          :disabled="index === 0"
                        >
                          上移
                        </NButton>
                        <NButton
                          size="tiny"
                          quaternary
                          @click="moveListener(index, 'down')"
                          :disabled="index === listeners.length - 1"
                        >
                          下移
                        </NButton>
                        <NButton size="tiny" quaternary type="info" @click="editListener(index)">
                          编辑
                        </NButton>
            <NPopconfirm @positive-click="removeListener(index)">
              <template #trigger>
                <NButton size="tiny" quaternary type="error">删除</NButton>
              </template>
              <template #default><span>确定删除此监听器？</span></template>
            </NPopconfirm>
                      </div>
                    </div>
                  </div>
                </template>

                <NText v-else depth="3" style="display: block; text-align: center">
                  暂无监听器
                </NText>
              </NForm>
            </div>
          </template>

          <!-- 连线属性 -->
          <template v-if="isSequenceFlow">
            <NDivider />

            <div class="section">
              <div class="section-title">连线条件</div>

              <NForm label-placement="top" :show-feedback="false">
                <!-- 条件类型 -->
                <NFormItem label="条件类型">
                  <NRadioGroup v-model:value="conditionType" @update:value="updateSequenceFlowCondition">
                    <NSpace vertical>
                      <NRadio value="none">无条件</NRadio>
                      <NRadio value="expression">表达式</NRadio>
                      <NRadio value="script">脚本</NRadio>
                    </NSpace>
                  </NRadioGroup>
                </NFormItem>

                <!-- 表达式条件 -->
                <template v-if="conditionType === 'expression'">
                  <NFormItem label="条件表达式">
                    <NInput
                      v-model:value="conditionExpression"
                      type="textarea"
                      placeholder="${days > 3 && amount > 1000}"
                      :rows="3"
                      @blur="updateSequenceFlowCondition"
                    />
                  </NFormItem>

                  <NAlert type="info" :show-icon="false">
                    <span style="font-size: 12px">
                      <b>常用变量：</b><br>
                      ${initiator} - 发起人<br>
                      ${assignee} - 当前办理人<br>
                      ${startUser} - 启动用户<br>
                      ${now} - 当前时间<br>
                      ${variables.xxx} - 流程变量
                    </span>
                  </NAlert>
                </template>

                <!-- 脚本条件 -->
                <template v-if="conditionType === 'script'">
                  <NFormItem label="脚本类型">
                    <NSelect
                      v-model:value="scriptType"
                      :options="[
                        { label: 'JavaScript', value: 'javascript' },
                        { label: 'Groovy', value: 'groovy' }
                      ]"
                      @update:value="updateSequenceFlowCondition"
                    />
                  </NFormItem>

                  <NFormItem label="脚本内容">
                    <NInput
                      v-model:value="scriptContent"
                      type="textarea"
                      placeholder="def days = execution.getVariable('days');
return days > 3;"
                      :rows="4"
                      @blur="updateSequenceFlowCondition"
                    />
                  </NFormItem>
                </template>
              </NForm>
            </div>
          </template>

          <!-- 网关属性 -->
          <template v-if="isGateway">
            <NDivider />

            <div class="section">
              <div class="section-title">网关配置</div>

              <NForm label-placement="top" :show-feedback="false">
                <!-- 排他网关配置 -->
                <template v-if="isExclusiveGateway">
                  <NAlert type="info">
                    <b>排他网关（XOR）</b><br>
                    根据条件只选择一条分支执行。当有多条分支条件为true时，
                    按照在BPMN图中的顺序，第一个满足条件的分支被执行。
                  </NAlert>

                  <NFormItem label="默认流出路径" style="margin-top: 12px">
                    <NSelect
                      v-model:value="defaultFlow"
                      :options="outgoingFlows"
                      placeholder="请选择默认流出路径"
                      clearable
                      @update:value="updateGatewayProperties"
                    />
                    <NText depth="3" style="font-size: 12px">
                      当所有条件都不满足时，走默认路径
                    </NText>
                  </NFormItem>
                </template>

                <!-- 包容网关配置 -->
                <template v-if="isInclusiveGateway">
                  <NAlert type="info">
                    <b>包容网关（OR）</b><br>
                    根据条件选择多条满足条件的分支执行。
                    只有当所有分支都完成时，网关后续节点才会执行。
                  </NAlert>

                  <NFormItem label="默认流出路径" style="margin-top: 12px">
                    <NSelect
                      v-model:value="defaultFlow"
                      :options="outgoingFlows"
                      placeholder="请选择默认流出路径"
                      clearable
                      @update:value="updateGatewayProperties"
                    />
                  </NFormItem>

                  <NFormItem label="汇聚方式">
                    <NSelect
                      v-model:value="gatewayDirection"
                      :options="[
                        { label: '混合', value: 'mixed' },
                        { label: '分流', value: 'diverging' },
                        { label: '合流', value: 'converging' }
                      ]"
                      @update:value="updateGatewayProperties"
                    />
                  </NFormItem>
                </template>

                <!-- 并行网关配置 -->
                <template v-if="isParallelGateway">
                  <NAlert type="success">
                    <b>并行网关（AND）</b><br>
                    无条件地分流或合流所有分支。
                    分支数量取决于连接到网关的连线数量。
                  </NAlert>

                  <NFormItem label="网关方向" style="margin-top: 12px">
                    <NSelect
                      v-model:value="gatewayDirection"
                      :options="[
                        { label: '分流', value: 'Diverging' },
                        { label: '合流', value: 'Converging' },
                        { label: '混合', value: 'Mixed' }
                      ]"
                      @update:value="updateGatewayProperties"
                    />
                  </NFormItem>
                </template>
              </NForm>
            </div>
          </template>

          <!-- 事件属性 -->
          <template v-if="isStartEvent || isEndEvent">
            <NDivider />

            <div class="section">
              <div class="section-title">事件配置</div>

              <!-- 开始事件配置 -->
              <NForm v-if="isStartEvent" label-placement="top" :show-feedback="false">
                <NAlert type="info">
                  开始事件是流程的入口点，流程从开始事件启动
                </NAlert>

                <NFormItem label="开始类型" style="margin-top: 12px">
                  <NRadioGroup v-model:value="startEventType" @update:value="updateStartEventProperties">
                    <NSpace vertical>
                      <NRadio value="none">无</NRadio>
                      <NRadio value="timer">定时</NRadio>
                      <NRadio value="signal">信号</NRadio>
                      <NRadio value="message">消息</NRadio>
                      <NRadio value="error">错误</NRadio>
                    </NSpace>
                  </NRadioGroup>
                </NFormItem>

                <!-- 定时器配置 -->
                <template v-if="startEventType === 'timer'">
                  <NFormItem label="定时类型">
                    <NSelect
                      v-model:value="timerType"
                      :options="[
                        { label: '周期', value: 'cycle' },
                        { label: '日期', value: 'date' }
                      ]"
                      @update:value="updateStartEventProperties"
                    />
                  </NFormItem>

                  <NFormItem v-if="timerType === 'date'" label="日期">
                    <NDatePicker
                      v-model:value="timerDate"
                      type="datetime"
                      placeholder="请选择日期时间"
                      style="width: 100%"
                      @update:value="updateStartEventProperties"
                    />
                  </NFormItem>

                  <NFormItem v-if="timerType === 'cycle'" label="周期表达式">
                    <NInput
                      v-model:value="timerCycle"
                      placeholder="R3/PT10H/${now}"
                      @blur="updateStartEventProperties"
                    />
                    <NText depth="3" style="font-size: 12px">
                      ISO 8601格式，如 PT5M（每5分钟）、R3/PT1H（每小时，共3次）
                    </NText>
                  </NFormItem>
                </template>

                <!-- 信号配置 -->
                <template v-if="startEventType === 'signal'">
                  <NFormItem label="信号编码">
                    <NInput
                      v-model:value="signalRef"
                      placeholder="mySignal"
                      @blur="updateStartEventProperties"
                    />
                  </NFormItem>
                </template>

                <!-- 消息配置 -->
                <template v-if="startEventType === 'message'">
                  <NFormItem label="消息编码">
                    <NInput
                      v-model:value="messageRef"
                      placeholder="myMessage"
                      @blur="updateStartEventProperties"
                    />
                  </NFormItem>
                </template>

                <!-- 错误配置 -->
                <template v-if="startEventType === 'error'">
                  <NFormItem label="错误编码">
                    <NInput
                      v-model:value="errorRef"
                      placeholder="myError"
                      @blur="updateStartEventProperties"
                    />
                  </NFormItem>
                </template>
              </NForm>

              <!-- 结束事件配置 -->
              <NForm v-else label-placement="top" :show-feedback="false">
                <NAlert type="info">
                  结束事件表示流程的结束
                </NAlert>

                <NFormItem label="结束类型" style="margin-top: 12px">
                  <NRadioGroup v-model:value="endEventType" @update:value="updateEndEventProperties">
                    <NSpace vertical>
                      <NRadio value="none">无</NRadio>
                      <NRadio value="error">错误</NRadio>
                      <NRadio value="terminate">终止</NRadio>
                      <NRadio value="cancel">取消</NRadio>
                    </NSpace>
                  </NRadioGroup>
                </NFormItem>

                <!-- 错误结束 -->
                <template v-if="endEventType === 'error'">
                  <NFormItem label="错误编码">
                    <NInput
                      v-model:value="errorRef"
                      placeholder="myError"
                      @blur="updateEndEventProperties"
                    />
                  </NFormItem>
                </template>
              </NForm>
            </div>
          </template>

          <!-- 服务任务属性 -->
          <template v-if="isServiceTask">
            <NDivider />

            <div class="section">
              <div class="section-title">服务配置</div>

              <NForm label-placement="top" :show-feedback="false">
                <NAlert type="info">
                  服务任务用于自动化执行 Java 代码或 Web 服务
                </NAlert>

                <NFormItem label="实现类型" style="margin-top: 12px">
                  <NSelect
                    v-model:value="implementationType"
                    :options="[
                      { label: 'Java类', value: 'class' },
                      { label: '表达式', value: 'expression' },
                      { label: '委托表达式', value: 'delegateExpression' },
                      { label: '调用活动', value: 'callActivity' },
                      { label: '脚本', value: 'script' }
                    ]"
                    @update:value="updateServiceTaskProperties"
                  />
                </NFormItem>

                <!-- Java类 -->
                <NFormItem v-if="implementationType === 'class'" label="Java类">
                  <NInput
                    v-model:value="serviceClass"
                    placeholder="com.example.MyService"
                    @blur="updateServiceTaskProperties"
                  />
                </NFormItem>

                <!-- 表达式 -->
                <NFormItem v-if="implementationType === 'expression'" label="表达式">
                  <NInput
                    v-model:value="serviceExpression"
                    placeholder="${myBean.process()}"
                    @blur="updateServiceTaskProperties"
                  />
                </NFormItem>

                <!-- 委托表达式 -->
                <NFormItem v-if="implementationType === 'delegateExpression'" label="委托表达式">
                  <NInput
                    v-model:value="serviceDelegateExpression"
                    placeholder="${myDelegate}"
                    @blur="updateServiceTaskProperties"
                  />
                </NFormItem>

                <!-- 调用活动 -->
                <NFormItem v-if="implementationType === 'callActivity'" label="调用流程">
                  <NSelect
                    v-model:value="calledElement"
                    :options="calledProcessOptions"
                    filterable
                    placeholder="请选择调用的流程"
                    @update:value="updateServiceTaskProperties"
                  />
                </NFormItem>

                <!-- 脚本 -->
                <template v-if="implementationType === 'script'">
                  <NFormItem label="脚本类型">
                    <NSelect
                      v-model:value="scriptType"
                      :options="[
                        { label: 'JavaScript', value: 'javascript' },
                        { label: 'Groovy', value: 'groovy' }
                      ]"
                      @update:value="updateServiceTaskProperties"
                    />
                  </NFormItem>

                  <NFormItem label="脚本内容">
                    <NInput
                      v-model:value="scriptContent"
                      type="textarea"
                      :rows="4"
                      placeholder="请输入脚本内容"
                      @blur="updateServiceTaskProperties"
                    />
                  </NFormItem>
                </template>

                <NFormItem label="异步执行">
                  <NSwitch v-model:value="async" @update:value="updateServiceTaskProperties" />
                  <NText depth="3" style="margin-left: 8px; font-size: 12px">
                    异步执行可在后台运行
                  </NText>
                </NFormItem>

                <NFormItem label="排除不尽人意">
                  <NSwitch v-model:value="exclusive" @update:value="updateServiceTaskProperties" />
                  <NText depth="3" style="margin-left: 8px; font-size: 12px">
                    避免与其他异步任务冲突
                  </NText>
                </NFormItem>
              </NForm>
            </div>

            <NDivider />

            <!-- 监听器配置 -->
            <div class="section">
              <div class="section-title">执行监听器</div>

              <NForm label-placement="top" :show-feedback="false">
                <NButton block @click="addListener" style="margin-bottom: 12px">
                  <template #icon><NIcon><AddOutline /></NIcon></template>
                  添加监听器
                </NButton>

                <template v-if="listeners.length > 0">
                  <!-- 监听器列表 -->
                  <div class="listener-list">
                    <div
                      v-for="(listener, index) in listeners"
                      :key="index"
                      class="listener-item"
                    >
                      <div class="listener-item-header">
                        <NTag size="small" type="success">{{ listener.event }}</NTag>
                        <NText depth="3" style="font-size: 12px">{{ listener.type }}</NText>
                      </div>
                      <div class="listener-item-content">
                        <NText>
                          {{ listener.type === 'class' ? listener.class :
                             listener.type === 'expression' ? listener.expression :
                             listener.delegateExpression }}
                        </NText>
                      </div>
                      <div class="listener-item-actions">
                        <NButton
                          size="tiny"
                          quaternary
                          @click="moveListener(index, 'up')"
                          :disabled="index === 0"
                        >
                          上移
                        </NButton>
                        <NButton
                          size="tiny"
                          quaternary
                          @click="moveListener(index, 'down')"
                          :disabled="index === listeners.length - 1"
                        >
                          下移
                        </NButton>
                        <NButton size="tiny" quaternary type="info" @click="editListener(index)">
                          编辑
                        </NButton>
            <NPopconfirm @positive-click="removeListener(index)">
              <template #trigger>
                <NButton size="tiny" quaternary type="error">删除</NButton>
              </template>
              <template #default><span>确定删除此监听器？</span></template>
            </NPopconfirm>
                      </div>
                    </div>
                  </div>
                </template>

                <NText v-else depth="3" style="display: block; text-align: center">
                  暂无监听器
                </NText>
              </NForm>
            </div>
          </template>
        </NScrollbar>
      </div>

      <!-- 未选中元素时的提示 -->
      <div v-else class="no-selection">
        <NEmpty description="请选择一个元素" />
      </div>

      <!-- 监听器编辑弹窗 -->
      <NModal
        v-model:show="listenerModalVisible"
        preset="card"
        title="监听器配置"
        style="width: 500px"
        :segmented="{ content: true, footer: true }"
      >
        <NForm label-placement="top" :show-feedback="false">
          <NFormItem label="事件类型" required>
            <NSelect
              v-model:value="currentListener!.event"
              :options="getListenerEventOptions(elementType)"
              placeholder="请选择事件类型"
            />
          </NFormItem>

          <NFormItem label="执行类型" required>
            <NSelect
              v-model:value="currentListener!.type"
              :options="[
                { label: 'Java类', value: 'class' },
                { label: '表达式', value: 'expression' },
                { label: '委托表达式', value: 'delegateExpression' }
              ]"
              placeholder="请选择执行类型"
            />
          </NFormItem>

          <NFormItem
            v-if="currentListener?.type === 'class'"
            label="Java类"
            required
          >
            <NInput
              v-model:value="currentListener!.class"
              placeholder="com.example.MyListener"
            />
            <NText depth="3" style="font-size: 12px; display: block; margin-top: 4px">
              输入完整的类名，需实现对应的监听器接口
            </NText>
          </NFormItem>

          <NFormItem
            v-if="currentListener?.type === 'expression'"
            label="表达式"
            required
          >
            <NInput
              v-model:value="currentListener!.expression"
              placeholder="${myBean}"
            />
            <NText depth="3" style="font-size: 12px; display: block; margin-top: 4px">
              输入Spring Bean表达式
            </NText>
          </NFormItem>

          <NFormItem
            v-if="currentListener?.type === 'delegateExpression'"
            label="委托表达式"
            required
          >
            <NInput
              v-model:value="currentListener!.delegateExpression"
              placeholder="${myDelegate}"
            />
            <NText depth="3" style="font-size: 12px; display: block; margin-top: 4px">
              输入委托表达式，需实现Delegate接口
            </NText>
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="closeListenerModal">取消</NButton>
            <NButton type="primary" @click="saveListener">确定</NButton>
          </NSpace>
        </template>
      </NModal>
    </div>
  </div>
</template>

<style scoped>
.properties-panel-wrapper {
  width: 320px;
  background: rgb(var(--container-bg-color));
  border-left: 1px solid #e8e8e8;
  display: flex;
  flex-direction: column;
}

.properties-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .panel-header {
    padding: 12px 16px;
    border-bottom: 1px solid #e8e8e8;

    .panel-title {
      font-size: 14px;
      font-weight: 500;
      color: #262626;
    }
  }

  .panel-content {
    flex: 1;
    overflow-y: auto;
    padding: 16px;

    .element-type {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      background: var(--hover-bg-color);
      border-radius: 4px;
      margin-bottom: 16px;

      .type-icon {
        color: #1890ff;
      }

      span {
        font-size: 14px;
        font-weight: 500;
        color: #262626;
      }
    }

    .section {
      margin-bottom: 8px;

      .section-title {
        font-size: 13px;
        font-weight: 500;
        color: #595959;
        margin-bottom: 12px;
      }
    }
  }

  .no-selection {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
  }
}

/* 响应式调整 */
@media (max-width: 1200px) {
  .properties-panel-wrapper {
    width: 280px;
  }
}

/* 标签页样式优化 */
:deep(.n-tabs-nav) {
  margin-bottom: 12px;
}

:deep(.n-tab-pane) {
  padding: 12px 0;
}

/* 表单项样式优化 */
:deep(.n-form-item) {
  margin-bottom: 12px;
}

:deep(.n-form-item-label) {
  font-size: 12px;
  color: #666;
}

/* 折叠面板样式优化 */
:deep(.n-collapse-item) {
  margin-bottom: 8px;
}

:deep(.n-collapse-item__header) {
  font-size: 13px;
  font-weight: 500;
}

/* 告警提示样式 */
:deep(.n-alert) {
  margin-bottom: 8px;
}

/* 监听器列表样式 */
.listener-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.listener-item {
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;

  &:hover {
    border-color: #1890ff;
    background: #f0f7ff;
  }

  .listener-item-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 6px;
  }

  .listener-item-content {
    margin-bottom: 8px;

    .n-text {
      font-size: 12px;
      word-break: break-all;
    }
  }

  .listener-item-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }
}

/* 模态框样式 */
:deep(.n-modal) {
  .n-card {
    max-height: 80vh;
  }
}
</style>
