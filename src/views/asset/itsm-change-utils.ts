// 20261220-chenweihua：变更管理工具（窗口解析 / 重叠与资产冲突检测 / 下一状态动作）。
// 依赖：./demo/f1-types。被依赖：itsm.vue、components/ChangeModal.vue、components/ChangeDrawer.vue。
// 约束：窗口格式统一为「YYYY-MM-DD HH:mm ~ YYYY-MM-DD HH:mm」；已关闭状态不参与冲突判定。
import type { Change, ChangeStatus } from './demo/f1-types';

export interface WindowConflict {
  a: Change;
  b: Change;
  shared: string[];
}

export type ChangeActionCode = 'assess' | 'submit' | 'approve' | 'reject' | 'start' | 'complete' | 'rollback';

export const CLOSED_CHANGE_STATUS: ChangeStatus[] = ['已完成', '已回滚', '已驳回'];

export function parseWindow(text?: string): [number, number] | null {
  if (!text) return null;
  const parts = text.split('~').map(s => s.trim());
  if (parts.length !== 2) return null;
  const start = Date.parse(parts[0].replace(' ', 'T'));
  const end = Date.parse(parts[1].replace(' ', 'T'));
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return [start, end];
}

export function formatWindow(startMs: number, endMs: number): string {
  const fmt = (ms: number): string => {
    const d = new Date(ms);
    const p = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  return `${fmt(startMs)} ~ ${fmt(endMs)}`;
}

export function changeAssets(ch: Change): string[] {
  return [ch.assetId, ...ch.affectedAssetIds.split(',')].map(v => v.trim()).filter(Boolean);
}

export function sharedAssets(a: Change, b: Change): string[] {
  const setB = new Set(changeAssets(b));
  return [...new Set(changeAssets(a))].filter(id => setB.has(id));
}

/** 两变更是否存在窗口重叠且涉及同一资产（含受影响资产） */
export function changesConflict(a: Change, b: Change): string[] {
  if (CLOSED_CHANGE_STATUS.includes(a.status) || CLOSED_CHANGE_STATUS.includes(b.status)) return [];
  const wa = parseWindow(a.changeWindow);
  const wb = parseWindow(b.changeWindow);
  if (!wa || !wb) return [];
  const overlap = wa[0] < wb[1] && wb[0] < wa[1];
  if (!overlap) return [];
  return sharedAssets(a, b);
}

export function findConflicts(list: Change[]): WindowConflict[] {
  const out: WindowConflict[] = [];
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const shared = changesConflict(list[i], list[j]);
      if (shared.length) out.push({ a: list[i], b: list[j], shared });
    }
  }
  return out;
}

export interface ChangeActionSpec {
  code: 'assess' | 'submit' | 'review' | 'start' | 'complete';
  label: string;
}

export function changeNextAction(status: ChangeStatus): ChangeActionSpec | null {
  if (status === '已登记') return { code: 'assess', label: '影响评估' };
  if (status === '已评估') return { code: 'submit', label: '提交 CAB' };
  if (status === '待审批') return { code: 'review', label: 'CAB 审批' };
  if (status === '已批准') return { code: 'start', label: '开始实施' };
  if (status === '实施中') return { code: 'complete', label: '完成实施' };
  return null;
}

/** 影响面自动分析：沿「依赖」边逐层遍历，visited 防环、深度上限 5 */
export function analyzeAffected(
  root: string,
  relations: { status: string; relationType: string; fromAssetId: string; toAssetId: string }[]
): string[] {
  const visited = new Set<string>([root]);
  const queue = [root];
  const result: string[] = [];
  let depth = 0;
  while (queue.length && depth < 5) {
    const size = queue.length;
    for (let i = 0; i < size; i += 1) {
      const cur = queue.shift() ?? '';
      relations
        .filter(r => r.status === '有效' && r.relationType === '依赖' && r.fromAssetId === cur)
        .forEach(r => {
          if (visited.has(r.toAssetId)) return;
          visited.add(r.toAssetId);
          result.push(r.toAssetId);
          queue.push(r.toAssetId);
        });
    }
    depth += 1;
  }
  return result;
}
