// 20261115-chenweihua：考试模块数据源桥接（决策 E1）。开关开启=静态种子；关闭=后台 /exam/* 接口。
// 依赖：demo/store(db)、demo/data(种子)、demo/mode、service/api/exam。被依赖：exam-shell、store(bw 写路由)。
// 约束：关闭后不静默回退假数据；并发切换加序列号守卫防旧加载覆盖新数据；datasets 懒加载解除 store↔source 循环依赖。
import { examList } from '@/service/api/exam';
import type { ExamResource } from '@/service/api/exam';
import { clone, currentCandidateId, db, persistSessions, restoreSessions } from './store';
import * as seed from './data';
import { backendReady, demoMode } from './mode';

type Row = Record<string, unknown>;
type Dataset = [obj: Row, key: string, resource: ExamResource];

let datasetsCache: Dataset[] | null = null;
function getDatasets(): Dataset[] {
  if (!datasetsCache) {
    datasetsCache = [
      [db as unknown as Row, 'questions', 'question'],
      [db as unknown as Row, 'categories', 'category'],
      [db as unknown as Row, 'papers', 'paper'],
      [db as unknown as Row, 'exams', 'exam'],
      [db as unknown as Row, 'candidates', 'candidate'],
      [db as unknown as Row, 'examCandidates', 'examCandidate'],
      [db as unknown as Row, 'sessions', 'session'],
      [db as unknown as Row, 'gradingTasks', 'gradingTask'],
      [db as unknown as Row, 'scores', 'score'],
      [db as unknown as Row, 'certificates', 'certificate'],
      [db as unknown as Row, 'certTemplates', 'certTemplate'],
      [db as unknown as Row, 'auditLogs', 'auditLog']
    ];
  }
  return datasetsCache;
}

/** 数据集 → 后台资源名（实时比对，数组整体替换后映射仍有效） */
export function resourceOf(rows: unknown[]): ExamResource | undefined {
  const hit = getDatasets().find(([obj, key]) => obj[key] === rows);
  return hit ? hit[2] : undefined;
}

const dbSeed: Record<string, unknown> = {
  questions: seed.questions,
  categories: seed.categories,
  papers: seed.papers,
  exams: seed.exams,
  candidates: seed.candidates,
  examCandidates: seed.examCandidates,
  sessions: seed.sessions,
  gradingTasks: seed.gradingTasks,
  scores: seed.scores,
  certificates: seed.certificates,
  certTemplates: seed.certTemplates,
  settings: seed.settings,
  auditLogs: seed.auditLogs
};

let reloadSeq = 0;
let loadedMode: boolean | null = null;

export async function reloadExamData(): Promise<void> {
  const seq = reloadSeq + 1;
  reloadSeq = seq;
  loadedMode = demoMode.value;
  if (demoMode.value) {
    Object.keys(dbSeed).forEach(k => {
      (db as unknown as Row)[k] = clone(dbSeed[k]);
    });
    currentCandidateId.value = 'c01';
    restoreSessions();
    backendReady.value = false;
    return;
  }
  try {
    await examList('exam');
  } catch {
    if (seq !== reloadSeq) return;
    getDatasets().forEach(([obj, key]) => {
      obj[key] = [];
    });
    backendReady.value = false;
    return;
  }
  if (seq !== reloadSeq) return;
  const results = await Promise.all(
    getDatasets().map(async ([obj, key, res]) => {
      try {
        const rows = await examList(res);
        // 每个数据集写入前都查序列号：慢响应回来时若已切换模式，直接丢弃
        if (seq !== reloadSeq) return false;
        obj[key] = rows;
        return true;
      } catch {
        if (seq !== reloadSeq) return false;
        obj[key] = [];
        return false;
      }
    })
  );
  if (seq !== reloadSeq) return;
  // 考生视角身份解析为真实考生（默认首个考生张伟）；生产应映射登录用户，此处演示取首条
  currentCandidateId.value = (db.candidates[0]?.id as string) ?? 'c01';
  // 设置是单对象不是集合：后台态取第一条，缺省保留种子默认（仅参数，非业务数据）
  try {
    const list = await examList('settings');
    if (list[0]) db.settings = list[0];
  } catch {
    // 设置接口未就绪时保留默认参数，不影响业务数据空态口径
  }
  backendReady.value = results.every(Boolean);
  persistSessions();
}

export async function ensureExamData(): Promise<void> {
  if (loadedMode === demoMode.value) return;
  await reloadExamData();
}
