/**
 * STUDIO-FE-05：生成工作台与选区编辑桥接的集成测试（请求消费、选区摘要、draft 高亮、应用/回滚清高亮、工作台就绪标记）。
 * 20261228-chenweihua STUDIO-FE-05
 */
import type { Ref } from 'vue';
import { nextTick } from 'vue';
import { type VueWrapper, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GenerationWorkbench from '../../ai/GenerationWorkbench.vue';
import type {
  GenerationDraftPayload,
  GenerationOutcome,
  GenerationRequest,
  GenerationV2Event
} from '../../../core/ai/generationTypes';
import type { GenerationStreamHandle, GenerationStreamHandlers } from '../../../core/ai/generationClient';
import {
  isWorkbenchAttached,
  lastSelectionEditOutcome,
  patchHighlight,
  peekSelectionEdit,
  requestSelectionEdit,
  resetSelectionEditBridge,
  setPatchHighlight
} from '../../../core/ai/selectionEditBridge';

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
  currentPage: null as { id: string; name: string; components: Record<string, unknown>[] } | null,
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

const patchDraft: GenerationDraftPayload = {
  draftId: 4096,
  targetType: 'PAGE_PATCH',
  baseRevision: 6,
  preview: {
    pageId: 'page1',
    projectId: 'proj1',
    mode: 'patch',
    upserts: [
      { id: 'n1', type: 'text', name: '标题', left: 10, top: 10, width: 200, height: 32, props: { text: '新标题' } },
      { id: 'n2', type: 'button', name: '按钮', left: 10, top: 60, width: 100, height: 32, props: { label: '开始' } }
    ],
    deletes: [],
    changes: [
      { nodeId: 'n1', kind: 'updated' },
      { nodeId: 'n2', kind: 'added' }
    ]
  }
};

function makeOutcome(request: GenerationRequest, draft: GenerationDraftPayload | null): GenerationOutcome {
  return {
    status: 'SUCCEEDED',
    runId: 'run-1',
    sessionId: 'sess-1',
    events: draft ? ['run_started', 'draft', 'done'] : ['run_started', 'done'],
    draft,
    error: null,
    usage: { promptTokens: 1, completionTokens: 2, latencyMs: 3 },
    diagnostics: [],
    attempts: 1,
    budgetUpgraded: false,
    maxOutputTokens: request.maxOutputTokens ?? 32768
  };
}

function mockStream(draft: GenerationDraftPayload | null) {
  const requests: GenerationRequest[] = [];
  generationClient.runGenerationWithBudgetUpgrade.mockImplementation(
    (request: GenerationRequest, handlers: GenerationStreamHandlers): GenerationStreamHandle => {
      requests.push(request);
      handlers.onEvent?.({
        type: 'run_started',
        payload: { runId: 'run-1', sessionId: 'sess-1', intent: 'EDIT_PAGE' },
        raw: {}
      } as GenerationV2Event);
      if (draft) handlers.onEvent?.({ type: 'draft', payload: draft, raw: {} } as GenerationV2Event);
      handlers.onEvent?.({
        type: 'done',
        payload: { runId: 'run-1', status: 'SUCCEEDED', usage: { promptTokens: 1, completionTokens: 2, latencyMs: 3 } },
        raw: {}
      } as GenerationV2Event);
      return { abort: vi.fn(), done: Promise.resolve(makeOutcome(request, draft)) };
    }
  );
  return requests;
}

let wrapper: VueWrapper | null = null;
let container: HTMLElement | null = null;

function wmOf(current: VueWrapper) {
  return current.vm as unknown as Record<string, unknown>;
}

async function mountWorkbench(options?: { attachTo?: HTMLElement }) {
  const mounted = mount(GenerationWorkbench, options);
  await flushPromises();
  return mounted;
}

describe('STUDIO-FE-05 生成工作台选区编辑接线', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    resetSelectionEditBridge();
    vi.resetAllMocks();
    executor.state!.executing.value = false;
    executor.state!.pending.value = null;
    executor.execute.mockResolvedValue({ status: 'SUCCESS', invocationId: 88 });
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
    documentStore.pageRevisions = { page1: 6 };
    documentStore.currentPage = {
      id: 'page1',
      name: '首页',
      components: [
        { id: 'n1', type: 'text', name: '标题', left: 10, top: 10, width: 200, height: 32, props: { text: '旧标题' } },
        {
          id: 'n2',
          type: 'button',
          name: '按钮',
          left: 10,
          top: 60,
          width: 100,
          height: 32,
          props: { label: '旧按钮' }
        },
        { id: 'n3', type: 'text', name: '备注', left: 10, top: 100, width: 120, height: 24, props: { text: '备注' } }
      ]
    };
    selectionStore.selectedIds = ['n3'];
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    if (container) {
      container.remove();
      container = null;
    }
  });

  it('挂载时消费选区编辑请求：切 EDIT_PAGE、预填 hint、以请求节点构造只读摘要，不改 selection store 与 sessionId', async () => {
    requestSelectionEdit({ nodeIds: ['n1', 'n2'], hint: '把标题改成欢迎语' });
    const requests = mockStream(null);
    wrapper = await mountWorkbench();

    expect(isWorkbenchAttached()).toBe(true);
    expect(peekSelectionEdit()).toBeNull();
    const wm = wmOf(wrapper);
    expect(wm.mode).toBe('EDIT_PAGE');
    expect(wm.prompt).toBe('把标题改成欢迎语');
    expect(selectionStore.selectedIds).toEqual(['n3']);
    expect(wm.sessionId).toBe('');

    await wrapper.find('[data-role="generate"]').trigger('click');
    await flushPromises();
    expect(requests).toHaveLength(1);
    const rawContext = String(requests[0].selectionContext);
    const parsed = JSON.parse(rawContext) as {
      selectedIds: string[];
      count: number;
      nodes: { id: string }[];
      truncated: boolean;
      omittedNodes: number;
    };
    expect(parsed.selectedIds).toEqual(['n1', 'n2']);
    expect(parsed.count).toBe(2);
    expect(parsed.nodes.map(node => node.id)).toEqual(['n1', 'n2']);
    expect(parsed.truncated).toBe(false);
    expect(parsed.omittedNodes).toBe(0);
    expect(rawContext.length).toBeLessThanOrEqual(2048);
    expect(JSON.parse(String(requests[0].pageContext))).toMatchObject({
      pageId: 'page1',
      pageName: '首页',
      nodeCount: 3
    });
    expect(wm.sessionTurn).toBe(1);

    await wrapper.find('[data-role="generate"]').trigger('click');
    await flushPromises();
    expect(requests).toHaveLength(2);
    expect(requests[1].sessionId).toBe('sess-1');
    expect(wm.sessionTurn).toBe(2);
  });

  it('已挂载时监听 pendingSelectionEdit 并消费；空 hint 保留原输入并聚焦 prompt-input', async () => {
    mockStream(null);
    container = document.createElement('div');
    document.body.appendChild(container);
    wrapper = await mountWorkbench({ attachTo: container });
    const wm = wmOf(wrapper);
    wm.mode = 'CREATE_PROJECT';
    await nextTick();
    const promptInput = wrapper.find('[data-role="prompt-input"]');
    await promptInput.setValue('保留原输入');

    requestSelectionEdit({ nodeIds: ['n2'], hint: '' });
    await nextTick();
    await flushPromises();

    expect(peekSelectionEdit()).toBeNull();
    expect(wm.mode).toBe('EDIT_PAGE');
    expect(wm.prompt).toBe('保留原输入');
    expect(document.activeElement).toBe(promptInput.element);
  });

  it('草稿到达后按 changes[].nodeId 设置高亮，应用成功后清除高亮并记录 applied 结果', async () => {
    mockStream(patchDraft);
    wrapper = await mountWorkbench();
    await wrapper.find('[data-role="prompt-input"]').setValue('把标题改新并加按钮');
    await wrapper.find('[data-role="generate"]').trigger('click');
    await flushPromises();

    expect(patchHighlight.value).toMatchObject({ nodeIds: ['n1', 'n2'], source: 'generation' });

    await wrapper.find('[data-role="apply-all"]').trigger('click');
    await flushPromises();

    const wm = wmOf(wrapper);
    expect(executor.execute).toHaveBeenCalledWith('studio.ai.draft.apply', {
      draftId: '4096',
      versionLabel: 'AI 应用：人工确认',
      revision: 6
    });
    expect(patchHighlight.value).toBeNull();
    expect(lastSelectionEditOutcome.value).toMatchObject({ kind: 'applied', nodeIds: ['n1', 'n2'] });
    expect(wm.appliedDraftId).toBe('4096');
  });

  it('草稿缺少 changes 时以 upserts[].id 兜底设置高亮', async () => {
    const upsertOnly: GenerationDraftPayload = {
      ...patchDraft,
      draftId: 4097,
      preview: { ...patchDraft.preview, changes: [] }
    };
    mockStream(upsertOnly);
    wrapper = await mountWorkbench();
    await wrapper.find('[data-role="prompt-input"]').setValue('改按钮文案');
    await wrapper.find('[data-role="generate"]').trigger('click');
    await flushPromises();

    expect(patchHighlight.value).toMatchObject({ nodeIds: ['n1', 'n2'], source: 'generation' });
  });

  it('逐块应用成功后清除高亮并记录已应用区块', async () => {
    mockStream(null);
    wrapper = await mountWorkbench();
    const wm = wmOf(wrapper);
    wm.draft = patchDraft;
    await nextTick();
    setPatchHighlight(['n1', 'n2'], 'generation');
    await wrapper.find('input[data-block-id="n1"]').trigger('change');
    await nextTick();
    await wrapper.find('[data-role="apply-partial"]').trigger('click');
    await flushPromises();

    expect(executor.execute).toHaveBeenCalledWith('studio.page.patch', {
      pageId: 'page1',
      revision: 6,
      upserts: [expect.objectContaining({ id: 'n1' })],
      deletes: []
    });
    expect(patchHighlight.value).toBeNull();
    expect(lastSelectionEditOutcome.value).toMatchObject({ kind: 'applied', nodeIds: ['n1'] });
    expect(wm.draft).toEqual(expect.objectContaining({ draftId: 4096 }));
  });

  it('回滚成功后清除高亮并记录 rolled-back 结果', async () => {
    mockStream(null);
    wrapper = await mountWorkbench();
    const wm = wmOf(wrapper);
    wm.appliedDraftId = '1024';
    setPatchHighlight(['n1'], 'generation');
    await nextTick();
    await wrapper.find('[data-role="rollback"]').trigger('click');
    await flushPromises();

    expect(executor.execute).toHaveBeenCalledWith('studio.ai.draft.rollback', { draftId: '1024' });
    expect(patchHighlight.value).toBeNull();
    expect(lastSelectionEditOutcome.value?.kind).toBe('rolled-back');
    expect(wm.appliedDraftId).toBe('');
  });

  it('选区节点过多或文本过长时摘要截断且整个 selectionContext JSON 不超过 2048 字符', async () => {
    const longName = '超长节点名称'.repeat(20);
    const longText = '超长文本内容'.repeat(20);
    documentStore.currentPage = {
      id: 'page1',
      name: '首页',
      components: Array.from({ length: 25 }, (_, i) => ({
        id: `node-${i}`,
        type: 'text',
        name: `${longName}-${i}`,
        left: i,
        top: i,
        width: 100,
        height: 30,
        props: { text: `${longText}-${i}` }
      }))
    };
    const ids = Array.from({ length: 25 }, (_, i) => `node-${i}`);
    requestSelectionEdit({ nodeIds: ids, hint: '统一优化这些节点' });
    const requests = mockStream(null);
    wrapper = await mountWorkbench();
    await wrapper.find('[data-role="generate"]').trigger('click');
    await flushPromises();

    const rawContext = String(requests[0].selectionContext);
    const parsed = JSON.parse(rawContext) as {
      selectedIds: string[];
      count: number;
      nodes: { id: string }[];
      truncated: boolean;
      omittedNodes: number;
    };
    expect(parsed.count).toBe(25);
    expect(parsed.nodes.length).toBeGreaterThan(0);
    expect(parsed.nodes.length).toBeLessThan(20);
    expect(parsed.truncated).toBe(true);
    expect(parsed.omittedNodes).toBe(25 - parsed.nodes.length);
    expect(rawContext.length).toBeLessThanOrEqual(2048);
  });

  it('卸载工作台后工作台就绪标记复位', async () => {
    mockStream(null);
    wrapper = await mountWorkbench();
    expect(isWorkbenchAttached()).toBe(true);
    wrapper.unmount();
    wrapper = null;
    expect(isWorkbenchAttached()).toBe(false);
  });
});
