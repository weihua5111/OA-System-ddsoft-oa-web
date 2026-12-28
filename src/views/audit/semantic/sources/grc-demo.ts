/**
 * 20261228：W1 语义层只读适配 —— 既有 GRC 演示库（demo/demo-data.json）。
 *
 * 边界（§2.2 / 附录 B.1）：纯 TS，只 import JSON 与无副作用纯函数 constants.ts，
 * 不 import vue / pinia / demo/store.ts / capabilities。
 *
 * 口径与旧页一致：
 * - 风险 436、控制 148、RCM 矩阵 3、RCM 明细 405、风险评估 64、审计日志 50、分类 295
 *   （旧风险库页页脚“共 436 条”、控制库页“共 148 条”，深审 C 报告 P8 实测）；
 * - 风险等级复用 constants.calcScore/calcLevel（demo/store.ts 同一规则：剩余分值=rL×rI，
 *   ≥20 CRITICAL / ≥12 HIGH / ≥6 MEDIUM / 其余 LOW），不在本模块另造阈值；
 * - 控制有效性直接取 controls.operatingEffectiveness 字段分布。
 *
 * W2 可直接复用 getGrcDemoSnapshot() 作为 GRC 域唯一只读口径，禁止再自行 reduce 出第二套数字。
 */
import grcSeed from '../../demo/demo-data.json';
import { calcLevel, calcScore } from '../../constants';

export type RiskLevelKey = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface GrcRiskRow {
  id: string;
  code: string;
  orgName: string;
  status: string;
  isKey: number | boolean;
  rL: number;
  rI: number;
  iL: number;
  iI: number;
}

export interface GrcControlRow {
  id: string;
  code: string;
  status: string;
  isKey: number | boolean;
  designEffectiveness: string;
  operatingEffectiveness: string;
}

export interface GrcRcmRow {
  id: string;
  rcmYear: number;
  orgName: string;
  status: string;
}

export interface GrcRcmItemRow {
  id: string;
  rcmId: string;
  riskId: string;
  controlId: string;
}

export interface GrcDemoSnapshot {
  source: string;
  categories: unknown[];
  risks: GrcRiskRow[];
  controls: GrcControlRow[];
  rcms: GrcRcmRow[];
  rcmItems: GrcRcmItemRow[];
  assessments: unknown[];
  logs: unknown[];
  /** 风险剩余等级分布（calcLevel 权威规则） */
  riskLevelDist: Record<RiskLevelKey, number>;
  /** 高风险合计 = CRITICAL + HIGH */
  riskHighCount: number;
  riskMidCount: number;
  riskLowCount: number;
  /** 控制设计/运行有效性分布 */
  controlDesignEffectivenessDist: Record<string, number>;
  controlOperatingEffectivenessDist: Record<string, number>;
  /** 运行有效（operatingEffectiveness=EFFECTIVE） */
  controlEffectiveCount: number;
  /** 运行无效（operatingEffectiveness=INEFFECTIVE，例外/失效口径） */
  controlIneffectiveCount: number;
  /** 风险库覆盖组织（risks.orgName 去重，非组织主数据总数） */
  riskOrgNames: string[];
}

interface GrcSeedShape {
  categories: unknown[];
  risks: GrcRiskRow[];
  controls: GrcControlRow[];
  rcms: GrcRcmRow[];
  rcmItems: GrcRcmItemRow[];
  assessments: unknown[];
  logs: unknown[];
}

const seed = grcSeed as unknown as GrcSeedShape;

function countBy<T>(rows: T[], keyOf: (row: T) => string): Record<string, number> {
  return rows.reduce<Record<string, number>>((acc, row) => {
    const key = keyOf(row);
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

function emptyRiskDist(): Record<RiskLevelKey, number> {
  return { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
}

/** 读取 GRC 演示库全量集合与派生分布（每次调用重新计算，纯函数无缓存副作用）。 */
export function getGrcDemoSnapshot(): GrcDemoSnapshot {
  const riskLevelDist = emptyRiskDist();
  for (const risk of seed.risks) {
    const level = calcLevel(calcScore(Number(risk.rL) || 0, Number(risk.rI) || 0));
    riskLevelDist[level] += 1;
  }

  const controlOperatingEffectivenessDist = countBy(seed.controls, c => c.operatingEffectiveness || 'UNKNOWN');
  const controlDesignEffectivenessDist = countBy(seed.controls, c => c.designEffectiveness || 'UNKNOWN');
  const riskOrgNames = [...new Set(seed.risks.map(r => r.orgName).filter((name): name is string => Boolean(name)))];

  return {
    source: 'demo/demo-data.json',
    categories: seed.categories,
    risks: seed.risks,
    controls: seed.controls,
    rcms: seed.rcms,
    rcmItems: seed.rcmItems,
    assessments: seed.assessments,
    logs: seed.logs,
    riskLevelDist,
    riskHighCount: riskLevelDist.CRITICAL + riskLevelDist.HIGH,
    riskMidCount: riskLevelDist.MEDIUM,
    riskLowCount: riskLevelDist.LOW,
    controlDesignEffectivenessDist,
    controlOperatingEffectivenessDist,
    controlEffectiveCount: controlOperatingEffectivenessDist.EFFECTIVE ?? 0,
    controlIneffectiveCount: controlOperatingEffectivenessDist.INEFFECTIVE ?? 0,
    riskOrgNames
  };
}
