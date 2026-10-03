/**
 * BPMN.js 类型声明
 */

declare module 'bpmn-js' {
  export interface Element {
    id: string;
    type: string;
    businessObject?: BusinessObject;
    parent?: Element;
    source?: Element;
    target?: Element;
    label?: Element;
    labels?: Element[];
    outgoing?: Element[];
    incoming?: Element[];
  }

  export interface BusinessObject {
    id?: string;
    name?: string;
    $type?: string;
    $attrs?: Record<string, unknown>;
    get(key: string): unknown;
  }
}

declare module 'bpmn-js/lib/Modeler' {
  import { Emitter } from 'diagram-js/lib/core/EventBus';
  import Canvas from 'diagram-js/lib/core/Canvas';

  export interface SaveResult {
    xml: string;
    svg?: string;
  }

  export interface ImportXMLResult {
    warnings: Array<string>;
  }

  export interface BpmnModeler {
    importXML(xml: string): Promise<ImportXMLResult>;
    saveXML(options?: { format?: boolean }): Promise<SaveResult>;
    saveSVG(): Promise<SaveResult>;
    get(elementName: string): any;
    on(event: string, callback: (event: any) => void): void;
    off(event: string, callback?: (event: any) => void): void;
    destroy(): void;
  }

  const BpmnModeler: new (options: any) => BpmnModeler;
  export default BpmnModeler;
}

declare module 'diagram-js/lib/core/Canvas' {
  export default interface Canvas {
    zoom(scale: number | 'fit-viewport'): number;
    getZoom(): number;
    getViewbox(): any;
  }
}

declare module 'diagram-js/lib/core/ElementFactory' {
  export default interface ElementFactory {
    createShape(options: any): any;
    createConnection(options: any): any;
  }
}

declare module 'diagram-js/lib/features/modeling/Modeling' {
  export default interface Modeling {
    updateProperties(element: any, properties: Record<string, any>): void;
    removeElements(elements: any[]): void;
    appendShape(source: any, shapeType: string, position: { x: number; y: number }, hints?: any): any;
    reconnectStart(connection: any, source: any, target: any, hints?: any): any;
    reconnectEnd(connection: any, source: any, target: any, hints?: any): any;
  }
}

declare module 'diagram-js/lib/features/auto-place/AutoPlace' {
  export default interface AutoPlace {
    append(element: any): any;
    place(element: any): any;
  }
}
