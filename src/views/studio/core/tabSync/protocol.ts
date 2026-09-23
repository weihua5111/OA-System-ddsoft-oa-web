/**
 * 同机多标签文档保存同步协议（文档 11 §18.15 / P2-T35-02）。
 * 只广播「已保存」元数据，不传页面内容（内容仍走服务端）。
 * 20260923-chenweihua
 */

export interface TabDocSavedMessage {
  t: 'docSaved';
  from: string;
  projectId: string;
  /** 保存后的项目 revision；0 表示未知 */
  projectRevision: number;
  /** 本次落库写出的页 → revision；仅库落盘时可为空对象 */
  pageRevisions: Record<string, number>;
  at: number;
}

export type TabSyncMessage = TabDocSavedMessage;

export function tabSyncChannelName(projectId: string): string {
  return `studio.tabsync.${projectId}`;
}

export function parseTabSyncMessage(raw: unknown): TabSyncMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const msg = raw as Record<string, unknown>;
  if (msg.t !== 'docSaved') return null;
  if (typeof msg.from !== 'string' || !msg.from) return null;
  if (typeof msg.projectId !== 'string' || !msg.projectId) return null;
  const projectRevision = typeof msg.projectRevision === 'number' ? msg.projectRevision : 0;
  const at = typeof msg.at === 'number' ? msg.at : Date.now();
  const pageRevisions: Record<string, number> = {};
  if (msg.pageRevisions && typeof msg.pageRevisions === 'object') {
    for (const [id, rev] of Object.entries(msg.pageRevisions as Record<string, unknown>)) {
      if (typeof rev === 'number' && Number.isFinite(rev)) pageRevisions[id] = rev;
    }
  }
  return {
    t: 'docSaved',
    from: msg.from,
    projectId: msg.projectId,
    projectRevision: Number.isFinite(projectRevision) ? projectRevision : 0,
    pageRevisions,
    at
  };
}
