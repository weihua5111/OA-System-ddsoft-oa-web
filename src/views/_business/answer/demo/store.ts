// 20261127-chenweihua：问答演示状态层（仿 partner demo/store）。
// 依赖：vue、store/modules/auth、demo/data。被依赖：demo/source。
// 约束：单一 reactive 数据源；只服务演示分支，关闭演示后由 source 直连后台，不静默回退。
import { reactive } from 'vue';
import { useAuthStore } from '@/store/modules/auth';
import type {
  AnswerPublishCmd,
  AnswerVO,
  CategoryCmd,
  CategoryVO,
  CommentPublishCmd,
  CommentVO,
  InviteVO,
  PageResult,
  PointsAccountVO,
  PointsRecordPage,
  QuestionBriefVO,
  QuestionDetailVO,
  QuestionListQuery,
  QuestionPublishCmd,
  QuestionUpdateCmd,
  QuestionVO,
  TagVO
} from '@/types/api/answer';
import { type DemoQuestion, type DemoTables, buildSeed } from './data';

/** 演示身份：优先取登录用户，未登录时用内置演示账号 */
export function me(): { id: string; name: string } {
  const store = useAuthStore();
  const user = store.userInfo?.user;
  const id = user?.userId ? String(user.userId) : '1001';
  return { id, name: user?.nickName || '演示用户' };
}

let state: DemoTables | null = null;

function db(): DemoTables {
  if (!state) {
    const user = me();
    state = reactive(buildSeed(user.id, user.name)) as DemoTables;
  }
  return state;
}

/** 切换回演示模式时重置，避免上一轮演示改动的脏数据延续 */
export function resetDemoData(): void {
  state = null;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

let seq = 90000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

function now(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function pageOf<T>(rows: T[], pageNum = 1, pageSize = 10): PageResult<T> {
  const size = Math.min(Math.max(pageSize, 1), 100);
  const start = (Math.max(pageNum, 1) - 1) * size;
  return { total: rows.length, rows: rows.slice(start, start + size), pageNum, pageSize: size };
}

/* 问题 */

function liveQuestions(): DemoQuestion[] {
  return db().questions.filter(q => !q.deleted);
}

export function requireQuestion(id: string): DemoQuestion {
  const q = liveQuestions().find(item => item.id === id);
  if (!q) throw new Error('问题不存在或已删除');
  return q;
}

function toQuestionVO(q: DemoQuestion): QuestionVO {
  const { tagIds: _tagIds, deleted: _deleted, content: _content, attachments: _attachments, ...vo } = q;
  return clone(vo);
}

function toDetailVO(q: DemoQuestion): QuestionDetailVO {
  const { tagIds: _tagIds, deleted: _deleted, ...vo } = q;
  return clone(vo);
}

/** 热度权重与后端 QaQuestionMapper 保持一致：赞×3 + 回答×5 + 浏览 */
function hotScore(q: DemoQuestion): number {
  return q.likeCount * 3 + q.answerCount * 5 + q.viewCount;
}

function sortForTab(rows: DemoQuestion[], tab?: string): DemoQuestion[] {
  const list = [...rows];
  switch (tab) {
    case 'hot':
      return list.sort((a, b) => hotScore(b) - hotScore(a));
    case 'bounty':
      return list.filter(q => q.bountyStatus === 'active' && q.bountyPoints > 0);
    case 'unanswered':
      return list.filter(q => q.answerCount === 0);
    case 'latest':
    default:
      return list.sort(
        (a, b) => Number(b.isTop === '1') - Number(a.isTop === '1') || b.createTime.localeCompare(a.createTime)
      );
  }
}

/** 正文检索与后端 LIKE 口径对齐：去标签后匹配关键词，而不是只看标题 */
function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .toLowerCase();
}

function filterQuestions(query: QuestionListQuery): DemoQuestion[] {
  let rows = liveQuestions();
  if (query.categoryId) rows = rows.filter(q => q.categoryId === query.categoryId);
  if (query.tagId) rows = rows.filter(q => q.tagIds.includes(query.tagId as string));
  if (query.status) rows = rows.filter(q => q.status === query.status);
  const keyword = query.keyword?.trim().toLowerCase();
  if (keyword) {
    rows = rows.filter(q => q.title.toLowerCase().includes(keyword) || plainText(q.content).includes(keyword));
  }
  return sortForTab(rows, query.tab);
}

export function listQuestions(query: QuestionListQuery): PageResult<QuestionVO> {
  return pageOf(filterQuestions(query).map(toQuestionVO), query.pageNum, query.pageSize);
}

/** 广场概览：演示态全部由种子实时聚合；真实态仅 total 类指标可算，其余为 null 不虚构 */
export interface SquareStats {
  questionTotal: number;
  answerTotal: number | null;
  resolvedTotal: number | null;
  unansweredTotal: number | null;
  bountyActive: number | null;
  bountyPoints: number | null;
  tagTotal: number | null;
  contributors: number | null;
}

export function squareStats(): SquareStats {
  const rows = liveQuestions();
  const active = rows.filter(q => q.bountyStatus === 'active' && q.bountyPoints > 0);
  const people = new Set<string>();
  rows.forEach(q => people.add(q.authorId));
  db().answers.forEach(a => people.add(a.authorId));
  return {
    questionTotal: rows.length,
    answerTotal: db().answers.length,
    resolvedTotal: rows.filter(q => q.status === 'resolved').length,
    unansweredTotal: rows.filter(q => q.answerCount === 0).length,
    bountyActive: active.length,
    bountyPoints: active.reduce((sum, q) => sum + q.bountyPoints, 0),
    tagTotal: db().tags.length,
    contributors: people.size
  };
}

/** 「我的」页概览：真实态拿不到「仅待处理」邀请数，pendingInvite 为 null 时不展示 */
export interface MyStats {
  question: number;
  answer: number | null;
  collect: number;
  pendingInvite: number | null;
}

export function myStats(): MyStats {
  const user = me();
  const rows = liveQuestions();
  return {
    question: rows.filter(q => q.authorId === user.id).length,
    answer: db().answers.filter(a => a.authorId === user.id).length,
    collect: rows.filter(q => q.isCollected).length,
    pendingInvite: db().invites.filter(i => i.status === 'pending').length
  };
}

export function getQuestionDetail(id: string): QuestionDetailVO {
  const q = requireQuestion(id);
  q.viewCount += 1;
  return toDetailVO(q);
}

export function similarQuestions(title: string): QuestionBriefVO[] {
  const key = title.trim();
  if (key.length < 2) return [];
  return liveQuestions()
    .filter(q => q.title.includes(key.slice(0, 2)) || (q.categoryName && key.includes(q.categoryName)))
    .slice(0, 5)
    .map(q => ({ id: q.id, title: q.title, status: q.status, answerCount: q.answerCount }));
}

/** 问题删除/改标签时回收标签使用数，避免热标签榜单只增不减 */
function releaseTags(tagIds: string[]): void {
  for (const id of tagIds) {
    const tag = db().tags.find(t => t.id === id);
    if (tag) tag.useCount = Math.max(0, tag.useCount - 1);
  }
}

function resolveTags(names?: string[]): { tags: string[]; tagIds: string[] } {
  const tags = [...new Set((names ?? []).map(n => n.trim()).filter(Boolean))].slice(0, 5);
  const ids: string[] = [];
  for (const name of tags) {
    let tag = db().tags.find(t => t.name === name);
    if (!tag) {
      tag = reactive({ id: nextId('2'), name, useCount: 0 }) as TagVO;
      db().tags.push(tag);
    }
    tag.useCount += 1;
    ids.push(tag.id);
  }
  return { tags, tagIds: ids };
}

export function publishQuestion(cmd: QuestionPublishCmd): string {
  const user = me();
  if (!cmd.title?.trim()) throw new Error('问题标题不能为空');
  if (cmd.title.length > 200) throw new Error('问题标题不能超过200字');
  if (!cmd.categoryId) throw new Error('请选择问题分类');
  const category = db().categories.find(c => c.id === cmd.categoryId && c.status === '0');
  if (!category) throw new Error('分类不存在或已停用');
  const { tags, tagIds } = resolveTags(cmd.tags);
  const id = nextId('10');
  const points = Number(cmd.bountyPoints ?? 0);
  const q: DemoQuestion = reactive({
    id,
    title: cmd.title.trim(),
    content: cmd.content,
    categoryId: category.id,
    categoryName: category.name,
    authorId: user.id,
    authorName: user.name,
    status: 'open',
    viewCount: 0,
    answerCount: 0,
    likeCount: 0,
    collectCount: 0,
    bountyPoints: points > 0 ? points : 0,
    bountyStatus: points > 0 ? 'active' : 'none',
    bountyDeadline: points > 0 ? (cmd.bountyDeadline ?? null) : null,
    acceptedAnswerId: null,
    isTop: '0',
    tags,
    tagIds,
    attachments: cmd.attachments ?? [],
    isLiked: false,
    isCollected: false,
    createTime: now()
  });
  db().questions.unshift(q);
  return id;
}

export function updateQuestion(id: string, cmd: QuestionUpdateCmd): null {
  const q = requireQuestion(id);
  const user = me();
  if (q.authorId !== user.id) throw new Error('只有提问者可以编辑');
  if (q.status === 'closed') throw new Error('问题已关闭，禁止编辑');
  const category = db().categories.find(c => c.id === cmd.categoryId && c.status === '0');
  if (!category) throw new Error('分类不存在或已停用');
  q.title = cmd.title.trim();
  q.content = cmd.content;
  q.categoryId = category.id;
  q.categoryName = category.name;
  releaseTags(q.tagIds);
  const { tags, tagIds } = resolveTags(cmd.tags);
  q.tags = tags;
  q.tagIds = tagIds;
  return null;
}

export function deleteQuestion(id: string): null {
  const q = requireQuestion(id);
  if (q.authorId !== me().id) throw new Error('只有提问者可以删除');
  releaseTags(q.tagIds);
  const answerIds = db()
    .answers.filter(a => a.questionId === id)
    .map(a => a.id);
  db().answers = db().answers.filter(a => a.questionId !== id);
  db().comments = db().comments.filter(
    c => !(c.targetType === 'question' && c.targetId === id) && !answerIds.includes(c.targetId)
  );
  db().invites = db().invites.filter(i => i.questionId !== id);
  db().questions = db().questions.filter(item => item.id !== id);
  return null;
}

export function likeQuestion(id: string): null {
  const q = requireQuestion(id);
  if (!q.isLiked) {
    q.isLiked = true;
    q.likeCount += 1;
  }
  return null;
}

export function unlikeQuestion(id: string): null {
  const q = requireQuestion(id);
  if (q.isLiked) {
    q.isLiked = false;
    q.likeCount = Math.max(0, q.likeCount - 1);
  }
  return null;
}

export function collectQuestion(id: string): null {
  const q = requireQuestion(id);
  if (!q.isCollected) {
    q.isCollected = true;
    q.collectCount += 1;
  }
  return null;
}

export function uncollectQuestion(id: string): null {
  const q = requireQuestion(id);
  if (q.isCollected) {
    q.isCollected = false;
    q.collectCount = Math.max(0, q.collectCount - 1);
  }
  return null;
}

export function closeQuestion(id: string): null {
  const q = requireQuestion(id);
  if (q.status === 'closed') return null;
  q.status = 'closed';
  if (q.bountyStatus === 'active') q.bountyStatus = 'refunded';
  return null;
}

export function myQuestions(type: 'question' | 'collect', pageNum: number, pageSize: number): PageResult<QuestionVO> {
  const user = me();
  const rows = liveQuestions().filter(q => (type === 'collect' ? q.isCollected : q.authorId === user.id));
  return pageOf(rows.map(toQuestionVO), pageNum, pageSize);
}

export function setBounty(id: string, points: number, deadline: string): null {
  const q = requireQuestion(id);
  if (q.authorId !== me().id) throw new Error('仅提问者可设置悬赏');
  if (q.status !== 'open') throw new Error('问题已关闭或已解决，禁止设置悬赏');
  if (q.bountyStatus !== 'none') throw new Error('该问题已设置过悬赏');
  if (!Number.isFinite(points) || points <= 0) throw new Error('悬赏积分必须大于0');
  if (!deadline) throw new Error('悬赏截止时间不能为空');
  q.bountyPoints = points;
  q.bountyStatus = 'active';
  q.bountyDeadline = deadline;
  return null;
}

/* 回答 */

export function answerList(qid: string, pageNum: number, pageSize: number): PageResult<AnswerVO> {
  requireQuestion(qid);
  const rows = db()
    .answers.filter(a => a.questionId === qid)
    .sort((a, b) => Number(b.isAccepted) - Number(a.isAccepted) || b.createTime.localeCompare(a.createTime))
    .map(clone);
  return pageOf(rows, pageNum, pageSize);
}

export function publishAnswer(cmd: AnswerPublishCmd): string {
  const q = requireQuestion(cmd.questionId);
  if (q.status === 'closed') throw new Error('问题已关闭，禁止回答');
  const user = me();
  const id = nextId('60');
  const answer: AnswerVO = reactive({
    id,
    questionId: q.id,
    questionTitle: null,
    content: cmd.content,
    authorId: user.id,
    authorName: user.name,
    likeCount: 0,
    isAccepted: false,
    isLiked: false,
    attachments: cmd.attachments ?? [],
    createTime: now()
  });
  db().answers.unshift(answer);
  q.answerCount += 1;
  const pendingInvite = db().invites.find(
    i => i.questionId === q.id && i.id === `u${user.id}` && i.status === 'pending'
  );
  if (pendingInvite) pendingInvite.status = 'answered';
  return id;
}

function requireAnswer(id: string): AnswerVO {
  const a = db().answers.find(item => item.id === id);
  if (!a) throw new Error('回答不存在或已删除');
  return a;
}

export function updateAnswer(id: string, cmd: AnswerPublishCmd): null {
  const a = requireAnswer(id);
  const q = requireQuestion(a.questionId);
  if (q.status === 'closed') throw new Error('问题已关闭，禁止编辑回答');
  if (a.authorId !== me().id) throw new Error('只有回答者可以编辑');
  a.content = cmd.content;
  a.attachments = cmd.attachments ?? [];
  return null;
}

export function deleteAnswer(id: string): null {
  const a = requireAnswer(id);
  const q = requireQuestion(a.questionId);
  if (a.authorId !== me().id) throw new Error('只有回答者可以删除');
  if (q.acceptedAnswerId === id) {
    q.acceptedAnswerId = null;
    if (q.status === 'resolved') q.status = 'open';
  }
  db().comments = db().comments.filter(c => !(c.targetType === 'answer' && c.targetId === id));
  db().answers = db().answers.filter(item => item.id !== id);
  q.answerCount = Math.max(0, q.answerCount - 1);
  return null;
}

export function likeAnswer(id: string): null {
  const a = requireAnswer(id);
  if (!a.isLiked) {
    a.isLiked = true;
    a.likeCount += 1;
  }
  return null;
}

export function unlikeAnswer(id: string): null {
  const a = requireAnswer(id);
  if (a.isLiked) {
    a.isLiked = false;
    a.likeCount = Math.max(0, a.likeCount - 1);
  }
  return null;
}

export function acceptAnswer(qid: string, aid: string): null {
  const q = requireQuestion(qid);
  if (q.authorId !== me().id) throw new Error('只有提问者可以采纳');
  if (q.status === 'closed') throw new Error('问题已关闭，禁止采纳');
  const target = db().answers.find(a => a.id === aid && a.questionId === qid);
  if (!target) throw new Error('回答不存在');
  db()
    .answers.filter(a => a.questionId === qid)
    .forEach(a => (a.isAccepted = a.id === aid));
  q.acceptedAnswerId = aid;
  q.status = 'resolved';
  if (q.bountyStatus === 'active') q.bountyStatus = 'settled';
  return null;
}

export function myAnswers(pageNum: number, pageSize: number): PageResult<AnswerVO> {
  const user = me();
  const rows = db()
    .answers.filter(a => a.authorId === user.id)
    .map(a => ({ ...clone(a), questionTitle: db().questions.find(q => q.id === a.questionId)?.title ?? null }));
  return pageOf(rows, pageNum, pageSize);
}

/* 评论 */

// eslint-disable-next-line max-params -- 与真实接口 fetchCommentList 同签名，四参不可收拢
export function commentList(targetType: CommentVO['targetType'], targetId: string, pageNum: number, pageSize: number) {
  const rows = db()
    .comments.filter(c => c.targetType === targetType && c.targetId === targetId)
    .sort((a, b) => b.createTime.localeCompare(a.createTime))
    .map(clone);
  return pageOf(rows, pageNum, pageSize);
}

export function publishComment(cmd: CommentPublishCmd): string {
  if (!cmd.content?.trim()) throw new Error('评论内容不能为空');
  if (cmd.content.length > 1000) throw new Error('评论内容不能超过1000字');
  if (cmd.targetType === 'question') requireQuestion(cmd.targetId);
  else requireAnswer(cmd.targetId);
  const user = me();
  const replyTo = cmd.replyToId ? db().comments.find(c => c.id === cmd.replyToId) : null;
  const id = nextId('30');
  db().comments.push({
    id,
    targetType: cmd.targetType,
    targetId: cmd.targetId,
    content: cmd.content.trim(),
    authorId: user.id,
    authorName: user.name,
    replyToId: replyTo?.id ?? null,
    replyToName: replyTo?.authorName ?? null,
    createTime: now()
  });
  return id;
}

export function deleteComment(id: string): null {
  const c = db().comments.find(item => item.id === id);
  if (!c) throw new Error('评论不存在或已删除');
  if (c.authorId !== me().id) throw new Error('只有作者可以删除');
  db().comments = db().comments.filter(item => item.id !== id);
  return null;
}

/* 邀请 */

export function invite(qid: string, userIds: string[]): null {
  const q = requireQuestion(qid);
  if (q.status !== 'open') throw new Error('仅待解决问题可邀请回答');
  const ids = [...new Set(userIds)].filter(id => id !== me().id && id !== q.authorId).slice(0, 20);
  for (const id of ids) {
    const existed = db().invites.some(i => i.questionId === qid && i.id === `u${id}`);
    if (!existed) {
      db().invites.push({
        id: `u${id}`,
        questionId: qid,
        questionTitle: q.title,
        inviterName: me().name,
        status: 'pending',
        createTime: now()
      });
    }
  }
  return null;
}

export function myInvites(pageNum: number, pageSize: number): PageResult<InviteVO> {
  return pageOf(db().invites.map(clone), pageNum, pageSize);
}

/* 元数据 / 管理端 */

export function categoryList(enabledOnly: boolean): CategoryVO[] {
  const rows = enabledOnly ? db().categories.filter(c => c.status === '0') : db().categories;
  return clone(rows.sort((a, b) => a.sort - b.sort));
}

export function hotTags(): TagVO[] {
  return clone([...db().tags].sort((a, b) => b.useCount - a.useCount).slice(0, 20));
}

export function saveCategory(cmd: CategoryCmd): string {
  if (!cmd.name?.trim()) throw new Error('分类名称不能为空');
  const id = nextId('11');
  db().categories.push({ id, name: cmd.name.trim(), sort: cmd.sort ?? 99, status: cmd.status ?? '0' });
  return id;
}

export function updateCategory(id: string, cmd: CategoryCmd): null {
  const c = db().categories.find(item => item.id === id);
  if (!c) throw new Error('分类不存在');
  if (!cmd.name?.trim()) throw new Error('分类名称不能为空');
  c.name = cmd.name.trim();
  if (cmd.sort !== undefined) c.sort = cmd.sort;
  if (cmd.status !== undefined) c.status = cmd.status;
  return null;
}

export function deleteCategory(id: string): null {
  if (liveQuestions().some(q => q.categoryId === id)) throw new Error('分类下存在问题，无法删除');
  db().categories = db().categories.filter(c => c.id !== id);
  return null;
}

export function tagPage(keyword: string | undefined, pageNum: number, pageSize: number): PageResult<TagVO> {
  const key = keyword?.trim().toLowerCase();
  const rows = db()
    .tags.filter(t => !key || t.name.toLowerCase().includes(key))
    .sort((a, b) => b.useCount - a.useCount)
    .map(clone);
  return pageOf(rows, pageNum, pageSize);
}

export function deleteTag(id: string): null {
  const tag = db().tags.find(t => t.id === id);
  if (!tag) return null;
  db().tags = db().tags.filter(t => t.id !== id);
  for (const q of db().questions) {
    if (q.tagIds.includes(id)) {
      q.tagIds = q.tagIds.filter(tid => tid !== id);
      q.tags = q.tags.filter(name => name !== tag.name);
    }
  }
  return null;
}

export function adminQuestionPage(query: QuestionListQuery): PageResult<QuestionVO> {
  const rows = filterQuestions({ ...query, tab: undefined });
  return pageOf(rows.map(toQuestionVO), query.pageNum, query.pageSize);
}

export function adminTop(id: string, isTop: boolean): null {
  requireQuestion(id).isTop = isTop ? '1' : '0';
  return null;
}

export function adminClose(id: string): null {
  return closeQuestion(id);
}

export function adminDelete(id: string): null {
  const q = requireQuestion(id);
  releaseTags(q.tagIds);
  const answerIds = db()
    .answers.filter(a => a.questionId === id)
    .map(a => a.id);
  db().answers = db().answers.filter(a => a.questionId !== id);
  db().comments = db().comments.filter(
    c => !(c.targetType === 'question' && c.targetId === id) && !answerIds.includes(c.targetId)
  );
  db().invites = db().invites.filter(i => i.questionId !== id);
  db().questions = db().questions.filter(item => item.id !== id);
  return null;
}

/* 积分 */

export function pointsAccount(): PointsAccountVO {
  return clone(db().pointsAccount);
}

export function pointsRecords(pageNum: number, pageSize: number): PointsRecordPage {
  const size = Math.min(Math.max(pageSize, 1), 100);
  const total = db().pointsRecords.length;
  const start = (Math.max(pageNum, 1) - 1) * size;
  return {
    records: clone(db().pointsRecords.slice(start, start + size)),
    total,
    size,
    current: pageNum,
    pages: Math.ceil(total / size)
  };
}
