import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACTION_WHITELIST } from '../contract';
import {
  STUDIO_AI_BINDINGS,
  STUDIO_AI_CARD_SCHEMA,
  STUDIO_AI_DEGRADED_HINT,
  STUDIO_AI_FALLBACK_ROUTE,
  STUDIO_AI_SCHEMA_VERSION,
  STUDIO_CARD_ACTION_WHITELIST,
  STUDIO_COMPONENT_FIELD_WHITELIST,
  STUDIO_COMPONENT_WHITELIST,
  projectStudioCardSchema,
  resolveStudioFallbackRoute
} from '../modules/studio';
import DiffCard from '../studio/DiffCard.vue';
import ErrorCard from '../studio/ErrorCard.vue';
import HistoryList from '../studio/HistoryList.vue';
import PlanCard from '../studio/PlanCard.vue';
import ProgressCard from '../studio/ProgressCard.vue';

const mocks = vi.hoisted(() => ({
  invokeAction: vi.fn(),
  confirmActionHitl: vi.fn()
}));

vi.mock('@/service/api/ai-action', () => ({
  invokeAction: mocks.invokeAction,
  createActionRequestKey: () => 'rk-v2-1',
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
        { ...attrs, type: 'button', onClick: () => emit('click') },
        slots.default?.()
      );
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

const stubs = {
  NButton: NButtonStub,
  NCard: NCardStub,
  NTag: NTagStub,
  NSpace: NSpaceStub,
  NAlert: NAlertStub,
  NInput: NInputStub
};

const STUDIO_DIR = resolve(process.cwd(), 'src/views/_business/ai-native-shell/studio');
const BACKEND_SPEC = resolve(process.cwd(), '../ddsoft-oa-service/spec/ui/studio-ai-assistant.json');

describe('Studio 投影 v2 契约镜像与 UI Parity', () => {
  it('前端镜像版本/组件白名单/字段与动作白名单自洽', () => {
    expect(STUDIO_AI_SCHEMA_VERSION).toBe('2.0.0');
    expect(STUDIO_AI_CARD_SCHEMA.version).toBe(STUDIO_AI_SCHEMA_VERSION);
    expect(STUDIO_AI_CARD_SCHEMA.uiSchemaId).toBe('studio-ai-assistant');
    expect(STUDIO_AI_CARD_SCHEMA.featureId).toBe('STUDIO-AI-ASSISTANT');
    expect(STUDIO_AI_CARD_SCHEMA.components.map(component => component.type)).toEqual([
      ...STUDIO_COMPONENT_WHITELIST
    ]);
    expect(STUDIO_AI_CARD_SCHEMA.fallback.classicRoute).toBe(STUDIO_AI_FALLBACK_ROUTE);
    expect(STUDIO_CARD_ACTION_WHITELIST.length).toBeGreaterThan(0);
    for (const action of STUDIO_CARD_ACTION_WHITELIST) {
      expect(ACTION_WHITELIST as readonly string[]).toContain(action);
      expect(Object.values(STUDIO_AI_BINDINGS)).toContain(action);
    }
    for (const type of ['PlanCard', 'ProgressCard', 'DiffCard', 'ErrorCard', 'HistoryList']) {
      expect(STUDIO_COMPONENT_FIELD_WHITELIST[type]?.length || 0).toBeGreaterThan(0);
    }
    expect(STUDIO_AI_DEGRADED_HINT).toContain('传统编辑器可 100% 完整办理全部业务');
    const projection = projectStudioCardSchema();
    expect(projection.valid).toBe(true);
    expect(projection.errors).toEqual([]);
    expect(projection.components).toHaveLength(11);
  });

  it('跨仓库读取后端 spec/ui/studio-ai-assistant.json 逐字段一致（文件不存在时仅保留镜像内断言）', () => {
    // 条件分支而非 it.skip：后端仓库缺失时仍执行下方镜像内断言，存在时锁定逐字段 parity。
    if (existsSync(BACKEND_SPEC)) {
      const backend = JSON.parse(readFileSync(BACKEND_SPEC, 'utf8')) as Record<string, unknown>;
      expect(backend).toEqual(JSON.parse(JSON.stringify(STUDIO_AI_CARD_SCHEMA)));
    }
    expect(STUDIO_AI_CARD_SCHEMA.semanticRefs.objectType).toBe('StudioAiDraft');
    expect(STUDIO_AI_CARD_SCHEMA.fallback.component).toBe('src/views/studio/editor/index.vue');
    expect(STUDIO_AI_CARD_SCHEMA.components.find(c => c.type === 'ErrorCard')?.fallbackRoute).toBe(
      STUDIO_AI_FALLBACK_ROUTE
    );
  });

  it('白名单外组件不会进入渲染列表，未登记动作或非法 fallbackRoute 判定契约无效', () => {
    const withUnknown = {
      ...STUDIO_AI_CARD_SCHEMA,
      components: [
        ...STUDIO_AI_CARD_SCHEMA.components,
        { type: 'IframeCard', source: 'studio.ai.draft.detail', fields: ['src'], actions: ['studio.ai.draft.detail'] }
      ]
    };
    const projected = projectStudioCardSchema(withUnknown);
    expect(projected.valid).toBe(true);
    expect(projected.skipped).toEqual(['IframeCard']);
    expect(projected.components.some(component => component.type === 'IframeCard')).toBe(false);

    const badAction = projectStudioCardSchema({
      ...STUDIO_AI_CARD_SCHEMA,
      components: STUDIO_AI_CARD_SCHEMA.components.map(component =>
        component.type === 'HistoryList'
          ? { ...component, actions: ['studio.ai.draft.apply', 'studio.unknown.action'] }
          : component
      )
    });
    expect(badAction.valid).toBe(false);
    expect(badAction.errors.some(error => error.includes('action not bound: studio.unknown.action'))).toBe(true);

    const badRoute = projectStudioCardSchema({
      ...STUDIO_AI_CARD_SCHEMA,
      components: STUDIO_AI_CARD_SCHEMA.components.map(component =>
        component.type === 'ErrorCard' ? { ...component, fallbackRoute: 'https://evil.example' } : component
      )
    });
    expect(badRoute.valid).toBe(false);
    expect(badRoute.errors.some(error => error.includes('fallbackRoute invalid route'))).toBe(true);
    expect(badRoute.fallbackRoute).toBe(STUDIO_AI_FALLBACK_ROUTE);
  });
});

describe('Studio v2 白名单卡片渲染与字段/动作白名单', () => {
  it('PlanCard 只展示契约字段白名单内的计划内容', () => {
    const wrapper = mount(PlanCard, {
      props: {
        fields: [...(STUDIO_COMPONENT_FIELD_WHITELIST.PlanCard ?? [])],
        source: 'studio.ai.draft.detail',
        data: {
          archetype: 'form-page',
          sections: ['头部', '表单'],
          components: ['Input', 'Button'],
          dataNeeds: ['projectList'],
          assumptions: ['复用现有样式'],
          questions: ['是否需要权限字段?'],
          secret: '不应展示'
        }
      },
      global: { stubs }
    });
    expect(wrapper.find('[data-field="archetype"]').text()).toBe('form-page');
    expect(wrapper.find('[data-field="sections"]').text()).toContain('头部');
    expect(wrapper.find('[data-field="dataNeeds"]').text()).toContain('projectList');
    expect(wrapper.find('[data-field="questions"]').text()).toContain('是否需要权限字段');
    expect(wrapper.find('[data-field="secret"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('ProgressCard 展示阶段、整体状态与步骤状态', () => {
    const wrapper = mount(ProgressCard, {
      props: {
        fields: [...(STUDIO_COMPONENT_FIELD_WHITELIST.ProgressCard ?? [])],
        source: 'studio.ai.draft.detail',
        data: {
          stage: 'generate',
          status: 'RUNNING',
          steps: [
            { label: '解析计划', status: 'DONE' },
            { name: '生成草稿', status: 'RUNNING' },
            { label: '应用确认', status: 'WAITING' }
          ]
        }
      },
      global: { stubs }
    });
    expect(wrapper.find('[data-field="stage"]').text()).toContain('generate');
    expect(wrapper.find('[data-field="status"]').text()).toContain('RUNNING');
    const steps = wrapper.findAll('.spr-step');
    expect(steps).toHaveLength(3);
    expect(steps[0].attributes('data-step-status')).toBe('DONE');
    expect(steps[1].text()).toContain('生成草稿');
    expect(wrapper.text()).toContain('WAITING');
    wrapper.unmount();
  });

  it('DiffCard 只读展示 added/updated/removed/summary 并做差异高亮', () => {
    const wrapper = mount(DiffCard, {
      props: {
        fields: [...(STUDIO_COMPONENT_FIELD_WHITELIST.DiffCard ?? [])],
        source: 'studio.ai.draft.detail',
        data: {
          added: ['新增标题', '加入按钮'],
          updated: ['修改样式'],
          removed: ['删除旧区块'],
          summary: '共 4 处变更',
          secret: ['不应展示']
        }
      },
      global: { stubs }
    });
    expect(wrapper.find('[data-diff-field="added"]').text()).toContain('新增标题');
    expect(wrapper.find('[data-diff-field="added"] .sdc-line-add').exists()).toBe(true);
    expect(wrapper.find('[data-diff-field="updated"] .sdc-line-upd').exists()).toBe(true);
    expect(wrapper.find('[data-diff-field="removed"] .sdc-line-del').exists()).toBe(true);
    expect(wrapper.find('[data-diff-field="summary"]').text()).toContain('共 4 处变更');
    expect(wrapper.find('[data-diff-field="secret"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('ErrorCard 展示错误码/消息/可重试提示/手工路径，重试只派发允许动作', async () => {
    const wrapper = mount(ErrorCard, {
      props: {
        fields: [...(STUDIO_COMPONENT_FIELD_WHITELIST.ErrorCard ?? [])],
        actions: ['studio.ai.draft.detail'],
        fallbackRoute: '/studio/editor/:projectId',
        source: 'studio.ai.draft.detail',
        data: {
          code: 'E_VALIDATION',
          message: '字段校验失败',
          retryable: true,
          manualPath: '/studio/editor/55',
          retryAction: 'studio.ai.draft.detail',
          secret: '不应展示'
        }
      },
      global: { stubs }
    });
    expect(wrapper.find('[data-field="code"]').text()).toBe('E_VALIDATION');
    expect(wrapper.find('[data-field="message"]').text()).toBe('字段校验失败');
    expect(wrapper.find('[data-field="retryable"]').text()).toContain('可重试');
    expect(wrapper.find('[data-field="manualPath"]').text()).toContain('/studio/editor/55');
    expect(wrapper.text()).not.toContain('不应展示');
    const retry = wrapper.find('[data-role="error-retry"]');
    expect(retry.exists()).toBe(true);
    await retry.trigger('click');
    expect(wrapper.emitted('invoke')).toEqual([['studio.ai.draft.detail']]);
    await wrapper.find('[data-role="error-fallback"]').trigger('click');
    expect(wrapper.emitted('fallback')).toEqual([['/studio/editor/55']]);
    wrapper.unmount();

    const blocked = mount(ErrorCard, {
      props: {
        fields: [...(STUDIO_COMPONENT_FIELD_WHITELIST.ErrorCard ?? [])],
        actions: ['studio.ai.draft.detail'],
        data: { code: 'E_X', message: '失败', retryAction: 'studio.page.patch' }
      },
      global: { stubs }
    });
    expect(blocked.find('[data-role="error-retry"]').exists()).toBe(false);
    blocked.unmount();
  });

  it('HistoryList 展示历史字段，重试动作仅接受契约 actions 白名单', async () => {
    const row = {
      status: 'FAILED',
      durationMs: 1200,
      tokens: 345,
      failureReason: '模型超时',
      retryable: true,
      retryAction: 'studio.ai.draft.apply',
      secret: '不应展示'
    };
    const wrapper = mount(HistoryList, {
      props: {
        fields: [...(STUDIO_COMPONENT_FIELD_WHITELIST.HistoryList ?? [])],
        actions: ['studio.ai.draft.apply'],
        source: 'studio.ai.draft.list',
        data: {
          items: [
            row,
            { status: 'SUCCESS', durationMs: 800, tokens: 120, failureReason: null, retryable: false, retryAction: '' }
          ]
        }
      },
      global: { stubs }
    });
    const rows = wrapper.findAll('[data-history-row]');
    expect(rows).toHaveLength(2);
    expect(rows[0].text()).toContain('FAILED');
    expect(rows[0].text()).toContain('1200');
    expect(rows[0].text()).toContain('345');
    expect(rows[0].text()).toContain('模型超时');
    expect(wrapper.text()).not.toContain('不应展示');
    expect(wrapper.findAll('[data-role="history-retry"]')).toHaveLength(1);
    await wrapper.find('[data-role="history-retry"]').trigger('click');
    expect(wrapper.emitted('invoke')).toEqual([['studio.ai.draft.apply', row]]);
    wrapper.unmount();

    const blocked = mount(HistoryList, {
      props: {
        fields: [...(STUDIO_COMPONENT_FIELD_WHITELIST.HistoryList ?? [])],
        actions: [],
        data: { items: [row] }
      },
      global: { stubs }
    });
    expect(blocked.find('[data-role="history-retry"]').exists()).toBe(false);
    blocked.unmount();
  });
});

describe('Studio v2 fallback 与安全约束', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
  });

  it('AI 不可用时显示降级提示与手工路径，一键回退经典编辑器路由', async () => {
    const { default: StudioAiTaskCards } = await import('../studio/StudioAiTaskCards.vue');
    const degraded = mount(StudioAiTaskCards, {
      props: { projectId: '55', aiAvailable: false, failureReason: 'AI 服务不可用' },
      global: { stubs }
    });
    expect(degraded.find('.st-degraded').text()).toContain('AI 服务不可用');
    expect(degraded.find('.st-degraded').text()).toContain(STUDIO_AI_DEGRADED_HINT);
    expect(degraded.find('[data-role="studio-manual-path"]').text()).toContain('/studio/editor/55');
    expect(degraded.findAll('[data-component]')).toHaveLength(0);
    await degraded.find('button[data-role="studio-fallback"]').trigger('click');
    expect(degraded.emitted('fallback')).toEqual([['/studio/editor/55']]);
    degraded.unmount();

    const noProject = mount(StudioAiTaskCards, {
      props: { projectId: '', aiAvailable: false, failureReason: 'AI 服务不可用' },
      global: { stubs }
    });
    expect(noProject.find('[data-role="studio-manual-path"]').text()).toContain('/studio');
    await noProject.find('button[data-role="studio-fallback"]').trigger('click');
    expect(noProject.emitted('fallback')).toEqual([['/studio']]);
    noProject.unmount();

    expect(resolveStudioFallbackRoute('/studio/editor/:projectId', { projectId: '77' })).toBe('/studio/editor/77');
    expect(resolveStudioFallbackRoute('https://evil.example', { projectId: '77' })).toBe('/studio/editor/77');
  });

  it('未知组件类型出现在契约中不崩溃且不渲染对应组件槽', async () => {
    const { default: StudioAiTaskCards } = await import('../studio/StudioAiTaskCards.vue');
    const schema = {
      ...STUDIO_AI_CARD_SCHEMA,
      components: [...STUDIO_AI_CARD_SCHEMA.components, { type: 'UnknownWidget', source: 'studio.ai.draft.detail' }]
    };
    const wrapper = mount(StudioAiTaskCards, {
      props: { projectId: '55', schema },
      global: { stubs }
    });
    expect(wrapper.find('.st-skipped').text()).toContain('UnknownWidget');
    expect(wrapper.findAll('[data-component]')).toHaveLength(11);
    expect(wrapper.find('[data-component="UnknownWidget"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it('新增卡片组件源码禁止 v-html/REST 直连且行数不超过 500', () => {
    const files = ['PlanCard.vue', 'ProgressCard.vue', 'DiffCard.vue', 'ErrorCard.vue', 'HistoryList.vue'];
    for (const file of files) {
      const source = readFileSync(resolve(STUDIO_DIR, file), 'utf8');
      expect(source).not.toMatch(/v-html/i);
      expect(source).not.toMatch(/\bfetch\s*\(/);
      expect(source).not.toMatch(/invokeAction|axios|@\/service/);
      expect(source.split(/\r?\n/).length).toBeLessThanOrEqual(500);
    }
    const host = readFileSync(resolve(STUDIO_DIR, 'StudioAiTaskCards.vue'), 'utf8');
    expect(host).not.toMatch(/v-html/i);
    expect(host.split(/\r?\n/).length).toBeLessThanOrEqual(500);
  });
});
