/**
 * 类型六份配置的结构化编辑模型（20261127-chenweihua）
 * 编辑器只操作本模型，保存时才序列化为 configJson —— 不裸编辑 JSON 文本。
 * 后端 PmConfigs.parse 要求 workflow/roles 非空，序列化时按 itemTypes 补齐工作流。
 */
import type { InjectionKey } from 'vue';
import type { PmConfig } from '@/types/api/pm';

export interface EditItemType {
  rowId: string;
  key: string;
  name: string;
  maxLevel: number | null;
}
export interface EditStatus {
  rowId: string;
  key: string;
  name: string;
  category: string;
  sort: number | null;
}
export interface EditTransition {
  rowId: string;
  from: string;
  to: string;
  roles: string[];
  required: string[];
}
export interface EditWorkflow {
  statuses: EditStatus[];
  transitions: EditTransition[];
}
export interface EditStringRow {
  rowId: string;
  value: string;
}
export interface EditStage {
  rowId: string;
  name: string;
  checklist: EditStringRow[];
  deliverables: EditStringRow[];
}
export interface EditRole {
  rowId: string;
  code: string;
  name: string;
  perms: string[];
}
export interface EditField {
  rowId: string;
  key: string;
  name: string;
  type: string;
  required: boolean;
  options: string[];
  itemType: string | null;
}
export interface EditModel {
  itemTypes: EditItemType[];
  workflow: Record<string, EditWorkflow>;
  stages: EditStage[];
  views: { defaultView: string; available: string[] };
  roles: EditRole[];
  numbering: { typeCode: string };
  fields: EditField[];
  riskThresholds: { red: number | null; yellow: number | null };
  wip: Record<string, number | null>;
}

/** ConfigEditor provide 整份模型，六个 Tab inject 后直接改嵌套字段，避免逐层 emit */
export const configModelKey: InjectionKey<EditModel> = Symbol('pm-config-model');

let seq = 0;
export function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq.toString(36)}-${Date.now().toString(36)}`;
}

export const CATEGORY_OPTIONS = [
  { label: '未开始', value: 'todo' },
  { label: '进行中', value: 'doing' },
  { label: '已完成', value: 'done' },
  { label: '已关闭', value: 'closed' }
];
export const VIEW_OPTIONS = [
  { label: '列表', value: 'list' },
  { label: '看板', value: 'kanban' },
  { label: '甘特图', value: 'gantt' },
  { label: '日历', value: 'calendar' }
];
export const FIELD_TYPE_OPTIONS = [
  { label: '文本', value: 'text' },
  { label: '数字', value: 'number' },
  { label: '日期', value: 'date' },
  { label: '单选', value: 'select' },
  { label: '多选', value: 'multi-select' },
  { label: '用户', value: 'user' }
];
/** 权限点口径与后端种子数据 / 接口设计文档一致 */
export const PERM_OPTIONS = [
  { label: '浏览', value: 'view' },
  { label: '编辑项目', value: 'project:edit' },
  { label: '删除项目', value: 'project:remove' },
  { label: '管理成员', value: 'member:manage' },
  { label: '创建任务', value: 'task:create' },
  { label: '编辑任务', value: 'task:edit' },
  { label: '删除任务', value: 'task:delete' },
  { label: '状态流转', value: 'task:transition' },
  { label: '指派任务', value: 'task:assign' },
  { label: '排期任务', value: 'task:schedule' },
  { label: '记工时', value: 'worklog:add' },
  { label: '审批工时', value: 'worklog:approve' },
  { label: '编辑他人工时', value: 'worklog:editOthers' },
  { label: '管理迭代', value: 'iteration:manage' },
  { label: '管理基线', value: 'baseline:manage' },
  { label: '决议变更', value: 'change:decide' },
  { label: '管理预算', value: 'budget:manage' },
  { label: '管理文档', value: 'doc:manage' },
  { label: '查看文档', value: 'doc:view' },
  { label: '管理自动化规则', value: 'rule:manage' },
  { label: '管理里程碑', value: 'milestone:manage' },
  { label: '阶段关口评审', value: 'stage:gate' },
  { label: '编辑干系人', value: 'stakeholder:edit' },
  { label: '管理回收站', value: 'recycle:manage' },
  { label: '发表评论', value: 'comment:add' },
  { label: '上传附件', value: 'attachment:add' },
  { label: '创建风险', value: 'risk:create' },
  { label: '创建问题', value: 'issue:create' },
  { label: '导入数据', value: 'io:import' },
  { label: '导出数据', value: 'io:export' }
];
export const BUILTIN_ROLE_CODES = ['owner', 'admin', 'member', 'guest'];
const ADMIN_PERMS = [
  'view',
  'project:edit',
  'member:manage',
  'task:create',
  'task:edit',
  'task:delete',
  'task:transition',
  'task:assign',
  'task:schedule',
  'worklog:add',
  'worklog:approve',
  'worklog:editOthers',
  'iteration:manage',
  'baseline:manage',
  'change:decide',
  'budget:manage',
  'doc:manage',
  'rule:manage',
  'milestone:manage',
  'stage:gate',
  'stakeholder:edit',
  'recycle:manage'
];
const MEMBER_PERMS = [
  'view',
  'task:create',
  'task:edit',
  'task:transition',
  'worklog:add',
  'comment:add',
  'attachment:add',
  'doc:view',
  'risk:create',
  'issue:create'
];

export function isBuiltinRole(code: string): boolean {
  return BUILTIN_ROLE_CODES.includes(code);
}

export function defaultWorkflow(): EditWorkflow {
  const statuses: EditStatus[] = [
    { rowId: uid('st'), key: 'todo', name: '待处理', category: 'todo', sort: 1 },
    { rowId: uid('st'), key: 'doing', name: '进行中', category: 'doing', sort: 2 },
    { rowId: uid('st'), key: 'done', name: '已完成', category: 'done', sort: 3 },
    { rowId: uid('st'), key: 'closed', name: '已关闭', category: 'closed', sort: 4 }
  ];
  const mk = (from: string, to: string, roles: string[]): EditTransition => ({
    rowId: uid('tr'),
    from,
    to,
    roles,
    required: []
  });
  const all = ['owner', 'admin', 'member'];
  const mgr = ['owner', 'admin'];
  return {
    statuses,
    transitions: [
      mk('todo', 'doing', all),
      mk('doing', 'done', all),
      mk('todo', 'closed', mgr),
      mk('done', 'closed', mgr),
      mk('closed', 'doing', mgr)
    ]
  };
}

export function defaultRoles(): EditRole[] {
  return [
    { rowId: uid('ro'), code: 'owner', name: '负责人', perms: ['*'] },
    { rowId: uid('ro'), code: 'admin', name: '管理员', perms: [...ADMIN_PERMS] },
    { rowId: uid('ro'), code: 'member', name: '成员', perms: [...MEMBER_PERMS] },
    { rowId: uid('ro'), code: 'guest', name: '只读访客', perms: ['view'] }
  ];
}

export function defaultModel(typeCode: string): EditModel {
  return {
    itemTypes: [{ rowId: uid('it'), key: 'task', name: '任务', maxLevel: 5 }],
    workflow: { task: defaultWorkflow() },
    stages: [{ rowId: uid('sg'), name: '启动', checklist: [], deliverables: [] }],
    views: { defaultView: 'list', available: VIEW_OPTIONS.map(v => v.value) },
    roles: defaultRoles(),
    numbering: { typeCode },
    fields: [],
    riskThresholds: { red: 15, yellow: 8 },
    wip: {}
  };
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** 解析 workflow 段（从 parseModel 拆出，行为不变） */
function parseWorkflow(raw: Partial<PmConfig>): Record<string, EditWorkflow> {
  const workflow: Record<string, EditWorkflow> = {};
  for (const [key, wf] of Object.entries(raw.workflow ?? {})) {
    workflow[key] = {
      statuses: (wf.statuses ?? []).map(s => ({
        rowId: uid('st'),
        key: str(s.key),
        name: str(s.name),
        category: str(s.category),
        sort: num(s.sort)
      })),
      transitions: (wf.transitions ?? []).map(t => ({
        rowId: uid('tr'),
        from: str(t.from),
        to: str(t.to),
        roles: strArr(t.roles),
        required: strArr(t.required)
      }))
    };
  }
  return workflow;
}

/** 解析 configJson；种子数据 views 曾用 default 键，这里兼容读入、统一按 defaultView 写出 */
export function parseModel(json: string): EditModel {
  const raw = JSON.parse(json) as Partial<PmConfig>;
  const itemTypes = (raw.itemTypes ?? []).map(t => ({
    rowId: uid('it'),
    key: str(t.key),
    name: str(t.name),
    maxLevel: num(t.maxLevel)
  }));
  const workflow = parseWorkflow(raw);
  const rawViews = raw.views as { defaultView?: string; default?: string; available?: string[] } | undefined;
  const available = strArr(rawViews?.available);
  const roles = (raw.roles ?? []).map(r => ({
    rowId: uid('ro'),
    code: str(r.code),
    name: str(r.name),
    perms: strArr(r.perms)
  }));
  const wip: Record<string, number | null> = {};
  for (const [key, v] of Object.entries(raw.wip ?? {})) wip[key] = num(v);
  return {
    itemTypes,
    workflow,
    stages: (raw.stages ?? []).map(s => ({
      rowId: uid('sg'),
      name: str(s.name),
      checklist: strArr(s.checklist).map(v => ({ rowId: uid('ck'), value: v })),
      deliverables: strArr(s.deliverables).map(v => ({ rowId: uid('dl'), value: v }))
    })),
    views: {
      defaultView: str(rawViews?.defaultView) || str(rawViews?.default) || 'list',
      available: available.length ? available : VIEW_OPTIONS.map(v => v.value)
    },
    roles: roles.length ? roles : defaultRoles(),
    numbering: { typeCode: str(raw.numbering?.typeCode) },
    fields: (raw.fields ?? []).map(f => ({
      rowId: uid('fd'),
      key: str(f.key),
      name: str(f.name),
      type: str(f.type) || 'text',
      required: Boolean(f.required),
      options: strArr(f.options),
      itemType: f.itemType ? str(f.itemType) : null
    })),
    riskThresholds: { red: num(raw.riskThresholds?.red), yellow: num(raw.riskThresholds?.yellow) },
    wip
  };
}

export function serializeModel(m: EditModel): PmConfig {
  const workflow: NonNullable<PmConfig['workflow']> = {};
  for (const t of m.itemTypes) {
    const wf = m.workflow[t.key] ?? defaultWorkflow();
    workflow[t.key] = {
      statuses: wf.statuses.map(s => ({ key: s.key, name: s.name, category: s.category, sort: s.sort ?? undefined })),
      transitions: wf.transitions.map(t2 => ({ from: t2.from, to: t2.to, roles: t2.roles, required: t2.required }))
    };
  }
  const available = m.views.available.length ? m.views.available : ['list'];
  const wip: Record<string, number> = {};
  for (const [key, v] of Object.entries(m.wip)) {
    if (v !== null) wip[key] = v;
  }
  return {
    itemTypes: m.itemTypes.map(t => ({ key: t.key, name: t.name, maxLevel: t.maxLevel ?? undefined })),
    workflow,
    stages: m.stages.map(s => ({
      name: s.name,
      checklist: s.checklist.map(r => r.value.trim()).filter(Boolean),
      deliverables: s.deliverables.map(r => r.value.trim()).filter(Boolean)
    })),
    views: {
      defaultView: available.includes(m.views.defaultView) ? m.views.defaultView : available[0],
      available
    },
    roles: m.roles.map(r => ({ code: r.code, name: r.name, perms: r.perms })),
    numbering: { typeCode: m.numbering.typeCode },
    fields: m.fields.map(f => ({
      key: f.key,
      name: f.name,
      type: f.type,
      required: f.required,
      options: f.options,
      itemType: f.itemType ?? undefined
    })),
    riskThresholds: { red: m.riskThresholds.red ?? undefined, yellow: m.riskThresholds.yellow ?? undefined },
    wip
  };
}

export function defaultConfigJson(typeCode: string): string {
  return JSON.stringify(serializeModel(defaultModel(typeCode)));
}
