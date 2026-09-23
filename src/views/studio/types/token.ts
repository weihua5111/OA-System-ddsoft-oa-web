/**
 * Design Token 模型（文档 07 §4 / M10 二期）。
 * 20260919-chenweihua
 */

export type TokenType = 'color' | 'number' | 'string' | 'boolean' | 'radius' | 'spacing';

export interface TokenMode {
  id: string;
  name: string;
}

export type TokenValue = { kind: 'literal'; value: string | number | boolean } | { kind: 'alias'; tokenId: string };

export interface Token {
  id: string;
  name: string;
  type: TokenType;
  values: Record<string, TokenValue>;
  description?: string;
}

export interface TokenCollection {
  id: string;
  name: string;
  /** 第一个为默认模式 */
  modes: TokenMode[];
  tokens: Token[];
  readonly?: boolean;
}

/** 节点上的变量绑定。渲染时解析，不把解析结果写回 style。 */
export interface TokenBinding {
  fillTokenId?: string;
  strokeTokenId?: string;
  textTokenId?: string;
  /** 圆角（radius / number / spacing 类型）。20260923-chenweihua（P2-T36-02） */
  radiusTokenId?: string;
  /** 内边距（spacing / number）。20260923-chenweihua */
  spacingTokenId?: string;
}
