// 20261115-chenweihua：考试管理系统后台 API（演示开关关闭后的真实数据出口）。
// 依赖：@/service/request（统一请求层，不新建 axios 实例，规范 §1.2）。被依赖：views/exam/demo/source。
// 约束：路径契约 /exam/<resource>（GET /list、POST、PUT、DELETE /{ids}），与《20261115-考试管理系统-需求规格书.md》对齐；
//   后端未就绪时错误原样抛出，由 source 层显示空态，不静默回退假数据。
import { request } from '@/service/request';
import type {
  AuditLog,
  Candidate,
  CertTemplate,
  Certificate,
  Exam,
  ExamCandidate,
  ExamSession,
  ExamSettings,
  GradingTask,
  Paper,
  Question,
  QuestionCategory,
  ScoreRecord
} from '@/types/api/exam';

/** 资源名 → DTO 映射（后台态读写都经此表，新增资源时同步补） */
export interface ExamResourceMap {
  question: Question;
  category: QuestionCategory;
  paper: Paper;
  exam: Exam;
  candidate: Candidate;
  examCandidate: ExamCandidate;
  session: ExamSession;
  gradingTask: GradingTask;
  score: ScoreRecord;
  certificate: Certificate;
  certTemplate: CertTemplate;
  settings: ExamSettings;
  auditLog: AuditLog;
}

export type ExamResource = keyof ExamResourceMap;

/** 后端 write-numbers-as-strings 会把数值序列化为字符串（雪花 ID 防精度丢失）；
 *  这里按字段白名单把数值字段还原为 number，ID/编号类字段保持字符串不动。 */
const NUMERIC_FIELDS = new Set([
  'difficulty',
  'score',
  'paperScore',
  'totalScore',
  'passScore',
  'objectiveScore',
  'subjectiveScore',
  'rank',
  'attempts',
  'switchCount',
  'duration',
  'lateMinutes',
  'maxAttempts',
  'version',
  'startedAt',
  'deadline',
  'submitTime',
  'submittedAt',
  'issuedAt',
  'gradedAt',
  'publishedAt',
  'time',
  'logTime',
  'count',
  'avg',
  'max',
  'min',
  'passRate',
  'stdDev',
  'answered',
  'correct',
  'rate',
  'earned',
  'full',
  'newScore',
  'from',
  'to',
  'attendRate',
  'published',
  'issued',
  'assignedCount'
]);

function normalizeNumbers<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(v => normalizeNumbers(v)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (NUMERIC_FIELDS.has(k) && typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) {
        out[k] = Number(v);
      } else {
        out[k] = normalizeNumbers(v);
      }
    }
    return out as T;
  }
  return value;
}

/** 统一解包：flat request 的 { data, error }；error 非空即抛出（不静默）；数值字段归一 */
function unwrap<T>(resp: { data: unknown; error: unknown }): T {
  if (resp.error) throw resp.error;
  const d = resp.data as { rows?: T[]; records?: T[] } | T[] | T | null;
  if (Array.isArray(d)) return normalizeNumbers(d) as T;
  if (d && typeof d === 'object' && 'rows' in d && Array.isArray(d.rows)) return normalizeNumbers(d.rows) as T;
  if (d && typeof d === 'object' && 'records' in d && Array.isArray(d.records)) return normalizeNumbers(d.records) as T;
  return normalizeNumbers(d) as T;
}

export async function examList<R extends ExamResource>(resource: R): Promise<ExamResourceMap[R][]> {
  const resp = await request({
    url: `/exam/${resource}/list`,
    method: 'get',
    params: { pageNum: 1, pageSize: 500 }
  });
  return unwrap<ExamResourceMap[R][]>(resp);
}

export async function examCreate<R extends ExamResource>(resource: R, data: ExamResourceMap[R]): Promise<void> {
  const resp = await request({ url: `/exam/${resource}`, method: 'post', data });
  if (resp.error) throw resp.error;
}

export async function examUpdate<R extends ExamResource>(resource: R, data: ExamResourceMap[R]): Promise<void> {
  const resp = await request({ url: `/exam/${resource}`, method: 'put', data });
  if (resp.error) throw resp.error;
}

export async function examRemove(resource: ExamResource, ids: string[]): Promise<void> {
  const resp = await request({ url: `/exam/${resource}/${ids.join(',')}`, method: 'delete' });
  if (resp.error) throw resp.error;
}

/* ==================== 动作端点（后台态调用，契约见后端契约文档-P0 §5） ==================== */

async function post<T>(url: string, data?: unknown): Promise<T> {
  const resp = await request({ url, method: 'post', data });
  return unwrap<T>(resp);
}

export function examEnter(examId: string, candidateId: string): Promise<ExamSession> {
  return post<ExamSession>('/exam/session/enter', { examId, candidateId });
}
export async function examSaveAnswer(sessionId: string, questionId: string, answer: string[]): Promise<void> {
  await post(`/exam/session/${sessionId}/answer`, { questionId, answer });
}
export async function examMark(sessionId: string, questionId: string): Promise<void> {
  await post(`/exam/session/${sessionId}/mark`, { questionId });
}
export function examViolation(sessionId: string, type: string): Promise<{ action: string; switchCount: number }> {
  return post(`/exam/session/${sessionId}/violation`, { type });
}
export function examSubmit(sessionId: string, forced = false): Promise<ExamSession> {
  return post<ExamSession>(`/exam/session/${sessionId}/submit`, { forced });
}
export function examPublish(examId: string): Promise<Exam> {
  return post<Exam>(`/exam/exam/${examId}/publish`);
}
export function examTransition(examId: string, to: string): Promise<Exam> {
  return post<Exam>(`/exam/exam/${examId}/transition`, { to });
}
export function examPublishScores(examId: string, ids?: string[]): Promise<{ published: number; issued: number }> {
  return post('/exam/score/publish', { examId, ids });
}
export function examAppealSubmit(scoreId: string, reason: string): Promise<ScoreRecord> {
  return post<ScoreRecord>(`/exam/score/${scoreId}/appeal`, { reason });
}
export function examAppealReview(scoreId: string): Promise<ScoreRecord> {
  return post<ScoreRecord>(`/exam/score/${scoreId}/appeal/review`);
}
export function examAppealDecide(
  scoreId: string,
  decision: { action: string; newScore?: number; reason: string }
): Promise<ScoreRecord> {
  return post<ScoreRecord>(`/exam/score/${scoreId}/appeal/decide`, decision);
}
export function examGradeTask(
  taskId: string,
  input: { score: number; comment: string; review?: boolean }
): Promise<GradingTask> {
  return post<GradingTask>(`/exam/gradingTask/${taskId}/grade`, input);
}
export async function examAnalytics(examId: string): Promise<Record<string, unknown>> {
  const resp = await request({ url: `/exam/analytics/${examId}`, method: 'get' });
  return unwrap<Record<string, unknown>>(resp);
}
