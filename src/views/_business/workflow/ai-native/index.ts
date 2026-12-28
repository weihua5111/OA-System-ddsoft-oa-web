/**
 * 流程模块 AI 原生工作台公共出口（Phase 1：确定性 Planner + 真实 Action）。
 * 经典 /workflow/** 页面与入口原样保留作为兜底与“需要界面时”的入口。
 */
export * from './semantic/objects';
export * from './blocks/types';
export * from './capabilities/types';
export * from './capabilities/registry';
export * from './capabilities/executor';
export * from './capabilities/projection';
export * from './agent';
