export { default as AiNativeShell } from './AiNativeShell.vue';
export { default as D5CapabilityEntry } from './D5CapabilityEntry.vue';
export { default as ModuleAiNativeEntry } from './ModuleAiNativeEntry.vue';
export { default as StudioAiTaskCards } from './studio/StudioAiTaskCards.vue';
export { adaptBackendSchema, derivePolicyDecisions } from './adapter';
export { MODULE_AI_NATIVE_CONFIGS, findModuleConfigByRoute, getModuleAiNativeConfig } from './moduleRegistry';
export { imAiNativeConfig } from './modules/im';
export { appAdminAiNativeConfig } from './modules/appAdmin';
export { systemUserAiNativeConfig } from './modules/systemUser';
export { systemDeptAiNativeConfig } from './modules/systemDept';
export { systemTenantAiNativeConfig } from './modules/systemTenant';
export { systemPostAiNativeConfig } from './modules/systemPost';
export { menuAdminAiNativeConfig } from './modules/menuAdmin';
export { roleAiNativeConfig } from './modules/role';
export { portalCarouselAiNativeConfig } from './modules/portalCarousel';
export { basicSettingsAiNativeConfig } from './modules/basicSettings';
export {
  WORKFLOW_ACTION_LABELS,
  WORKFLOW_AI_FALLBACK_COMPONENT,
  WORKFLOW_AI_FALLBACK_ROUTE,
  WORKFLOW_AI_FEATURE_ID,
  WORKFLOW_AI_UI_SCHEMA_ID,
  WORKFLOW_L3_HANDOFF_ACTIONS,
  workflowActionLabel,
  workflowAiNativeConfig
} from './modules/workflow';
export {
  buildIntentSchema,
  buildResultSchema,
  coerceIntentArgs,
  extractRows,
  resolveModuleIntent,
  safeCell
} from './moduleEntry';
export type { ModuleAiNativeConfig, ModuleIntent, ModuleIntentInput } from './moduleEntry';
export {
  D5_TASK_CARDS,
  buildD5RawSchema,
  getD5Card,
  projectD5Capability,
  resolveD5Handoff,
  resolveD5Intent
} from './d5Projection';
export {
  STUDIO_ACTION_LABELS,
  STUDIO_AI_ACTIONS,
  STUDIO_AI_BINDINGS,
  STUDIO_AI_CARD_SCHEMA,
  STUDIO_AI_FALLBACK_COMPONENT,
  STUDIO_AI_FALLBACK_ROUTE,
  STUDIO_AI_FEATURE_ID,
  STUDIO_AI_UI_SCHEMA_ID,
  STUDIO_COMPONENT_WHITELIST,
  projectStudioCardSchema,
  resolveStudioEditorRoute,
  resolveStudioFallbackRoute,
  studioActionLabel,
  studioAiNativeConfig
} from './modules/studio';
export {
  ACTION_WHITELIST,
  COMPONENT_WHITELIST,
  DATA_KEYS,
  DANGEROUS_PATTERN,
  FORBIDDEN_KEYS,
  buildRenderPlan,
  projectDualTrack,
  resolveHandoff,
  validateShellSchema
} from './contract';
export type { D5ActionKind, D5CapabilityAction, D5IntentMatch, D5Projection, D5TaskCard } from './d5Projection';
export type {
  StudioCardSchema,
  StudioComponentSpec,
  StudioComponentType,
  StudioSchemaProjection
} from './modules/studio';
export type {
  DualTrackProjection,
  HandoffContext,
  PolicyDecision,
  RenderNode,
  RenderPlan,
  ShellValidationResult
} from './contract';
