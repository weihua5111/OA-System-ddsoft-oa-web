/**
 * Token 集合/变量纯函数变更（文档 07 §4 / P2-T36-02 审计优化）。
 * 不写 store；调用方负责撤销与 clearTokenCache。20260923-chenweihua
 */

import { nextId } from '../id';
import type { Token, TokenBinding, TokenCollection, TokenType, TokenValue } from '../../types/token';
import { BUILTIN_COLLECTION_ID, isBuiltinTokenId } from './builtin';
import { findToken } from './resolve';

export function defaultLiteralForType(type: TokenType): string | number | boolean {
  if (type === 'color') return '#808080';
  if (type === 'boolean') return false;
  if (type === 'string') return '';
  return 0;
}

/** 新建用户集合：默认浅色/深色两模式。 */
export function createTokenCollection(name = '新集合'): TokenCollection {
  const trimmed = name.trim() || '新集合';
  return {
    id: nextId('col'),
    name: trimmed,
    modes: [
      { id: 'light', name: '浅色' },
      { id: 'dark', name: '深色' }
    ],
    tokens: []
  };
}

/** 按集合现有模式填默认字面量。 */
export function createToken(name: string, type: TokenType, modes: readonly { id: string }[]): Token {
  const values: Record<string, TokenValue> = {};
  const literal = defaultLiteralForType(type);
  for (let i = 0; i < modes.length; i += 1) {
    values[modes[i]!.id] = { kind: 'literal', value: literal };
  }
  return {
    id: nextId('tok'),
    name: name.trim() || `${type}/new`,
    type,
    values
  };
}

/** 不可删内置；找不到返回原数组。 */
export function removeTokenCollection(
  collections: readonly TokenCollection[],
  collectionId: string
): TokenCollection[] {
  if (collectionId === BUILTIN_COLLECTION_ID) return collections.slice();
  return collections.filter(c => c.id !== collectionId);
}

export function renameTokenCollection(
  collections: readonly TokenCollection[],
  collectionId: string,
  name: string
): TokenCollection[] {
  const trimmed = name.trim();
  if (!trimmed) return collections.slice();
  return collections.map(c => {
    if (c.id !== collectionId) return c;
    if (c.readonly) return c;
    return { ...c, name: trimmed };
  });
}

/** 内置集合禁止新增。20260923-chenweihua */
export function addTokenToCollection(
  collections: readonly TokenCollection[],
  collectionId: string,
  token: Token
): TokenCollection[] {
  return collections.map(c => {
    if (c.id !== collectionId) return c;
    if (c.readonly || c.id === BUILTIN_COLLECTION_ID) return c;
    if (c.tokens.some(t => t.id === token.id || t.name === token.name)) return c;
    return { ...c, tokens: c.tokens.concat(token) };
  });
}

/**
 * 删除变量：内置 id 不可删；内置集合上的用户残留变量可删。
 * 20260923-chenweihua
 */
export function removeTokenFromCollection(
  collections: readonly TokenCollection[],
  collectionId: string,
  tokenId: string
): TokenCollection[] {
  if (isBuiltinTokenId(tokenId)) return collections.slice();
  return collections.map(c => {
    if (c.id !== collectionId) return c;
    return { ...c, tokens: c.tokens.filter(t => t.id !== tokenId) };
  });
}

/** 重名拒绝（同集合内）。20260923-chenweihua */
export function renameTokenInCollection(
  collections: readonly TokenCollection[],
  collectionId: string,
  tokenId: string,
  name: string
): TokenCollection[] {
  const trimmed = name.trim();
  if (!trimmed) return collections.slice();
  return collections.map(c => {
    if (c.id !== collectionId) return c;
    if (c.tokens.some(t => t.id !== tokenId && t.name === trimmed)) return c;
    return {
      ...c,
      tokens: c.tokens.map(t => (t.id === tokenId ? { ...t, name: trimmed } : t))
    };
  });
}

/**
 * 设别名：跨集合同类型允许；自引用拒绝。循环由 resolve 检测。
 * 20260923-chenweihua
 */
export function setTokenAliasValue(
  collections: readonly TokenCollection[],
  collectionId: string,
  tokenId: string,
  modeId: string,
  aliasTokenId: string
): TokenCollection[] | null {
  if (tokenId === aliasTokenId) return null;
  const collection = collections.find(c => c.id === collectionId);
  const token = collection?.tokens.find(t => t.id === tokenId);
  const alias = findToken(collections, aliasTokenId);
  if (!collection || !token || !alias) return null;
  if (alias.type !== token.type) return null;
  return collections.map(c => {
    if (c.id !== collectionId) return c;
    return {
      ...c,
      tokens: c.tokens.map(t =>
        t.id === tokenId
          ? { ...t, values: { ...t.values, [modeId]: { kind: 'alias' as const, tokenId: aliasTokenId } } }
          : t
      )
    };
  });
}

/**
 * 用户集合追加模式；各 token 用默认模式字面量（或类型默认）填新模式。
 * 20260923-chenweihua
 */
export function addModeToCollection(
  collections: readonly TokenCollection[],
  collectionId: string,
  modeName: string
): TokenCollection[] | null {
  const trimmed = modeName.trim() || '新模式';
  const collection = collections.find(c => c.id === collectionId);
  if (!collection || collection.readonly) return null;
  const modeId = nextId('mode');
  if (collection.modes.some(m => m.id === modeId || m.name === trimmed)) return null;
  const fallbackId = collection.modes[0]?.id;
  return collections.map(c => {
    if (c.id !== collectionId) return c;
    const modes = c.modes.concat({ id: modeId, name: trimmed });
    const tokens = c.tokens.map(t => {
      const from = fallbackId ? t.values[fallbackId] : undefined;
      const seed: TokenValue =
        from?.kind === 'literal'
          ? { kind: 'literal', value: from.value }
          : { kind: 'literal', value: defaultLiteralForType(t.type) };
      return { ...t, values: { ...t.values, [modeId]: seed } };
    });
    return { ...c, modes, tokens };
  });
}

/** 集合内全部 token id。 */
export function tokenIdsInCollection(collection: TokenCollection): string[] {
  return collection.tokens.map(t => t.id);
}

const BIND_FIELDS: (keyof TokenBinding)[] = [
  'fillTokenId',
  'strokeTokenId',
  'textTokenId',
  'radiusTokenId',
  'spacingTokenId'
];

/** 从绑定对象去掉指向 deadIds 的字段；无剩余则返回 undefined。 */
export function scrubTokenBinding(
  bindings: TokenBinding | undefined,
  deadIds: ReadonlySet<string>
): TokenBinding | undefined {
  if (!bindings || deadIds.size === 0) return bindings;
  const next: TokenBinding = { ...bindings };
  let touched = false;
  for (let i = 0; i < BIND_FIELDS.length; i += 1) {
    const field = BIND_FIELDS[i]!;
    const id = next[field];
    if (id && deadIds.has(id)) {
      Reflect.deleteProperty(next, field);
      touched = true;
    }
  }
  if (!touched) return bindings;
  const empty = BIND_FIELDS.every(f => !next[f]);
  return empty ? undefined : next;
}

/**
 * 就地清理文档全部页节点上指向 deadIds 的绑定。
 * 返回是否改动。20260923-chenweihua
 */
export function scrubDocumentTokenBindings(
  pages: readonly { components: { tokenBindings?: TokenBinding }[] }[],
  deadIds: ReadonlySet<string>
): boolean {
  if (deadIds.size === 0) return false;
  let touched = false;
  for (let p = 0; p < pages.length; p += 1) {
    const comps = pages[p]!.components;
    for (let i = 0; i < comps.length; i += 1) {
      const node = comps[i]!;
      const scrubbed = scrubTokenBinding(node.tokenBindings, deadIds);
      if (scrubbed === node.tokenBindings) continue;
      if (scrubbed === undefined) delete node.tokenBindings;
      else node.tokenBindings = scrubbed;
      touched = true;
    }
  }
  return touched;
}

/** 合并跨集合模式（编辑器全局预览用，先出现者优先）。 */
export function collectEditorModes(collections: readonly TokenCollection[]): { id: string; name: string }[] {
  const seen = new Set<string>();
  const out: { id: string; name: string }[] = [];
  for (let i = 0; i < collections.length; i += 1) {
    const modes = collections[i]!.modes;
    for (let j = 0; j < modes.length; j += 1) {
      const m = modes[j]!;
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      out.push({ id: m.id, name: m.name });
    }
  }
  return out;
}

/** 跨集合同类型 token，供别名下拉（排除自身）。20260923-chenweihua */
export function aliasCandidates(
  collections: readonly TokenCollection[],
  tokenId: string,
  type: TokenType
): { id: string; name: string }[] {
  const out: { id: string; name: string }[] = [];
  for (let i = 0; i < collections.length; i += 1) {
    const tokens = collections[i]!.tokens;
    for (let j = 0; j < tokens.length; j += 1) {
      const t = tokens[j]!;
      if (t.id === tokenId || t.type !== type) continue;
      out.push({ id: t.id, name: t.name });
    }
  }
  return out;
}
