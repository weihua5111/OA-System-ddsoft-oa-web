/**
 * 20261225-chenweihua：W26 标准库演示内存库（reactive）。
 * 数据源：./data/std.json（与后端种子 INIT-15 同源同 id）；演示态新增 / 编辑 / 移动 / 启停 /
 * 删除 / 发布 / 纳入风险库都会实时改写本内存库，resetStdDemo() 复位。
 * 口径对齐后端 StdLibraryService：同级重名、成环、超 4 级、有子节点 / 被引用不可删等校验在此复述。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type {
  BatchSyncResult,
  BizDomainCmd,
  BizDomainNode,
  BizDomainTreeQuery,
  PublishResult,
  RiskMapCmd,
  RiskMapNode,
  RiskMapStatus,
  RiskMapTreeQuery,
  StdHandbook,
  StdHandbookItem,
  StdHandbookItemCmd,
  StdHandbookItemDetail,
  StdHandbookStatus,
  SyncRiskResult
} from '../types/std';
import type { PageData } from '../types';
import seed from './data/std.json';

interface SeedShape {
  bizDomains: Array<Record<string, unknown>>;
  handbooks: Array<Record<string, unknown>>;
  handbookItems: Array<Record<string, unknown>>;
  riskMapNodes: Array<Record<string, unknown>>;
}

const SRC = seed as unknown as SeedShape;

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

export const stdState = reactive({
  bizDomains: [] as BizDomainNode[],
  handbooks: [] as StdHandbook[],
  handbookItems: [] as StdHandbookItem[],
  riskMapNodes: [] as RiskMapNode[]
});

// ---------------- 播种 / 复位 ----------------

export function resetStdDemo(): void {
  // 20261226：种子 JSON 类型为 Record<string, unknown>[]，clone 改为 unknown 入参 + 显式目标类型（仍为深拷贝）
  const clone = <T>(v: unknown): T => JSON.parse(JSON.stringify(v)) as T;
  stdState.bizDomains = clone<BizDomainNode[]>(SRC.bizDomains);
  stdState.handbooks = clone<StdHandbook[]>(SRC.handbooks);
  stdState.handbookItems = clone<StdHandbookItem[]>(SRC.handbookItems);
  stdState.riskMapNodes = clone<RiskMapNode[]>(SRC.riskMapNodes);
  // 演示种子缺省值补齐，避免页面误显空态 / 枚举 undefined
  stdState.bizDomains.forEach(n => {
    n.itemCount ||= 0;
    n.handbookCount ||= 0;
    n.status ||= 'ENABLE';
  });
  stdState.riskMapNodes.forEach(n => {
    n.status ||= 'ACTIVE';
    n.riskId ??= null;
  });
}

resetStdDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function descendantsOf(id: string, list: Array<{ id: string; parentId: string }>): Set<string> {
  const ids = new Set<string>([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of list) {
      if (!ids.has(n.id) && ids.has(n.parentId)) {
        ids.add(n.id);
        changed = true;
      }
    }
  }
  return ids;
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 业务领域树 ----------------

function recountBizDomains(): void {
  const subtree = new Map<string, Set<string>>();
  stdState.bizDomains.forEach(n => subtree.set(n.id, descendantsOf(n.id, stdState.bizDomains)));
  stdState.bizDomains.forEach(n => {
    const ids = subtree.get(n.id)!;
    const items = stdState.handbookItems.filter(i => ids.has(i.bizNodeId));
    n.itemCount = items.length;
    n.handbookCount = new Set(items.map(i => i.handbookId)).size;
  });
}

function assembleBizTree(query?: BizDomainTreeQuery): BizDomainNode[] {
  const text = kw(query?.keyword);
  const level = query?.level ? Number(query.level) : undefined;
  let list = stdState.bizDomains.filter(n => {
    if (query?.parentId && n.parentId !== query.parentId) return false;
    if (level && n.level !== level) return false;
    if (query?.status && n.status !== query.status) return false;
    if (text && !n.name.toLowerCase().includes(text) && !n.code.toLowerCase().includes(text)) return false;
    return true;
  });
  // 关键词命中时保留祖先链，避免命中节点失去层级上下文
  if (text) {
    const hit = new Set(list.map(n => n.id));
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of stdState.bizDomains) {
        if (hit.has(n.parentId) && !hit.has(n.id)) {
          hit.add(n.id);
          changed = true;
        }
      }
    }
    list = stdState.bizDomains.filter(n => hit.has(n.id));
  }
  const nodes = new Map<string, BizDomainNode>();
  list.forEach(n => nodes.set(n.id, { ...n, children: [] }));
  const roots: BizDomainNode[] = [];
  nodes.forEach(n => {
    if (n.parentId === '0' || !nodes.has(n.parentId)) roots.push(n);
    else nodes.get(n.parentId)?.children.push(n);
  });
  const sortRec = (arr: BizDomainNode[]): void => {
    arr.sort((a, b) => (a.sort || 0) - (b.sort || 0));
    arr.forEach(c => sortRec(c.children));
  };
  sortRec(roots);
  return roots;
}

function findBiz(id: string): BizDomainNode | undefined {
  return stdState.bizDomains.find(n => n.id === id);
}

export function bizDomainTree(query?: BizDomainTreeQuery): BizDomainNode[] {
  recountBizDomains();
  return assembleBizTree(query);
}

export function bizDomainItem(id: string): BizDomainNode {
  const n = findBiz(id);
  if (!n) throw new Error('AUD-STD-404 业务领域节点不存在');
  recountBizDomains();
  return { ...n, children: [] };
}

function recomputeBizMeta(node: BizDomainNode, map: Map<string, BizDomainNode>): void {
  const parent = node.parentId === '0' ? undefined : map.get(node.parentId);
  node.path = parent ? `${parent.path}/${node.id}` : `/${node.id}`;
  node.level = parent ? parent.level + 1 : 1;
}

export function bizDomainCreate(cmd: BizDomainCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-STD-400 领域名称不能为空');
  const parentId = cmd.parentId || '0';
  const parent = parentId === '0' ? undefined : findBiz(parentId);
  if (parentId !== '0' && !parent) throw new Error('AUD-STD-404 上级领域不存在');
  if (parent && parent.level >= 4) throw new Error('AUD-STD-422 业务领域层级最多 4 级');
  if (stdState.bizDomains.some(n => n.parentId === parentId && n.name === name)) {
    throw new Error('AUD-STD-409 同一上级下已存在同名领域');
  }
  const code = cmd.code?.trim() || `BD-${String(stdState.bizDomains.length + 1).padStart(2, '0')}`;
  if (stdState.bizDomains.some(n => n.code === code)) throw new Error('AUD-STD-409 领域编码重复');
  const id = uid('biz');
  const node: BizDomainNode = {
    id,
    code,
    name,
    parentId,
    path: '',
    level: parent ? parent.level + 1 : 1,
    sort: cmd.sort ?? stdState.bizDomains.filter(n => n.parentId === parentId).length + 1,
    status: 'ENABLE',
    remark: cmd.remark || null,
    domainOwnerId: cmd.domainOwnerId ?? null,
    domainOwnerName: cmd.domainOwnerName ?? null,
    itemCount: 0,
    handbookCount: 0,
    children: []
  };
  recomputeBizMeta(node, new Map(stdState.bizDomains.map(n => [n.id, n])));
  stdState.bizDomains.push(node);
  return id;
}

export function bizDomainUpdate(id: string, cmd: BizDomainCmd): void {
  const n = findBiz(id);
  if (!n) throw new Error('AUD-STD-404 业务领域节点不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-STD-400 领域名称不能为空');
  if (stdState.bizDomains.some(x => x.id !== id && x.parentId === n.parentId && x.name === name)) {
    throw new Error('AUD-STD-409 同一上级下已存在同名领域');
  }
  n.name = name;
  if (cmd.sort !== undefined && cmd.sort !== null) n.sort = Number(cmd.sort);
  if (cmd.remark !== undefined) n.remark = cmd.remark;
  if (cmd.domainOwnerName !== undefined) n.domainOwnerName = cmd.domainOwnerName;
}

export function bizDomainMove(id: string, parentId: string): void {
  const n = findBiz(id);
  if (!n) throw new Error('AUD-STD-404 业务领域节点不存在');
  const target = parentId || '0';
  if (id === target || descendantsOf(id, stdState.bizDomains).has(target)) {
    throw new Error('AUD-STD-409 不能移动到自身或子孙领域之下');
  }
  const parent = target === '0' ? undefined : findBiz(target);
  if (target !== '0' && !parent) throw new Error('AUD-STD-404 上级领域不存在');
  n.parentId = target;
  const map = new Map(stdState.bizDomains.map(x => [x.id, x]));
  // 先按 parentId 链重算被移动子树的 path / level
  const subtree = [...descendantsOf(id, stdState.bizDomains)];
  const ordered: BizDomainNode[] = [];
  const visit = (x: BizDomainNode): void => {
    if (ordered.includes(x)) return;
    if (x.parentId !== '0' && map.has(x.parentId)) visit(map.get(x.parentId)!);
    ordered.push(x);
  };
  subtree.forEach(sid => {
    const node = map.get(sid);
    if (node) visit(node);
  });
  ordered.forEach(x => recomputeBizMeta(x, map));
  if (parent && n.level > 4) throw new Error('AUD-STD-422 移动后子树超过 4 级');
}

export function bizDomainStatus(id: string, status: string): void {
  const n = findBiz(id);
  if (!n) throw new Error('AUD-STD-404 业务领域节点不存在');
  if (status !== 'ENABLE' && status !== 'DISABLE') throw new Error('AUD-STD-400 状态取值非法');
  n.status = status;
}

export function bizDomainRemove(id: string): void {
  const n = findBiz(id);
  if (!n) throw new Error('AUD-STD-404 业务领域节点不存在');
  if (stdState.bizDomains.some(x => x.parentId === id)) throw new Error('AUD-STD-409 存在子领域，不能删除');
  if (stdState.handbookItems.some(i => i.bizNodeId === id)) throw new Error('AUD-STD-409 节点下挂有手册条目，不能删除');
  stdState.bizDomains = stdState.bizDomains.filter(x => x.id !== id);
}

// ---------------- 内控手册版本与条目 ----------------

function findHandbook(id: string): StdHandbook | undefined {
  return stdState.handbooks.find(h => h.id === id);
}

export function handbookVersions(): StdHandbook[] {
  return [...stdState.handbooks].sort((a, b) => b.year - a.year || b.versionNo - a.versionNo);
}

export function handbookPage(params: {
  year?: number;
  versionNo?: number;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<StdHandbook> {
  const list = stdState.handbooks.filter(h => {
    if (params.year && Number(h.year) !== Number(params.year)) return false;
    if (params.versionNo && Number(h.versionNo) !== Number(params.versionNo)) return false;
    if (params.status && h.status !== params.status) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function handbookItemPage(params: {
  handbookId?: string;
  bizNodeId?: string;
  includeChildren?: boolean;
  keyword?: string;
  status?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<StdHandbookItem> {
  const text = kw(params.keyword);
  let scope = stdState.handbookItems.filter(i => {
    if (params.handbookId && i.handbookId !== params.handbookId) return false;
    if (params.status && i.status !== params.status) return false;
    if (params.bizNodeId) {
      const include = params.includeChildren !== false;
      const ids = include ? descendantsOf(params.bizNodeId, stdState.bizDomains) : new Set([params.bizNodeId]);
      if (!ids.has(i.bizNodeId)) return false;
    }
    if (text) {
      const hit = [i.bizItemName, i.policyRuleText, i.icGuidelineText, i.complianceText, i.riskCategoryText].some(v =>
        kw(v).includes(text)
      );
      if (!hit) return false;
    }
    return true;
  });
  scope = [...scope].sort(
    (a, b) => (a.sort || 0) - (b.sort || 0) || String(a.serialNo).localeCompare(String(b.serialNo))
  );
  return paginate(scope, params.pageNum, params.pageSize);
}

export function handbookItemDetail(id: string): StdHandbookItemDetail {
  const item = stdState.handbookItems.find(i => i.id === id);
  if (!item) throw new Error('AUD-STD-404 手册条目不存在');
  return { ...item, rels: [] };
}

export function handbookCreate(cmd: { year: number; versionNo?: number; title: string; remark?: string }): string {
  if (!cmd.year) throw new Error('AUD-STD-400 手册年度不能为空');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-STD-400 手册名称不能为空');
  const id = uid('hb');
  const year = Number(cmd.year);
  const maxVer = stdState.handbooks
    .filter(h => Number(h.year) === year)
    .reduce((m, h) => Math.max(m, Number(h.versionNo)), 0);
  stdState.handbooks.push({
    id,
    year,
    versionNo: Number(cmd.versionNo) || maxVer + 1,
    title,
    status: 'DRAFT',
    publishedAt: null,
    signoffJson: null,
    snapshotHash: null,
    remark: cmd.remark || null
  });
  return id;
}

function resolveHandbookForItem(handbookId?: string): StdHandbook | undefined {
  if (!handbookId) return undefined;
  const h = findHandbook(handbookId);
  if (!h) throw new Error('AUD-STD-404 手册版本不存在');
  if (h.status === 'PUBLISHED') throw new Error('AUD-STD-409 已发布手册不可新增条目');
  return h;
}

function resolveItemBizNode(bizNodeId: string): BizDomainNode {
  if (!bizNodeId) throw new Error('AUD-STD-400 业务领域节点不能为空');
  const node = findBiz(bizNodeId);
  if (!node) throw new Error('AUD-STD-404 业务领域节点不存在');
  return node;
}

export function handbookItemCreate(cmd: StdHandbookItemCmd): string {
  const handbook = resolveHandbookForItem(cmd.handbookId);
  const node = resolveItemBizNode(cmd.bizNodeId);
  const name = (cmd.bizItemName || '').trim();
  if (!name) throw new Error('AUD-STD-400 业务事项名称不能为空');
  const id = uid('hbi');
  const seqNo = String(stdState.handbookItems.length + 1);
  const item: StdHandbookItem = {
    id,
    handbookId: handbook?.id || '',
    serialNo: seqNo,
    bizNodeId: node.id,
    bizNodeName: node.name,
    bizPath: node.path
      .split('/')
      .filter(Boolean)
      .map(x => stdState.bizDomains.find(b => b.id === x)?.name || x)
      .join(' / '),
    level1Biz: cmd.level1Biz || '',
    level2Biz: cmd.level2Biz || '',
    bizItemName: name,
    policyRuleText: cmd.policyRuleText || '',
    icGuidelineText: cmd.icGuidelineText || '',
    complianceText: cmd.complianceText || '',
    riskCategoryText: cmd.riskCategoryText || '',
    hiddenPartText: cmd.hiddenPartText || '',
    requirementText: cmd.requirementText || '',
    keyControlFlag: Number(cmd.keyControlFlag) ? 1 : 0,
    sourceType: 'STD_HANDBOOK',
    status: 'DRAFT',
    snapshotHash: null,
    sort: stdState.handbookItems.length + 1
  };
  stdState.handbookItems.push(item);
  return id;
}

export function handbookItemUpdate(id: string, cmd: StdHandbookItemCmd): void {
  const item = stdState.handbookItems.find(i => i.id === id);
  if (!item) throw new Error('AUD-STD-404 手册条目不存在');
  if (item.status === 'PUBLISHED') throw new Error('AUD-STD-409 已发布条目不可修改');
  const name = (cmd.bizItemName || '').trim();
  if (!name) throw new Error('AUD-STD-400 业务事项名称不能为空');
  const node = cmd.bizNodeId ? findBiz(cmd.bizNodeId) : undefined;
  if (cmd.bizNodeId && !node) throw new Error('AUD-STD-404 业务领域节点不存在');
  item.bizNodeId = node?.id || item.bizNodeId;
  item.bizNodeName = node?.name || item.bizNodeName;
  item.level1Biz = cmd.level1Biz;
  item.level2Biz = cmd.level2Biz;
  item.bizItemName = name;
  item.policyRuleText = cmd.policyRuleText || '';
  item.icGuidelineText = cmd.icGuidelineText || '';
  item.complianceText = cmd.complianceText || '';
  item.riskCategoryText = cmd.riskCategoryText || '';
  item.hiddenPartText = cmd.hiddenPartText || '';
  item.requirementText = cmd.requirementText || '';
  item.keyControlFlag = Number(cmd.keyControlFlag) ? 1 : 0;
}

export function handbookItemStatus(id: string, status: StdHandbookStatus): void {
  const item = stdState.handbookItems.find(i => i.id === id);
  if (!item) throw new Error('AUD-STD-404 手册条目不存在');
  if (status === 'PUBLISHED') throw new Error('AUD-STD-409 条目须走手册发布流程，不可直接置为已发布');
  if (item.status === 'PUBLISHED') throw new Error('AUD-STD-409 已发布条目不可修改状态');
  if (!['DRAFT', 'REVIEWING', 'OBSOLETE'].includes(status)) throw new Error('AUD-STD-400 状态取值非法');
  item.status = status;
}

export function handbookItemRemove(id: string): void {
  const item = stdState.handbookItems.find(i => i.id === id);
  if (!item) throw new Error('AUD-STD-404 手册条目不存在');
  if (item.status === 'PUBLISHED') throw new Error('AUD-STD-409 已发布条目不可删除，请先废止');
  stdState.handbookItems = stdState.handbookItems.filter(i => i.id !== id);
}

export function handbookPublish(handbookId: string): PublishResult {
  const handbook = findHandbook(handbookId);
  if (!handbook) throw new Error('AUD-STD-404 手册版本不存在');
  const items = stdState.handbookItems.filter(i => i.handbookId === handbookId);
  const missing: PublishResult['missing'] = [];
  for (const item of items) {
    const reasons: string[] = [];
    if (!kw(item.requirementText)) reasons.push('内控合规要求');
    if (!kw(item.riskCategoryText)) reasons.push('对应风险分类');
    if (reasons.length) {
      missing.push({ serialNo: item.serialNo, bizItemName: item.bizItemName, reasons });
    }
  }
  if (missing.length) {
    return {
      handbookId,
      published: false,
      totalItems: items.length,
      missingCount: missing.length,
      snapshotHash: null,
      missing: missing.slice(0, 50)
    };
  }
  const ts = now();
  const hash = `pub-${uid('hash')}`;
  handbook.status = 'PUBLISHED';
  handbook.publishedAt = ts;
  handbook.snapshotHash = hash;
  items.forEach(i => {
    i.status = 'PUBLISHED';
    i.snapshotHash = hash;
  });
  return { handbookId, published: true, totalItems: items.length, missingCount: 0, snapshotHash: hash, missing: [] };
}

// ---------------- 四级风险地图 ----------------

function findRisk(id: string): RiskMapNode | undefined {
  return stdState.riskMapNodes.find(n => n.id === id);
}

function assembleRiskTree(query?: RiskMapTreeQuery): RiskMapNode[] {
  const text = kw(query?.keyword);
  let list = stdState.riskMapNodes.filter(n => {
    if (query?.sourceType && n.sourceType !== query.sourceType) return false;
    if (query?.status && n.status !== query.status) return false;
    if (query?.bizNodeId && n.bizNodeId !== query.bizNodeId) return false;
    if (query?.level && n.level !== Number(query.level)) return false;
    if (text && !n.name.toLowerCase().includes(text) && !n.code.toLowerCase().includes(text)) return false;
    return true;
  });
  if (text) {
    const hit = new Set(list.map(n => n.id));
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of stdState.riskMapNodes) {
        if (hit.has(n.parentId) && !hit.has(n.id)) {
          hit.add(n.id);
          changed = true;
        }
      }
    }
    list = stdState.riskMapNodes.filter(n => hit.has(n.id));
  }
  const nodes = new Map<string, RiskMapNode>();
  list.forEach(n => nodes.set(n.id, { ...n, children: [] }));
  const roots: RiskMapNode[] = [];
  nodes.forEach(n => {
    if (n.parentId === '0' || !nodes.has(n.parentId)) roots.push(n);
    else nodes.get(n.parentId)?.children.push(n);
  });
  const sortRec = (arr: RiskMapNode[]): void => {
    arr.sort((a, b) => (a.sort || 0) - (b.sort || 0));
    arr.forEach(c => sortRec(c.children));
  };
  sortRec(roots);
  return roots;
}

export function riskMapTree(query?: RiskMapTreeQuery): RiskMapNode[] {
  return assembleRiskTree(query);
}

export function riskMapNode(id: string): RiskMapNode {
  const n = findRisk(id);
  if (!n) throw new Error('AUD-STD-404 风险地图节点不存在');
  return { ...n, children: [] };
}

function recomputeRiskMeta(node: RiskMapNode, map: Map<string, RiskMapNode>): void {
  const parent = node.parentId === '0' ? undefined : map.get(node.parentId);
  node.path = parent ? `${parent.path}/${node.id}` : `/${node.id}`;
  node.level = parent ? parent.level + 1 : 1;
}

export function riskMapCreate(cmd: RiskMapCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-STD-400 风险名称不能为空');
  const parentId = cmd.parentId || '0';
  const parent = parentId === '0' ? undefined : findRisk(parentId);
  if (parentId !== '0' && !parent) throw new Error('AUD-STD-404 上级风险节点不存在');
  if (parent && parent.level >= 4) throw new Error('AUD-STD-422 风险地图层级最多 4 级');
  if (stdState.riskMapNodes.some(n => n.parentId === parentId && n.name === name)) {
    throw new Error('AUD-STD-409 同一上级下已存在同名风险');
  }
  const code = cmd.code?.trim() || `RM-${String(stdState.riskMapNodes.length + 1).padStart(2, '0')}`;
  if (stdState.riskMapNodes.some(n => n.code === code)) throw new Error('AUD-STD-409 风险编码重复');
  const id = uid('rm');
  const node: RiskMapNode = {
    id,
    code,
    name,
    parentId,
    path: '',
    level: parent ? parent.level + 1 : 1,
    sourceType: (cmd.sourceType || 'OTHER') as RiskMapNode['sourceType'],
    sourceRaw: cmd.sourceRaw || null,
    bizNodeId: cmd.bizNodeId || null,
    description: cmd.description || null,
    riskId: null,
    status: 'DRAFT',
    sort: cmd.sort ?? stdState.riskMapNodes.filter(n => n.parentId === parentId).length + 1,
    remark: cmd.remark || null,
    children: []
  };
  recomputeRiskMeta(node, new Map(stdState.riskMapNodes.map(n => [n.id, n])));
  stdState.riskMapNodes.push(node);
  return id;
}

export function riskMapUpdate(id: string, cmd: RiskMapCmd): void {
  const n = findRisk(id);
  if (!n) throw new Error('AUD-STD-404 风险地图节点不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-STD-400 风险名称不能为空');
  if (stdState.riskMapNodes.some(x => x.id !== id && x.parentId === n.parentId && x.name === name)) {
    throw new Error('AUD-STD-409 同一上级下已存在同名风险');
  }
  n.name = name;
  if (cmd.sourceType) n.sourceType = cmd.sourceType;
  if (cmd.sourceRaw !== undefined) n.sourceRaw = cmd.sourceRaw;
  if (cmd.bizNodeId !== undefined) n.bizNodeId = cmd.bizNodeId || null;
  if (cmd.description !== undefined) n.description = cmd.description;
  if (cmd.remark !== undefined) n.remark = cmd.remark;
  if (cmd.sort !== undefined && cmd.sort !== null) n.sort = Number(cmd.sort);
}

export function riskMapMove(id: string, parentId: string): void {
  const n = findRisk(id);
  if (!n) throw new Error('AUD-STD-404 风险地图节点不存在');
  const target = parentId || '0';
  if (id === target || descendantsOf(id, stdState.riskMapNodes).has(target)) {
    throw new Error('AUD-STD-409 不能移动到自身或子孙风险之下');
  }
  const parent = target === '0' ? undefined : findRisk(target);
  if (target !== '0' && !parent) throw new Error('AUD-STD-404 上级风险节点不存在');
  n.parentId = target;
  const map = new Map(stdState.riskMapNodes.map(x => [x.id, x]));
  const subtree = [...descendantsOf(id, stdState.riskMapNodes)];
  const ordered: RiskMapNode[] = [];
  const visit = (x: RiskMapNode): void => {
    if (ordered.includes(x)) return;
    if (x.parentId !== '0' && map.has(x.parentId)) visit(map.get(x.parentId)!);
    ordered.push(x);
  };
  subtree.forEach(sid => {
    const node = map.get(sid);
    if (node) visit(node);
  });
  ordered.forEach(x => recomputeRiskMeta(x, map));
  if (parent && n.level > 4) throw new Error('AUD-STD-422 移动后子树超过 4 级');
}

export function riskMapStatus(id: string, status: RiskMapStatus): void {
  const n = findRisk(id);
  if (!n) throw new Error('AUD-STD-404 风险地图节点不存在');
  if (!['DRAFT', 'ACTIVE', 'OBSOLETE'].includes(status)) throw new Error('AUD-STD-400 状态取值非法');
  n.status = status;
}

export function riskMapRemove(id: string): void {
  const n = findRisk(id);
  if (!n) throw new Error('AUD-STD-404 风险地图节点不存在');
  if (stdState.riskMapNodes.some(x => x.parentId === id)) throw new Error('AUD-STD-409 存在子风险节点，不能删除');
  if (n.riskId) throw new Error('AUD-STD-409 节点已纳入风险库，不可删除');
  stdState.riskMapNodes = stdState.riskMapNodes.filter(x => x.id !== id);
}

let riskSeq = 0;
function nextRiskCode(): string {
  riskSeq += 1;
  const year = dayjs().year();
  return `RSK-${year}-${String(riskSeq).padStart(4, '0')}`;
}

export function riskMapSyncToRisk(id: string): SyncRiskResult {
  const n = findRisk(id);
  if (!n) throw new Error('AUD-STD-404 风险地图节点不存在');
  if (n.riskId) {
    return { nodeId: n.id, riskId: n.riskId, riskCode: n.sourceRaw || n.code, created: false };
  }
  const riskId = uid('rk');
  const riskCode = nextRiskCode();
  n.riskId = riskId;
  return { nodeId: n.id, riskId, riskCode, created: true };
}

export function riskMapBatchSync(): BatchSyncResult {
  const items: SyncRiskResult[] = [];
  let skipped = 0;
  for (const n of stdState.riskMapNodes) {
    if (n.riskId) {
      skipped += 1;
    } else {
      const r = riskMapSyncToRisk(n.id);
      items.push(r);
    }
  }
  return { total: stdState.riskMapNodes.length, success: items.length, skipped, items };
}
