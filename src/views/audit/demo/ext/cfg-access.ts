/**
 * 20261225-chenweihua：W11 配置中心 · 权限与隔离演示内存库（reactive，模块级单例）。
 * 覆盖：角色与权限、角色用户授权、项目隔离策略、外部账号、访问日志摘要。
 * 演示态新增 / 编辑 / 启停 / 延期 / 移除实时改写本内存库，resetCfgAccessDemo() 复位；
 * 返回形状与契约一致（分页 { rows, total, pageNum, pageSize }）。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export interface PermissionAction {
  key: string;
  label: string;
  checked: boolean;
}

export interface PermissionModule {
  moduleKey: string;
  moduleName: string;
  actions: PermissionAction[];
}

export interface FieldPermission {
  field: string;
  label: string;
  readable: boolean;
  editable: boolean;
}

export interface Role {
  id: string;
  code: string;
  name: string;
  description: string;
  memberCount: number;
  status: 'ENABLE' | 'DISABLE';
  builtin: boolean;
  deptScope: string;
  createdAt: string;
  mutexWith: string[];
  modules: PermissionModule[];
  fields: FieldPermission[];
}

export interface RoleUser {
  id: string;
  roleId: string;
  userName: string;
  account: string;
  dept: string;
  status: 'ACTIVE' | 'REVOKED';
  joinedAt: string;
}

export interface ScopePolicy {
  id: string;
  code: string;
  name: string;
  ruleType: 'ORG' | 'PROJECT' | 'DATA';
  enabled: boolean;
  description: string;
  ownerName: string;
  updatedAt: string;
}

export interface ExternalAccount {
  id: string;
  account: string;
  unit: string;
  contact: string;
  source: string;
  expireAt: string;
  status: 'ACTIVE' | 'DISABLED' | 'EXPIRED';
  createdAt: string;
}

export interface AccessLog {
  id: string;
  account: string;
  action: string;
  ip: string;
  at: string;
  result: '成功' | '失败';
}

// ---------------- 内存状态 ----------------

export const cfgAccessState = reactive({
  roles: [] as Role[],
  roleUsers: [] as RoleUser[],
  policies: [] as ScopePolicy[],
  extAccounts: [] as ExternalAccount[],
  accessLogs: [] as AccessLog[]
});

const OVERVIEW_MODULE_NAME: Record<string, string> = {
  overview: '审计驾驶舱',
  risk: '风险管理',
  control: '控制管理',
  project: '审计项目',
  evidence: '证据底稿',
  report: '报告管理',
  config: '配置中心',
  system: '系统管理'
};

const ACTION_LABELS: Record<string, string[]> = {
  overview: ['查看驾驶舱', '导出报表'],
  risk: ['查看风险', '录入风险', '评估风险', '风险处置'],
  control: ['查看控制', '设计控制', '执行测试', '修订控制'],
  project: ['立项申请', '编制方案', '现场实施', '出具报告'],
  evidence: ['上传证据', '查看证据', '下载证据'],
  report: ['编制报告', '复核报告', '发布报告'],
  config: ['查看配置', '编辑配置', '权限授权'],
  system: ['参数设置', '日志审计', '租户管理']
};

function buildModules(moduleKeys: string[]): PermissionModule[] {
  return moduleKeys.map((mk, mi) => ({
    moduleKey: mk,
    moduleName: OVERVIEW_MODULE_NAME[mk] || mk,
    actions: (ACTION_LABELS[mk] || []).map((label, ai) => ({
      key: `${mk}:act-${ai}`,
      label,
      checked: mi === 0 || ai < Math.ceil((ACTION_LABELS[mk] || []).length / 2)
    }))
  }));
}

function resetFields(): FieldPermission[] {
  return [
    { field: 'budgets', label: '项目预算金额', readable: true, editable: false },
    { field: 'salary', label: '关联人员薪酬字段', readable: false, editable: false },
    { field: 'draft', label: '报告草稿正文', readable: true, editable: true },
    { field: 'contract', label: '合同与法务意见', readable: true, editable: false }
  ];
}

// ---------------- 播种 / 复位 ----------------

export function resetCfgAccessDemo(): void {
  cfgAccessState.roles = [
    {
      id: 'ROLE-AUDIT-ADMIN',
      code: 'AUDIT_ADMIN',
      name: '审计系统管理员',
      description: '内控审计子系统全部配置与权限授权，不含业务数据删除权限。',
      memberCount: 3,
      status: 'ENABLE',
      builtin: true,
      deptScope: '全集团',
      createdAt: '2026-01-08',
      mutexWith: ['ROLE-AUDIT-READONLY'],
      modules: buildModules(['overview', 'risk', 'control', 'project', 'evidence', 'report', 'config', 'system']),
      fields: resetFields()
    },
    {
      id: 'ROLE-AUDIT-LEAD',
      code: 'AUDIT_LEAD',
      name: '审计项目负责人',
      description: '牵头审计项目，负责方案编制、现场实施、底稿复核与报告出具。',
      memberCount: 6,
      status: 'ENABLE',
      builtin: false,
      deptScope: '审计部 / 风控部',
      createdAt: '2026-01-12',
      mutexWith: [],
      modules: buildModules(['overview', 'risk', 'control', 'project', 'evidence', 'report']),
      fields: resetFields()
    },
    {
      id: 'ROLE-AUDIT-STAFF',
      code: 'AUDIT_STAFF',
      name: '审计专员',
      description: '项目现场执行：证据采集、底稿编制、测试记录录入与自查。',
      memberCount: 12,
      status: 'ENABLE',
      builtin: false,
      deptScope: '审计部',
      createdAt: '2026-01-12',
      mutexWith: [],
      modules: buildModules(['overview', 'project', 'evidence', 'report']),
      fields: resetFields()
    },
    {
      id: 'ROLE-RISK-OWNER',
      code: 'RISK_OWNER',
      name: '风险业务 owner',
      description: '业务部门风险责任人，查看本部门风险清单并跟进整改措施。',
      memberCount: 18,
      status: 'ENABLE',
      builtin: false,
      deptScope: '各业务部门',
      createdAt: '2026-02-03',
      mutexWith: [],
      modules: buildModules(['overview', 'risk', 'control']),
      fields: resetFields()
    },
    {
      id: 'ROLE-COMPLIANCE',
      code: 'COMPLIANCE',
      name: '合规法务专员',
      description: '维护合规义务清单、法规变更跟踪与法律意见查阅。',
      memberCount: 5,
      status: 'ENABLE',
      builtin: false,
      deptScope: '法务合规部',
      createdAt: '2026-02-18',
      mutexWith: [],
      modules: buildModules(['overview', 'risk', 'report']),
      fields: resetFields()
    },
    {
      id: 'ROLE-EXTERNAL-AUDITOR',
      code: 'EXT_AUDITOR',
      name: '外部审计师',
      description: '外部会计师事务所临时授权，仅访问指定项目的证据与底稿。',
      memberCount: 4,
      status: 'ENABLE',
      builtin: false,
      deptScope: '外部单位',
      createdAt: '2026-03-05',
      mutexWith: ['ROLE-AUDIT-ADMIN'],
      modules: buildModules(['project', 'evidence']),
      fields: resetFields()
    },
    {
      id: 'ROLE-AUDIT-READONLY',
      code: 'AUDIT_READONLY',
      name: '只读查询岗',
      description: '仅查看驾驶舱与已发布报告，无任何录入、编辑与导出权限。',
      memberCount: 9,
      status: 'DISABLE',
      builtin: true,
      deptScope: '全集团',
      createdAt: '2026-03-20',
      mutexWith: ['ROLE-AUDIT-ADMIN'],
      modules: buildModules(['overview', 'report']),
      fields: resetFields()
    },
    {
      id: 'ROLE-INFO-SEC',
      code: 'INFO_SEC',
      name: '信息安全专员',
      description: '系统运行监控、访问日志审计与账号异常核查。',
      memberCount: 2,
      status: 'ENABLE',
      builtin: false,
      deptScope: '信息化部',
      createdAt: '2026-04-02',
      mutexWith: [],
      modules: buildModules(['system', 'overview']),
      fields: resetFields()
    }
  ];

  cfgAccessState.roleUsers = [
    {
      id: 'RU-001',
      roleId: 'ROLE-AUDIT-ADMIN',
      userName: '王建国',
      account: 'wangjg',
      dept: '信息化部',
      status: 'ACTIVE',
      joinedAt: '2026-01-08'
    },
    {
      id: 'RU-002',
      roleId: 'ROLE-AUDIT-ADMIN',
      userName: '李慧敏',
      account: 'lihm',
      dept: '审计部',
      status: 'ACTIVE',
      joinedAt: '2026-01-08'
    },
    {
      id: 'RU-003',
      roleId: 'ROLE-AUDIT-ADMIN',
      userName: '周雅琴',
      account: 'zhouyq',
      dept: '信息化部',
      status: 'ACTIVE',
      joinedAt: '2026-02-10'
    },
    {
      id: 'RU-004',
      roleId: 'ROLE-AUDIT-LEAD',
      userName: '张伟',
      account: 'zhangw',
      dept: '审计部',
      status: 'ACTIVE',
      joinedAt: '2026-01-12'
    },
    {
      id: 'RU-005',
      roleId: 'ROLE-AUDIT-LEAD',
      userName: '陈静',
      account: 'chenj',
      dept: '风控部',
      status: 'ACTIVE',
      joinedAt: '2026-01-15'
    },
    {
      id: 'RU-006',
      roleId: 'ROLE-AUDIT-LEAD',
      userName: '吴国强',
      account: 'wugq',
      dept: '审计部',
      status: 'ACTIVE',
      joinedAt: '2026-03-01'
    },
    {
      id: 'RU-007',
      roleId: 'ROLE-AUDIT-STAFF',
      userName: '刘志强',
      account: 'liuzq',
      dept: '审计部',
      status: 'ACTIVE',
      joinedAt: '2026-01-12'
    },
    {
      id: 'RU-008',
      roleId: 'ROLE-AUDIT-STAFF',
      userName: '赵雪梅',
      account: 'zhaoxm',
      dept: '审计部',
      status: 'ACTIVE',
      joinedAt: '2026-02-06'
    },
    {
      id: 'RU-009',
      roleId: 'ROLE-AUDIT-STAFF',
      userName: '孙浩然',
      account: 'sunhr',
      dept: '风控部',
      status: 'REVOKED',
      joinedAt: '2026-02-20'
    },
    {
      id: 'RU-010',
      roleId: 'ROLE-RISK-OWNER',
      userName: '郑晓峰',
      account: 'zhengxf',
      dept: '财务部',
      status: 'ACTIVE',
      joinedAt: '2026-02-03'
    },
    {
      id: 'RU-011',
      roleId: 'ROLE-RISK-OWNER',
      userName: '马丽',
      account: 'mal',
      dept: '供应链部',
      status: 'ACTIVE',
      joinedAt: '2026-02-09'
    },
    {
      id: 'RU-012',
      roleId: 'ROLE-COMPLIANCE',
      userName: '林芳',
      account: 'linf',
      dept: '法务合规部',
      status: 'ACTIVE',
      joinedAt: '2026-02-18'
    },
    {
      id: 'RU-013',
      roleId: 'ROLE-EXTERNAL-AUDITOR',
      userName: '外部·钱审计',
      account: 'ext-qian',
      dept: '中天会计师事务所',
      status: 'ACTIVE',
      joinedAt: '2026-03-05'
    },
    {
      id: 'RU-014',
      roleId: 'ROLE-EXTERNAL-AUDITOR',
      userName: '外部·孙审计',
      account: 'ext-sun',
      dept: '中天会计师事务所',
      status: 'ACTIVE',
      joinedAt: '2026-03-05'
    },
    {
      id: 'RU-015',
      roleId: 'ROLE-AUDIT-READONLY',
      userName: '许文斌',
      account: 'xuwb',
      dept: '综合管理部',
      status: 'ACTIVE',
      joinedAt: '2026-03-20'
    },
    {
      id: 'RU-016',
      roleId: 'ROLE-INFO-SEC',
      userName: '何静',
      account: 'hejing',
      dept: '信息化部',
      status: 'ACTIVE',
      joinedAt: '2026-04-02'
    }
  ];

  cfgAccessState.policies = [
    {
      id: 'POL-001',
      code: 'SCOPE-ORG',
      name: '组织层级数据隔离',
      ruleType: 'ORG',
      enabled: true,
      description: '二级单位只能查看本单位及下级组织的风险、控制与项目数据，集团总部不受限。',
      ownerName: '李慧敏',
      updatedAt: '2026-05-11 09:20'
    },
    {
      id: 'POL-002',
      code: 'SCOPE-PROJECT',
      name: '审计项目成员隔离',
      ruleType: 'PROJECT',
      enabled: true,
      description: '非项目成员不可访问项目方案、底稿、证据与报告；负责人可授权临时查阅。',
      ownerName: '张伟',
      updatedAt: '2026-05-18 14:05'
    },
    {
      id: 'POL-003',
      code: 'SCOPE-DATA-SENS',
      name: '敏感字段按角色脱敏',
      ruleType: 'DATA',
      enabled: true,
      description: '预算金额、薪酬、合同等敏感字段按角色字段级权限脱敏或隐藏。',
      ownerName: '何静',
      updatedAt: '2026-06-02 11:42'
    },
    {
      id: 'POL-004',
      code: 'SCOPE-CROSS',
      name: '跨板块数据访问审批',
      ruleType: 'DATA',
      enabled: false,
      description: '跨一级板块取数须走审批流，审批通过后由系统自动在有效期内放开访问。',
      ownerName: '王建国',
      updatedAt: '2026-04-27 16:30'
    },
    {
      id: 'POL-005',
      code: 'SCOPE-EXTERNAL',
      name: '外部账号有效期管控',
      ruleType: 'ORG',
      enabled: true,
      description: '外部单位账号到期自动停用，到期前 7 天提醒联系人办理延期。',
      ownerName: '林芳',
      updatedAt: '2026-06-10 10:18'
    }
  ];

  cfgAccessState.extAccounts = [
    {
      id: 'EXT-001',
      account: 'ext-qian',
      unit: '中天会计师事务所（特殊普通合伙）',
      contact: '钱审计 138****2210',
      source: '年度财务报表审计',
      expireAt: '2027-03-31',
      status: 'ACTIVE',
      createdAt: '2026-03-05'
    },
    {
      id: 'EXT-002',
      account: 'ext-sun',
      unit: '中天会计师事务所（特殊普通合伙）',
      contact: '孙审计 139****8845',
      source: '年度财务报表审计',
      expireAt: '2027-03-31',
      status: 'ACTIVE',
      createdAt: '2026-03-05'
    },
    {
      id: 'EXT-003',
      account: 'ext-hexun',
      unit: '和信风控咨询有限公司',
      contact: '咨询顾问 136****0932',
      source: '内控体系诊断专项',
      expireAt: '2026-12-31',
      status: 'ACTIVE',
      createdAt: '2026-06-12'
    },
    {
      id: 'EXT-004',
      account: 'ext-taiping',
      unit: '太平资产评估事务所',
      contact: '项目经理 137****5567',
      source: '资产减值评估专项',
      expireAt: '2026-11-30',
      status: 'EXPIRED',
      createdAt: '2026-04-18'
    },
    {
      id: 'EXT-005',
      account: 'ext-ruida',
      unit: '瑞达税务师事务所',
      contact: '税务师 135****3308',
      source: '税务合规复核',
      expireAt: '2027-01-31',
      status: 'ACTIVE',
      createdAt: '2026-05-22'
    },
    {
      id: 'EXT-006',
      account: 'ext-yuanhe',
      unit: '元和律师事务所',
      contact: '法律顾问 138****7719',
      source: '诉讼证据调阅',
      expireAt: '2026-10-15',
      status: 'DISABLED',
      createdAt: '2026-03-28'
    },
    {
      id: 'EXT-007',
      account: 'ext-guangda',
      unit: '光大资信评估有限公司',
      contact: '分析师 139****2046',
      source: '征信与资信比对',
      expireAt: '2027-06-30',
      status: 'ACTIVE',
      createdAt: '2026-07-01'
    },
    {
      id: 'EXT-008',
      account: 'ext-zhonglun',
      unit: '中伦律师事务所',
      contact: '合伙人 136****4490',
      source: '合规尽调支持',
      expireAt: '2026-12-20',
      status: 'DISABLED',
      createdAt: '2026-05-09'
    }
  ];

  cfgAccessState.accessLogs = [
    {
      id: 'LOG-001',
      account: 'wangjg',
      action: '导出审计驾驶舱报表',
      ip: '10.32.8.14',
      at: '2026-12-24 09:12:33',
      result: '成功'
    },
    {
      id: 'LOG-002',
      account: 'zhangw',
      action: '打开项目 PRJ-2026-07 底稿',
      ip: '10.32.10.66',
      at: '2026-12-24 09:48:02',
      result: '成功'
    },
    {
      id: 'LOG-003',
      account: 'ext-hexun',
      action: '下载证据 EVD-2026-18',
      ip: '公网出口 218.17.66.9',
      at: '2026-12-24 10:05:41',
      result: '成功'
    },
    {
      id: 'LOG-004',
      account: 'ext-taiping',
      action: '尝试登录（账号已停用）',
      ip: '公网出口 112.10.20.7',
      at: '2026-12-24 10:31:19',
      result: '失败'
    },
    {
      id: 'LOG-005',
      account: 'lihm',
      action: '修改角色 ROLE-AUDIT-LEAD 权限',
      ip: '10.32.8.21',
      at: '2026-12-24 11:26:55',
      result: '成功'
    },
    {
      id: 'LOG-006',
      account: 'sunhr',
      action: '上传底稿 WP-2026-09',
      ip: '10.32.10.40',
      at: '2026-12-24 13:14:08',
      result: '失败'
    },
    {
      id: 'LOG-007',
      account: 'hejing',
      action: '访问访问日志审计页',
      ip: '10.32.9.12',
      at: '2026-12-24 14:02:37',
      result: '成功'
    },
    {
      id: 'LOG-008',
      account: 'ext-ruida',
      action: '查看合规义务清单',
      ip: '公网出口 218.17.70.15',
      at: '2026-12-24 15:20:51',
      result: '成功'
    }
  ];
}

resetCfgAccessDemo();

// ---------------- 工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 角色 ----------------

export function roleList(): Role[] {
  return [...cfgAccessState.roles].sort((a, b) => a.code.localeCompare(b.code));
}

export function roleDetail(id: string): Role {
  const r = cfgAccessState.roles.find(x => x.id === id);
  if (!r) throw new Error('AUD-CFG-404 角色不存在');
  return JSON.parse(JSON.stringify(r)) as Role;
}

export function roleCreate(cmd: { name: string; code: string; description: string; deptScope: string }): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 角色名称不能为空');
  const code = (cmd.code || '').trim().toUpperCase();
  if (!code) throw new Error('AUD-CFG-400 角色编码不能为空');
  if (cfgAccessState.roles.some(x => x.code === code)) throw new Error('AUD-CFG-409 角色编码已存在');
  const id = `ROLE-${code}`;
  cfgAccessState.roles.push({
    id,
    code,
    name,
    description: cmd.description || '',
    memberCount: 0,
    status: 'ENABLE',
    builtin: false,
    deptScope: cmd.deptScope || '本部门',
    createdAt: '2026-12-25',
    mutexWith: [],
    modules: buildModules(['overview', 'project']),
    fields: resetFields()
  });
  return id;
}

export function roleUpdate(id: string, cmd: { name: string; description: string; deptScope: string }): void {
  const r = cfgAccessState.roles.find(x => x.id === id);
  if (!r) throw new Error('AUD-CFG-404 角色不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 角色名称不能为空');
  r.name = name;
  r.description = cmd.description || '';
  r.deptScope = cmd.deptScope || r.deptScope;
}

export function roleToggleStatus(id: string): void {
  const r = cfgAccessState.roles.find(x => x.id === id);
  if (!r) throw new Error('AUD-CFG-404 角色不存在');
  r.status = r.status === 'ENABLE' ? 'DISABLE' : 'ENABLE';
}

export function roleRemove(id: string): void {
  const r = cfgAccessState.roles.find(x => x.id === id);
  if (!r) throw new Error('AUD-CFG-404 角色不存在');
  if (r.builtin) throw new Error('AUD-CFG-409 内置角色不可删除');
  const used = cfgAccessState.roleUsers.some(u => u.roleId === id);
  if (used) throw new Error('AUD-CFG-409 角色下仍有授权用户，不能删除');
  cfgAccessState.roles = cfgAccessState.roles.filter(x => x.id !== id);
}

/** 保存角色权限勾选与字段级权限 */
export function roleSavePermission(id: string, modules: PermissionModule[], fields: FieldPermission[]): void {
  const r = cfgAccessState.roles.find(x => x.id === id);
  if (!r) throw new Error('AUD-CFG-404 角色不存在');
  r.modules = JSON.parse(JSON.stringify(modules)) as PermissionModule[];
  r.fields = JSON.parse(JSON.stringify(fields)) as FieldPermission[];
}

// ---------------- 角色用户 ----------------

export function roleUserPage(params: {
  roleId?: string;
  dept?: string;
  keyword?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<RoleUser> {
  const text = kw(params.keyword);
  const list = cfgAccessState.roleUsers.filter(u => {
    if (params.roleId && u.roleId !== params.roleId) return false;
    if (params.dept && u.dept !== params.dept) return false;
    if (params.status && u.status !== params.status) return false;
    if (text && !u.userName.toLowerCase().includes(text) && !u.account.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function roleUserDepts(): string[] {
  return [...new Set(cfgAccessState.roleUsers.map(u => u.dept))];
}

export function roleUserRevoke(userId: string): void {
  const u = cfgAccessState.roleUsers.find(x => x.id === userId);
  if (!u) throw new Error('AUD-CFG-404 授权记录不存在');
  if (u.status === 'REVOKED') throw new Error('AUD-CFG-409 该授权已撤销，请勿重复操作');
  u.status = 'REVOKED';
  const role = cfgAccessState.roles.find(r => r.id === u.roleId);
  if (role) role.memberCount = Math.max(0, role.memberCount - 1);
}

export function roleUserGrant(roleId: string, cmd: { userName: string; account: string; dept: string }): string {
  const role = cfgAccessState.roles.find(r => r.id === roleId);
  if (!role) throw new Error('AUD-CFG-404 角色不存在');
  const userName = cmd.userName.trim();
  const account = cmd.account.trim();
  const dept = cmd.dept.trim();
  if (!userName) throw new Error('AUD-CFG-400 请填写用户姓名');
  if (!/^[A-Za-z0-9._-]{2,32}$/.test(account)) throw new Error('AUD-CFG-400 账号需为 2-32 位字母/数字/._-');
  if (!dept) throw new Error('AUD-CFG-400 请填写所属部门');
  const dup = cfgAccessState.roleUsers.find(u => u.roleId === roleId && u.account === account && u.status === 'ACTIVE');
  if (dup) throw new Error('AUD-CFG-409 该账号已拥有此角色的有效授权');
  const id = `RU-${Date.now().toString(36).toUpperCase()}`;
  cfgAccessState.roleUsers.unshift({
    id,
    roleId,
    userName,
    account,
    dept,
    status: 'ACTIVE',
    joinedAt: dayjs().format('YYYY-MM-DD HH:mm')
  });
  role.memberCount += 1;
  return id;
}

// ---------------- 隔离策略 ----------------

export function policyList(): ScopePolicy[] {
  return [...cfgAccessState.policies];
}

export function policyToggle(id: string): void {
  const p = cfgAccessState.policies.find(x => x.id === id);
  if (!p) throw new Error('AUD-CFG-404 隔离策略不存在');
  p.enabled = !p.enabled;
  p.updatedAt = dayjs().format('YYYY-MM-DD HH:mm');
}

export function policyCreate(cmd: {
  name: string;
  code: string;
  ruleType: ScopePolicy['ruleType'];
  description: string;
  ownerName: string;
}): string {
  const name = cmd.name.trim();
  const code = cmd.code.trim().toUpperCase();
  if (!name) throw new Error('AUD-CFG-400 策略名称不能为空');
  if (!/^[A-Z][A-Z0-9_]{1,31}$/.test(code))
    throw new Error('AUD-CFG-400 策略编码需为大写字母开头，2-32 位大写字母/数字/下划线');
  if (cfgAccessState.policies.some(p => p.code === code)) throw new Error('AUD-CFG-409 策略编码已存在');
  const id = `POL-${Date.now().toString(36).toUpperCase()}`;
  cfgAccessState.policies.unshift({
    id,
    code,
    name,
    ruleType: cmd.ruleType,
    enabled: true,
    description: cmd.description.trim(),
    ownerName: cmd.ownerName.trim() || '内控管理员',
    updatedAt: dayjs().format('YYYY-MM-DD HH:mm')
  });
  return id;
}

export function policyUpdate(id: string, cmd: { name: string; description: string }): void {
  const p = cfgAccessState.policies.find(x => x.id === id);
  if (!p) throw new Error('AUD-CFG-404 隔离策略不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CFG-400 策略名称不能为空');
  p.name = name;
  p.description = cmd.description || '';
  p.updatedAt = dayjs().format('YYYY-MM-DD HH:mm');
}

export function policyRemove(id: string): void {
  const idx = cfgAccessState.policies.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 隔离策略不存在');
  cfgAccessState.policies.splice(idx, 1);
}

// ---------------- 外部账号 ----------------

export function extAccountPage(params: {
  status?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ExternalAccount> {
  const text = kw(params.keyword);
  const list = cfgAccessState.extAccounts.filter(a => {
    if (params.status && a.status !== params.status) return false;
    if (text && !a.account.toLowerCase().includes(text) && !a.unit.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function extAccountCreate(cmd: {
  account: string;
  unit: string;
  contact: string;
  source: string;
  expireAt: string;
}): string {
  const account = cmd.account.trim();
  const unit = cmd.unit.trim();
  if (!account) throw new Error('AUD-CFG-400 请填写外部账号');
  if (!unit) throw new Error('AUD-CFG-400 请填写所属单位');
  if (!cmd.expireAt) throw new Error('AUD-CFG-400 请选择到期日期');
  if (cfgAccessState.extAccounts.some(a => a.account === account)) throw new Error('AUD-CFG-409 该外部账号已存在');
  const id = `EXT-${Date.now().toString(36).toUpperCase()}`;
  cfgAccessState.extAccounts.unshift({
    id,
    account,
    unit,
    contact: cmd.contact.trim(),
    source: cmd.source.trim() || '外部协作',
    expireAt: cmd.expireAt,
    status: 'ACTIVE',
    createdAt: dayjs().format('YYYY-MM-DD')
  });
  return id;
}

export function extAccountToggle(id: string): void {
  const a = cfgAccessState.extAccounts.find(x => x.id === id);
  if (!a) throw new Error('AUD-CFG-404 外部账号不存在');
  if (a.status === 'EXPIRED') throw new Error('AUD-CFG-409 账号已过期，须先延期再启用');
  a.status = a.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
}

export function extAccountRemove(id: string): void {
  const idx = cfgAccessState.extAccounts.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CFG-404 外部账号不存在');
  cfgAccessState.extAccounts.splice(idx, 1);
}

export function extAccountExtend(id: string, months: number): void {
  const a = cfgAccessState.extAccounts.find(x => x.id === id);
  if (!a) throw new Error('AUD-CFG-404 外部账号不存在');
  const m = Math.max(1, Number(months) || 12);
  const base = a.expireAt;
  const d = new Date(`${base}T00:00:00`);
  d.setMonth(d.getMonth() + m);
  a.expireAt = d.toISOString().slice(0, 10);
  a.status = 'ACTIVE';
}

// ---------------- 访问日志 ----------------

export function accessLogList(limit = 8): AccessLog[] {
  return cfgAccessState.accessLogs.slice(0, limit);
}
