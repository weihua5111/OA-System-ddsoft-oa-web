/**
 * 20261106-chenweihua：@提及的展示口径（T3）
 *
 * 职责：
 *   1. 群成员名册缓存 —— SendBox 的 @ 面板与气泡高亮共用同一份，切群才重新拉，
 *      避免「发消息的人拉一次、收消息的人每人再拉一次」。
 *   2. 把消息正文里**确实属于本条提及名单**的 `@姓名` 片段包成 span ——
 *      只按 atUserIds/atAll 反查姓名再匹配，绝不正则通配 `@\S+`，
 *      否则邮箱、@不存在的名字也会被画成提及，等于界面上出现库里没有的数据。
 *
 * 名册没到位（首次渲染早于请求返回）时先按纯文本渲染，名册写入响应式缓存后自动重渲染。
 */
import { shallowRef } from 'vue';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { escapeHtml } from '@/utils/sanitizeHtml';
import { imWsWarn } from './im-ws-debug';

/** 群成员（GET /fe/im/group/members 归一化后的形态） */
export interface ImMentionMember {
  userId: string;
  userName: string;
  userAvatar?: string;
  /** '1' 群主 / '2' 管理员 / '3' 普通成员 */
  position?: string;
}

/** 「@所有人」chip 的占位 uid：不进 atUserIds，只映射 atAll=true */
export const AT_ALL_UID = '*';
export const AT_ALL_NAME = '所有人';

const rosterByGroup = shallowRef<Record<string, ImMentionMember[]>>({});
const inflightRoster = new Map<string, Promise<ImMentionMember[]>>();

function normalizeMembers(list: any[]): ImMentionMember[] {
  return (list || [])
    .map((item: any) => ({
      userId: String(item.userId ?? item.id ?? ''),
      userName: String(item.userName || item.name || item.nickName || item.realName || ''),
      userAvatar: String(item.userAvatar || item.avatar || ''),
      position: String(item.position ?? '3')
    }))
    .filter(m => m.userId && m.userName);
}

/** 已缓存的名册；未缓存返回 undefined（调用方据此决定要不要发请求） */
export function getCachedRoster(groupId: string): ImMentionMember[] | undefined {
  if (!groupId) return undefined;
  return rosterByGroup.value[groupId];
}

/**
 * 拉群成员名册（含自己，气泡里 @我 也要能解析出名字）。
 * 同一群并发只发一次请求；失败不写缓存，下次还会重试——
 * 把失败结果缓存下来会让这个群的 @ 永久退化成纯文本。
 */
export async function loadRoster(groupId: string): Promise<ImMentionMember[]> {
  if (!groupId) return [];
  const cached = getCachedRoster(groupId);
  if (cached) return cached;
  const running = inflightRoster.get(groupId);
  if (running) return running;
  const task = (async () => {
    try {
      const store = useSystemDesignStore();
      const list = await store.getGroupMembersAction({ groupId });
      const members = normalizeMembers(list as any[]);
      rosterByGroup.value = { ...rosterByGroup.value, [groupId]: members };
      return members;
    } catch (error) {
      imWsWarn('[IM] 群成员名册加载失败:', error);
      return [];
    } finally {
      inflightRoster.delete(groupId);
    }
  })();
  inflightRoster.set(groupId, task);
  return task;
}

/**
 * 提及目标 → 姓名。优先群名册，其次全局用户映射，都查不到返回空串（调用方不高亮）。
 */
export function mentionNameOf(groupId: string, userId: string): string {
  if (!userId) return '';
  const roster = getCachedRoster(groupId);
  const hit = roster?.find(m => String(m.userId) === String(userId));
  if (hit?.userName) return hit.userName;
  try {
    const profile = useSystemDesignStore().getImUserProfileById(userId);
    const name = profile?.nickName || profile?.realName;
    if (name) return String(name);
  } catch {
    // store 尚未激活（单测/极早期），退化为不高亮
  }
  return '';
}

/** 消息带提及且名册还没拉起来时，让名册去加载；结果落地会触发气泡重渲染 */
export function ensureRosterForMentions(groupId: string, atUserIds?: string[], atAll?: boolean): void {
  if (!groupId) return;
  if (!atAll && (!atUserIds || atUserIds.length === 0)) return;
  if (getCachedRoster(groupId)) return;
  loadRoster(groupId);
}

export interface MentionHighlightOptions {
  /** 群 ID（私聊传对端 ID 也行，仅用于查名册） */
  groupId: string;
  atUserIds?: string[];
  atAll?: boolean;
  selfId?: string;
  /** @所有人 是否命中本人（本人也是群成员时为 true） */
  atAllHitsSelf?: boolean;
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 在**已 HTML 转义**的文本上高亮提及片段，返回可交给 sanitize 的 HTML 片段。
 * 姓名同样按转义后的形态匹配，因此 `A&B`、`<b>` 这类名字也不会漏匹配或注入。
 */
export function highlightMentions(escapedText: string, options: MentionHighlightOptions): string {
  if (!escapedText) return '';
  const atAll = options.atAll === true;
  const atUserIds = (options.atUserIds || []).filter(Boolean);
  if (!atAll && atUserIds.length === 0) return escapedText;

  const selfId = String(options.selfId || '');
  /** key = 转义后的 `@姓名`，value = 是否命中本人 */
  const tokens = new Map<string, boolean>();
  atUserIds.forEach(id => {
    const name = mentionNameOf(options.groupId, id);
    if (!name) return;
    const needle = escapeHtml(`@${name}`);
    tokens.set(needle, tokens.get(needle) === true || (selfId !== '' && String(id) === selfId));
  });
  if (atAll) {
    const needle = escapeHtml(`@${AT_ALL_NAME}`);
    tokens.set(needle, tokens.get(needle) === true || options.atAllHitsSelf === true);
  }
  if (tokens.size === 0) return escapedText;

  // 长名优先，避免「@张三」抢先把「@张三丰」的前缀吃掉
  const pattern = [...tokens.keys()]
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp)
    .join('|');
  const re = new RegExp(`(?:${pattern})`, 'g');
  return escapedText.replace(re, matched => {
    const cls = tokens.get(matched) ? 'im-mention im-mention-me' : 'im-mention';
    return `<span class="${cls}">${matched}</span>`;
  });
}

/** 单测用：清空模块级缓存，避免用例之间互相污染 */
export function resetMentionRosterForTest(): void {
  rosterByGroup.value = {};
  inflightRoster.clear();
}
