// 20261115-chenweihua：考试生命周期状态机 + 时间推导 + 发布校验 + 入场判定。
// 依赖：types/api/exam。被依赖：demo/store、考试页、考生端。
// 约束：状态流转只走状态机表；时间推导只作用于 published/ongoing/ended 三态（草稿/归档/取消不被时间改变）。
import type { Exam, ExamCandidateStatus, ExamStatus } from '@/types/api/exam';

const TRANSITIONS: Record<ExamStatus, ExamStatus[]> = {
  draft: ['published'],
  published: ['ongoing', 'cancelled'],
  ongoing: ['ended', 'cancelled'],
  ended: ['archived'],
  archived: [],
  cancelled: []
};

export function canTransition(from: ExamStatus, to: ExamStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** 按当前时间推导展示状态（不写库，由调用方决定是否落状态） */
export function deriveExamStatus(exam: Exam, now: number): ExamStatus {
  // 只自动推进 published/ongoing；ended/archived/cancelled/draft 保持不回退
  if (exam.status !== 'published' && exam.status !== 'ongoing') return exam.status;
  const start = new Date(exam.startTime).getTime();
  const end = new Date(exam.endTime).getTime();
  if (now >= end) return 'ended';
  if (now >= start) return 'ongoing';
  return exam.status === 'ongoing' ? 'ongoing' : 'published';
}

/** 发布前校验：返回字段级错误清单（空 = 可发布） */
export function validateExamPublish(exam: Exam): string[] {
  const errors: string[] = [];
  if (!exam.paperId) errors.push('请选择试卷');
  if (!exam.startTime || !exam.endTime || new Date(exam.endTime).getTime() <= new Date(exam.startTime).getTime()) {
    errors.push('结束时间必须晚于开始时间');
  }
  if (exam.duration <= 0) errors.push('作答时长必须大于 0');
  if (exam.scope.type === 'candidates' && exam.scope.candidateIds.length === 0) errors.push('参考范围不能为空');
  if (exam.scope.type === 'dept' && exam.scope.depts.length === 0) errors.push('参考范围不能为空');
  return errors;
}

export interface EnterCheck {
  ok: boolean;
  reason?: string;
}

/** 入场判定：状态/时间窗/迟到/次数/资格（EX-EXAM-05、EX-TAKE-10） */
export function canEnterExam(
  exam: Exam,
  record: { attempts: number; status: ExamCandidateStatus },
  now: number
): EnterCheck {
  if (record.status === 'disqualified') return { ok: false, reason: '已被取消考试资格' };
  if (deriveExamStatus(exam, now) !== 'ongoing') return { ok: false, reason: '考试不在进行中' };
  const start = new Date(exam.startTime).getTime();
  const end = new Date(exam.endTime).getTime();
  if (now >= end) return { ok: false, reason: '考试已结束' };
  if (record.attempts >= exam.maxAttempts) return { ok: false, reason: '重考次数已用完' };
  if (record.attempts === 0 && now > start + exam.lateMinutes * 60_000) {
    return { ok: false, reason: `迟到超过 ${exam.lateMinutes} 分钟，禁止入场` };
  }
  return { ok: true };
}
