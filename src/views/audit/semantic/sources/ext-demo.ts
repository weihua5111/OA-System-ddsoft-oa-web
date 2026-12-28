/**
 * 20261228：W1 语义层只读适配 —— 既有深化演示库 JSON 种子。
 *
 * 边界（§2.2 / 附录 B.1）：纯 TS，只 import 静态 JSON，不 import vue / pinia /
 * demo/ext 下的 reactive store 模块 / capabilities。
 *
 * 覆盖域（均为旧页面正在使用的真实演示数据，JSON 是对应 *-ext.ts 模块的种子源）：
 * - def-eval-ext.json：内控缺陷、整改动作、评价报告、PBC 资料请求、外部发现；
 * - csa-test.json：CSA 方案/任务/响应/控制测试；
 * - std.json：内控标准库（业务域、手册、手册条目、风险地图节点）。
 *
 * 说明：workpaper（底稿库）与 approval（平台审批中心）在既有前端仅存在于
 * vue reactive 模块 / 后端平台，无纯 TS 只读种子，故 semantic 不提供对应指标
 * （objects.ts 已同步移除声明），W2 如需接入应走 capabilities 仓库适配层。
 */
import csaSeed from '../../demo/data/csa-test.json';
import defEvalSeed from '../../demo/data/def-eval-ext.json';
import stdSeed from '../../demo/data/std.json';

export interface DeficiencyActionRow {
  id: string;
  deficiencyId: string;
  status: string;
  progress: number;
}

export interface ExternalRequestRow {
  id: string;
  requestCode: string;
  status: string;
}

export interface EvaluationReportRow {
  id: string;
  reportCode: string;
  status: string;
}

export interface DefEvalSnapshot {
  source: string;
  deficiencyCount: number;
  deficiencyActions: DeficiencyActionRow[];
  actionStatusDist: Record<string, number>;
  /** 未验证闭环的整改动作（status !== VERIFIED） */
  actionOpenCount: number;
  evaluationReports: EvaluationReportRow[];
  evaluationReportCount: number;
  externalRequests: ExternalRequestRow[];
  requestStatusDist: Record<string, number>;
  /** PBC 资料请求：CONFIRMED 视为已确认齐备 */
  evidenceReadyCount: number;
  /** UPLOADED + RECEIVED 视为已提交待确认（部分齐备） */
  evidencePartialCount: number;
  /** UPLOADING 视为尚未提供（缺失） */
  evidenceMissingCount: number;
  externalFindingCount: number;
}

export interface CsaTaskRow {
  id: string;
  status: string;
}

export interface CsaSnapshot {
  source: string;
  schemeCount: number;
  tasks: CsaTaskRow[];
  taskStatusDist: Record<string, number>;
  /** 未完成复核的 CSA 任务（status !== REVIEWED） */
  taskOpenCount: number;
}

export interface StdSnapshot {
  source: string;
  bizDomainCount: number;
  handbookCount: number;
  handbookItemCount: number;
  riskMapNodeCount: number;
}

interface DefEvalSeedShape {
  deficiency: unknown[];
  deficiencyActions: DeficiencyActionRow[];
  evaluationReports: EvaluationReportRow[];
  externalRequests: ExternalRequestRow[];
  externalFindings: unknown[];
}

interface CsaSeedShape {
  csaSchemes: unknown[];
  csaTasks: CsaTaskRow[];
}

interface StdSeedShape {
  bizDomains: unknown[];
  handbooks: unknown[];
  handbookItems: unknown[];
  riskMapNodes: unknown[];
}

const defEval = defEvalSeed as unknown as DefEvalSeedShape;
const csa = csaSeed as unknown as CsaSeedShape;
const std = stdSeed as unknown as StdSeedShape;

function countBy<T>(rows: T[], keyOf: (row: T) => string): Record<string, number> {
  return rows.reduce<Record<string, number>>((acc, row) => {
    const key = keyOf(row);
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

/** 内控缺陷评价域：整改动作、评价报告、PBC 资料请求。 */
export function getDefEvalSnapshot(): DefEvalSnapshot {
  const actionStatusDist = countBy(defEval.deficiencyActions, a => a.status || 'UNKNOWN');
  const requestStatusDist = countBy(defEval.externalRequests, r => r.status || 'UNKNOWN');
  return {
    source: 'demo/data/def-eval-ext.json',
    deficiencyCount: defEval.deficiency.length,
    deficiencyActions: defEval.deficiencyActions,
    actionStatusDist,
    actionOpenCount: defEval.deficiencyActions.filter(a => a.status !== 'VERIFIED').length,
    evaluationReports: defEval.evaluationReports,
    evaluationReportCount: defEval.evaluationReports.length,
    externalRequests: defEval.externalRequests,
    requestStatusDist,
    evidenceReadyCount: requestStatusDist.CONFIRMED ?? 0,
    evidencePartialCount: (requestStatusDist.UPLOADED ?? 0) + (requestStatusDist.RECEIVED ?? 0),
    evidenceMissingCount: requestStatusDist.UPLOADING ?? 0,
    externalFindingCount: defEval.externalFindings.length
  };
}

/** CSA 控制测试域：方案与填报/复核任务。 */
export function getCsaSnapshot(): CsaSnapshot {
  const taskStatusDist = countBy(csa.csaTasks, t => t.status || 'UNKNOWN');
  return {
    source: 'demo/data/csa-test.json',
    schemeCount: csa.csaSchemes.length,
    tasks: csa.csaTasks,
    taskStatusDist,
    taskOpenCount: csa.csaTasks.filter(t => t.status !== 'REVIEWED').length
  };
}

/** 内控标准与手册库。 */
export function getStdSnapshot(): StdSnapshot {
  return {
    source: 'demo/data/std.json',
    bizDomainCount: std.bizDomains.length,
    handbookCount: std.handbooks.length,
    handbookItemCount: std.handbookItems.length,
    riskMapNodeCount: std.riskMapNodes.length
  };
}
