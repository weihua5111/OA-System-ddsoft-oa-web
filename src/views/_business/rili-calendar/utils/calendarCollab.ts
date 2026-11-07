/**
 * 20261107-chenweihua-日程「协同人 + 工作情况评论」前端数据层
 *
 * 依赖：无（localStorage）
 * 被依赖：components/CalendarEventEditor.vue（新建/编辑时维护协同人）、
 *        components/CalendarEventDetail.vue（详情页展示协同人、时间轴评论、@ 渲染）
 * 约束：
 *  1. 后端 /fe/oa/calendar 尚未提供协同人与评论接口，本层用 localStorage 模拟持久化，
 *     接口就绪后仅需把 read/write 换成 request 调用，组件侧签名不变；
 *  2. 所有记录按「重复序列」维度归属（seriesId || id）：重复日程展开后的每一次发生
 *     共享同一份协同人与评论，与「编辑作用于整个序列」的既有口径一致；
 *  3. 纯 TS 模块，取当前登录用户不能依赖 store 单例的 import 时序，
 *     作者信息由调用方传入（页面层从 auth store 取）。
 */
import type { CalendarAttachment, CalendarRecurrenceDetail, PersonalCalendarEvent } from '@/service/api/oa/calendar';

const STORE_KEY = 'rili-calendar-collab-v1';

/** 日程附件（与接口层同结构） */
export type CalendarFileAttachment = CalendarAttachment;

/**
 * 日程扩展字段（后端未支持前由本地层暂存）
 *
 * 为什么在 payload 里也留着同名字段：payload 直发后端时会被 Jackson 忽略（Spring Boot
 * 默认不报未知字段），后端加字段后不用改前端组装逻辑；本地层只是过渡兜底，
 * 让「保存 → 重开」在纯前端阶段也能完整回填。
 */
export interface CalendarEventExtra {
  richContent?: string | null;
  attachments?: CalendarFileAttachment[];
  recurrenceDetail?: CalendarRecurrenceDetail | null;
}

/** 日程协同人（参与人） */
export interface CalendarCollaborator {
  /** 用户 id（用户选择器返回的 id） */
  id: string;
  /** 姓名 */
  name: string;
  /** 头像 URL（可选，选择器返回 photo） */
  avatar?: string;
}

/** 工作情况评论状态（notStarted 未开始 / ongoing 进行中 / overdue 已超期 / done 已完成） */
export type CalendarWorkStatus = 'notStarted' | 'ongoing' | 'overdue' | 'done';

/** 评论附件（走通用 OSS 上传，存返回的三要素） */
export interface CalendarCommentAttachment {
  ossId: string;
  name: string;
  url: string;
}

/** 一条工作情况（时间轴上的一项，类似评论） */
export interface CalendarWorkComment {
  id: string;
  seriesKey: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  /**  yyyy-MM-dd HH:mm 展示串 */
  time: string;
  content: string;
  status: CalendarWorkStatus;
  attachments: CalendarCommentAttachment[];
  /** 内容里 @ 到的人员（等同时分享：被 @ 的人应能看到日程，权限由后端落地） */
  mentions: CalendarCollaborator[];
}

interface CollabRecord {
  collaborators: CalendarCollaborator[];
  comments: CalendarWorkComment[];
  /** 日程扩展字段暂存（富文本内容 / 附件 / 重复明细），后端未支持前由此兜底 */
  extra?: CalendarEventExtra;
}

type CollabStore = Record<string, CollabRecord>;

/** 空记录（所有读接口的统一兜底，调用方拿到的永远不是 undefined） */
export function emptyRecord(): CollabRecord {
  return { collaborators: [], comments: [] };
}

/** 读取日程扩展字段（编辑器回填 / 详情页展示用） */
export function readEventExtra(seriesKey: string): CalendarEventExtra {
  return readStore()[seriesKey]?.extra ?? {};
}

/** 保存日程扩展字段（提交表单时与协同人一起落库） */
export function saveEventExtra(seriesKey: string, extra: CalendarEventExtra): void {
  if (!seriesKey) return;
  const store = readStore();
  const record = store[seriesKey] ?? emptyRecord();
  store[seriesKey] = { ...record, extra: { ...extra } };
  writeStore(store);
}

/** 评论归属键：重复日程取序列 id，普通日程取自身 id */
export function eventSeriesKey(event: PersonalCalendarEvent): string {
  return String(event.seriesId || event.id || '');
}

function readStore(): CollabStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CollabStore;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    // 存储被禁用或内容损坏时按空数据继续，不阻塞日程主流程
    return {};
  }
}

function writeStore(store: CollabStore): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // 容量满 / 隐私模式：本次操作静默失败，列表仍保存在内存副本里
  }
}

/** 读取某个日程序列的协同人与评论 */
export function readCollab(seriesKey: string): CollabRecord {
  return readStore()[seriesKey] ?? emptyRecord();
}

/** 覆盖写某个日程序列的协同人 */
export function saveCollaborators(seriesKey: string, list: CalendarCollaborator[]): void {
  if (!seriesKey) return;
  const store = readStore();
  const record = store[seriesKey] ?? emptyRecord();
  store[seriesKey] = { ...record, collaborators: [...list] };
  writeStore(store);
}

/** 追加一条工作情况评论（时间轴正序：旧在前、新在后） */
export function appendComment(comment: CalendarWorkComment): void {
  const store = readStore();
  const record = store[comment.seriesKey] ?? emptyRecord();
  record.comments.push(comment);
  store[comment.seriesKey] = record;
  writeStore(store);
}

/** 删除日程时清理其协同人与评论 */
export function removeCollab(seriesKey: string): void {
  const store = readStore();
  if (!(seriesKey in store)) return;
  delete store[seriesKey];
  writeStore(store);
}

/** 状态选项值（label 由组件按当前语言解析，与模块内其它选项口径一致） */
export const WORK_STATUS_VALUES: CalendarWorkStatus[] = ['notStarted', 'ongoing', 'overdue', 'done'];

/** @ 渲染片段 */
export interface MentionSegment {
  text: string;
  mention: boolean;
}

/** 候选被 @ 人员：与 parseMentions 返回的元素类型一致 */
type MentionPerson = Pick<CalendarCollaborator, 'id' | 'name'>;

function matchName(text: string, names: string[], from: number): string | null {
  for (const name of names) {
    if (name && text.startsWith(name, from)) return name;
  }
  return null;
}

/**
 * 把内容里的「@姓名」解析成可渲染片段
 *
 * @ 后到「@ + 姓名」在候选名单中最长匹配的位置结束，中间不能有空格；
 * 姓名来自协同人 + 历史被 @ 人员的并集，不做无名单的猜测匹配，
 * 避免把「@所有人注意」里的普通文字错误高亮。
 */
export function parseMentions(text: string, candidates: MentionPerson[]): MentionSegment[] {
  const byName = new Map<string, string[]>();
  for (const person of candidates) {
    const name = (person.name || '').trim();
    if (!name) continue;
    const bucket = byName.get(name);
    if (bucket) {
      if (!bucket.includes(person.id)) bucket.push(person.id);
    } else {
      byName.set(name, [person.id]);
    }
  }
  // 长名优先：同时存在「张三」与「张三丰」时，@张三丰 不能截断成 @张三
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);

  const segments: MentionSegment[] = [];
  let plainStart = 0;
  let cursor = 0;

  const flushPlain = (end: number) => {
    if (end > plainStart) segments.push({ text: text.slice(plainStart, end), mention: false });
  };

  while (cursor < text.length) {
    if (text[cursor] === '@') {
      const name = matchName(text, names, cursor + 1);
      if (name) {
        flushPlain(cursor);
        segments.push({ text: text.slice(cursor, cursor + 1 + name.length), mention: true });
        cursor += 1 + name.length;
        plainStart = cursor;
        continue;
      }
    }
    cursor += 1;
  }
  flushPlain(text.length);
  return segments;
}

/** 内容中实际命中的被 @ 人员（提交评论时落 mentions 用） */
export function extractMentionedPeople(text: string, candidates: MentionPerson[]): MentionPerson[] {
  const hit: MentionPerson[] = [];
  const seen = new Set<string>();
  for (const segment of parseMentions(text, candidates)) {
    if (!segment.mention) continue;
    const name = segment.text.slice(1);
    for (const id of candidates.filter(c => c.name.trim() === name).map(c => c.id)) {
      if (!seen.has(id)) {
        seen.add(id);
        hit.push({ id, name });
      }
    }
  }
  return hit;
}

/** yyyy-MM-dd HH:mm（本地时区） */
export function formatCommentTime(date: Date): string {
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
