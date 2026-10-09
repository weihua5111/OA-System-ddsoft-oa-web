/**
 * FormDesigner.vue —— 单段表单设计器（包装 FcDesigner）。
 *
 * 覆盖重点：
 *   - load：无 serviceId 直接返回、res.data 为空、designerRef 已被卸载（切服务竞态）
 *   - safeParse：空串、合法 JSON、非法 JSON 三种
 *   - applyToDesigner：dragRuleList 就绪 / 未就绪重试 / 重试耗尽兜底 / setOption 缺失 / 二次 setRule
 *   - save：无 serviceId 提示、saving 去重、designer 未挂载、getJson 缺失、成功与失败分支
 *   - removeForm：无 id 不调接口、成功清空、失败不弹成功提示
 */
import { h } from 'vue';
import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as rsvApi from '@/service/api/reservation';
import FormDesigner from '@/views/_business/reservation/components/FormDesigner.vue';
import { fail, messageStub, mountRsv, ok, resetNotifiers } from './reservation-harness';

/** FcDesigner 的可变行为开关（真组件的方法不在 TS 类型里，只能用宽松 stub） */
const fc = vi.hoisted(() => ({
  ready: true,
  hasSetRule: true,
  hasSetOption: true,
  hasGetJson: true,
  hasGetOptionsJson: true,
  json: '[]',
  optionsJson: '{}',
  setRuleCalls: [] as unknown[],
  setOptionCalls: [] as unknown[],
  dragRuleList: { input: {} } as Record<string, unknown> | undefined
}));

vi.mock('naive-ui', async () => (await import('./reservation-harness')).naiveStubs);
vi.mock('@/service/api/reservation', async () => (await import('./reservation-harness')).autoSpyReservationApi());

const FcDesignerStub = {
  name: 'FcDesigner',
  props: ['config'],
  setup(_p: unknown, ctx: { expose: (o: Record<string, unknown>) => void }) {
    const api: Record<string, unknown> = {};
    // 用 getter 暴露，测试可以在中途把某个方法「摘掉」，覆盖 typeof 判断的 false 分支
    Object.defineProperty(api, 'setRule', {
      get: () =>
        fc.hasSetRule
          ? (r: unknown) => {
              fc.setRuleCalls.push(r);
            }
          : undefined
    });
    Object.defineProperty(api, 'setOption', {
      get: () => (fc.hasSetOption ? (o: unknown) => fc.setOptionCalls.push(o) : undefined)
    });
    Object.defineProperty(api, 'getJson', { get: () => (fc.hasGetJson ? () => fc.json : undefined) });
    Object.defineProperty(api, 'getOptionsJson', {
      get: () => (fc.hasGetOptionsJson ? () => fc.optionsJson : undefined)
    });
    Object.defineProperty(api, 'dragRuleList', { get: () => (fc.ready ? fc.dragRuleList : undefined) });
    ctx.expose(api);
    return () => h('div', { class: 'fc-designer' });
  }
};

const formDef = (over: Record<string, unknown> = {}) => ({
  id: 7,
  serviceId: 1,
  formType: 'apply',
  formName: '申请表单',
  version: 3,
  formContent: '[{"type":"input"}]',
  formOption: '{"a":1}',
  ...over
});

function mountDesigner(props: Record<string, unknown> = {}) {
  return mountRsv(FormDesigner, {
    props: { serviceId: 1, formType: 'apply', formTypeName: '申请表单', ...props },
    global: { components: { FcDesigner: FcDesignerStub } }
  });
}

beforeEach(() => {
  setActivePinia(createPinia());
  resetNotifiers();
  vi.useFakeTimers();
  fc.ready = true;
  fc.hasSetRule = true;
  fc.hasSetOption = true;
  fc.hasGetJson = true;
  fc.hasGetOptionsJson = true;
  fc.json = '[]';
  fc.optionsJson = '{}';
  fc.setRuleCalls = [];
  fc.setOptionCalls = [];
  fc.dragRuleList = { input: {} };
  vi.mocked(rsvApi.formDefApi.getByType).mockReset();
  vi.mocked(rsvApi.formDefApi.save).mockReset();
  vi.mocked(rsvApi.formDefApi.remove).mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('FormDesigner', () => {
  it('挂载即按 serviceId + formType 拉取，并把 rule/options 灌进设计器', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    const wrapper = mountDesigner();
    await flushPromises();
    expect(rsvApi.formDefApi.getByType).toHaveBeenCalledWith(1, 'apply');
    expect(fc.setRuleCalls).toContainEqual([{ type: 'input' }]);
    expect(fc.setOptionCalls).toEqual([{ a: 1 }]);
    // 版本号标签
    expect(wrapper.find('.n-tag').text()).toContain('V3');
    await vi.advanceTimersByTimeAsync(60);
  });

  it('无 serviceId：不调接口，展示「先选服务」空态', async () => {
    const wrapper = mountDesigner({ serviceId: null });
    await flushPromises();
    expect(rsvApi.formDefApi.getByType).not.toHaveBeenCalled();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
    expect(wrapper.find('.fc-designer').exists()).toBe(false);
  });

  it('后端没有该段表单时 current 为空，仍会把空 rule 灌进设计器', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(null));
    const wrapper = mountDesigner();
    await flushPromises();
    expect(wrapper.find('.n-tag').exists()).toBe(false);
    expect(fc.setRuleCalls).toContainEqual([]);
    await vi.advanceTimersByTimeAsync(60);
  });

  it('formContent 非法 JSON 时回落空数组，不抛异常', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(
      ok(formDef({ formContent: '{不是 json', formOption: '也不是' }))
    );
    const wrapper = mountDesigner();
    await flushPromises();
    expect(fc.setRuleCalls).toContainEqual([]);
    expect(fc.setOptionCalls).toEqual([{}]);
    await vi.advanceTimersByTimeAsync(60);
  });

  it('切服务过程中设计器已卸载：designerRef 为空时直接返回，不报错', async () => {
    let resolveGet: ((v: unknown) => void) | null = null;
    vi.mocked(rsvApi.formDefApi.getByType).mockReturnValue(
      new Promise(r => {
        resolveGet = r;
      }) as never
    );
    const wrapper = mountDesigner();
    await flushPromises();
    // 请求在途时把 serviceId 置空 —— v-if 会把 FcDesigner 卸掉
    await wrapper.setProps({ serviceId: null });
    resolveGet?.(ok(formDef()));
    await flushPromises();
    expect(wrapper.find('.fc-designer').exists()).toBe(false);
  });

  it('dragRuleList 未就绪时按 100ms 重试，就绪后补灌', async () => {
    fc.ready = false;
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    const wrapper = mountDesigner();
    await flushPromises();
    expect(fc.setRuleCalls).toHaveLength(0);

    fc.ready = true;
    await vi.advanceTimersByTimeAsync(100);
    expect(fc.setRuleCalls).toContainEqual([{ type: 'input' }]);
    await vi.advanceTimersByTimeAsync(60);
  });

  it('重试 20 次仍未就绪：兜底直接 setRule，不无限重试', async () => {
    fc.ready = false;
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    const wrapper = mountDesigner();
    await flushPromises();
    await vi.advanceTimersByTimeAsync(2000); // 20 次 × 100ms
    expect(fc.setRuleCalls).toContainEqual([{ type: 'input' }]);
  });

  it('setOption 缺失时只灌 rule；二次 setRule 会把画布重置后再灌一次', async () => {
    fc.hasSetOption = false;
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    const wrapper = mountDesigner();
    await flushPromises();
    expect(fc.setOptionCalls).toEqual([]);
    expect(fc.setRuleCalls).toContainEqual([{ type: 'input' }]);

    fc.setRuleCalls = [];
    await vi.advanceTimersByTimeAsync(60);
    // 二次 setRule：先置空再 nextTick 灌回
    expect(fc.setRuleCalls).toEqual([[], [{ type: 'input' }]]);
  });

  it('二次 setRule 时设计器已失去 setRule：跳过，不报错', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    const wrapper = mountDesigner();
    await flushPromises();
    fc.setRuleCalls = [];
    fc.hasSetRule = false;
    await vi.advanceTimersByTimeAsync(60);
    expect(fc.setRuleCalls).toEqual([]);
  });

  it('保存：带上当前 rule/options 与版本，成功后提示并重新加载', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    vi.mocked(rsvApi.formDefApi.save).mockResolvedValue(ok(null));
    fc.json = '[{"type":"date"}]';
    fc.optionsJson = '{"b":2}';
    const wrapper = mountDesigner();
    await flushPromises();
    vi.mocked(rsvApi.formDefApi.getByType).mockClear();

    await wrapper.find('.n-button').trigger('click');
    await flushPromises();

    expect(rsvApi.formDefApi.save).toHaveBeenCalledWith({
      id: 7,
      serviceId: 1,
      formType: 'apply',
      formName: '申请表单',
      formContent: '[{"type":"date"}]',
      formOption: '{"b":2}'
    });
    expect(messageStub.success).toHaveBeenCalledWith('已保存（结构变化将自动升版本）');
    expect(rsvApi.formDefApi.getByType).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60);
  });

  it('保存：后端没有表单记录时用 formTypeName 兜底表单名，且不带 id', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(null));
    vi.mocked(rsvApi.formDefApi.save).mockResolvedValue(ok(null));
    const wrapper = mountDesigner();
    await flushPromises();
    await wrapper.find('.n-button').trigger('click');
    await flushPromises();
    const payload = vi.mocked(rsvApi.formDefApi.save).mock.calls[0][0] as Record<string, unknown>;
    expect(payload.formName).toBe('申请表单');
    expect(payload.id).toBeUndefined();
    await vi.advanceTimersByTimeAsync(60);
  });

  it('保存：getJson / getOptionsJson 缺失时用空结构兜底', async () => {
    fc.hasGetJson = false;
    fc.hasGetOptionsJson = false;
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    vi.mocked(rsvApi.formDefApi.save).mockResolvedValue(ok(null));
    const wrapper = mountDesigner();
    await flushPromises();
    await wrapper.find('.n-button').trigger('click');
    await flushPromises();
    const payload = vi.mocked(rsvApi.formDefApi.save).mock.calls[0][0] as Record<string, unknown>;
    expect(payload.formContent).toBe('[]');
    expect(payload.formOption).toBe('{}');
    await vi.advanceTimersByTimeAsync(60);
  });

  it('保存失败：提示 save_failed，不重新加载', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    vi.mocked(rsvApi.formDefApi.save).mockResolvedValue(fail('500') as never);
    const wrapper = mountDesigner();
    await flushPromises();
    vi.mocked(rsvApi.formDefApi.getByType).mockClear();
    await wrapper.find('.n-button').trigger('click');
    await flushPromises();
    expect(messageStub.error).toHaveBeenCalledWith('保存失败');
    expect(rsvApi.formDefApi.getByType).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60);
  });

  it('无 serviceId 时保存：提示先选服务，不调接口', async () => {
    const wrapper = mountDesigner({ serviceId: null });
    await flushPromises();
    await wrapper.find('.n-button').trigger('click');
    await flushPromises();
    expect(messageStub.warning).toHaveBeenCalledWith('请先在上方选择服务');
    expect(rsvApi.formDefApi.save).not.toHaveBeenCalled();
  });

  it('切服务的同一 tick 内保存：设计器已卸载则静默放弃，不调接口', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    const wrapper = mountDesigner(); // serviceId = 1，设计器已挂载
    await flushPromises();
    resetNotifiers();
    // setProps 是「同步改 props、异步重渲染」：此时 props.serviceId 仍是 1，
    // 但 save() 内部 await nextTick() 之后设计器已被 v-if 卸掉 —— 正是那个竞态窗口
    const pending = wrapper.setProps({ serviceId: null });
    await (wrapper.vm as unknown as { save: () => Promise<void> }).save();
    expect(messageStub.warning).not.toHaveBeenCalled();
    expect(rsvApi.formDefApi.save).not.toHaveBeenCalled();
    await pending;
    await flushPromises();
    await vi.advanceTimersByTimeAsync(60);
  });

  it('保存进行中重复点击：第二次被 saving 挡住', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    let resolveSave: ((v: unknown) => void) | null = null;
    vi.mocked(rsvApi.formDefApi.save).mockReturnValue(
      new Promise(r => {
        resolveSave = r;
      }) as never
    );
    const wrapper = mountDesigner();
    await flushPromises();
    // 走组件 emit 而不是 DOM click：saving 会把按钮置 disabled，disabled 按钮在 DOM 上不派发 click
    const saveBtn = wrapper.findAllComponents({ name: 'NButton' })[0];
    saveBtn.vm.$emit('click');
    saveBtn.vm.$emit('click');
    resolveSave?.(ok(null));
    await flushPromises();
    expect(rsvApi.formDefApi.save).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60);
  });

  it('删除：确认后调接口并清空当前表单', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    vi.mocked(rsvApi.formDefApi.remove).mockResolvedValue(ok(null));
    const wrapper = mountDesigner();
    await flushPromises();
    fc.setRuleCalls = [];
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushPromises();
    expect(rsvApi.formDefApi.remove).toHaveBeenCalledWith(7);
    expect(messageStub.success).toHaveBeenCalledWith('已删除');
    expect(wrapper.find('.n-tag').exists()).toBe(false);
    expect(fc.setRuleCalls).toContainEqual([]);
    await vi.advanceTimersByTimeAsync(60);
  });

  it('删除失败：不弹成功提示、不清空', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    vi.mocked(rsvApi.formDefApi.remove).mockResolvedValue(fail('403') as never);
    const wrapper = mountDesigner();
    await flushPromises();
    await wrapper.find('.n-popconfirm__ok').trigger('click');
    await flushPromises();
    expect(messageStub.success).not.toHaveBeenCalled();
    expect(wrapper.find('.n-tag').exists()).toBe(true);
    await vi.advanceTimersByTimeAsync(60);
  });

  it('当前表单没有 id 时删除按钮不渲染', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef({ id: undefined, version: undefined })));
    const wrapper = mountDesigner();
    await flushPromises();
    expect(wrapper.find('.n-popconfirm').exists()).toBe(false);
    await vi.advanceTimersByTimeAsync(60);
  });

  it('当前表单已为空时再触发删除：直接返回，不调接口', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(null));
    const wrapper = mountDesigner();
    await flushPromises();
    // 删除入口由 v-if="current?.id" 守着，正常点不到；这里直接调函数覆盖防御分支
    await (wrapper.vm as unknown as { removeForm: () => Promise<void> }).removeForm();
    expect(rsvApi.formDefApi.remove).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(60);
  });

  it('切换 serviceId 会重新拉取', async () => {
    vi.mocked(rsvApi.formDefApi.getByType).mockResolvedValue(ok(formDef()));
    const wrapper = mountDesigner();
    await flushPromises();
    vi.mocked(rsvApi.formDefApi.getByType).mockClear();
    await wrapper.setProps({ serviceId: 2 });
    await flushPromises();
    expect(rsvApi.formDefApi.getByType).toHaveBeenCalledWith(2, 'apply');
    await vi.advanceTimersByTimeAsync(60);
  });
});
