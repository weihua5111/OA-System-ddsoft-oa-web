import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { defineComponent, h, nextTick } from 'vue';
import { requestOpenModuleAiEntry } from '../entryBridge';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ACTION_WHITELIST,
  MODULE_AI_NATIVE_CONFIGS,
  WORKFLOW_AI_FALLBACK_COMPONENT,
  WORKFLOW_AI_FALLBACK_ROUTE,
  WORKFLOW_AI_FEATURE_ID,
  WORKFLOW_AI_UI_SCHEMA_ID,
  WORKFLOW_L3_HANDOFF_ACTIONS,
  buildIntentSchema,
  buildResultSchema,
  coerceIntentArgs,
  extractRows,
  findModuleConfigByRoute,
  getModuleAiNativeConfig,
  projectDualTrack,
  resolveModuleIntent,
  validateShellSchema,
  workflowActionLabel,
  workflowAiNativeConfig
} from '../index';

const mocks = vi.hoisted(() => ({
  invokeAction: vi.fn(),
  confirmActionHitl: vi.fn(),
  push: vi.fn(() => Promise.resolve())
}));

const routeState: { path: string; params?: Record<string, unknown>; query?: Record<string, unknown> } = {
  path: '/workflow/workflow/task',
  params: {},
  query: {}
};

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ push: mocks.push })
}));

vi.mock('@/service/api/ai-action', () => ({
  invokeAction: mocks.invokeAction,
  createActionRequestKey: () => 'rk-workflow-1',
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

function intentById(id: string) {
  const intent = workflowAiNativeConfig.intents.find(item => item.id === id);
  expect(intent, id).toBeTruthy();
  return intent!;
}

describe('workflow 模块注册与路由匹配', () => {
  it('注册进 MODULE_AI_NATIVE_CONFIGS，/workflow 前缀覆盖 task/mine/approval/definition/starts', () => {
    expect(getModuleAiNativeConfig('workflow')).toBe(workflowAiNativeConfig);
    expect(MODULE_AI_NATIVE_CONFIGS).toContain(workflowAiNativeConfig);
    expect(workflowAiNativeConfig.moduleId).toBe('workflow');
    expect(workflowAiNativeConfig.uiSchemaId).toBe(WORKFLOW_AI_UI_SCHEMA_ID);
    expect(workflowAiNativeConfig.featureId).toBe(WORKFLOW_AI_FEATURE_ID);
    expect(workflowAiNativeConfig.title).toBe('流程管理');
    expect(workflowAiNativeConfig.classicRoute).toBe(WORKFLOW_AI_FALLBACK_ROUTE);
    expect(workflowAiNativeConfig.classicComponent).toBe(WORKFLOW_AI_FALLBACK_COMPONENT);
    expect(workflowAiNativeConfig.routePrefixes).toEqual(['/workflow']);

    const routes = [
      '/workflow',
      '/workflow/workflow/task',
      '/workflow/workflow/mine',
      '/workflow/workflow/approval',
      '/workflow/workflow/definition',
      '/workflow/workflow/start',
      '/workflow/workflow/starts',
      '/workflow/workflow/starts/start',
      '/workflow/workflow/starts/approval',
      '/workflow/workflow/starts/mine',
      '/workflow/workflow/starts/definition',
      '/workflow/workflow/starts/report?from=ai#top'
    ];
    for (const path of routes) {
      expect(findModuleConfigByRoute(path)?.moduleId, path).toBe('workflow');
    }
    expect(findModuleConfigByRoute('/workflow-backup')).toBeNull();
    expect(findModuleConfigByRoute('/workbench')).toBeNull();
  });

  it('经典回退路由、组件与独立外壳路由真实存在', () => {
    expect(workflowAiNativeConfig.classicRoute).toBe('/workflow/workflow/task');
    expect(existsSync(resolve(process.cwd(), workflowAiNativeConfig.classicComponent))).toBe(true);

    const elegantRoutes = readFileSync(resolve(process.cwd(), 'src/router/elegant/routes.ts'), 'utf8');
    for (const path of [
      '/workflow/workflow/task',
      '/workflow/workflow/mine',
      '/workflow/workflow/approval',
      '/workflow/workflow/definition',
      '/workflow/workflow/start'
    ]) {
      expect(elegantRoutes).toContain(`path: '${path}'`);
    }

    const routesIndex = readFileSync(resolve(process.cwd(), 'src/router/routes/index.ts'), 'utf8');
    expect(routesIndex).toContain("name: 'workflow-starts'");
    expect(routesIndex).toContain("path: '/workflow/workflow/starts'");
    expect(routesIndex).toContain("component: 'view.workflow-starts'");
  });

  it('starts-shell 独立外壳内挂载同一 ModuleAiNativeEntry 组件', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'src/views/_business/workflow/workflow/starts-shell.vue'),
      'utf8'
    );
    expect(source).toMatch(/import\('@\/views\/_business\/ai-native-shell\/ModuleAiNativeEntry\.vue'\)/);
    const template = source.slice(source.indexOf('<template>'), source.lastIndexOf('</template>'));
    expect(template).toContain('<ModuleAiNativeEntry />');
    expect(template.indexOf('<ModuleAiNativeEntry />')).toBeGreaterThan(template.indexOf('</main>'));
    expect(template.indexOf('<ModuleAiNativeEntry />')).toBeLessThan(template.lastIndexOf('</div>'));
  });

  it('动作显示名与已登记动作可读', () => {
    expect(workflowActionLabel('workflow.todo.list')).toBe('我的待办');
    expect(workflowActionLabel('workflow.unknown.action')).toBe('workflow.unknown.action');
  });
});

describe('workflow 意图到 Action 解析与参数校验', () => {
  it('中文短语确定性映射到真实 workflow.* 动作，未命中返回 null', () => {
    const mapping: Array<[string, string]> = [
      ['查看我的待办', 'workflow.todo.list'],
      ['查看我已办流程', 'workflow.done.list'],
      ['查看我发起的流程', 'workflow.initiated.list'],
      ['查看流程详情', 'workflow.inst.detail'],
      ['发起流程', 'workflow.instance.start'],
      ['把流程 AI 步骤委派为任务', 'workflow.ai.step'],
      ['审批通过', 'workflow.task.approve'],
      ['驳回', 'workflow.task.reject'],
      ['转办', 'workflow.task.transfer'],
      ['撤回', 'workflow.instance.withdraw']
    ];
    for (const [phrase, action] of mapping) {
      expect(resolveModuleIntent(phrase, workflowAiNativeConfig.intents)?.action, phrase).toBe(action);
    }
    expect(resolveModuleIntent('今天天气如何', workflowAiNativeConfig.intents)).toBeNull();
  });

  it('每个意图绑定已注册动作，构造的意图 Schema 通过白名单校验并同源双轨', () => {
    expect(workflowAiNativeConfig.intents).toHaveLength(10);
    for (const intent of workflowAiNativeConfig.intents) {
      expect(ACTION_WHITELIST as readonly string[], intent.action).toContain(intent.action);
      const schema = buildIntentSchema(workflowAiNativeConfig, intent);
      expect(validateShellSchema(schema).valid, intent.id).toBe(true);
      const projection = projectDualTrack(schema);
      expect(projection.actions, intent.id).toEqual([intent.action]);
      expect(projection.actionCount, intent.id).toBe(1);
    }
  });

  it('整数/必填/JSON 入参按契约归一与拦截', () => {
    const todo = intentById('workflow-todo-list');
    expect(coerceIntentArgs(todo, { limit: '10' })).toEqual({ args: { limit: 10 }, error: '' });
    expect(coerceIntentArgs(todo, {}).args).toEqual({});
    expect(coerceIntentArgs(todo, { limit: 'abc' }).error).toContain('必须为整数');

    const detail = intentById('workflow-inst-detail');
    expect(coerceIntentArgs(detail, {}).error).toContain('请填写');
    expect(coerceIntentArgs(detail, { instId: 'inst-1' })).toEqual({ args: { instId: 'inst-1' }, error: '' });

    const start = intentById('workflow-instance-start');
    expect(coerceIntentArgs(start, {}).error).toContain('请填写');
    expect(coerceIntentArgs(start, { title: '请假申请', procKey: 'leave', variables: '{"days":3}' })).toEqual({
      args: { title: '请假申请', procKey: 'leave', variables: { days: 3 } },
      error: ''
    });
    expect(coerceIntentArgs(start, { title: '请假申请', variables: '{bad' }).error).toContain('不是合法 JSON');
    expect(coerceIntentArgs(start, { title: '请假申请', procId: '100', businessType: 'leave' }).args).toEqual({
      title: '请假申请',
      procId: '100',
      businessType: 'leave'
    });

    const aiStep = intentById('workflow-ai-step');
    expect(coerceIntentArgs(aiStep, {}).error).toContain('请填写');
    expect(coerceIntentArgs(aiStep, { goal: '汇总流程', inputs: '{"a":1}', budgets: '{}' }).args).toEqual({
      goal: '汇总流程',
      inputs: { a: 1 },
      budgets: {}
    });
  });

  it('L3 且 agent_allowed=false 的写意图全部 handoffOnly，不在抽屉直接执行', () => {
    const handoffActions = workflowAiNativeConfig.intents
      .filter(intent => intent.handoffOnly)
      .map(intent => intent.action)
      .sort();
    expect(handoffActions).toEqual([...WORKFLOW_L3_HANDOFF_ACTIONS].sort());

    for (const action of WORKFLOW_L3_HANDOFF_ACTIONS) {
      const intent = workflowAiNativeConfig.intents.find(item => item.action === action);
      expect(intent, action).toBeTruthy();
      expect(intent?.riskLevel, action).toBe(3);
      expect(intent?.handoffOnly, action).toBe(true);
      expect(intent?.handoffReason, action).toBeTruthy();
    }
  });

  it('L1/L2 且 agent_allowed=true 的动作保持可按现有确认机制接入', () => {
    const start = intentById('workflow-instance-start');
    expect(start.riskLevel).toBe(2);
    expect(start.handoffOnly).toBeFalsy();
    expect(start.inputs?.find(input => input.name === 'title')?.required).toBe(true);

    const aiStep = intentById('workflow-ai-step');
    expect(aiStep.riskLevel).toBe(1);
    expect(aiStep.handoffOnly).toBeFalsy();
    expect(aiStep.inputs?.find(input => input.name === 'goal')?.required).toBe(true);
  });
});

describe('workflow 结果投影与行提取', () => {
  it('待办结果 {count,todos} 按列投影为只读表格行', () => {
    const todo = intentById('workflow-todo-list');
    const info = extractRows(
      {
        count: 2,
        todos: [
          {
            taskId: 'T-1',
            taskName: '请假审批',
            processInstanceId: 'I-1',
            businessType: 'leave',
            businessKey: 'K-1',
            createTime: '2026-12-28 09:00'
          }
        ]
      },
      todo.resultHint,
      todo.resultColumns
    );
    expect(info.columns).toEqual(todo.resultColumns);
    expect(info.rows).toHaveLength(1);
    expect(info.rows[0]).toMatchObject({ taskId: 'T-1', taskName: '请假审批', businessType: 'leave' });
    expect(info.count).toBe(2);
  });

  it('已办/我发起的流程 items 与流程详情 instance 均能提取摘要行', () => {
    const initiated = intentById('workflow-initiated-list');
    const listInfo = extractRows(
      {
        count: 1,
        items: [
          {
            instId: 'I-8',
            name: '差旅报销',
            processName: '报销流程',
            sn: 'SN-8',
            status: 'RUNNING',
            currentStepName: '部门审批',
            businessType: 'expense',
            startTime: '2026-12-28 10:00'
          }
        ]
      },
      initiated.resultHint,
      initiated.resultColumns
    );
    expect(listInfo.columns).toEqual(initiated.resultColumns);
    expect(listInfo.rows[0]).toMatchObject({ instId: 'I-8', name: '差旅报销', currentStepName: '部门审批' });
    expect(listInfo.count).toBe(1);

    const detail = intentById('workflow-inst-detail');
    const detailInfo = extractRows(
      {
        instance: {
          instId: 'I-9',
          name: '请假流程',
          processName: '请假',
          sn: 'SN-9',
          starter: '001',
          status: 'RUNNING',
          currentStepName: '主管审批',
          businessType: 'leave',
          startTime: '2026-12-28 11:00'
        },
        steps: [{ stepName: '发起', sortNo: 1 }],
        opinions: [{ userName: '张三', stepName: '发起', content: '申请' }]
      },
      detail.resultHint,
      detail.resultColumns
    );
    expect(detailInfo.columns).toEqual(detail.resultColumns);
    expect(detailInfo.rows[0]).toMatchObject({
      instId: 'I-9',
      name: '请假流程',
      currentStepName: '主管审批',
      starter: '001'
    });
  });

  it('结果 Schema 只读投影通过白名单校验，危险文本被安全化', () => {
    const todo = intentById('workflow-todo-list');
    const schema = buildResultSchema(workflowAiNativeConfig, todo, {
      count: 1,
      todos: [
        {
          taskId: 'T-2',
          taskName: '<script>alert(1)</script>紧急审批',
          processInstanceId: 'I-2',
          businessType: 'urgent',
          businessKey: 'https://evil.example/x',
          createTime: '2026-12-28 12:00'
        }
      ]
    });
    expect(validateShellSchema(schema).valid).toBe(true);
    const serialized = JSON.stringify(schema);
    expect(serialized).not.toMatch(/<script|https?:\/\//i);
    expect(serialized).toContain('紧急审批');
    expect(serialized).toContain('table');
  });
});

describe('ModuleAiNativeEntry 在流程路由的交互闭环', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
    localStorage.clear();
    routeState.path = '/workflow/workflow/task';
    routeState.params = {};
    routeState.query = {};
  });

  it('只读意图 workflow.todo.list 经网关执行并投影待办摘要', async () => {
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    mocks.invokeAction.mockResolvedValue({
      status: 'SUCCESS',
      invocationId: 31,
      result: {
        count: 1,
        todos: [
          {
            taskId: 'T-1',
            taskName: '请假审批',
            processInstanceId: 'I-1',
            businessType: 'leave',
            businessKey: 'K-1',
            createTime: '2026-12-28 09:00'
          }
        ]
      }
    });
    const wrapper = mount(Entry, { global: { stubs } });
    expect(wrapper.find('.mae-fab').exists()).toBe(false);
    requestOpenModuleAiEntry();
    await nextTick();
    const chip = wrapper.findAll('.mae-chip').find(btn => btn.text().includes('查看我的待办'))!;
    await chip.trigger('click');
    await flushPromises();
    expect(mocks.invokeAction).not.toHaveBeenCalled();

    const runBtn = wrapper.findAll('button').find(btn => btn.text().includes('执行：查看我的待办'))!;
    await runBtn.trigger('click');
    await flushPromises();
    expect(mocks.invokeAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'workflow.todo.list', args: {}, requestKey: 'rk-workflow-1' })
    );
    expect(wrapper.text()).toContain('请假审批');
    expect(wrapper.text()).toContain('返回条数');
    wrapper.unmount();
  });

  it('点击 L3 写意图展示人工确认引导，不调用网关并可回退经典页', async () => {
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    const wrapper = mount(Entry, { global: { stubs } });
    requestOpenModuleAiEntry();
    await nextTick();
    const chip = wrapper.findAll('.mae-chip').find(btn => btn.text().includes('审批通过'))!;
    await chip.trigger('click');
    await flushPromises();
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    expect(wrapper.find('.mae-handoff').exists()).toBe(true);
    expect(wrapper.find('.mae-handoff').text()).toContain('agent_allowed=false');

    const classicBtn = wrapper.findAll('button').find(btn => btn.text().includes('去经典页面办理'))!;
    await classicBtn.trigger('click');
    await flushPromises();
    expect(mocks.push).toHaveBeenCalledWith(expect.objectContaining({ path: '/workflow/workflow/task' }));
    wrapper.unmount();
  });

  it('L2 发起流程经网关生成确认单，批准后以同一 requestKey 重放并展示回执', async () => {
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    mocks.invokeAction
      .mockResolvedValueOnce({
        status: 'PENDING_CONFIRMATION',
        hitlId: 501,
        confirmCode: 'HITL-WF',
        risk: 'L2',
        state: 'WAIT_CONFIRM',
        confirmCard: { displayName: '发起流程', businessDefinition: '发起流程实例' }
      })
      .mockResolvedValueOnce({
        status: 'SUCCESS',
        invocationId: 41,
        result: { success: true, instId: 'I-77', sn: 'SN-77', status: 'RUNNING' }
      });
    mocks.confirmActionHitl.mockResolvedValue({ state: 'APPROVED' });

    const wrapper = mount(Entry, { global: { stubs } });
    requestOpenModuleAiEntry();
    await nextTick();
    const chip = wrapper.findAll('.mae-chip').find(btn => btn.text().includes('发起流程'))!;
    await chip.trigger('click');
    await flushPromises();
    expect(mocks.invokeAction).not.toHaveBeenCalled();

    const inputs = wrapper.findAll('.ans-input').filter(el => el.element.tagName === 'INPUT');
    expect(inputs.length).toBe(5);
    await inputs[0].setValue('差旅申请');
    await inputs[2].setValue('travel');
    await inputs[4].setValue('{"days":2}');
    const runBtn = wrapper.findAll('button').find(btn => btn.text().includes('执行：发起流程'))!;
    await runBtn.trigger('click');
    await flushPromises();
    // L2 起前端同口径要求显式确认（与网关 requireConfirm 一致），确认后才真正调用网关
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    const shellConfirmBtn = wrapper.find('.ans-confirm .ans-btn-primary');
    expect(shellConfirmBtn.exists()).toBe(true);
    await shellConfirmBtn.trigger('click');
    await flushPromises();

    expect(mocks.invokeAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'workflow.instance.start',
        args: { title: '差旅申请', procKey: 'travel', variables: { days: 2 } },
        requestKey: 'rk-workflow-1'
      })
    );
    expect(wrapper.find('.mae-pending').exists()).toBe(true);
    expect(wrapper.text()).toContain('确认单 501');

    const approveBtn = wrapper.findAll('button').find(btn => btn.text() === '批准执行')!;
    await approveBtn.trigger('click');
    await flushPromises();
    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(501, 'APPROVE', false);
    expect(wrapper.find('.mae-pending').exists()).toBe(false);
    expect(wrapper.text()).toContain('执行成功');
    wrapper.unmount();
  });
});

describe('workflow 白名单一致性', () => {
  it('workflow.* 与 d3010* 契约动作全部在白名单内且无重复', () => {
    const workflowActions = [
      'workflow.todo.list',
      'workflow.done.list',
      'workflow.initiated.list',
      'workflow.inst.detail',
      'workflow.instance.start',
      'workflow.instance.withdraw',
      'workflow.task.approve',
      'workflow.task.reject',
      'workflow.task.transfer',
      'workflow.ai.step'
    ];
    const d3010Actions = [
      'd30101.save',
      'd30101.publish',
      'd30102.start',
      'd30102.decide',
      'd30102.transfer',
      'd30103.save',
      'd30103.act'
    ];
    for (const action of [...workflowActions, ...d3010Actions]) {
      expect(ACTION_WHITELIST as readonly string[], action).toContain(action);
    }
    for (const intent of workflowAiNativeConfig.intents) {
      expect(workflowActions, intent.action).toContain(intent.action);
      expect(ACTION_WHITELIST as readonly string[], intent.action).toContain(intent.action);
    }
    expect(new Set(ACTION_WHITELIST).size).toBe(ACTION_WHITELIST.length);
    expect(ACTION_WHITELIST.filter(action => action.startsWith('workflow.'))).toHaveLength(workflowActions.length + 1);
  });
});

describe('网关业务失败的错误信息透传（不把占位文案当失败原因）', () => {
  it('parseActionError 优先读取 response.data.msg，并解析 [CODE] 前缀', async () => {
    const { parseActionError } = await import('../useActionExecutor');
    const axiosLikeError = {
      message: 'the backend request error',
      response: {
        data: {
          code: 500,
          success: false,
          msg: '[ACTION_EXECUTION_FAILED] [ACTION_READ_DIRECT] 只读 Action 由领域查询服务直供: workflow.todo.list'
        }
      }
    };
    expect(parseActionError(axiosLikeError)).toEqual({
      code: 'ACTION_EXECUTION_FAILED',
      message: '[ACTION_READ_DIRECT] 只读 Action 由领域查询服务直供: workflow.todo.list'
    });
    expect(
      parseActionError({ message: 'the backend request error', response: { data: { message: '后端返回 message' } } })
    ).toEqual({
      message: '后端返回 message'
    });
    expect(parseActionError({ message: 'the backend request error', response: { data: { success: false } } })).toEqual({
      message: 'the backend request error'
    });
  });

  it('execute 捕获后端业务失败时回执展示真实 msg 与错误码', async () => {
    const { useActionExecutor } = await import('../useActionExecutor');
    mocks.invokeAction.mockReset();
    mocks.invokeAction.mockRejectedValueOnce({
      message: 'the backend request error',
      response: {
        data: {
          code: 500,
          success: false,
          msg: '[ACTION_EXECUTION_FAILED] [ACTION_READ_DIRECT] 只读 Action 由领域查询服务直供: workflow.todo.list'
        }
      }
    });
    const executor = useActionExecutor();
    const receipt = await executor.execute('workflow.todo.list', {});
    expect(receipt?.status).toBe('FAILED');
    expect(receipt?.errorCode).toBe('ACTION_EXECUTION_FAILED');
    expect(receipt?.message).toContain('[ACTION_READ_DIRECT] 只读 Action 由领域查询服务直供: workflow.todo.list');
    expect(receipt?.message).not.toContain('the backend request error');
  });
});
