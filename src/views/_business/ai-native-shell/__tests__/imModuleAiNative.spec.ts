import { defineComponent, h } from 'vue';
import { nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { requestOpenModuleAiEntry } from '../entryBridge';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACTION_WHITELIST,
  MODULE_AI_NATIVE_CONFIGS,
  buildIntentSchema,
  buildResultSchema,
  coerceIntentArgs,
  extractRows,
  findModuleConfigByRoute,
  getModuleAiNativeConfig,
  imAiNativeConfig,
  resolveModuleIntent,
  validateShellSchema
} from '../index';

const mocks = vi.hoisted(() => ({
  invokeAction: vi.fn(),
  confirmActionHitl: vi.fn(),
  push: vi.fn(() => Promise.resolve())
}));

const routeState = { path: '/wecom' };

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ push: mocks.push })
}));

vi.mock('@/service/api/ai-action', () => ({
  invokeAction: mocks.invokeAction,
  createActionRequestKey: () => 'rk-im-1',
  confirmActionHitl: mocks.confirmActionHitl
}));

const NButtonStub = defineComponent({
  name: 'NButton',
  props: { disabled: Boolean, loading: Boolean, type: String, size: String, quaternary: Boolean },
  emits: ['click'],
  setup(_, { slots, emit }) {
    return () => h('button', { type: 'button', onClick: () => emit('click') }, slots.default?.());
  }
});
const NInputStub = defineComponent({
  name: 'NInput',
  props: { value: String, size: String, placeholder: String },
  emits: ['update:value'],
  setup(props, { emit }) {
    return () =>
      h('input', {
        value: props.value,
        placeholder: props.placeholder,
        onInput: (event: Event) => emit('update:value', (event.target as HTMLInputElement).value)
      });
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
const NTagStub = defineComponent({
  name: 'NTag',
  props: { type: String, size: String, bordered: Boolean },
  setup(_, { slots }) {
    return () => h('span', slots.default?.());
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
  setup(_, { slots }) {
    return () => h('div', { class: 'stub-drawer-content' }, slots.default?.());
  }
});

const stubs = {
  NButton: NButtonStub,
  NInput: NInputStub,
  NSwitch: NSwitchStub,
  NTag: NTagStub,
  NDrawer: NDrawerStub,
  NDrawerContent: NDrawerContentStub
};

const IM_ACTIONS = [
  'im.unread.aggregate',
  'im.todo.list',
  'im.digest.generate',
  'im.digest.sub.get',
  'im.digest.history',
  'im.takeover.rule.list',
  'im.ai.audit.list',
  'im.faq.list',
  'im.reply.recommend',
  'im.faq.draft',
  'im.faq.hit',
  'im.digest.check',
  'im.todo.persist',
  'im.todo.complete',
  'im.todo.remove',
  'im.todo.schedule',
  'im.digest.sub.save',
  'im.takeover.rule.save',
  'im.takeover.rule.delete',
  'im.faq.save',
  'im.faq.delete'
];

function intentByAction(action: string) {
  const intent = imAiNativeConfig.intents.find(item => item.action === action);
  if (!intent) throw new Error(`missing intent for ${action}`);
  return intent;
}

describe('IM AI 工作台配置与路由匹配', () => {
  it('/wecom 与 /wecom/chat 命中 IM 配置，/workbench 仍不命中', () => {
    expect(findModuleConfigByRoute('/wecom')?.moduleId).toBe('im');
    expect(findModuleConfigByRoute('/wecom/chat')?.moduleId).toBe('im');
    expect(findModuleConfigByRoute('/workbench')).toBeNull();
    expect(getModuleAiNativeConfig('im')).toBe(imAiNativeConfig);
    expect(MODULE_AI_NATIVE_CONFIGS[MODULE_AI_NATIVE_CONFIGS.length - 1]).toBe(imAiNativeConfig);

    expect(imAiNativeConfig.moduleId).toBe('im');
    expect(imAiNativeConfig.uiSchemaId).toBe('d2-im-ai-workspace');
    expect(imAiNativeConfig.featureId).toBe('D2-IM-AI-WORKSPACE');
    expect(imAiNativeConfig.title).toBe('IM');
    expect(imAiNativeConfig.classicRoute).toBe('/wecom');
    expect(imAiNativeConfig.classicComponent).toBe('src/views/wecom/components/wecom-chat.vue');
    expect(imAiNativeConfig.routePrefixes).toEqual(['/wecom']);
  });

  it('21 条 IM Action 全部在白名单内，意图动作均受白名单约束', () => {
    for (const action of IM_ACTIONS) {
      expect(ACTION_WHITELIST as readonly string[]).toContain(action);
    }
    for (const intent of imAiNativeConfig.intents) {
      expect(ACTION_WHITELIST as readonly string[]).toContain(intent.action);
    }
  });

  it('待办类意图风险等级与入参对齐契约', () => {
    const todoList = intentByAction('im.todo.list');
    expect(todoList.riskLevel).toBe(0);
    expect(todoList.resultColumns).toEqual(['content', 'status', 'sessionName', 'createdAt']);
    expect(todoList.inputs?.find(input => input.name === 'status')?.options?.map(opt => opt.value)).toEqual(
      expect.arrayContaining(['PENDING', 'SCHEDULED', 'DONE'])
    );
    expect(todoList.inputs?.find(input => input.name === 'limit')?.numeric).toBe(true);

    const todoPersist = intentByAction('im.todo.persist');
    expect(todoPersist.riskLevel).toBe(2);
    expect(todoPersist.inputs?.find(input => input.name === 'sessionId')?.required).toBe(true);
    expect(todoPersist.inputs?.find(input => input.name === 'content')?.required).toBe(true);
    expect(todoPersist.inputs?.find(input => input.name === 'sessionType')?.options?.map(opt => opt.value)).toEqual(
      expect.arrayContaining(['friend', 'group'])
    );
  });

  it('摘要/规则/FAQ 意图风险等级与入参对齐契约', () => {
    const digestGenerate = intentByAction('im.digest.generate');
    expect(digestGenerate.riskLevel).toBe(0);
    expect(digestGenerate.args).toEqual({ useModel: true });

    const digestSubSave = intentByAction('im.digest.sub.save');
    expect(digestSubSave.riskLevel).toBe(2);
    expect(digestSubSave.inputs?.find(input => input.name === 'enabled')).toMatchObject({
      required: true,
      boolean: true
    });
    expect(digestSubSave.inputs?.find(input => input.name === 'runHour')?.numeric).toBe(true);

    const ruleSave = intentByAction('im.takeover.rule.save');
    expect(ruleSave.riskLevel).toBe(2);
    expect(ruleSave.inputs?.find(input => input.name === 'action')?.options?.map(opt => opt.value)).toContain('REMIND');
    expect(ruleSave.inputs?.find(input => input.name === 'enabled')?.boolean).toBe(true);

    const faqList = intentByAction('im.faq.list');
    expect(faqList.resultColumns).toEqual(['question', 'category', 'hitCount', 'enabled']);
    expect(intentByAction('im.faq.draft').riskLevel).toBe(1);
    expect(intentByAction('im.reply.recommend').riskLevel).toBe(0);
    expect(intentByAction('im.reply.recommend').resultColumns).toEqual(['type', 'title', 'answer', 'score']);
  });

  it('话语/关键词匹配命中预期 intent，待办列表与落库待办不互相抢命中', () => {
    const cases: Array<[string, string]> = [
      ['未读聚合', 'im.unread.aggregate'],
      ['待办列表', 'im.todo.list'],
      ['落库待办', 'im.todo.persist'],
      ['完成待办', 'im.todo.complete'],
      ['待办转日程', 'im.todo.schedule'],
      ['生成未读摘要', 'im.digest.generate'],
      ['查看定时摘要设置', 'im.digest.sub.get'],
      ['保存定时摘要设置', 'im.digest.sub.save'],
      ['托管规则列表', 'im.takeover.rule.list'],
      ['保存托管规则', 'im.takeover.rule.save'],
      ['FAQ列表', 'im.faq.list'],
      ['起草FAQ', 'im.faq.draft'],
      ['推荐回复', 'im.reply.recommend'],
      ['摘要历史', 'im.digest.history'],
      ['摘要检查', 'im.digest.check'],
      ['AI审计日志', 'im.ai.audit.list'],
      ['保存FAQ', 'im.faq.save'],
      ['删除FAQ', 'im.faq.delete'],
      ['删除托管规则', 'im.takeover.rule.delete']
    ];
    for (const [text, action] of cases) {
      expect(resolveModuleIntent(text, imAiNativeConfig.intents)?.action, text).toBe(action);
    }
    expect(resolveModuleIntent('今天天气如何', imAiNativeConfig.intents)).toBeNull();
  });
});

describe('IM 意图入参归一与结果投影', () => {
  it('numeric/boolean/select 入参归一为真实类型，非法值在前端拦截', () => {
    const todoList = intentByAction('im.todo.list');
    expect(coerceIntentArgs(todoList, { limit: '5' })).toEqual({ args: { limit: 5 }, error: '' });
    expect(coerceIntentArgs(todoList, { limit: 'abc' }).error).toContain('必须为整数');
    expect(coerceIntentArgs(todoList, { status: 'UNKNOWN' }).error).toContain('取值不在允许范围');
    expect(coerceIntentArgs(todoList, { status: 'PENDING' })).toEqual({ args: { status: 'PENDING' }, error: '' });

    const digestSubSave = intentByAction('im.digest.sub.save');
    expect(coerceIntentArgs(digestSubSave, { enabled: 'true', runHour: '9' })).toEqual({
      args: { runHour: 9, enabled: true },
      error: ''
    });
    expect(coerceIntentArgs(digestSubSave, { enabled: '是' }).args).toEqual({ enabled: true });
    expect(coerceIntentArgs(digestSubSave, { enabled: '0' }).args).toEqual({ enabled: false });
    expect(coerceIntentArgs(digestSubSave, { enabled: '否' }).args).toEqual({ enabled: false });
    expect(coerceIntentArgs(digestSubSave, { enabled: 'abc' }).error).toContain('必须为 true 或 false');

    const schema = buildIntentSchema(imAiNativeConfig, digestSubSave);
    expect(validateShellSchema(schema).valid).toBe(true);
    const serialized = JSON.stringify(schema);
    expect(serialized).toContain('"component":"select"');
    expect(serialized).toContain('"value":"true"');
    expect(serialized).toContain('"value":"false"');
  });

  it('未读聚合的 sessions 与摘要 digestText 均投影为非空白安全结果', () => {
    const unread = intentByAction('im.unread.aggregate');
    const unreadResult = {
      success: true,
      sessions: [{ sessionId: 's-1', sessionName: '产品讨论群', unread: 3, waitingReply: true }],
      totals: { totalUnread: 3 },
      count: 1,
      dataReady: true,
      notice: null
    };
    const unreadRows = extractRows(unreadResult, unread.resultHint, unread.resultColumns);
    expect(unreadRows.count).toBe(1);
    expect(unreadRows.rows[0].sessionName).toBe('产品讨论群');
    const unreadSchema = buildResultSchema(imAiNativeConfig, unread, unreadResult);
    expect(validateShellSchema(unreadSchema).valid).toBe(true);
    expect(JSON.stringify(unreadSchema)).toContain('产品讨论群');
    expect(JSON.stringify(unreadSchema)).not.toContain('未查询到数据');

    const digest = intentByAction('im.digest.generate');
    const digestResult = {
      success: true,
      digestText: '未读摘要：产品讨论群有 3 条未读',
      generatedAt: '2026-12-28 09:00:00',
      modelUsed: true,
      sessions: [{ sessionId: 's-1', sessionName: '产品讨论群' }],
      dataReady: true,
      notice: null
    };
    const digestRows = extractRows(digestResult, digest.resultHint, digest.resultColumns);
    expect(digestRows.count).toBe(1);
    expect(digestRows.rows[0].digestText).toBe('未读摘要：产品讨论群有 3 条未读');
    expect(digestRows.rows[0].generatedAt).toBe('2026-12-28 09:00:00');
    expect(digestRows.rows[0].modelUsed).toBe('true');
    const digestSchema = buildResultSchema(imAiNativeConfig, digest, digestResult);
    expect(validateShellSchema(digestSchema).valid).toBe(true);
    expect(JSON.stringify(digestSchema)).toContain('未读摘要：产品讨论群有 3 条未读');
    expect(JSON.stringify(digestSchema)).not.toContain('未查询到数据');
  });

  it('无行结果优先展示 dataReady=false 的 notice 与可读标量，并保持安全校验', () => {
    const unread = intentByAction('im.unread.aggregate');
    const emptySchema = buildResultSchema(imAiNativeConfig, unread, {
      success: true,
      sessions: [],
      dataReady: false,
      notice: '暂无未读会话，<script>alert(1)</script>请稍后重试'
    });
    const emptySerialized = JSON.stringify(emptySchema);
    expect(validateShellSchema(emptySchema).valid).toBe(true);
    expect(emptySerialized).toContain('暂无未读会话');
    expect(emptySerialized).not.toMatch(/script|alert\(1\)<\/script>/i);
    expect(emptySerialized).not.toContain('未查询到数据');

    const scalarSchema = buildResultSchema(imAiNativeConfig, intentByAction('im.takeover.rule.list'), {
      success: true,
      message: '暂无托管规则',
      query: '合同审批'
    });
    expect(validateShellSchema(scalarSchema).valid).toBe(true);
    expect(JSON.stringify(scalarSchema)).toContain('暂无托管规则');
    expect(JSON.stringify(scalarSchema)).toContain('合同审批');

    const plainEmpty = buildResultSchema(imAiNativeConfig, intentByAction('im.takeover.rule.list'), {
      success: true
    });
    expect(JSON.stringify(plainEmpty)).toContain('未查询到数据');
  });

  it('FAQ 列表结果投影通过白名单校验，脚本与事件属性被安全化', () => {
    const faqList = intentByAction('im.faq.list');
    const schema = buildResultSchema(imAiNativeConfig, faqList, {
      items: [
        {
          question: '<script>alert(1)</script>如何请假',
          answer: '<img src=x onerror=alert(1)>请走审批流程',
          category: '人事',
          hitCount: 2,
          enabled: 1
        }
      ],
      count: 1
    });
    const serialized = JSON.stringify(schema);
    expect(validateShellSchema(schema).valid).toBe(true);
    expect(serialized).not.toMatch(/script|onerror/i);
    expect(serialized).toContain('如何请假');
    expect(
      extractRows({ items: [{ question: '如何请假' }], count: 1 }, faqList.resultHint, faqList.resultColumns).count
    ).toBe(1);
  });
});

describe('ModuleAiNativeEntry IM 抽屉交互闭环', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
    localStorage.clear();
    routeState.path = '/wecom';
  });

  it('L2 落库待办经网关生成确认单，批准后重放成功并展示回执', async () => {
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    mocks.invokeAction
      .mockResolvedValueOnce({
        status: 'PENDING_CONFIRMATION',
        hitlId: 901,
        confirmCode: 'HITL-IM-1',
        risk: 'L2',
        state: 'WAIT_CONFIRM',
        confirmCard: {
          displayName: '落库待办',
          businessDefinition: '将消息待办落库并生成 IM AI 待办',
          risk: 'L2',
          parameters: { sessionId: 's-1001', content: '确认合同' }
        }
      })
      .mockResolvedValueOnce({
        status: 'SUCCESS',
        invocationId: 902,
        result: {
          success: true,
          message: '待办已落库',
          todo: { id: 33, sessionId: 's-1001', content: '确认合同', status: 'PENDING' },
          sourceRefs: [],
          dataReady: true,
          notice: null
        }
      });
    mocks.confirmActionHitl.mockResolvedValue({ state: 'APPROVED' });

    const wrapper = mount(Entry, { global: { stubs } });
    requestOpenModuleAiEntry();
    await nextTick();
    const chip = wrapper.findAll('.mae-chip').find(btn => btn.text().includes('落库待办'))!;
    await chip.trigger('click');
    await flushPromises();
    expect(mocks.invokeAction).not.toHaveBeenCalled();

    await wrapper.find('input[placeholder*="s-1001"]').setValue('s-1001');
    await wrapper.find('input[placeholder*="1000 字"]').setValue('确认合同');
    await wrapper.find('select.ans-input').setValue('group');
    const runBtn = wrapper.findAll('button').find(btn => btn.text().includes('执行：落库待办'))!;
    await runBtn.trigger('click');
    await flushPromises();
    // 外壳按 Policy 对 L2 意图先做一次显式确认（确认执行），再调用网关生成确认单
    const policyConfirm = wrapper.find('.ans-confirm');
    if (policyConfirm.exists()) {
      await policyConfirm.findAll('button').find(btn => btn.text() === '确认执行')!.trigger('click');
      await flushPromises();
    }

    expect(mocks.invokeAction).toHaveBeenCalledTimes(1);
    expect(mocks.invokeAction).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        action: 'im.todo.persist',
        args: { sessionId: 's-1001', content: '确认合同', sessionType: 'group' },
        requestKey: 'rk-im-1'
      })
    );
    expect(wrapper.find('.mae-pending').exists()).toBe(true);
    expect(wrapper.text()).toContain('确认单 901');

    const approveBtn = wrapper.findAll('button').find(btn => btn.text() === '批准执行')!;
    await approveBtn.trigger('click');
    await flushPromises();

    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(901, 'APPROVE', false);
    expect(mocks.invokeAction).toHaveBeenCalledTimes(2);
    expect(mocks.invokeAction).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        action: 'im.todo.persist',
        args: { sessionId: 's-1001', content: '确认合同', sessionType: 'group' },
        requestKey: 'rk-im-1',
        confirmCode: 'HITL-IM-1'
      })
    );
    expect(wrapper.find('.mae-pending').exists()).toBe(false);
    expect(wrapper.text()).toContain('执行成功');
    expect(wrapper.text()).toContain('待办已落库');
    wrapper.unmount();
  });

  it('L2 定时摘要意图在抽屉内把 runHour/enabled 归一为真实数值与布尔类型', async () => {
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    mocks.invokeAction.mockResolvedValueOnce({
      status: 'SUCCESS',
      invocationId: 903,
      result: { success: true, enabled: true, runHour: 8, lastRunDate: null, dataReady: true, notice: null }
    });

    const wrapper = mount(Entry, { global: { stubs } });
    requestOpenModuleAiEntry();
    await nextTick();
    const chip = wrapper.findAll('.mae-chip').find(btn => btn.text().includes('保存定时摘要设置'))!;
    await chip.trigger('click');
    await flushPromises();

    await wrapper.find('input[placeholder*="0~23"]').setValue('8');
    await wrapper.find('select.ans-input').setValue('true');
    const runBtn = wrapper.findAll('button').find(btn => btn.text().includes('执行：保存定时摘要设置'))!;
    await runBtn.trigger('click');
    await flushPromises();
    const policyConfirm = wrapper.find('.ans-confirm');
    if (policyConfirm.exists()) {
      await policyConfirm.findAll('button').find(btn => btn.text() === '确认执行')!.trigger('click');
      await flushPromises();
    }

    expect(mocks.invokeAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'im.digest.sub.save',
        args: { runHour: 8, enabled: true }
      })
    );
    const call = mocks.invokeAction.mock.calls[0][0] as { args: Record<string, unknown> };
    expect(typeof call.args.runHour).toBe('number');
    expect(typeof call.args.enabled).toBe('boolean');
    wrapper.unmount();
  });
});
