/**
 * 20261225-chenweihua：内控审计 W1 后半（流程 / 制度 / 授权矩阵 / SoD）演示内存库（reactive）。
 * 数据源：./data/process-sod.json（与后端种子迁移同源同 id）；演示态新增 / 修订 / 状态变更 / 扫描 / 复核 / 豁免实时改写本内存库，
 * 刷新页面或 resetProcessSodDemo() 复位。返回形状与契约 data 一致（分页 {rows,total,pageNum,pageSize}；R 包装由 http 解包，演示函数直接返回 data）。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type {
  AuthorityItem,
  AuthorityItemCmd,
  AuthorityMatrix,
  AuthorityMatrixCmd,
  AuthorityMatrixDetail,
  AuthorityMatrixPage,
  AuthorityQuery,
  ChainView,
  ConflictDetail,
  ConflictHandleCmd,
  ConflictPage,
  ConflictQuery,
  ConflictWaiveCmd,
  NarrativeSaveCmd,
  OrgProcess,
  PolicyCmd,
  PolicyDetail,
  PolicyDoc,
  PolicyPage,
  PolicyQuery,
  ProcessBrief,
  ProcessCmd,
  ProcessDetail,
  ProcessNarrative,
  ProcessPage,
  ProcessQuery,
  ProcessStatus,
  ScanLogPage,
  ScanResult,
  SodConflict,
  SodPair,
  SodRule,
  SodRuleCmd,
  SodRuleDetail,
  SodRulePage,
  SodRuleQuery,
  SodScanLog
} from '../types/process-sod';
import raw from './data/process-sod.json';

interface PolicyProcessLink {
  id: string;
  policyId: string;
  processId: string;
  processCode: string;
  processName: string;
  sort: number;
}

interface SeedGrant {
  id: string;
  userId: string;
  userName: string;
  roleCode: string;
  roleName: string;
  privilegeCode: string | null;
  privilegeName: string | null;
}

interface SeedShape {
  processes: OrgProcess[];
  narratives: ProcessNarrative[];
  policies: PolicyDoc[];
  policyProcess: PolicyProcessLink[];
  authorityMatrices: AuthorityMatrix[];
  authorityItems: AuthorityItem[];
  sodRules: SodRule[];
  sodRolePairs: SodPair[];
  sodDemoGrants: SeedGrant[];
  sodConflicts: SodConflict[];
  sodScanLogs: SodScanLog[];
}

const SRC = raw as unknown as SeedShape;

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 2000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export const state = reactive({
  processes: [] as OrgProcess[],
  narratives: [] as ProcessNarrative[],
  policies: [] as PolicyDoc[],
  policyProcess: [] as PolicyProcessLink[],
  matrices: [] as AuthorityMatrix[],
  items: [] as AuthorityItem[],
  rules: [] as SodRule[],
  pairs: [] as SodPair[],
  grants: [] as SeedGrant[],
  conflicts: [] as SodConflict[],
  logs: [] as SodScanLog[]
});

// ---------------- 播种 / 复位 ----------------

export function resetProcessSodDemo(): void {
  state.processes = clone(SRC.processes);
  state.narratives = clone(SRC.narratives);
  state.policies = clone(SRC.policies);
  state.policyProcess = clone(SRC.policyProcess);
  state.matrices = clone(SRC.authorityMatrices);
  state.items = clone(SRC.authorityItems);
  state.rules = clone(SRC.sodRules);
  state.pairs = clone(SRC.sodRolePairs);
  state.grants = clone(SRC.sodDemoGrants);
  state.conflicts = clone(SRC.sodConflicts);
  state.logs = clone(SRC.sodScanLogs);
}

resetProcessSodDemo();

// ---------------- 通用工具 ----------------

function paginate<T>(
  list: T[],
  pageNum = 1,
  pageSize = 20
): { rows: T[]; total: number; pageNum: number; pageSize: number } {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function splitNames(text?: string | null): string[] {
  return (text || '')
    .split(';')
    .map(s => s.trim())
    .filter(Boolean);
}

function splitIds(text?: string | null): string[] {
  return (text || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
}

// ---------------- 流程 ----------------

export function processPage(q: ProcessQuery): ProcessPage {
  const text = kw(q.keyword);
  const list = state.processes.filter(p => {
    if (q.businessLine && p.businessLine !== q.businessLine) return false;
    if (q.status && p.status !== q.status) return false;
    if (q.ownerName && !kw(p.ownerName).includes(kw(q.ownerName))) return false;
    if (text) {
      const hit = [p.code, p.name, p.ownerName, p.involvedSystems].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function processOptions(): OrgProcess[] {
  return state.processes.map(p => ({
    id: p.id,
    code: p.code,
    name: p.name,
    businessLine: p.businessLine,
    ownerName: p.ownerName
  })) as OrgProcess[];
}

export function processDetail(id: string): ProcessDetail {
  const process = state.processes.find(p => p.id === id);
  const narratives = state.narratives.filter(n => n.processId === id).sort((a, b) => a.seq - b.seq);
  const policyIds = state.policyProcess.filter(l => l.processId === id).map(l => l.policyId);
  const policies = state.policies
    .filter(p => policyIds.includes(p.id))
    .map(p => ({ id: p.id, code: p.code, name: p.name }));
  return {
    process: process
      ? { id: process.id, code: process.code, name: process.name, status: process.status }
      : { id, code: '', name: '', status: 'DRAFT' },
    narratives,
    policies
  };
}

export function processNarratives(id: string): ProcessNarrative[] {
  return state.narratives.filter(n => n.processId === id).sort((a, b) => a.seq - b.seq);
}

export function saveNarratives(id: string, cmd: NarrativeSaveCmd): ProcessNarrative[] {
  const next: ProcessNarrative[] = cmd.narratives.map((n, idx) => ({
    id: n.id || uid('nar'),
    processId: id,
    seq: n.seq || idx + 1,
    narrative: n.narrative,
    riskPoints: n.riskPoints ?? null,
    controlPoints: n.controlPoints ?? null,
    riskIds: n.riskIds ?? null,
    controlIds: n.controlIds ?? null,
    riskNames: null,
    controlNames: null
  }));
  state.narratives = state.narratives.filter(n => n.processId !== id).concat(next);
  return next;
}

export function processChain(id: string): ChainView {
  const process = state.processes.find(p => p.id === id);
  const narratives = state.narratives.filter(n => n.processId === id).sort((a, b) => a.seq - b.seq);
  return {
    process: { id, name: process?.name || '' },
    narratives: narratives.map(n => {
      const riskIds = splitIds(n.riskIds);
      const riskNames = splitNames(n.riskNames);
      const controlIds = splitIds(n.controlIds);
      const controlNames = splitNames(n.controlNames);
      return {
        narrative: { id: n.id, seq: n.seq, riskIds: n.riskIds, controlIds: n.controlIds },
        risks: riskIds.map((rid, i) => ({ id: rid, name: riskNames[i] || rid })),
        controls: controlIds.map((cid, i) => ({ id: cid, name: controlNames[i] || cid }))
      };
    })
  };
}

export function processPolicyList(id: string): ProcessBrief[] {
  const ids = state.policyProcess.filter(l => l.processId === id).map(l => l.policyId);
  return state.policies.filter(p => ids.includes(p.id)).map(p => ({ id: p.id, code: p.code, name: p.name }));
}

export function createProcess(cmd: ProcessCmd): OrgProcess {
  const p: OrgProcess = {
    id: uid('proc'),
    orgId: 'org-hq',
    orgName: '集团总部',
    code: cmd.code,
    name: cmd.name,
    businessLine: cmd.businessLine,
    flowChartFile: cmd.flowChartFile ?? null,
    flowChartUrl: cmd.flowChartUrl ?? null,
    keyNodes: cmd.keyNodes ?? null,
    inputDesc: cmd.inputDesc ?? null,
    outputDesc: cmd.outputDesc ?? null,
    involvedSystems: cmd.involvedSystems ?? null,
    ownerId: cmd.ownerId ?? null,
    ownerName: cmd.ownerName ?? null,
    versionNo: 1,
    status: cmd.status as ProcessStatus,
    remark: cmd.remark ?? null,
    createdAt: now(),
    updatedAt: now(),
    version: 1
  };
  state.processes.unshift(p);
  return p;
}

export function updateProcess(id: string, cmd: ProcessCmd): void {
  const idx = state.processes.findIndex(p => p.id === id);
  if (idx < 0) throw new Error('流程不存在');
  state.processes[idx] = {
    ...state.processes[idx],
    code: cmd.code,
    name: cmd.name,
    businessLine: cmd.businessLine,
    flowChartFile: cmd.flowChartFile ?? null,
    flowChartUrl: cmd.flowChartUrl ?? null,
    keyNodes: cmd.keyNodes ?? null,
    inputDesc: cmd.inputDesc ?? null,
    outputDesc: cmd.outputDesc ?? null,
    involvedSystems: cmd.involvedSystems ?? null,
    ownerId: cmd.ownerId ?? null,
    ownerName: cmd.ownerName ?? null,
    status: cmd.status as ProcessStatus,
    remark: cmd.remark ?? null,
    updatedAt: now()
  };
}

export function changeProcessStatus(id: string, status: string, reason?: string): void {
  const idx = state.processes.findIndex(p => p.id === id);
  if (idx < 0) throw new Error('流程不存在');
  state.processes[idx] = {
    ...state.processes[idx],
    status: status as ProcessStatus,
    remark: reason || state.processes[idx].remark,
    updatedAt: now()
  };
}

export function deleteProcess(id: string): void {
  state.processes = state.processes.filter(p => p.id !== id);
  state.narratives = state.narratives.filter(n => n.processId !== id);
}

// ---------------- 制度 ----------------

export function policyPage(q: PolicyQuery): PolicyPage {
  const text = kw(q.keyword);
  const list = state.policies.filter(p => {
    if (q.category && p.category !== q.category) return false;
    if (q.status && p.status !== q.status) return false;
    if (q.ownerName && !kw(p.ownerName).includes(kw(q.ownerName))) return false;
    if (text) {
      const hit = [p.code, p.name, p.ownerName].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function policyExpiring(days = 30): PolicyDoc[] {
  const today = dayjs().startOf('day');
  const windowEnd = today.add(days, 'day');
  return state.policies.filter(p => {
    if (p.status === 'EXPIRED') return true;
    if (p.status !== 'EFFECTIVE' || !p.expireDate) return false;
    const exp = dayjs(p.expireDate);
    return !exp.isBefore(today) && !exp.isAfter(windowEnd);
  });
}

export function policyDetail(id: string): PolicyDetail {
  const policy = state.policies.find(p => p.id === id);
  const links = state.policyProcess.filter(l => l.policyId === id);
  const processes: ProcessBrief[] = links.map(l => ({ id: l.processId, code: l.processCode, name: l.processName }));
  return {
    policy: policy
      ? { id: policy.id, code: policy.code, name: policy.name, status: policy.status }
      : { id, code: '', name: '', status: 'DRAFT' },
    processes
  };
}

export function policyProcessList(id: string): ProcessBrief[] {
  const links = state.policyProcess.filter(l => l.policyId === id);
  return links.map(l => ({ id: l.processId, code: l.processCode, name: l.processName }));
}

export function createPolicy(cmd: PolicyCmd): PolicyDoc {
  const p: PolicyDoc = {
    id: uid('pol'),
    orgId: 'org-hq',
    orgName: '集团总部',
    code: cmd.code,
    name: cmd.name,
    category: cmd.category,
    versionNo: cmd.versionNo,
    versionLabel: cmd.versionLabel,
    status: cmd.status,
    effectiveDate: cmd.effectiveDate ?? null,
    abolishDate: cmd.abolishDate ?? null,
    expireDate: cmd.expireDate ?? null,
    clauses: cmd.clauses ?? null,
    ownerId: cmd.ownerId ?? null,
    ownerName: cmd.ownerName ?? null,
    remark: cmd.remark ?? null,
    version: 1
  };
  state.policies.unshift(p);
  syncPolicyProcessLinks(p.id, cmd.processIds || []);
  return p;
}

export function updatePolicy(id: string, cmd: PolicyCmd): void {
  const idx = state.policies.findIndex(p => p.id === id);
  if (idx < 0) throw new Error('制度不存在');
  state.policies[idx] = {
    ...state.policies[idx],
    code: cmd.code,
    name: cmd.name,
    category: cmd.category,
    versionNo: cmd.versionNo,
    versionLabel: cmd.versionLabel,
    status: cmd.status,
    effectiveDate: cmd.effectiveDate ?? null,
    abolishDate: cmd.abolishDate ?? null,
    expireDate: cmd.expireDate ?? null,
    clauses: cmd.clauses ?? null,
    ownerId: cmd.ownerId ?? null,
    ownerName: cmd.ownerName ?? null,
    remark: cmd.remark ?? null
  };
  syncPolicyProcessLinks(id, cmd.processIds || []);
}

function syncPolicyProcessLinks(policyId: string, processIds: string[]): void {
  state.policyProcess = state.policyProcess.filter(l => l.policyId !== policyId);
  processIds.forEach((pid, i) => {
    const proc = state.processes.find(p => p.id === pid);
    state.policyProcess.push({
      id: uid('pp'),
      policyId,
      processId: pid,
      processCode: proc?.code || '',
      processName: proc?.name || '',
      sort: i + 1
    });
  });
}

export function changePolicyStatus(id: string, status: string): void {
  const idx = state.policies.findIndex(p => p.id === id);
  if (idx < 0) throw new Error('制度不存在');
  state.policies[idx] = { ...state.policies[idx], status };
}

export function deletePolicy(id: string): void {
  state.policies = state.policies.filter(p => p.id !== id);
  state.policyProcess = state.policyProcess.filter(l => l.policyId !== id);
}

// ---------------- 授权矩阵 ----------------

export function matrixPage(q: AuthorityQuery): AuthorityMatrixPage {
  const text = kw(q.keyword);
  const list = state.matrices.filter(m => {
    if (q.status && m.status !== q.status) return false;
    if (text) {
      const hit = [m.code, m.name, m.ownerName].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function matrixDetail(id: string): AuthorityMatrixDetail {
  const matrix = state.matrices.find(m => m.id === id);
  const items = state.items.filter(i => i.matrixId === id).sort((a, b) => a.sort - b.sort);
  return {
    matrix: matrix ?? ({ id, code: '', name: '', versionNo: 1, status: 'DRAFT' } as AuthorityMatrix),
    items
  };
}

export function matrixItems(id: string): AuthorityItem[] {
  return state.items.filter(i => i.matrixId === id).sort((a, b) => a.sort - b.sort);
}

export function createMatrix(cmd: AuthorityMatrixCmd): AuthorityMatrix {
  const m: AuthorityMatrix = {
    id: uid('am'),
    orgId: 'org-hq',
    orgName: '集团总部',
    code: cmd.code,
    name: cmd.name,
    versionNo: cmd.versionNo,
    effectiveDate: cmd.effectiveDate ?? null,
    approvalLevel: cmd.approvalLevel ?? null,
    status: cmd.status,
    ownerId: cmd.ownerId ?? null,
    ownerName: cmd.ownerName ?? null,
    remark: cmd.remark ?? null
  };
  state.matrices.unshift(m);
  return m;
}

export function updateMatrix(id: string, cmd: AuthorityMatrixCmd): void {
  const idx = state.matrices.findIndex(m => m.id === id);
  if (idx < 0) throw new Error('授权矩阵不存在');
  state.matrices[idx] = {
    ...state.matrices[idx],
    code: cmd.code,
    name: cmd.name,
    versionNo: cmd.versionNo,
    effectiveDate: cmd.effectiveDate ?? null,
    approvalLevel: cmd.approvalLevel ?? null,
    status: cmd.status,
    ownerId: cmd.ownerId ?? null,
    ownerName: cmd.ownerName ?? null,
    remark: cmd.remark ?? null
  };
}

export function deleteMatrix(id: string): void {
  state.matrices = state.matrices.filter(m => m.id !== id);
  state.items = state.items.filter(i => i.matrixId !== id);
}

export function saveItem(matrixId: string, cmd: AuthorityItemCmd): AuthorityItem {
  if (cmd.id) {
    const idx = state.items.findIndex(i => i.id === cmd.id);
    if (idx >= 0) {
      state.items[idx] = { ...state.items[idx], ...cmd, id: state.items[idx].id, matrixId };
      return state.items[idx];
    }
  }
  const item: AuthorityItem = {
    id: uid('ami'),
    matrixId,
    itemName: cmd.itemName,
    amountMin: cmd.amountMin,
    amountMax: cmd.amountMax,
    orgLevel: cmd.orgLevel,
    approvalPost: cmd.approvalPost,
    countersign: cmd.countersign,
    countersignPost: cmd.countersignPost ?? null,
    approvalDays: cmd.approvalDays,
    sort: cmd.sort,
    remark: cmd.remark ?? null
  };
  state.items.push(item);
  return item;
}

export function removeItem(itemId: string): void {
  state.items = state.items.filter(i => i.id !== itemId);
}

export function resolveAuthority(amount?: number | null, orgLevel?: string | null): AuthorityItem[] {
  return state.items.filter(i => {
    if (orgLevel && i.orgLevel !== orgLevel) return false;
    if (amount === null || amount === undefined) return true;
    if (i.amountMin !== null && amount < Number(i.amountMin)) return false;
    if (i.amountMax !== null && amount > Number(i.amountMax)) return false;
    return true;
  });
}

// ---------------- SoD 规则 ----------------

export function rulePage(q: SodRuleQuery): SodRulePage {
  const text = kw(q.keyword);
  const list = state.rules.filter(r => {
    if (q.status && r.status !== q.status) return false;
    if (q.riskLevel && r.riskLevel !== q.riskLevel) return false;
    if (text) {
      const hit = [r.code, r.name, r.description].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function ruleDetail(id: string): SodRuleDetail {
  const rule = state.rules.find(r => r.id === id);
  const pairs = state.pairs.filter(p => p.ruleId === id).sort((a, b) => a.sort - b.sort);
  return {
    rule:
      rule ??
      ({
        id,
        code: '',
        name: '',
        ruleType: 'ROLE_GROUP',
        riskLevel: 'MEDIUM',
        allowWaive: 1,
        status: 'ENABLE'
      } as SodRule),
    pairs
  };
}

export function createRule(cmd: SodRuleCmd): SodRule {
  const rule: SodRule = {
    id: uid('sod-rule'),
    code: cmd.code,
    name: cmd.name,
    ruleType: cmd.ruleType,
    description: cmd.description ?? null,
    riskLevel: cmd.riskLevel,
    allowWaive: cmd.allowWaive,
    status: cmd.status
  };
  state.rules.unshift(rule);
  state.pairs = state.pairs.filter(p => p.ruleId !== rule.id);
  cmd.pairs.forEach((p, i) => {
    state.pairs.push({
      id: uid('pair'),
      ruleId: rule.id,
      pairType: p.pairType,
      roleA: p.roleA ?? null,
      roleB: p.roleB ?? null,
      privA: p.privA ?? null,
      privB: p.privB ?? null,
      description: p.description ?? null,
      sort: p.sort || i + 1
    });
  });
  return rule;
}

export function updateRule(id: string, cmd: SodRuleCmd): void {
  const idx = state.rules.findIndex(r => r.id === id);
  if (idx < 0) throw new Error('SoD 规则不存在');
  state.rules[idx] = {
    ...state.rules[idx],
    code: cmd.code,
    name: cmd.name,
    ruleType: cmd.ruleType,
    description: cmd.description ?? null,
    riskLevel: cmd.riskLevel,
    allowWaive: cmd.allowWaive,
    status: cmd.status
  };
  state.pairs = state.pairs.filter(p => p.ruleId !== id);
  cmd.pairs.forEach((p, i) => {
    state.pairs.push({
      id: uid('pair'),
      ruleId: id,
      pairType: p.pairType,
      roleA: p.roleA ?? null,
      roleB: p.roleB ?? null,
      privA: p.privA ?? null,
      privB: p.privB ?? null,
      description: p.description ?? null,
      sort: p.sort || i + 1
    });
  });
}

export function deleteRule(id: string): void {
  state.rules = state.rules.filter(r => r.id !== id);
  state.pairs = state.pairs.filter(p => p.ruleId !== id);
}

// ---------------- SoD 扫描 / 冲突 ----------------

function conflictKey(c: SodConflict): string {
  return `${c.userId}::${c.ruleId}::${c.roleA}::${c.roleB}`;
}

export function runScan(): ScanResult {
  const enabled = state.rules.filter(r => r.status === 'ENABLE');
  const existing = new Set(state.conflicts.map(conflictKey));
  const userRoles = new Map<string, Set<string>>();
  const userPrivs = new Map<string, Set<string>>();
  const userName = new Map<string, string>();
  state.grants.forEach(g => {
    if (!userRoles.has(g.userId)) {
      userRoles.set(g.userId, new Set());
      userPrivs.set(g.userId, new Set());
    }
    if (g.roleName) userRoles.get(g.userId)!.add(g.roleName);
    if (g.privilegeName) userPrivs.get(g.userId)!.add(g.privilegeName);
    userName.set(g.userId, g.userName);
  });

  const fresh: SodConflict[] = [];
  enabled.forEach(rule => {
    state.pairs
      .filter(p => p.ruleId === rule.id)
      .forEach(pair => {
        userRoles.forEach((roles, uid2) => {
          const privs = userPrivs.get(uid2)!;
          const hit =
            pair.pairType === 'PRIV'
              ? pair.privA && privs.has(pair.privA) && pair.privB && privs.has(pair.privB)
              : pair.roleA && roles.has(pair.roleA) && pair.roleB && roles.has(pair.roleB);
          if (!hit) return;
          const candidate: SodConflict = {
            id: uid('sod-cf'),
            ruleId: rule.id,
            ruleCode: rule.code,
            ruleName: rule.name,
            scanLogId: null,
            userId: uid2,
            userName: userName.get(uid2) || uid2,
            roleA: pair.roleA || pair.privA || '',
            roleB: pair.roleB || pair.privB || '',
            conflictDesc: pair.description || rule.description || '',
            riskLevel: rule.riskLevel,
            status: 'OPEN',
            source: 'SCAN',
            handleMeasure: null,
            handler: null,
            handledAt: null,
            waiveReason: null,
            waiveApprover: null,
            waiveDeadline: null,
            waivedAt: null,
            remark: '扫描识别，待整改评估'
          };
          if (existing.has(conflictKey(candidate))) return;
          existing.add(conflictKey(candidate));
          fresh.push(candidate);
        });
      });
  });

  state.conflicts = state.conflicts.concat(fresh);
  const log: SodScanLog = {
    id: uid('scan-log'),
    scanType: 'MANUAL',
    totalGrants: state.grants.length,
    scannedRoles: new Set(state.grants.map(g => g.roleCode)).size,
    conflictCount: state.conflicts.length,
    newConflictCount: fresh.length,
    status: 'SUCCESS',
    operator: 'demo',
    remark: `演示扫描：新增 ${fresh.length} 条兼任冲突。`,
    snapshotJson: JSON.stringify({
      rules: state.rules.length,
      pairs: state.pairs.length,
      grants: state.grants.length,
      conflicts: state.conflicts.length,
      new: fresh.length
    }),
    startedAt: now(),
    finishedAt: now()
  };
  state.logs.unshift(log);
  fresh.forEach(c => {
    c.scanLogId = log.id;
  });
  return { conflictCount: state.conflicts.length, newConflictCount: fresh.length, log };
}

export function scanLogPage(q: { pageNum: number; pageSize: number }): ScanLogPage {
  return paginate(state.logs, q.pageNum, q.pageSize);
}

export function conflictPage(q: ConflictQuery): ConflictPage {
  const text = kw(q.keyword);
  const list = state.conflicts.filter(c => {
    if (q.status && c.status !== q.status) return false;
    if (q.riskLevel && c.riskLevel !== q.riskLevel) return false;
    if (q.ruleId && c.ruleId !== q.ruleId) return false;
    if (text) {
      const hit = [c.userName, c.ruleName, c.roleA, c.roleB, c.conflictDesc].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, q.pageNum, q.pageSize);
}

export function conflictDetail(id: string): ConflictDetail {
  const conflict = state.conflicts.find(c => c.id === id);
  const rule = state.rules.find(r => r.id === conflict?.ruleId);
  return {
    conflict: conflict ?? ({ id, status: 'OPEN', riskLevel: 'MEDIUM', source: 'MANUAL' } as SodConflict),
    rule: rule
      ? { id: rule.id, code: rule.code, name: rule.name, allowWaive: rule.allowWaive }
      : { id: '', code: '', name: '', allowWaive: 1 }
  };
}

export function handleConflict(id: string, cmd: ConflictHandleCmd): void {
  const idx = state.conflicts.findIndex(c => c.id === id);
  if (idx < 0) throw new Error('冲突记录不存在');
  if (cmd.handleMeasure.trim().length === 0) throw new Error('处理措施为空');
  state.conflicts[idx] = {
    ...state.conflicts[idx],
    status: 'RESOLVED',
    handleMeasure: cmd.handleMeasure,
    handler: cmd.handler,
    handledAt: now()
  };
}

export function waiveConflict(id: string, cmd: ConflictWaiveCmd): void {
  const idx = state.conflicts.findIndex(c => c.id === id);
  if (idx < 0) throw new Error('冲突记录不存在');
  const rule = state.rules.find(r => r.id === state.conflicts[idx].ruleId);
  if (rule && Number(rule.allowWaive) !== 1) throw new Error('该规则不允许豁免');
  if (!cmd.waiveApprover.trim()) throw new Error('审批人必填');
  if (!cmd.waiveDeadline) throw new Error('豁免到期日必填');
  if (dayjs(cmd.waiveDeadline).isBefore(dayjs().startOf('day'))) throw new Error('豁免期限须晚于当前日期');
  state.conflicts[idx] = {
    ...state.conflicts[idx],
    status: 'WAIVED',
    waiveReason: cmd.waiveReason,
    waiveApprover: cmd.waiveApprover,
    waiveDeadline: cmd.waiveDeadline,
    waivedAt: now()
  };
}

export function exportConflicts(q: ConflictQuery): SodConflict[] {
  const text = kw(q.keyword);
  return state.conflicts.filter(c => {
    if (q.status && c.status !== q.status) return false;
    if (q.riskLevel && c.riskLevel !== q.riskLevel) return false;
    if (q.ruleId && c.ruleId !== q.ruleId) return false;
    if (text) {
      const hit = [c.userName, c.ruleName, c.roleA, c.roleB, c.conflictDesc].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
}
