/**
 * 后端合同仓储（接口预留）
 *
 * 依赖：contractRepository（契约）
 * 被依赖：adapters/index.ts（后续切换到真实接口时启用）
 * 约束：本轮不接后端，方法不返回空数组冒充成功；未实现时明确抛错，
 *       避免页面把"接口未接入"误显示成"没有合同"。
 */

import type { ContractRepository, DataSourceMeta } from './contractRepository';

export const httpSource: DataSourceMeta = {
  key: 'http',
  label: '后台服务',
  note: '合同接口尚未接入，当前版本仅提供演示数据。'
};

function notImplemented(): never {
  throw new Error('合同后端接口尚未接入，请切换为演示数据或等待后端阶段完成');
}

export const httpContractRepository: ContractRepository = {
  source: httpSource,
  load: notImplemented,
  listContracts: notImplemented,
  getContract: notImplemented,
  getContractDetail: notImplemented,
  listParties: notImplemented,
  listOrganizations: notImplemented,
  listTemplates: notImplemented,
  listClauses: notImplemented,
  listSeals: notImplemented,
  listQualifications: notImplemented,
  listCreditRecords: notImplemented,
  listWarningRules: notImplemented,
  loadEngineData: notImplemented
};
