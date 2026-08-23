/**
 * BPMN XML 与 Flowable JSON 格式转换工具
 *
 * 关键说明：
 * 1. 旧版设计器使用 Flowable 的 JSON 格式存储模型
 * 2. 新版 bpmn.js 使用标准的 BPMN 2.0 XML 格式
 * 3. 本工具负责两种格式之间的双向转换，确保兼容性
 * 4. 提供 BPMN 元素属性与 JSON 之间的双向转换
 */

/**
 * BPMN 元素类型定义
 * 完整的 bpmn-js Element 类型定义
 */
export interface BpmnElement {
  id: string;
  type: string;
  businessObject?: BpmnBusinessObject;
  parent?: BpmnElement;
  source?: BpmnElement;
  target?: BpmnElement;
  label?: BpmnElement;
  labels?: BpmnElement[];
  outgoing?: BpmnElement[];
  incoming?: BpmnElement[];
}

export interface BpmnBusinessObject {
  id?: string;
  name?: string;
  $type?: string;
  $attrs?: Record<string, unknown>;
  get(key: string): unknown;
}

/**
 * BPMN 元素属性接口
 */
export interface BpmnElementJson {
  type: string;
  id: string;
  name?: string;
  documentation?: string;
  assignee?: string;
  candidateUsers?: string;
  candidateGroups?: string;
  dueDate?: string;
  priority?: string;
  formId?: string;
  allowBack?: boolean;
  allowDelegate?: boolean;
  allowWithdraw?: boolean;
  allowReject?: boolean;
  multiInstanceType?: string;
  timeLimit?: {
    enabled?: boolean;
    type?: string;
    value?: string;
    action?: string;
  };
  loopCharacteristics?: {
    isSequential?: boolean;
    completionCondition?: string;
  };
  listeners?: Array<{
    event: string;
    class?: string;
    expression?: string;
    delegateExpression?: string;
  }>;
  conditionExpression?: string;
}

/** 监听器类型（带 get 方法） */
export interface ListenerWithGet {
  event?: string;
  class?: string;
  expression?: string;
  delegateExpression?: string;
  type?: string;
  value?: string;
  get(key: string): unknown;
}

/** 多实例配置接口 */
export interface MultiInstanceConfig {
  type: 'none' | 'sequential' | 'parallel';
  completionCondition?: string;
}

/**
 * 超时配置接口
 */
export interface TimeLimitConfig {
  hasTimeLimit: boolean;
  timeLimitType?: string;
  timeLimitValue?: string;
  timeLimitAction?: string;
}

/**
 * Flowable JSON 形状接口
 */
export interface FlowableShape {
  resourceId?: string;
  stencil?: { id?: string };
  properties?: Record<string, unknown>;
  bounds?: {
    upperLeft?: { x?: number; y?: number };
    lowerRight?: { x?: number; y?: number };
  };
  outgoing?: Array<{ resourceId?: string }>;
  target?: { resourceId?: string };
  dockers?: Array<{ x?: number; y?: number }>;
  _sourceRef?: string;
}

/**
 * 形状边界接口
 */
export interface ShapeBounds {
  lowerRight: { x: number; y: number };
  upperLeft: { x: number; y: number };
}

/**
 * 监听器配置接口
 */
export interface ListenerConfig {
  event?: string;
  class?: string;
  expression?: string;
  delegateExpression?: string;
  type?: string;
  value?: string;
}

/**
 * Flowable JSON 完整结构接口
 */
export interface FlowableJson {
  modelId?: string;
  bounds?: {
    lowerRight?: { x?: number; y?: number };
    upperLeft?: { x?: number; y?: number };
  };
  properties?: Record<string, unknown>;
  childShapes: FlowableShape[];
  stencil?: { id?: string };
  stencilset?: {
    namespace?: string;
    url?: string;
  };
}

/**
 * 将 Flowable JSON 格式转换为 BPMN XML
 *
 * Flowable JSON 格式示例：
 * {
 *   "modelId": "xxx",
 *   "bounds": {...},
 *   "properties": {
 *     "process_id": "process_1",
 *     "name": "流程名称",
 *     "documentation": "流程描述",
 *     ...
 *   },
 *   "childShapes": [...],
 *   "stencil": {"id": "BPMNDiagram"},
 *   "stencilset": {...}
 * }
 *
 * @param flowableJson - Flowable JSON 对象或字符串
 * @returns BPMN 2.0 XML 字符串
 */
export function flowableJsonToBpmnXml(flowableJson: string | Record<string, unknown>): string {
  try {
    // 解析 JSON
    const jsonObj = typeof flowableJson === 'string' ? JSON.parse(flowableJson) : flowableJson;

    // 提取流程属性
    const properties = jsonObj.properties || {};
    const processId = properties.process_id || 'process_1';
    const processName = properties.name || '新流程';
    const documentation = properties.documentation || '';
    const namespace = properties.process_namespace || 'http://flowable.org/test';

    // 提取子元素（流程节点）
    const childShapes = jsonObj.childShapes || [];

    // 构建 BPMN XML
    let bpmnXml = `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL"
             xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
             xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
             xmlns:omgdc="http://www.omg.org/spec/DD/20100524/DC"
             xmlns:omgdi="http://www.omg.org/spec/DD/20100524/DI"
             xmlns:flowable="http://flowable.org/bpmn"
             typeLanguage="http://www.w3.org/2001/XMLSchema"
             expressionLanguage="http://www.w3.org/1999/XPath"
             targetNamespace="${namespace}">
  <process id="${processId}" name="${processName}" isExecutable="true">`;

    // 添加文档说明
    if (documentation) {
      bpmnXml += `
    <documentation>${escapeXml(documentation)}</documentation>`;
    }

    // 转换子元素
    const { elements, flows } = convertChildShapes(childShapes);

    // 添加流程元素
    bpmnXml += elements;

    // 添加连线
    bpmnXml += flows;

    bpmnXml += `
  </process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="${processId}">`;

    // 添加图形信息
    bpmnXml += convertDiagramInfo(childShapes);

    bpmnXml += `
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`;

    return bpmnXml;
  } catch (error) {
    console.error('Flowable JSON 转 BPMN XML 失败:', error);
    // 返回默认的空白流程
    return getDefaultBpmnXml();
  }
}

/**
 * 将 BPMN XML 转换为 Flowable JSON 格式
 *
 * @param bpmnXml - BPMN 2.0 XML 字符串
 * @returns Flowable JSON 字符串
 */
export function bpmnXmlToFlowableJson(bpmnXml: string): string {
  try {
    // 解析 XML
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(bpmnXml, 'text/xml');

    // 检查解析错误
    const parseError = xmlDoc.getElementsByTagName('parsererror');
    if (parseError.length > 0) {
      throw new Error('XML 解析失败');
    }

    // 获取 process 元素
    const processElement = xmlDoc.getElementsByTagName('process')[0];
    if (!processElement) {
      throw new Error('未找到 process 元素');
    }

    // 提取流程属性
    const processId = processElement.getAttribute('id') || 'process_1';
    const processName = processElement.getAttribute('name') || '新流程';
    const namespace = xmlDoc.documentElement.getAttribute('targetNamespace') || 'http://flowable.org/test';

    // 提取文档说明
    const docElements = processElement.getElementsByTagName('documentation');
    const documentation = docElements.length > 0 ? docElements[0].textContent || '' : '';

    // 构建 Flowable JSON 对象
    const flowableJson: FlowableJson = {
      modelId: '',
      bounds: {
        lowerRight: { x: 1200, y: 1050 },
        upperLeft: { x: 0, y: 0 }
      },
      properties: {
        process_id: processId,
        name: processName,
        documentation: documentation,
        process_author: '',
        process_version: '',
        process_namespace: namespace,
        process_historylevel: '',
        isexecutable: true,
        dataproperties: '',
        executionlisteners: '',
        eventlisteners: '',
        signaldefinitions: '',
        messagedefinitions: '',
        escalationdefinitions: '',
        process_potentialstarteruser: 'xxxx',
        process_potentialstartergroup: '',
        iseagerexecutionfetch: 'false'
      },
      childShapes: [],
      stencil: { id: 'BPMNDiagram' },
      stencilset: {
        namespace: 'http://b3mn.org/stencilset/bpmn2.0#',
        url: '../editor/stencilsets/bpmn2.0/bpmn2.0.json'
      }
    };

    // 转换子元素
    flowableJson.childShapes = convertBpmnElements(processElement, xmlDoc);

    console.log('=== 生成的 Flowable JSON ===');
    console.log('childShapes 数量:', flowableJson.childShapes.length);

    return JSON.stringify(flowableJson);
  } catch (error) {
    console.error('BPMN XML 转 Flowable JSON 失败:', error);
    return getDefaultFlowableJson();
  }
}

/**
 * 转换子元素（从 Flowable JSON 到 BPMN XML）
 */
function convertChildShapes(childShapes: FlowableShape[]): { elements: string; flows: string } {
  let elements = '';
  let flows = '';

  // 构建 outgoing 映射
  const outgoingMap = new Map<string, string[]>();

  childShapes.forEach((shape) => {
    const stencilId = shape.stencil?.id || '';
    if (stencilId !== 'SequenceFlow' && shape.outgoing && shape.outgoing.length > 0) {
      const outgoingFlows = shape.outgoing.map((o) => o.resourceId || '');
      outgoingMap.set(shape.resourceId || '', outgoingFlows);
    }
  });

  // 处理所有元素
  childShapes.forEach((shape) => {
    const stencilId = shape.stencil?.id || '';
    const resourceId = shape.resourceId || '';
    const properties = shape.properties || {};

    switch (stencilId) {
      case 'StartNoneEvent':
        elements += `
    <startEvent id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'EndNoneEvent':
        elements += `
    <endEvent id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'UserTask':
        elements += `
    <userTask id="${resourceId}" name="${escapeXml((properties.name as string) || '')}${properties.usertaskassignment ? ` flowable:assignee="${escapeXml(properties.usertaskassignment as string)}"` : ''}/>`;
        break;

      case 'ServiceTask':
        elements += `
    <serviceTask id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'Task':
        elements += `
    <task id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'SequenceFlow': {
        let sourceRef = '';
        for (const [nodeId, flowIds] of outgoingMap.entries()) {
          if (flowIds.includes(resourceId)) {
            sourceRef = nodeId;
            break;
          }
        }
        const targetRef = shape.target?.resourceId || '';

        if (sourceRef && targetRef) {
          flows += `
    <sequenceFlow id="${resourceId}" name="${escapeXml((properties.name as string) || '')}" sourceRef="${sourceRef}" targetRef="${targetRef}"/>`;
        }
        break;
      }

      case 'ExclusiveGateway':
        elements += `
    <exclusiveGateway id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'ParallelGateway':
        elements += `
    <parallelGateway id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'InclusiveGateway':
        elements += `
    <inclusiveGateway id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'EventGateway':
        elements += `
    <eventBasedGateway id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'SubProcess':
        elements += `
    <subProcess id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'CallActivity':
        elements += `
    <callActivity id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'TextAnnotation':
        elements += `
    <textAnnotation id="${resourceId}">
      <text>${escapeXml((properties.name as string) || '')}</text>
    </textAnnotation>`;
        break;

      case 'ManualTask':
        elements += `
    <manualTask id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'BusinessRuleTask':
        elements += `
    <businessRuleTask id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      case 'ScriptTask':
        elements += `
    <scriptTask id="${resourceId}" name="${escapeXml((properties.name as string) || '')}"/>`;
        break;

      default:
        if (stencilId) {
          console.warn('未知的 stencil 类型:', stencilId);
        }
    }
  });

  return { elements, flows };
}

/**
 * 转换图形信息
 */
function convertDiagramInfo(childShapes: FlowableShape[]): string {
  let diagramInfo = '';

  childShapes.forEach((shape) => {
    const resourceId = shape.resourceId || '';
    const bounds = shape.bounds || {};
    const stencilId = shape.stencil?.id || '';

    if (stencilId === 'SequenceFlow') {
      // 处理连线
      const dockers = shape.dockers || [];
      let waypoints = '';

      if (dockers.length >= 2) {
        dockers.forEach((docker) => {
          const x = docker.x || 0;
          const y = docker.y || 0;
          waypoints += `
        <omgdi:waypoint x="${x}" y="${y}"/>`;
        });
      }

      if (waypoints) {
        diagramInfo += `
      <bpmndi:BPMNEdge id="BPMNEdge_${resourceId}" bpmnElement="${resourceId}">${waypoints}
      </bpmndi:BPMNEdge>`;
      }
    } else {
      // 处理普通元素
      const x = bounds.upperLeft?.x || 0;
      const y = bounds.upperLeft?.y || 0;
      const width = (bounds.lowerRight?.x || 0) - x;
      const height = (bounds.lowerRight?.y || 0) - y;

      diagramInfo += `
      <bpmndi:BPMNShape id="BPMNShape_${resourceId}" bpmnElement="${resourceId}">
        <omgdc:Bounds x="${x}" y="${y}" width="${width}" height="${height}"/>
      </bpmndi:BPMNShape>`;
    }
  });

  return diagramInfo;
}

/**
 * 转换 BPMN 元素
 */
function convertBpmnElements(processElement: Element, xmlDoc: Document): FlowableShape[] {
  const childShapes: FlowableShape[] = [];

  const children = processElement.children;

  for (let i = 0; i < children.length; i++) {
    const element = children[i];
    const tagName = element.tagName;
    const elementId = element.getAttribute('id') || '';
    const elementName = element.getAttribute('name') || '';

    // 确定 stencil ID
    let stencilId = '';
    switch (tagName) {
      case 'startEvent':
        stencilId = 'StartNoneEvent';
        break;
      case 'endEvent':
        stencilId = 'EndNoneEvent';
        break;
      case 'userTask':
        stencilId = 'UserTask';
        break;
      case 'serviceTask':
        stencilId = 'ServiceTask';
        break;
      case 'task':
        stencilId = 'UserTask';
        break;
      case 'exclusiveGateway':
        stencilId = 'ExclusiveGateway';
        break;
      case 'parallelGateway':
        stencilId = 'ParallelGateway';
        break;
      case 'inclusiveGateway':
        stencilId = 'InclusiveGateway';
        break;
      case 'eventBasedGateway':
        stencilId = 'EventGateway';
        break;
      case 'sequenceFlow':
        stencilId = 'SequenceFlow';
        break;
      default:
        stencilId = tagName;
    }

    // 获取图形信息
    const bounds = getBoundsFromDiagram(xmlDoc, elementId);

    let shape: FlowableShape | null = null;

    // 根据元素类型转换
    switch (tagName) {
      case 'startEvent':
        shape = createStartEventShape(elementId, elementName, bounds);
        break;
      case 'endEvent':
        shape = createEndEventShape(elementId, elementName, bounds);
        break;
      case 'userTask':
        shape = createUserTaskShape(element, elementId, elementName, bounds);
        break;
      case 'serviceTask':
        shape = createServiceTaskShape(elementId, elementName, bounds);
        break;
      case 'task':
        shape = createTaskShape(elementId, elementName, bounds);
        break;
      case 'exclusiveGateway':
        shape = createGatewayShape(elementId, elementName, bounds, 'ExclusiveGateway');
        break;
      case 'parallelGateway':
        shape = createGatewayShape(elementId, elementName, bounds, 'ParallelGateway');
        break;
      case 'inclusiveGateway':
        shape = createGatewayShape(elementId, elementName, bounds, 'InclusiveGateway');
        break;
      case 'sequenceFlow':
        shape = createSequenceFlowShape(element, elementId, elementName, childShapes);
        break;
      default:
        console.warn('未知的 BPMN 元素类型:', tagName);
    }

    if (shape) {
      childShapes.push(shape);
    }
  }

  // 填充节点的 outgoing
  childShapes.forEach((shape) => {
    if (shape.stencil?.id === 'SequenceFlow' && shape._sourceRef) {
      const sourceNode = childShapes.find((s) => s.resourceId === shape._sourceRef);
      if (sourceNode) {
        sourceNode.outgoing!.push({ resourceId: shape.resourceId });
      }
      delete shape._sourceRef;
    }
  });

  return childShapes;
}

// ==================== 辅助函数 ====================

function createStartEventShape(id: string, name: string, bounds: ShapeBounds) {
  return {
    resourceId: id,
    properties: {
      overrideid: '',
      name: name,
      documentation: '',
      executionlisteners: '',
      initiator: '',
      formkeydefinition: '',
      formreference: '',
      formfieldvalidation: true,
      formproperties: ''
    },
    stencil: { id: 'StartNoneEvent' },
    childShapes: [],
    outgoing: [],
    bounds: bounds,
    dockers: []
  };
}

function createEndEventShape(id: string, name: string, bounds: ShapeBounds) {
  return {
    resourceId: id,
    properties: {
      overrideid: '',
      name: name,
      documentation: '',
      executionlisteners: ''
    },
    stencil: { id: 'EndNoneEvent' },
    childShapes: [],
    outgoing: [],
    bounds: bounds,
    dockers: []
  };
}

function createUserTaskShape(element: Element, id: string, name: string, bounds: ShapeBounds) {
  const assignee = element.getAttributeNS('http://flowable.org/bpmn', 'assignee') || '';
  return {
    resourceId: id,
    properties: {
      overrideid: '',
      name: name,
      documentation: '',
      asynchronousdefinition: 'false',
      exclusivedefinition: 'false',
      executionlisteners: '',
      multiinstance_type: 'None',
      multiinstance_cardinality: '',
      multiinstance_collection: '',
      multiinstance_variable: '',
      multiinstance_condition: '',
      isforcompensation: 'false',
      usertaskassignment: assignee,
      formkeydefinition: '',
      formreference: '',
      formfieldvalidation: true,
      duedatedefinition: '',
      prioritydefinition: '',
      formproperties: '',
      tasklisteners: '',
      skipexpression: '',
      categorydefinition: ''
    },
    stencil: { id: 'UserTask' },
    childShapes: [],
    outgoing: [],
    bounds: bounds,
    dockers: []
  };
}

function createServiceTaskShape(id: string, name: string, bounds: ShapeBounds) {
  return {
    resourceId: id,
    properties: {
      overrideid: '',
      name: name,
      documentation: '',
      asynchronousdefinition: 'false',
      exclusivedefinition: 'false',
      executionlisteners: '',
      multiinstance_type: 'None',
      servicetaskclass: '',
      servicetaskexpression: '',
      servicetaskdelegateexpression: '',
      servicetaskfields: '',
      servicetaskresultvariable: ''
    },
    stencil: { id: 'ServiceTask' },
    childShapes: [],
    outgoing: [],
    bounds: bounds,
    dockers: []
  };
}

function createTaskShape(id: string, name: string, bounds: ShapeBounds) {
  return {
    resourceId: id,
    properties: {
      overrideid: '',
      name: name,
      documentation: '',
      asynchronousdefinition: 'false',
      exclusivedefinition: 'false',
      executionlisteners: '',
      multiinstance_type: 'None',
      usertaskassignment: '',
      formkeydefinition: '',
      formreference: '',
      formfieldvalidation: true
    },
    stencil: { id: 'UserTask' },
    childShapes: [],
    outgoing: [],
    bounds: bounds,
    dockers: []
  };
}

function createGatewayShape(id: string, name: string, bounds: ShapeBounds, type: string) {
  return {
    resourceId: id,
    properties: {
      overrideid: '',
      name: name,
      documentation: '',
      asynchronousdefinition: 'false',
      exclusivedefinition: 'false',
      executionlisteners: '',
      defaultflow: ''
    },
    stencil: { id: type },
    childShapes: [],
    outgoing: [],
    bounds: bounds,
    dockers: []
  };
}

function createSequenceFlowShape(element: Element, id: string, name: string, childShapes: FlowableShape[]) {
  const sourceRef = element.getAttribute('sourceRef') || '';
  const targetRef = element.getAttribute('targetRef') || '';

  const dockers = getWaypointsFromDiagram(null, id, sourceRef, targetRef, childShapes);

  return {
    resourceId: id,
    properties: {
      overrideid: '',
      name: name,
      documentation: '',
      conditionsequenceflow: '',
      executionlisteners: '',
      defaultflow: 'false',
      skipexpression: ''
    },
    stencil: { id: 'SequenceFlow' },
    childShapes: [],
    outgoing: [{ resourceId: targetRef }],
    target: { resourceId: targetRef },
    dockers: dockers,
    bounds: { lowerRight: { x: 0, y: 0 }, upperLeft: { x: 0, y: 0 } },
    _sourceRef: sourceRef
  };
}

function getBoundsFromDiagram(xmlDoc: Document, elementId: string): ShapeBounds {
  const defaultBounds: ShapeBounds = {
    lowerRight: { x: 130, y: 130 },
    upperLeft: { x: 100, y: 100 }
  };

  try {
    const shapes = xmlDoc.getElementsByTagName('bpmndi:BPMNShape');
    for (let i = 0; i < shapes.length; i++) {
      const shape = shapes[i];
      const bpmnElement = shape.getAttribute('bpmnElement');

      if (bpmnElement === elementId) {
        const boundsElement = shape.getElementsByTagName('omgdc:Bounds')[0];
        if (boundsElement) {
          const x = parseFloat(boundsElement.getAttribute('x') || '100');
          const y = parseFloat(boundsElement.getAttribute('y') || '100');
          const width = parseFloat(boundsElement.getAttribute('width') || '30');
          const height = parseFloat(boundsElement.getAttribute('height') || '30');

          return {
            lowerRight: { x: Math.round(x + width), y: Math.round(y + height) },
            upperLeft: { x: Math.round(x), y: Math.round(y) }
          };
        }
      }
    }
  } catch (error) {
    console.error('获取图形信息失败:', error);
  }

  return defaultBounds;
}

function getWaypointsFromDiagram(
  _xmlDoc: Document | null,
  elementId: string,
  sourceRef: string,
  targetRef: string,
  childShapes: FlowableShape[]
): { x: number; y: number }[] {
  const dockers: { x: number; y: number }[] = [];

  const sourceShape = childShapes.find((s) => s.resourceId === sourceRef);
  const targetShape = childShapes.find((s) => s.resourceId === targetRef);

  if (sourceShape && targetShape) {
    // 根据源节点类型设置起点
    const sourceStencilId = sourceShape.stencil?.id;
    if (sourceStencilId === 'StartNoneEvent') {
      dockers.push({ x: 15, y: 15 });
    } else if (sourceStencilId === 'EndNoneEvent') {
      dockers.push({ x: 14, y: 14 });
    } else {
      dockers.push({ x: 50, y: 40 });
    }

    // 根据目标节点类型设置终点
    const targetStencilId = targetShape.stencil?.id;
    if (targetStencilId === 'StartNoneEvent') {
      dockers.push({ x: 15, y: 15 });
    } else if (targetStencilId === 'EndNoneEvent') {
      dockers.push({ x: 14, y: 14 });
    } else {
      dockers.push({ x: 50, y: 40 });
    }
  } else {
    dockers.push({ x: 15, y: 15 });
    dockers.push({ x: 50, y: 40 });
  }

  return dockers;
}

/**
 * XML 特殊字符转义
 */
function escapeXml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * 获取默认的 BPMN XML
 */
function getDefaultBpmnXml(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL"
             xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
             xmlns:omgdc="http://www.omg.org/spec/DD/20100524/DC"
             xmlns:omgdi="http://www.omg.org/spec/DD/20100524/DI"
             xmlns:flowable="http://flowable.org/bpmn"
             targetNamespace="http://flowable.org/test">
  <process id="process_1" name="新流程" isExecutable="true">
    <startEvent id="startEvent1" name="开始"/>
  </process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="process_1">
      <bpmndi:BPMNShape id="BPMNShape_startEvent1" bpmnElement="startEvent1">
        <omgdc:Bounds x="100" y="100" width="36" height="36"/>
      </bpmndi:BPMNShape>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`;
}

/**
 * 获取默认的 Flowable JSON
 */
function getDefaultFlowableJson(): string {
  return JSON.stringify({
    modelId: '',
    bounds: {
      lowerRight: { x: 1200, y: 1050 },
      upperLeft: { x: 0, y: 0 }
    },
    properties: {
      process_id: 'process_1',
      name: '新流程',
      documentation: '',
      process_author: '',
      process_version: '',
      process_namespace: 'http://flowable.org/test',
      isexecutable: true
    },
    childShapes: [],
    stencil: { id: 'BPMNDiagram' },
    stencilset: {
      namespace: 'http://b3mn.org/stencilset/bpmn2.0#',
      url: '../editor/stencilsets/bpmn2.0/bpmn2.0.json'
    }
  });
}

// ==================== BPMN 元素属性转换 ====================

/**
 * 将 BPMN 元素转换为 JSON
 *
 * @param element - BPMN 元素对象（包含 businessObject）
 * @returns 元素属性 JSON
 */
export function convertElementToJson(element: BpmnElement): BpmnElementJson | null {
  if (!element || !element.businessObject) {
    return null;
  }

  // 使用类型断言确保 businessObject 有正确的类型
  const bo = element.businessObject as unknown as BpmnBusinessObject;

  const result: BpmnElementJson = {
    type: bo.$type || '',
    id: (bo.get('id') as string) || '',
    name: (bo.get('name') as string) || ''
  };

  // 文档说明
  const documentation = bo.get('documentation') as Array<{ get(key: string): unknown }> | undefined;
  if (documentation && documentation.length > 0) {
    result.documentation = (documentation[0].get('text') as string) || '';
  }

  // Flowable 扩展属性 - 分配规则
  const assignee = bo.get('flowable:assignee');
  if (assignee) {
    result.assignee = assignee as string;
  }

  const candidateUsers = bo.get('flowable:candidateUsers');
  if (candidateUsers) {
    result.candidateUsers = candidateUsers as string;
  }

  const candidateGroups = bo.get('flowable:candidateGroups');
  if (candidateGroups) {
    result.candidateGroups = candidateGroups as string;
  }

  const formId = bo.get('flowable:formId');
  if (formId) {
    result.formId = formId as string;
  }

  // 跳转规则
  const allowBack = bo.get('flowable:allowBack');
  if (allowBack !== undefined && allowBack !== null) {
    result.allowBack = allowBack === true || allowBack === 'true';
  }

  const allowDelegate = bo.get('flowable:allowDelegate');
  if (allowDelegate !== undefined && allowDelegate !== null) {
    result.allowDelegate = allowDelegate === true || allowDelegate === 'true';
  }

  const allowWithdraw = bo.get('flowable:allowWithdraw');
  if (allowWithdraw !== undefined && allowWithdraw !== null) {
    result.allowWithdraw = allowWithdraw === true || allowWithdraw === 'true';
  }

  const allowReject = bo.get('flowable:allowReject');
  if (allowReject !== undefined && allowReject !== null) {
    result.allowReject = allowReject === true || allowReject === 'true';
  }

  // 多实例配置
  const loopCharacteristics = bo.get('loopCharacteristics') as { get(key: string): unknown } | undefined;
  if (loopCharacteristics) {
    result.loopCharacteristics = {
      isSequential: loopCharacteristics.get('isSequential') as boolean | undefined,
      completionCondition: loopCharacteristics.get('completionCondition') as string | undefined
    };

    // 设置多实例类型
    if (loopCharacteristics.get('isSequential') === true) {
      result.multiInstanceType = 'sequential';
    } else {
      result.multiInstanceType = 'parallel';
    }
  }

  // 超时配置
  const hasTimeLimit = bo.get('flowable:hasTimeLimit');
  if (hasTimeLimit === true || hasTimeLimit === 'true') {
    result.timeLimit = {
      enabled: true,
      type: (bo.get('flowable:timeLimitType') as string) || 'hours',
      value: (bo.get('flowable:timeLimitValue') as string) || '24',
      action: (bo.get('flowable:timeLimitAction') as string) || 'notify'
    };
  }

  // 监听器
  const taskListeners = bo.get('flowable:taskListeners');
  if (taskListeners && Array.isArray(taskListeners)) {
    result.listeners = (taskListeners as ListenerWithGet[]).map((listener) => ({
      event: (listener.get('event') as string) || 'create',
      class: (listener.get('class') as string) || '',
      expression: (listener.get('expression') as string) || '',
      delegateExpression: (listener.get('delegateExpression') as string) || ''
    }));
  }

  // 连线条件表达式
  if (element.type === 'bpmn:SequenceFlow') {
    const conditionExpression = bo.get('conditionExpression') as { get(key: string): unknown } | undefined;
    if (conditionExpression) {
      result.conditionExpression = (conditionExpression.get('body') as string) || '';
    }
  }

  // 优先级
  const priority = bo.get('flowable:priority');
  if (priority) {
    result.priority = priority as string;
  }

  // 截止日期
  const dueDate = bo.get('flowable:dueDate');
  if (dueDate) {
    result.dueDate = dueDate as string;
  }

  return result;
}

/**
 * 将 JSON 转换为 BPMN 元素属性
 *
 * @param json - 元素属性 JSON
 * @returns BPMN 元素属性对象
 */
export function convertJsonToElement(json: BpmnElementJson): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  // BPMN 标准属性
  if (json.id) {
    result.id = json.id;
  }
  if (json.name !== undefined) {
    result.name = json.name;
  }
  if (json.documentation) {
    result.documentation = [{ $type: 'bpmn:Documentation', text: json.documentation }];
  }

  // Flowable 扩展属性 - 分配规则
  if (json.assignee !== undefined) {
    result['flowable:assignee'] = json.assignee;
  }
  if (json.candidateUsers !== undefined) {
    result['flowable:candidateUsers'] = json.candidateUsers;
  }
  if (json.candidateGroups !== undefined) {
    result['flowable:candidateGroups'] = json.candidateGroups;
  }

  // 表单配置
  if (json.formId !== undefined) {
    result['flowable:formId'] = json.formId;
  }

  // 跳转规则
  if (json.allowBack !== undefined) {
    result['flowable:allowBack'] = String(json.allowBack);
  }
  if (json.allowDelegate !== undefined) {
    result['flowable:allowDelegate'] = String(json.allowDelegate);
  }
  if (json.allowWithdraw !== undefined) {
    result['flowable:allowWithdraw'] = String(json.allowWithdraw);
  }
  if (json.allowReject !== undefined) {
    result['flowable:allowReject'] = String(json.allowReject);
  }

  // 多实例配置
  if (json.multiInstanceType && json.multiInstanceType !== 'none') {
    result['flowable:multiInstanceType'] = json.multiInstanceType;
  }

  // 超时配置
  if (json.timeLimit) {
    result['flowable:hasTimeLimit'] = String(json.timeLimit.enabled || false);
    if (json.timeLimit.type) {
      result['flowable:timeLimitType'] = json.timeLimit.type;
    }
    if (json.timeLimit.value) {
      result['flowable:timeLimitValue'] = json.timeLimit.value;
    }
    if (json.timeLimit.action) {
      result['flowable:timeLimitAction'] = json.timeLimit.action;
    }
  }

  // 监听器
  if (json.listeners && Array.isArray(json.listeners)) {
    result['flowable:taskListeners'] = json.listeners.map((listener) => ({
      $type: 'flowable:TaskListener',
      event: listener.event || 'create',
      class: listener.class || '',
      expression: listener.expression || '',
      delegateExpression: listener.delegateExpression || ''
    }));
  }

  // 连线条件表达式
  if (json.conditionExpression !== undefined) {
    result.conditionExpression = {
      $type: 'bpmn:FormalExpression',
      body: json.conditionExpression
    };
  }

  // 优先级
  if (json.priority !== undefined) {
    result['flowable:priority'] = json.priority;
  }

  // 截止日期
  if (json.dueDate !== undefined) {
    result['flowable:dueDate'] = json.dueDate;
  }

  return result;
}

/**
 * 将多实例配置转换为 BPMN 元素属性
 *
 * @param config - 多实例配置
 * @param bpmnFactory - BPMN 工厂（用于创建 BPMN 对象）
 * @returns 循环特性对象或 null
 */
export function convertMultiInstanceToLoopCharacteristics(
  config: MultiInstanceConfig,
  bpmnFactory?: unknown
): unknown | null {
  if (config.type === 'none' || !config.type) {
    return null;
  }

  if (!bpmnFactory) {
    // 如果没有 bpmnFactory，返回简化的配置对象
    return {
      type: config.type,
      isSequential: config.type === 'sequential',
      completionCondition: config.completionCondition || ''
    };
  }

  // 创建完整的多实例循环特性
  const bpmnFactoryWithCreate = bpmnFactory as { create(name: string, props: object): object };
  const loopCharacteristics = bpmnFactoryWithCreate.create('bpmn:MultiInstanceLoopCharacteristics', {
    isSequential: config.type === 'sequential',
    completionCondition: config.completionCondition || ''
  });

  return loopCharacteristics;
}

/**
 * 将超时配置转换为扩展属性
 *
 * @param config - 超时配置
 * @returns 扩展属性对象
 */
export function convertTimeLimitToExtension(config: TimeLimitConfig): Record<string, unknown> {
  if (!config.hasTimeLimit) {
    return {
      'flowable:hasTimeLimit': 'false'
    };
  }

  return {
    'flowable:hasTimeLimit': 'true',
    'flowable:timeLimitType': config.timeLimitType || 'hours',
    'flowable:timeLimitValue': config.timeLimitValue || '24',
    'flowable:timeLimitAction': config.timeLimitAction || 'notify'
  };
}

/**
 * 解析监听器配置
 *
 * @param listeners - 监听器数组
 * @returns 解析后的监听器配置
 */
export function parseListeners(listeners: unknown[] | undefined): ListenerConfig[] {
  if (!listeners || !Array.isArray(listeners)) {
    return [];
  }

  return listeners.map((listener: unknown) => {
    const listenerWithGet = listener as ListenerWithGet;
    const result: ListenerConfig = {
      event: listenerWithGet.get ? listenerWithGet.get('event') as string || 'create' : (listener as ListenerConfig).event || 'create'
    };

    if (listenerWithGet.get) {
      const cls = listenerWithGet.get('class');
      const expression = listenerWithGet.get('expression');
      const delegateExpression = listenerWithGet.get('delegateExpression');

      if (cls) {
        result.type = 'class';
        result.value = cls as string;
      } else if (expression) {
        result.type = 'expression';
        result.value = expression as string;
      } else if (delegateExpression) {
        result.type = 'delegateExpression';
        result.value = delegateExpression as string;
      }
    } else {
      result.type = 'class';
      result.value = (listener as ListenerConfig).class || (listener as ListenerConfig).expression || '';
    }

    return result;
  });
}

/**
 * 创建监听器 BPMN 对象
 *
 * @param listener - 监听器配置
 * @param moddle - BPMN Moddle 实例
 * @returns 监听器 BPMN 对象
 */
export function createListenerBpmnObject(listener: ListenerConfig, moddle: unknown): unknown {
  const moddleWithCreate = moddle as { create(name: string, props: Record<string, unknown>): object };
  const listenerConfig: Record<string, unknown> = {
    $type: 'flowable:TaskListener',
    event: listener.event || 'create'
  };

  switch (listener.type) {
    case 'class':
      listenerConfig.class = listener.value;
      break;
    case 'expression':
      listenerConfig.expression = listener.value;
      break;
    case 'delegateExpression':
      listenerConfig.delegateExpression = listener.value;
      break;
    default:
      listenerConfig.class = listener.value;
  }

  return moddleWithCreate.create('flowable:TaskListener', listenerConfig);
}

/**
 * 将流程图导出为包含完整属性的对象
 *
 * @param rootElement - BPMN 根元素（流程）
 * @param elementRegistry - 元素注册表
 * @returns 包含流程和元素信息的对象
 */
export function exportProcessWithProperties(rootElement: BpmnElement, elementRegistry: unknown): {
  process: Record<string, unknown>;
  elements: BpmnElementJson[];
} {
  const result = {
    process: {} as Record<string, unknown>,
    elements: [] as BpmnElementJson[]
  };

  if (!rootElement || !rootElement.businessObject) {
    return result;
  }

  const bo = rootElement.businessObject as unknown as BpmnBusinessObject;

  // 流程基本信息
  const documentation = bo.get('documentation') as Array<{ get(key: string): unknown }> | undefined;
  result.process = {
    id: (bo.get('id') as string) || '',
    name: (bo.get('name') as string) || '',
    documentation: documentation?.[0]?.get('text') as string || '',
    isExecutable: bo.get('isExecutable') !== false
  };

  // 获取所有元素
  const elementRegistryWithGetAll = elementRegistry as { getAll(): BpmnElement[] };
  const allElements = elementRegistryWithGetAll.getAll();
  for (const element of allElements) {
    if (element === rootElement) continue;

    const elementJson = convertElementToJson(element);
    if (elementJson) {
      result.elements.push(elementJson);
    }
  }

  return result;
}

/**
 * 从完整流程对象导入
 *
 * @param processData - 流程数据
 * @param bpmnFactory - BPMN 工厂
 * @returns 流程元素的属性映射
 */
export function importProcessWithProperties(
  processData: { process: Record<string, unknown>; elements: BpmnElementJson[] },
  bpmnFactory: unknown
): Map<string, Record<string, unknown>> {
  const elementPropertiesMap = new Map<string, Record<string, unknown>>();

  // 流程属性
  if (processData.process) {
    const processProps: Record<string, unknown> = {
      id: processData.process.id || 'process_1',
      name: processData.process.name || '新流程',
      isExecutable: processData.process.isExecutable !== false
    };

    if (processData.process.documentation) {
      processProps.documentation = [
        { $type: 'bpmn:Documentation', text: processData.process.documentation }
      ];
    }

    elementPropertiesMap.set('process', processProps);
  }

  // 元素属性
  if (processData.elements && Array.isArray(processData.elements)) {
    for (const elementJson of processData.elements) {
      if (elementJson.id) {
        const props = convertJsonToElement(elementJson);
        elementPropertiesMap.set(elementJson.id, props);
      }
    }
  }

  return elementPropertiesMap;
}
