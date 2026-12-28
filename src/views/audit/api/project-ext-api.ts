/**
 * 20261225-chenweihua：G1 审计项目作业域数据出口（项目 / 团队 / 独立性 / 审前调查 /
 * 方案 / 程序 / 任务 / 里程碑 / 抽样）。
 * 演示态走 ../demo/ext/project-ext 内存库；后台态走 /audit/v1/audit-projects/** 接口；
 * 解包与数值归一化在 ../http-client，两态返回形状一致。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/project-ext';
import type {
  AuditProject,
  Declaration,
  Milestone,
  PreItem,
  Program,
  ProjectMember,
  ProjectTask,
  SampleRecord,
  SchemeVersion
} from '../demo/ext/project-ext';
import type { PageData } from '../types';

registerNumericKeys([
  'progress',
  'hours',
  'attachments',
  'wpCount',
  'popSize',
  'popAmount',
  'sampleSize',
  'confidence',
  'materiality',
  'tolerable'
]);

export const projectApi = {
  project: {
    page: (query: {
      keyword?: string;
      status?: string | null;
      type?: string | null;
      year?: number | null;
      pageNum?: number;
      pageSize?: number;
    }) =>
      via(
        () => demo.projectPage(query),
        () => http<PageData<AuditProject>>({ url: `${BASE}/audit-projects/page`, method: 'get', params: query })
      ),
    get: (id: string) =>
      via(
        () => demo.projectGet(id),
        () => http<AuditProject>({ url: `${BASE}/audit-projects/${id}`, method: 'get' })
      ),
    create: (cmd: {
      name: string;
      type: AuditProject['type'];
      auditedUnit: string;
      owner: string;
      planStart: string;
      planEnd: string;
      remark?: string;
    }) =>
      via(
        () => demo.projectCreate(cmd),
        () => http<string>({ url: `${BASE}/audit-projects/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: Parameters<typeof demo.projectUpdate>[1]) =>
      via(
        () => demo.projectUpdate(id, cmd),
        () => http({ url: `${BASE}/audit-projects/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.projectRemove(id),
        () => http({ url: `${BASE}/audit-projects/${id}`, method: 'delete' })
      )
  },

  member: {
    list: (projectId: string) =>
      via(
        () => demo.memberList(projectId),
        () => http<ProjectMember[]>({ url: `${BASE}/audit-projects/${projectId}/members`, method: 'get' })
      ),
    add: (
      projectId: string,
      cmd: { name: string; empNo: string; dept: string; role: demo.MemberRole; section: string; hours: number }
    ) =>
      via(
        () => demo.memberAdd(projectId, cmd),
        () => http<string>({ url: `${BASE}/audit-projects/${projectId}/members/add`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: { role: demo.MemberRole; section: string; hours: number }) =>
      via(
        () => demo.memberUpdate(id, cmd),
        () => http({ url: `${BASE}/audit-projects/members/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.memberRemove(id),
        () => http({ url: `${BASE}/audit-projects/members/${id}`, method: 'delete' })
      )
  },

  declaration: {
    list: (projectId: string) =>
      via(
        () => demo.declarationList(projectId),
        () => http<Declaration[]>({ url: `${BASE}/audit-projects/${projectId}/declarations`, method: 'get' })
      ),
    create: (cmd: {
      projectId: string;
      memberName: string;
      matter: demo.DeclareMatter;
      conflict: 'YES' | 'NO';
      note: string;
    }) =>
      via(
        () => demo.declarationCreate(cmd),
        () => http<string>({ url: `${BASE}/audit-projects/declarations/create`, method: 'post', data: cmd })
      ),
    submit: (id: string) =>
      via(
        () => demo.declarationSubmit(id),
        () => http({ url: `${BASE}/audit-projects/declarations/${id}/submit`, method: 'post' })
      ),
    review: (id: string, action: 'PASSED' | 'AVOID_NEEDED' | 'AVOIDED', opinion: string) =>
      via(
        () => demo.declarationReview(id, action, opinion),
        () =>
          http({ url: `${BASE}/audit-projects/declarations/${id}/review`, method: 'post', data: { action, opinion } })
      )
  },

  preItem: {
    list: (projectId: string) =>
      via(
        () => demo.preItemList(projectId),
        () => http<PreItem[]>({ url: `${BASE}/audit-projects/${projectId}/pre-items`, method: 'get' })
      ),
    create: (cmd: {
      projectId: string;
      itemType: demo.PreItemType;
      source: string;
      conclusion: string;
      inspector: string;
      conclusionText: string;
    }) =>
      via(
        () => demo.preItemCreate(cmd),
        () => http<string>({ url: `${BASE}/audit-projects/pre-items/create`, method: 'post', data: cmd })
      ),
    complete: (id: string) =>
      via(
        () => demo.preItemComplete(id),
        () => http({ url: `${BASE}/audit-projects/pre-items/${id}/complete`, method: 'post' })
      ),
    update: (id: string, cmd: Parameters<typeof demo.preItemUpdate>[1]) =>
      via(
        () => demo.preItemUpdate(id, cmd),
        () => http({ url: `${BASE}/audit-projects/pre-items/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.preItemRemove(id),
        () => http({ url: `${BASE}/audit-projects/pre-items/${id}`, method: 'delete' })
      )
  },

  scheme: {
    versions: (projectId: string) =>
      via(
        () => demo.schemeVersions(projectId),
        () => http<SchemeVersion[]>({ url: `${BASE}/audit-projects/${projectId}/schemes`, method: 'get' })
      ),
    save: (cmd: {
      projectId: string;
      version: string;
      objective: string;
      scope: string;
      focus: string;
      schedule: string;
      staffing: string;
      note: string;
    }) =>
      via(
        () => demo.schemeSave(cmd),
        () => http<string>({ url: `${BASE}/audit-projects/schemes/save`, method: 'post', data: cmd })
      ),
    update: (
      id: string,
      cmd: { objective: string; scope: string; focus: string; schedule: string; staffing: string; note: string }
    ) =>
      via(
        () => demo.schemeUpdate(id, cmd),
        () => http({ url: `${BASE}/audit-projects/schemes/${id}/update`, method: 'post', data: cmd })
      ),
    submit: (id: string) =>
      via(
        () => demo.schemeSubmit(id),
        () => http({ url: `${BASE}/audit-projects/schemes/${id}/submit`, method: 'post' })
      ),
    approve: (id: string, opinion: string) =>
      via(
        () => demo.schemeApprove(id, opinion),
        () => http({ url: `${BASE}/audit-projects/schemes/${id}/approve`, method: 'post', data: { opinion } })
      ),
    reject: (id: string, opinion: string) =>
      via(
        () => demo.schemeReject(id, opinion),
        () => http({ url: `${BASE}/audit-projects/schemes/${id}/reject`, method: 'post', data: { opinion } })
      )
  },

  program: {
    list: (projectId: string, query?: { status?: string | null; keyword?: string }) =>
      via(
        () => demo.programList(projectId, query),
        () => http<Program[]>({ url: `${BASE}/audit-projects/${projectId}/programs`, method: 'get', params: query })
      ),
    create: (cmd: {
      projectId: string;
      name: string;
      objective: string;
      risk: string;
      type: demo.ProgramType;
      executor: string;
    }) =>
      via(
        () => demo.programCreate(cmd),
        () => http<string>({ url: `${BASE}/audit-projects/programs/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: { status: demo.ProgramStatus; conclusion: string; wpCount: number }) =>
      via(
        () => demo.programUpdate(id, cmd),
        () => http({ url: `${BASE}/audit-projects/programs/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.programRemove(id),
        () => http({ url: `${BASE}/audit-projects/programs/${id}`, method: 'delete' })
      )
  },

  task: {
    list: (projectId: string, query?: { owner?: string | null; status?: string | null; priority?: string | null }) =>
      via(
        () => demo.taskList(projectId, query),
        () => http<ProjectTask[]>({ url: `${BASE}/audit-projects/${projectId}/tasks`, method: 'get', params: query })
      ),
    create: (cmd: {
      projectId: string;
      name: string;
      owner: string;
      assistant: string;
      planDate: string;
      hours: number;
      priority: demo.TaskPriority;
    }) =>
      via(
        () => demo.taskCreate(cmd),
        () => http<string>({ url: `${BASE}/audit-projects/tasks/create`, method: 'post', data: cmd })
      ),
    update: (id: string, cmd: { progress: number; status: demo.TaskStatus; actualDate: string }) =>
      via(
        () => demo.taskUpdate(id, cmd),
        () => http({ url: `${BASE}/audit-projects/tasks/${id}/update`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.taskRemove(id),
        () => http({ url: `${BASE}/audit-projects/tasks/${id}`, method: 'delete' })
      )
  },

  milestone: {
    list: (projectId: string) =>
      via(
        () => demo.milestoneList(projectId),
        () => http<Milestone[]>({ url: `${BASE}/audit-projects/${projectId}/milestones`, method: 'get' })
      ),
    create: (cmd: { projectId: string; name: string; planDate: string; owner: string }) =>
      via(
        () => demo.milestoneCreate(cmd),
        () => http<string>({ url: `${BASE}/audit-projects/milestones/create`, method: 'post', data: cmd })
      ),
    advance: (id: string, cmd: { actualDate: string; status: demo.MilestoneStatus; alert: demo.MilestoneAlert }) =>
      via(
        () => demo.milestoneAdvance(id, cmd),
        () => http({ url: `${BASE}/audit-projects/milestones/${id}/advance`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.milestoneRemove(id),
        () => http({ url: `${BASE}/audit-projects/milestones/${id}`, method: 'delete' })
      )
  },

  sample: {
    list: (projectId: string) =>
      via(
        () => demo.sampleList(projectId),
        () => http<SampleRecord[]>({ url: `${BASE}/audit-projects/${projectId}/samples`, method: 'get' })
      ),
    create: (cmd: {
      projectId: string;
      population: string;
      popSize: number;
      popAmount: number;
      method: demo.SampleMethod;
      sampleSize: number;
      confidence: number;
      materiality: number;
      tolerable: number;
      programCode: string;
    }) =>
      via(
        () => demo.sampleCreate(cmd),
        () => http<string>({ url: `${BASE}/audit-projects/samples/create`, method: 'post', data: cmd })
      ),
    registerResult: (id: string, result: demo.SampleResult, note: string) =>
      via(
        () => demo.sampleRegisterResult(id, result, note),
        () => http({ url: `${BASE}/audit-projects/samples/${id}/result`, method: 'post', data: { result, note } })
      )
  }
};

export default projectApi;
