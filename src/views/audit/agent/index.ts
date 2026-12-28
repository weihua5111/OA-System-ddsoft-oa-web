/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W3 Agent Runtime 统一出口。
 * workspace / W7 测试只从本文件引用 agent 层能力。
 */

export * from './types';

export {
  DEFAULT_MAX_STEPS,
  DemoPlanner,
  ModelPlanner,
  PlannerError,
  buildDemoPlan,
  createDemoPlanner,
  createModelPlanner,
  parsePlanContent,
  resolveIntent,
  validatePlan
} from './planner';
export type {
  ModelPlannerOptions,
  PlanValidationOptions,
  PlanValidationResult,
  ResolvedIntent
} from './planner';

export {
  ApprovalExecutor,
  createApprovalExecutor
} from './approval';
export type { ApprovalExecuteFn, ApprovalOutcome, ApprovalExecutorOptions } from './approval';

export {
  KNOWN_AUDIT_ROUTES,
  isActionValid,
  isKnownAuditRoute,
  sanitizeBlockActions
} from './action-guards';
export type { ActionValidationContext } from './action-guards';

export {
  SESSION_MAX_ITEMS,
  SESSION_STORAGE_KEY,
  SessionStore,
  createSessionStore
} from './session';
export type { SessionBlockSummary, SessionStoreOptions, SessionSummary } from './session';

export {
  DemoAgentRuntime,
  ModelAgentRuntime,
  createDemoAgentRuntime,
  createModelAgentRuntime,
  getDefaultAgentRuntime,
  resetDefaultAgentRuntime
} from './runtime';

export {
  DEMO_PROVIDER_ID,
  DEMO_PROVIDER_MODEL,
  DEMO_PROVIDER_NAME,
  DemoProvider,
  createDemoProvider
} from './providers/demo-provider';

export {
  DEFAULT_PROMPT_VERSION,
  ModelProviderUnavailableError,
  createExternalModelProvider,
  createHttpModelProvider,
  isModelProvider
} from './providers/model-provider';
export type {
  ExternalModelAdapter,
  HttpModelProviderConfig,
  ModelCompletionFn
} from './providers/model-provider';
