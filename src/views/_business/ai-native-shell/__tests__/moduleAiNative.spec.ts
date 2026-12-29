import { defineComponent, h, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestOpenModuleAiEntry } from '../entryBridge';
import {
  ACTION_WHITELIST,
  MODULE_AI_NATIVE_CONFIGS,
  buildIntentSchema,
  buildResultSchema,
  coerceIntentArgs,
  extractRows,
  findModuleConfigByRoute,
  projectDualTrack,
  resolveModuleIntent,
  safeCell,
  validateShellSchema
} from '../index';

const mocks = vi.hoisted(() => ({
  invokeAction: vi.fn(),
  confirmActionHitl: vi.fn(),
  push: vi.fn(() => Promise.resolve())
}));

// 20261229-chenweihua：文件管理默认入口已迁至 AI 原生工作台，传统兜底页路由为 /filemanager/filemanager/traditional
const routeState = { path: '/filemanager/filemanager/traditional' };

vi.mock('vue-router', () => ({
  useRoute: () => routeState,
  useRouter: () => ({ push: mocks.push })
}));

vi.mock('@/service/api/ai-action', () => ({
  invokeAction: mocks.invokeAction,
  createActionRequestKey: () => 'rk-test-1',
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

describe('六模块 AI 原生入口配置与路由匹配', () => {
  it('六个模块清理后路由均能命中且不命中未知路由', () => {
    for (const config of MODULE_AI_NATIVE_CONFIGS) {
      for (const prefix of config.routePrefixes) {
        expect(findModuleConfigByRoute(prefix)?.moduleId).toBe(config.moduleId);
      }
      expect(findModuleConfigByRoute(config.classicRoute)?.moduleId).toBe(config.moduleId);
    }
    expect(findModuleConfigByRoute('/help-docs/doc/12')?.moduleId).toBe('help-docs');
    expect(findModuleConfigByRoute('/data-query/list')?.moduleId).toBe('dataquery');
    expect(findModuleConfigByRoute('/okr/dashboards/dashboard')?.moduleId).toBe('okr-dashboard');
    expect(findModuleConfigByRoute('/workbench')).toBeNull();
  });

  it('每个已登记动作都在前端白名单内，经典回退路由均为站内路径', () => {
    for (const config of MODULE_AI_NATIVE_CONFIGS) {
      expect(config.intents.length).toBeGreaterThan(0);
      expect(config.classicRoute.startsWith('/')).toBe(true);
      for (const intent of config.intents) {
        expect(ACTION_WHITELIST as readonly string[]).toContain(intent.action);
      }
    }
  });

  it('意图确定性映射可复现，未命中返回 null', () => {
    const filemanager = findModuleConfigByRoute('/filemanager/filemanager/traditional')!;
    expect(resolveModuleIntent('查询文件列表', filemanager.intents)?.action).toBe('file.list');
    expect(resolveModuleIntent('新建文件夹', filemanager.intents)?.action).toBe('file.folder.create');
    expect(resolveModuleIntent('移动文件到目录', filemanager.intents)?.action).toBe('file.move');
    expect(resolveModuleIntent('今天天气如何', filemanager.intents)).toBeNull();
    const calendar = findModuleConfigByRoute('/rili-calendar')!;
    expect(resolveModuleIntent('我的日程', calendar.intents)?.action).toBe('calendar.event.list');
    const dataquery = findModuleConfigByRoute('/data-query/list')!;
    expect(resolveModuleIntent('执行数据查询', dataquery.intents)?.action).toBe('dataquery.query.run');
  });
});

describe('意图入参归一与只读投影', () => {
  it('integer 入参转 Number，缺必填/非法 JSON/非法整数均在前端拦截', () => {
    const filemanager = findModuleConfigByRoute('/filemanager/filemanager/traditional')!;
    const list = filemanager.intents.find(i => i.id === 'file-list')!;
    expect(coerceIntentArgs(list, { keyword: '合同', limit: '5' })).toEqual({
      args: { keyword: '合同', limit: 5 },
      error: ''
    });
    expect(coerceIntentArgs(list, { limit: 'abc' }).error).toContain('必须为整数');

    const detail = filemanager.intents.find(i => i.id === 'file-detail')!;
    expect(coerceIntentArgs(detail, {}).error).toContain('请填写');

    const move = filemanager.intents.find(i => i.id === 'file-move')!;
    expect(coerceIntentArgs(move, { id: '9', parentId: '' })).toEqual({ args: { id: '9', parentId: '' }, error: '' });

    const dataquery = findModuleConfigByRoute('/data-query/list')!;
    const run = dataquery.intents.find(i => i.id === 'dataquery-query-run')!;
    expect(coerceIntentArgs(run, { code: 'abc', conditions: '[{"idx":0,"value":"x"}]' }).args.conditions).toEqual([
      { idx: 0, value: 'x' }
    ]);
    expect(coerceIntentArgs(run, { code: 'abc', conditions: '{bad' }).error).toContain('不是合法 JSON');

    const status = dataquery.intents.find(i => i.id === 'dataquery-config-status')!;
    expect(coerceIntentArgs(status, { id: '1', status: '9' }).error).toContain('取值不在允许范围');
    expect(coerceIntentArgs(status, { id: '1', status: '1' }).args).toEqual({ id: '1', status: '1' });
  });

  it('queryResult 结果按 resultColumns + rows 投影，列表含 objective 时自动展开', () => {
    const queryRows = extractRows(
      {
        item: {
          resultColumns: [
            { idx: 0, name: '系统名' },
            { idx: 1, name: '状态' }
          ],
          rows: [['订单系统', '启用']],
          resultCount: 1
        }
      },
      'queryResult'
    );
    expect(queryRows.columns).toEqual(['系统名', '状态']);
    expect(queryRows.rows).toEqual([{ 系统名: '订单系统', 状态: '启用' }]);
    expect(queryRows.count).toBe(1);

    const listRows = extractRows({
      items: [{ objective: { title: '增长目标', progress: 30 }, keyResults: [] }],
      count: 1
    });
    expect(listRows.columns).toContain('title');
    expect(listRows.rows[0].title).toBe('增长目标');
  });

  it('危险文本被安全化，构造的意图/结果 Schema 通过白名单校验并同源双轨', () => {
    expect(safeCell('<script>alert(1)</script>请参见 https://evil.example')).not.toMatch(/script|https?:/i);
    const filemanager = findModuleConfigByRoute('/filemanager/filemanager/traditional')!;
    const intent = filemanager.intents.find(i => i.id === 'file-list')!;
    const intentSchema = buildIntentSchema(filemanager, intent);
    expect(validateShellSchema(intentSchema).valid).toBe(true);
    expect(projectDualTrack(intentSchema).actionCount).toBe(1);

    const resultSchema = buildResultSchema(filemanager, intent, {
      items: [{ fileName: '<img src=x onerror=alert(1)>报告.pdf', fileType: 'file' }],
      count: 1
    });
    const validation = validateShellSchema(resultSchema);
    expect(validation.valid).toBe(true);
    expect(JSON.stringify(resultSchema)).not.toContain('onerror=');
  });
});

describe('ModuleAiNativeEntry 抽屉交互闭环', () => {
  beforeEach(() => {
    mocks.invokeAction.mockReset();
    mocks.confirmActionHitl.mockReset();
    mocks.push.mockClear();
    localStorage.clear();
    routeState.path = '/filemanager/filemanager/traditional';
  });

  it('命中模块路由渲染侧栏入口，登录与错误页不渲染', async () => {
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    const wrapper = mount(Entry, { global: { stubs } });
    expect(wrapper.find('.mae-root').exists()).toBe(true);
    expect(wrapper.find('.mae-fab').exists()).toBe(false);
    wrapper.unmount();

    // 20261229-chenweihua：除登录/404 等独立页面外都展示 AI 入口，故改以 /login 断言不渲染
    routeState.path = '/login';
    const other = mount(Entry, { global: { stubs } });
    expect(other.find('.mae-root').exists()).toBe(false);
    other.unmount();
  });

  it('无入参只读意图点选即执行并投影只读摘要，关闭 AI 后回到经典页提示', async () => {
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    mocks.invokeAction.mockResolvedValue({
      status: 'SUCCESS',
      invocationId: 11,
      result: { items: [{ fileName: '制度汇编.pdf', fileType: 'file' }], count: 1 }
    });
    const wrapper = mount(Entry, { global: { stubs } });
    requestOpenModuleAiEntry();
    await nextTick();
    const chip = wrapper.findAll('.mae-chip').find(btn => btn.text().includes('查询文件列表'))!;
    await chip.trigger('click');
    await flushPromises();
    // 带可选入参的意图点选后先展示表单，由用户确认执行
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    const runBtn = wrapper.findAll('button').find(btn => btn.text().includes('执行：查询文件列表'))!;
    await runBtn.trigger('click');
    await flushPromises();
    expect(mocks.invokeAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'file.list', args: {}, requestKey: 'rk-test-1' })
    );
    expect(wrapper.text()).toContain('制度汇编.pdf');
    expect(wrapper.text()).toContain('返回条数');

    // 20261229-chenweihua：工具区可收起到侧栏顶部，收起后工具内容隐藏
    await wrapper.find('.mae-tools-toggle').trigger('click');
    expect(wrapper.find('.mae-tools-body').isVisible()).toBe(false);
    wrapper.unmount();
  });

  it('L2 写意图经网关生成确认单，批准后执行并展示回执', async () => {
    routeState.path = '/data-query/list';
    const { default: Entry } = await import('../ModuleAiNativeEntry.vue');
    mocks.invokeAction
      .mockResolvedValueOnce({
        status: 'PENDING_CONFIRMATION',
        hitlId: 88,
        confirmCode: 'HITL-X',
        risk: 'L2',
        state: 'WAIT_CONFIRM',
        confirmCard: { displayName: '启停查询配置', businessDefinition: '切换配置状态', risk: 'L2' }
      })
      .mockResolvedValueOnce({ status: 'SUCCESS', invocationId: 12, result: { id: '7', status: '1', saved: true } });
    mocks.confirmActionHitl.mockResolvedValue({ state: 'APPROVED' });

    const wrapper = mount(Entry, { global: { stubs } });
    requestOpenModuleAiEntry();
    await nextTick();
    const chip = wrapper.findAll('.mae-chip').find(btn => btn.text().includes('启停配置'))!;
    await chip.trigger('click');
    await flushPromises();
    // 有入参的写意图不自动执行，展示前置表单
    expect(mocks.invokeAction).not.toHaveBeenCalled();

    const shellInputs = wrapper.findAll('.ans-input');
    // 第一个输入为配置 ID（input），第二个为状态（select）
    const idInput = shellInputs.find(el => el.element.tagName === 'INPUT')!;
    await idInput.setValue('7');
    const statusSelect = shellInputs.find(el => el.element.tagName === 'SELECT')!;
    await statusSelect.setValue('1');
    const runBtn = wrapper.findAll('button').find(btn => btn.text().includes('执行：启停配置'))!;
    await runBtn.trigger('click');
    await flushPromises();
    // L2 写操作先由前端确认参数（确认执行），再由 Action Gateway 生成确认单（审批）
    expect(mocks.invokeAction).not.toHaveBeenCalled();
    const confirmBtn = wrapper.findAll('button').find(btn => btn.text() === '确认执行')!;
    await confirmBtn.trigger('click');
    await flushPromises();

    expect(mocks.invokeAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'dataquery.config.status', args: { id: '7', status: '1' } })
    );
    expect(wrapper.find('.mae-pending').exists()).toBe(true);
    expect(wrapper.text()).toContain('确认单 88');

    const approveBtn = wrapper.findAll('button').find(btn => btn.text() === '批准执行')!;
    await approveBtn.trigger('click');
    await flushPromises();
    expect(mocks.confirmActionHitl).toHaveBeenCalledWith(88, 'APPROVE', false);
    expect(wrapper.find('.mae-pending').exists()).toBe(false);
    expect(wrapper.text()).toContain('执行成功');
    wrapper.unmount();
  });
});
