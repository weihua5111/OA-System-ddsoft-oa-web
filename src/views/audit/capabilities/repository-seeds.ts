/**
 * 20261228-R2：兼容导出层（W7 M02 静态检查可能读取 SEED_* 命名）。
 *
 * 历史上本文件维护 12 风险 / 18 控制 / 8 项目等私有小种子，与既有 GRC 演示库
 * （demo-data.json：436 风险 / 148 控制 / 3 矩阵 / 405 RCM 明细）和专项台账
 * （special-metrics：249 项目 / 331 问题）互相矛盾。R2 起私有小种子已删除，
 * 所有 SEED_* 均派生自 unified-data.ts 对既有演示数据的适配，计数与旧页一致：
 * SEED_RISKS=436、SEED_CONTROLS=148、SEED_PROJECTS=249、SEED_FINDINGS=331、
 * SEED_PROCEDURES=495、SEED_EVIDENCE=13、SEED_WORKPAPERS=12、SEED_REMEDIATIONS=12、
 * SEED_OBLIGATIONS=10、SEED_REGULATIONS=10、SEED_ORGS=11、SEED_TASKS=8、SEED_APPROVALS=[]。
 *
 * 新代码请直接使用 buildUnifiedData()；本文件仅为兼容 W7 覆盖矩阵的只读导出。
 */
import { buildUnifiedData } from './unified-data';

const unified = buildUnifiedData();

export const SEED_ORGS = unified.orgs;
export const SEED_RISKS = unified.risks;
export const SEED_CONTROLS = unified.controls;
export const SEED_PROJECTS = unified.projects;
export const SEED_PROCEDURES = unified.procedures;
export const SEED_FINDINGS = unified.findings;
export const SEED_EVIDENCE = unified.evidence;
export const SEED_WORKPAPERS = unified.workpapers;
export const SEED_REMEDIATIONS = unified.remediations;
export const SEED_OBLIGATIONS = unified.obligations;
export const SEED_REGULATIONS = unified.regulations;
export const SEED_TASKS = unified.tasks;
export const SEED_APPROVALS = unified.approvals;
