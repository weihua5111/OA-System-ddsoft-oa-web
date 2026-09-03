/**
 * BpmnEditor - BPMN流程设计器
 *
 * 功能:
 * 1. 基于bpmn-js的BPMN流程设计器，支持可视化设计流程
 * 2. 支持属性面板配置Flowable扩展属性
 * 3. 支持导入导出Flowable JSON格式
 * 4. 支持拖拽元素创建
 */
<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick, markRaw } from 'vue';
import {
  NButton,
  NButtonGroup,
  NSlider,
  NSpace,
  NTooltip,
  NSpin,
  NEmpty,
  NModal,
  NInput,
  useMessage,
  NIcon,
  NPopover,
  NTag,
  NSelect,
  NCheckbox
} from 'naive-ui';
// 20260822-性能优化：bpmn-js（约 600KB）及其样式改为“初始化编辑器时按需加载”。
// 原实现在组件模块顶层静态引入：任何引入本组件的页面都会把整个 bpmn 内核打进依赖链，
// 而本组件只在流程设计场景使用。现在首次 initEditor 时才下载，单例缓存后续复用。
async function loadBpmnModeler() {
  const [{ default: BpmnModeler }] = await Promise.all([
    import('bpmn-js/lib/Modeler'),
    // 样式与内核并行加载
    import('bpmn-js/dist/assets/diagram-js.css'),
    import('bpmn-js/dist/assets/bpmn-js.css'),
    import('bpmn-js/dist/assets/bpmn-font/css/bpmn-embedded.css')
  ]);
  return BpmnModeler;
}

// 自定义翻译模块（用于BpmnJS国际化）
import customTranslate from './utils/custom-translate';
// 自定义 ContextPadProvider（把"Append task"改为"Append user task"）
import customContextPad from './utils/custom-context-pad';

// BPMN与Flowable格式转换器
import { flowableJsonToBpmnXml, bpmnXmlToFlowableJson } from './utils/bpmn-converter';

// Flowable 扩展（使用 lowerCase 避免 UserTask 被保存为 task）
import flowableModdle from './moddle/flowable.json?raw';

defineOptions({ name: 'BpmnEditor' });

interface Props {
  /** BPMN XML或Flowable JSON格式的流程定义 */
  xml?: string;
  /** 是否为Flowable JSON格式，如果是则导入时先转换为BPMN XML */
  isFlowableJson?: boolean;
  /** 是否只读模式 */
  readonly?: boolean;
  /** 是否显示工具栏 */
  showToolbar?: boolean;
  /** 是否显示属性面板（BPMN 原生属性面板，含"流程/常规/文档/历史清理/任务列表..."等 Tab，普通用户不应使用） */
  showPropertiesPanel?: boolean;
  /** 流程名称 */
  processName?: string;
  /** 是否显示Flowable扩展属性面板 */
  showFlowableProperties?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  xml: '',
  isFlowableJson: false,
  readonly: false,
  showToolbar: true,
  showPropertiesPanel: false,
  processName: '流程设计',
  showFlowableProperties: true
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'save', xml: string, flowableJson?: string): void;
  (e: 'change', element: any): void;
  (e: 'error', error: Error): void;
  (e: 'import', xml: string): void;
}>();

const message = useMessage();

// Refs
const containerRef = ref<HTMLDivElement | null>(null);
const propertiesPanelRef = ref<HTMLDivElement | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);

// 加载状态
const loading = ref(false);
const currentXml = ref(props.xml);
const zoom = ref(1);
const element = ref<any>(null);
const isDirty = ref(false);

// 全屏状态：点击工具栏全屏按钮后，整个编辑器 position: fixed 覆盖全屏
const isFullscreen = ref(false);

function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
  // 切换全屏后等 DOM 更新，强制 bpmn-js 重新计算画布尺寸（不重算会留下旧 viewbox）
  nextTick(() => {
    if (bpmnModeler) {
      try {
        const canvas = bpmnModeler.get('canvas');
        canvas.resized();
        canvas.zoom('fit-viewport');
      } catch (e) {
        console.warn('bpmn-js 全屏后重算尺寸失败:', e);
      }
    }
  });
}

// 监听窗口尺寸变化，全屏/非全屏切换时也确保画布自适应
function handleWindowResize() {
  if (!bpmnModeler) return;
  try {
    bpmnModeler.get('canvas').resized();
  } catch (e) {
    // ignore
  }
}

// Flowable扩展属性面板可见性
const flowablePropsVisible = ref(false);
const assignee = ref('');
const candidateUsers = ref('');
const candidateGroups = ref('');
const formKey = ref('');
const dueDate = ref('');
const priority = ref('');
const asyncBefore = ref(false);
const asyncAfter = ref(false);

// 多实例配置
const multiInstanceType = ref('None');
const multiInstanceCollection = ref('');
const multiInstanceCardinality = ref('');
const multiInstanceVariable = ref('item');
const multiInstanceCondition = ref('');

// 定时器配置
const timerType = ref('None');
const timerTimeDate = ref('');
const timerDuration = ref('');
const timerCycle = ref('');
const timerRepeat = ref('');

// 流程设计器当前流程名称
const processName = ref(props.processName || '流程设计');
const processDocumentation = ref('');

// BPMN命名空间常量
const FLOWABLE_NS = 'http://flowable.org/bpmn';
const BPMN_NS = 'http://www.omg.org/spec/BPMN/20100524/MODEL';

// BpmnModeler实例对象
let bpmnModeler: any = null;

// 编辑器是否已就绪（成功 import 至少一次流程图，可正常 saveXML）。
// 暴露给父组件用于禁用保存按钮，避免 bpmnModeler 半初始化状态时保存空/坏数据。
const isReady = ref(false);

// 是否正在执行 importXML 流程（用于在保存/导出时避免与 importXML 并发，
// 触发 camunda/camunda-modeler#5750 描述的 BpmnDiOrdering 崩溃，进而漏掉 bpmndi:BPMNDiagram 节点）。
const importing = ref(false);

// 属性面板是否折叠（默认折叠：属性面板占用右侧 300px，折叠后画布区域更大）。
// 通过属性面板容器左侧边缘的浮起按钮（< / >）切换，状态由本组件内部控制，不持久化（刷新页面重置）。
const propertiesPanelCollapsed = ref(true);

/**
 * 切换属性面板折叠状态。
 * 折叠 = wrapper flex-basis 收缩到 24px（仅按钮可见）+ .properties-panel v-show 隐藏；
 * 展开 = wrapper 300px + .properties-panel v-show 显示。
 * 不调用 bpmn-js detach/attachTo：bpmn-js 创建时通过 parent DOM 一次性 attach，
 * 后续状态切换只影响 CSS 可见性，bpmn-js 内部状态保持稳定。
 * （bpmn-js properties-panel 在 display:none 时不会重新布局，只有 selection.changed 触发
 * 才重渲染，下一次切换可见时 bpmn-js 会重新计算布局，行为正常。）
 */
function togglePropertiesPanel(): void {
  propertiesPanelCollapsed.value = !propertiesPanelCollapsed.value;
}

// 默认流程模板XML，包含Flowable名称空间用于支持Flowable扩展属性
const defaultXml = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL"
                   xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
                   xmlns:dc="http://www.omg.org/spec/DD/20100524/DC"
                   xmlns:di="http://www.omg.org/spec/DD/20100524/DI"
                   xmlns:flowable="http://flowable.org/bpmn"
                   id="Definitions_1"
                   targetNamespace="http://flowable.org/test">
  <bpmn:process id="Process_1" isExecutable="true" name="${processName.value || '流程设计'}">
    <bpmn:startEvent id="StartEvent_1" name="开始事件" />
  </bpmn:process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_1">
      <bpmndi:BPMNShape id="StartEvent_1_di" bpmnElement="StartEvent_1">
        <dc:Bounds x="150" y="80" width="36" height="36" />
        <bpmndi:BPMNLabel>
          <dc:Bounds x="152" y="123" width="32" height="14" />
        </bpmndi:BPMNLabel>
      </bpmndi:BPMNShape>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</bpmn:definitions>`;

// 缩放比例限制
const minZoom = 0.3;
const maxZoom = 3.0;
const zoomStep = 0.1;

// 优先级选项
const priorityOptions = [
  { label: '最低优先级', value: '1' },
  { label: '低', value: '20' },
  { label: '普通优先级', value: '50' },
  { label: '高', value: '80' },
  { label: '紧急优先级', value: '100' }
];

// 多实例类型选项
const multiInstanceTypeOptions = [
  { label: '无', value: 'None' },
  { label: '串行会签（顺序）', value: 'sequential' },
  { label: '并行会签', value: 'parallel' }
];

// 定时器类型选项
const timerTypeOptions = [
  { label: '无', value: 'None' },
  { label: '时间点（timeDate）', value: 'timeDate' },
  { label: '持续时间（timeDuration）', value: 'timeDuration' },
  { label: '周期循环（timeCycle）', value: 'timeCycle' },
  { label: '重复（repeat）', value: 'repeat' }
];

// BPMN元素类型选项
const elementTypeOptions = [
  { label: '用户任务', value: 'bpmn:UserTask', icon: '用户' },
  { label: '服务任务', value: 'bpmn:ServiceTask', icon: '服务' },
  { label: '脚本任务', value: 'bpmn:ScriptTask', icon: '脚本' },
  { label: '发送任务', value: 'bpmn:SendTask', icon: '发送' },
  { label: '接收任务', value: 'bpmn:ReceiveTask', icon: '接收' },
  { label: '人工任务', value: 'bpmn:ManualTask', icon: '人工' },
  { label: '业务规则任务', value: 'bpmn:BusinessRuleTask', icon: '规则' },
  { label: '调用活动', value: 'bpmn:CallActivity', icon: '调用' }
];

// 网关类型选项
const gatewayTypeOptions = [
  { label: '排他网关', value: 'bpmn:ExclusiveGateway', icon: 'X' },
  { label: '并行网关', value: 'bpmn:ParallelGateway', icon: '+' },
  { label: '包容网关', value: 'bpmn:InclusiveGateway', icon: 'O' },
  { label: '事件网关', value: 'bpmn:EventBasedGateway', icon: 'E' }
];

// 事件类型选项
const eventTypeOptions = [
  { label: '空白开始事件', value: 'bpmn:StartEvent', icon: '开始' },
  { label: '空白结束事件', value: 'bpmn:EndEvent', icon: '结束' },
  { label: '消息开始事件', value: 'bpmn:StartEvent|message', icon: '消息' },
  { label: '定时器开始事件', value: 'bpmn:StartEvent|timer', icon: '定时' },
  { label: '信号开始事件', value: 'bpmn:StartEvent|signal', icon: '信号' },
  { label: '信号边界事件', value: 'bpmn:BoundaryEvent|signal', icon: '边界信号' },
  { label: '定时器边界事件', value: 'bpmn:BoundaryEvent|timer', icon: '边界定时' }
];

// 初始化BPMN设计器
async function initEditor() {
  if (!containerRef.value) {
    console.warn('[BpmnEditor] containerRef is null, waiting...');
    await nextTick();
    if (!containerRef.value) {
      console.error('[BpmnEditor] containerRef still null after nextTick');
      return;
    }
  }

  loading.value = true;

  try {
    // 等待 DOM 完全渲染
    await nextTick();

    // 20260822-性能优化：按需加载 bpmn-js 内核与样式（模块系统自带缓存，重复挂载不会重复下载）
    const BpmnModeler = await loadBpmnModeler();

    // 创建BpmnModeler实例
    bpmnModeler = new BpmnModeler({
      container: containerRef.value,
      keyboard: props.readonly ? null : {
        bindTo: document
      },
      additionalModules: [
        // 翻译模块：把按钮文字从英文替换为中文/友好文字
        customTranslate,
        // 自定义 ContextPadProvider：把"Append task"改为"Append user task"
        customContextPad
      ],
      moddleExtensions: {
        flowable: flowableModdle
      }
    });

    // 要加载的XML内容
    let xmlToLoad = props.xml;

    // 如果是Flowable JSON格式，则先转换为BPMN XML
    if (props.isFlowableJson && props.xml) {
      try {
        xmlToLoad = flowableJsonToBpmnXml(props.xml);
        message.success('Flowable JSON格式已成功转换为BPMN XML');
      } catch (e) {
        console.error('Flowable JSON转换失败:', e);
        xmlToLoad = props.xml;
      }
    }

    const xml = xmlToLoad || defaultXml;
    await importDiagram(xml);

    // 监听命令栈变化
    bpmnModeler.on('commandStack.changed', () => {
      isDirty.value = true;
    });

    // 修复 bpmn-js/moddlle-xml 自闭合标签 bug：
    // bpmn-js 18.21.0 + moddle-xml 将无子元素的 UserTask/ServiceTask 等序列化为
    // 自闭合标签 <bpmn:userTask .../>，但 Flowable XML parser 要求必须配对闭合。
    // 在 saveXML.serialized 事件中将所有自闭合的 Flowable 扩展标签改为显式闭合。
    bpmnModeler.on('saveXML.serialized', ({ xml }: { xml: string }) => {
      return xml
        .replace(/<(bpmn:(?:userTask|serviceTask|scriptTask|sendTask|receiveTask|manualTask|businessRuleTask|callActivity|subProcess|transaction)[^>]*)\/>/gi, '<$1></$1>')
        .replace(/<(flowable:(?:executionListener|taskListener|field|candidateStarter|formProperty|activitiOn|activitiExecutionEvent|activitiTaskEvent|activitiProcessEvent|activitiVariableEvent|activitiFormEvent|activitiHistoryEvent|activitiMembershipEvent)[^>]*)\/>/gi, '<$1></$1>');
    });

    bpmnModeler.on('selection.changed', (event: { newSelection: any[] }) => {
      if (event.newSelection.length > 0) {
        // markRaw: bpmn-js 内部对象使用 Object.defineProperty，
        // Vue Proxy 会导致 'get' on proxy 错误，markRaw 跳过响应式追踪
        element.value = markRaw(event.newSelection[0]);
        loadFlowableProperties(element.value);
        emit('change', element.value);
      } else {
        element.value = null;
        clearFlowableProperties();
      }
    });

    // MutationObserver 持续监听 DOM，确保名称输入框始终禁用
    const disableNameInput = () => {
      const nameInput = document.querySelector('#bio-properties-panel-name') as HTMLTextAreaElement;
      if (nameInput && !nameInput.disabled) {
        nameInput.disabled = true;
      }
    };
    const nameObserver = new MutationObserver(disableNameInput);
    nameObserver.observe(document.body, { childList: true, subtree: true });

    bpmnModeler.on('propertiesPanel.rendered', () => {
      nextTick(() => disableNameInput());
    });

    bpmnModeler.on('viewbox.changed', (event: { viewbox: { scale: number } }) => {
      zoom.value = event.viewbox.scale;
    });

  } catch (error) {
    console.error('初始化BPMN设计器失败:', error);
    isReady.value = false;
    emit('error', error as Error);
    message.error('初始化BPMN设计器失败');
  } finally {
    loading.value = false;
  }
}

// 加载Flowable扩展属性
function loadFlowableProperties(element: any) {
  if (!element || !element.businessObject) return;

  const bo = element.businessObject;
  const modeling = bpmnModeler?.get('modeling');

  if (!modeling) return;

  // 加载Flowable扩展属性
  assignee.value = bo.get?.('flowable:assignee') || '';
  candidateUsers.value = bo.get?.('flowable:candidateUsers') || '';
  candidateGroups.value = bo.get?.('flowable:candidateGroups') || '';
  formKey.value = bo.get?.('flowable:formKey') || '';
  dueDate.value = bo.get?.('flowable:dueDate') || '';
  priority.value = bo.get?.('flowable:priority') || '';
  asyncBefore.value = bo.get?.('flowable:asyncBefore') === true;
  asyncAfter.value = bo.get?.('flowable:asyncAfter') === true;

  // 加载多实例属性
  const loopCharacteristics = bo.get?.('loopCharacteristics');
  if (loopCharacteristics) {
    const isSequential = loopCharacteristics.get?.('isSequential');
    multiInstanceType.value = isSequential === true ? 'sequential' : 'parallel';
    multiInstanceCollection.value = loopCharacteristics.get?.('flowable:collection') || '';
    multiInstanceCardinality.value = loopCharacteristics.get?.('flowable:cardinality') || '';
    multiInstanceVariable.value = loopCharacteristics.get?.('flowable:elementVariable') || 'item';
    const completion = loopCharacteristics.get?.('completionCondition');
    multiInstanceCondition.value = completion?.get?.('body') || '';
  } else {
    multiInstanceType.value = 'None';
    multiInstanceCollection.value = '';
    multiInstanceCardinality.value = '';
    multiInstanceVariable.value = 'item';
    multiInstanceCondition.value = '';
  }

  // 加载定时器属性
  const eventDefinitions = bo.get?.('eventDefinitions') || [];
  let foundTimer = false;
  for (const ed of eventDefinitions) {
    if (ed.$type === 'bpmn:TimerEventDefinition') {
      foundTimer = true;
      timerType.value = ed.timeDate ? 'timeDate' : ed.timeDuration ? 'timeDuration' : ed.timeCycle ? 'timeCycle' : ed.timeRepeat ? 'repeat' : 'timeDuration';
      timerTimeDate.value = ed.timeDate?.get?.('body') || ed.timeDate || '';
      timerDuration.value = ed.timeDuration?.get?.('body') || ed.timeDuration || '';
      timerCycle.value = ed.timeCycle?.get?.('body') || ed.timeCycle || '';
      timerRepeat.value = ed.timeRepeat?.get?.('body') || ed.timeRepeat || '';
      break;
    }
  }
  if (!foundTimer) {
    timerType.value = 'None';
    timerTimeDate.value = '';
    timerDuration.value = '';
    timerCycle.value = '';
    timerRepeat.value = '';
  }
}

// 清空Flowable扩展属性
function clearFlowableProperties() {
  assignee.value = '';
  candidateUsers.value = '';
  candidateGroups.value = '';
  formKey.value = '';
  dueDate.value = '';
  priority.value = '';
  asyncBefore.value = false;
  asyncAfter.value = false;
  multiInstanceType.value = 'None';
  multiInstanceCollection.value = '';
  multiInstanceCardinality.value = '';
  multiInstanceVariable.value = 'item';
  multiInstanceCondition.value = '';
  timerType.value = 'None';
  timerTimeDate.value = '';
  timerDuration.value = '';
  timerCycle.value = '';
  timerRepeat.value = '';
}

// 更新Flowable扩展属性
function updateFlowableProperty(property: string, value: any) {
  if (!bpmnModeler || !element.value) return;

  const modeling = bpmnModeler.get('modeling');
  modeling.updateProperties(element.value, {
    [`flowable:${property}`]: value
  });

  isDirty.value = true;
}

// 应用Flowable扩展属性
function applyFlowableProperties() {
  if (!element.value) {
    message.warning('请先选择要设置属性的元素');
    return;
  }

  const modeling = bpmnModeler?.get('modeling');
  if (!modeling) return;

  const updates: Record<string, any> = {};

  if (assignee.value) updates['flowable:assignee'] = assignee.value;
  if (candidateUsers.value) updates['flowable:candidateUsers'] = candidateUsers.value;
  if (candidateGroups.value) updates['flowable:candidateGroups'] = candidateGroups.value;
  if (formKey.value) updates['flowable:formKey'] = formKey.value;
  if (dueDate.value) updates['flowable:dueDate'] = dueDate.value;
  if (priority.value) updates['flowable:priority'] = priority.value;
  updates['flowable:asyncBefore'] = asyncBefore.value;
  updates['flowable:asyncAfter'] = asyncAfter.value;

  // 多实例属性
  if (multiInstanceType.value !== 'None') {
    updates['flowable:multiInstanceType'] = multiInstanceType.value;
    if (multiInstanceCollection.value) updates['flowable:multiInstanceCollection'] = multiInstanceCollection.value;
    if (multiInstanceCardinality.value) updates['flowable:multiInstanceCardinality'] = multiInstanceCardinality.value;
    if (multiInstanceVariable.value) updates['flowable:multiInstanceVariable'] = multiInstanceVariable.value;
    if (multiInstanceCondition.value) updates['flowable:multiInstanceCondition'] = multiInstanceCondition.value;
  }

  // 定时器属性（适用于开始事件和边界事件）
  const elementType = selectedElementType.value;
  if ((elementType === 'bpmn:StartEvent' || elementType === 'bpmn:BoundaryEvent') && timerType.value !== 'None') {
    updates['eventDefinitionType'] = 'bpmn:TimerEventDefinition';
    if (timerType.value === 'timeDate') {
      updates['flowable:timeDate'] = timerTimeDate.value;
    } else if (timerType.value === 'timeDuration') {
      updates['flowable:timeDuration'] = timerDuration.value;
    } else if (timerType.value === 'timeCycle') {
      updates['flowable:timeCycle'] = timerCycle.value;
    } else if (timerType.value === 'repeat') {
      updates['flowable:timeRepeat'] = timerRepeat.value;
    }
  }

  modeling.updateProperties(element.value, updates);
  isDirty.value = true;
  message.success('Flowable属性已成功应用');
}

// 计算当前选中元素的类型
const selectedElementType = computed(() => {
  if (!element.value?.businessObject) return '';
  return element.value.businessObject.$type || '';
});

// 计算是否为用户任务
const isUserTask = computed(() => {
  return selectedElementType.value === 'bpmn:UserTask';
});

// 计算是否为网关
const isGateway = computed(() => {
  const type = selectedElementType.value;
  return type === 'bpmn:ExclusiveGateway' ||
         type === 'bpmn:ParallelGateway' ||
         type === 'bpmn:InclusiveGateway' ||
         type === 'bpmn:EventBasedGateway';
});

// 导入流程图
async function importDiagram(xml: string): Promise<void> {
  if (!bpmnModeler) return;

  importing.value = true;
  try {
    const result = await bpmnModeler.importXML(xml);
    if (result.warnings && result.warnings.length > 0) {
      console.warn('流程图导入警告:', result.warnings);
    }

    // 自动调整画布以适应视口
    await bpmnModeler.get('canvas').zoom('fit-viewport');
    currentXml.value = xml;
    isReady.value = true;
    emit('update:modelValue', xml);
  } catch (error) {
    console.error('流程图导入失败:', error);
    isReady.value = false;
    throw error;
  } finally {
    importing.value = false;
  }
}

// 获取XML内容
// 返回非空且 trim 后的 BPMN XML 字符串；bpmn-js 半初始化或 saveXML 抛错时 throw，
// 让调用方决定如何提示用户，而不是被静默返回空串、绕过前端校验、让后端 @NotBlank 报错。
async function getXml(): Promise<string> {
  if (!bpmnModeler) {
    throw new Error('编辑器尚未初始化');
  }

  // 等待 importXML 完成再 saveXML，否则触发 camunda/camunda-modeler#5750
  // 描述的 BpmnDiOrdering 崩溃：bpmndi:BPMNDiagram 节点丢失，刷新后只有 process
  // 语义部分（194 字节左右），加载时被 bpmn-js 走 auto-layout 重新布局成 3 节点。
  // 防御性最多等 3s（importXML 正常 < 500ms）。
  if (importing.value) {
    const waitStart = Date.now();
    while (importing.value && Date.now() - waitStart < 3000) {
      await new Promise(r => setTimeout(r, 50));
    }
    if (importing.value) {
      throw new Error('编辑器正在加载流程图，请稍后再试');
    }
  }

  let xml: string | undefined;
  try {
    const result = await bpmnModeler.saveXML({ format: true });
    xml = result?.xml;
    // 如果只有 process 没有 bpmndi，就是 bpmn-js DI 初始化的 bug（参见 camunda/camunda-modeler#5750）。
  } catch (error) {
    console.error('[BpmnEditor] saveXML 调用失败:', error);
    throw new Error('生成 BPMN XML 失败，请稍后重试');
  }

  // 防御性 trim：bpmn-js 在 importXML 失败 / 半初始化的状态机下调用 saveXML，
  // 可能返回只含空白（'\n' / ' '）的字符串，绕过 if (!xml) 检查，导致后端 @NotBlank 报错。
  const trimmed = (xml || '').trim();
  if (!trimmed) {
    throw new Error('生成的 BPMN XML 为空，请先在画布上绘制流程');
  }

  // 【双重保险】确保所有 Flowable 扩展标签都是显式闭合的。
  // 即使 saveXML.serialized 事件未触发（或 bpmn-js 内部重新序列化），
  // 这里也能在最后关口把 <bpmn:userTask .../> 改成 <bpmn:userTask ...></bpmn:userTask>，
  // 防止 Flowable XML parser 报 "must be terminated by matching end-tag"。
  return fixSelfClosingTags(trimmed);
}

/**
 * 将 BPMN XML 中所有自闭合的 Flowable 元素标签改为显式闭合。
 * bpmn-js 18.21.0 + moddle-xml 会将无子元素的 UserTask/ServiceTask 等序列化为
 * 自闭合标签 <bpmn:userTask .../>，但 Flowable XML parser 要求必须配对闭合。
 */
function fixSelfClosingTags(xml: string): string {
  return xml
    // 【关键修复】捕获组只含标签名，属性在外层。
    // 错误写法: <(bpmn:userTask ...)/> → <$1></$1> 导致属性在闭标签里重复出现。
    // 正确写法: <(bpmn:...)([^/]*)/>   → <$1$2></$1> 属性不重复。
    .replace(/<(bpmn:[a-zA-Z]+)([^/]*)\/>/g, '<$1$2></$1>')
    .replace(/<(flowable:[a-zA-Z]+)([^/]*)\/>/g, '<$1$2></$1>');
}

// 从 bpmn-js elementRegistry 提取流程步骤（不解析 XML，最准确）
async function getSteps(): Promise<{ stepId: string; stepName: string; stepType: string; iconType: number }[]> {
  if (!bpmnModeler) return [];
  try {
    const elementRegistry = bpmnModeler.get('elementRegistry');
    if (!elementRegistry) return [];
    const processRoot = elementRegistry.find((e: any) => e.type === 'bpmn:Process');
    const bo = processRoot?.businessObject;
    const flowElements = bo?.flowElements;
    if (!flowElements) return [];

    // 从 XML 提取 id->name 映射，作为 element.name 为空时的 fallback
    let xmlNameMap: Record<string, string> = {};
    try {
      const xml = await getXml();
      if (xml) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xml, 'text/xml');
        const processEl = xmlDoc.getElementsByTagName('process')[0] || xmlDoc.getElementsByTagName('bpmn:process')[0];
        if (processEl) {
          const TAG_NAMES = ['userTask', 'task', 'serviceTask', 'scriptTask', 'manualTask', 'startEvent', 'endEvent'];
          for (const tag of TAG_NAMES) {
            const els = processEl.getElementsByTagName(`bpmn:${tag}`);
            for (let i = 0; i < els.length; i++) {
              const id = els[i].getAttribute('id');
              const name = els[i].getAttribute('name');
              if (id && name) xmlNameMap[id] = name;
            }
          }
        }
      }
    } catch (e) {
      console.warn('[BpmnEditor] getSteps XML 解析失败:', e);
    }

    const steps: { stepId: string; stepName: string; stepType: string; iconType: number }[] = [];
    for (const el of flowElements as any[]) {
      const type: string = (el.$type || el.type || '') as string;
      if (!type) continue;
      let stepType = '';
      let iconType = 0;
      if (type.includes('StartEvent')) {
        stepType = 'startEvent';
        iconType = 2;
      } else if (type.includes('UserTask') || type.includes('Task')) {
        stepType = 'userTask';
        iconType = 1;
      } else if (type.includes('ServiceTask')) {
        stepType = 'serviceTask';
        iconType = 1;
      } else if (type.includes('ScriptTask')) {
        stepType = 'scriptTask';
        iconType = 1;
      } else if (type.includes('ManualTask')) {
        stepType = 'manualTask';
        iconType = 1;
      } else if (type.includes('EndEvent')) {
        stepType = 'endEvent';
        iconType = 3;
      } else {
        continue;
      }
      const elName = el.name || '';
      const xmlName = xmlNameMap[el.id] || '';
      const defaultName = stepType === 'startEvent' ? '开始' : stepType === 'endEvent' ? '结束' : '';
      const stepName = elName && elName !== el.id ? elName : (xmlName || defaultName);
      steps.push({
        stepId: el.id || '',
        stepName,
        stepType,
        iconType
      });
    }
    return steps;
  } catch (e) {
    console.warn('[BpmnEditor] getSteps 失败:', e);
    return [];
  }
}

// 保存流程
async function save() {
  const xml = await getXml();
  if (!xml) {
    message.error('保存流程失败');
    return;
  }

  // 如果需要，同时生成Flowable JSON格式
  let flowableJson = '';
  if (props.isFlowableJson || props.showFlowableProperties) {
    try {
      flowableJson = bpmnXmlToFlowableJson(xml);
    } catch (e) {
      console.warn('生成Flowable JSON失败:', e);
    }
  }

  currentXml.value = xml;
  isDirty.value = false;
  emit('save', xml, flowableJson);
  emit('update:modelValue', xml);
  // 20260619-陈伟华-修复重复"保存成功"提示：父组件 @save 回调里也会弹一次，
  // 这里再弹一次会让用户看到两个 success 提示。统一交给父组件控制提示。
  // message.success('保存成功');
}

// 导出Flowable JSON
async function exportFlowableJson() {
  const xml = await getXml();
  if (!xml) {
    message.error('导出失败');
    return;
  }

  try {
    const flowableJson = bpmnXmlToFlowableJson(xml);
    const blob = new Blob([flowableJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${props.processName || 'process'}.flowable.json`;
    link.click();
    URL.revokeObjectURL(url);
    message.success('Flowable JSON导出成功');
  } catch (error) {
    console.error('导出Flowable JSON失败:', error);
    message.error('导出失败');
  }
}

// 触发文件选择
function triggerFileInput() {
  fileInputRef.value?.click();
}

// 导入BPMN/XML文件
async function handleFileImport(event: Event) {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (e) => {
    const content = e.target?.result as string;
    if (!content) {
      message.error('读取文件失败');
      return;
    }

    // 如果是JSON文件，则导入为Flowable JSON格式
    if (file.name.endsWith('.json')) {
      try {
        const flowableXml = flowableJsonToBpmnXml(content);
        await importDiagram(flowableXml);
        message.success('Flowable JSON导入成功');
      } catch (e) {
        message.error('Flowable JSON格式错误');
      }
    } else {
      // BPMN XML格式导入
      await importDiagram(content);
      message.success('导入成功');
    }

    emit('import', content);
  };
  reader.readAsText(file);

  // 清空input值，允许重复选择同一文件
  target.value = '';
}

// 下载XML
function downloadXml() {
  getXml().then(xml => {
    const blob = new Blob([xml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${props.processName || 'process'}.bpmn`;
    link.click();
    URL.revokeObjectURL(url);
  });
}

// 撤销
function undo() {
  if (!bpmnModeler) return;
  bpmnModeler.get('commandStack').undo();
}

// 重做
function redo() {
  if (!bpmnModeler) return;
  bpmnModeler.get('commandStack').redo();
}

// 放大
function zoomIn() {
  if (!bpmnModeler) return;
  const canvas = bpmnModeler.get('canvas');
  canvas.zoom(zoom.value + zoomStep);
}

// 缩小
function zoomOut() {
  if (!bpmnModeler) return;
  const canvas = bpmnModeler.get('canvas');
  canvas.zoom(zoom.value - zoomStep);
}

// 重置缩放
function zoomReset() {
  if (!bpmnModeler) return;
  const canvas = bpmnModeler.get('canvas');
  canvas.zoom(1);
}

// 自动调整画布以适应视口
function fitViewport() {
  if (!bpmnModeler) return;
  const canvas = bpmnModeler.get('canvas');
  canvas.zoom('fit-viewport');
}

// 自动布局功能
function autoLayout() {
  message.info('自动布局功能开发中，请手动调整元素位置');
}

// 在画布中心点添加新节点（开始事件、结束事件、UserTask、Gateway、Script/ServiceTask 等共用）
function createShapeOnCanvas(type: string, name: string, extraProps: Record<string, any> = {}) {
  if (!bpmnModeler || props.readonly) {
    return;
  }

  const elementFactory = bpmnModeler.get('elementFactory');
  const modeling = bpmnModeler.get('modeling');
  const canvas = bpmnModeler.get('canvas');

  // 决定 parent：优先当前选中的 SubProcess / Participant / Process；否则根 Process
  const selection = bpmnModeler.get('selection');
  const selected = selection.get();
  let target: any = selected[0];

  // 优先用 elementRegistry 找 type=bpmn:Process 的根元素（语义根）。
  // 多次调用 elementRegistry.find 一次拿 process，避免 canvas.getRootElement() 返回
  // plane（BPMNDiagram 图形根）导致 createShape 出来的 shape 不在 process.flowElements
  // 里 —— 节点能画出来但移不动、存不进 XML（bpmn-js rules 拒绝移动"游离"shape）。
  const elementRegistry = bpmnModeler.get('elementRegistry');
  const rootProcess = elementRegistry?.find((e: any) => e.type === 'bpmn:Process')
    || bpmnModeler.get('canvas').getRootElements().find((e: any) => e.type === 'bpmn:Process');

  // 如果用户当前选中的是子流程/参与者，把节点加到它的父容器里（target.parent）。
  // 否则直接加到根 process。
  if (
    target &&
    target.parent &&
    ['bpmn:Process', 'bpmn:SubProcess', 'bpmn:Participant'].includes(target.parent.type)
  ) {
    target = target.parent;
  } else {
    target = rootProcess;
  }

  if (!target) {
    window.$message?.warning('未找到可用的流程容器，无法添加节点');
    return;
  }

  // 以当前视口中心作为新节点位置
  const viewbox = canvas.viewbox();
  const position = {
    x: viewbox.x + viewbox.width / 2 - 40,
    y: viewbox.y + viewbox.height / 2 - 25
  };

  const shape = elementFactory.createShape({ type });

  // 创建元素前先关闭网格吸附，否则元素创建后立即吸附回原点
  const gridSnapping = bpmnModeler.get('gridSnapping');
  const prev = gridSnapping?.isActive?.() ?? false;
  if (gridSnapping) gridSnapping.setActive(false);

  modeling.createShape(
    shape,
    position,
    target,
    { attach: false }
  );

  // 恢复网格吸附状态（不破坏用户之前的设置）
  if (gridSnapping) gridSnapping.setActive(prev);

  modeling.updateProperties(shape, { name, ...extraProps });
}

// 添加开始事件
function addStartEvent() {
  createShapeOnCanvas('bpmn:StartEvent', '开始事件');
}

// 添加结束事件
function addEndEvent() {
  createShapeOnCanvas('bpmn:EndEvent', '结束事件');
}

// 添加用户任务
function addUserTask() {
  createShapeOnCanvas('bpmn:UserTask', '用户任务');
}

// 添加并行网关
function addParallelGateway() {
  createShapeOnCanvas('bpmn:ParallelGateway', '并行网关');
}

// 添加排他网关
function addExclusiveGateway() {
  createShapeOnCanvas('bpmn:ExclusiveGateway', '排他网关');
}

// 添加包容网关
function addInclusiveGateway() {
  createShapeOnCanvas('bpmn:InclusiveGateway', '包容网关');
}

// 添加顺序多实例用户任务
function addSequentialUserTask() {
  createShapeOnCanvas('bpmn:UserTask', '顺序多实例任务', {
    'flowable:multiInstanceType': 'sequential'
  });
}

// 添加并行多实例用户任务
function addParallelUserTask() {
  createShapeOnCanvas('bpmn:UserTask', '并行多实例任务', {
    'flowable:multiInstanceType': 'parallel'
  });
}

// 添加脚本任务
function addScriptTask() {
  createShapeOnCanvas('bpmn:ScriptTask', '脚本任务');
}

// 添加服务任务
function addServiceTask() {
  createShapeOnCanvas('bpmn:ServiceTask', '服务任务');
}

// 添加发送任务
function addSendTask() {
  createShapeOnCanvas('bpmn:SendTask', '发送任务');
}

// 添加接收任务
function addReceiveTask() {
  createShapeOnCanvas('bpmn:ReceiveTask', '接收任务');
}

// 添加人工任务
function addManualTask() {
  createShapeOnCanvas('bpmn:ManualTask', '人工任务');
}

// 添加业务规则任务
function addBusinessRuleTask() {
  createShapeOnCanvas('bpmn:BusinessRuleTask', '业务规则任务');
}

// 添加调用活动
function addCallActivity() {
  createShapeOnCanvas('bpmn:CallActivity', '调用活动');
}

// 添加事件网关
function addEventBasedGateway() {
  createShapeOnCanvas('bpmn:EventBasedGateway', '事件网关');
}

// 删除选中的元素
function deleteElement() {
  if (!bpmnModeler || props.readonly || !element.value) return;

  const elementToDelete = element.value;

  // 通过 modeling 模块删除元素
  const modeling = bpmnModeler.get('modeling');
  modeling.removeElements([elementToDelete]);

  // 同步清空 Vue ref，让 toolbar 立即更新 disabled 状态
  element.value = null;
}

// 切换Flowable属性面板
function toggleFlowableProps() {
  flowablePropsVisible.value = !flowablePropsVisible.value;
}

// 监听XML变化，自动导入
watch(() => props.xml, async (newXml) => {
  if (newXml && newXml !== currentXml.value) {
    await importDiagram(newXml);
  }
});

// 组件挂载时初始化
onMounted(async () => {
  window.addEventListener('resize', handleWindowResize);
  await nextTick();
  await initEditor();
});

// 组件卸载时清理
onBeforeUnmount(() => {
  window.removeEventListener('resize', handleWindowResize);
  if (bpmnModeler) {
    bpmnModeler.destroy();
    bpmnModeler = null;
  }
});

// 导出方法供外部调用
defineExpose({
  getXml,
  save,
  downloadXml,
  importDiagram,
  isReady,
  zoomIn,
  zoomOut,
  zoomReset,
  fitViewport,
  undo,
  redo,
  addStartEvent,
  addEndEvent,
  addUserTask,
  addExclusiveGateway,
  addParallelGateway,
  addInclusiveGateway,
  addSequentialUserTask,
  addParallelUserTask,
  addScriptTask,
  addServiceTask,
  addSendTask,
  addReceiveTask,
  addManualTask,
  addBusinessRuleTask,
  addCallActivity,
  addEventBasedGateway,
  deleteElement,
  applyFlowableProperties,
  toggleFullscreen,
  getSteps
});
</script>

<template>
  <div class="bpmn-editor" :class="{ readonly, 'is-fullscreen': isFullscreen }">
    <!-- 工具栏区域 -->
    <div v-if="showToolbar" class="editor-toolbar">
      <NSpace :size="12" align="center">
        <!-- 文件操作工具栏按钮 -->
        <NButtonGroup size="small">
          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="save" :disabled="readonly" :aria-label="$t('common.ariaLabel.save')">
                <template #icon>
                  <Icon icon="material-symbols:save" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            保存流程
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="triggerFileInput" :aria-label="$t('common.ariaLabel.upload')">
                <template #icon>
                  <Icon icon="material-symbols:upload" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            导入流程
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="downloadXml" :aria-label="$t('common.ariaLabel.download')">
                <template #icon>
                  <Icon icon="material-symbols:download" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            导出XML
          </NTooltip>

          <NTooltip v-if="showFlowableProperties" :delay="300">
            <template #trigger>
              <NButton quaternary @click="exportFlowableJson" :aria-label="$t('common.ariaLabel.download')">
                <template #icon>
                  <Icon icon="material-symbols:file-download-outline" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            导出JSON
          </NTooltip>
        </NButtonGroup>

        <div class="toolbar-divider" />

        <!-- Flowable扩展属性快捷设置按钮 -->
        <NTooltip v-if="showFlowableProperties && !readonly" :delay="300">
          <template #trigger>
            <NButton
              quaternary
              :type="flowablePropsVisible ? 'primary' : 'default'"
              @click="toggleFlowableProps"
              :disabled="!element"
            >
              <template #icon>
                <Icon icon="material-symbols:tune" aria-hidden="true" />
              </template>
              Flowable属性
            </NButton>
          </template>
          Flowable扩展属性快捷设置
        </NTooltip>

        <div class="toolbar-divider" />

        <!-- 撤销和重做 -->
        <NButtonGroup size="small">
          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary :disabled="readonly" @click="undo" :aria-label="$t('common.ariaLabel.reset')">
                <template #icon>
                  <Icon icon="material-symbols:undo" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            撤销
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary :disabled="readonly" @click="redo">
                <template #icon>
                  <Icon icon="material-symbols:redo" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            重做
          </NTooltip>
        </NButtonGroup>

        <div class="toolbar-divider" />

        <!-- 添加流程元素按钮 -->
        <NButtonGroup v-if="!readonly" size="small">
          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addStartEvent">
                <template #icon>
                  <Icon icon="material-symbols:play-arrow" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            开始事件
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addEndEvent">
                <template #icon>
                  <Icon icon="material-symbols:stop-circle-outline" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            结束事件
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addUserTask">
                <template #icon>
                  <Icon icon="material-symbols:person-outline" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            用户任务
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addParallelUserTask" :aria-label="$t('common.ariaLabel.add')">
                <template #icon>
                  <Icon icon="material-symbols:group-add" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            并行多实例
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addScriptTask">
                <template #icon>
                  <Icon icon="material-symbols:code" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            脚本任务
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addServiceTask" :aria-label="$t('common.ariaLabel.settings')">
                <template #icon>
                  <Icon icon="material-symbols:settings" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            服务任务
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addSendTask">
                <template #icon>
                  <Icon icon="material-symbols:send" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            发送任务
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addReceiveTask">
                <template #icon>
                  <Icon icon="material-symbols:inbox" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            接收任务
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addManualTask">
                <template #icon>
                  <Icon icon="material-symbols:handyman" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            人工任务
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addBusinessRuleTask">
                <template #icon>
                  <Icon icon="material-symbols:rule" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            业务规则任务
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addCallActivity">
                <template #icon>
                  <Icon icon="material-symbols:call" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            调用活动
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addInclusiveGateway">
                <template #icon>
                  <Icon icon="material-symbols:circle" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            包容网关
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addEventBasedGateway">
                <template #icon>
                  <Icon icon="material-symbols:bolt" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            事件网关
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="addEventBasedGateway">
                <template #icon>
                  <Icon icon="material-symbols:bolt" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            事件网关
          </NTooltip>
        </NButtonGroup>

        <div class="toolbar-divider" />

        <!-- 缩放控制 -->
        <NButtonGroup size="small">
          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="zoomOut">
                <template #icon>
                  <Icon icon="material-symbols:zoom-out" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            缩小
          </NTooltip>

          <span class="zoom-value">{{ Math.round(zoom * 100) }}%</span>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="zoomIn">
                <template #icon>
                  <Icon icon="material-symbols:zoom-in" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            放大
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="zoomReset" :aria-label="$t('common.ariaLabel.star')">
                <template #icon>
                  <Icon icon="material-symbols:restart-alt" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            重置
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton quaternary @click="fitViewport">
                <template #icon>
                  <Icon icon="material-symbols:fit-screen" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            自动调整画布
          </NTooltip>
        </NButtonGroup>

        <div class="toolbar-divider" />

        <!-- 删除元素（禁用：未选中 或 根流程节点） -->
        <NTooltip
          v-if="!readonly"
          :delay="300"
          :disabled="!element || (element.type !== 'bpmn:Process' && element.type !== 'bpmn:Participant')"
        >
          <template #trigger>
            <NButton
              quaternary
              type="error"
              :disabled="!element || element.type === 'bpmn:Process' || element.type === 'bpmn:Participant'"
              @click="deleteElement"
             :aria-label="$t('common.ariaLabel.delete')">
              <template #icon>
                <Icon icon="material-symbols:delete-outline" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          {{ element && (element.type === 'bpmn:Process' || element.type === 'bpmn:Participant') ? '无法删除根节点' : '删除选中元素' }}
        </NTooltip>

        <!-- 全屏切换按钮 -->
        <NTooltip :delay="300">
          <template #trigger>
            <NButton quaternary @click="toggleFullscreen" :aria-label="$t('common.ariaLabel.fullscreen')">
              <template #icon>
                <Icon :icon="isFullscreen ? 'material-symbols:fullscreen-exit' : 'material-symbols:fullscreen'" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          {{ isFullscreen ? '退出全屏' : '全屏' }}
        </NTooltip>

        <!-- 保存状态提示 -->
        <div class="save-status">
          <span v-if="isDirty" class="unsaved">未保存</span>
          <span v-else class="saved">已保存</span>
        </div>
      </NSpace>
    </div>

    <!-- 流程设计器主体 -->
    <div class="editor-body">
      <!-- 用绝对定位的 loading overlay 替代 NSpin，避免 NSpin 的额外 DOM 破坏 flex 高度链 -->
      <div v-if="loading" class="editor-loading-overlay">
        <NSpin :show="loading" description="正在加载流程设计器..." />
      </div>
      <div class="editor-container">
        <!-- 画布区域 -->
        <div ref="containerRef" class="bpmn-canvas" />

        <!-- 属性面板（默认折叠，点击边缘的浮起按钮展开/收起，腾出画布空间） -->
        <div
          v-if="showPropertiesPanel && !readonly"
          class="properties-panel-wrapper"
          :class="{ 'is-collapsed': propertiesPanelCollapsed }"
        >
          <!--
            用 v-show 隐藏而不是 v-if 卸载：
            bpmn-js 的 properties-panel 模块在创建 BpmnModeler 时通过 parent DOM
            （行 276: parent: propertiesPanelRef.value）一次性 attach 到这个 DOM，
            后续模块内部依赖 parent DOM 持续存在（事件总线、模块引用）。
            v-if 卸载会让 parent 失效，bpmn-js 内部状态错乱。
            v-show 隐藏则保留 DOM + 子节点，折叠时 wrapper 0 宽，面板区不可见，
            但 bpmn-js 内部状态稳定。
          -->
          <div
            v-show="!propertiesPanelCollapsed"
            ref="propertiesPanelRef"
            class="properties-panel"
          />
          <button
            type="button"
            class="properties-panel-toggle"
            :title="propertiesPanelCollapsed ? '展开属性面板' : '收起属性面板'"
            @click="togglePropertiesPanel"
          >
            <Icon :icon="propertiesPanelCollapsed ? 'material-symbols:chevron-left' : 'material-symbols:chevron-right'" aria-hidden="true" />
          </button>
        </div>

        <!-- Flowable扩展属性快捷设置面板 -->
        <div
          v-if="flowablePropsVisible && !readonly"
          class="flowable-panel"
        >
          <div class="flowable-panel-header">
            <span>Flowable扩展属性</span>
            <NButton text @click="flowablePropsVisible = false">
              <Icon icon="material-symbols:close" aria-hidden="true" />
            </NButton>
          </div>
          <div class="flowable-panel-content">
              <div class="flowable-tip" v-if="!element">
                请先选择要设置属性的元素
              </div>
              <template v-else>
                <div class="prop-group">
                  <div class="prop-label">办理人</div>
                  <NInput
                    v-model:value="assignee"
                    placeholder="请输入办理人用户名"
                    size="small"
                  />
                </div>
                <div class="prop-group">
                  <div class="prop-label">候选用户</div>
                  <NInput
                    v-model:value="candidateUsers"
                    placeholder="请输入候选用户，多个用逗号分隔"
                    size="small"
                  />
                </div>
                <div class="prop-group">
                  <div class="prop-label">候选组</div>
                  <NInput
                    v-model:value="candidateGroups"
                    placeholder="请输入候选组，多个用逗号分隔"
                    size="small"
                  />
                </div>
                <div class="prop-group">
                  <div class="prop-label">表单Key</div>
                  <NInput
                    v-model:value="formKey"
                    placeholder="请输入表单标识KEY"
                    size="small"
                  />
                </div>
                <div class="prop-group">
                  <div class="prop-label">到期时间表达式</div>
                  <NInput
                    v-model:value="dueDate"
                    placeholder="格式: ${now()+7d}"
                    size="small"
                  />
                </div>
                <div class="prop-group">
                  <div class="prop-label">优先级</div>
                  <NSelect
                    v-model:value="priority"
                    :options="priorityOptions"
                    placeholder="请选择优先级"
                    size="small"
                    clearable
                  />
                </div>
                <div class="prop-group-inline">
                  <NCheckbox v-model:checked="asyncBefore" size="small">
                    异步执行前
                  </NCheckbox>
                  <NCheckbox v-model:checked="asyncAfter" size="small">
                    异步执行后
                  </NCheckbox>
                </div>
                <!-- 多实例配置 -->
                <div class="prop-group">
                  <div class="prop-label">多实例类型</div>
                  <NSelect
                    v-model:value="multiInstanceType"
                    :options="multiInstanceTypeOptions"
                    placeholder="请选择多实例类型"
                    size="small"
                    clearable
                  />
                </div>
                <template v-if="multiInstanceType !== 'None'">
                  <div class="prop-group">
                    <div class="prop-label">会签人员集合表达式</div>
                    <NInput
                      v-model:value="multiInstanceCollection"
                      placeholder="如: ${candidateUsers}"
                      size="small"
                    />
                  </div>
                  <div class="prop-group">
                    <div class="prop-label">会签数量（固定值）</div>
                    <NInput
                      v-model:value="multiInstanceCardinality"
                      placeholder="如: 3"
                      size="small"
                    />
                  </div>
                  <div class="prop-group">
                    <div class="prop-label">迭代变量名</div>
                    <NInput
                      v-model:value="multiInstanceVariable"
                      placeholder="默认: item"
                      size="small"
                    />
                  </div>
                  <div class="prop-group">
                    <div class="prop-label">完成条件表达式</div>
                    <NInput
                      v-model:value="multiInstanceCondition"
                      placeholder="默认: ${nrOfCompletedInstances/nrOfInstances >= 1}"
                      size="small"
                    />
                  </div>
                </template>
                <!-- 定时器配置（适用于开始事件和边界事件） -->
                <div class="prop-group">
                  <div class="prop-label">定时器类型</div>
                  <NSelect
                    v-model:value="timerType"
                    :options="timerTypeOptions"
                    placeholder="请选择定时器类型"
                    size="small"
                    clearable
                  />
                </div>
                <template v-if="timerType !== 'None'">
                  <div class="prop-group" v-if="timerType === 'timeDate'">
                    <div class="prop-label">触发时间点（ISO 8601）</div>
                    <NInput
                      v-model:value="timerTimeDate"
                      placeholder="如: 2025-12-31T23:59:59"
                      size="small"
                    />
                  </div>
                  <div class="prop-group" v-if="timerType === 'timeDuration'">
                    <div class="prop-label">持续时间</div>
                    <NInput
                      v-model:value="timerDuration"
                      placeholder="如: PT5M（5分钟）, PT1H（1小时）"
                      size="small"
                    />
                  </div>
                  <div class="prop-group" v-if="timerType === 'timeCycle'">
                    <div class="prop-label">循环周期（CRON）</div>
                    <NInput
                      v-model:value="timerCycle"
                      placeholder="如: R3/PT10M（第10分钟执行3次）"
                      size="small"
                    />
                  </div>
                  <div class="prop-group" v-if="timerType === 'repeat'">
                    <div class="prop-label">重复次数</div>
                    <NInput
                      v-model:value="timerRepeat"
                      placeholder="如: PT30S（每30秒）"
                      size="small"
                    />
                  </div>
                </template>
                <div class="prop-actions">
                  <NButton type="primary" size="small" @click="applyFlowableProperties">
                    应用属性
                  </NButton>
                </div>
              </template>
            </div>
          </div>
        </div>

      <!-- 用于导入文件的隐藏input -->
      <input
        ref="fileInputRef"
        type="file"
        accept=".bpmn,.xml,.json"
        style="display: none"
        @change="handleFileImport"
      />
    </div>
  </div>
</template>

<style scoped>
.bpmn-editor {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  overflow: hidden;
  background: #ffffff;
}

.bpmn-editor.readonly {
  border-color: var(--n-border-color);
}

/* 全屏模式：脱离父容器限制，铺满整个视口 */
.bpmn-editor.is-fullscreen {
  position: fixed;
  inset: 0;
  z-index: 9999;
  border-radius: 0;
  border: none;
  width: 100vw;
  height: 100vh;
}

.editor-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 4px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
  overflow-x: auto;
}

.toolbar-divider {
  width: 1px;
  height: 24px;
  background: var(--n-border-color);
  margin: 0 8px;
}

.zoom-value {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 50px;
  font-size: 12px;
  color: var(--n-text-color-3);
}

.save-status {
  margin-left: auto;
  font-size: 12px;
}

.save-status .unsaved {
  color: var(--n-warning-color);
}

.save-status .saved {
  color: var(--n-success-color);
}

/* 加载覆盖层：绝对定位覆盖在画布上，不参与父级 flex 高度链 */
.editor-body :deep(.editor-loading-overlay) {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.7);
  z-index: 10;
  pointer-events: none;
}

.editor-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  position: relative;
}

/* NSpin 渲染出的容器默认没有高度约束，必须强制 100% 否则会把 .editor-container 的 flex 高度吃掉 */
.editor-body :deep(.n-spin) {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  width: 100%;
}

.editor-body :deep(.n-spin-container) {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  width: 100%;
}

/* Naive UI 的 n-spin-content 是 n-spin-container 的直接子元素，
 * 没有显式高度会让父级 n-spin-container 高度坍塌（取 min-content） */
.editor-body :deep(.n-spin-content) {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  width: 100%;
}

.editor-container {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  width: 100%;
}

.bpmn-canvas {
  flex: 1 1 auto;
  min-height: 0;
  height: 100%;
  position: relative;
  background: #ffffff;
}

.bpmn-canvas :deep(.djs-container) {
  background: #ffffff !important;
  width: 100%;
  height: 100%;
}

/* bpmn-js 内部的 svg 默认高度 150px，需要强制 100% 撑满容器 */
.bpmn-canvas :deep(.djs-container svg) {
  display: block;
  width: 100%;
  height: 100%;
}

.bpmn-canvas :deep(.djs-palette) {
  left: 20px;
  top: 20px;
}

.properties-panel-wrapper {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  height: 100%;
  position: relative;
  /* 默认展开占 300px */
  flex: 0 0 300px;
  transition: flex-basis 0.2s ease;
}

/* 折叠：wrapper 仅占 24px（让按钮露出），0 宽会让按钮被裁掉。
 * 这里 flex-basis 24px + 内部没有展开的面板，按钮 absolute 定位自然落在 wrapper 中部。 */
.properties-panel-wrapper.is-collapsed {
  flex: 0 0 24px;
}

.properties-panel {
  width: 300px;
  height: 100%;
  border: 0px none rgba(0, 0, 0, 0);
  background-color: rgba(247, 247, 248, 1);
  overflow-y: auto;
  flex: 0 0 300px;
}

/* 折叠/展开切换按钮：浮在 wrapper 横向中点，纵向居中。
 * 展开时按钮在面板容器中部外侧（hover 提示），折叠时按钮在画布最右沿内侧。 */
.properties-panel-toggle {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 10;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 56px;
  padding: 0;
  background: rgba(247, 247, 248, 0.95);
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 6px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  color: #555;
  transition: background 0.15s ease, color 0.15s ease;
  font-size: 14px;
  line-height: 1;
}

.properties-panel-toggle:hover {
  background: rgba(230, 232, 238, 1);
  color: #1f2937;
}

/* 展开态下让按钮稍稍探出面板左沿，给用户视觉提示 */
.properties-panel-wrapper:not(.is-collapsed) .properties-panel-toggle {
  /* 展开时 left:0（贴着面板左沿），translate -50% 让按钮左半探到画布侧 */
  left: 0;
  border-radius: 6px 0 0 6px;
}

/* 折叠态：按钮居中在 24px 的 wrapper 内，全显 */
.properties-panel-wrapper.is-collapsed .properties-panel-toggle {
  border-radius: 6px;
  background: rgba(247, 247, 248, 1);
}

/* 强制覆盖 bpmn-js properties-panel 自带蓝色主题（@bpmn-io/properties-panel）
 * 它的默认蓝色（--bio-blue-base-color 等）跟 Naive UI 主色 (#0E42D2) 非常接近，
 * 在 group header、checkbox、输入聚焦等地方都会出现。这里全部改成中性色。 */
.properties-panel :deep(.bio-properties-panel),
.properties-panel :deep(.bio-properties-panel *) {
  --bio-blue-base-color: transparent;
  --bio-blue-base-color-bright: var(--n-text-color-2);
  --bio-blue-original-color-h: 220;
  --bio-blue-original-color-s: 0%;
  --bio-blue-original-color-l: 40%;
}

.properties-panel :deep(.bio-properties-panel-title) {
  background: transparent;
  color: var(--n-text-color-2);
  font-weight: 500;
}

.properties-panel :deep(.bio-properties-panel-group) {
  border-bottom: 1px solid var(--n-border-color);
  background: transparent;
}

.properties-panel :deep(.bio-properties-panel-header) {
  background: transparent;
}

/* group header 折叠按钮、箭头、hover 态也强制改成灰色，去掉所有蓝色高亮 */
.properties-panel :deep(.bio-properties-panel-group-header),
.properties-panel :deep(.bio-properties-panel-group-header:hover),
.properties-panel :deep(.bio-properties-panel-group-header:focus),
.properties-panel :deep(.bio-properties-panel-group-header *),
.properties-panel :deep(.bio-properties-panel-arrow),
.properties-panel :deep(.bio-properties-panel-collapsible-entry),
.properties-panel :deep(.bio-properties-panel-input),
.properties-panel :deep(.bio-properties-panel-checkbox),
.properties-panel :deep(.bio-properties-panel-checkbox-checked) {
  background: transparent !important;
  background-color: transparent !important;
  color: var(--n-text-color-2) !important;
  border-color: var(--n-border-color) !important;
  box-shadow: none !important;
}

/* 选中的 checkbox / 列表项用深灰色，不要用蓝色 */
.properties-panel :deep(.bio-properties-panel-checkbox-checked .bio-properties-panel-checkbox-checkmark) {
  background: var(--n-text-color-2) !important;
}

/* Flowable扩展属性快捷设置面板样式 */
.flowable-panel {
  width: 280px;
  height: 100%;
  border-left: 1px solid var(--n-border-color);
  background: #ffffff;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.flowable-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: #fafafa;
  border-bottom: 1px solid var(--n-border-color);
  font-weight: 500;
}

.flowable-panel-content {
  flex: 1;
  overflow-y: auto;
  padding: 12px 16px;
}

/* 覆盖 NaiveUI 组件在 flowable-panel 内的蓝色主题 */
.flowable-panel-content :deep(.n-checkbox--checked .n-checkbox-box) {
  background-color: var(--n-primary-color, #18a058);
}

.flowable-panel-content :deep(.n-base-selection--selected) {
  border-color: var(--n-border-color, #e5e7eb);
}

.flowable-tip {
  text-align: center;
  color: var(--n-text-color-3);
  padding: 20px 0;
  font-size: 13px;
}

.prop-group {
  margin-bottom: 12px;
}

.prop-label {
  font-size: 12px;
  color: var(--n-text-color-2);
  margin-bottom: 4px;
}

.prop-group-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.prop-checkbox-label {
  font-size: 12px;
  color: var(--n-text-color-2);
}

.prop-actions {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--n-border-color);
}

.prop-actions :deep(.n-button) {
  width: 100%;
}
</style>
