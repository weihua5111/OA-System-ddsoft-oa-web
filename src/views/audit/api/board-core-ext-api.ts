/**
 * 20261225-chenweihua：W23 董事会审计数据出口。
 * 演示态走 ../demo/ext/board-core 内存库（同步、无网络）；后台态走 /audit/v1/board/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致（demo/ext/board-core.ts）。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/board-core';
import type {
  AuditOpinion,
  AuditPack,
  BoardEvaluation,
  BoardInquiry,
  BoardMeeting,
  DirectorDuty,
  DutyRecord,
  EvalDimension,
  InquiryStatus,
  MeetingStatus,
  OpinionStatus,
  OpinionType,
  PackStatus,
  PreReviewOpinion,
  PreReviewStatus,
  PreReviewTask,
  Resolution,
  ResolutionStatus
} from '../demo/ext/board-core';
import type { PageData } from '../types';

registerNumericKeys([
  'progress',
  'overallScore',
  'score',
  'weight',
  'meetingsAttended',
  'meetingsTotal',
  'opinionCount',
  'evalScore',
  'year',
  'attended',
  'total'
]);

export const boardCoreApi = {
  pack: {
    page: (params: { status?: PackStatus | null; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.packPage(params),
        () => http<PageData<AuditPack>>({ url: `${BASE}/board/pack/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.packDetail(id),
        () => http<AuditPack>({ url: `${BASE}/board/pack/${id}`, method: 'get' })
      ),
    create: (cmd: { title: string; meetingDate: string; scope: string; summary: string }) =>
      via(
        () => demo.packCreate(cmd),
        () => http<string>({ url: `${BASE}/board/pack/create`, method: 'post', data: cmd })
      ),
    submit: (id: string) =>
      via(
        () => demo.packSubmit(id),
        () => http({ url: `${BASE}/board/pack/${id}/submit`, method: 'post' })
      )
  },

  meeting: {
    page: (params: {
      year?: number | null;
      status?: MeetingStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.meetingPage(params),
        () => http<PageData<BoardMeeting>>({ url: `${BASE}/board/meeting/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.meetingDetail(id),
        () => http<BoardMeeting>({ url: `${BASE}/board/meeting/${id}`, method: 'get' })
      ),
    create: (cmd: { no: string; date: string; place: string; form: string; organizer: string; minutes: string }) =>
      via(
        () => demo.meetingCreate(cmd),
        () => http<string>({ url: `${BASE}/board/meeting/create`, method: 'post', data: cmd })
      )
  },

  preReview: {
    page: (params: {
      status?: PreReviewStatus | null;
      opinion?: PreReviewOpinion | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.preReviewPage(params),
        () => http<PageData<PreReviewTask>>({ url: `${BASE}/board/pre-review/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.preReviewDetail(id),
        () => http<PreReviewTask>({ url: `${BASE}/board/pre-review/${id}`, method: 'get' })
      ),
    review: (id: string, cmd: { opinion: PreReviewOpinion; comment: string; conditions: string[] }) =>
      via(
        () => demo.preReviewReview(id, cmd),
        () => http({ url: `${BASE}/board/pre-review/${id}/review`, method: 'post', data: cmd })
      )
  },

  resolution: {
    page: (params: {
      status?: ResolutionStatus | null;
      ownerDept?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.resolutionPage(params),
        () => http<PageData<Resolution>>({ url: `${BASE}/board/resolution/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.resolutionDetail(id),
        () => http<Resolution>({ url: `${BASE}/board/resolution/${id}`, method: 'get' })
      ),
    updateProgress: (id: string, cmd: { progress: number; note: string }) =>
      via(
        () => demo.resolutionUpdateProgress(id, cmd),
        () => http({ url: `${BASE}/board/resolution/${id}/progress`, method: 'post', data: cmd })
      )
  },

  opinion: {
    page: (params: {
      opinionType?: OpinionType | null;
      status?: OpinionStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.opinionPage(params),
        () => http<PageData<AuditOpinion>>({ url: `${BASE}/board/opinion/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.opinionDetail(id),
        () => http<AuditOpinion>({ url: `${BASE}/board/opinion/${id}`, method: 'get' })
      ),
    create: (cmd: {
      subject: string;
      itemType: string;
      opinionType: OpinionType;
      issuer: string;
      implementation: string;
    }) =>
      via(
        () => demo.opinionCreate(cmd),
        () => http<string>({ url: `${BASE}/board/opinion/create`, method: 'post', data: cmd })
      ),
    confirmImplement: (id: string) =>
      via(
        () => demo.opinionConfirmImplement(id),
        () => http({ url: `${BASE}/board/opinion/${id}/confirm`, method: 'post' })
      )
  },

  duty: {
    directors: () =>
      via(
        () => demo.directorList(),
        () => http<DirectorDuty[]>({ url: `${BASE}/board/duty/directors`, method: 'get' })
      ),
    records: (params: { year?: number | null; directorId?: string | null; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.dutyRecordPage(params),
        () =>
          http<PageData<DutyRecord & { directorName: string; role: string }>>({
            url: `${BASE}/board/duty/records`,
            method: 'get',
            params
          })
      ),
    detail: (id: string) =>
      via(
        () => demo.directorDetail(id),
        () => http<DirectorDuty>({ url: `${BASE}/board/duty/${id}`, method: 'get' })
      )
  },

  inquiry: {
    page: (params: {
      status?: InquiryStatus | null;
      targetDept?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.inquiryPage(params),
        () => http<PageData<BoardInquiry>>({ url: `${BASE}/board/inquiry/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.inquiryDetail(id),
        () => http<BoardInquiry>({ url: `${BASE}/board/inquiry/${id}`, method: 'get' })
      ),
    create: (cmd: { asker: string; targetDept: string; question: string; replyDeadline: string }) =>
      via(
        () => demo.inquiryCreate(cmd),
        () => http<string>({ url: `${BASE}/board/inquiry/create`, method: 'post', data: cmd })
      ),
    reply: (id: string, cmd: { reply: string }) =>
      via(
        () => demo.inquiryReply(id, cmd),
        () => http({ url: `${BASE}/board/inquiry/${id}/reply`, method: 'post', data: cmd })
      ),
    urge: (id: string) =>
      via(
        () => demo.inquiryUrge(id),
        () => http({ url: `${BASE}/board/inquiry/${id}/urge`, method: 'post' })
      )
  },

  evaluation: {
    page: (params: {
      year?: number | null;
      evaluator?: string | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.evaluationPage(params),
        () => http<PageData<BoardEvaluation>>({ url: `${BASE}/board/evaluation/page`, method: 'get', params })
      ),
    detail: (id: string) =>
      via(
        () => demo.evaluationDetail(id),
        () => http<BoardEvaluation>({ url: `${BASE}/board/evaluation/${id}`, method: 'get' })
      ),
    create: (cmd: { year: number; evaluator: string; conclusions: string; dimensions: EvalDimension[] }) =>
      via(
        () => demo.evaluationCreate(cmd),
        () => http<string>({ url: `${BASE}/board/evaluation/create`, method: 'post', data: cmd })
      )
  }
};

export default boardCoreApi;
