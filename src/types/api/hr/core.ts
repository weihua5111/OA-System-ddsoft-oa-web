// 20261115-chenweihua：人事 P0 DTO。员工/部门/岗位是 sys_user/sys_dept/sys_post 的视图投影，
// 后端接通后字段口径以主数据真源为准，此处不建第二份主数据。

/** 单据统一状态（需求 §6.1；审批只预留，processInstanceId 恒空直到对接 Flowable） */
export type HrDocStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'cancelled' | 'effected';

export interface HrDocBase {
  id: string;
  status: HrDocStatus;
  processInstanceId: string;
  approvedBy: string;
  approvedTime: string;
  approvalComment: string;
  createBy: string;
  createTime: string;
}

export interface HrDept {
  id: string;
  parentId: string;
  name: string;
  leader: string;
  orderNum: number;
  status: '0' | '1';
}

export interface HrPost {
  id: string;
  code: string;
  name: string;
  sort: number;
  levelId: string;
  requiredCertTypes: string[];
}

export interface HrJobLevel {
  id: string;
  code: string;
  name: string;
  sequence: '管理' | '专业' | '技术' | '操作';
  salaryMin: number;
  salaryMax: number;
}

export interface HrEmployee {
  id: string;
  employeeNo: string;
  name: string;
  sex: '0' | '1' | '2';
  deptId: string;
  postId: string;
  otherPostIds: string[];
  levelId: string;
  empStatus: 'probation' | 'regular' | 'left' | 'retired';
  entryDate: string;
  formalDate: string;
  probationMonths: number;
  phone: string;
  email: string;
  idCard: string;
  bankCard: string;
  education: string;
  address: string;
  birthday: string;
  workStartDate: string;
  avatar: string;
  accountActive: boolean;
  leaveDate: string;
  leaveReason: string;
}

export interface HrHeadcount {
  id: string;
  deptId: string;
  postId: string;
  year: number;
  count: number;
  reason: string;
}

export interface HrEducation {
  id: string;
  userId: string;
  school: string;
  major: string;
  degree: string;
  startDate: string;
  endDate: string;
}
export interface HrWorkExp {
  id: string;
  userId: string;
  company: string;
  position: string;
  startDate: string;
  endDate: string;
  description: string;
}
export interface HrFamily {
  id: string;
  userId: string;
  name: string;
  relation: string;
  phone: string;
  workUnit: string;
}

export interface HrOnboarding extends HrDocBase {
  candidateId: string;
  name: string;
  phone: string;
  deptId: string;
  postId: string;
  levelId: string;
  plannedEntryDate: string;
  employeeNo: string;
  probationMonths: number;
  salary: number;
  checklist: { item: string; done: boolean; owner: string }[];
  attachments: HrAttachment[];
}

export interface HrRegularization extends HrDocBase {
  userId: string;
  regularDate: string;
  newLevelId: string;
  newSalary: number;
  summary: string;
  evaluation: string;
}

export interface HrTransfer extends HrDocBase {
  userId: string;
  types: ('dept' | 'post' | 'level' | 'salary' | 'otherPost')[];
  before: { deptId: string; postId: string; levelId: string; salary: number };
  after: { deptId: string; postId: string; levelId: string; salary: number };
  effectDate: string;
  reason: string;
}

export interface HrOffboarding extends HrDocBase {
  userId: string;
  type: '主动辞职' | '协商解除' | '辞退' | '退休' | '合同到期不续';
  lastWorkDate: string;
  reason: string;
  handover: { item: string; owner: string; done: boolean }[];
  settlementDays: number;
  attachments: HrAttachment[];
}

export interface HrContract extends HrDocBase {
  userId: string;
  type: '劳动合同' | '劳务合同' | '实习协议' | '保密协议' | '竞业限制' | '培训服务期';
  signDate: string;
  startDate: string;
  endDate: string;
  signTimes: number;
  parentId: string;
  contractStatus: 'active' | 'expiring' | 'expired' | 'terminated' | 'renewed';
  attachments: HrAttachment[];
}

export interface HrRewardPunishment extends HrDocBase {
  userId: string;
  kind: 'reward' | 'punishment';
  category: string;
  amount: number;
  level: string;
  reason: string;
  effectDate: string;
  attachments: HrAttachment[];
}

export interface HrCertificate {
  id: string;
  userId: string;
  type: string;
  certNo: string;
  issuer: string;
  issueDate: string;
  expireDate: string;
  attachments: HrAttachment[];
}

export interface HrTalent {
  id: string;
  name: string;
  source: 'internal' | 'candidate';
  userId: string;
  tags: string[];
  performance: string;
  potential: string;
  follows: { time: string; text: string; by: string }[];
}

export interface HrBlacklist {
  id: string;
  name: string;
  phone: string;
  reason: string;
  createBy: string;
  createTime: string;
  attachments: HrAttachment[];
}

export interface HrChangeLog {
  id: string;
  entity: string;
  entityId: string;
  entityName: string;
  field: string;
  before: string;
  after: string;
  sourceDoc: string;
  operator: string;
  time: string;
}

export interface HrReminder {
  id: string;
  kind: 'birthday' | 'anniversary' | 'regular' | 'contract' | 'certificate' | 'retire';
  userId: string;
  userName: string;
  dueDate: string;
  text: string;
  handled: boolean;
}

export interface HrAttachment {
  name: string;
  url: string;
}

/** 薪资沿革（档案页签用；P2 定薪档案接通前的演示投影） */
export interface HrSalaryHistory {
  id: string;
  userId: string;
  effectDate: string;
  salary: number;
  sourceDoc: string;
}
