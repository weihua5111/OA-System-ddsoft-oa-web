import { ref, watch } from 'vue';

/**
 * 20260730-best practice：模型编辑状态草稿缓存（localStorage）。
 * <p>
 * 用法：在 bpmn-editor / BpmnModeler 里监听 XML 改动 → 写 localStorage；
 *       打开页面时读 localStorage → 若有缓存，弹"恢复 or 丢弃"。
 * <p>
 * 为什么是 XML 缓存而非 rev 缓存：
 *   - 缓存 rev 会引发跨 tab 同步问题（同 modelId 多 tab 都缓存 rev=5，互相不知道）
 *   - 缓存 XML 用户可见，可选择"恢复 / 丢弃" → UX 友好
 *   - 配合服务端乐观锁：恢复的 XML 在 saveXml 时仍要带 rev，rev 由 fetchModelDetail 拿服务端最新
 * <p>
 * 关键策略：
 *   1) XML 改动时 → 5s debounce 写 localStorage（避免每个字符都写）
 *   2) 打开页面时 → 检测 localStorage 缓存，弹"恢复上次未提交改动"提示
 *   3) 保存成功时 → 清掉对应 cache
 *   4) 部署成功时 → 也清掉（部署完成的 XML 不再算"未提交"）
 * <p>
 * 跨 tab 同步：本 hook 不解决跨 tab 协同。要解决需要走服务端协作协议（如 OT/CRDT 或服务端 push）。
 * 在没有协作协议前，本缓存只是"防刷新丢失"，不是"防多人协同"——后者靠 rev 乐观锁。
 */

const KEY_PREFIX = 'flowengine:draft:';

function key(modelId: string | number | undefined | null): string | null {
  if (modelId == null || modelId === '') return null;
  return `${KEY_PREFIX}${modelId}`;
}

export interface DraftEntry {
  xml: string;
  /** 本地保存时的服务端 rev（用于提示用户"您上次保存基于 rev=X，现在服务端可能更高了"） */
  rev: number | null;
  /** 编辑人 userId（多账号切换时提示） */
  userId?: string;
  /** 缓存时间戳 */
  savedAt: number;
}

/**
 * 读取某模型的本地缓存草稿（XML + 当时的 rev）。
 * 失败 / 不存在 → 返回 null。
 */
export function loadDraft(modelId: string | number | undefined | null): DraftEntry | null {
  const k = key(modelId);
  if (!k) return null;
  try {
    const raw = localStorage.getItem(k);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DraftEntry;
    if (!parsed || typeof parsed.xml !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * 写本地草稿缓存（XML + 当时 rev）。
 * 调用方负责 debounce（例如 5s 一次），避免每个字符触发 IO。
 */
export function saveDraft(
  modelId: string | number | undefined | null,
  xml: string,
  rev: number | null,
  userId?: string
) {
  const k = key(modelId);
  if (!k) return;
  try {
    const entry: DraftEntry = {
      xml,
      rev,
      userId,
      savedAt: Date.now()
    };
    localStorage.setItem(k, JSON.stringify(entry));
  } catch {
    /* localStorage 可能满 / 隐私模式禁用，忽略 */
  }
}

/**
 * 清除某模型的本地草稿缓存。保存成功 / 部署成功 / 用户主动丢弃后调用。
 */
export function clearDraft(modelId: string | number | undefined | null) {
  const k = key(modelId);
  if (!k) return;
  try {
    localStorage.removeItem(k);
  } catch {
    /* ignore */
  }
}

/**
 * Vue ref + 自动同步 localStorage 的便捷 hook。
 * <p>
 * 用法：
 * <pre>
 *   const draftXml = useDraftXml(() => route.query.id, () => currentRev.value);
 *   // 监听 draftXml：editor 内容变化 → 5s debounce 写 localStorage
 *   watch(bpmnXml, (v) => draftXml.value = v);
 * </pre>
 *
 * @param modelIdProvider 返回当前模型 id
 * @param revProvider 返回当前已知的服务端 rev
 */
export function useDraftXml(
  modelIdProvider: () => string | number | undefined | null,
  revProvider: () => number | null
) {
  const draftXml = ref<string>('');
  watch(draftXml, v => {
    if (!v) return;
    saveDraft(modelIdProvider(), v, revProvider());
  });
  return draftXml;
}
