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
  ExpertReview,
  ExpertStatus,
  StaffTitle,
  TrainStatus,
  TrainingClass,
  TrainingCourse,
  TrainingStatus,
  TrainingStudent,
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
      ),
    update: (id: string, cmd: Parameters<typeof demo.staffUpdate>[1]) =>
      via(
        () => demo.staffUpdate(id, cmd),
        () => http({ url: `${BASE}/talent/staff/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.staffRemove(id),
        () => http({ url: `${BASE}/talent/staff/${id}`, method: 'delete' })
      ),
    setStatus: (id: string, status: TrainStatus) =>
      via(
        () => demo.staffSetTrainStatus(id, status),
        () => http({ url: `${BASE}/talent/staff/${id}/status`, method: 'post', data: { status } })
      ),
    trainingSave: (id: string, record: Parameters<typeof demo.staffTrainingSave>[1], index?: number) =>
      via(
        () => demo.staffTrainingSave(id, record, index),
        () => http({ url: `${BASE}/talent/staff/${id}/training/save`, method: 'post', data: { record, index } })
      ),
    trainingRemove: (id: string, index: number) =>
      via(
        () => demo.staffTrainingRemove(id, index),
        () => http({ url: `${BASE}/talent/staff/${id}/training/${index}`, method: 'delete' })
      ),
    certSave: (id: string, cert: Parameters<typeof demo.staffCertSave>[1], index?: number) =>
      via(
        () => demo.staffCertSave(id, cert, index),
        () => http({ url: `${BASE}/talent/staff/${id}/cert/save`, method: 'post', data: { cert, index } })
      ),
    certRemove: (id: string, index: number) =>
      via(
        () => demo.staffCertRemove(id, index),
        () => http({ url: `${BASE}/talent/staff/${id}/cert/${index}`, method: 'delete' })
      ),
    careerAdd: (id: string, event: string, date?: string) =>
      via(
        () => demo.staffCareerAdd(id, event, date),
        () => http({ url: `${BASE}/talent/staff/${id}/career`, method: 'post', data: { event, date } })
      ),
    careerRemove: (id: string, index: number) =>
      via(
        () => demo.staffCareerRemove(id, index),
        () => http({ url: `${BASE}/talent/staff/${id}/career/${index}`, method: 'delete' })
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
      ),
    saveScores: (id: string, scores: number[]) =>
      via(
        () => demo.competencySaveScores(id, scores),
        () => http({ url: `${BASE}/talent/competency/${id}/scores`, method: 'post', data: { scores } })
      ),
    remove: (id: string) =>
      via(
        () => demo.competencyRemove(id),
        () => http({ url: `${BASE}/talent/competency/${id}`, method: 'delete' })
      ),
    modelSave: (weights: number[]) =>
      via(
        () => demo.competencyModelSave(weights),
        () => http({ url: `${BASE}/talent/competency/model/save`, method: 'post', data: { weights } })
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
      ),
    cancel: (id: string) =>
      via(
        () => demo.trainingCancel(id),
        () => http({ url: `${BASE}/talent/training/${id}/cancel`, method: 'post' })
      ),
    update: (
      id: string,
      cmd: { name: string; type: TrainingType; instructor: string; orgDate: string; capacity: number; summary: string }
    ) =>
      via(
        () => demo.trainingUpdate(id, cmd),
        () => http({ url: `${BASE}/talent/training/${id}`, method: 'put', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.trainingRemove(id),
        () => http({ url: `${BASE}/talent/training/${id}`, method: 'delete' })
      ),
    courseSave: (classId: string, course: TrainingCourse, index?: number) =>
      via(
        () => demo.courseSave(classId, course, index),
        () => http({ url: `${BASE}/talent/training/${classId}/courses`, method: 'post', data: { course, index } })
      ),
    courseRemove: (classId: string, index: number) =>
      via(
        () => demo.courseRemove(classId, index),
        () => http({ url: `${BASE}/talent/training/${classId}/courses/${index}`, method: 'delete' })
      ),
    studentSave: (classId: string, student: TrainingStudent, index?: number) =>
      via(
        () => demo.studentSave(classId, student, index),
        () => http({ url: `${BASE}/talent/training/${classId}/students`, method: 'post', data: { student, index } })
      ),
    studentRemove: (classId: string, index: number) =>
      via(
        () => demo.studentRemove(classId, index),
        () => http({ url: `${BASE}/talent/training/${classId}/students/${index}`, method: 'delete' })
      ),
    studentSetStatus: (classId: string, index: number, status: TrainingStudent['status']) =>
      via(
        () => demo.studentSetStatus(classId, index, status),
        () =>
          http({ url: `${BASE}/talent/training/${classId}/students/${index}/status`, method: 'post', data: { status } })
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
      ),
    update: (id: string, cmd: { name: string; field: string; org: string; title: string; resume: string }) =>
      via(
        () => demo.expertUpdate(id, cmd),
        () => http({ url: `${BASE}/talent/expert/${id}`, method: 'put', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.expertRemove(id),
        () => http({ url: `${BASE}/talent/expert/${id}`, method: 'delete' })
      ),
    skillSave: (id: string, skill: string, index?: number) =>
      via(
        () => demo.expertSkillSave(id, skill, index),
        () => http({ url: `${BASE}/talent/expert/${id}/skills`, method: 'post', data: { skill, index } })
      ),
    skillRemove: (id: string, index: number) =>
      via(
        () => demo.expertSkillRemove(id, index),
        () => http({ url: `${BASE}/talent/expert/${id}/skills/${index}`, method: 'delete' })
      ),
    reviewSave: (id: string, review: ExpertReview, index?: number) =>
      via(
        () => demo.expertReviewSave(id, review, index),
        () => http({ url: `${BASE}/talent/expert/${id}/reviews`, method: 'post', data: { review, index } })
      ),
    reviewRemove: (id: string, index: number) =>
      via(
        () => demo.expertReviewRemove(id, index),
        () => http({ url: `${BASE}/talent/expert/${id}/reviews/${index}`, method: 'delete' })
      ),
    projectAdd: (id: string) =>
      via(
        () => demo.expertProjectAdd(id),
        () => http({ url: `${BASE}/talent/expert/${id}/projects`, method: 'post' })
      )
  }
};

export default talentCoreApi;
