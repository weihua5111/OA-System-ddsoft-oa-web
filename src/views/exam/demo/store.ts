// 20261115-chenweihua：考试管理演示状态层（决策 E1 临时演示层，后端落地后移除）。
// 依赖：vue、demo/data、demo/mode、demo/source、logic/*。被依赖：exam-shell 与各页面、域 store（questions/papers/exams/sessions/grading）。
// 约束：单一 reactive 数据源；演示开启=本地乐观更新+撤销；关闭=读写统一走后台 /exam/*（bw 路由），不静默回退假数据；
//   会话快照持久化 localStorage 供断点续考；tick 由外壳定时驱动（状态推导 + 到时自动交卷）。
import { computed, reactive, ref } from 'vue';
import { examCreate, examRemove, examUpdate } from '@/service/api/exam';
import type { ExamResource } from '@/service/api/exam';
import type {
  AuditLog,
  Candidate,
  CertTemplate,
  Certificate,
  Exam,
  ExamCandidate,
  ExamRole,
  ExamSession,
  ExamSettings,
  GradingTask,
  Paper,
  Question,
  QuestionCategory,
  ScoreRecord
} from '@/types/api/exam';
import * as seed from './data';
import { demoMode } from './mode';
import { deriveExamStatus } from './logic/exam-state';
import { resourceOf } from './source';

export function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

let idCounter = 10000;
export function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}${idCounter}`;
}

export const db = reactive({
  questions: clone(seed.questions) as Question[],
  categories: clone(seed.categories) as QuestionCategory[],
  papers: clone(seed.papers) as Paper[],
  exams: clone(seed.exams) as Exam[],
  candidates: clone(seed.candidates) as Candidate[],
  examCandidates: clone(seed.examCandidates) as ExamCandidate[],
  sessions: clone(seed.sessions) as ExamSession[],
  gradingTasks: clone(seed.gradingTasks) as GradingTask[],
  scores: clone(seed.scores) as ScoreRecord[],
  certificates: clone(seed.certificates) as Certificate[],
  certTemplates: clone(seed.certTemplates) as CertTemplate[],
  settings: clone(seed.settings) as ExamSettings,
  auditLogs: clone(seed.auditLogs) as AuditLog[]
});

/* ==================== 提示 ==================== */

export interface Toast {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  text: string;
  undo?: () => void;
}

export const toasts = ref<Toast[]>([]);

export function pushToast(type: Toast['type'], text: string, undo?: () => void): void {
  const id = nextId('toast');
  toasts.value.push({ id, type, text, undo });
  window.setTimeout(() => dismissToast(id), undo ? 7000 : 3800);
}
export function dismissToast(id: string): void {
  toasts.value = toasts.value.filter(t => t.id !== id);
}

/* ==================== 角色（演示层视角切换） ==================== */

const ROLE_KEY = 'exam-demo-role';
export const currentRole = ref<ExamRole>((localStorage.getItem(ROLE_KEY) as ExamRole) || 'admin');
export function setRole(role: ExamRole): void {
  currentRole.value = role;
  localStorage.setItem(ROLE_KEY, role);
}
/** 考生视角身份：演示态固定张伟（c01）；后台态由 source 解析为真实考生 ID（默认首个考生） */
export const currentCandidateId = ref('c01');
export const currentUserName = computed(() => (currentRole.value === 'candidate' ? '张伟' : '管理员'));

export function canAccess(menuKey: string): boolean {
  return db.settings.roleMatrix[currentRole.value].includes(menuKey);
}

/* ==================== 审计 ==================== */

export function audit(action: string, target: string, detail: string): void {
  db.auditLogs.unshift({
    id: nextId('log'),
    actor: currentUserName.value,
    role: currentRole.value,
    action,
    target,
    detail,
    time: Date.now()
  });
}

/* ==================== 后台写路由 ==================== */

interface BwArgs {
  payload?: unknown;
  ids?: string[];
}

/**
 * 演示关闭时把写操作发送到后台并刷新；返回 true 表示已处理（调用方不再本地修改）。
 * 资源映射缺失直接报错阻断，绝不静默改本地假数据（与伙伴模块同口径）。
 */
export async function bw(rows: unknown[], op: 'create' | 'update' | 'remove', args: BwArgs = {}): Promise<boolean> {
  if (demoMode.value) return false;
  const res = resourceOf(rows) as ExamResource | undefined;
  if (!res) {
    pushToast('error', '后台资源映射缺失，本次操作已阻止');
    return true;
  }
  try {
    if (op === 'create') await examCreate(res, args.payload as never);
    else if (op === 'update') await examUpdate(res, args.payload as never);
    else await examRemove(res, args.ids ?? []);
    const { reloadExamData } = await import('./source');
    await reloadExamData();
    pushToast('success', '已同步到后台');
  } catch {
    pushToast('error', '后台操作失败，本次操作未生效');
  }
  return true;
}

/* ==================== 断点续考快照 ==================== */

const SNAPSHOT_KEY = 'exam-session-snapshot';

/** 持久化进行中的会话（答案/标记/剩余时间/违规），供刷新后恢复 */
export function persistSessions(): void {
  if (!demoMode.value) return;
  const ongoing = db.sessions.filter(s => s.status === 'ongoing');
  localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(ongoing));
}

/** 播种后合并快照：同 id 会话以快照为准（答案与倒计时不丢） */
export function restoreSessions(): void {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw) as ExamSession[];
    saved.forEach(snap => {
      const idx = db.sessions.findIndex(s => s.id === snap.id);
      if (idx >= 0) db.sessions[idx] = snap;
      else db.sessions.push(snap);
    });
  } catch {
    localStorage.removeItem(SNAPSHOT_KEY);
  }
}

/* ==================== 时钟驱动 ==================== */

/** 外壳每 30s 调一次：推导考试状态 + 到时自动交卷（由 sessions 域注入实现，避免循环依赖） */
let autoSubmitHandler: (() => void) | null = null;
export function setAutoSubmitHandler(fn: () => void): void {
  autoSubmitHandler = fn;
}
export function tick(): void {
  const now = Date.now();
  db.exams.forEach(e => {
    const derived = deriveExamStatus(e, now);
    if (derived !== e.status) e.status = derived;
  });
  autoSubmitHandler?.();
}

/* ==================== 重置 ==================== */

export function resetDemo(): void {
  db.questions = clone(seed.questions);
  db.categories = clone(seed.categories);
  db.papers = clone(seed.papers);
  db.exams = clone(seed.exams);
  db.candidates = clone(seed.candidates);
  db.examCandidates = clone(seed.examCandidates);
  db.sessions = clone(seed.sessions);
  db.gradingTasks = clone(seed.gradingTasks);
  db.scores = clone(seed.scores);
  db.certificates = clone(seed.certificates);
  db.certTemplates = clone(seed.certTemplates);
  db.settings = clone(seed.settings);
  db.auditLogs = clone(seed.auditLogs);
  localStorage.removeItem(SNAPSHOT_KEY);
  pushToast('info', '演示数据已重置');
}
