/**
 * 20261106-chenweihua：IM 会话草稿（任务书 D8/D9）。
 *
 * 口径（D8）：草稿是**本机输入态**，不落服务端 —— 后端 im_message 存的是已发送消息，
 * 把未发送的半截话写进消息表会污染聊天记录、搜索与审计。这里只持久化到 localStorage，
 * 按「用户 + 会话」隔离，刷新后仍在，换账号不会读到上一个人的草稿。
 *
 * 对外是一份模块级响应式快照：SendBox 写入、SessionList 读「[草稿]」标记，
 * 两处共享同一份状态，避免「面板显示了草稿但输入框没恢复」这类双口径。
 */
import { ref } from 'vue';

const DRAFT_KEY_PREFIX = 'IM_DRAFT:';

/** 草稿正文上限：超过则截断，防止把 localStorage 撑爆（输入框本身也留不住那么多） */
export const DRAFT_MAX_CHARS = 2000;

/** D9：输入停止 400ms 后才落盘，避免每次按键都同步写 localStorage */
export const DRAFT_DEBOUNCE_MS = 400;

export interface ImDraft {
  text: string;
  updatedAt: number;
  /**
   * 草稿里的 @提及（uid + 展示名）。
   * 必须随文本一起存：输入框里的 @ 是不可编辑 chip，只存文本的话恢复回来就是一段
   * 「看起来是 @张三、但发送时不会计入 atUserIds」的假提及。
   */
  mentions?: ImDraftMention[];
}

export interface ImDraftMention {
  uid: string;
  name: string;
}

function storageKey(userId: string, sessionId: string): string {
  return `${DRAFT_KEY_PREFIX}${userId}:${sessionId}`;
}

/** 响应式快照：key = `${userId}:${sessionId}`。localStorage 是唯一权威存储，这里只是它的内存视图。 */
const draftMap = ref<Record<string, ImDraft>>({});

function mapKey(userId: string, sessionId: string): string {
  return `${userId}:${sessionId}`;
}

/** 解析单条草稿；损坏或空文本一律判为无效（调用方据此清掉存储项） */
function parseDraftEntry(raw: string | null): ImDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ImDraft;
    const text = typeof parsed?.text === 'string' ? parsed.text : '';
    // 与 writeDraft 同口径：纯空白等于没有草稿
    if (!text.trim()) return null;
    const mentions = Array.isArray(parsed?.mentions)
      ? parsed.mentions
          .map((item: any) => ({ uid: String(item?.uid ?? ''), name: String(item?.name ?? '') }))
          .filter((item: ImDraftMention) => item.uid && item.name)
      : [];
    return {
      text,
      updatedAt: Number(parsed?.updatedAt) || Date.now(),
      mentions: mentions.length > 0 ? mentions : undefined
    };
  } catch {
    return null;
  }
}

/** 从 localStorage 恢复某个用户的草稿（切换账号 / 首次挂载时调用）。损坏的条目直接丢弃。 */
export function hydrateDrafts(userId: string): void {
  if (!userId) return;
  const prefix = `${DRAFT_KEY_PREFIX}${userId}:`;
  let names: string[] = [];
  try {
    names = Object.keys(localStorage);
  } catch {
    return;
  }
  names
    .filter(name => name.startsWith(prefix))
    .forEach(name => {
      let raw: string | null = null;
      try {
        raw = localStorage.getItem(name);
      } catch {
        return;
      }
      const draft = parseDraftEntry(raw);
      if (draft) {
        draftMap.value[mapKey(userId, name.slice(prefix.length))] = draft;
        return;
      }
      try {
        localStorage.removeItem(name);
      } catch {
        /* ignore */
      }
    });
}

export function readDraft(userId: string, sessionId: string): ImDraft | null {
  if (!userId || !sessionId) return null;
  return draftMap.value[mapKey(userId, sessionId)] || null;
}

/**
 * 写入草稿；空文本等于删除该会话草稿（发送成功、手动清空都走这里）。
 * mentions 只在文本里确实还有对应 @ 片段时才记录（由调用方 collectMentions 保证），
 * 这里再按「文本里还能找到 @name」过滤一次，防止历史数据里的提及跟着文本改动而失真。
 * 返回写入后的草稿（null 表示已清除），调用方无需再判断空串。
 */
export function writeDraft(
  userId: string,
  sessionId: string,
  input: { text: string; mentions?: ImDraftMention[] }
): ImDraft | null {
  if (!userId || !sessionId) return null;
  const key = mapKey(userId, sessionId);
  const body = (input.text || '').replace(/\n+$/g, '').slice(0, DRAFT_MAX_CHARS);
  if (!body.trim()) {
    // 重建快照而不是 delete 计算键：语义相同，但不会绕过响应式的整体替换
    draftMap.value = Object.fromEntries(Object.entries(draftMap.value).filter(([k]) => k !== key));
    try {
      localStorage.removeItem(storageKey(userId, sessionId));
    } catch {
      /* ignore */
    }
    return null;
  }
  const keptMentions = (input.mentions || [])
    .filter(item => item?.uid && item?.name && body.includes(`@${item.name}`))
    .slice(0, 50);
  const draft: ImDraft = {
    text: body,
    updatedAt: Date.now(),
    mentions: keptMentions.length > 0 ? keptMentions : undefined
  };
  draftMap.value[key] = draft;
  try {
    localStorage.setItem(storageKey(userId, sessionId), JSON.stringify(draft));
  } catch {
    /* 隐私模式/配额满：内存态仍然可用，下次进入会话能恢复，只是刷新后丢失 */
  }
  return draft;
}

export function clearDraft(userId: string, sessionId: string): void {
  writeDraft(userId, sessionId, { text: '' });
}

/** 会话列表用的单行预览：折叠换行、限长，与后端 lastMessageContent 的展示口径一致。 */
export function draftPreview(draft: ImDraft | null, maxLength = 20): string {
  if (!draft) return '';
  const oneLine = draft.text.replace(/[\r\n]+/g, ' ').trim();
  if (!oneLine) return '';
  return oneLine.length > maxLength ? `${oneLine.slice(0, maxLength)}…` : oneLine;
}

/** 供单测与「清空所有草稿」类维护操作使用。 */
export function hasAnyDraft(userId: string): boolean {
  if (!userId) return false;
  return Object.keys(draftMap.value).some(k => k.startsWith(`${userId}:`));
}

/** 仅测试用：重置内存快照 */
export function resetDraftsForTest(): void {
  draftMap.value = {};
}
