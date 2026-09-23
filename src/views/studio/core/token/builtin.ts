/**
 * 内置变量集合（文档 07 §4.5）。只读集合可改值，面板不提供删除。
 * 20260919-chenweihua
 */

import type { TokenCollection } from '../../types/token';

function color(light: string, dark: string) {
  return {
    light: { kind: 'literal' as const, value: light },
    dark: { kind: 'literal' as const, value: dark }
  };
}

function num(value: number) {
  return {
    light: { kind: 'literal' as const, value },
    dark: { kind: 'literal' as const, value }
  };
}

export const BUILTIN_COLLECTION_ID = 'col_builtin';

/** 内置 token 固定 id，禁止删除。20260923-chenweihua */
export const BUILTIN_TOKEN_IDS: ReadonlySet<string> = new Set([
  'tok_bg_default',
  'tok_bg_surface',
  'tok_text_primary',
  'tok_text_secondary',
  'tok_accent',
  'tok_danger',
  'tok_radius_sm',
  'tok_radius_md',
  'tok_spacing_base'
]);

export function isBuiltinTokenId(tokenId: string): boolean {
  return BUILTIN_TOKEN_IDS.has(tokenId);
}

export function builtinTokenCollection(): TokenCollection {
  return {
    id: BUILTIN_COLLECTION_ID,
    name: '内置',
    readonly: true,
    modes: [
      { id: 'light', name: '浅色' },
      { id: 'dark', name: '深色' }
    ],
    tokens: [
      { id: 'tok_bg_default', name: 'color/bg/default', type: 'color', values: color('#ffffff', '#1e1e1e') },
      { id: 'tok_bg_surface', name: 'color/bg/surface', type: 'color', values: color('#f5f5f5', '#2c2c2c') },
      { id: 'tok_text_primary', name: 'color/text/primary', type: 'color', values: color('#1e1e1e', '#ffffff') },
      { id: 'tok_text_secondary', name: 'color/text/secondary', type: 'color', values: color('#757575', '#b3b3b3') },
      { id: 'tok_accent', name: 'color/accent', type: 'color', values: color('#0d99ff', '#0d99ff') },
      { id: 'tok_danger', name: 'color/danger', type: 'color', values: color('#f24822', '#f24822') },
      { id: 'tok_radius_sm', name: 'radius/sm', type: 'radius', values: num(4) },
      { id: 'tok_radius_md', name: 'radius/md', type: 'radius', values: num(6) },
      { id: 'tok_spacing_base', name: 'spacing/base', type: 'spacing', values: num(8) }
    ]
  };
}
