import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { defineComponent, h, nextTick } from 'vue';
import { requestOpenModuleAiEntry } from '../entryBridge';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STUDIO_EDITOR_PATH, studioEditorPath } from '@/views/studio/route';
import {
  ACTION_WHITELIST,
  MODULE_AI_NATIVE_CONFIGS,
  STUDIO_AI_ACTIONS,
  STUDIO_AI_BINDINGS,
  STUDIO_AI_CARD_SCHEMA,
  STUDIO_COMPONENT_WHITELIST,
  findModuleConfigByRoute,
  projectStudioCardSchema,
  resolveStudioEditorRoute,
  resolveStudioFallbackRoute
} from '../index';

const mocks = vi.hoisted(() => ({
  invokeAction: vi.fn(),
  confirmActionHitl: vi.fn(),
  push: vi.fn(() => Promise.resolve())
}));

const routeState: { path: string; params?: Record<string, unknown>; query?: Record<string, unknown> } = {
  path: '/studio/editor/55',
  params: { projectId: '55' },
  query: {}
};

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ push: mocks.push })
}));

vi.mock('@/service/api/ai-action', () => ({
  invokeAction: mocks.invokeAction,
  createActionRequestKey: () => 'rk-studio-1',
  confirmActionHitl: mocks.confirmActionHitl
}));

const NButtonStub = defineComponent({
  name: 'NButton',
  props: { disabled: Boolean, loading: Boolean, type: String, size: String, secondary: Boolean },
  emits: ['click'],
  setup(_, { slots, attrs, emit }) {
    return () =>
      h(
        'button',
        {
          ...attrs,
          type: 'button',
          onClick: () => emit('click')
        },
        slots.default?.()
      );
  }
});

const NInputStub = defineComponent({
  name: 'NInput',
  props: { value: String, size: String, placeholder: String },
  emits: ['update:value'],
  setup(props, { emit, attrs }) {
    return () =>
      h('input', {
        ...attrs,
        value: props.value,
        placeholder: props.placeholder,
        onInput: (event: Event) => emit('update:value', (event.target as HTMLInputElement).value)
      });
  }
});

const NCardStub = defineComponent({
  name: 'NCard',
  props: { size: String },
  setup(_, { slots, attrs }) {
    return () => h('div', { ...attrs, class: 'n-card' }, [slots.header?.(), slots.default?.()]);
  }
});

const NTagStub = defineComponent({
  name: 'NTag',
  props: { type: String, size: String, bordered: Boolean },
  setup(_, { slots, attrs }) {
    return () => h('span', { ...attrs, class: 'n-tag' }, slots.default?.());
  }
});

const NSpaceStub = defineComponent({
  name: 'NSpace',
  props: { size: [Number, String], wrap: Boolean },
  setup(_, { slots, attrs }) {
    return () => h('div', { ...attrs, class: 'n-space' }, slots.default?.());
  }
});

const NAlertStub = defineComponent({
  name: 'NAlert',
  props: { type: String, title: String, bordered: Boolean },
  setup(props, { slots, attrs }) {
    return () =>
      h('div', { ...attrs, class: 'n-alert', role: 'alert' }, [
        props.title ? h('strong', props.title) : null,
        slots.default?.()
      ]);
  }
});

const NSwitchStub = defineComponent({
  name: 'NSwitch',
  props: { value: Boolean, size: String },
  emits: ['update:value'],
  setup(props, { emit }) {
    return () =>
      h('input', {
        type: 'checkbox',
        checked: props.value,
        onChange: (event: Event) => emit('update:value', (event.target as HTMLInputElement).checked)
      });
  }
});

const NDrawerStub = defineComponent({
  name: 'NDrawer',
  props: { show: Boolean, width: [Number, String], placement: String, displayDirective: String },
  setup(props, { slots }) {
    return () => (props.show ? h('div', { class: 'stub-drawer' }, slots.default?.()) : null);
  }
});

const NDrawerContentStub = defineComponent({
  name: 'NDrawerContent',
  props: { title: String, nativeScrollbar: Boolean, closable: Boolean },
  setup(props, { slots }) {
    return () => h('div', { class: 'stub-drawer-content' }, [h('div', props.title), slots.default?.()]);
  }
});

const stubs = {
  NButton: NButtonStub,
  NInput: NInputStub,
  NCard: NCardStub,
  NTag: NTagStub,
  NSpace: NSpaceStub,
  NAlert: NAlertStub,
  NSwitch: NSwitchStub,
  NDrawer: NDrawerStub,
  NDrawerContent: NDrawerContentStub
};

function brokenSchemaWithoutActions(): unknown {
  return {
    ...STUDIO_AI_CARD_SCHEMA,
    components: STUDIO_AI_CARD_SCHEMA.components.map(component =>
      component.type === 'ActionBar' ? { type: 'ActionBar', actions: [] } : component
    )
  };
}

describe('Studio 模块注册与白名单契约投影', () => {
  it('studio 模块注册进 MODULE_AI_NATIVE_CONFIGS 且路由前缀与经典回退路由命中', () => {
    const studio = MODULE_AI_NATIVE_CONFIGS.find(config => config.moduleId === 'studio');
    expect(studio).toBeTruthy();
    expect(studio?.uiSchemaId).toBe('studio-ai-assistant');
    expect(studio?.featureId).toBe('STUDIO-AI-ASSISTANT');
    expect(studio?.classicRoute).toBe('/studio/editor/:projectId');
    expect(studio?.classicComponent).toBe('src/views/studio/editor/index.vue');
    expect(studio?.routePrefixes).toContain('/studio');
    expect(findModuleConfigByRoute('/studio')?.moduleId).toBe('studio');
    expect(findModuleConfigByRoute('/studio/editor/123')?.moduleId).toBe('studio');
    for (const intent of studio!.intents) {
      expect(ACTION_WHITELIST as readonly string[], intent.action).toContain(intent.action);
    }
  });

  it('契约镜像与 spec v2.0.0 对齐：十一个白名单组件与 22 条已注册动作绑定', () => {
    expect(STUDIO_COMPONENT_WHITELIST).toEqual([
      'TaskCard',
      'PlanCard',
      'ProgressCard',
      'DiffCard',
      'DiffPreview',
      'MetricCards',
      'ActionBar',
      'ConfirmCard',
      'StatusChip',
      'ErrorCard',
      'HistoryList'
    ]);
    expect(STUDIO_AI_CARD_SCHEMA.version).toBe('2.0.0');
    expect(STUDIO_AI_CARD_SCHEMA.components.map(component => component.type)).toEqual([
      'TaskCard',
      'PlanCard',
      'ProgressCard',
      'DiffCard',
      'DiffPreview',
      'MetricCards',
      'ActionBar',
      'ConfirmCard',
      'StatusChip',
      'ErrorCard',
      'HistoryList'
    ]);
    expect(STUDIO_AI_ACTIONS).toHaveLength(22);
    expect(new Set(STUDIO_AI_ACTIONS).size).toBe(22);
    for (const action of STUDIO_AI_ACTIONS) {
      expect(ACTION_WHITELIST as readonly string[], action).toContain(action);
    }
    expect(STUDIO_AI_BINDINGS.fallback).toBe('/studio/editor/:projectId');

    const projection = projectStudioCardSchema();
    expect(projection.valid).toBe(true);
    expect(projection.errors).toEqual([]);
    expect(projection.components).toHaveLength(11);
    expect(projection.fallbackRoute).toBe('/studio/editor/:projectId');
    expect(projection.actions).toContain('studio.ai.draft.apply');
    expect(projection.actions).toContain('studio.ai.draft.rollback');
    expect(projection.actions).toContain('studio.page.patch');
  });

  it('白名单外组件不渲染，契约缺字段/未登记动作/非法 fallback 均判定走 fallback', () => {
    const withUnknown = {
      ...STUDIO_AI_CARD_SCHEMA,
      components: [...STUDIO_AI_CARD_SCHEMA.components, { type: 'IframeCard', source: 'studio.ai.draft.detail' }]
    };
    const filtered = projectStudioCardSchema(withUnknown);
    expect(filtered.valid).toBe(true);
    expect(filtered.skipped).toEqual(['IframeCard']);
    expect(filtered.components).toHaveLength(11);
    expect(filtered.components.some(component => component.type === 'IframeCard')).toBe(false);

    const missingFields = projectStudioCardSchema({
      ...STUDIO_AI_CARD_SCHEMA,
      components: STUDIO_AI_CARD_SCHEMA.components.map(component =>
        component.type === 'TaskCard' ? { type: 'TaskCard', source: 'studio.ai.draft.detail' } : component
      )
    });
    expect(missingFields.valid).toBe(false);
    expect(missingFields.components).toEqual([]);
    expect(missingFields.errors.some(error => error.includes('fields required'))).toBe(true);

    const unregisteredAction = projectStudioCardSchema({
      ...STUDIO_AI_CARD_SCHEMA,
      components: STUDIO_AI_CARD_SCHEMA.components.map(component =>
        component.type === 'ActionBar'
          ? { type: 'ActionBar', actions: ['studio.ai.draft.apply', 'studio.system.delete'] }
          : component
      )
    });
    expect(unregisteredAction.valid).toBe(false);
    expect(unregisteredAction.errors.some(error => error.includes('action not bound: studio.system.delete'))).toBe(true);

    const badFallback = projectStudioCardSchema({
      ...STUDIO_AI_CARD_SCHEMA,
      fallback: { classicRoute: 'https://evil.example', component: 'x' }
    });
    expect(badFallback.valid).toBe(false);
    expect(badFallback.errors).toContain('root.fallback.classicRoute required or invalid');
    expect(badFallback.fallbackRoute).toBe('/studio/editor/:projectId');
  });

  it('fallback.classicRoute 解析为真实经典编辑器地址，回退组件真实存在', () => {
    expect(resolveStudioFallbackRoute()).toBe('/studio');
    expect(resolveStudioFallbackRoute('/studio/editor/:projectId', { projectId: '42' })).toBe('/studio/editor/42');
    expect(resolveStudioFallbackRoute('/studio/editor/:projectId', { projectId: 'a b' })).toBe('/studio/editor/a%20b');
    expect(resolveStudioFallbackRoute('/studio/editor/:projectId', {})).toBe('/studio');
    expect(resolveStudioEditorRoute('42')).toBe('/studio/editor/42');
    expect(resolveStudioEditorRoute('')).toBe('/studio');
    expect(resolveStudioFallbackRoute('https://evil.example', { projectId: '42' })).toBe('/studio/editor/42');

    expect(STUDIO_AI_CARD_SCHEMA.fallback.classicRoute).toBe(`${STUDIO_EDITOR_PATH}/:projectId`);
    expect(resolveStudioFallbackRoute(STUDIO_AI_CARD_SCHEMA.fallback.classicRoute, { projectId: '42' })).toBe(
      studioEditorPath('42')
    );
    expect(resolve(process.cwd(), STUDIO_AI_CARD_SCHEMA.fallback.component).replace(/\\/g, '/')).toContain(
      'src/views/studio/editor/index.vue'
    );
    expect(existsSync(resolve(process.cwd(), STUDIO_AI_CARD_SCHEMA.fallback.component))).toBe(true);
  });
});

describe('Studio 白名单卡片组件渲染与 Action 绑定', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
    localStorage.clear();
    routeState.path = '/studio/editor/55';
    routeState.params = { projectId: '55' };
    routeState.query = {};
  });

  it('按契约渲染十一个白名单组件，动作栏绑定 7 条已注册动作', async () => {
    const { default: StudioAiTaskCards } = await import('../studio/StudioAiTaskCards.vue');
    const schema = {
      ...STUDIO_AI_CARD_SCHEMA,
      components: [...STUDIO_AI_CARD_SCHEMA.components, { type: 'UnknownWidget', actions: ['studio.page.patch'] }]
    };
    const wrapper = mount(StudioAiTaskCards, {
      props: { projectId: '55', schema },
      global: { stubs }
    });
    const rendered = wrapper.findAll('[data-component]').map(node => node.attributes('data-component'));
    expect(rendered).toEqual([
      'StatusChip',
      'TaskCard',
      'PlanCard',
      'ProgressCard',
      'MetricCards',
      'DiffCard',
      'DiffPreview',
      'HistoryList',
      'ErrorCard',
      'ActionBar',
      'ConfirmCard'
    ]);
    expect(wrapper.find('.st-skipped').text()).toContain('UnknownWidget');
    const actionCodes = wrapper.findAll('[data-action]').map(node => node.attributes('data-action'));
    expect(actionCodes).toEqual([
      'studio.ai.draft.list',
      'studio.ai.draft.detail',
      'studio.ai.draft.apply',
      'studio.ai.draft.rollback',
      'studio.page.patch',
      'studio.page.create',
      'studio.page.update'
    ]);
    wrapper.unmount();
  });

  it('点击查询草稿详情经统一 Action 执行器调用，回执驱动 TaskCard/DiffPreview/StatusChip', async () => {
    const { default: StudioAiTaskCards } = await import('../studio/StudioAiTaskCards.vue');
    mocks.invokeAction.mockResolvedValue({
      status: 'SUCCESS',
      invocationId: 21,
      result: {
        draftId: '1024',
        pageId: 'p1',
        status: 'DRAFT',
        baseRevision: 5,
        appliedRevision: null,
        rollbackVersionId: null,
        preview: { added: ['提交按钮'] }
      }
    });
    const wrapper = mount(StudioAiTaskCards, {
      props: { projectId: '55', draftId: '1024' },
      global: { stubs }
    });
    await wrapper.find('button[data-action="studio.ai.draft.detail"]').trigger('click');
    await flushPromises();
    expect(mocks.invokeAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'studio.ai.draft.detail', args: { draftId: '1024' }, requestKey: 'rk-studio-1' })
    );
    expect(wrapper.find('[data-field="draftId"]').text()).toBe('1024');
    expect(wrapper.find('.sc-status').text()).toContain('DRAFT');
    expect(wrapper.find('.sd-diff-body').text()).toContain('added');
    expect(wrapper.find('[data-field="appliedRevision"]').text()).toBe('—');
    wrapper.unmount();
  });

  it('点击应用草稿进入 PENDING_CONFIRMATION，ConfirmCard 批准后以 confirmCode 与同一 requestKey 重放', async () => {
    const { default: StudioAiTaskCards } = await import('../studio/StudioAiTaskCards.vue');
    mocks.invokeAction
      .mockResolvedValueOnce({
        status: 'PENDING_CONFIRMATION',
        hitlId: 88,
        confirmCode: 'HITL-X',
        risk: 'L2',
        state: 'WAIT_CONFIRM',
        dualReviewRequired: true,
        confirmCard: {
          displayName: '应用 AI 生成草稿',
          businessDefinition: '应用草稿并创建版本快照',
          parameters: { draftId: '1024' }
        }
      })
      .mockResolvedValueOnce({
        status: 'SUCCESS',
        invocationId: 22,
        result: { draftId: '1024', pageId: 'p1', status: 'APPLIED', revision: 6 }
      });
    mocks.confirmActionHitl.mockResolvedValue({ state: 'APPROVED' });

    const wrapper = mount(StudioAiTaskCards, {
      props: { projectId: '55', draftId: '1024' },
      global: { stubs }
    });
    await wrapper.find('button[data-action="studio.ai.draft.apply"]').trigger('click');
    await flushPromises();

    expect(mocks.invokeAction).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ action: 'studio.ai.draft.apply', args: { draftId: '1024' }, requestKey: 'rk-studio-1' })
    );
    const confirmText = wrapper.find('[data-component="ConfirmCard"]').text();
    expect(confirmText).toContain('确认单 88');
    expect(confirmText).toContain('应用 AI 生成草稿');
    expect(confirmText).toContain('需要双人复核');

    await wrapper.find('button[data-role="confirm-approve"]').trigger('click');
    await flushPromises();
    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(88, 'APPROVE', true);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(2);
    expect(mocks.invokeAction).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        action: 'studio.ai.draft.apply',
        args: { draftId: '1024' },
        requestKey: 'rk-studio-1',
        confirmCode: 'HITL-X'
      })
    );
    expect(wrapper.find('[data-component="ConfirmCard"]').text()).not.toContain('确认单 88');
    expect(wrapper.find('.st-receipt').text()).toContain('执行成功');
    expect(wrapper.find('.sc-status').text()).toContain('APPLIED');
    wrapper.unmount();
  });

  it('ConfirmCard 拒绝后清空确认单且不触发二次写入', async () => {
    const { default: StudioAiTaskCards } = await import('../studio/StudioAiTaskCards.vue');
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'PENDING_CONFIRMATION',
      hitlId: 91,
      confirmCode: 'HITL-Y',
      risk: 'L2',
      confirmCard: { displayName: '回退 AI 生成草稿' }
    });
    mocks.confirmActionHitl.mockResolvedValue({ state: 'REJECTED' });

    const wrapper = mount(StudioAiTaskCards, {
      props: { projectId: '55', draftId: '1024' },
      global: { stubs }
    });
    await wrapper.find('button[data-action="studio.ai.draft.rollback"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-component="ConfirmCard"]').text()).toContain('确认单 91');

    await wrapper.find('button[data-role="confirm-reject"]').trigger('click');
    await flushPromises();
    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(91, 'REJECT');
    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[data-component="ConfirmCard"]').text()).not.toContain('确认单 91');
    expect(wrapper.find('.st-receipt').text()).toContain('已拒绝动作');
    wrapper.unmount();
  });

  it('AI 入口不可用或契约缺字段时不渲染卡片，一键回退到经典编辑器', async () => {
    const { default: StudioAiTaskCards } = await import('../studio/StudioAiTaskCards.vue');
    const degraded = mount(StudioAiTaskCards, {
      props: { projectId: '55', aiAvailable: false, failureReason: 'AI 服务不可用' },
      global: { stubs }
    });
    expect(degraded.find('.st-degraded').text()).toContain('AI 服务不可用');
    expect(degraded.find('.st-degraded').text()).toContain('传统编辑器可 100% 完整办理');
    expect(degraded.findAll('[data-component]')).toHaveLength(0);
    await degraded.find('button[data-role="studio-fallback"]').trigger('click');
    expect(degraded.emitted('fallback')).toEqual([['/studio/editor/55']]);
    degraded.unmount();

    const invalid = mount(StudioAiTaskCards, {
      props: { projectId: '', schema: brokenSchemaWithoutActions() },
      global: { stubs }
    });
    expect(invalid.find('.st-degraded').text()).toContain('actions required');
    expect(invalid.findAll('[data-component]')).toHaveLength(0);
    await invalid.find('button[data-role="studio-fallback"]').trigger('click');
    expect(invalid.emitted('fallback')).toEqual([['/studio']]);
    invalid.unmount();
  });
});

describe('ModuleAiNativeEntry 在 Studio 路由接入任务卡与回退', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
    localStorage.clear();
    routeState.path = '/studio/editor/77';
    routeState.params = { projectId: '77' };
    routeState.query = {};
  });

  it('Studio 路由渲染任务卡，打开经典编辑器按 projectId 跳转真实路由', async () => {
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    const wrapper = mount(Entry, { global: { stubs } });
    expect(wrapper.find('.mae-fab').exists()).toBe(false);
    requestOpenModuleAiEntry();
    await nextTick();
    await flushPromises();
    expect(wrapper.find('.st-root').exists()).toBe(true);
    await wrapper.find('button[data-role="studio-classic"]').trigger('click');
    await flushPromises();
    expect(mocks.push).toHaveBeenCalledWith(expect.objectContaining({ path: '/studio/editor/77' }));
    wrapper.unmount();
  });

  it('工具区可收起到顶部，再次点击可展开显示任务卡', async () => {
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    const wrapper = mount(Entry, { global: { stubs } });
    requestOpenModuleAiEntry();
    await nextTick();
    await flushPromises();
    expect(wrapper.find('.st-root').exists()).toBe(true);
    await wrapper.find('.mae-tools-toggle').trigger('click');
    expect(wrapper.find('.mae-tools').classes()).toContain('mae-tools--collapsed');
    expect(wrapper.find('.mae-tools-body').isVisible()).toBe(false);
    await wrapper.find('.mae-tools-toggle').trigger('click');
    expect(wrapper.find('.mae-tools').classes()).not.toContain('mae-tools--collapsed');
    expect(wrapper.find('.mae-tools-body').attributes('style') ?? '').not.toContain('display: none');
    wrapper.unmount();
  });

  // 轻量源码级断言：编辑器组件依赖过重（画布/协作/快捷键），不真实 mount，只验证入口确实挂到根容器。
  it('经典编辑器根容器在 StudioErrorBoundary 之外挂载 ModuleAiNativeEntry', () => {
    const editorPath = resolve(process.cwd(), 'src/views/studio/editor/index.vue');
    expect(existsSync(editorPath)).toBe(true);
    const source = readFileSync(editorPath, 'utf8');
    expect(source).toMatch(/import\('@\/views\/_business\/ai-native-shell\/ModuleAiNativeEntry\.vue'\)/);
    const template = source.slice(source.indexOf('<template>'), source.lastIndexOf('</template>'));
    const entryAt = template.indexOf('<ModuleAiNativeEntry />');
    expect(entryAt).toBeGreaterThan(template.indexOf('</StudioErrorBoundary>'));
    expect(entryAt).toBeLessThan(template.lastIndexOf('</div>'));
  });
});
