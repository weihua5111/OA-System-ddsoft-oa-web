/**
 * BPMN XML 与 Flowable JSON 格式转换工具
 *
 * 功能说明：
 * 1. 旧版设计器使用 Flowable 的旧版 JSON 格式存储模型
 * 2. 新版 bpmn-js 使用标准的 BPMN 2.0 XML 格式
 * 3. 本工具负责两种格式之间的双向转换
 */

/**
 * BPMN 2.0 标准命名空间常量
 * bpmn-js 导出的 XML 默认带这个 namespace 前缀，所有节点查找都要用
 */
const BPMN_NS = 'http://www.omg.org/spec/BPMN/20100524/MODEL';

/**
 * 跨命名空间查找子元素，兼容带 prefix 的 tagName（如 'bpmn:process'）和不带 prefix 的写法。
 * Element.getElementsByTagNameNS 是 DOM 标准 API，对 namespace URI 精确匹配。
 */
function getElementsByTagNameNS(
  parent: Element | Document,
  namespace: string,
  localName: string
): HTMLCollectionOf<Element> {
  // 现代浏览器都支持；空实现兜底
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (parent as any).getElementsByTagNameNS(namespace, localName) as HTMLCollectionOf<Element>;
}

/**
 * 在任意 Document 中查找 BPMN process 元素。
 * bpmn-js 导出的 XML 是 <bpmn:definitions ...><bpmn:process id="...">，直接 getElementsByTagName('process') 拿不到。
 */
function findProcessElement(xmlDoc: Document): Element | null {
  // 1) 标准 namespace 方式
  const byNs = getElementsByTagNameNS(xmlDoc, BPMN_NS, 'process');
  if (byNs.length > 0) {
    return byNs[0];
  }
  // 2) 兜底：直接遍历 rootElement 子元素（防止某种自定义 prefix）
  const root = xmlDoc.documentElement;
  if (root && root.localName === 'process') {
    return root;
  }
  return null;
}

/**
 * Bounds 边界定义
 */
export interface Bounds {
  lowerRight: { x: number; y: number };
  upperLeft: { x: number; y: number };
}

/**
 * Flowable JSON 中的 stencil 引用
 */
export interface StencilRef {
  id: string;
}

/**
 * Flowable JSON 中的 outgoing 引用
 */
export interface OutgoingRef {
  resourceId: string;
}

/**
 * Flowable JSON 中的 target 引用
 */
export interface TargetRef {
  resourceId: string;
}

/**
 * Flowable JSON 中的子元素属性
 */
export interface FlowableShapeProperties {
  overrideid?: string;
  name?: string;
  documentation?: string;
  executionlisteners?: string;
  [key: string]: any;
}

/**
 * Flowable JSON 子元素（Shape）定义
 */
export interface FlowableShape {
  resourceId: string;
  properties?: FlowableShapeProperties;
  stencil?: StencilRef;
  childShapes?: FlowableShape[];
  outgoing?: OutgoingRef[];
  target?: TargetRef;
  bounds?: Bounds;
  dockers?: Array<{ x: number; y: number }>;
}

/**
 * Flowable JSON 流程属性
 */
export interface FlowableProcessProperties {
  process_id: string;
  name: string;
  documentation?: string;
  process_author?: string;
  process_version?: string;
  process_namespace?: string;
  process_historylevel?: string;
  isexecutable?: boolean;
  dataproperties?: string;
  eventlisteners?: string;
  signaldefinitions?: string;
  messagedefinitions?: string;
  escalationdefinitions?: string;
  process_potentialstarteruser?: string;
  process_potentialstartergroup?: string;
  iseagerexecutionfetch?: string;
  [key: string]: any;
}

/**
 * Flowable JSON 格式
 */
export interface FlowableJson {
  modelId?: string;
  bounds: Bounds;
  properties: FlowableProcessProperties;
  childShapes: FlowableShape[];
  stencil: StencilRef;
  stencilset: {
    namespace: string;
    url: string;
  };
}

/**
 * Stencil ID 到 BPMN 标签名的映射
 */
const STENCIL_TO_TAG_MAP: Record<string, string> = {
  StartNoneEvent: 'startEvent',
  EndNoneEvent: 'endEvent',
  UserTask: 'userTask',
  ServiceTask: 'serviceTask',
  Task: 'task',
  SequenceFlow: 'sequenceFlow',
  ExclusiveGateway: 'exclusiveGateway',
  ParallelGateway: 'parallelGateway',
  InclusiveGateway: 'inclusiveGateway',
  EventGateway: 'eventBasedGateway',
  IntermediateCatchEvent: 'intermediateCatchEvent',
  IntermediateThrowEvent: 'intermediateThrowEvent',
  BoundaryEvent: 'boundaryEvent',
  SubProcess: 'subProcess',
  CallActivity: 'callActivity',
  SendTask: 'sendTask',
  ReceiveTask: 'receiveTask',
  ManualTask: 'manualTask',
  BusinessRuleTask: 'businessRuleTask',
  ScriptTask: 'scriptTask',
  DataObject: 'dataObject',
  DataStore: 'dataStoreReference',
  TextAnnotation: 'textAnnotation'
};

/**
 * BPMN 标签名到 Stencil ID 的映射
 */
const TAG_TO_STENCIL_MAP: Record<string, string> = {
  startEvent: 'StartNoneEvent',
  endEvent: 'EndNoneEvent',
  userTask: 'UserTask',
  serviceTask: 'ServiceTask',
  task: 'UserTask',
  exclusiveGateway: 'ExclusiveGateway',
  parallelGateway: 'ParallelGateway',
  inclusiveGateway: 'InclusiveGateway',
  eventBasedGateway: 'EventGateway',
  sequenceFlow: 'SequenceFlow',
  intermediateCatchEvent: 'IntermediateCatchEvent',
  intermediateThrowEvent: 'IntermediateThrowEvent',
  boundaryEvent: 'BoundaryEvent',
  subProcess: 'SubProcess',
  callActivity: 'CallActivity',
  sendTask: 'SendTask',
  receiveTask: 'ReceiveTask',
  manualTask: 'ManualTask',
  businessRuleTask: 'BusinessRuleTask',
  scriptTask: 'ScriptTask',
  dataObject: 'DataObject',
  dataStoreReference: 'DataStore',
  textAnnotation: 'TextAnnotation'
};

/**
 * XML 特殊字符转义
 */
function escapeXml(str: string | undefined | null): string {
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
export function getDefaultBpmnXml(): string {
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
export function getDefaultFlowableJson(): string {
  const defaultJson: FlowableJson = {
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
  return JSON.stringify(defaultJson);
}

/**
 * 转换子元素（从 Flowable JSON 到 BPMN XML）
 */
function convertChildShapesToXml(childShapes: FlowableShape[]): {
  elements: string;
  flows: string;
} {
  let elements = '';
  let flows = '';

  const outgoingMap = new Map<string, string[]>();

  childShapes.forEach(shape => {
    const stencilId = shape.stencil?.id || '';
    if (stencilId !== 'SequenceFlow' && shape.outgoing && shape.outgoing.length > 0) {
      const outgoingFlows = shape.outgoing.map(o => o.resourceId);
      outgoingMap.set(shape.resourceId, outgoingFlows);
    }
  });

  childShapes.forEach(shape => {
    const stencilId = shape.stencil?.id || '';
    const resourceId = shape.resourceId || '';
    const properties = shape.properties || {};
    const tagName = STENCIL_TO_TAG_MAP[stencilId];

    if (!tagName) {
      if (stencilId) {
        console.warn('[BpmnConverter] 未知的 stencil 类型:', stencilId);
      }
      return;
    }

    if (stencilId === 'SequenceFlow') {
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
    <sequenceFlow id="${resourceId}" name="${escapeXml(properties.name || '')}" sourceRef="${sourceRef}" targetRef="${targetRef}"/>`;
      }
    } else {
      let attrs = `id="${resourceId}"`;
      if (properties.name) {
        attrs += ` name="${escapeXml(properties.name)}"`;
      }

      if (stencilId === 'UserTask' && properties.usertaskassignment) {
        attrs += ` flowable:assignee="${escapeXml(properties.usertaskassignment)}"`;
      }

      // Build event definition XML (timer / signal / message)
      let eventDefinitionXml = '';
      const eventType = properties.eventDefinitionType || '';
      if (eventType === 'bpmn:TimerEventDefinition' || eventType === 'timer') {
        const timeDate = properties.flowable_timeDate || '';
        const timeDuration = properties.flowable_timeDuration || '';
        const timeCycle = properties.flowable_timeCycle || '';
        const timeRepeat = properties.flowable_timeRepeat || '';
        if (timeDate) {
          eventDefinitionXml = `
      <timerEventDefinition><timeDate>${escapeXml(timeDate)}</timeDate></timerEventDefinition>`;
        } else if (timeDuration) {
          eventDefinitionXml = `
      <timerEventDefinition><timeDuration>${escapeXml(timeDuration)}</timeDuration></timerEventDefinition>`;
        } else if (timeCycle) {
          eventDefinitionXml = `
      <timerEventDefinition><timeCycle>${escapeXml(timeCycle)}</timeCycle></timerEventDefinition>`;
        } else if (timeRepeat) {
          eventDefinitionXml = `
      <timerEventDefinition><timeCycle>${escapeXml(timeRepeat)}</timeCycle></timerEventDefinition>`;
        }
      } else if (eventType === 'bpmn:SignalEventDefinition' || eventType === 'signal') {
        const signalRef = properties.signalref || '';
        eventDefinitionXml = `
      <signalEventDefinition${signalRef ? ` signalRef="${escapeXml(signalRef)}"` : ''}/>`;
      } else if (eventType === 'bpmn:MessageEventDefinition' || eventType === 'message') {
        eventDefinitionXml = `
      <messageEventDefinition/>`;
      }

      const multiInstanceType = properties.multiinstance_type || 'None';
      const isSequential = multiInstanceType === 'sequential';

      if (multiInstanceType !== 'None') {
        const collection = properties.multiinstance_collection || '';
        const cardinality = properties.multiinstance_cardinality || '';
        const variableName = properties.multiinstance_variable || 'item';
        const completionCondition =
          properties.multiinstance_condition || '${nrOfCompletedInstances/nrOfInstances >= 1}';

        let loopCharacteristics = '';
        if (collection) {
          loopCharacteristics = `
    <multiInstanceLoopCharacteristics isSequential="${isSequential}" flowable:collection="${escapeXml(collection)}" flowable:elementVariable="${escapeXml(variableName)}">`;
        } else if (cardinality) {
          loopCharacteristics = `
    <multiInstanceLoopCharacteristics isSequential="${isSequential}" flowable:cardinality="${escapeXml(cardinality)}">`;
        } else {
          loopCharacteristics = `
    <multiInstanceLoopCharacteristics isSequential="${isSequential}">`;
        }
        if (completionCondition) {
          loopCharacteristics += `
      <completionCondition>${escapeXml(completionCondition)}</completionCondition>`;
        }
        loopCharacteristics += `
    </multiInstanceLoopCharacteristics>`;

        elements += `
    <${tagName} ${attrs}>${eventDefinitionXml}${loopCharacteristics}
    </${tagName}>`;
      } else if (eventDefinitionXml) {
        elements += `
    <${tagName} ${attrs}>${eventDefinitionXml}
    </${tagName}>`;
      } else {
        elements += `
    <${tagName} ${attrs}/>`;
      }
    }
  });

  return { elements, flows };
}

/**
 * 转换图形信息（从 Flowable JSON 到 BPMN XML DI）
 */
function convertDiagramInfoToXml(childShapes: FlowableShape[]): string {
  let diagramInfo = '';

  childShapes.forEach(shape => {
    const resourceId = shape.resourceId || '';
    // shape.bounds 历史类型为宽松 {}，按实际 OMG 坐标结构补本地接口（仅类型，运行时不变）
    const bounds = (shape.bounds || {}) as {
      upperLeft?: { x?: number; y?: number };
      lowerRight?: { x?: number; y?: number };
    };
    const stencilId = shape.stencil?.id || '';

    if (stencilId === 'SequenceFlow') {
      const dockers = shape.dockers || [];
      let waypoints = '';

      if (dockers.length >= 2) {
        dockers.forEach(docker => {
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
 * 将 Flowable JSON 格式转换为 BPMN XML
 *
 * @param flowableJson - Flowable JSON 字符串或对象
 * @returns BPMN 2.0 XML 字符串
 */
export function flowableJsonToBpmnXml(flowableJson: string | FlowableJson): string {
  try {
    const jsonObj = typeof flowableJson === 'string' ? JSON.parse(flowableJson) : flowableJson;

    const properties = jsonObj.properties || {};
    const processId = properties.process_id || 'process_1';
    const processName = properties.name || '新流程';
    const documentation = properties.documentation || '';
    const namespace = properties.process_namespace || 'http://flowable.org/test';

    const childShapes = jsonObj.childShapes || [];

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
  <process id="${processId}" name="${escapeXml(processName)}" isExecutable="true">`;

    if (documentation) {
      bpmnXml += `
    <documentation>${escapeXml(documentation)}</documentation>`;
    }

    const { elements, flows } = convertChildShapesToXml(childShapes);
    bpmnXml += elements;
    bpmnXml += flows;

    bpmnXml += `
  </process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="${processId}">`;

    bpmnXml += convertDiagramInfoToXml(childShapes);

    bpmnXml += `
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`;

    return bpmnXml;
  } catch (error) {
    console.error('[BpmnConverter] Flowable JSON 转换为 BPMN XML 失败:', error);
    return getDefaultBpmnXml();
  }
}

/**
 * 从 BPMN DI 中获取元素的位置和大小信息
 */
function getBoundsFromDiagram(xmlDoc: Document, elementId: string, stencilId: string): Bounds {
  const defaultBounds: Bounds = {
    lowerRight: { x: 130, y: 130 },
    upperLeft: { x: 100, y: 100 }
  };

  try {
    const shapes = getElementsByTagNameNS(xmlDoc, 'http://www.omg.org/spec/BPMN/20100524/DI', 'BPMNShape');
    for (let i = 0; i < shapes.length; i++) {
      const shape = shapes[i];
      const bpmnElement = shape.getAttribute('bpmnElement');

      if (bpmnElement === elementId) {
        const boundsElement = getElementsByTagNameNS(shape, 'http://www.omg.org/spec/DD/20100524/DC', 'Bounds')[0];
        if (boundsElement) {
          let x = Number.parseFloat(boundsElement.getAttribute('x') || '0') || 100;
          let y = Number.parseFloat(boundsElement.getAttribute('y') || '0') || 100;
          let width = Number.parseFloat(boundsElement.getAttribute('width') || '0') || 30;
          let height = Number.parseFloat(boundsElement.getAttribute('height') || '0') || 30;

          // 调整元素尺寸以兼容旧设计器
          if (stencilId === 'StartNoneEvent') {
            if (width === 36) width = 30;
            if (height === 36) height = 30;
          } else if (stencilId === 'EndNoneEvent') {
            if (width === 36) width = 28;
            if (height === 36) height = 28;
          }

          // 修正负坐标
          if (x < 0) x = 100;
          if (y < 0) y = 100;

          return {
            lowerRight: { x: Math.round(x + width), y: Math.round(y + height) },
            upperLeft: { x: Math.round(x), y: Math.round(y) }
          };
        }
      }
    }
  } catch (error) {
    console.error('[BpmnConverter] 获取图形信息失败:', error);
  }

  return defaultBounds;
}

/**
 * 从 BPMN DI 中获取连接线的路径点并转换为 dockers
 */
function getWaypointsFromDiagram(
  xmlDoc: Document,
  elementId: string,
  sourceRef: string,
  targetRef: string,
  childShapes: FlowableShape[]
): Array<{ x: number; y: number }> {
  const dockers: Array<{ x: number; y: number }> = [];

  try {
    const edges = getElementsByTagNameNS(xmlDoc, 'http://www.omg.org/spec/BPMN/20100524/DI', 'BPMNEdge');
    for (let i = 0; i < edges.length; i++) {
      const edge = edges[i];
      const bpmnElement = edge.getAttribute('bpmnElement');

      if (bpmnElement === elementId) {
        const waypoints = getElementsByTagNameNS(edge, 'http://www.omg.org/spec/DD/20100524/DI', 'waypoint');

        if (waypoints.length >= 2) {
          const sourceShape = childShapes.find(s => s.resourceId === sourceRef);
          const targetShape = childShapes.find(s => s.resourceId === targetRef);

          for (let j = 0; j < waypoints.length; j++) {
            const waypoint = waypoints[j];
            const absX = Number.parseFloat(waypoint.getAttribute('x') || '0') || 0;
            const absY = Number.parseFloat(waypoint.getAttribute('y') || '0') || 0;

            if (j === 0) {
              if (sourceShape && sourceShape.bounds) {
                const relX = Math.round(absX - (sourceShape.bounds.upperLeft?.x || 0));
                const relY = Math.round(absY - (sourceShape.bounds.upperLeft?.y || 0));
                dockers.push({ x: relX, y: relY });
              } else {
                dockers.push({ x: 15, y: 15 });
              }
            } else if (j === waypoints.length - 1) {
              if (targetShape && targetShape.bounds) {
                const relX = Math.round(absX - (targetShape.bounds.upperLeft?.x || 0));
                const relY = Math.round(absY - (targetShape.bounds.upperLeft?.y || 0));
                dockers.push({ x: relX, y: relY });
              } else {
                dockers.push({ x: 50, y: 40 });
              }
            } else if (absX >= 0 && absY >= 0) {
              dockers.push({ x: Math.round(absX), y: Math.round(absY) });
            }
          }
        }

        break;
      }
    }
  } catch (error) {
    console.error('[BpmnConverter] 获取 waypoints 失败:', error);
  }

  if (dockers.length === 0) {
    dockers.push({ x: 15, y: 15 });
    dockers.push({ x: 50, y: 40 });
  }

  return dockers;
}

/**
 * 转换 BPMN 元素（从 BPMN XML 到 Flowable JSON）
 */
function convertBpmnElementsToFlowable(processElement: Element, xmlDoc: Document): FlowableShape[] {
  const childShapes: FlowableShape[] = [];
  const children = processElement.children;

  for (let i = 0; i < children.length; i++) {
    const element = children[i];
    // 带命名空间的元素 tagName 是 'bpmn:startEvent'，switch 走 default 会丢节点。
    // 用 localName 去掉前缀，与 switch case 保持一致。
    const tagName = element.localName;
    const elementId = element.getAttribute('id') || '';
    const elementName = element.getAttribute('name') || '';

    const stencilId = TAG_TO_STENCIL_MAP[tagName] || tagName;
    const bounds = getBoundsFromDiagram(xmlDoc, elementId, stencilId);

    let shape: FlowableShape | null = null;

    switch (tagName) {
      case 'startEvent': {
        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
            documentation: '',
            executionlisteners: '',
            initiator: '',
            formkeydefinition: '',
            formreference: '',
            formfieldvalidation: true,
            formproperties: '',
            // 定时器开始事件属性
            eventtype: 'None',
            timerdatedefinition: '',
            timerdurationdefinition: '',
            timercycledefinition: ''
          },
          stencil: { id: 'StartNoneEvent' },
          childShapes: [],
          outgoing: [],
          bounds,
          dockers: []
        };

        // Parse timer event definition
        const timerDefs = element.getElementsByTagNameNS(BPMN_NS, 'timerEventDefinition');
        if (timerDefs.length > 0) {
          const timerDef = timerDefs[0];
          const timeDate = timerDef.getElementsByTagNameNS(BPMN_NS, 'timeDate');
          const timeDuration = timerDef.getElementsByTagNameNS(BPMN_NS, 'timeDuration');
          const timeCycle = timerDef.getElementsByTagNameNS(BPMN_NS, 'timeCycle');

          if (timeDate.length > 0) {
            (shape.properties as any).eventtype = 'timeDate';
            (shape.properties as any).timerdatedefinition = timeDate[0].textContent || '';
          } else if (timeDuration.length > 0) {
            (shape.properties as any).eventtype = 'timeDuration';
            (shape.properties as any).timerdurationdefinition = timeDuration[0].textContent || '';
          } else if (timeCycle.length > 0) {
            (shape.properties as any).eventtype = 'timeCycle';
            (shape.properties as any).timercycledefinition = timeCycle[0].textContent || '';
          }
        }

        // Parse signal event definition
        const signalDefs = element.getElementsByTagNameNS(BPMN_NS, 'signalEventDefinition');
        if (signalDefs.length > 0) {
          const signalDef = signalDefs[0];
          const signalRef = signalDef.getAttribute('signalRef') || '';
          (shape.properties as any).eventtype = 'signal';
          (shape.properties as any).signalref = signalRef;
        }

        // Parse message event definition
        const msgDefs = element.getElementsByTagNameNS(BPMN_NS, 'messageEventDefinition');
        if (msgDefs.length > 0) {
          (shape.properties as any).eventtype = 'message';
        }
        break;
      }

      case 'endEvent':
        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
            documentation: '',
            executionlisteners: ''
          },
          stencil: { id: 'EndNoneEvent' },
          childShapes: [],
          outgoing: [],
          bounds,
          dockers: []
        };
        break;

      case 'userTask': {
        const assignee = element.getAttributeNS('http://flowable.org/bpmn', 'assignee') || '';

        // Parse multiInstanceLoopCharacteristics
        const loopChars = element.getElementsByTagNameNS(BPMN_NS, 'multiInstanceLoopCharacteristics');
        let multiinstance_type = 'None';
        let multiinstance_collection = '';
        let multiinstance_cardinality = '';
        let multiinstance_variable = '';
        let multiinstance_condition = '';

        if (loopChars.length > 0) {
          const mi = loopChars[0];
          const isSequential = mi.getAttribute('isSequential');
          multiinstance_type = isSequential === 'true' ? 'sequential' : 'parallel';
          multiinstance_collection = mi.getAttributeNS('http://flowable.org/bpmn', 'collection') || '';
          multiinstance_cardinality = mi.getAttributeNS('http://flowable.org/bpmn', 'cardinality') || '';
          multiinstance_variable = mi.getAttributeNS('http://flowable.org/bpmn', 'elementVariable') || '';

          const completionEls = mi.getElementsByTagNameNS(BPMN_NS, 'completionCondition');
          if (completionEls.length > 0) {
            multiinstance_condition = completionEls[0].textContent || '';
          }
        }

        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
            documentation: '',
            asynchronousdefinition: 'false',
            exclusivedefinition: 'false',
            executionlisteners: '',
            multiinstance_type,
            multiinstance_cardinality,
            multiinstance_collection,
            multiinstance_variable,
            multiinstance_condition,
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
          bounds,
          dockers: []
        };
        break;
      }

      case 'serviceTask':
        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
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
            servicetaskclass: '',
            servicetaskexpression: '',
            servicetaskdelegateexpression: '',
            servicetaskfields: '',
            servicetaskresultvariable: ''
          },
          stencil: { id: 'ServiceTask' },
          childShapes: [],
          outgoing: [],
          bounds,
          dockers: []
        };
        break;

      case 'task':
        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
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
            usertaskassignment: '',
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
          bounds,
          dockers: []
        };
        break;

      case 'exclusiveGateway':
        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
            documentation: '',
            asynchronousdefinition: 'false',
            exclusivedefinition: 'false',
            executionlisteners: '',
            defaultflow: ''
          },
          stencil: { id: 'ExclusiveGateway' },
          childShapes: [],
          outgoing: [],
          bounds,
          dockers: []
        };
        break;

      case 'parallelGateway':
        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
            documentation: '',
            asynchronousdefinition: 'false',
            exclusivedefinition: 'false',
            executionlisteners: ''
          },
          stencil: { id: 'ParallelGateway' },
          childShapes: [],
          outgoing: [],
          bounds,
          dockers: []
        };
        break;

      case 'inclusiveGateway':
        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
            documentation: '',
            asynchronousdefinition: 'false',
            exclusivedefinition: 'false',
            executionlisteners: '',
            defaultflow: ''
          },
          stencil: { id: 'InclusiveGateway' },
          childShapes: [],
          outgoing: [],
          bounds,
          dockers: []
        };
        break;

      case 'eventBasedGateway':
        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
            documentation: '',
            asynchronousdefinition: 'false',
            exclusivedefinition: 'false',
            executionlisteners: ''
          },
          stencil: { id: 'EventGateway' },
          childShapes: [],
          outgoing: [],
          bounds,
          dockers: []
        };
        break;

      case 'sequenceFlow':
        const sourceRef = element.getAttribute('sourceRef') || '';
        const targetRef = element.getAttribute('targetRef') || '';
        const dockers = getWaypointsFromDiagram(xmlDoc, elementId, sourceRef, targetRef, childShapes);

        shape = {
          resourceId: elementId,
          properties: {
            overrideid: '',
            name: elementName,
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
          dockers,
          bounds: {
            lowerRight: { x: 0, y: 0 },
            upperLeft: { x: 0, y: 0 }
          }
        };

        // 记录 sourceRef，稍后用于填充源节点的 outgoing
        (shape as any)._sourceRef = sourceRef;
        break;

      case 'intermediateCatchEvent':
      case 'intermediateThrowEvent':
      case 'boundaryEvent':
      case 'subProcess':
      case 'callActivity':
      case 'dataObject':
      case 'dataStoreReference':
      case 'textAnnotation':
      case 'sendTask':
      case 'receiveTask':
      case 'manualTask':
      case 'businessRuleTask':
      case 'scriptTask':
        shape = {
          resourceId: elementId,
          properties: {
            overrideid: elementId,
            name: elementName
          },
          stencil: { id: stencilId },
          childShapes: [],
          outgoing: [],
          bounds
        };
        break;

      default:
        console.warn('[BpmnConverter] 未知的 BPMN 元素类型:', tagName);
    }

    if (shape) {
      childShapes.push(shape);
    }
  }

  // 第二步：填充节点的 outgoing 数组
  childShapes.forEach(shape => {
    const extendedShape = shape as FlowableShape & { _sourceRef?: string };
    if (shape.stencil?.id === 'SequenceFlow' && extendedShape._sourceRef) {
      const sourceNode = childShapes.find(s => s.resourceId === extendedShape._sourceRef);
      if (sourceNode) {
        sourceNode.outgoing!.push({ resourceId: shape.resourceId });
      }
      delete extendedShape._sourceRef;
    }
  });

  return childShapes;
}

/**
 * 将 BPMN XML 转换为 Flowable JSON 格式
 *
 * @param bpmnXml - BPMN 2.0 XML 字符串
 * @returns Flowable JSON 字符串
 */
export function bpmnXmlToFlowableJson(bpmnXml: string): string {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(bpmnXml, 'text/xml');

    const parseError = xmlDoc.getElementsByTagName('parsererror');
    if (parseError.length > 0) {
      throw new Error('XML 解析失败');
    }

    const processElement = findProcessElement(xmlDoc);
    if (!processElement) {
      throw new Error('未找到 process 元素');
    }

    const processId = processElement.getAttribute('id') || 'process_1';
    const processName = processElement.getAttribute('name') || '新流程';
    const namespace = xmlDoc.documentElement.getAttribute('targetNamespace') || 'http://flowable.org/test';

    const docElements = getElementsByTagNameNS(processElement, BPMN_NS, 'documentation');
    const documentation = docElements.length > 0 ? docElements[0].textContent || '' : '';

    const flowableJson: FlowableJson = {
      modelId: '',
      bounds: {
        lowerRight: { x: 1200, y: 1050 },
        upperLeft: { x: 0, y: 0 }
      },
      properties: {
        process_id: processId,
        name: processName,
        documentation,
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
      childShapes: convertBpmnElementsToFlowable(processElement, xmlDoc),
      stencil: { id: 'BPMNDiagram' },
      stencilset: {
        namespace: 'http://b3mn.org/stencilset/bpmn2.0#',
        url: '../editor/stencilsets/bpmn2.0/bpmn2.0.json'
      }
    };

    return JSON.stringify(flowableJson);
  } catch (error) {
    console.error('[BpmnConverter] BPMN XML 转换为 Flowable JSON 失败:', error);
    return getDefaultFlowableJson();
  }
}

/**
 * 验证 BPMN XML 是否有效
 *
 * @param xml - BPMN XML 字符串
 * @returns 是否有效
 */
export function validateBpmnXml(xml: string): boolean {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xml, 'text/xml');

    const parseError = xmlDoc.getElementsByTagName('parsererror');
    if (parseError.length > 0) {
      return false;
    }

    const processElement = findProcessElement(xmlDoc);
    if (!processElement) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * 验证 Flowable JSON 是否有效
 *
 * @param json - Flowable JSON 字符串
 * @returns 是否有效
 */
export function validateFlowableJson(json: string): boolean {
  try {
    const obj = JSON.parse(json);
    return obj && obj.properties && obj.childShapes !== undefined;
  } catch {
    return false;
  }
}
