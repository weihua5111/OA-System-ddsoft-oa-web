// 20261115-chenweihua：考试模块 Excel/CSV 导入导出（题目/考生/成绩）。
// 依赖：exceljs、demo/store、demo/questions(查重)。被依赖：题库页、考生页、成绩页。
// 约束：导入按列名匹配、逐行校验并统计失败原因；导出走浏览器下载，不写后端。
import ExcelJS from 'exceljs';
import type { Candidate, Question, QuestionType, ScoreRecord } from '@/types/api/exam';
import { QUESTION_TYPE_LABEL } from '@/types/api/exam';
import { findDuplicate } from './questions';
import { audit, bw, db, nextId, pushToast } from './store';
import { passLabel } from './theme';

/** 导入答案归一：填空按 ## 分空；判断 对/true→true；其余按逗号拆选项 key */
function parseImportAnswer(type: QuestionType, raw: string): string[] {
  if (type === 'blank') return raw.split('##').map(s => s.trim());
  if (type === 'judge') return [raw === '对' || raw.toLowerCase() === 'true' ? 'true' : 'false'];
  return raw
    .split(/[,，]/)
    .map(s => s.trim().toUpperCase())
    .filter(Boolean);
}

async function readGrid(file: File): Promise<string[][] | null> {
  if (file.name.toLowerCase().endsWith('.csv')) {
    return (await file.text())
      .trim()
      .split(/\r?\n/)
      .map(l => l.split(',').map(c => c.trim()));
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const ws = wb.worksheets[0];
  if (!ws) return null;
  const grid: string[][] = [];
  ws.eachRow(row => {
    const arr: string[] = [];
    row.eachCell({ includeEmpty: true }, (c, i) => {
      arr[i - 1] = String(c.value ?? '').trim();
    });
    grid.push(arr);
  });
  return grid;
}

function download(wb: ExcelJS.Workbook, filename: string): Promise<void> {
  return wb.xlsx.writeBuffer().then(buf => {
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  });
}

/* ==================== 题目导入导出 ==================== */

const TYPE_BY_LABEL: Record<string, QuestionType> = {
  单选: 'single',
  单选题: 'single',
  多选: 'multiple',
  多选题: 'multiple',
  判断: 'judge',
  判断题: 'judge',
  填空: 'blank',
  填空题: 'blank',
  简答: 'essay',
  简答题: 'essay'
};

export interface ImportResult {
  added: number;
  skipped: number;
  failed: { row: number; reason: string }[];
}

/** 列：题型/题干/选项A/选项B/选项C/选项D/答案/解析/难度/分值/分类/知识点 */
export async function importQuestions(file: File): Promise<ImportResult | null> {
  const grid = await readGrid(file);
  if (!grid) {
    pushToast('error', '未找到工作表');
    return null;
  }
  const header = grid[0] ?? [];
  const col = (name: string) => header.findIndex(h => String(h ?? '').includes(name));
  const cType = col('题型');
  const cStem = col('题干');
  const cAnswer = col('答案');
  const cAnalysis = col('解析');
  const cDiff = col('难度');
  const cScore = col('分值');
  const cCat = col('分类');
  const cTags = col('知识点');
  const optCols = ['选项A', '选项B', '选项C', '选项D'].map(col);
  const cell = (r: string[], c: number) => (c >= 0 ? (r[c] ?? '') : '');
  const result: ImportResult = { added: 0, skipped: 0, failed: [] };

  grid.slice(1).forEach((r, i) => {
    const rowNo = i + 2;
    const stem = cell(r, cStem);
    const type = TYPE_BY_LABEL[cell(r, cType)];
    if (!stem || !type) {
      result.failed.push({ row: rowNo, reason: !stem ? '题干为空' : '题型无法识别' });
      return;
    }
    if (findDuplicate(stem)) {
      result.skipped += 1;
      return;
    }
    const options = optCols.map((c, idx) => ({ key: 'ABCD'[idx], text: cell(r, c) })).filter(o => o.text);
    const answerRaw = cell(r, cAnswer);
    const answer = parseImportAnswer(type, answerRaw);
    if ((type === 'single' || type === 'multiple' || type === 'blank') && answer.filter(Boolean).length === 0) {
      result.failed.push({ row: rowNo, reason: '答案为空' });
      return;
    }
    const catName = cell(r, cCat);
    const category = db.categories.find(c => c.name === catName) ?? db.categories[0];
    const entity: Question = {
      id: nextId('q'),
      type,
      categoryId: category?.id ?? '',
      difficulty: Math.min(5, Math.max(1, Number(cell(r, cDiff)) || 3)),
      stem,
      options,
      answer,
      referenceAnswer: type === 'essay' ? answerRaw : '',
      analysis: cell(r, cAnalysis),
      score: Number(cell(r, cScore)) || 4,
      tags: cell(r, cTags)
        .split(/[,，]/)
        .map(s => s.trim())
        .filter(Boolean),
      status: 'pending',
      children: [],
      createdBy: '批量导入',
      createdAt: new Date().toISOString().slice(0, 10),
      usageCount: 0
    };
    db.questions.unshift(entity);
    result.added += 1;
  });
  audit('导入题目', file.name, `新增 ${result.added}，跳过 ${result.skipped}，失败 ${result.failed.length}`);
  pushToast(
    result.failed.length > 0 ? 'warning' : 'success',
    `导入完成：新增 ${result.added}，重复跳过 ${result.skipped}，失败 ${result.failed.length}`
  );
  return result;
}

export async function exportQuestions(list: Question[]): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('题库');
  ws.columns = [
    { header: '题型', key: 'type', width: 10 },
    { header: '题干', key: 'stem', width: 50 },
    { header: '选项A', key: 'a', width: 20 },
    { header: '选项B', key: 'b', width: 20 },
    { header: '选项C', key: 'c', width: 20 },
    { header: '选项D', key: 'd', width: 20 },
    { header: '答案', key: 'answer', width: 16 },
    { header: '解析', key: 'analysis', width: 40 },
    { header: '难度', key: 'difficulty', width: 8 },
    { header: '分值', key: 'score', width: 8 },
    { header: '分类', key: 'category', width: 14 },
    { header: '知识点', key: 'tags', width: 20 },
    { header: '状态', key: 'status', width: 10 }
  ];
  const catName = (id: string) => db.categories.find(c => c.id === id)?.name ?? '';
  const statusLabel: Record<string, string> = {
    draft: '草稿',
    pending: '待审核',
    approved: '已审核',
    disabled: '已停用'
  };
  list.forEach(q =>
    ws.addRow({
      type: QUESTION_TYPE_LABEL[q.type],
      stem: q.stem,
      a: q.options[0]?.text ?? '',
      b: q.options[1]?.text ?? '',
      c: q.options[2]?.text ?? '',
      d: q.options[3]?.text ?? '',
      answer: q.type === 'blank' ? q.answer.join('##') : q.answer.join(','),
      analysis: q.analysis,
      difficulty: q.difficulty,
      score: q.score,
      category: catName(q.categoryId),
      tags: q.tags.join(','),
      status: statusLabel[q.status]
    })
  );
  await download(wb, '题库导出.xlsx');
  pushToast('success', `已导出 ${list.length} 题`);
}

/* ==================== 考生导入导出 ==================== */

export async function importCandidates(file: File): Promise<ImportResult | null> {
  const grid = await readGrid(file);
  if (!grid) {
    pushToast('error', '未找到工作表');
    return null;
  }
  const header = grid[0] ?? [];
  const col = (name: string) => header.findIndex(h => String(h ?? '').includes(name));
  const cName = col('姓名');
  const cNo = col('工号');
  const cDept = col('部门');
  const cEmail = col('邮箱');
  const cell = (r: string[], c: number) => (c >= 0 ? (r[c] ?? '') : '');
  const result: ImportResult = { added: 0, skipped: 0, failed: [] };
  const fresh: Candidate[] = [];
  grid.slice(1).forEach((r, i) => {
    const name = cell(r, cName);
    const empNo = cell(r, cNo);
    if (!name || !empNo) {
      result.failed.push({ row: i + 2, reason: '姓名或工号为空' });
      return;
    }
    if (db.candidates.some(c => c.empNo === empNo) || fresh.some(c => c.empNo === empNo)) {
      result.skipped += 1;
      return;
    }
    fresh.push({
      id: nextId('c'),
      name,
      empNo,
      dept: cell(r, cDept) || '未分配',
      email: cell(r, cEmail),
      tags: [],
      status: 'active'
    });
    result.added += 1;
  });
  if (fresh.length > 0) {
    if (await bw(db.candidates, 'create', { payload: fresh })) return result;
    db.candidates.unshift(...fresh);
  }
  audit('导入考生', file.name, `新增 ${result.added}，跳过 ${result.skipped}`);
  pushToast('success', `导入完成：新增 ${result.added}，工号重复跳过 ${result.skipped}，失败 ${result.failed.length}`);
  return result;
}

export async function saveCandidate(input: Candidate): Promise<void> {
  const idx = db.candidates.findIndex(c => c.id === input.id);
  if (input.empNo && db.candidates.some(c => c.empNo === input.empNo && c.id !== input.id)) {
    pushToast('error', `工号 ${input.empNo} 已存在`);
    return;
  }
  const entity = idx >= 0 ? input : { ...input, id: input.id || nextId('c') };
  if (await bw(db.candidates, idx >= 0 ? 'update' : 'create', { payload: entity })) return;
  if (idx >= 0) db.candidates[idx] = entity;
  else db.candidates.unshift(entity);
  pushToast('success', '考生已保存');
}

export async function removeCandidates(ids: string[]): Promise<void> {
  if (db.examCandidates.some(ec => ids.includes(ec.candidateId) && ec.status !== 'pending')) {
    pushToast('error', '所选考生已参加考试，禁止删除（可禁用）');
    return;
  }
  if (await bw(db.candidates, 'remove', { ids })) return;
  const snapshot = db.candidates.slice();
  db.candidates = db.candidates.filter(c => !ids.includes(c.id));
  pushToast('warning', `已删除 ${ids.length} 名考生`, () => {
    db.candidates = snapshot;
  });
}

export async function exportCandidates(list: Candidate[]): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('考生');
  ws.columns = [
    { header: '姓名', key: 'name', width: 12 },
    { header: '工号', key: 'empNo', width: 12 },
    { header: '部门', key: 'dept', width: 14 },
    { header: '邮箱', key: 'email', width: 26 },
    { header: '标签', key: 'tags', width: 16 },
    { header: '状态', key: 'status', width: 10 }
  ];
  list.forEach(c => ws.addRow({ ...c, tags: c.tags.join(','), status: c.status === 'active' ? '正常' : '禁用' }));
  await download(wb, '考生名单.xlsx');
  pushToast('success', `已导出 ${list.length} 名考生`);
}

/* ==================== 成绩导出 ==================== */

export async function exportScores(list: ScoreRecord[], examName: string): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('成绩');
  ws.columns = [
    { header: '排名', key: 'rank', width: 8 },
    { header: '姓名', key: 'name', width: 12 },
    { header: '工号', key: 'empNo', width: 12 },
    { header: '部门', key: 'dept', width: 14 },
    { header: '客观分', key: 'objectiveScore', width: 10 },
    { header: '主观分', key: 'subjectiveScore', width: 10 },
    { header: '总分', key: 'totalScore', width: 10 },
    { header: '是否及格', key: 'passed', width: 10 },
    { header: '状态', key: 'status', width: 12 }
  ];
  const statusLabel: Record<string, string> = {
    unpublished: '待公布',
    published: '已公布',
    appealing: '申诉中',
    adjusted: '已改判'
  };
  list.forEach(s => {
    const c = db.candidates.find(x => x.id === s.candidateId);
    ws.addRow({
      rank: s.rank,
      name: c?.name ?? s.candidateId,
      empNo: c?.empNo ?? '',
      dept: c?.dept ?? '',
      objectiveScore: s.objectiveScore,
      subjectiveScore: s.subjectiveScore,
      totalScore: s.totalScore,
      passed: passLabel(s.disqualified, s.passed),
      status: statusLabel[s.status]
    });
  });
  await download(wb, `${examName}-成绩.xlsx`);
  pushToast('success', `已导出 ${list.length} 条成绩`);
}
