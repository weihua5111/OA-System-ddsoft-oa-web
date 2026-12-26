export { default as AiNativeShell } from './AiNativeShell.vue';
export { default as D5CapabilityEntry } from './D5CapabilityEntry.vue';
export { adaptBackendSchema, derivePolicyDecisions } from './adapter';
export {
  D5_TASK_CARDS,
  buildD5RawSchema,
  getD5Card,
  projectD5Capability,
  resolveD5Handoff,
  resolveD5Intent
} from './d5Projection';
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
  DualTrackProjection,
  HandoffContext,
  PolicyDecision,
  RenderNode,
  RenderPlan,
  ShellValidationResult
} from './contract';
