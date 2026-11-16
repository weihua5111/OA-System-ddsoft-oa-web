// 20261116-chenweihua：人事 P3 招聘绩效培训 DTO（Task 1 冻结，逐字采用实施计划 Produces）。
// 后端接通后字段口径以真源为准；审批只预留，processInstanceId 恒空直到对接 Flowable（与 P0 同口径）。
import type { HrAttachment } from './core';

export interface HrRecruitDemand {
  id: string;
  deptId: string;
  postId: string;
  headcount: number;
  deadline: string;
  reason: string;
  overReason: string;
  status: 'draft' | 'pending' | 'recruiting' | 'closed';
  processInstanceId: string;
  createBy: string;
  createTime: string;
}
export interface HrJobPosting {
  id: string;
  demandId: string;
  title: string;
  jd: string;
  requirements: string;
  salaryMin: number;
  salaryMax: number;
  location: string;
  channel: string;
  status: 'open' | 'paused' | 'closed';
}
export interface HrCandidate {
  id: string;
  name: string;
  phone: string;
  email: string;
  channel: string;
  tags: string[];
  resumeUrl: string;
  blacklistHit: boolean;
  talentId: string;
  createTime: string;
}
export interface HrInterview {
  id: string;
  candidateId: string;
  postingId: string;
  round: number;
  interviewerId: string;
  time: string;
  location: string;
  status: 'scheduled' | 'done' | 'passed' | 'failed';
  scores: { dimension: string; score: number }[];
  comment: string;
}
export interface HrOffer {
  id: string;
  candidateId: string;
  postingId: string;
  postId: string;
  levelId: string;
  salary: number;
  entryDate: string;
  expireDate: string;
  status: 'draft' | 'pending' | 'sent' | 'accepted' | 'rejected' | 'expired';
  processInstanceId: string;
}
export interface HrPerfIndicator {
  id: string;
  name: string;
  definition: string;
  dataSource: 'manual' | 'system' | 'okr';
  weightMin: number;
  weightMax: number;
  sequence: string;
}
export interface HrPerfPlan {
  id: string;
  name: string;
  cycle: 'month' | 'quarter' | 'halfYear' | 'year';
  scopeDeptIds: string[];
  items: { indicatorId: string; weight: number }[];
  gradeRatios: { grade: string; ratio: number }[];
  status: 'draft' | 'active' | 'closed';
  processInstanceId: string;
}
export interface HrPerfTask {
  id: string;
  planId: string;
  userId: string;
  period: string;
  items: { indicatorId: string; target: number; actual: number; score: number; weight: number }[];
  selfScore: number;
  managerScore: number;
  grade: string;
  status: 'pending' | 'selfDone' | 'managerDone' | 'calibrated' | 'confirmed';
  okrRef: string;
}
export interface HrCourse {
  id: string;
  name: string;
  category: string;
  lecturer: string;
  hours: number;
  credits: number;
  description: string;
  attachments: HrAttachment[];
}
export interface HrTrainingPlan {
  id: string;
  name: string;
  year: number;
  courseIds: string[];
  budget: number;
  scopeDeptIds: string[];
  status: 'draft' | 'active' | 'closed';
  processInstanceId: string;
}
export interface HrTrainingEnrollment {
  id: string;
  planId: string;
  courseId: string;
  userId: string;
  status: 'enrolled' | 'attended' | 'completed' | 'cancelled';
  score: number;
  credits: number;
  certificate: HrAttachment[];
}
