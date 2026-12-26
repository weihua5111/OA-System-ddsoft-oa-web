/**
 * 20260922-chenweihua
 * 复制/粘贴属性纯函数（文档 10 P1-T13-02 / 11 §5.29）。
 *
 * 只带走外观：style 全量 + 顶层 opacity/radius；不带几何、名称、内容、锁定。
 * 依赖：types、core/historySnapshot.cloneValue
 * 被依赖：stores/clipboard、document.pasteNodeAttributes、editor
 */

import type { ComponentSchema } from '../types';
import type { ComponentStyle } from '../types/paint';
import { cloneValue } from './historySnapshot';

/** 进程内「属性剪贴板」载荷 */
export interface AttributeClipboardPayload {
  style: ComponentStyle;
  opacity: number;
  /** 与 ComponentSchema.radius 同口径：四角统一 number，或 [左上,右上,右下,左下] 元组 */
  radius: ComponentSchema['radius'];
}

/** 从源节点抽出可粘贴的外观属性 */
export function extractAttributes(node: ComponentSchema): AttributeClipboardPayload {
  return {
    style: cloneValue(node.style ?? {}),
    opacity: node.opacity,
    radius: node.radius
  };
}

/** 深拷一份载荷，避免粘贴后改面板污染剪贴板 */
export function cloneAttributes(payload: AttributeClipboardPayload): AttributeClipboardPayload {
  return {
    style: cloneValue(payload.style),
    opacity: payload.opacity,
    radius: payload.radius
  };
}
