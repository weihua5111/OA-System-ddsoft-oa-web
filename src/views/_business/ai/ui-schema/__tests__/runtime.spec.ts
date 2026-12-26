/* eslint-disable no-script-url -- 用例必须构造真实的攻击载荷（含 javascript: 字面量）验证拦截 */
import { describe, expect, it } from 'vitest';
import type { UiSchemaView } from '@/types/api/ui-schema';
import {
  buildFallbackResolution,
  getUiSchemaContract,
  listUiSchemaContracts,
  resolveUiSchemaFromViews,
  validateUiSchemaNode
} from '../runtime';

const validSchema = {
  component: 'page',
  title: 'AI 原生工作台',
  fallbackRoute: '/collab-task/workbench',
  children: [
    {
      component: 'section',
      title: '概览',
      children: [
        { component: 'stat', label: '待办数', value: 3 },
        { component: 'text', text: '说明文本' },
        { component: 'table', title: '列表', columns: ['name'], rows: [{ name: '任务一' }] }
      ]
    },
    {
      component: 'form',
      children: [
        { component: 'input', name: 'keyword', label: '关键词', placeholder: '请输入' },
        {
          component: 'select',
          name: 'status',
          label: '状态',
          options: [
            { label: '全部', value: 'ALL' },
            { label: '已完成', value: 'DONE' }
          ]
        },
        {
          component: 'button',
          label: '交给智能体执行',
          action: 'agent.task.create',
          payload: { goal: '创建一个任务' },
          fallbackRoute: '/collab-task/lifecycle/create'
        }
      ]
    },
    {
      component: 'tabs',
      title: '标签页',
      items: [
        { component: 'section', title: '标签一', children: [{ component: 'text', text: '内容一' }] },
        {
          component: 'section',
          title: '标签二',
          children: [{ component: 'chart', title: '趋势', data: [{ label: '周一', value: 2 }] }]
        }
      ]
    }
  ]
};

function schemaWith(node: Record<string, unknown>) {
  return { component: 'page', children: [node] };
}

describe('validateUiSchemaNode · 白名单与注入拦截', () => {
  it('合法白名单 schema 通过校验', () => {
    const result = validateUiSchemaNode(validSchema);
    expect(result).toEqual({ ok: true, issues: [] });
  });

  it('未知组件类型不在白名单内（触发降级）', () => {
    const result = validateUiSchemaNode(schemaWith({ component: 'iframe', title: 'x' }));
    expect(result.ok).toBe(false);
    expect(result.issues.some(issue => issue.message.includes('未知组件类型'))).toBe(true);
  });

  it('禁止 on* 事件字段与 html/innerHTML/srcDoc/iframe 字段', () => {
    for (const key of [
      'onClick',
      'onerror',
      'html',
      'innerHTML',
      'dangerouslySetInnerHTML',
      'srcDoc',
      'srcdoc',
      'iframe'
    ]) {
      const result = validateUiSchemaNode(schemaWith({ component: 'text', [key]: 'x' }));
      expect(result.ok, `字段 ${key} 应被拒绝`).toBe(false);
      expect(result.issues.some(issue => issue.message === '包含禁止字段')).toBe(true);
    }
  });

  it('属性白名单外的字段（href/src/style/class）被拒绝', () => {
    for (const key of ['href', 'src', 'style', 'class', 'formaction', 'xlink:href', 'data-url']) {
      const result = validateUiSchemaNode(schemaWith({ component: 'text', [key]: 'https://evil.example/a' }));
      expect(result.ok, `字段 ${key} 应被拒绝`).toBe(false);
    }
  });

  it('危险字符串（脚本/伪协议/外链/协议相对地址）在任意嵌套字段都被拒绝', () => {
    const payloads = [
      '<script>alert(1)</script>',
      'javascript:alert(1)',
      'https://evil.example/x',
      'http://evil.example/x',
      '//evil.example/x',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      '<iframe src="https://evil.example">'
    ];
    for (const payload of payloads) {
      expect(validateUiSchemaNode(schemaWith({ component: 'text', text: payload })).ok, payload).toBe(false);
      expect(
        validateUiSchemaNode(
          schemaWith({ component: 'button', label: '执行', action: 'none', payload: { nested: { goal: payload } } })
        ).ok,
        `payload 嵌套 ${payload}`
      ).toBe(false);
      expect(
        validateUiSchemaNode({
          component: 'page',
          children: [
            {
              component: 'tabs',
              items: [{ title: payload, children: [{ component: 'text', text: 'ok' }] }]
            }
          ]
        }).ok,
        `tabs.items.title ${payload}`
      ).toBe(false);
    }
  });

  it('动作不在白名单内被拒绝', () => {
    const result = validateUiSchemaNode(schemaWith({ component: 'button', label: '执行', action: 'evil.exec' }));
    expect(result.ok).toBe(false);
    expect(result.issues.some(issue => issue.message.includes('不在白名单内'))).toBe(true);

    const allowed = validateUiSchemaNode(
      schemaWith({ component: 'button', label: '执行', action: 'knowledge.search' })
    );
    expect(allowed.ok).toBe(true);
  });

  it('page 缺少 children 数组被拒绝', () => {
    const result = validateUiSchemaNode({ component: 'page', title: '空页' });
    expect(result.ok).toBe(false);
    expect(result.issues.some(issue => issue.message.includes('缺少 children'))).toBe(true);
  });

  it('非对象节点被拒绝', () => {
    expect(validateUiSchemaNode(null).ok).toBe(false);
    expect(validateUiSchemaNode('page').ok).toBe(false);
    expect(validateUiSchemaNode([]).ok).toBe(false);
  });
});

describe('resolveUiSchemaFromViews · fallback 解析', () => {
  const makeView = (overrides: Partial<UiSchemaView> = {}): UiSchemaView => ({
    viewId: 1,
    name: 'd2-meeting',
    version: 1,
    status: 'PUBLISHED',
    pinned: false,
    invalidated: false,
    schema: validSchema,
    fallbackRoute: '/d2/meeting',
    ...overrides
  });

  it('无视图时降级到前端核对过的真实经典路由（不使用后端不存在的 /d2/meeting）', () => {
    const resolution = resolveUiSchemaFromViews('d2-meeting', []);
    expect(resolution.source).toBe('fallback');
    expect(resolution.fallbackRoute).toBe('/meeting-center/meeting');
    expect(resolution.fallbackComponent).toBe('src/views/meeting-center/meeting.vue');
    expect(resolution.fallbackComponentExists).toBe(true);
  });

  it('仅存在未发布视图时降级并写明原因', () => {
    const resolution = resolveUiSchemaFromViews('d2-meeting', [makeView({ status: 'DRAFT' })]);
    expect(resolution.source).toBe('fallback');
    expect(resolution.reason).toContain('未发布');
  });

  it('视图 schema 非法时降级并写明第一条问题', () => {
    const view = makeView({ schema: { component: 'page', children: [{ component: 'script' }] } });
    const resolution = resolveUiSchemaFromViews('d2-meeting', [view]);
    expect(resolution.source).toBe('fallback');
    expect(resolution.reason).toContain('校验未通过');
    expect(resolution.reason).toContain('未知组件类型');
  });

  it('已发布且 schema 合法时返回 persisted，降级路由仍取前端核对过的真实路径', () => {
    const resolution = resolveUiSchemaFromViews('d2-meeting', [makeView()]);
    expect(resolution.source).toBe('persisted');
    expect(resolution.viewId).toBe(1);
    expect(resolution.schema).toBeTruthy();
    expect(resolution.fallbackRoute).toBe('/meeting-center/meeting');
  });

  it('无经典降级路径的契约降级后不伪造路由与组件', () => {
    const resolution = buildFallbackResolution('d3-desktop-sync', '视图缺失');
    expect(resolution.fallbackRoute).toBeNull();
    expect(resolution.fallbackComponent).toBeNull();
    expect(resolution.fallbackComponentExists).toBe(false);
    expect(resolution.contract?.fallbackStatus).toBe('missing');
    expect(resolution.contract?.disposition).toContain('无经典降级路径');
  });

  it('对照表覆盖 32 份契约，且 ready 条目路由/组件均非空', () => {
    const contracts = listUiSchemaContracts();
    expect(contracts).toHaveLength(32);
    for (const contract of contracts) {
      if (contract.fallbackStatus === 'ready') {
        expect(contract.fallbackClassicRoute, contract.uiSchemaId).toBeTruthy();
        expect(contract.classicRouteExistsInRouter, contract.uiSchemaId).toBe(true);
        expect(contract.fallbackComponent, contract.uiSchemaId).toBeTruthy();
        expect(contract.fallbackComponentExists, contract.uiSchemaId).toBe(true);
      } else {
        expect(contract.fallbackClassicRoute, contract.uiSchemaId).toBeNull();
        expect(contract.fallbackComponent, contract.uiSchemaId).toBeNull();
        expect(contract.disposition, contract.uiSchemaId).toContain('无经典降级路径');
      }
    }
    expect(getUiSchemaContract('d3-form-perm')?.fallbackStatus).toBe('missing');
    expect(getUiSchemaContract('d8-knowledge-policy')?.fallbackClassicRoute).toBe('/ai/knowledge');
  });
});
