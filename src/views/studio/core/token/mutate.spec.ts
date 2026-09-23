/**
 * Token 集合/变量纯函数变更单测（P2-T36-02 审计优化）。
 * 20260923-chenweihua
 */

import { describe, expect, it } from 'vitest';
import { builtinTokenCollection } from './builtin';
import {
  addModeToCollection,
  addTokenToCollection,
  aliasCandidates,
  collectEditorModes,
  createToken,
  createTokenCollection,
  removeTokenCollection,
  removeTokenFromCollection,
  renameTokenCollection,
  renameTokenInCollection,
  scrubDocumentTokenBindings,
  scrubTokenBinding,
  setTokenAliasValue
} from './mutate';
import { clearTokenCache, resolveToken } from './resolve';

describe('core/token/mutate', () => {
  it('createTokenCollection 默认两模式', () => {
    const col = createTokenCollection('品牌');
    expect(col.name).toBe('品牌');
    expect(col.modes.map(m => m.id)).toEqual(['light', 'dark']);
    expect(col.tokens).toEqual([]);
  });

  it('内置集合不可删', () => {
    const builtin = builtinTokenCollection();
    const next = removeTokenCollection([builtin], builtin.id);
    expect(next).toHaveLength(1);
  });

  it('用户集合可删可改名', () => {
    const user = createTokenCollection('临时');
    const renamed = renameTokenCollection([user], user.id, '正式');
    expect(renamed[0]!.name).toBe('正式');
    expect(removeTokenCollection(renamed, user.id)).toHaveLength(0);
  });

  it('内置集合禁止新增；内置 token 不可删', () => {
    const builtin = builtinTokenCollection();
    const tok = createToken('color/brand', 'color', builtin.modes);
    const blocked = addTokenToCollection([builtin], builtin.id, tok);
    expect(blocked[0]!.tokens.some(t => t.id === tok.id)).toBe(false);
    const still = removeTokenFromCollection([builtin], builtin.id, 'tok_accent');
    expect(still[0]!.tokens.some(t => t.id === 'tok_accent')).toBe(true);
  });

  it('用户集合 add/remove；重名 rename 拒绝', () => {
    const user = createTokenCollection('U');
    const a = createToken('c/a', 'color', user.modes);
    const b = createToken('c/b', 'color', user.modes);
    let cols = addTokenToCollection([user], user.id, a);
    cols = addTokenToCollection(cols, user.id, b);
    expect(cols[0]!.tokens).toHaveLength(2);
    const renamed = renameTokenInCollection(cols, user.id, b.id, 'c/a');
    expect(renamed[0]!.tokens.find(t => t.id === b.id)!.name).toBe('c/b');
    cols = removeTokenFromCollection(cols, user.id, a.id);
    expect(cols[0]!.tokens.some(t => t.id === a.id)).toBe(false);
  });

  it('跨集合同类型别名合法', () => {
    clearTokenCache();
    const a = createTokenCollection('A');
    const b = createTokenCollection('B');
    const ta = createToken('c/a', 'color', a.modes);
    ta.values.light = { kind: 'literal', value: '#112233' };
    const tb = createToken('c/b', 'color', b.modes);
    a.tokens = [ta];
    b.tokens = [tb];
    const ok = setTokenAliasValue([a, b], b.id, tb.id, 'light', ta.id);
    expect(ok).not.toBeNull();
    expect(resolveToken(ok!, tb.id, 'light')).toBe('#112233');
  });

  it('addModeToCollection 为各 token 填默认字面量', () => {
    const col = createTokenCollection('U');
    const tok = createToken('n/a', 'number', col.modes);
    tok.values.light = { kind: 'literal', value: 9 };
    col.tokens = [tok];
    const next = addModeToCollection([col], col.id, '品牌');
    expect(next).not.toBeNull();
    expect(next![0]!.modes.some(m => m.name === '品牌')).toBe(true);
    const modeId = next![0]!.modes.find(m => m.name === '品牌')!.id;
    expect(next![0]!.tokens[0]!.values[modeId]).toEqual({ kind: 'literal', value: 9 });
  });

  it('scrubTokenBinding / scrubDocumentTokenBindings', () => {
    const dead = new Set(['tok_x']);
    expect(scrubTokenBinding({ fillTokenId: 'tok_x', strokeTokenId: 'tok_ok' }, dead)).toEqual({
      strokeTokenId: 'tok_ok'
    });
    expect(scrubTokenBinding({ fillTokenId: 'tok_x' }, dead)).toBeUndefined();
    const pages = [{ components: [{ tokenBindings: { fillTokenId: 'tok_x' } }] }];
    expect(scrubDocumentTokenBindings(pages, dead)).toBe(true);
    expect(pages[0]!.components[0]!.tokenBindings).toBeUndefined();
  });

  it('aliasCandidates 跨集合', () => {
    const a = createTokenCollection('A');
    const b = createTokenCollection('B');
    const ta = createToken('c/a', 'color', a.modes);
    const tb = createToken('c/b', 'color', b.modes);
    a.tokens = [ta];
    b.tokens = [tb];
    const list = aliasCandidates([a, b], tb.id, 'color');
    expect(list.map(x => x.id)).toEqual([ta.id]);
  });

  it('collectEditorModes 去重保序', () => {
    const a = createTokenCollection('A');
    const b = createTokenCollection('B');
    b.modes = [
      { id: 'light', name: '浅色' },
      { id: 'brand', name: '品牌' }
    ];
    expect(collectEditorModes([a, b]).map(m => m.id)).toEqual(['light', 'dark', 'brand']);
  });
});
