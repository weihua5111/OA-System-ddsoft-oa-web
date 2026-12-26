/**
 * Studio AI 助手的写路径门禁：草稿应用、文案写入与回退必须经 Action Mesh。
 * 防止回归到直连 REST 写接口或仅改本地 document 的旁路写入。
 */
import type { Ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AIAssistantPanel from './AIAssistantPanel.vue';

const executor = vi.hoisted(() => ({
  state: null as { executing: Ref<boolean>; pending: Ref<Record<string, unknown> | null> } | null,
  execute: vi.fn(),
  approvePending: vi.fn(),
  rejectPending: vi.fn(),
  reset: vi.fn()
}));

const client = vi.hoisted(() => ({
  fetchAiModels: vi.fn(async () => [{ id: 'p1', name: '本地模型', model: 'demo' }]),
  streamAiGenerate: vi.fn()
}));

const repository = vi.hoisted(() => ({
  getPage: vi.fn(async () => ({ id: 'p1', revision: 7, content: '{}' }))
}));

const documentStore = vi.hoisted(() => ({
  currentPage: null as Record<string, unknown> | null,
  pageRevisions: { p1: 6 } as Record<string, number>,
  revertPageFromRecord: vi.fn()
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
vi.mock('../../core/ai/client', () => client);
vi.mock('../../repository', () => ({ studioRepository: repository }));
vi.mock('../../stores', () => ({
  useDocumentStore: () => documentStore,
  useSelectionStore: () => ({ selectedIds: { value: ['n1'] } })
}));

async function setGenerationResult(taskType: 'UI_GENERATION' | 'COPYWRITING', draftId = '1024') {
  const wrapper = mount(AIAssistantPanel);
  await flushPromises();
  const vm = wrapper.vm as unknown as Record<string, unknown>;
  vm.draftId = draftId;
  vm.result =
    taskType === 'UI_GENERATION'
      ? { taskType, nodes: [{ id: 'n1', type: 'text', name: '标题', width: 100, height: 20 }] }
      : { taskType, copyCandidates: [{ text: '立即提交', rationale: '简洁' }] };
  return { wrapper, vm };
}

describe('StudioAIAssistantPanel Action Mesh 写路径', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    executor.state!.executing.value = false;
    executor.state!.pending.value = null;
    executor.execute.mockResolvedValue({ status: 'SUCCESS', invocationId: 88 });
    executor.approvePending.mockResolvedValue({ status: 'SUCCESS', invocationId: 89 });
    documentStore.currentPage = {
      id: 'p1',
      components: [{ id: 'n1', type: 'button', left: 0, top: 0, width: 80, height: 32, props: { label: '提交' } }]
    };
    documentStore.pageRevisions = { p1: 6 };
  });

  it('应用草稿调用 studio.ai.draft.apply 并回写服务端权威页面', async () => {
    const { vm } = await setGenerationResult('UI_GENERATION');
    await (vm.onApply as () => Promise<void>)();
    await flushPromises();
    expect(executor.execute).toHaveBeenCalledWith('studio.ai.draft.apply', {
      draftId: '1024',
      versionLabel: 'AI 应用：人工确认',
      revision: 6
    });
    expect(repository.getPage).toHaveBeenCalledWith('p1');
    expect(documentStore.revertPageFromRecord).toHaveBeenCalledWith('p1', expect.objectContaining({ revision: 7 }));
    expect(vm.appliedDraftId).toBe('1024');
  });

  it('HITL 待确认时展示确认卡并在批准后完成应用', async () => {
    executor.execute.mockResolvedValueOnce({
      status: 'PENDING_CONFIRMATION',
      hitlId: 12,
      confirmCode: 'HITL-abc',
      risk: 'L2',
      confirmCard: { businessDefinition: '应用 AI 草稿并创建版本快照' }
    });
    const wrapper = mount(AIAssistantPanel);
    await flushPromises();
    const vm = wrapper.vm as unknown as Record<string, unknown>;
    vm.draftId = '1024';
    vm.result = { taskType: 'UI_GENERATION', nodes: [{ id: 'n1' }] };
    executor.state!.pending.value = {
      action: 'studio.ai.draft.apply',
      args: { draftId: '1024' },
      hitlId: 12,
      risk: 'L2',
      confirmCard: { businessDefinition: '应用 AI 草稿并创建版本快照' }
    };
    await (vm.onApply as () => Promise<void>)();
    await flushPromises();
    expect(wrapper.text()).toContain('人工确认 · L2');
    expect(wrapper.text()).toContain('应用 AI 草稿并创建版本快照');
    executor.state!.pending.value = {
      action: 'studio.ai.draft.apply',
      args: { draftId: '1024' },
      hitlId: 12
    };
    await (vm.onConfirmApprove as () => Promise<void>)();
    await flushPromises();
    expect(executor.approvePending).toHaveBeenCalledTimes(1);
    expect(vm.appliedDraftId).toBe('1024');
  });

  it('文案写入调用 studio.page.patch 而非直接改本地节点', async () => {
    const { vm } = await setGenerationResult('COPYWRITING');
    await (vm.onApply as () => Promise<void>)();
    await flushPromises();
    expect(executor.execute).toHaveBeenCalledWith(
      'studio.page.patch',
      expect.objectContaining({
        pageId: 'p1',
        revision: 6,
        deletes: [],
        upserts: [expect.objectContaining({ id: 'n1', props: { label: '立即提交' } })]
      })
    );
    expect(documentStore.revertPageFromRecord).toHaveBeenCalled();
  });

  it('回退调用 studio.ai.draft.rollback', async () => {
    const { vm } = await setGenerationResult('UI_GENERATION');
    vm.appliedDraftId = '1024';
    await (vm.onRollback as () => Promise<void>)();
    await flushPromises();
    expect(executor.execute).toHaveBeenCalledWith('studio.ai.draft.rollback', { draftId: '1024' });
  });

  it('缺少草稿编号时拒绝应用并提示转人工，不写本地画布', async () => {
    const { wrapper, vm } = await setGenerationResult('UI_GENERATION', '');
    expect(vm.draftId).toBe('');
    expect(vm.result).toBeTruthy();
    await (vm.onApply as () => Promise<void>)();
    await flushPromises();
    expect(executor.execute).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('经典编辑器');
  });
});
