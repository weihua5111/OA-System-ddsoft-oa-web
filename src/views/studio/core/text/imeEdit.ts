/**
 * 文本就地编辑的 IME 门闩（文档 10 §6.11.4 / 11 P1-T26-06）。
 * 组合输入期间不写 store；失焦若落在组合中则延后到 compositionend。
 * 纯状态机，无 DOM。20260922-chenweihua
 */

export interface ImeEditGate {
  composing: boolean;
  /** blur 时仍在组合 → 等 compositionend 再提交 */
  pendingCommit: boolean;
}

export function createImeEditGate(): ImeEditGate {
  return { composing: false, pendingCommit: false };
}

export function imeComposeStart(gate: ImeEditGate): void {
  gate.composing = true;
}

/** @returns 是否应立即执行提交 */
export function imeComposeEnd(gate: ImeEditGate): boolean {
  gate.composing = false;
  if (!gate.pendingCommit) return false;
  gate.pendingCommit = false;
  return true;
}

/**
 * 请求提交：组合中则挂起，返回 'defer'；否则 'commit'。
 */
export function imeRequestCommit(gate: ImeEditGate): 'commit' | 'defer' {
  if (gate.composing) {
    gate.pendingCommit = true;
    return 'defer';
  }
  gate.pendingCommit = false;
  return 'commit';
}

export function imeCancel(gate: ImeEditGate): void {
  gate.composing = false;
  gate.pendingCommit = false;
}

export function imeReset(gate: ImeEditGate): void {
  imeCancel(gate);
}
