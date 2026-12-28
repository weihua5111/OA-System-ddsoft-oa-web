/**
 * STUDIO-FE-09：视觉复刻阶段、并排对比、SIR 审阅与 Action 应用回滚测试。
 * 覆盖：五阶段进度（解析 → SIR → 映射 → diff → 草稿）、并排对比与差异高亮、视口切换（1440/768/390）、
 * 区块级操作（接受/重生成/调整）、SIR 编辑本地校验并带入重生成指令、iframe sandbox 无脚本与同源预览、
 * 无 draftId 如实提示不可应用、DOM_ONLY 降级提示、RUNNING 轮询停止与 URL 取消、
 * URL 失败重试与不可重试提示、应用/回滚/HITL 经 FE-06 同一 Action 通道并展示幂等重放回执。
 * 20261228-chenweihua STUDIO-FE-09
 */
import type { Ref } from 'vue';
import { nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import VisualClonePanel from '../VisualClonePanel.vue';
import {
  type UrlConfig,
  type VisionAssetView,
  type VisionConfig,
  type VisualRunResult
} from '../../../../core/ai/visionTypes';
import { VisualApiError as ClientVisualApiError } from '../../../../core/ai/visionClient';

const executor = vi.hoisted(() => ({
  state: null as { executing: Ref<boolean>; pending: Ref<Record<string, unknown> | null> } | null,
  execute: vi.fn(),
  approvePending: vi.fn(),
  rejectPending: vi.fn(),
  reset: vi.fn()
}));

const vision = vi.hoisted(() => ({
  fetchVisionConfig: vi.fn(),
  fetchUrlConfig: vi.fn(),
  uploadVisionImage: vi.fn(),
  uploadVisionPaste: vi.fn(),
  fetchVisionAsset: vi.fn(),
  cloneVisionImage: vi.fn(),
  cloneUrlPage: vi.fn(),
  fetchVisualRun: vi.fn(),
  cancelUrlRun: vi.fn()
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

vi.mock('@/utils/service', () => ({
  getServiceBaseURL: () => ({ baseURL: '/dev-api' })
}));

vi.mock('../../../../core/ai/visionClient', async importOriginal => {
  const actual = await importOriginal<typeof import('../../../../core/ai/visionClient')>();
  return {
    ...actual,
    fetchVisionConfig: vision.fetchVisionConfig,
    fetchUrlConfig: vision.fetchUrlConfig,
    uploadVisionImage: vision.uploadVisionImage,
    uploadVisionPaste: vision.uploadVisionPaste,
    fetchVisionAsset: vision.fetchVisionAsset,
    cloneVisionImage: vision.cloneVisionImage,
    cloneUrlPage: vision.cloneUrlPage,
    fetchVisualRun: vision.fetchVisualRun,
    cancelUrlRun: vision.cancelUrlRun
  };
});

const visionConfig: VisionConfig = {
  enabled: true,
  globalEnabled: true,
  tenantId: 'tenant-1',
  noticeRequired: true,
  noticeText: '图片将发送给外部视觉模型分析。',
  providerDescription: '视觉模型',
  allowedFormats: ['PNG', 'JPEG', 'WEBP'],
  rejectedFormats: ['SVG'],
  maxBytes: 10 * 1024 * 1024,
  maxPixels: 40_000_000,
  maxDimension: 12000,
  viewports: [1440, 768, 390],
  metadataStripping: true,
  exifStripping: true,
  managedAsset: true,
  ocrMode: '',
  omniparser: ''
};

const urlConfig: UrlConfig = {
  enabled: true,
  globalEnabled: true,
  tenantId: 'tenant-1',
  allowedSchemes: ['http', 'https'],
  allowedPorts: [],
  blockPrivateNetworks: true,
  internalAllowlistConfigured: false,
  domainAllowlistConfigured: false,
  robotsRespected: true,
  readOnly: true,
  methodsAllowed: ['GET'],
  noCredentialFill: true,
  noExternalHotlink: true,
  externalAssetPolicy: 'placeholder-no-hotlink',
  modes: ['DOM_PLUS_VLM', 'DOM_ONLY'],
  vlmEnrichEnabled: true,
  viewports: [1440, 768, 390],
  diffMaxRounds: 3,
  noticeText: '仅抓取公开或已授权页面，不代填凭据、不提交表单。',
  loginHint: '需要登录时返回 URL_AUTH_REQUIRED，请改用上传截图。'
};

const asset: VisionAssetView = {
  assetId: 'asset-77',
  projectId: 'proj1',
  assetName: 'ref.png',
  format: 'PNG',
  mimeType: 'image/png',
  fileSize: 9,
  width: 800,
  height: 600,
  sha256: 'sha256-test',
  exifStripped: true,
  metadataStripped: true,
  virusScanStatus: 'CLEAN',
  status: 'ACTIVE'
};

function makeRunResult(overrides: Partial<VisualRunResult> = {}): VisualRunResult {
  return {
    runId: 'run-1',
    status: 'SUCCEEDED',
    errorCode: '',
    assetId: '',
    requestedUrl: '',
    finalUrl: '',
    modelKey: '',
    endpoint: '',
    model: '',
    mode: 'VLM',
    degraded: false,
    latencyMs: 300,
    nodeCount: 8,
    compileRepairRounds: 0,
    compileRepaired: false,
    perception: {},
    usage: {},
    mapping: null,
    diff: null,
    multiViewport: null,
    fidelity: null,
    fidelityJudge: null,
    sir: null,
    draftId: '',
    previewToken: '',
    ...overrides
  };
}

const fullSir = {
  sirVersion: '1.0',
  source: 'IMAGE',
  pageTitle: '参考页',
  archetype: 'landing',
  tokens: {},
  sections: [
    {
      id: 's1',
      role: 'hero',
      confidence: 0.92,
      children: [
        {
          id: 'c1',
          catalogType: 'button',
          text: '立即体验',
          confidence: 0.8,
          children: []
        }
      ]
    }
  ]
};

const fullImageResult = makeRunResult({
  runId: 'vis-run-9',
  mode: 'VLM',
  previewToken: 'ptok-9',
  mapping: {
    totalElements: 4,
    mappedElements: 3,
    mappingCoverage: 0.75,
    typeCounts: { button: 2, input: 1 },
    unmapped: [{ elementId: 'e9', catalogType: 'chart', reason: '不支持图表', suggestion: '手工实现' }]
  },
  diff: {
    initialSsim: 0.45,
    finalSsim: 0.9,
    rounds: 2,
    converged: true,
    stabilized: false,
    stopReason: 'SSIM_TARGET',
    renderMethod: 'playwright',
    renderPlaywrightUsed: true,
    renderOk: true,
    renderMetadata: {},
    roundRecords: [
      {
        round: 1,
        ssim: 0.72,
        delta: 0.27,
        pixelDiffRatio: 0.12,
        patchedNodeIds: ['n1'],
        accepted: true,
        renderMethod: 'playwright',
        worstTiles: ['tile-3,2']
      },
      {
        round: 2,
        ssim: 0.9,
        delta: 0.18,
        pixelDiffRatio: 0.04,
        patchedNodeIds: ['n2'],
        accepted: true,
        renderMethod: 'playwright',
        worstTiles: []
      }
    ]
  },
  sir: fullSir
});

async function selectPng(wrapper: ReturnType<typeof mount>) {
  const input = wrapper.find('[data-role="image-file-input"]');
  const file = new File(['png-bytes'], 'ref.png', { type: 'image/png' });
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
  await input.trigger('change');
  await wrapper.find('[data-role="image-notice-ack"]').setValue(true);
  await wrapper.find('[data-role="image-upload-submit"]').trigger('click');
  await flushPromises();
}

function mountPanel(kind: 'image' | 'url') {
  return mount(VisualClonePanel, {
    props: { kind, projectId: 'proj1', pageId: 'page1' }
  });
}

async function mountReady(kind: 'image' | 'url') {
  const wrapper = mountPanel(kind);
  await flushPromises();
  return wrapper;
}

async function submitUrl(wrapper: ReturnType<typeof mount>, url: string) {
  await wrapper.find('[data-role="url-input"]').setValue(url);
  await wrapper.find('[data-role="url-clone-submit"]').trigger('click');
  await flushPromises();
}

describe('STUDIO-FE-09 图片复刻：五阶段、并排对比、SIR 编辑与区块操作', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    executor.state!.executing.value = false;
    executor.state!.pending.value = null;
    executor.execute.mockResolvedValue({ status: 'SUCCESS', invocationId: 1 });
    vision.fetchVisionConfig.mockResolvedValue(visionConfig);
    vision.fetchUrlConfig.mockResolvedValue(urlConfig);
    vision.uploadVisionImage.mockResolvedValue({ asset, reused: false, assetId: 'asset-77' });
    vision.cloneVisionImage.mockResolvedValue(fullImageResult);
  });

  it('展示五阶段与差异高亮/视口/iframe sandbox；SIR 编辑带入指令；无 draftId 不可应用', async () => {
    const wrapper = await mountReady('image');
    await selectPng(wrapper);
    await wrapper.find('[data-role="image-clone-submit"]').trigger('click');
    await flushPromises();

    expect(vision.cloneVisionImage).toHaveBeenCalledWith(
      expect.objectContaining({
        assetId: 'asset-77',
        projectId: 'proj1',
        pageId: 'page1',
        generateDraftPreview: true,
        multiViewport: true
      })
    );
    expect(wrapper.find('[data-role="clone-run-id"]').text()).toContain('vis-run-9');
    expect(wrapper.find('[data-role="clone-stage-parse"]').attributes('data-state')).toBe('done');
    expect(wrapper.find('[data-role="clone-stage-sir"]').attributes('data-state')).toBe('done');
    expect(wrapper.find('[data-role="clone-stage-mapping"]').attributes('data-state')).toBe('done');
    expect(wrapper.find('[data-role="clone-stage-diff"]').attributes('data-state')).toBe('done');
    expect(wrapper.find('[data-role="clone-stage-draft"]').attributes('data-state')).toBe('blocked');
    expect(wrapper.find('[data-role="clone-stage-diff"]').text()).toContain('SSIM 0.45 → 0.9');

    expect(wrapper.find('[data-role="compare-left"]').text()).toContain('ref.png');
    const iframe = wrapper.find('[data-role="compare-preview-iframe"]');
    expect(iframe.exists()).toBe(true);
    expect(iframe.attributes('sandbox')).toBe('');
    expect(iframe.attributes('title')).toContain('生成页面只读预览');
    expect(iframe.attributes('referrerpolicy')).toBe('no-referrer');
    expect(iframe.attributes('src')).toContain('/studio/ai/vision/preview/ptok-9');
    expect(iframe.attributes('srcdoc')).toBeUndefined();

    const diffSection = wrapper.find('[data-role="diff-highlight"]');
    expect(diffSection.text()).toContain('0.450 → 0.900');
    expect(diffSection.text()).toContain('已收敛');
    expect(diffSection.text()).toContain('SSIM_TARGET');
    expect(wrapper.find('[data-role="diff-tile"]').text()).toBe('tile-3,2');
    expect(wrapper.find('[data-role="diff-round-1"]').exists()).toBe(true);
    expect(wrapper.find('[data-role="diff-round-2"]').exists()).toBe(true);

    const blocks = wrapper.findAll('[data-role="block-item"]');
    expect(blocks.length).toBeGreaterThanOrEqual(4);
    expect(wrapper.find('[data-role="block-list"]').text()).toContain('不支持图表');
    expect(wrapper.find('[data-role="apply-unavailable"]').text()).toContain('未创建草稿');
    expect(wrapper.find('[data-role="visual-apply"]').attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-role="visual-rollback"]').attributes('disabled')).toBeDefined();

    // 视口切换 1440 → 768 影响右侧画布宽度，aria 状态同步
    expect(wrapper.find('[data-role="viewport-switch"]').attributes('role')).toBe('group');
    expect(wrapper.find('[data-role="viewport-option-1440"]').attributes('aria-pressed')).toBe('true');
    expect(wrapper.find('[data-role="viewport-option-1440"]').attributes('aria-label')).toContain('1440');
    await wrapper.find('[data-role="viewport-option-768"]').trigger('click');
    expect(wrapper.find('[data-role="viewport-option-768"]').attributes('aria-pressed')).toBe('true');
    expect((wrapper.find('[data-role="compare-preview-iframe"]').element as HTMLIFrameElement).style.width).toBe(
      '768px'
    );
    expect(wrapper.find('[data-role="viewport-option-390"]').exists()).toBe(true);

    // SIR 可编辑：输入 aria-label 存在，编辑后带入重生成指令
    const roleInput = wrapper.find('[data-role="sir-section-role"]');
    expect(roleInput.attributes('aria-label')).toContain('编辑区块 s1 标题');
    await roleInput.setValue('主视觉区');
    await wrapper.find('[data-role="sir-child-text"]').setValue('马上体验');
    expect(wrapper.find('[data-role="sir-errors"]').exists()).toBe(false);

    await wrapper.find('[data-role="image-clone-submit"]').trigger('click');
    await flushPromises();
    const instructionArg = String(vision.cloneVisionImage.mock.calls[1][0].instruction ?? '');
    expect(instructionArg).toContain('区块标题「hero」改为「主视觉区」');
    expect(instructionArg).toContain('元素 button c1 文本改为「马上体验」');
    expect(wrapper.find('[data-role="clone-stage-parse"]').attributes('data-state')).toBe('done');

    // 区块操作：调整预填指令、重生成再次调用克隆、接受在无 draftId 时不走 Action 且如实提示
    await wrapper.find('[data-role="block-adjust"]').trigger('click');
    await nextTick();
    const textarea = wrapper.find('[data-role="image-instruction-input"]');
    expect((textarea.element as HTMLTextAreaElement).value).toContain('调整区块「button × 2」：');
    expect(wrapper.find('[data-role="block-accept"]').attributes('aria-label')).toContain('接受区块');

    const callsBeforeRegenerate = vision.cloneVisionImage.mock.calls.length;
    await wrapper.find('[data-role="block-regenerate"]').trigger('click');
    await flushPromises();
    expect(vision.cloneVisionImage.mock.calls.length).toBe(callsBeforeRegenerate + 1);
    expect(String(vision.cloneVisionImage.mock.calls[callsBeforeRegenerate][0].instruction ?? '')).toContain(
      '聚焦区块「button × 2」重新生成'
    );

    await wrapper.find('[data-role="block-accept"]').trigger('click');
    await flushPromises();
    expect(executor.execute).not.toHaveBeenCalled();
    expect(wrapper.find('[data-role="apply-notice"]').text()).toContain('未创建草稿');
    expect(wrapper.find('[data-role="visual-apply"]').attributes('aria-label')).toContain('studio.ai.draft.apply');
  });
});

describe('STUDIO-FE-09 网址复刻：降级提示、应用回滚 Action 通道与 HITL', () => {
  const urlResult = makeRunResult({
    runId: 'url-run-9',
    mode: 'DOM_ONLY',
    degraded: true,
    requestedUrl: 'https://example.com/page',
    finalUrl: 'https://example.com/page',
    draftId: 'draft-88',
    perception: { vlmErrorCode: 'MODEL_CAPABILITY_UNAVAILABLE' },
    mapping: {
      totalElements: 4,
      mappedElements: 3,
      mappingCoverage: 0.75,
      typeCounts: { button: 2 },
      unmapped: []
    }
  });

  beforeEach(() => {
    vi.resetAllMocks();
    executor.state!.executing.value = false;
    executor.state!.pending.value = null;
    vision.fetchUrlConfig.mockResolvedValue({ ...urlConfig, modes: ['DOM_ONLY'], vlmEnrichEnabled: false });
    vision.cloneUrlPage.mockResolvedValue(urlResult);
  });

  it('DOM_ONLY 降级如实提示；应用/回滚走 studio.ai.draft.apply/rollback；待确认经确认卡并展示幂等重放回执', async () => {
    const wrapper = await mountReady('url');
    expect(wrapper.find('[data-role="url-mode-hint"]').text()).toContain('DOM_ONLY');
    expect(wrapper.find('[data-role="url-mode-hint"]').text()).toContain('降级');
    expect(wrapper.find('[data-role="url-clone-submit"]').attributes('disabled')).toBeDefined();

    await submitUrl(wrapper, 'https://example.com/page');
    expect(vision.cloneUrlPage).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'https://example.com/page', projectId: 'proj1', pageId: 'page1' })
    );
    expect(wrapper.find('[data-role="clone-degraded"]').text()).toContain('已降级为结构模式（DOM_ONLY）');
    expect(wrapper.find('[data-role="clone-degraded"]').text()).toContain('MODEL_CAPABILITY_UNAVAILABLE');
    expect(wrapper.find('[data-role="clone-stage-draft"]').attributes('data-state')).toBe('done');
    expect(wrapper.find('[data-role="clone-stage-draft"]').text()).toContain('draft-88');
    expect(wrapper.find('[data-role="compare-unavailable"]').text()).toContain('75.0%');
    expect(wrapper.find('[data-role="apply-draft-id"]').text()).toContain('draft-88');
    expect(wrapper.find('[data-role="visual-apply"]').attributes('disabled')).toBeUndefined();

    executor.execute.mockResolvedValueOnce({
      status: 'PENDING_CONFIRMATION',
      message: '动作 studio.ai.draft.apply 需要人工确认（确认单 21）',
      hitlId: 21,
      confirmCode: 'HITL-9',
      requestKey: 'req-9'
    });
    await wrapper.find('[data-role="visual-apply"]').trigger('click');
    await flushPromises();
    expect(executor.execute).toHaveBeenCalledWith('studio.ai.draft.apply', {
      draftId: 'draft-88',
      versionLabel: 'AI 视觉复刻：人工确认'
    });
    expect(wrapper.find('[data-role="apply-notice"]').text()).toContain('待人工确认');

    executor.state!.pending.value = {
      action: 'studio.ai.draft.apply',
      args: { draftId: 'draft-88', versionLabel: 'AI 视觉复刻：人工确认' },
      requestKey: 'req-9',
      hitlId: 21,
      confirmCode: 'HITL-9',
      risk: 'L2',
      dualReviewRequired: false,
      confirmCard: { businessDefinition: '应用视觉复刻草稿并创建版本快照' }
    };
    await nextTick();
    expect(wrapper.find('[data-role="hitl-card"]').text()).toContain('确认单 21');
    expect(wrapper.find('[data-role="hitl-card"]').text()).toContain('应用视觉复刻草稿并创建版本快照');

    executor.approvePending.mockImplementation(async () => {
      executor.state!.pending.value = null;
      return {
        status: 'SUCCESS',
        message: '动作 studio.ai.draft.apply 执行成功（幂等重放）',
        invocationId: 101,
        hitlId: 21,
        requestKey: 'req-9',
        result: { idempotentReplay: true }
      };
    });
    await wrapper.find('[data-role="hitl-approve"]').trigger('click');
    await flushPromises();
    expect(executor.approvePending).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[data-role="hitl-card"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="apply-applied"]').text()).toContain('draft-88');
    expect(wrapper.find('[data-role="action-receipt"]').text()).toContain('幂等重放');
    expect(wrapper.find('[data-role="action-receipt"]').text()).toContain('调用单 101');
    expect(wrapper.find('[data-role="visual-rollback"]').attributes('disabled')).toBeUndefined();

    executor.execute.mockResolvedValueOnce({
      status: 'SUCCESS',
      message: '草稿 draft-88 已回退',
      invocationId: 102
    });
    await wrapper.find('[data-role="visual-rollback"]').trigger('click');
    await flushPromises();
    expect(executor.execute).toHaveBeenLastCalledWith('studio.ai.draft.rollback', { draftId: 'draft-88' });
    expect(wrapper.find('[data-role="apply-applied"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="apply-notice"]').text()).toContain('已回退');
    expect(wrapper.find('[data-role="visual-rollback"]').attributes('disabled')).toBeDefined();
  });

  it('RUNNING 时可停止轮询释放操作；URL 运行可调用取消端点并展示取消结果', async () => {
    vision.cloneUrlPage.mockResolvedValue(
      makeRunResult({ runId: 'url-live-1', status: 'RUNNING', mode: 'DOM_PLUS_VLM' })
    );
    const wrapper = await mountReady('url');
    await submitUrl(wrapper, 'https://example.com/live');
    expect(wrapper.find('[data-role="clone-run-id"]').text()).toContain('url-live-1');
    expect(wrapper.find('[data-role="clone-cancel"]').attributes('disabled')).toBeUndefined();
    expect(wrapper.find('[data-role="clone-stop-polling"]').exists()).toBe(true);

    await wrapper.find('[data-role="clone-stop-polling"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-role="clone-stop-polling"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="clone-status"]').text()).toContain('已停止轮询');
    expect(wrapper.find('[data-role="url-clone-submit"]').attributes('disabled')).toBeUndefined();
    wrapper.unmount();

    vision.cloneUrlPage.mockResolvedValue(
      makeRunResult({ runId: 'url-live-2', status: 'RUNNING', mode: 'DOM_PLUS_VLM' })
    );
    vision.cancelUrlRun.mockResolvedValue({
      runId: 'url-live-2',
      cancelled: true,
      status: 'CANCELLED',
      note: '已置取消标记'
    });
    const wrapper2 = await mountReady('url');
    await submitUrl(wrapper2, 'https://example.com/live2');
    await wrapper2.find('[data-role="clone-cancel"]').trigger('click');
    await flushPromises();
    expect(vision.cancelUrlRun).toHaveBeenCalledWith('url-live-2');
    expect(wrapper2.find('[data-role="clone-status"]').text()).toContain('已发出取消信号');
    expect(wrapper2.find('[data-role="clone-status"]').text()).toContain('状态 CANCELLED');
    expect(wrapper2.find('[data-role="clone-status"]').text()).toContain('已置取消标记');
    expect(wrapper2.find('[data-role="clone-stop-polling"]').exists()).toBe(false);
    wrapper2.unmount();
  });

  it('失败展示错误码与重试门禁：不可重试按钮禁用，可重试重试后成功', async () => {
    vision.cloneUrlPage.mockRejectedValueOnce(
      new ClientVisualApiError('目标站点 robots.txt 不允许抓取', 'URL_ROBOTS_DISALLOWED', false)
    );
    const wrapper = await mountReady('url');
    await submitUrl(wrapper, 'https://example.com/robots');
    expect(wrapper.find('[data-role="clone-error-code"]').text()).toBe('URL_ROBOTS_DISALLOWED');
    expect(wrapper.find('[data-role="clone-error"]').text()).toContain('不可重试');
    expect(wrapper.find('[data-role="clone-retry"]').attributes('disabled')).toBeDefined();
    wrapper.unmount();

    vision.cloneUrlPage.mockReset();
    vision.cloneUrlPage
      .mockRejectedValueOnce(new ClientVisualApiError('抓取超时，请稍后重试', 'URL_TIMEOUT', true))
      .mockResolvedValueOnce(makeRunResult({ runId: 'url-retry-1', status: 'SUCCEEDED' }));
    const wrapper2 = await mountReady('url');
    await submitUrl(wrapper2, 'https://example.com/retry');
    expect(wrapper2.find('[data-role="clone-error-code"]').text()).toBe('URL_TIMEOUT');
    expect(wrapper2.find('[data-role="clone-retry"]').attributes('disabled')).toBeUndefined();
    expect(wrapper2.find('[data-role="clone-error"]').text()).toContain('抓取超时');
    await wrapper2.find('[data-role="clone-retry"]').trigger('click');
    await flushPromises();
    expect(vision.cloneUrlPage).toHaveBeenCalledTimes(2);
    expect(wrapper2.find('[data-role="clone-error"]').exists()).toBe(false);
    expect(wrapper2.find('[data-role="clone-status"]').text()).toContain('生成完成');
    expect(wrapper2.find('[data-role="side-by-side-compare"]').exists()).toBe(true);
  });
});

describe('STUDIO-FE-09 组合式边界', () => {
  it('URL 配置读取失败时不发起克隆且给出错误提示与重试入口', async () => {
    vi.resetAllMocks();
    vision.fetchUrlConfig.mockRejectedValue(new ClientVisualApiError('配置服务不可用', 'HTTP_503', true));
    const wrapper = await mountReady('url');
    expect(wrapper.find('[data-role="vision-config-error"]').text()).toContain('配置服务不可用');
    expect(wrapper.find('[data-role="vision-config-retry"]').exists()).toBe(true);
    expect(wrapper.find('[data-role="url-clone-submit"]').attributes('disabled')).toBeDefined();
    expect(vision.cloneUrlPage).not.toHaveBeenCalled();

    vision.fetchUrlConfig.mockResolvedValue(urlConfig);
    await wrapper.find('[data-role="vision-config-retry"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-role="vision-config-error"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="url-clone-submit"]').attributes('disabled')).toBeDefined();
  });
});
