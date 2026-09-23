/**
 * Token 解析（文档 07 §4.2）。循环引用与超过 20 层返回 null，不爆栈。
 * 20260919-chenweihua；L1 清空钩子供 L2 paint。20260923-chenweihua
 */

import type { Token, TokenCollection, TokenValue } from '../../types/token';

const MAX_DEPTH = 20;
const cache = new Map<string, string | number | boolean | null>();
const afterClearHooks: Array<() => void> = [];

/** 注册 L1 清空后钩子（如 L2 paint 缓存）。20260923-chenweihua */
export function onTokenCacheClear(hook: () => void): void {
  afterClearHooks.push(hook);
}

export function clearTokenCache(): void {
  cache.clear();
  for (let i = 0; i < afterClearHooks.length; i += 1) afterClearHooks[i]!();
}

export function findToken(collections: readonly TokenCollection[], tokenId: string): Token | undefined {
  for (const collection of collections) {
    const token = collection.tokens.find(item => item.id === tokenId);
    if (token) return token;
  }
  return undefined;
}

export function collectionOf(collections: readonly TokenCollection[], tokenId: string): TokenCollection | undefined {
  return collections.find(collection => collection.tokens.some(item => item.id === tokenId));
}

function readValue(token: Token, modeId: string, fallbackModeId: string): TokenValue | undefined {
  return token.values[modeId] ?? token.values[fallbackModeId];
}

export function resolveToken(
  collections: readonly TokenCollection[],
  tokenId: string,
  modeId: string,
  visiting = new Set<string>(),
  depth = 0
): string | number | boolean | null {
  const key = `${tokenId}|${modeId}`;
  if (visiting.size === 0 && cache.has(key)) return cache.get(key) ?? null;
  if (visiting.has(tokenId) || depth > MAX_DEPTH) return null;

  const token = findToken(collections, tokenId);
  const collection = collectionOf(collections, tokenId);
  if (!token || !collection) return null;
  const fallback = collection.modes[0]?.id ?? modeId;
  const value = readValue(token, modeId, fallback);
  if (!value) return null;
  if (value.kind === 'literal') {
    if (visiting.size === 0) cache.set(key, value.value);
    return value.value;
  }

  const next = findToken(collections, value.tokenId);
  if (!next || next.type !== token.type) return null;
  visiting.add(tokenId);
  const resolved = resolveToken(collections, value.tokenId, modeId, visiting, depth + 1);
  visiting.delete(tokenId);
  if (visiting.size === 0) cache.set(key, resolved);
  return resolved;
}
