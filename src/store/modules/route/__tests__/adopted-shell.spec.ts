import { describe, expect, it } from 'vitest';
import type { ElegantConstRoute } from '@elegant-router/types';
import { mergeAdoptedShellRoute } from '../adopted-shell';

function shell(): ElegantConstRoute {
  return {
    name: 'answer',
    path: '/answer',
    component: 'layout.base$view.answerShell',
    meta: { title: '问答', icon: 'mdi:help-circle', order: 5 },
    children: [{ name: 'answer_index', path: '', component: 'view.answer_index', meta: { title: '问答首页' } }]
  } as unknown as ElegantConstRoute;
}

function backend(hidden: boolean | undefined): ElegantConstRoute {
  return {
    name: 'answer',
    path: 'answer',
    component: '_business/answer/index',
    meta: { title: '企业问答', icon: 'mdi:chat-question', roles: [] },
    ...(hidden === undefined ? {} : { hidden })
  } as unknown as ElegantConstRoute;
}

describe('mergeAdoptedShellRoute', () => {
  it('后端 visible=1（hidden=true）时采纳后仍隐藏', () => {
    const merged = mergeAdoptedShellRoute(shell(), backend(true));
    expect(merged.meta?.hideInMenu).toBe(true);
  });

  it('后端 visible=0（hidden 缺省/false）时正常显示', () => {
    expect(mergeAdoptedShellRoute(shell(), backend(undefined)).meta?.hideInMenu).toBe(false);
    expect(mergeAdoptedShellRoute(shell(), backend(false)).meta?.hideInMenu).toBe(false);
  });

  it('保留外壳组件与子路由，标题/图标以后端菜单为准', () => {
    const merged = mergeAdoptedShellRoute(shell(), backend(undefined));
    expect(merged.path).toBe('/answer');
    expect(merged.component).toBe('layout.base$view.answerShell');
    expect(merged.children).toHaveLength(1);
    expect(merged.meta?.title).toBe('企业问答');
    expect(merged.meta?.icon).toBe('mdi:chat-question');
    expect(merged.meta?.constant).toBe(true);
  });
});
