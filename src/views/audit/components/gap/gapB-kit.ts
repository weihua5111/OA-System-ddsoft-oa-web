// AUDIT-TOP-TIER 3.0 L2-B 批专用：旧模块深度缺口收口公共助手（gapB 前缀，禁止其它批次引用或修改）。
// 所有写入仅发生在页面前端内存态（ref/reactive），刷新即复位；不调用后端写接口。
import { toastOk } from '../../feedback';

/** 统一的演示内存态披露文案（toast / 弹窗 / 徽标共用）。 */
export const GAP_B_MEMO_HINT = '演示写入仅保存在当前页面内存，刷新后复位';

/** 生成带 B 批前缀的演示 ID，避免与既有种子 ID 冲突。 */
export function gapBGenId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

/** 写操作成功 toast，统一附带内存态披露。 */
export function gapBToast(action: string, extra?: string): void {
  toastOk(`${action}成功（${extra || GAP_B_MEMO_HINT}）`);
}

/** 通用新增/编辑弹窗字段描述。 */
export interface GapBField {
  key: string;
  label: string;
  type?: 'input' | 'textarea' | 'select' | 'number';
  required?: boolean;
  placeholder?: string;
  options?: Array<{ label: string; value: string | number }>;
  min?: number;
  max?: number;
  /** 表单项是否占满整行（两列栅格）。 */
  span?: 1 | 2;
}
