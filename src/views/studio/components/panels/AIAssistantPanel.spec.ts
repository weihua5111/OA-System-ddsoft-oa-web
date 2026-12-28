/**
 * STUDIO-FE-04：AI 生成工作台入口与 Action Mesh 写路径门禁。
 * 覆盖：feature flag 关闭态降级回传统编辑器（不报错、不发起生成/历史请求、一键回结构页签）、
 * flag 异常按默认启用、草稿应用 / 逐块应用 / 回退 / 确认卡批准与拒绝 / 文案写入经 studio.page.patch、
 * 缺少草稿编号拒绝应用、reloadModels 转发。
 * 写路径必须经 useActionExecutor（/action/invoke），禁止直连 REST 写或仅改本地 document。
 * 20261228-chenweihua STUDIO-FE-04
 */
import type { Ref } from 'vue';
import { nextTick } from 'vue';
import { type VueWrapper, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GenerationWorkbench from '../ai/GenerationWorkbench.vue';
import AIAssistantPanel from './AIAssistantPanel.vue';

const executor = vi.hoisted(() => ({
  state: null as { executing: Ref<boolean>; pending: Ref<Record<string, unknown> | null> } | null,
  execute: vi.fn(),
  approvePending: vi.fn(),
  rejectPending: vi.fn(),
  reset: vi.fn()
}));

const flag = vi.hoisted(() => ({
  resolveWorkbenchFlag: vi.fn()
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

const uiStore = vi.hoisted(() => ({
  setLeftTab: vi.fn()
}));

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

vi.mock('../../core/ai/client', () => client);
vi.mock('../../core/ai/workbenchFlag', () => flag);
vi.mock('../../repository', () => ({ studioRepository: repository }));
vi.mock('../../core/ai/generationClient', async importOriginal => {
  const actual = await importOriginal<typeof import('../../core/ai/generationClient')>();
  return {
    ...actual,
    runGenerationWithBudgetUpgrade: generationClient.runGenerationWithBudgetUpgrade,
    fetchGenerationRuns: generationClient.fetchGenerationRuns,
    fetchGenerationRunDetail: generationClient.fetchGenerationRunDetail,
    cancelGenerationRun: generationClient.cancelGenerationRun
  };
});
vi.mock('../../stores', () => ({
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
      { id: 'n1', type: 'text', name: '标题', left: 10, top: 10, width: 200, height: 32, props: { text: '新版标题' } },
      {
        id: 'n2',
        type: 'button',
        name: '按钮',
        left: 10,
        top: 60,
        width: 100,
        height: 32,
        props: { label: '立即体验' }
      }
    ],
    deletes: [],
    changes: [
      { nodeId: 'n1', kind: 'updated' },
      { nodeId: 'n2', kind: 'added' }
    ]
  }
};

const newProjectDraft = {
  draftId: 2048,
  targetType: 'NEW_PROJECT' as const,
  baseRevision: null,
  preview: {
    projectName: '客户回访管理',
    projectType: 'proto',
    pages: [
      {
        key: 'home',
        name: '首页',
        width: 1440,
        height: 900,
        nodes: [
          {
            id: 'a1',
            type: 'text',
            name: '标题',
            left: 10,
            top: 10,
            width: 200,
            height: 32,
            props: { text: '客户回访' }
          }
        ]
      }
    ]
  }
};

async function mountPanel() {
  const wrapper = mount(AIAssistantPanel);
  await flushPromises();
  return wrapper;
}

function workbenchVm(wrapper: VueWrapper) {
  const child = wrapper.findComponent(GenerationWorkbench);
  expect(child.exists()).toBe(true);
  return child.vm as unknown as Record<string, unknown>;
}

describe('STUDIO-FE-04 工作台 feature flag 灰度与降级', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    executor.state!.executing.value = false;
    executor.state!.pending.value = null;
    executor.execute.mockResolvedValue({ status: 'SUCCESS', invocationId: 88 });
    executor.approvePending.mockResolvedValue({ status: 'SUCCESS', invocationId: 89 });
    executor.rejectPending.mockResolvedValue({ status: 'REJECTED', message: '已拒绝动作，未产生业务写入', hitlId: 16 });
    flag.resolveWorkbenchFlag.mockResolvedValue({ enabled: true, source: 'default', reason: '默认启用' });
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
    generationClient.cancelGenerationRun.mockResolvedValue({ runId: 'run-1', cancelled: true });
    documentStore.doc = { id: 'proj1' };
    documentStore.currentPage = {
      id: 'page1',
      name: '首页',
      components: [
        { id: 'n1', type: 'button', name: '提交按钮', left: 0, top: 0, width: 80, height: 32, props: { label: '提交' } }
      ]
    };
    documentStore.pageRevisions = { page1: 6 };
    selectionStore.selectedIds = ['n1'];
  });

  it('flag 关闭时降级回传统编辑器：展示降级说明、一键切回结构页签、不发起模型/历史请求且不报错', async () => {
    flag.resolveWorkbenchFlag.mockResolvedValue({
      enabled: false,
      source: 'config',
      reason: '系统配置 studio.ai.workbench 关闭'
    });
    const wrapper = await mountPanel();
    expect(wrapper.find('[data-role="workbench-disabled"]').exists()).toBe(true);
    expect(wrapper.find('[data-role="generation-workbench"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('AI 生成工作台未开启');
    expect(wrapper.text()).toContain('系统配置 studio.ai.workbench 关闭');
    expect(client.fetchAiModels).not.toHaveBeenCalled();
    expect(generationClient.fetchGenerationRuns).not.toHaveBeenCalled();
    expect(generationClient.runGenerationWithBudgetUpgrade).not.toHaveBeenCalled();

    await wrapper.find('[data-role="fallback-legacy"]').trigger('click');
    expect(uiStore.setLeftTab).toHaveBeenCalledWith('structure');
    expect(wrapper.find('[data-role="ai-assistant-panel"]').exists()).toBe(true);
  });

  it('flag 解析异常时按默认启用工作台且不抛错', async () => {
    flag.resolveWorkbenchFlag.mockRejectedValueOnce(new Error('config service down'));
    const wrapper = await mountPanel();
    expect(wrapper.find('[data-role="generation-workbench"]').exists()).toBe(true);
    expect(client.fetchAiModels).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain('AI 生成工作台');
  });

  it('flag 启用时渲染工作台并通过 expose 转发 reloadModels', async () => {
    const wrapper = await mountPanel();
    expect(wrapper.find('[data-role="generation-workbench"]').exists()).toBe(true);
    expect(client.fetchAiModels).toHaveBeenCalledTimes(1);
    client.fetchAiModels.mockClear();
    await (wrapper.vm as unknown as { reloadModels: () => Promise<void> }).reloadModels();
    expect(client.fetchAiModels).toHaveBeenCalledTimes(1);
  });
});

describe('STUDIO-FE-04 Action Mesh 写路径（应用/逐块/回退/确认卡/文案）', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    executor.state!.executing.value = false;
    executor.state!.pending.value = null;
    executor.execute.mockResolvedValue({ status: 'SUCCESS', invocationId: 88 });
    executor.approvePending.mockResolvedValue({ status: 'SUCCESS', invocationId: 89 });
    executor.rejectPending.mockResolvedValue({ status: 'REJECTED', message: '已拒绝动作，未产生业务写入', hitlId: 16 });
    flag.resolveWorkbenchFlag.mockResolvedValue({ enabled: true, source: 'default', reason: '默认启用' });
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
    generationClient.cancelGenerationRun.mockResolvedValue({ runId: 'run-1', cancelled: true });
    documentStore.doc = { id: 'proj1' };
    documentStore.currentPage = {
      id: 'page1',
      name: '首页',
      components: [
        { id: 'n1', type: 'button', name: '提交按钮', left: 0, top: 0, width: 80, height: 32, props: { label: '提交' } }
      ]
    };
    documentStore.pageRevisions = { page1: 6 };
    selectionStore.selectedIds = ['n1'];
  });

  it('应用草稿调用 studio.ai.draft.apply（带 revision）并回写服务端权威页面', async () => {
    const wrapper = await mountPanel();
    const wm = workbenchVm(wrapper);
    wm.draft = patchDraft;
    await nextTick();
    await wrapper.find('[data-role="apply-all"]').trigger('click');
    await flushPromises();

    expect(executor.execute).toHaveBeenCalledWith('studio.ai.draft.apply', {
      draftId: '1024',
      versionLabel: 'AI 应用：人工确认',
      revision: 6
    });
    expect(repository.getPage).toHaveBeenCalledWith('page1');
    expect(documentStore.revertPageFromRecord).toHaveBeenCalledWith('page1', expect.objectContaining({ revision: 7 }));
    expect(wm.appliedDraftId).toBe('1024');
    expect(wm.draft).toBeNull();
    expect(wrapper.find('[data-role="rollback"]').exists()).toBe(true);
  });

  it('新建项目草稿应用后不自动切换画布，记录目标项目并提供打开入口', async () => {
    const wrapper = await mountPanel();
    const wm = workbenchVm(wrapper);
    executor.execute.mockResolvedValueOnce({
      status: 'SUCCESS',
      invocationId: 201,
      result: { projectId: '9901', pageId: '8801', status: 'APPLIED' }
    });
    wm.draft = newProjectDraft;
    await nextTick();
    await wrapper.find('[data-role="apply-all"]').trigger('click');
    await flushPromises();

    expect(executor.execute).toHaveBeenCalledWith('studio.ai.draft.apply', {
      draftId: '2048',
      versionLabel: 'AI 应用：人工确认'
    });
    expect(wm.appliedDraftId).toBe('2048');
    expect(wrapper.find('[data-role="open-target"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('/studio/editor/9901');
    expect(wrapper.text()).toContain('已创建新项目');
  });

  it('逐块应用仅 PAGE_PATCH：经 studio.page.patch 写所选节点，不清草稿、不设 appliedDraftId', async () => {
    const wrapper = await mountPanel();
    const wm = workbenchVm(wrapper);
    wm.draft = patchDraft;
    await nextTick();
    await wrapper.find('[data-role="apply-partial"]').trigger('click');
    expect(executor.execute).not.toHaveBeenCalled();

    await wrapper.find('input[data-block-id="n1"]').trigger('change');
    await nextTick();
    await wrapper.find('[data-role="apply-partial"]').trigger('click');
    await flushPromises();

    expect(executor.execute).toHaveBeenCalledWith('studio.page.patch', {
      pageId: 'page1',
      revision: 6,
      upserts: [expect.objectContaining({ id: 'n1', type: 'text' })],
      deletes: []
    });
    expect(repository.getPage).toHaveBeenCalledWith('page1');
    expect(documentStore.revertPageFromRecord).toHaveBeenCalled();
    expect(wm.draft).toEqual(expect.objectContaining({ draftId: 1024 }));
    expect(wm.appliedDraftId).toBe('');
  });

  it('新建目标（NEW_PROJECT）不支持逐块应用并展示限制说明', async () => {
    const wrapper = await mountPanel();
    const wm = workbenchVm(wrapper);
    wm.draft = newProjectDraft;
    wm.selectedBlockIds = ['a1'];
    await nextTick();
    expect(wrapper.find('[data-role="partial-reason"]').text()).toContain('不支持逐块应用');
    const partialButton = wrapper.find('[data-role="apply-partial"]');
    expect(partialButton.attributes('disabled')).toBeDefined();
    await (wm.onApplyPartial as () => Promise<void>)();
    await flushPromises();
    expect(executor.execute).not.toHaveBeenCalled();
    expect(String(wm.errorText)).toContain('不支持逐块应用');
  });

  it('回退调用 studio.ai.draft.rollback 并回读服务端页面、清 appliedDraftId', async () => {
    const wrapper = await mountPanel();
    const wm = workbenchVm(wrapper);
    wm.appliedDraftId = '1024';
    await nextTick();
    await wrapper.find('[data-role="rollback"]').trigger('click');
    await flushPromises();

    expect(executor.execute).toHaveBeenCalledWith('studio.ai.draft.rollback', { draftId: '1024' });
    expect(repository.getPage).toHaveBeenCalledWith('page1');
    expect(documentStore.revertPageFromRecord).toHaveBeenCalled();
    expect(wm.appliedDraftId).toBe('');
  });

  it('HITL 待确认时展示确认卡（风险/业务说明/确认单/双人复核），批准后完成应用并展示幂等重放回执', async () => {
    const wrapper = await mountPanel();
    const wm = workbenchVm(wrapper);
    wm.draft = patchDraft;
    executor.state!.pending.value = {
      action: 'studio.ai.draft.apply',
      args: { draftId: '1024', revision: 6 },
      requestKey: 'req-1',
      hitlId: 12,
      confirmCode: 'HITL-abc',
      risk: 'L2',
      dualReviewRequired: true,
      confirmCard: { businessDefinition: '应用 AI 草稿并创建版本快照' }
    };
    await nextTick();
    expect(wrapper.find('[data-role="hitl-card"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('人工确认 · L2');
    expect(wrapper.text()).toContain('应用 AI 草稿并创建版本快照');
    expect(wrapper.text()).toContain('确认单 12');
    expect(wrapper.text()).toContain('双人复核');
    expect(wrapper.text()).toContain('req-1');

    executor.approvePending.mockResolvedValueOnce({
      status: 'SUCCESS',
      message: '动作 studio.ai.draft.apply 执行成功',
      invocationId: 89,
      hitlId: 12,
      requestKey: 'req-1',
      result: { idempotentReplay: true }
    });
    await wrapper.find('[data-role="hitl-approve"]').trigger('click');
    await flushPromises();

    expect(executor.approvePending).toHaveBeenCalledTimes(1);
    expect(wm.appliedDraftId).toBe('1024');
    expect(documentStore.revertPageFromRecord).toHaveBeenCalledWith('page1', expect.objectContaining({ revision: 7 }));
    expect(wrapper.find('[data-role="action-receipt"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('幂等重放');
    expect(wrapper.text()).toContain('调用单 89');
  });

  it('经确认卡执行回退成功后回读服务端权威页面并清 appliedDraftId（20261227 修复保留）', async () => {
    const wrapper = await mountPanel();
    const wm = workbenchVm(wrapper);
    wm.appliedDraftId = '1024';
    executor.state!.pending.value = {
      action: 'studio.ai.draft.rollback',
      args: { draftId: '1024' },
      requestKey: 'req-2',
      hitlId: 15,
      confirmCode: 'HITL-rb',
      dualReviewRequired: false
    };
    await nextTick();
    executor.approvePending.mockResolvedValueOnce({
      status: 'SUCCESS',
      message: '动作 studio.ai.draft.rollback 执行成功',
      invocationId: 90,
      hitlId: 15,
      requestKey: 'req-2'
    });
    await wrapper.find('[data-role="hitl-approve"]').trigger('click');
    await flushPromises();

    expect(executor.approvePending).toHaveBeenCalledTimes(1);
    expect(repository.getPage).toHaveBeenCalledWith('page1');
    expect(documentStore.revertPageFromRecord).toHaveBeenCalledWith('page1', expect.objectContaining({ revision: 7 }));
    expect(wm.appliedDraftId).toBe('');
  });

  it('拒绝确认卡不产生业务写入并提示结果', async () => {
    const wrapper = await mountPanel();
    executor.state!.pending.value = {
      action: 'studio.ai.draft.apply',
      args: { draftId: '1024' },
      requestKey: 'req-3',
      hitlId: 16,
      confirmCode: 'HITL-rj',
      dualReviewRequired: false
    };
    await nextTick();
    await wrapper.find('[data-role="hitl-reject"]').trigger('click');
    await flushPromises();

    expect(executor.rejectPending).toHaveBeenCalledTimes(1);
    expect(executor.execute).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('未产生业务写入');
  });

  it('缺少草稿编号时拒绝应用并提示转人工，不写本地画布', async () => {
    const wrapper = await mountPanel();
    const wm = workbenchVm(wrapper);
    wm.draft = null;
    await nextTick();
    await (wm.onApply as () => Promise<void>)();
    await flushPromises();
    expect(executor.execute).not.toHaveBeenCalled();
    expect(documentStore.revertPageFromRecord).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain('经典编辑器');
  });

  it('文案写入调用 studio.page.patch 而非直接改本地节点', async () => {
    client.streamAiGenerate.mockReturnValue({
      abort: vi.fn(),
      done: Promise.resolve({
        taskType: 'COPYWRITING',
        uiMode: null,
        nodes: [],
        copyCandidates: [{ text: '立即提交', rationale: '简洁直接' }]
      })
    });
    const wrapper = await mountPanel();
    const textarea = wrapper.find('[data-role="copy-prompt"]');
    await textarea.setValue('给登录按钮写 3 条文案');
    await wrapper.find('[data-role="copy-generate"]').trigger('click');
    await flushPromises();

    expect(client.streamAiGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        taskType: 'COPYWRITING',
        prompt: '给登录按钮写 3 条文案',
        providerId: 'p1',
        maxOutputTokens: 32768
      }),
      expect.any(Function)
    );
    expect(wrapper.text()).toContain('立即提交');

    await wrapper.find('[data-role="copy-apply"]').trigger('click');
    await flushPromises();
    expect(executor.execute).toHaveBeenCalledWith(
      'studio.page.patch',
      expect.objectContaining({
        pageId: 'page1',
        revision: 6,
        deletes: [],
        upserts: [expect.objectContaining({ id: 'n1', props: { label: '立即提交' } })]
      })
    );
    expect(documentStore.revertPageFromRecord).toHaveBeenCalled();
  });
});
