/**
 * STUDIO-FE-04：AI 生成工作台组件级流程测试（GenWorkbench 直接挂载）。
 * 覆盖：编辑当前页/新建页面/新建项目请求构造、计划卡/流式进度/沙箱预览/差异高亮/校验与修复、
 * MODEL_TRUNCATED 升档提示与事件态重置、错误映射与重试、停止/取消、放弃/新会话、示例提示、
 * 生成历史（列表/详情/缓存重试/无缓存如实提示）、文案仅文本节点可写、无模型降级提示。
 * 20261228-chenweihua STUDIO-FE-04
 */
import type { Ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GenerationWorkbench from '../GenerationWorkbench.vue';
import { WORKBENCH_EXAMPLES } from '../../../core/ai/workbenchPresets';
import type {
  GenerationDiagnostic,
  GenerationDraftPayload,
  GenerationEventName,
  GenerationOutcome,
  GenerationPlanPayload,
  GenerationRequest,
  GenerationRunView,
  GenerationV2Event,
  GenerationValidationIssue
} from '../../../core/ai/generationTypes';
import {
  type GenerationStreamHandle,
  type GenerationStreamHandlers,
  mapGenerationError
} from '../../../core/ai/generationClient';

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

interface Frame {
  type: GenerationEventName;
  payload: unknown;
}

interface MockScript {
  frames: Frame[];
  status?: GenerationOutcome['status'];
  runId?: string;
  sessionId?: string | null;
  attempts?: number;
  maxOutputTokens?: number;
  diagnostics?: GenerationDiagnostic[];
  onStart?: (request: GenerationRequest, handlers: GenerationStreamHandlers) => void;
}

function makeOutcome(request: GenerationRequest, script: MockScript): GenerationOutcome {
  const events = script.frames.map(item => item.type);
  const draftFrame = [...script.frames].reverse().find(item => item.type === 'draft');
  const errorFrame = [...script.frames].reverse().find(item => item.type === 'error');
  const doneFrame = [...script.frames].reverse().find(item => item.type === 'done');
  const donePayload = doneFrame?.payload as
    { status?: GenerationOutcome['status']; runId?: string; usage?: GenerationOutcome['usage'] } | undefined;
  const errorPayload = errorFrame?.payload as { code: string; message: string; retryable: boolean } | undefined;
  return {
    status: script.status ?? donePayload?.status ?? 'SUCCEEDED',
    runId: script.runId ?? donePayload?.runId ?? 'run-1',
    sessionId: script.sessionId === undefined ? 'sess-1' : script.sessionId,
    events,
    draft: (draftFrame?.payload as GenerationDraftPayload | undefined) ?? null,
    error: errorPayload ? mapGenerationError(errorPayload.code, errorPayload.message, errorPayload.retryable) : null,
    usage: donePayload?.usage ?? { promptTokens: 10, completionTokens: 20, latencyMs: 30 },
    diagnostics: script.diagnostics ?? [],
    attempts: script.attempts ?? 1,
    budgetUpgraded: (script.attempts ?? 1) > 1,
    maxOutputTokens: script.maxOutputTokens ?? request.maxOutputTokens ?? 32768
  };
}

function mockStream(script: MockScript) {
  const requests: GenerationRequest[] = [];
  generationClient.runGenerationWithBudgetUpgrade.mockImplementation(
    (request: GenerationRequest, handlers: GenerationStreamHandlers): GenerationStreamHandle => {
      requests.push(request);
      script.onStart?.(request, handlers);
      for (const item of script.frames) {
        handlers.onEvent?.({ type: item.type, payload: item.payload, raw: {} } as GenerationV2Event);
      }
      return { abort: vi.fn(), done: Promise.resolve(makeOutcome(request, script)) };
    }
  );
  return requests;
}

const pageNode = {
  id: 'n1',
  type: 'text',
  name: '标题',
  left: 10,
  top: 10,
  width: 200,
  height: 32,
  props: { text: '旧标题' }
};

const planPayload: GenerationPlanPayload = {
  archetype: '通用列表页',
  sections: ['筛选区', '表格区'],
  components: ['table', 'button'],
  dataNeeds: ['客户数据'],
  assumptions: ['按默认租户'],
  questions: ['是否需要导出？']
};

const editValidationIssue: GenerationValidationIssue = {
  path: 'nodes[0]',
  code: 'MISSING_PROP',
  message: '缺少文本属性',
  hint: '补充 text'
};

const editDraft: GenerationDraftPayload = {
  draftId: 4096,
  targetType: 'PAGE_PATCH',
  baseRevision: 6,
  preview: {
    pageId: 'page1',
    projectId: 'proj1',
    mode: 'patch',
    upserts: [
      { id: 'n1', type: 'text', name: '标题', left: 10, top: 10, width: 300, height: 40, props: { text: '欢迎语' } },
      {
        id: 'n2',
        type: 'button',
        name: '按钮',
        left: 10,
        top: 80,
        width: 120,
        height: 32,
        props: { label: '开始使用' }
      }
    ],
    deletes: [],
    changes: [
      { nodeId: 'n1', kind: 'updated' },
      { nodeId: 'n2', kind: 'added' }
    ]
  }
};

const newProjectDraft: GenerationDraftPayload = {
  draftId: 2048,
  targetType: 'NEW_PROJECT',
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
            type: 'pageHeader',
            name: '页头',
            left: 0,
            top: 0,
            width: 1440,
            height: 64,
            props: { title: '客户回访' }
          }
        ]
      }
    ]
  }
};

function editSuccessFrames(): Frame[] {
  return [
    { type: 'run_started', payload: { runId: 'run-edit', sessionId: 'sess-1', intent: 'EDIT_PAGE' } },
    { type: 'plan', payload: planPayload },
    { type: 'delta', payload: { sectionIndex: 0, text: '正在生成标题…' } },
    {
      type: 'section',
      payload: {
        sectionIndex: 0,
        nodes: [
          { id: 'n1', type: 'text', name: '标题', left: 10, top: 10, width: 300, height: 40, props: { text: '欢迎语' } }
        ]
      }
    },
    { type: 'validation', payload: { ok: false, errors: [editValidationIssue] } },
    { type: 'repair', payload: { round: 1, errors: [editValidationIssue] } },
    { type: 'validation', payload: { ok: true, errors: [] } },
    {
      type: 'diff',
      payload: {
        added: ['n2'],
        updated: ['n1'],
        removed: [],
        summary: { added: 1, updated: 1, removed: 0, nodeCount: 2, existingNodeCount: 1, mode: 'patch' }
      }
    },
    { type: 'draft', payload: editDraft },
    {
      type: 'done',
      payload: {
        runId: 'run-edit',
        status: 'SUCCEEDED',
        usage: { promptTokens: 100, completionTokens: 200, latencyMs: 900 }
      }
    }
  ];
}

async function mountWorkbench() {
  const wrapper = mount(GenerationWorkbench);
  await flushPromises();
  return wrapper;
}

function vmOf(wrapper: ReturnType<typeof mount>) {
  return wrapper.vm as unknown as Record<string, unknown>;
}

async function fillPrompt(wrapper: ReturnType<typeof mount>, value: string) {
  await wrapper.find('[data-role="prompt-input"]').setValue(value);
}

async function generate(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('[data-role="generate"]').trigger('click');
  await flushPromises();
}

describe('STUDIO-FE-04 工作台生成链路与请求构造', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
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
    repository.listProjects.mockResolvedValue({
      total: 2,
      rows: [
        { id: 'proj1', projectName: '既有项目' },
        { id: 'proj2', projectName: '第二个项目' }
      ]
    });
    repository.listPages.mockResolvedValue([]);
    generationClient.fetchGenerationRuns.mockResolvedValue([]);
    generationClient.fetchGenerationRunDetail.mockResolvedValue({});
    generationClient.cancelGenerationRun.mockResolvedValue({ runId: 'run-edit', cancelled: true });
    documentStore.doc = { id: 'proj1' };
    documentStore.currentPage = { id: 'page1', name: '首页', components: [pageNode] };
    documentStore.pageRevisions = { page1: 6 };
    selectionStore.selectedIds = ['n1'];
  });

  it('编辑当前页：请求带 PAGE_PATCH/baseRevision/上下文与默认 32768，事件驱动计划/进度/沙箱预览/差异', async () => {
    const requests = mockStream({ frames: editSuccessFrames() });
    const wrapper = await mountWorkbench();
    await fillPrompt(wrapper, '把标题改成欢迎语并加一个开始按钮');
    await generate(wrapper);

    expect(requests).toHaveLength(1);
    const req = requests[0];
    expect(req).toMatchObject({
      prompt: '把标题改成欢迎语并加一个开始按钮',
      intent: 'EDIT_PAGE',
      targetType: 'PAGE_PATCH',
      pageId: 'page1',
      baseRevision: 6,
      projectId: 'proj1',
      maxOutputTokens: 32768,
      protocol: 'v2',
      modelKey: 'p1'
    });
    expect(JSON.parse(String(req.pageContext))).toMatchObject({ pageId: 'page1', pageName: '首页', nodeCount: 1 });
    expect(JSON.parse(String(req.selectionContext))).toMatchObject({ selectedIds: ['n1'] });

    expect(wrapper.find('[data-role="plan-card"]').text()).toContain('生成计划');
    expect(wrapper.find('[data-role="plan-card"]').text()).toContain('通用列表页');
    expect(wrapper.find('[data-role="plan-card"]').text()).toContain('是否需要导出？');
    expect(wrapper.find('[data-role="generation-progress"]').text()).toContain('自动修复 1 轮');
    expect(wrapper.find('[data-role="generation-progress"]').text()).toContain('严格校验：通过');
    expect(wrapper.find('[data-role="generation-progress"]').text()).toContain(
      'token 用量：prompt 100 · completion 200 · 耗时 900 ms'
    );
    expect(wrapper.find('[data-role="generation-progress"]').text()).toContain('run-edit');

    const sandbox = wrapper.find('[data-role="sandbox-preview"]');
    expect(sandbox.text()).toContain('沙箱预览（只读 · 未保存）');
    expect(sandbox.text()).toContain('欢迎语');
    expect(sandbox.text()).toContain('开始使用');
    expect(sandbox.findAll('.wb-node')).toHaveLength(2);
    expect(sandbox.find('.wb-node.is-updated').text()).toContain('欢迎语');
    expect(sandbox.find('.wb-node.is-added').text()).toContain('开始使用');

    const diffActions = wrapper.find('[data-role="diff-actions"]');
    expect(diffActions.text()).toContain('元素级补丁（patch）');
    expect(diffActions.text()).toContain('新增 1');
    expect(diffActions.text()).toContain('更新 1');
    expect(diffActions.text()).toContain('删除 0');
    expect(diffActions.find('[data-role="apply-all"]').attributes('disabled')).toBeUndefined();
    expect(wrapper.find('[data-role="stage-text"]').text()).toContain('生成完成');
    expect(wrapper.find('[data-role="stage-text"]').text()).not.toContain('沙箱');
    const wm = vmOf(wrapper);
    expect(wm.runStatus).toBe('SUCCEEDED');
    expect(wm.sessionTurn).toBe(1);
  });

  it('新建页面：选择目标项目与模板/Block 起点进入请求', async () => {
    const requests = mockStream({
      frames: [
        { type: 'run_started', payload: { runId: 'run-page', sessionId: null, intent: 'CREATE_PAGE' } },
        {
          type: 'done',
          payload: {
            runId: 'run-page',
            status: 'SUCCEEDED',
            usage: { promptTokens: 1, completionTokens: 2, latencyMs: 3 }
          }
        }
      ]
    });
    const wrapper = await mountWorkbench();
    await wrapper.find('[data-mode="CREATE_PAGE"]').trigger('click');
    await wrapper.find('[data-role="project-select"]').setValue('proj2');
    await wrapper.find('[data-role="template-input"]').setValue('tpl-login');
    await wrapper.find('[data-role="block-input"]').setValue('block-header');
    await fillPrompt(wrapper, '生成一个登录页');
    await generate(wrapper);

    expect(repository.listPages).toHaveBeenCalledWith('proj2');
    expect(requests[0]).toMatchObject({
      prompt: '生成一个登录页',
      intent: 'CREATE_PAGE',
      targetType: 'NEW_PAGE',
      projectId: 'proj2',
      templateId: 'tpl-login',
      blockId: 'block-header',
      maxOutputTokens: 32768,
      protocol: 'v2'
    });
    expect(requests[0].pageId).toBeUndefined();
    expect(requests[0].baseRevision).toBeUndefined();
  });

  it('新建项目：缺少项目名称时提示且不发起生成；填写后请求带 projectName/projectType', async () => {
    const requests = mockStream({
      frames: [
        { type: 'run_started', payload: { runId: 'run-proj', sessionId: null, intent: 'CREATE_PROJECT' } },
        { type: 'draft', payload: newProjectDraft },
        {
          type: 'done',
          payload: {
            runId: 'run-proj',
            status: 'SUCCEEDED',
            usage: { promptTokens: 1, completionTokens: 2, latencyMs: 3 }
          }
        }
      ]
    });
    const wrapper = await mountWorkbench();
    await wrapper.find('[data-mode="CREATE_PROJECT"]').trigger('click');
    await fillPrompt(wrapper, '生成客户回访列表页');
    await generate(wrapper);
    expect(generationClient.runGenerationWithBudgetUpgrade).not.toHaveBeenCalled();
    expect(wrapper.find('[data-role="workbench-error"]').text()).toContain('请填写新项目名称');

    await wrapper.find('[data-role="project-name-input"]').setValue('客户回访管理');
    await wrapper.find('[data-role="project-type-select"]').setValue('design');
    await generate(wrapper);
    expect(requests[0]).toMatchObject({
      prompt: '生成客户回访列表页',
      intent: 'CREATE_PROJECT',
      targetType: 'NEW_PROJECT',
      projectName: '客户回访管理',
      projectType: 'design',
      maxOutputTokens: 32768,
      protocol: 'v2'
    });
    expect(wrapper.find('[data-role="sandbox-preview"]').text()).toContain('客户回访');
    expect(wrapper.find('[data-role="partial-reason"]').text()).toContain('不支持逐块应用');
  });

  it('输出预算升档：展示 MODEL_TRUNCATED 提示、重置上次尝试事件态并更新预算显示', async () => {
    const script: MockScript = {
      frames: [
        { type: 'run_started', payload: { runId: 'run-up', sessionId: null, intent: 'EDIT_PAGE' } },
        { type: 'delta', payload: { sectionIndex: 0, text: '新尝试内容' } },
        {
          type: 'done',
          payload: {
            runId: 'run-up',
            status: 'SUCCEEDED',
            usage: { promptTokens: 5, completionTokens: 6, latencyMs: 7 }
          }
        }
      ],
      attempts: 2,
      maxOutputTokens: 32768,
      diagnostics: [{ kind: 'budget_upgrade', event: 'error', message: '输出预算自动升档' }],
      onStart: (_request, handlers) => {
        handlers.onAttemptStart?.(1, { ..._request, maxOutputTokens: 8192 });
        handlers.onEvent?.({ type: 'plan', payload: planPayload, raw: {} } as GenerationV2Event);
        handlers.onEvent?.({
          type: 'delta',
          payload: { sectionIndex: 0, text: '旧尝试内容' },
          raw: {}
        } as GenerationV2Event);
        handlers.onBudgetUpgrade?.(8192, 32768);
        handlers.onDiagnostic?.({ kind: 'budget_upgrade', event: 'error', message: '输出预算自动升档' });
        handlers.onAttemptStart?.(2, { ..._request, maxOutputTokens: 32768 });
      }
    };
    mockStream(script);
    const wrapper = await mountWorkbench();
    await fillPrompt(wrapper, '把标题改成欢迎语');
    await generate(wrapper);

    const notice = wrapper.find('[data-role="budget-notice"]');
    expect(notice.exists()).toBe(true);
    expect(notice.text()).toContain('MODEL_TRUNCATED');
    expect(notice.text()).toContain('8192');
    expect(notice.text()).toContain('32768');
    expect(wrapper.find('[data-role="generation-progress"]').text()).toContain('新尝试内容');
    expect(wrapper.find('[data-role="generation-progress"]').text()).not.toContain('旧尝试内容');
    expect(wrapper.find('[data-role="plan-card"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="generation-progress"]').text()).toContain('容错诊断 1 条');
    expect(wrapper.find('[data-role="generation-progress"]').text()).toContain('输出预算 32768');
  });

  it('失败错误映射：展示错误码/说明/retryable 与重试/冲突刷新当前页面，重试成功后清除错误', async () => {
    mockStream({
      frames: [
        { type: 'run_started', payload: { runId: 'run-fail', sessionId: null, intent: 'EDIT_PAGE' } },
        { type: 'error', payload: { code: 'REVISION_CONFLICT', message: '页面 revision 已变化', retryable: true } },
        {
          type: 'done',
          payload: {
            runId: 'run-fail',
            status: 'FAILED',
            usage: { promptTokens: 0, completionTokens: 0, latencyMs: 20 }
          }
        }
      ],
      status: 'FAILED'
    });
    const wrapper = await mountWorkbench();
    await fillPrompt(wrapper, '把标题改大');
    await generate(wrapper);

    const errorCard = wrapper.find('[data-role="run-error"]');
    expect(errorCard.exists()).toBe(true);
    expect(errorCard.text()).toContain('REVISION_CONFLICT');
    expect(errorCard.text()).toContain('页面已被其他会话修改');
    expect(errorCard.text()).toContain('页面 revision 已变化');
    expect(errorCard.text()).toContain('retryable 是');

    await errorCard.findAll('button')[1].trigger('click');
    await flushPromises();
    expect(repository.getPage).toHaveBeenCalledWith('page1');
    expect(documentStore.revertPageFromRecord).toHaveBeenCalledWith('page1', expect.objectContaining({ revision: 7 }));

    mockStream({
      frames: [
        { type: 'run_started', payload: { runId: 'run-ok', sessionId: null, intent: 'EDIT_PAGE' } },
        {
          type: 'done',
          payload: {
            runId: 'run-ok',
            status: 'SUCCEEDED',
            usage: { promptTokens: 1, completionTokens: 2, latencyMs: 3 }
          }
        }
      ]
    });
    await wrapper.find('[data-role="retry-generate"]').trigger('click');
    await flushPromises();
    expect(generationClient.runGenerationWithBudgetUpgrade).toHaveBeenCalledTimes(2);
    expect(wrapper.find('[data-role="run-error"]').exists()).toBe(false);
  });

  it('停止生成：调用流 abort 并经 studio.ai.generation.cancel 取消服务端运行，恢复可操作状态', async () => {
    let resolveDone: ((value: GenerationOutcome) => void) | null = null;
    const abortSpy = vi.fn(() => {
      resolveDone?.({
        status: 'ABORTED',
        runId: 'run-stop',
        sessionId: null,
        events: ['run_started'],
        draft: null,
        error: mapGenerationError('CANCELLED', '已停止生成', true),
        usage: null,
        diagnostics: [{ kind: 'aborted', message: '用户已停止生成' }],
        attempts: 1,
        budgetUpgraded: false,
        maxOutputTokens: 32768
      });
    });
    generationClient.runGenerationWithBudgetUpgrade.mockImplementation(
      (_request: GenerationRequest, handlers: GenerationStreamHandlers) => {
        handlers.onEvent?.({
          type: 'run_started',
          payload: { runId: 'run-stop', sessionId: null, intent: 'EDIT_PAGE' },
          raw: {}
        } as GenerationV2Event);
        const done = new Promise<GenerationOutcome>(resolve => {
          resolveDone = resolve;
        });
        return { abort: abortSpy, done };
      }
    );
    const wrapper = await mountWorkbench();
    await fillPrompt(wrapper, '生成一个长页面');
    await wrapper.find('[data-role="generate"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-role="stop"]').exists()).toBe(true);

    await wrapper.find('[data-role="stop"]').trigger('click');
    await flushPromises();
    expect(abortSpy).toHaveBeenCalledTimes(1);
    expect(executor.execute).toHaveBeenCalledWith('studio.ai.generation.cancel', { runId: 'run-stop' });
    expect(generationClient.cancelGenerationRun).not.toHaveBeenCalled();
    const wm = vmOf(wrapper);
    expect(wm.busy).toBe(false);
    expect(String(wm.stageText)).toContain('已停止生成');
  });

  it('放弃清空草稿与预览；新会话清空会话信息', async () => {
    mockStream({ frames: editSuccessFrames() });
    const wrapper = await mountWorkbench();
    await fillPrompt(wrapper, '把标题改成欢迎语');
    await generate(wrapper);
    expect(wrapper.find('[data-role="sandbox-preview"]').text()).toContain('欢迎语');
    expect(wrapper.find('[data-role="session-info"]').text()).toContain('已完成 1 轮');

    await wrapper.find('[data-role="discard"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-role="sandbox-preview"]').text()).toContain('尚无预览内容');
    expect(wrapper.find('[data-role="diff-actions"]').exists()).toBe(false);
    const wm = vmOf(wrapper);
    expect(wm.draft).toBeNull();

    mockStream({ frames: editSuccessFrames() });
    await generate(wrapper);
    expect(wrapper.find('[data-role="session-info"]').exists()).toBe(true);
    await wrapper.find('[data-role="new-session"]').trigger('click');
    await flushPromises();
    expect(wm.sessionId).toBe('');
    expect(wm.sessionTurn).toBe(0);
    expect(wrapper.find('[data-role="session-info"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="sandbox-preview"]').text()).toContain('尚无预览内容');
  });

  it('帮助我描述：示例提示不少于 6 条，点击后填入需求输入框', async () => {
    const wrapper = await mountWorkbench();
    const examples = wrapper.findAll('[data-role="example-option"]');
    expect(examples.length).toBe(WORKBENCH_EXAMPLES.length);
    expect(examples.length).toBeGreaterThanOrEqual(6);
    await examples[0].trigger('click');
    const textarea = wrapper.find('[data-role="prompt-input"]').element as HTMLTextAreaElement;
    expect(textarea.value).toBe(WORKBENCH_EXAMPLES[0].prompt);
  });

  it('无可用模型时展示提示、禁用生成并拒绝发起请求', async () => {
    client.fetchAiModels.mockResolvedValueOnce([]);
    const wrapper = await mountWorkbench();
    expect(wrapper.find('[data-role="model-unavailable"]').text()).toContain('未配置可用 AI 模型');
    expect(wrapper.find('[data-role="generate"]').attributes('disabled')).toBeDefined();
    await (vmOf(wrapper).onGenerate as () => Promise<void>)();
    await flushPromises();
    expect(generationClient.runGenerationWithBudgetUpgrade).not.toHaveBeenCalled();
    expect(wrapper.find('[data-role="workbench-error"]').text()).toContain('当前没有可用 AI 模型');
  });

  it('模型加载中显示加载态并禁用生成，不误报「未配置可用 AI 模型」', async () => {
    let resolveModels!: (value: unknown[]) => void;
    client.fetchAiModels.mockReturnValueOnce(
      new Promise(resolve => {
        resolveModels = resolve;
      })
    );
    const wrapper = mount(GenerationWorkbench);
    await flushPromises();
    expect(wrapper.find('[data-role="model-loading"]').text()).toContain('正在加载可用 AI 模型');
    expect(wrapper.find('[data-role="model-unavailable"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="model-select"]').attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-role="generate"]').attributes('disabled')).toBeDefined();

    resolveModels([{ id: 'p1', name: '本地模型', type: 'OPENAI_COMPATIBLE', model: 'demo', enabled: true }]);
    await flushPromises();
    expect(wrapper.find('[data-role="model-loading"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="model-unavailable"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="model-select"]').attributes('disabled')).toBeUndefined();
    expect(wrapper.find('[data-role="model-select"]').text()).toContain('本地模型');
  });

  it('模型加载失败显示失败原因与重试入口，重试成功后恢复可选', async () => {
    client.fetchAiModels.mockRejectedValueOnce(new Error('网关暂时不可用'));
    const wrapper = await mountWorkbench();
    expect(wrapper.find('[data-role="model-load-error"]').text()).toContain('网关暂时不可用');
    expect(wrapper.find('[data-role="model-unavailable"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="generate"]').attributes('disabled')).toBeDefined();

    client.fetchAiModels.mockResolvedValueOnce([
      { id: 'p1', name: '本地模型', type: 'OPENAI_COMPATIBLE', model: 'demo', enabled: true }
    ]);
    await wrapper.find('[data-role="retry-models"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-role="model-load-error"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="model-select"]').text()).toContain('本地模型');
  });
});

describe('STUDIO-FE-04 工作台生成历史与文案限制', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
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
    generationClient.cancelGenerationRun.mockResolvedValue({ runId: 'run-edit', cancelled: true });
    documentStore.doc = { id: 'proj1' };
    documentStore.currentPage = { id: 'page1', name: '首页', components: [pageNode] };
    documentStore.pageRevisions = { page1: 6 };
    selectionStore.selectedIds = ['n1'];
  });

  const historyRows: GenerationRunView[] = [
    {
      runId: 'run-cache',
      projectId: 'proj1',
      pageId: 'page1',
      draftId: '4096',
      sessionId: 'sess-1',
      userId: 'u1',
      intent: 'EDIT_PAGE',
      status: 'SUCCEEDED',
      modelKey: 'p1',
      promptTokens: 100,
      completionTokens: 200,
      latencyMs: 900,
      repairCount: 1,
      errorCode: null,
      requestSummary: { promptDigest: 'abcdef0123456789', promptLength: 7, modelKey: 'p1', projectId: 'proj1' },
      resultSummary: null,
      createTime: '2026-12-28 01:00:00',
      updateTime: '2026-12-28 01:00:01'
    },
    {
      runId: 'run-h2',
      projectId: 'proj1',
      pageId: 'page1',
      draftId: null,
      sessionId: null,
      userId: 'u1',
      intent: 'CREATE_PROJECT',
      status: 'FAILED',
      modelKey: 'p1',
      promptTokens: 10,
      completionTokens: 20,
      latencyMs: 800,
      repairCount: 0,
      errorCode: 'VALIDATION_FAILED',
      requestSummary: { promptDigest: 'zzz', promptLength: 9 },
      resultSummary: { validation: { errors: [{ path: 'nodes[0]', code: 'MISSING_PROP', message: '缺少必填字段' }] } },
      createTime: '2026-12-28 00:59:00',
      updateTime: '2026-12-28 00:59:01'
    }
  ];

  it('历史列表展示状态/耗时/token/修复轮/失败原因，详情只读展示摘要', async () => {
    generationClient.fetchGenerationRuns.mockResolvedValue(historyRows);
    generationClient.fetchGenerationRunDetail.mockResolvedValue({
      ...historyRows[0],
      requestSummary: { promptDigest: 'abcdef0123456789', promptLength: 12 }
    });
    const wrapper = await mountWorkbench();
    const history = wrapper.find('[data-role="generation-history"]');
    expect(history.text()).toContain('SUCCEEDED');
    expect(history.text()).toContain('FAILED');
    expect(history.text()).toContain('耗时 900 ms');
    expect(history.text()).toContain('token 100/200');
    expect(history.text()).toContain('修复 1 轮');
    expect(history.text()).toContain('失败原因：');
    expect(history.text()).toContain('缺少必填字段');
    expect(history.text()).toContain('run-h2');

    await wrapper.find('[data-run-id="run-cache"] [data-role="history-detail"]').trigger('click');
    await flushPromises();
    expect(generationClient.fetchGenerationRunDetail).toHaveBeenCalledWith('run-cache');
    const detail = wrapper.find('[data-role="history-detail-panel"]');
    expect(detail.exists()).toBe(true);
    expect(detail.text()).toContain('提示词摘要：abcdef012345…（长度 12）（服务端不保存原文）');
    expect(detail.text()).toContain('"runId": "run-cache"');
  });

  it('历史重试：无本地缓存时不发起假重试，恢复模式并如实提示服务端不存 prompt 原文', async () => {
    generationClient.fetchGenerationRuns.mockResolvedValue(historyRows);
    const wrapper = await mountWorkbench();
    await wrapper.find('[data-run-id="run-h2"] [data-role="history-retry"]').trigger('click');
    await flushPromises();

    expect(generationClient.runGenerationWithBudgetUpgrade).not.toHaveBeenCalled();
    const notice = wrapper.find('[data-role="history-notice"]');
    expect(notice.exists()).toBe(true);
    expect(notice.text()).toContain('promptDigest');
    expect(notice.text()).toContain('不保存提示词原文');
    expect((wrapper.find('[data-role="prompt-input"]').element as HTMLTextAreaElement).value).toBe('');
    expect(wrapper.find('[data-mode="CREATE_PROJECT"]').classes()).toContain('is-active');
  });

  it('历史重试：本会话有本地 prompt 缓存时重建请求并重新生成，刷新历史', async () => {
    const requests = mockStream({ frames: editSuccessFrames() });
    const wrapper = await mountWorkbench();
    await fillPrompt(wrapper, '把标题改成欢迎语');
    const cachedRow: GenerationRunView = { ...historyRows[0], runId: 'run-edit' };
    generationClient.fetchGenerationRuns.mockResolvedValue([cachedRow, historyRows[1]]);
    await generate(wrapper);
    expect(requests).toHaveLength(1);

    await wrapper.find('[data-run-id="run-edit"] [data-role="history-retry"]').trigger('click');
    await flushPromises();
    expect(requests).toHaveLength(2);
    expect(requests[1]).toMatchObject({
      prompt: '把标题改成欢迎语',
      intent: 'EDIT_PAGE',
      targetType: 'PAGE_PATCH',
      pageId: 'page1',
      baseRevision: 6,
      maxOutputTokens: 32768,
      protocol: 'v2'
    });
    expect((wrapper.find('[data-role="prompt-input"]').element as HTMLTextAreaElement).value).toBe('把标题改成欢迎语');
    expect(generationClient.fetchGenerationRuns.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('文案辅助：非文本承载节点拒绝写入并提示，不调用 Action', async () => {
    documentStore.currentPage = {
      id: 'page1',
      name: '首页',
      components: [{ id: 'n1', type: 'card', name: '卡片', left: 0, top: 0, width: 100, height: 60, props: {} }]
    };
    client.streamAiGenerate.mockReturnValue({
      abort: vi.fn(),
      done: Promise.resolve({
        taskType: 'COPYWRITING',
        uiMode: null,
        nodes: [],
        copyCandidates: [{ text: '立即提交', rationale: '简洁' }]
      })
    });
    const wrapper = await mountWorkbench();
    await wrapper.find('[data-role="copy-prompt"]').setValue('写 3 条按钮文案');
    await wrapper.find('[data-role="copy-generate"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-role="copywriting-panel"]').text()).toContain('当前选中节点不支持写入文案');
    await (vmOf(wrapper).onApplyCopy as () => Promise<void>)();
    await flushPromises();
    expect(executor.execute).not.toHaveBeenCalled();
  });
});
