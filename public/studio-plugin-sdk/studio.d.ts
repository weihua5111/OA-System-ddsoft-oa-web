/**
 * Studio 插件 SDK 类型。插件在 iframe 内通过全局 `studio` 调用。
 * 20260919-chenweihua
 */

export interface StudioNodeSnapshot {
  id: string;
  type: string;
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  rotate: number;
  hidden: boolean;
  locked: boolean;
  opacity: number;
  parentId: string | null;
  style: Record<string, unknown>;
  props: Record<string, unknown>;
}

export interface StudioDocumentMeta {
  id: string;
  name: string;
  width: number;
  height: number;
  pageId: string;
}

export type StudioEventName = 'selectionchange' | 'documentchange' | 'pagechange';

export interface StudioPluginApi {
  getSelection(): Promise<StudioNodeSnapshot[]>;
  getNodeById(id: string): Promise<StudioNodeSnapshot | null>;
  getPageNodes(): Promise<StudioNodeSnapshot[]>;
  getDocumentMeta(): Promise<StudioDocumentMeta>;
  createNode(schema: {
    type: string;
    name?: string;
    left?: number;
    top?: number;
    width?: number;
    height?: number;
  }): Promise<string>;
  updateNode(id: string, patch: Record<string, unknown>): Promise<boolean>;
  deleteNode(id: string): Promise<boolean>;
  setSelection(ids: string[]): Promise<boolean>;
  notify(message: string): Promise<boolean>;
  commit(): Promise<{ steps: number }>;
  on(name: StudioEventName, fn: (payload: unknown) => void): () => void;
}

declare global {
  const studio: StudioPluginApi;
}
