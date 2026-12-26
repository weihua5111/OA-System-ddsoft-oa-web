/**
 * 20261225-chenweihua：W22 审计人才与胜任力数据出口。
 * 演示态走 ../demo/ext/talent-core 内存库；后台态走 /audit/v1/talent/** 接口；解包与数值归一化在 ../http-client。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/talent-core';
import type {
  AuditStaff,
  CompetencyAssess,
  CompetencyLevel,
  Expert,
  ExpertStatus,
  StaffTitle,
  TrainStatus,
  TrainingClass,
  TrainingStatus,
  TrainingType
} from '../demo/ext/talent-core';
import type { PageData } from '../types';

registerNumericKeys([
  'trainHours',
  'years',
  'enrolled',
  'capacity',
  'projects',
  'score',
  'weight',
  'overall',
  'matchDegree'
]);

export const talentCoreApi = {
  staff: {
    stats: () =>
      via(
        () => demo.staffStats(),
        () =>
          http<{ total: number; senior: number; majorCount: number; trainHours: number }>({
            url: `${BASE}/talent/staff/stats`,
            method: 'get'
          })
      ),
    majors: () =>
      via(
        () => demo.staffMajors(),
        () => http<string[]>({ url: `${BASE}/talent/staff/majors`, method: 'get' })
      ),
    page: (query: {
      title?: StaffTitle | null;
      major?: string | null;
      trainStatus?: TrainStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.staffPage(query),
        () => http<PageData<AuditStaff>>({ url: `${BASE}/talent/staff/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.staffGet(id),
        () => http<AuditStaff>({ url: `${BASE}/talent/staff/${id}`, method: 'get' })
      ),
    create: (cmd: {
      name: string;
      dept: string;
      position: string;
      title: StaffTitle;
      major: string;
      trainHours: number;
    }) =>
      via(
        () => demo.staffCreate(cmd),
        () => http<string>({ url: `${BASE}/talent/staff/create`, method: 'post', data: cmd })
      )
  },

  competency: {
    model: () =>
      via(
        () => demo.competencyModel(),
        () =>
          http<Array<{ name: string; weight: number; score: number }>>({
            url: `${BASE}/talent/competency/model`,
            method: 'get'
          })
      ),
    positions: () =>
      via(
        () => demo.competencyPositions(),
        () => http<string[]>({ url: `${BASE}/talent/competency/positions`, method: 'get' })
      ),
    page: (query: {
      position?: string | null;
      level?: CompetencyLevel | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.competencyPage(query),
        () => http<PageData<CompetencyAssess>>({ url: `${BASE}/talent/competency/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.competencyGet(id),
        () => http<CompetencyAssess>({ url: `${BASE}/talent/competency/${id}`, method: 'get' })
      ),
    launch: (staffId: string) =>
      via(
        () => demo.competencyLaunch(staffId),
        () => http<string>({ url: `${BASE}/talent/competency/launch`, method: 'post', data: { staffId } })
      )
  },

  training: {
    page: (query: {
      type?: TrainingType | null;
      status?: TrainingStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.trainingPage(query),
        () => http<PageData<TrainingClass>>({ url: `${BASE}/talent/training/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.trainingGet(id),
        () => http<TrainingClass>({ url: `${BASE}/talent/training/${id}`, method: 'get' })
      ),
    create: (cmd: {
      name: string;
      type: TrainingType;
      instructor: string;
      orgDate: string;
      capacity: number;
      summary: string;
    }) =>
      via(
        () => demo.trainingCreate(cmd),
        () => http<string>({ url: `${BASE}/talent/training/create`, method: 'post', data: cmd })
      ),
    register: (id: string) =>
      via(
        () => demo.trainingRegister(id),
        () => http({ url: `${BASE}/talent/training/${id}/register`, method: 'post' })
      ),
    start: (id: string) =>
      via(
        () => demo.trainingStart(id),
        () => http({ url: `${BASE}/talent/training/${id}/start`, method: 'post' })
      ),
    finish: (id: string) =>
      via(
        () => demo.trainingFinish(id),
        () => http({ url: `${BASE}/talent/training/${id}/finish`, method: 'post' })
      )
  },

  expert: {
    fields: () =>
      via(
        () => demo.expertFields(),
        () => http<string[]>({ url: `${BASE}/talent/expert/fields`, method: 'get' })
      ),
    page: (query: {
      field?: string | null;
      available?: ExpertStatus | null;
      keyword?: string;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.expertPage(query),
        () => http<PageData<Expert>>({ url: `${BASE}/talent/expert/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.expertGet(id),
        () => http<Expert>({ url: `${BASE}/talent/expert/${id}`, method: 'get' })
      ),
    invite: (cmd: { name: string; field: string; org: string; title: string }) =>
      via(
        () => demo.expertInvite(cmd),
        () => http<string>({ url: `${BASE}/talent/expert/invite`, method: 'post', data: cmd })
      ),
    toggle: (id: string) =>
      via(
        () => demo.expertToggle(id),
        () => http({ url: `${BASE}/talent/expert/${id}/toggle`, method: 'post' })
      )
  }
};

export default talentCoreApi;
