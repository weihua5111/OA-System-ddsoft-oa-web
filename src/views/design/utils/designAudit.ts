/**
 * 20260913-chenweihua-设计器行为审计
 * - 暂定：仅「白色 WorkSpaceDrawType 不见了」落盘 + 内存
 * - 落盘路径（dev）：oa-web/logs/workspace-loss.log（Vite 中间件 /__workspace_loss_log）
 */

export type DesignAuditEntry = {
  t: number;
  event: string;
  detail?: Record<string, unknown>;
  stack?: string;
  critical?: boolean;
};

const MAX_ENTRIES = 200;
const buffer: DesignAuditEntry[] = [];

function pushEntry(event: string, detail: Record<string, unknown> | undefined) {
  let stack: string | undefined;
  try {
    stack = new Error().stack
      ?.split('\n')
      .slice(2, 12)
      .map(s => s.trim())
      .join('\n');
  } catch {
    /* ignore */
  }
  buffer.push({ t: Date.now(), event, detail, stack, critical: true });
  if (buffer.length > MAX_ENTRIES) {
    buffer.splice(0, buffer.length - MAX_ENTRIES);
  }
}

/** 全量审计：暂时关闭（按需求只记工作区丢失） */
export function designAudit(_event: string, _detail?: Record<string, unknown>) {
  /* no-op */
}

/**
 * 其它关键路径暂时静默；仅 workspace.lost / workspace.anomaly 记内存（落盘走 reportWorkSpaceLost）
 */
export function designAuditCritical(event: string, detail?: Record<string, unknown>) {
  if (event !== 'workspace.lost' && event !== 'workspace.anomaly') return;
  pushEntry(event, detail);
}

export function isDesignAuditEnabled() {
  return false;
}

export function setDesignAuditEnabled(_on: boolean) {
  /* no-op while loss-only mode */
}

export function initDesignAuditFromEnv() {
  if (typeof window !== 'undefined') {
    (window as any).__downloadDesignAudit__ = downloadDesignAudit;
    (window as any).__dumpDesignAudit__ = () => buffer.slice();
    console.info('[designAudit] 仅记录 WorkSpaceDrawType 丢失 → logs/workspace-loss.log');
  }
}

export function getDesignAuditEntries(): DesignAuditEntry[] {
  return buffer.slice();
}

export function clearDesignAudit() {
  buffer.length = 0;
}

export function downloadDesignAudit(filename?: string) {
  const name = filename || `workspace-loss-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`;
  const body = buffer.map(e => JSON.stringify(e)).join('\n');
  const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * 确认工作区丢失后调用：写内存 + POST 到 Vite 落盘（body 为完整诊断）
 */
export async function reportWorkSpaceLost(detail: Record<string, unknown>) {
  const summary = {
    trigger: detail.trigger,
    reason: (detail.health as any)?.reason || detail.reason,
    onCanvas: (detail.health as any)?.onCanvas ?? detail.onCanvas,
    pageId: (detail.store as any)?.pageId,
    canvasObjectCount: (detail.summary as any)?.canvasObjectCount
  };
  pushEntry('workspace.lost', { ...summary, detailKeys: Object.keys(detail) });
  try {
    const res = await fetch('/__workspace_loss_log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...detail,
        href: typeof location !== 'undefined' ? location.href : detail.href || '',
        t: new Date().toISOString(),
        recentMemory: buffer.slice(-8)
      })
    });
    if (res.ok) {
      console.warn('[workspace.lost] 已写入磁盘 logs/workspace-loss.log', summary);
    } else {
      console.warn('[workspace.lost] 写盘接口失败', res.status);
    }
  } catch (e) {
    console.warn('[workspace.lost] 写盘请求异常（需重启 vite 加载插件）', e);
  }
}
