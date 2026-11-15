// 20261115-chenweihua：题库域写操作（题目/分类 CRUD、审核、查重、引用保护）。
// 依赖：demo/store(db/bw/audit)、logic/paper。被依赖：题库页、试卷页（选题）。
// 约束：被试卷引用的题目禁止删除（仅可停用）；新增按题干归一化查重。
import type { Question, QuestionCategory } from '@/types/api/exam';
import { categoryWithDescendants } from './logic/paper';
import { audit, bw, clone, db, nextId, pushToast } from './store';

/** 题干归一化：去空白/标点/大小写，用于查重 */
export function normalizeStem(stem: string): string {
  return stem.replace(/[\s\p{P}]/gu, '').toLowerCase();
}

export function findDuplicate(stem: string, excludeId?: string): Question | undefined {
  const norm = normalizeStem(stem);
  if (!norm) return undefined;
  return db.questions.find(q => q.id !== excludeId && normalizeStem(q.stem) === norm);
}

export function getQuestion(id: string): Question | undefined {
  return db.questions.find(q => q.id === id);
}

export async function saveQuestion(input: Question): Promise<Question | null> {
  const dup = findDuplicate(input.stem, input.id);
  if (dup) {
    pushToast('warning', `题库已存在相同题干（${dup.id}），本次保存已阻止`);
    return null;
  }
  const idx = db.questions.findIndex(q => q.id === input.id);
  const entity: Question =
    idx >= 0 ? input : { ...input, id: input.id || nextId('q'), createdAt: new Date().toISOString().slice(0, 10) };
  if (await bw(db.questions, idx >= 0 ? 'update' : 'create', { payload: entity })) return entity;
  if (idx >= 0) db.questions[idx] = entity;
  else db.questions.unshift(entity);
  audit(idx >= 0 ? '编辑题目' : '新建题目', entity.stem.slice(0, 30), `题型 ${entity.type}，难度 ${entity.difficulty}`);
  pushToast('success', idx >= 0 ? '题目已更新' : '题目已创建');
  return entity;
}

export async function reviewQuestion(id: string, approved: boolean): Promise<void> {
  const q = getQuestion(id);
  if (!q) return;
  const status = approved ? 'approved' : 'draft';
  if (await bw(db.questions, 'update', { payload: { ...q, status } })) return;
  q.status = status;
  audit('审核题目', q.stem.slice(0, 30), approved ? '审核通过' : '退回草稿');
  pushToast(approved ? 'success' : 'info', approved ? '审核通过' : '已退回草稿');
}

export async function setQuestionsStatus(ids: string[], status: Question['status']): Promise<void> {
  const targets = db.questions.filter(q => ids.includes(q.id));
  if (await bw(db.questions, 'update', { payload: targets.map(q => ({ ...q, status })) })) return;
  targets.forEach(q => {
    q.status = status;
  });
  audit('批量变更题目状态', `${targets.length} 题`, status);
  pushToast('success', `已${status === 'disabled' ? '停用' : '启用'} ${targets.length} 题`);
}

/** 删除保护：被试卷固定引用或已使用的题目不可删 */
export async function removeQuestions(ids: string[]): Promise<void> {
  const referenced = db.papers.some(p => p.sections.some(s => s.questionIds.some(id => ids.includes(id))));
  if (referenced) {
    pushToast('error', '所选题目已被试卷引用，禁止删除（可停用）');
    return;
  }
  if (await bw(db.questions, 'remove', { ids })) return;
  const snapshot = clone(db.questions);
  db.questions = db.questions.filter(q => !ids.includes(q.id));
  audit('删除题目', `${ids.length} 题`, ids.join(','));
  pushToast('warning', `已删除 ${ids.length} 题`, () => {
    db.questions = snapshot;
    pushToast('info', '已恢复删除的题目');
  });
}

/* ==================== 分类 ==================== */

export function categoryCount(id: string): number {
  const ids = categoryWithDescendants(db.categories, id);
  return db.questions.filter(q => ids.has(q.categoryId)).length;
}

export async function saveCategory(input: Omit<QuestionCategory, 'id'> & { id?: string }): Promise<void> {
  const idx = db.categories.findIndex(c => c.id === input.id);
  const entity: QuestionCategory = { id: input.id || nextId('c'), name: input.name, parentId: input.parentId };
  if (await bw(db.categories, idx >= 0 ? 'update' : 'create', { payload: entity })) return;
  if (idx >= 0) db.categories[idx] = entity;
  else db.categories.push(entity);
  pushToast('success', '分类已保存');
}

export async function removeCategory(id: string): Promise<void> {
  const count = categoryCount(id);
  if (count > 0) {
    pushToast('error', `分类下还有 ${count} 道题，请先移出题目再删除`);
    return;
  }
  if (await bw(db.categories, 'remove', { ids: [id] })) return;
  const snapshot = clone(db.categories);
  db.categories = db.categories.filter(c => c.id !== id && c.parentId !== id);
  pushToast('warning', '分类已删除', () => {
    db.categories = snapshot;
  });
}
