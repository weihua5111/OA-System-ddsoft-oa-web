// 20261115-chenweihua：试卷域写操作（保存校验/复制/删除保护/预览组卷）。
// 依赖：demo/store、logic/paper。被依赖：试卷页、考试向导。
import type { Paper, SessionQuestion } from '@/types/api/exam';
import { composePaper, validatePaper } from './logic/paper';
import { audit, bw, clone, db, nextId, pushToast } from './store';

export function getPaper(id: string): Paper | undefined {
  return db.papers.find(p => p.id === id);
}

/** 保存前强制校验（空卷/总分/及格分），不合法阻断 */
export async function savePaper(input: Paper): Promise<Paper | null> {
  const errors = validatePaper(input);
  if (errors.length > 0) {
    pushToast('error', `试卷校验未通过：${errors.join('；')}`);
    return null;
  }
  const idx = db.papers.findIndex(p => p.id === input.id);
  const entity: Paper =
    idx >= 0 ? input : { ...input, id: input.id || nextId('p'), createdAt: new Date().toISOString().slice(0, 10) };
  if (await bw(db.papers, idx >= 0 ? 'update' : 'create', { payload: entity })) return entity;
  if (idx >= 0) db.papers[idx] = entity;
  else db.papers.unshift(entity);
  // 同步引用计数（删除保护依据）
  db.questions.forEach(q => {
    q.usageCount = db.papers.filter(p => p.sections.some(s => s.questionIds.includes(q.id))).length;
  });
  audit(idx >= 0 ? '编辑试卷' : '新建试卷', entity.name, `${entity.mode}，总分 ${entity.totalScore}`);
  pushToast('success', '试卷已保存');
  return entity;
}

export async function removePaper(id: string): Promise<void> {
  if (db.exams.some(e => e.paperId === id)) {
    pushToast('error', '试卷已被考试引用，禁止删除');
    return;
  }
  if (await bw(db.papers, 'remove', { ids: [id] })) return;
  const snapshot = clone(db.papers);
  db.papers = db.papers.filter(p => p.id !== id);
  audit('删除试卷', id, '');
  pushToast('warning', '试卷已删除', () => {
    db.papers = snapshot;
  });
}

export async function duplicatePaper(id: string): Promise<void> {
  const src = getPaper(id);
  if (!src) return;
  const copy: Paper = {
    ...clone(src),
    id: nextId('p'),
    name: `${src.name}（副本）`,
    createdAt: new Date().toISOString().slice(0, 10)
  };
  if (await bw(db.papers, 'create', { payload: copy })) return;
  db.papers.unshift(copy);
  pushToast('success', `已复制为「${copy.name}」`);
}

/** 预览/开考组卷：随机规则按种子抽题（预览固定种子可复现，开考用会话种子一人一卷） */
export function resolvePaperQuestions(paper: Paper, seed: number): SessionQuestion[] {
  return composePaper(paper.sections, db.questions, { categories: db.categories, seed });
}

/** 规则存量校验：返回每个随机段的缺口描述（空 = 可行） */
export function checkRandomFeasibility(paper: Paper): string[] {
  const errors: string[] = [];
  paper.sections.forEach(sec => {
    if (!sec.rule) return;
    try {
      composePaper([sec], db.questions, { categories: db.categories, seed: 1 });
    } catch (e) {
      errors.push(`「${sec.title}」${(e as Error).message}`);
    }
  });
  return errors;
}
