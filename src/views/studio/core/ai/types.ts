/**
 * Studio AI 协议类型与白名单。
 * 开发日期：2026-09-24
 * 作者：chenweihua
 */

import type { ComponentType } from '../../types/schema';

export type AiTaskType = 'UI_GENERATION' | 'COPYWRITING';
export type AiUiGenerationMode = 'PAGE' | 'LAYOUT';

export type AiNodeType =
  | 'RECT'
  | 'ELLIPSE'
  | 'TEXT'
  | 'BUTTON'
  | 'INPUT'
  | 'TEXTAREA'
  | 'SELECT'
  | 'IMAGE'
  | 'ICON'
  | 'DIVIDER'
  | 'AVATAR'
  | 'BADGE'
  | 'TAG'
  | 'CARD'
  | 'TABS'
  | 'NAV'
  | 'TABLE'
  | 'FRAME'
  | 'GROUP';

export type AiProviderType = 'OPENAI_COMPATIBLE' | 'ANTHROPIC';

export interface AiProviderSummary {
  id: string;
  name: string;
  type: AiProviderType;
  model: string;
  enabled: boolean;
}

/** 管理端可见的供应商配置（不含 apiKey 明文） */
export interface AiProviderConfigView {
  id: string;
  name: string;
  type: AiProviderType;
  baseUrl: string;
  model: string;
  enabled: boolean;
  timeoutSeconds: number;
  maxOutputTokens: number;
  maxConcurrent: number;
  apiKeyConfigured: boolean;
  envDefault: boolean;
}

export interface AiProviderUpsertRequest {
  id?: string;
  name: string;
  providerType: AiProviderType;
  baseUrl?: string;
  model: string;
  apiKey?: string;
  enabled?: boolean;
  timeoutSeconds?: number;
  maxOutputTokens?: number;
  maxConcurrent?: number;
}

export interface AiGeneratedNode {
  id: string;
  /**
   * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）：
   * 旧版大写协议名（AiNodeType）或 Catalog 规范 ComponentType（小写，如 chart/pageHeader/menu）。
   */
  type: AiNodeType | ComponentType;
  parentId: string | null;
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  rotate: number;
  style: Record<string, unknown>;
  props: Record<string, unknown>;
}

export interface AiCopyCandidate {
  text: string;
  rationale: string;
}

export interface AiGenerationResult {
  taskType: AiTaskType;
  uiMode: AiUiGenerationMode | null;
  nodes: AiGeneratedNode[];
  copyCandidates: AiCopyCandidate[];
}

export interface AiGenerateRequest {
  taskType: AiTaskType;
  uiMode?: AiUiGenerationMode;
  pageId?: string;
  prompt: string;
  pageContext?: string;
  selectionContext?: string;
  providerId?: string;
  maxOutputTokens?: number;
}

export type AiStreamEvent =
  | { type: 'stage'; stage: string; message: string }
  | { type: 'delta'; delta: string }
  | { type: 'draft'; draftId: string; preview: unknown }
  | { type: 'result'; result: AiGenerationResult }
  | { type: 'error'; message: string };

/** 后端协议类型 → Studio ComponentType */
export const AI_NODE_TYPE_MAP: Record<AiNodeType, ComponentType> = {
  RECT: 'rect',
  ELLIPSE: 'ellipse',
  TEXT: 'text',
  BUTTON: 'button',
  INPUT: 'input',
  TEXTAREA: 'textarea',
  SELECT: 'select',
  IMAGE: 'image',
  ICON: 'icon',
  DIVIDER: 'divider',
  AVATAR: 'avatar',
  BADGE: 'badge',
  TAG: 'tag',
  CARD: 'card',
  TABS: 'tabs',
  NAV: 'nav',
  TABLE: 'table',
  FRAME: 'frame',
  GROUP: 'group'
};

export const AI_NODE_WHITELIST = new Set<string>(Object.keys(AI_NODE_TYPE_MAP));
export const MAX_AI_NODES = 80;
export const MAX_AI_COPY = 8;
