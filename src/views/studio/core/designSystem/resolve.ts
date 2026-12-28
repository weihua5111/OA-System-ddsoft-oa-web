/**
 * STUDIO-AI-06-WP1：设计 token 解析（token id / token 名 / 语义别名 → light/dark 值）。
 *
 * 20261227-chenweihua
 */

import type { TokenType } from '../../types/token';
import type { DesignSystemMode, DesignSystemSnapshot, DesignSystemToken } from './types';

export interface ResolvedDesignToken {
  id: string;
  name: string;
  type: TokenType;
  collectionId: string;
  description?: string;
  light: string | number | boolean | null;
  dark: string | number | boolean | null;
}

function findToken(snapshot: DesignSystemSnapshot, ref: string): DesignSystemToken | null {
  const key = ref.trim();
  if (!key) return null;
  const byId = snapshot.tokens.find(token => token.id === key);
  if (byId) return byId;
  const byName = snapshot.tokens.find(token => token.name === key);
  if (byName) return byName;
  // 语义别名（themes.light / themes.dark 的 aliases 映射一致；两处都查以兼容自定义快照）
  const aliasTarget = snapshot.themes.light?.aliases?.[key] ?? snapshot.themes.dark?.aliases?.[key] ?? undefined;
  if (aliasTarget) {
    const byAliasName = snapshot.tokens.find(token => token.name === aliasTarget);
    if (byAliasName) return byAliasName;
    const byAliasId = snapshot.tokens.find(token => token.id === aliasTarget);
    if (byAliasId) return byAliasId;
  }
  return null;
}

/** 按 token id / 名称 / 语义别名解析到 light、dark 两套取值（未找到返回 null）。 */
export function resolveDesignToken(snapshot: DesignSystemSnapshot, ref: string): ResolvedDesignToken | null {
  const token = findToken(snapshot, ref);
  if (!token) return null;
  return {
    id: token.id,
    name: token.name,
    type: token.type,
    collectionId: token.collectionId,
    ...(token.description ? { description: token.description } : {}),
    light: token.resolved.light ?? null,
    dark: token.resolved.dark ?? null
  };
}

/** 按指定模式（默认 light）解析 token / 别名到单值；未找到返回 null。 */
export function resolveDesignTokenValue(
  snapshot: DesignSystemSnapshot,
  ref: string,
  mode: DesignSystemMode = 'light'
): string | number | boolean | null {
  const resolved = resolveDesignToken(snapshot, ref);
  if (!resolved) return null;
  return mode === 'dark' ? resolved.dark : resolved.light;
}
