/**
 * 同机多标签：保存成功广播 / 接收提示（P2-T35-02）。
 * 依赖：core/tabSync/protocol、core/id
 * 被依赖：useDocumentSession
 * 20260923-chenweihua
 */

import { type Ref, onScopeDispose, watch } from 'vue';
import { nextId } from '../core/id';
import {
  type TabDocSavedMessage,
  parseTabSyncMessage,
  tabSyncChannelName
} from '../core/tabSync/protocol';

let cachedTabId = '';

function tabClientId(): string {
  if (cachedTabId) return cachedTabId;
  cachedTabId = nextId('tab');
  return cachedTabId;
}

export function useTabSync(
  projectId: Ref<string>,
  onRemoteSaved: (message: TabDocSavedMessage) => void
) {
  let channel: BroadcastChannel | null = null;
  const selfId = tabClientId();

  function close() {
    if (!channel) return;
    channel.close();
    channel = null;
  }

  function open(pid: string) {
    close();
    if (!pid || typeof BroadcastChannel === 'undefined') return;
    channel = new BroadcastChannel(tabSyncChannelName(pid));
    channel.onmessage = event => {
      const message = parseTabSyncMessage(event.data);
      if (!message || message.from === selfId) return;
      if (message.projectId !== pid) return;
      onRemoteSaved(message);
    };
  }

  function broadcastDocSaved(payload: {
    projectRevision: number;
    pageRevisions: Record<string, number>;
  }) {
    const pid = projectId.value;
    if (!pid || !channel) return;
    const message: TabDocSavedMessage = {
      t: 'docSaved',
      from: selfId,
      projectId: pid,
      projectRevision: payload.projectRevision,
      pageRevisions: payload.pageRevisions,
      at: Date.now()
    };
    try {
      channel.postMessage(message);
    } catch {
      // 配额 / 克隆失败不拖垮保存
    }
  }

  watch(projectId, pid => open(pid), { immediate: true });
  onScopeDispose(close);

  return { broadcastDocSaved, selfId };
}

/** 供单测：解析与频道名 */
export const tabSyncTest = { parseTabSyncMessage, tabSyncChannelName, tabClientId };
