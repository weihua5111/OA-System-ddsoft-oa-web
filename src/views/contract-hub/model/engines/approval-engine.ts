/**
 * 审批权责引擎 —— "谁能批多少、哪类走哪条线、偏离标准加签谁"
 *
 * 依赖：playbook-engine（偏差作为加签条件）、types（ContractType）
 * 被依赖：治理页权责矩阵、详情审批轨迹、工作台待办
 * 约束：审批引擎本体不在本期（用户已有审批模块，后续接入）；
 *       本引擎只做"路由决策"——按金额/类型/偏差算出应走哪些审批节点，
 *       产出可供后续审批模块消费的路由结果，不执行审批动作本身。
 */

import type { ContractType } from '../types';
import type { ClauseDeviation } from './playbook-engine';

export interface ApprovalSubject {
  contractId: string;
  type: ContractType;
  amount: number;
  deviations: ClauseDeviation[];
}

export interface ApprovalNode {
  seq: number;
  role: string;
  label: string;
  /** 该节点触发原因，可审计 */
  reason: string;
}

export interface ApprovalRouteResult {
  nodes: ApprovalNode[];
  /** 是否因条款偏差触发法务加签 */
  legalEscalated: boolean;
  /** 是否超阈值需高层审批 */
  highValue: boolean;
}

/** 金额档位：集团级阈值，超过 5000 万需总裁办 */
const HIGH_VALUE_THRESHOLD = 50000000;
const MEDIUM_VALUE_THRESHOLD = 10000000;

/**
 * 计算审批路由：基础三级（业务负责人→法务→财务），
 * 按金额与偏差动态加签。金额越高、偏差越多，节点越多。
 */
export function routeApproval(subject: ApprovalSubject): ApprovalRouteResult {
  const highValue = subject.amount >= HIGH_VALUE_THRESHOLD;
  const mediumValue = subject.amount >= MEDIUM_VALUE_THRESHOLD;
  const deviationCount = subject.deviations.filter(d => d.isDeviation).length;
  const legalEscalated = deviationCount > 0;

  const nodes: ApprovalNode[] = [
    { seq: 1, role: 'business_owner', label: '业务负责人', reason: '所有合同必经业务负责人' }
  ];

  if (legalEscalated) {
    nodes.push({
      seq: nodes.length + 1,
      role: 'legal',
      label: '法务复核',
      reason: `存在 ${deviationCount} 条偏离标准立场的条款`
    });
  }

  if (mediumValue) {
    nodes.push({
      seq: nodes.length + 1,
      role: 'finance',
      label: '财务审批',
      reason: `金额 ${mediumValue ? '达到' : '未达'}中额阈值`
    });
  }

  if (highValue) {
    nodes.push({
      seq: nodes.length + 1,
      role: 'executive',
      label: '总裁办',
      reason: '金额超过 5000 万集团阈值'
    });
  }

  return { nodes, legalEscalated, highValue };
}
