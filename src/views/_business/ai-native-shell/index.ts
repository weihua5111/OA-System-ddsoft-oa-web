export { default as AiNativeShell } from './AiNativeShell.vue';
export { adaptBackendSchema, derivePolicyDecisions } from './adapter';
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
export type {
  DualTrackProjection,
  HandoffContext,
  PolicyDecision,
  RenderNode,
  RenderPlan,
  ShellValidationResult
} from './contract';
