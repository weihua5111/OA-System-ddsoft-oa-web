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
  /**
   * 合并式写入运行时覆写并递增 tick。
   * 20261013-chenweihua：预览态真控件（输入框/勾选/滑块）需要回写，
   * 但**只写 nodeOverrides，绝不写文档**。合并而非覆盖，是为了不冲掉
   * showHide/opacity 等动作已经写入的其它字段。
   */
  set(nodeId: string, patch: Partial<NodeRuntimeOverride>): void;
}

export const PROTOTYPE_OVERRIDE_KEY: InjectionKey<
  Ref<PrototypeOverrideBridge | null> | ComputedRef<PrototypeOverrideBridge | null>
> = Symbol('studioPrototypeOverrides');
