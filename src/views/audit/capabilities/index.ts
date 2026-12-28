/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W2 能力层统一出口。
 * W3 DemoPlanner / Runtime / 验收脚本从本模块导入注册中心、仓库与提案构造器。
 */
export * from './types';
export {
  registerCapability,
  getCapability,
  listCapabilities,
  validateCapabilityInput,
  createDefaultCapabilityContext,
  getDefaultAuditRepository,
  getCapabilityMetadata,
  BUILTIN_CAPABILITY_IDS
} from './registry';
export type { CapabilityMetadata } from './registry';
export {
  getDemoAuditRepository,
  resetDemoAuditRepository,
  resolveRepo,
  DemoAuditRepository,
  buildItEvidenceItems
} from './repository';
export type { AuditRepository } from './repository-types';
export { buildActionProposal } from './write/proposals';
export type { BuildProposalOptions } from './write/proposals';
