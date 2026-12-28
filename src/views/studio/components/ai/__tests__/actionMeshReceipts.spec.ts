/**
 * STUDIO-FE-06：Action Mesh 回执字段与 HITL / 转人工可访问性测试。
 * 覆盖：确认卡确认单/确认码/有效期/双人复核/aria-label 与键盘可达（原生 button）；
 * 回执展示 status / invocationId / hitlId / confirmCode / confirmation / eventsPublished / idempotentReplay / errorCode；
 * 拒绝、超时、失败转人工提示与传统编辑器手工路径入口；低置信度（SIR）停止自动应用并转人工；
 * 生成取消经 studio.ai.generation.cancel 确认后回执 eventsPublished 与调用单。
 * 20261228-chenweihua STUDIO-FE-06
 */
import type { Ref } from 'vue';
import { nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GenerationWorkbench from '../GenerationWorkbench.vue';
import HitlConfirmCard from '../HitlConfirmCard.vue';

const executor = vi.hoisted(() => ({
  state: null as { executing: Ref<boolean>; pending: Ref<Record<string, unknown> | null> } | null,
  execute: vi.fn(),
  approvePending: vi.fn(),
  rejectPending: vi.fn(),
  reset: vi.fn()
}));

const client = vi.hoisted(() => ({
  fetchAiModels: vi.fn(),
  streamAiGenerate: vi.fn()
}));

const repository = vi.hoisted(() => ({
  getPage: vi.fn(),
  listProjects: vi.fn(),
  listPages: vi.fn()
}));

const documentStore = vi.hoisted(() => ({
  doc: null as Record<string, unknown> | null,
  currentPage: null as Record<string, unknown> | null,
  pageRevisions: {} as Record<string, number>,
  revertPageFromRecord: vi.fn()
}));

const selectionStore = vi.hoisted(() => ({ selectedIds: [] as string[] }));
const uiStore = vi.hoisted(() => ({ setLeftTab: vi.fn() }));

const generationClient = vi.hoisted(() => ({
  runGenerationWithBudgetUpgrade: vi.fn(),
  fetchGenerationRuns: vi.fn(),
  fetchGenerationRunDetail: vi.fn(),
  cancelGenerationRun: vi.fn()
}));

vi.mock('pinia', async importOriginal => ({
  ...(await importOriginal<typeof import('pinia')>()),
  storeToRefs: (store: Record<string, unknown>) => store
}));

vi.mock('@/views/_business/ai-native-shell/useActionExecutor', async () => {
  const { ref } = await import('vue');
  const state = {
    executing: ref(false),
    pending: ref(null as Record<string, unknown> | null)
  };
  executor.state = state;
  return {
    useActionExecutor: () => ({
      ...state,
      execute: executor.execute,
      approvePending: executor.approvePending,
      rejectPending: executor.rejectPending,
      reset: executor.reset
    })
  };
});

vi.mock('../../../core/ai/client', () => client);
vi.mock('../../../repository', () => ({ studioRepository: repository }));
vi.mock('../../../core/ai/generationClient', async importOriginal => {
  const actual = await importOriginal<typeof import('../../../core/ai/generationClient')>();
  return {
    ...actual,
    runGenerationWithBudgetUpgrade: generationClient.runGenerationWithBudgetUpgrade,
    fetchGenerationRuns: generationClient.fetchGenerationRuns,
    fetchGenerationRunDetail: generationClient.fetchGenerationRunDetail,
    cancelGenerationRun: generationClient.cancelGenerationRun
  };
});
vi.mock('../../../stores', () => ({
  useDocumentStore: () => documentStore,
  useUiStore: () => uiStore,
  useSelectionStore: () => ({
    selectedIds: {
      get value() {
        return selectionStore.selectedIds;
      }
    }
  })
}));

const patchDraft = {
  draftId: 1024,
  targetType: 'PAGE_PATCH' as const,
  baseRevision: 6,
  preview: {
    pageId: 'page1',
    projectId: 'proj1',
    mode: 'patch',
    upserts: [
      { id: 'n1', type: 'text', name: '标题', left: 10, top: 10, width: 200, height: 32, props: { text: '新版标题' } }
    ],
    deletes: [],
    changes: [{ nodeId: 'n1', kind: 'updated' }]
  }
};

const pendingCard = {
  action: 'studio.ai.draft.apply',
  args: { draftId: '1024', pageId: 'page1', revision: 6 },
  requestKey: 'ui-studio.ai.draft.apply-1',
  hitlId: 12,
  invocationId: 101,
  confirmCode: 'HITL-abc',
  risk: 'L2',
  state: 'WAIT_CONFIRM',
  dualReviewRequired: true,
  expireTime: '2026-12-28 12:00',
  confirmCard: { businessDefinition: '应用 AI 草稿并创建版本快照' }
};

const successReceipt = {
  action: 'studio.ai.draft.apply',
  status: 'SUCCESS',
  message: '动作 studio.ai.draft.apply 执行成功，调用单 89（幂等重放）',
  invocationId: '89',
  hitlId: '12',
  requestKey: 'ui-studio.ai.draft.apply-1',
  idempotentReplay: true,
  eventsPublished: ['StudioAiDraftApplied'],
  confirmCode: 'HITL-abc',
  confirmation: 'CONFIRMED',
  errorCode: '',
  risk: 'L2'
};

describe('STUDIO-FE-06 HitlConfirmCard 确认卡与回执字段', () => {
  it('确认卡展示确认单/确认码/有效期/双人复核，确认与拒绝按钮具备 aria-label 且为原生 button', async () => {
    const wrapper = mount(HitlConfirmCard, {
      props: { pending: pendingCard, executing: false, receipt: null }
    });
    const text = wrapper.text();
    expect(text).toContain('人工确认 · L2');
    expect(text).toContain('确认单 12');
    expect(text).toContain('确认码 HITL-abc');
    expect(text).toContain('应用 AI 草稿并创建版本快照');
    expect(text).toContain('草稿 1024');
    expect(text).toContain('调用单 101');
    expect(text).toContain('有效期至 2026-12-28 12:00');
    expect(text).toContain('双人复核');
    expect(wrapper.find('[data-role="hitl-card"]').attributes('role')).toBe('region');

    const approve = wrapper.find('[data-role="hitl-approve"]');
    const reject = wrapper.find('[data-role="hitl-reject"]');
    expect(approve.element.tagName).toBe('BUTTON');
    expect(approve.attributes('type')).toBe('button');
    expect(approve.attributes('aria-label')).toBe('确认执行该动作');
    expect(reject.element.tagName).toBe('BUTTON');
    expect(reject.attributes('aria-label')).toBe('拒绝该动作，不产生写入');

    await approve.trigger('click');
    await reject.trigger('click');
    expect(wrapper.emitted('approve')).toHaveLength(1);
    expect(wrapper.emitted('reject')).toHaveLength(1);
  });

  it('SUCCESS 回执展示调用单/确认单/确认码/确认状态/eventsPublished/幂等重放/幂等键，且无转人工提示', () => {
    const wrapper = mount(HitlConfirmCard, {
      props: { pending: null, executing: false, receipt: successReceipt }
    });
    const card = wrapper.find('[data-role="action-receipt"]');
    expect(card.attributes('role')).toBe('status');
    expect(card.attributes('aria-live')).toBe('polite');
    expect(wrapper.find('[data-role="receipt-status"]').text()).toBe('SUCCESS');
    expect(wrapper.find('[data-role="receipt-status"]').classes()).toContain('is-success');
    expect(wrapper.find('[data-role="receipt-invocation"]').text()).toContain('调用单 89');
    expect(wrapper.find('[data-role="receipt-hitl"]').text()).toContain('确认单 12');
    expect(wrapper.find('[data-role="receipt-confirm-code"]').text()).toContain('HITL-abc');
    expect(wrapper.find('[data-role="receipt-confirmation"]').text()).toContain('CONFIRMED');
    expect(wrapper.find('[data-role="receipt-events"]').text()).toContain('StudioAiDraftApplied');
    expect(wrapper.find('[data-role="receipt-replay"]').text()).toContain('幂等重放');
    expect(wrapper.text()).toContain('幂等键 ui-studio.ai.draft.apply-1');
    expect(wrapper.find('[data-role="receipt-handoff"]').exists()).toBe(false);
  });

  it.each(['REJECTED', 'TIMEOUT', 'FAILED'])('%s 回执给出错误码与转人工提示，可点击前往传统编辑器', async status => {
    const wrapper = mount(HitlConfirmCard, {
      props: {
        pending: null,
        executing: false,
        receipt: {
          action: 'studio.ai.draft.apply',
          status,
          message: `动作 studio.ai.draft.apply 状态 ${status}`,
          invocationId: '',
          hitlId: '12',
          requestKey: 'req-2',
          idempotentReplay: false,
          eventsPublished: [],
          confirmCode: '',
          confirmation: '',
          errorCode: status === 'TIMEOUT' ? 'ACTION_CONFIRM_EXPIRED' : 'ACTION_DENIED',
          risk: 'L2'
        }
      }
    });
    expect(wrapper.find('[data-role="receipt-status"]').text()).toBe(status);
    expect(wrapper.find('[data-role="receipt-error-code"]').text()).toBe(
      status === 'TIMEOUT' ? 'ACTION_CONFIRM_EXPIRED' : 'ACTION_DENIED'
    );
    const handoff = wrapper.find('[data-role="receipt-handoff"]');
    expect(handoff.exists()).toBe(true);
    expect(handoff.text()).toContain('传统编辑器');
    expect(handoff.text()).toContain('不会自动重试写操作');
    const button = wrapper.find('[data-role="handoff-manual"]');
    expect(button.attributes('aria-label')).toBe('前往传统编辑器手动处理');
    await button.trigger('click');
    expect(wrapper.emitted('handoff')).toHaveLength(1);
  });
});

describe('STUDIO-FE-06 工作台低置信度转人工与取消确认回执', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    executor.state!.executing.value = false;
    executor.state!.pending.value = null;
    executor.execute.mockResolvedValue({ status: 'SUCCESS', invocationId: 88, eventsPublished: ['StudioPagePatched'] });
    executor.approvePending.mockResolvedValue({ status: 'SUCCESS', invocationId: 89 });
    client.fetchAiModels.mockResolvedValue([
      { id: 'p1', name: '本地模型', type: 'OPENAI_COMPATIBLE', model: 'demo', enabled: true }
    ]);
    repository.getPage.mockResolvedValue({
      id: 'page1',
      projectId: 'proj1',
      pageName: '首页',
      revision: 7,
      content: '{}'
    });
    repository.listProjects.mockResolvedValue({ total: 1, rows: [{ id: 'proj1', projectName: '既有项目' }] });
    repository.listPages.mockResolvedValue([]);
    generationClient.fetchGenerationRuns.mockResolvedValue([]);
    generationClient.fetchGenerationRunDetail.mockResolvedValue({});
    documentStore.doc = { id: 'proj1' };
    documentStore.currentPage = {
      id: 'page1',
      name: '首页',
      components: [
        { id: 'n1', type: 'text', name: '标题', left: 0, top: 0, width: 100, height: 32, props: { text: '旧' } }
      ]
    };
    documentStore.pageRevisions = { page1: 6 };
    selectionStore.selectedIds = ['n1'];
  });

  async function mountWorkbench() {
    const wrapper = mount(GenerationWorkbench);
    await flushPromises();
    return wrapper;
  }

  it('SIR 低置信度：停止自动应用并转人工，点击手工入口切回传统编辑器「结构」页签', async () => {
    const wrapper = await mountWorkbench();
    const wm = wrapper.vm as unknown as Record<string, unknown>;
    wm.draft = patchDraft;
    wm.sir = {
      source: 'IMAGE',
      viewport: '1440x900',
      sections: [],
      charts: [],
      tokens: {},
      confidence: 0.4
    };
    await nextTick();

    const notice = wrapper.find('[data-role="low-confidence-handoff"]');
    expect(notice.exists()).toBe(true);
    expect(notice.text()).toContain('低置信度已转人工');
    expect(notice.text()).toContain('传统编辑器');
    expect(wrapper.find('[data-role="apply-all"]').attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-role="apply-partial"]').attributes('disabled')).toBeDefined();

    await (wm.onApply as () => Promise<void>)();
    await flushPromises();
    expect(executor.execute).not.toHaveBeenCalled();
    expect(String(wm.errorText)).toContain('置信度');

    await wrapper.find('[data-role="low-confidence-manual"]').trigger('click');
    expect(uiStore.setLeftTab).toHaveBeenCalledWith('structure');
  });

  it('生成取消确认后回执展示调用单、确认单与 StudioAiGenerationCancelled 事件', async () => {
    const wrapper = await mountWorkbench();
    const wm = wrapper.vm as unknown as Record<string, unknown>;
    executor.state!.pending.value = {
      action: 'studio.ai.generation.cancel',
      args: { runId: 'run-1' },
      requestKey: 'rk-cancel',
      hitlId: 31,
      invocationId: 301,
      confirmCode: 'HITL-cancel',
      risk: 'L2',
      dualReviewRequired: false
    };
    executor.approvePending.mockResolvedValueOnce({
      status: 'SUCCESS',
      message: '动作 studio.ai.generation.cancel 执行成功，调用单 302',
      invocationId: 302,
      hitlId: 31,
      confirmCode: 'HITL-cancel',
      eventsPublished: ['StudioAiGenerationCancelled'],
      requestKey: 'rk-cancel'
    });
    await nextTick();
    expect(wrapper.find('[data-role="hitl-card"]').text()).toContain('运行 run-1');
    await wrapper.find('[data-role="hitl-approve"]').trigger('click');
    await flushPromises();

    expect(executor.approvePending).toHaveBeenCalledTimes(1);
    expect(String(wm.stageText)).toContain('服务端生成运行已取消');
    const receipt = wrapper.find('[data-role="action-receipt"]');
    expect(receipt.text()).toContain('调用单 302');
    expect(receipt.text()).toContain('确认单 31');
    expect(receipt.text()).toContain('StudioAiGenerationCancelled');
  });
});
