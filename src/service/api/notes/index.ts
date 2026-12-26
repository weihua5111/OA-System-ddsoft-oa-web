/**
 * 笔记模块 API
 * 统一对接后端 /api/note（note 四件套）；前端 title/content 与后端 noteTitle/noteContent 在此边界转换
 */
import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';
import type { Note, NoteLabel } from '@/types/api/note';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function hasValue<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

/** 后端 LocalDateTime 默认序列化可能是数组，统一转成页面可显示的字符串 */
function formatTime(value: unknown): string | undefined {
  if (!value) return undefined;
  if (Array.isArray(value)) {
    const [year, month, day, hour = 0, minute = 0, second = 0] = value;
    return `${year}-${pad(month)}-${pad(day)} ${pad(hour)}:${pad(minute)}:${pad(second)}`;
  }
  return String(value).replace('T', ' ').substring(0, 19);
}

function toNote(dto: any): Note {
  return {
    ...dto,
    title: dto.noteTitle ?? dto.title ?? '',
    content: dto.noteContent ?? dto.content ?? '',
    isTop: dto.isTop ?? 0,
    isStar: dto.isStar ?? 0,
    createTime: formatTime(dto.createTime),
    updateTime: formatTime(dto.updateTime)
  };
}

function toNoteList(res: any): Note[] {
  const list = Array.isArray(res) ? res : res?.data || [];
  return list.map(toNote);
}

function toSavePayload(data: Record<string, any>): Record<string, any> {
  const payload: Record<string, any> = {
    noteTitle: data.noteTitle ?? data.title ?? '',
    noteContent: data.noteContent ?? data.content ?? ''
  };
  if (hasValue(data.id)) payload.id = Number(data.id);
  if (hasValue(data.noteDirectory)) payload.noteDirectory = data.noteDirectory;
  const label = data.noteLabel ?? data.labelId;
  if (hasValue(label)) payload.noteLabel = String(label);
  payload.noteLabelType = data.noteLabelType ?? (data.isPublic ? '1' : '0');
  return payload;
}

function toLabel(dto: any): NoteLabel {
  return {
    id: dto.id,
    name: dto.noteLabel ?? dto.name ?? '',
    color: dto.noteLabelType,
    userId: hasValue(dto.userId) ? String(dto.userId) : undefined,
    createTime: formatTime(dto.createTime)
  };
}

/** 获取用户笔记列表 */
export function fetchNoteList(params?: Record<string, any>): Promise<Note[]> {
  return request<any[]>({
    url: '/api/note/list',
    method: 'post',
    data: params || {}
  }).then(toNoteList);
}

/** 按标题或内容搜索 */
export function fetchNoteSearch(keyword: string, params?: Record<string, any>): Promise<Note[]> {
  return request<any[]>({
    url: '/api/note/search',
    method: 'get',
    params: { keyword, ...(params || {}) }
  }).then(toNoteList);
}

/** 回收站列表 */
export function fetchNoteRecycleBin(): Promise<Note[]> {
  return request<any[]>({ url: '/api/note/recycle-bin', method: 'get' }).then(toNoteList);
}

/** 置顶/星标列表由列表结果过滤，后端未提供独立端点 */
export function fetchTopNotes(_userId?: string): Promise<Note[]> {
  return fetchNoteList().then(list => list.filter(note => note.isTop === 1));
}

export function fetchStarNotes(_userId?: string): Promise<Note[]> {
  return fetchNoteList().then(list => list.filter(note => note.isStar === 1));
}

/** 笔记详情 */
export function fetchNoteDetail(id: string | number, _userId?: string): Promise<Note> {
  return request<any>({ url: `/api/note/${id}`, method: 'get' }).then(res => toNote(res));
}

/** 新增或更新笔记 */
export function saveNote(data: Record<string, any>): Promise<any> {
  return request<any>({
    url: '/api/note/operation',
    method: 'post',
    data: toSavePayload(data)
  });
}

/** 门户页使用的别名 */
export function createNote(data: Record<string, any>): Promise<any> {
  return saveNote(data);
}

export function updateNote(id: string | number, data: Record<string, any>): Promise<any> {
  return saveNote({ ...data, id });
}

/** 逻辑删除 */
export function deleteNote(id: string | number, _userId?: string): Promise<FlatResponseData<unknown, any>> {
  return request<any>({ url: `/api/note/${id}`, method: 'delete' });
}

/** 恢复逻辑删除的笔记 */
export function restoreNote(id: string | number, _userId?: string): Promise<FlatResponseData<unknown, any>> {
  return request<any>({ url: `/api/note/${id}/restore`, method: 'post' });
}

/** 彻底删除 */
export function permanentlyDeleteNote(id: string | number): Promise<FlatResponseData<unknown, any>> {
  return request<any>({ url: `/api/note/${id}/permanent`, method: 'delete' });
}

/** 切换置顶/星标 */
export function toggleNoteTop(id: string | number, _userId?: string): Promise<FlatResponseData<unknown, any>> {
  return request<any>({ url: `/api/note/${id}/top`, method: 'put' });
}

export function toggleNoteStar(id: string | number, _userId?: string): Promise<FlatResponseData<unknown, any>> {
  return request<any>({ url: `/api/note/${id}/star`, method: 'put' });
}

/** 搜索别名，门户页调用 */
export function searchNotes(_userId: string | undefined, keyword: string): Promise<Note[]> {
  return fetchNoteSearch(keyword);
}

/** 标签列表 */
export function fetchTagList(): Promise<NoteLabel[]> {
  return request<any[]>({ url: '/api/note/label/list', method: 'get' }).then((res: any) => {
    const list = Array.isArray(res) ? res : res?.data || [];
    return list.map(toLabel);
  });
}

/** 保存标签；后端约定带 id 即删除 */
export function saveTag(data: { id?: string | number; name: string; color?: string }): Promise<any> {
  return request<any>({
    url: '/api/note/label/operation',
    method: 'post',
    data: hasValue(data.id) ? { id: Number(data.id) } : { noteLabel: data.name, noteLabelType: data.color || '0' }
  });
}

export function deleteTag(id: string | number): Promise<any> {
  return request<any>({
    url: '/api/note/label/operation',
    method: 'post',
    data: { id: Number(id) }
  });
}

/** 分享笔记 */
export function shareNote(id: string | number, data: Record<string, any> = {}): Promise<any> {
  return request<any>({
    url: `/api/note/${id}/share`,
    method: 'post',
    data: {
      noteId: Number(id),
      noteSharePeople: data.shareTo || '',
      noteShareAuth: data.shareScope === 'private' ? 'read' : 'public',
      noteShareObjType: data.shareTo ? 'user' : 'link'
    }
  });
}

/** 分享别名，门户弹窗调用 */
export function createNoteShare(id: string | number, data: Record<string, any>): Promise<any> {
  return shareNote(id, data).then(res => res?.shareToken ?? res?.sharetoken ?? res);
}

/** 操作记录 */
export function fetchNoteRecords(id: string | number, limit?: number): Promise<any[]> {
  return request<any[]>({
    url: '/api/note/record/list',
    method: 'post',
    data: { noteId: Number(id) }
  }).then((res: any) => {
    const list = Array.isArray(res) ? res : res?.data || [];
    return limit ? list.slice(0, limit) : list;
  });
}
