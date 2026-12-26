/* eslint-disable no-script-url -- 用例必须构造真实的攻击载荷（含 javascript: 字面量）验证拦截 */
import { type RouteRecordRaw, type Router, createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';
import { AI_PERMS } from '../../perms';
import { collectNavigateWhitelist, guardAiNavigate, parseInternalPath } from '../navigateGuard';
import type { NavigateGuardDeps } from '../navigateGuard';

const Stub = { render: () => null };

/** 用真实 vue-router 实例驱动白名单与 meta 校验，避免 mock 掉路由表导致断言失真 */
const ROUTES: RouteRecordRaw[] = [
  { path: '/home', name: 'home', component: Stub },
  { path: '/workspace', name: 'workspace', component: Stub },
  { path: '/ai/dashboard', name: 'ai_dashboard', component: Stub },
  { path: '/ai/knowledge', name: 'ai_knowledge', component: Stub },
  {
    path: '/admin',
    name: 'admin',
    component: Stub,
    meta: { title: 'Admin', roles: ['admin', 'super-admin'] }
  },
  {
    path: '/finance',
    name: 'finance',
    component: Stub,
    meta: { title: 'Finance', permissions: ['finance:view'] }
  },
  {
    path: '/legacy-perms',
    name: 'legacy_perms',
    component: Stub,
    meta: { title: 'LegacyPerms', perms: ['legacy:view'] }
  },
  { path: '/login', name: 'login', component: Stub },
  { path: '/403', name: '403', component: Stub },
  {
    path: '/iframe-page',
    name: 'iframe_page',
    component: Stub,
    meta: { title: 'IframePage', href: 'https://example.com/embed' }
  },
  { path: '/detail/:id', name: 'detail', component: Stub }
];

function createTestRouter(): Router {
  return createRouter({ history: createMemoryHistory(), routes: ROUTES });
}

interface DepOptions {
  perms?: string[];
  roles?: string[];
}

function createDeps(router: Router, options: DepOptions = {}): NavigateGuardDeps {
  const perms = new Set(options.perms ?? []);
  const roles = new Set(options.roles ?? []);
  return {
    router,
    hasAuth: codes => (Array.isArray(codes) ? codes : [codes]).every(code => perms.has(code)),
    hasRole: codes => (Array.isArray(codes) ? codes : [codes]).some(role => roles.has(role))
  };
}

describe('parseInternalPath', () => {
  it('接受站内绝对路径并保留 query/hash', () => {
    expect(parseInternalPath('/home?tab=1#sec')).toEqual({
      pathname: '/home',
      fullPath: '/home?tab=1#sec'
    });
    expect(parseInternalPath('/workspace/')).toEqual({ pathname: '/workspace', fullPath: '/workspace/' });
  });

  it.each([
    ['', '空串'],
    ['home', '缺少前导 /'],
    ['//evil.com', '协议相对地址'],
    ['https://evil.com/x', 'https 外链'],
    ['http://evil.com', 'http 外链'],
    ['javascript:alert(1)', 'javascript 伪协议'],
    ['data:text/html,<script>alert(1)</script>', 'data 伪协议'],
    ['vbscript:msgbox(1)', 'vbscript 伪协议'],
    ['/home\\evil', '反斜杠'],
    ['/ho\nme', '控制字符']
  ])('拒绝非法路径 %s（%s）', input => {
    expect(parseInternalPath(input)).toBeNull();
  });
});

describe('collectNavigateWhitelist', () => {
  it('从真实路由表派生白名单，排除登录/异常/外链/动态参数路由', () => {
    const whitelist = collectNavigateWhitelist(createTestRouter());
    expect(whitelist.has('/home')).toBe(true);
    expect(whitelist.has('/admin')).toBe(true);
    expect(whitelist.has('/ai/knowledge')).toBe(true);
    expect(whitelist.has('/login')).toBe(false);
    expect(whitelist.has('/403')).toBe(false);
    expect(whitelist.has('/iframe-page')).toBe(false);
    expect(whitelist.has('/detail/:id')).toBe(false);
  });
});

describe('guardAiNavigate · E-SEC', () => {
  it('拒绝所有非站内 / 伪协议 / 控制字符路径', () => {
    const deps = createDeps(createTestRouter());
    for (const input of [
      'https://evil.com/x',
      'http://evil.com',
      '//evil.com',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      '/home\\evil',
      '/ho\tme'
    ]) {
      const result = guardAiNavigate(input, deps);
      expect(result.ok, `路径 ${JSON.stringify(input)} 应被拒绝`).toBe(false);
      if (!result.ok) expect(result.reason).toContain('仅允许跳转到站内');
    }
  });

  it('拒绝空路径', () => {
    const result = guardAiNavigate('   ', createDeps(createTestRouter()));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('不能为空');
  });

  it('拒绝不在路由白名单内的站内路径与动态参数路由', () => {
    const deps = createDeps(createTestRouter());
    for (const path of ['/not-registered', '/detail/123', '/d2/meeting']) {
      const result = guardAiNavigate(path, deps);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.reason).toContain('不在当前路由白名单内');
    }
  });

  it('拒绝登录页、异常页与带 meta.href 的外部 iframe 路由', () => {
    const deps = createDeps(createTestRouter());
    const login = guardAiNavigate('/login', deps);
    expect(login.ok).toBe(false);
    if (!login.ok) expect(login.reason).toContain('登录页');

    const errorPage = guardAiNavigate('/403', deps);
    expect(errorPage.ok).toBe(false);

    const iframe = guardAiNavigate('/iframe-page', deps);
    expect(iframe.ok).toBe(false);
    if (!iframe.ok) expect(iframe.reason).toMatch(/白名单|外部链接/);
  });

  it('meta.roles 不满足时拒绝，满足时放行', () => {
    const router = createTestRouter();
    const denied = guardAiNavigate('/admin', createDeps(router, { roles: ['staff'] }));
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.reason).toContain('角色');

    const allowed = guardAiNavigate('/admin', createDeps(router, { roles: ['admin'] }));
    expect(allowed.ok).toBe(true);
    if (allowed.ok) {
      expect(allowed.path).toBe('/admin');
      expect(allowed.routeName).toBe('admin');
    }
  });

  it('meta.permissions 不满足时拒绝，满足时放行', () => {
    const router = createTestRouter();
    const denied = guardAiNavigate('/finance', createDeps(router, { perms: [] }));
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.reason).toContain('权限');

    const allowed = guardAiNavigate('/finance', createDeps(router, { perms: ['finance:view'] }));
    expect(allowed.ok).toBe(true);
  });

  it('兼容 meta.perms 声明的不满足/满足两种情况', () => {
    const router = createTestRouter();
    const denied = guardAiNavigate('/legacy-perms', createDeps(router));
    expect(denied.ok).toBe(false);
    const allowed = guardAiNavigate('/legacy-perms', createDeps(router, { perms: ['legacy:view'] }));
    expect(allowed.ok).toBe(true);
  });

  it('AI 管理域路径按列表权限点二次校验（路由存在 ≠ 有权限）', () => {
    const router = createTestRouter();
    const deniedKnowledge = guardAiNavigate('/ai/knowledge', createDeps(router));
    expect(deniedKnowledge.ok).toBe(false);
    if (!deniedKnowledge.ok) expect(deniedKnowledge.reason).toContain(AI_PERMS.knowledgeList.code);

    const allowedKnowledge = guardAiNavigate(
      '/ai/knowledge',
      createDeps(router, { perms: [AI_PERMS.knowledgeList.code] })
    );
    expect(allowedKnowledge.ok).toBe(true);

    const deniedDashboard = guardAiNavigate(
      '/ai/dashboard',
      createDeps(router, { perms: [AI_PERMS.knowledgeList.code] })
    );
    expect(deniedDashboard.ok).toBe(false);
    if (!deniedDashboard.ok) expect(deniedDashboard.reason).toContain(AI_PERMS.overviewList.code);

    const allowedDashboard = guardAiNavigate(
      '/ai/dashboard',
      createDeps(router, { perms: [AI_PERMS.overviewList.code] })
    );
    expect(allowedDashboard.ok).toBe(true);
  });

  it('合法站内路径放行并返回规范化 path/fullPath/routeName', () => {
    const deps = createDeps(createTestRouter());
    const result = guardAiNavigate('/home?tab=1#sec', deps);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.path).toBe('/home');
      expect(result.fullPath).toBe('/home?tab=1#sec');
      expect(result.routeName).toBe('home');
    }

    const trailing = guardAiNavigate('/workspace/', deps);
    expect(trailing.ok).toBe(true);
    if (trailing.ok) expect(trailing.path).toBe('/workspace');
  });
});
