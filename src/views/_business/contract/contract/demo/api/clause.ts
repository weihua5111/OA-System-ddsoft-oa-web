import dayjs from 'dayjs';
import { genSid, mockDb } from '../mock/db';
import { fuzzyMatch, pageSlice, request } from '../utils/request';
import { type DiffRow, diffLines, diffStats, sectionToLines } from '../utils/diff';
import type {
  Clause,
  ClauseCategory,
  ClauseStatus,
  ClauseType,
  ContractClauseRef,
  ContractVersion,
  PageQuery,
  PageResult,
  Signature
} from '../types';

/* ----------------------------- 条款库 ----------------------------- */

export interface ClauseQuery extends PageQuery {
  keyword?: string;
  category?: ClauseCategory;
  type?: ClauseType;
  status?: ClauseStatus;
}

export interface ClauseSummary {
  total: number;
  standard: number;
  optional: number;
  restricted: number;
  disabled: number;
  /** 被合同引用总次数 */
  usageTotal: number;
  /** 全部合同中的重大偏离处数 */
  majorDeviations: number;
}

export function getClauseSummary(): Promise<ClauseSummary> {
  return request(() => {
    const list = mockDb.clauses;
    return {
      total: list.length,
      standard: list.filter(c => c.type === 'standard').length,
      optional: list.filter(c => c.type === 'optional').length,
      restricted: list.filter(c => c.type === 'restricted').length,
      disabled: list.filter(c => c.status === 'disabled').length,
      usageTotal: list.reduce((s, c) => s + c.usageCount, 0),
      majorDeviations: mockDb.contractClauses.filter(c => c.deviation === 'major').length
    };
  });
}

export function getClauseList(query: ClauseQuery): Promise<PageResult<Clause>> {
  return request(() => {
    let list = [...mockDb.clauses];
    if (query.category) list = list.filter(c => c.category === query.category);
    if (query.type) list = list.filter(c => c.type === query.type);
    if (query.status) list = list.filter(c => c.status === query.status);
    list = fuzzyMatch(list, query.keyword, c => `${c.code} ${c.title} ${c.content} ${c.scenario}`);
    list.sort((a, b) => b.usageCount - a.usageCount || a.code.localeCompare(b.code));
    return pageSlice(list, query);
  });
}

export function getClauseById(id: string): Promise<Clause | undefined> {
  return request(() => mockDb.findById(mockDb.clauses, id));
}

/** 引用该条款的合同（条款详情用） */
export function getClauseUsage(
  clauseId: string
): Promise<
  Array<{ contractId: string; contractNo: string; contractName: string; deviation: ContractClauseRef['deviation'] }>
> {
  return request(() => {
    return mockDb.contractClauses
      .filter(c => c.clauseId === clauseId)
      .map(c => {
        const contract = mockDb.findById(mockDb.contracts, c.contractId);
        return {
          contractId: c.contractId,
          contractNo: contract?.contractNo ?? '',
          contractName: contract?.name ?? '',
          deviation: c.deviation
        };
      });
  });
}

export type ClauseInput = Partial<Omit<Clause, 'id' | 'usageCount' | 'updatedAt'>> & { id?: string };

export function saveClause(input: ClauseInput): Promise<Clause> {
  return request(() => {
    const today = dayjs().format('YYYY-MM-DD');
    if (input.id) {
      const exist = mockDb.findById(mockDb.clauses, input.id);
      if (!exist) throw new Error('条款不存在');
      Object.assign(exist, input, { updatedAt: today });
      return exist;
    }
    const nextNo = String(mockDb.clauses.length + 1).padStart(3, '0');
    const clause: Clause = {
      id: genSid('cl'),
      code: input.code || `CUS-${nextNo}`,
      title: input.title || '未命名条款',
      category: input.category || 'compliance',
      type: input.type || 'optional',
      riskLevel: input.riskLevel || 'medium',
      content: input.content || '',
      scenario: input.scenario || '',
      variants: input.variants ?? [],
      usageCount: 0,
      status: 'enabled',
      owner: input.owner || '当前用户',
      updatedAt: today,
      templateIds: input.templateIds ?? []
    };
    mockDb.clauses.unshift(clause);
    return clause;
  });
}

export function toggleClauseStatus(id: string): Promise<boolean> {
  return request(() => {
    const clause = mockDb.findById(mockDb.clauses, id);
    if (!clause) return false;
    clause.status = clause.status === 'enabled' ? 'disabled' : 'enabled';
    clause.updatedAt = dayjs().format('YYYY-MM-DD');
    return true;
  });
}

/* ----------------------------- 合同条款与文本 ----------------------------- */

export function getContractClauses(contractId: string): Promise<ContractClauseRef[]> {
  return request(() => mockDb.contractClauses.filter(c => c.contractId === contractId));
}

/**
 * 起草 / 编辑时引用条款：建立合同与条款的关联，并按条款属性给出偏离判定。
 * 受限条款引用即为重大偏离，可选条款为轻微偏离。
 */
export function attachClauses(contractId: string, clauseIds: string[]): Promise<number> {
  return request(() => {
    let n = 0;
    clauseIds.forEach(id => {
      const clause = mockDb.findById(mockDb.clauses, id);
      if (!clause) return;
      let deviation: ContractClauseRef['deviation'] = 'none';
      if (clause.type === 'restricted') deviation = 'major';
      else if (clause.type === 'optional') deviation = 'minor';

      let note: string | undefined;
      if (deviation === 'major') note = `引用了受限条款「${clause.title}」，须法务复核`;
      else if (deviation === 'minor') note = '可选条款，需在审批意见中说明适用理由';
      mockDb.contractClauses.push({
        id: genSid('cc'),
        contractId,
        clauseId: clause.id,
        code: clause.code,
        title: clause.title,
        category: clause.category,
        content: clause.content,
        deviation,
        note
      });
      clause.usageCount += 1;
      n += 1;
    });
    return n;
  });
}

export function getContractVersions(contractId: string): Promise<ContractVersion[]> {
  return request(() =>
    mockDb.versions.filter(v => v.contractId === contractId).sort((a, b) => a.version.localeCompare(b.version))
  );
}

export interface VersionDiffResult {
  from: ContractVersion;
  to: ContractVersion;
  rows: DiffRow[];
  stats: { added: number; removed: number; same: number };
}

/** 两个版本的行级比对（用于左右对照） */
export function diffContractVersions(contractId: string, fromId: string, toId: string): Promise<VersionDiffResult> {
  return request(() => {
    const list = mockDb.versions.filter(v => v.contractId === contractId);
    const from = list.find(v => v.id === fromId);
    const to = list.find(v => v.id === toId);
    if (!from || !to) throw new Error('版本不存在');
    const rows = diffLines(sectionToLines(from.sections), sectionToLines(to.sections));
    return { from, to, rows, stats: diffStats(rows) };
  });
}

/* ----------------------------- 签署 ----------------------------- */

export function getSignatures(contractId: string): Promise<Signature[]> {
  return request(() => mockDb.signatures.filter(s => s.contractId === contractId).sort((a, b) => a.order - b.order));
}

/** 发起签署：待发起 → 待签署 */
export function sendSignature(signatureId: string): Promise<boolean> {
  return request(() => {
    const sig = mockDb.findById(mockDb.signatures, signatureId);
    if (!sig) return false;
    sig.status = 'sent';
    sig.sentAt = dayjs().format('YYYY-MM-DD HH:mm');
    return true;
  });
}

/** 完成签署：待签署 → 已签署；全部签完后合同进入履行中 */
export function completeSignature(signatureId: string): Promise<boolean> {
  return request(() => {
    const sig = mockDb.findById(mockDb.signatures, signatureId);
    if (!sig) return false;
    sig.status = 'signed';
    sig.signedAt = dayjs().format('YYYY-MM-DD HH:mm');

    const all = mockDb.signatures.filter(s => s.contractId === sig.contractId);
    if (all.every(s => s.status === 'signed')) {
      const contract = mockDb.findById(mockDb.contracts, sig.contractId);
      if (contract) {
        if (contract.status === 'pending') {
          contract.status = 'active';
          contract.effectiveDate = dayjs().format('YYYY-MM-DD');
        }
        contract.updatedAt = dayjs().format('YYYY-MM-DD');
        mockDb.logs.push({
          id: genSid('log'),
          contractId: contract.id,
          action: '签署完成',
          operator: '当前用户',
          operatorDept: contract.ownerDept,
          time: dayjs().format('YYYY-MM-DD HH:mm'),
          detail: `${all.length} 方全部完成电子签署，合同生效`
        });
      }
    }
    return true;
  });
}

/* ----------------------------- 文本风险扫描 ----------------------------- */

export interface TextRiskFinding {
  id: string;
  level: 'high' | 'medium' | 'low';
  type: 'missing_clause' | 'deviation' | 'abnormal_value';
  title: string;
  detail: string;
  suggestion: string;
}

/**
 * 规则驱动的文本体检（演示 AI 审查结论）：
 * 必备条款缺失、条款重大偏离、金额/期限异常三类。
 */
export function scanContractText(contractId: string): Promise<{
  score: number;
  findings: TextRiskFinding[];
  checkedAt: string;
}> {
  return request(() => {
    const contract = mockDb.findById(mockDb.contracts, contractId);
    if (!contract) throw new Error('合同不存在');
    const refs = mockDb.contractClauses.filter(c => c.contractId === contractId);
    const codes = new Set(refs.map(r => r.code));
    const findings: TextRiskFinding[] = [];

    const required: Array<{ code: string; title: string; suggestion: string }> = [
      { code: 'PAY-001', title: '缺少价款与支付条款', suggestion: '补充分期付款比例、付款前提与开票要求' },
      { code: 'LIA-002', title: '缺少逾期履约违约责任', suggestion: '补充按日计罚的违约金标准与解除权' },
      { code: 'CON-001', title: '缺少保密条款', suggestion: '补充保密范围、保密期限与违约责任' },
      { code: 'IP-001', title: '缺少知识产权归属约定', suggestion: '明确交付成果权属与侵权担保责任' },
      { code: 'DIS-001', title: '缺少争议解决条款', suggestion: '约定管辖法院或仲裁机构' }
    ];
    required.forEach(r => {
      if (!codes.has(r.code)) {
        findings.push({
          id: `miss_${r.code}`,
          level: 'high',
          type: 'missing_clause',
          title: r.title,
          detail: `合同正文未检索到「${r.code}」标准条款，存在约定不明风险。`,
          suggestion: r.suggestion
        });
      }
    });

    refs
      .filter(r => r.deviation === 'major')
      .forEach(r => {
        findings.push({
          id: `dev_${r.id}`,
          level: 'high',
          type: 'deviation',
          title: `条款重大偏离：${r.title}`,
          detail: r.note ?? '条款表述与标准模板存在重大差异，可能突破公司风险授权。',
          suggestion: '提交法务复核，或恢复标准表述后再提交审批'
        });
      });

    refs
      .filter(r => r.deviation === 'minor')
      .forEach(r => {
        findings.push({
          id: `dev_${r.id}`,
          level: 'medium',
          type: 'deviation',
          title: `条款轻微偏离：${r.title}`,
          detail: r.note ?? '表述与标准模板不一致，建议确认偏离理由。',
          suggestion: '在审批意见中说明偏离原因，或改用标准表述'
        });
      });

    if (contract.amount > 10_000_000) {
      findings.push({
        id: 'val_amount',
        level: 'medium',
        type: 'abnormal_value',
        title: '合同金额超过 1000 万授权线',
        detail: `当前金额 ¥${contract.amount.toLocaleString('zh-CN')}，需分管领导审批并核验资金计划。`,
        suggestion: '确认预算来源与付款计划，必要时拆分签约'
      });
    }
    const days = dayjs(contract.expiryDate).diff(dayjs(contract.effectiveDate), 'day');
    if (days > 0 && days < 30) {
      findings.push({
        id: 'val_term',
        level: 'medium',
        type: 'abnormal_value',
        title: '合同期限短于 30 天',
        detail: `生效至到期仅 ${days} 天，与常规业务周期不匹配。`,
        suggestion: '核对到期日是否录入有误'
      });
    }

    const penalty =
      100 -
      findings.filter(f => f.level === 'high').length * 12 -
      findings.filter(f => f.level === 'medium').length * 4;
    return {
      score: Math.max(35, Math.min(100, penalty)),
      findings,
      checkedAt: dayjs().format('YYYY-MM-DD HH:mm')
    };
  });
}
