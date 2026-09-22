/**
 * 预览运行期覆写注入（文档 34 E5：动作改 runtime，DomNode 只读订阅）。
 * 20260923-chenweihua
 */

import type { ComputedRef, InjectionKey, Ref } from 'vue';
import type { NodeRuntimeOverride } from './actions';

export interface PrototypeOverrideBridge {
  /** 覆写变更序号；DomNode 读它以触发重渲染 */
  tick: number;
  get(nodeId: string): NodeRuntimeOverride | undefined;
  /** 当前浮层栈深度（>0 时预览画遮罩）。20260923-chenweihua */
  overlayDepth: number;
}

export const PROTOTYPE_OVERRIDE_KEY: InjectionKey<
  Ref<PrototypeOverrideBridge | null> | ComputedRef<PrototypeOverrideBridge | null>
> = Symbol('studioPrototypeOverrides');
