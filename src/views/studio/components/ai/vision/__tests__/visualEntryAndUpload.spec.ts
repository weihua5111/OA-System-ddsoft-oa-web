/**
 * STUDIO-FE-09：视觉复刻入口 / 上传告知门禁 / 网址校验组件测试。
 * 覆盖：工作台新增「图片生成页面」「网址生成页面」入口与文本模式互斥切换、默认文本表单无回归、
 * 图片格式与 SVG 本地拦截、未勾选外发告知不发上传请求、上传成功展示受管资产、
 * URL 前端校验（协议/内网/规范化提示）、合规须知与克隆请求参数。
 * 20261228-chenweihua STUDIO-FE-09
 */
import type { Ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import GenerationWorkbench from '../../GenerationWorkbench.vue';
import type { UrlConfig, VisionAssetView, VisionConfig, VisualRunResult } from '../../../../core/ai/visionTypes';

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

vi.mock('../../../../core/ai/client', () => client);
vi.mock('../../../../repository', () => ({ studioRepository: repository }));
vi.mock('../../../../core/ai/generationClient', async importOriginal => {
  const actual = await importOriginal<typeof import('../../../../core/ai/generationClient')>();
  return {
    ...actual,
    runGenerationWithBudgetUpgrade: generationClient.runGenerationWithBudgetUpgrade,
    fetchGenerationRuns: generationClient.fetchGenerationRuns,
    fetchGenerationRunDetail: generationClient.fetchGenerationRunDetail,
    cancelGenerationRun: generationClient.cancelGenerationRun
  };
});
vi.mock('../../../../stores', () => ({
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

const visionConfig: VisionConfig = {
  enabled: true,
  globalEnabled: true,
  tenantId: 'tenant-1',
  noticeRequired: true,
  noticeText: '图片将发送给外部视觉模型分析，上传前会剥离 EXIF/元数据并做安全扫描。',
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
  noticeText: '仅抓取公开或已授权页面，不代填凭据、不提交表单，不热链外网。',
  loginHint: '目标页面需要登录时返回 URL_AUTH_REQUIRED，请改用上传截图方式。'
};

const assetResult: VisionAssetView = {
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

function makeUrlRunResult(overrides: Partial<VisualRunResult> = {}): VisualRunResult {
  return {
    runId: 'url-run-1',
    status: 'SUCCEEDED',
    errorCode: '',
    assetId: '',
    requestedUrl: 'https://example.com/landing',
    finalUrl: 'https://example.com/landing',
    modelKey: '',
    endpoint: '',
    model: '',
    mode: 'DOM_PLUS_VLM',
    degraded: false,
    latencyMs: 500,
    nodeCount: 10,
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

async function selectImageFile(wrapper: ReturnType<typeof mount>, file: File) {
  const input = wrapper.find('[data-role="image-file-input"]');
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true });
  await input.trigger('change');
}

describe('STUDIO-FE-09 视觉复刻入口与上传/URL 校验', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    executor.state!.executing.value = false;
    executor.state!.pending.value = null;
    executor.execute.mockResolvedValue({ status: 'SUCCESS', invocationId: 1 });
    vision.fetchVisionConfig.mockResolvedValue(visionConfig);
    vision.fetchUrlConfig.mockResolvedValue(urlConfig);
    vision.uploadVisionImage.mockResolvedValue({ asset: assetResult, reused: false, assetId: 'asset-77' });
    vision.cloneUrlPage.mockResolvedValue(makeUrlRunResult());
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
    documentStore.currentPage = { id: 'page1', name: '首页', components: [] };
    documentStore.pageRevisions = { page1: 6 };
    selectionStore.selectedIds = [];
  });

  it('默认文本工作台不变；新增图片/网址入口与文本模式互斥切换', async () => {
    const wrapper = mount(GenerationWorkbench);
    await flushPromises();

    expect(wrapper.find('[data-role="prompt-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-role="visual-image-entry"]').text()).toContain('图片生成页面');
    expect(wrapper.find('[data-role="visual-url-entry"]').text()).toContain('网址生成页面');
    expect(wrapper.find('[data-role="visual-clone-panel"]').exists()).toBe(false);

    await wrapper.find('[data-role="visual-image-entry"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-role="visual-clone-panel"]').attributes('data-kind')).toBe('image');
    expect(wrapper.find('[data-role="vision-uploader"]').exists()).toBe(true);
    expect(wrapper.find('[data-role="prompt-input"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="visual-image-entry"]').classes()).toContain('is-active');
    expect(vision.fetchVisionConfig).toHaveBeenCalledTimes(1);
    expect(vision.fetchUrlConfig).not.toHaveBeenCalled();

    await wrapper.find('[data-mode="CREATE_PROJECT"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-role="visual-clone-panel"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="prompt-input"]').exists()).toBe(true);
    expect(wrapper.find('[data-mode="CREATE_PROJECT"]').classes()).toContain('is-active');

    await wrapper.find('[data-role="visual-url-entry"]').trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-role="visual-clone-panel"]').attributes('data-kind')).toBe('url');
    expect(wrapper.find('[data-role="url-clone-form"]').exists()).toBe(true);
    expect(wrapper.find('[data-role="vision-uploader"]').exists()).toBe(false);
    expect(vision.fetchUrlConfig).toHaveBeenCalledTimes(1);

    const compliance = wrapper.find('[data-role="url-compliance"]').text();
    expect(compliance).toContain('不代填凭据');
    expect(compliance).toContain('不热链外网');
    expect(compliance).toContain('placeholder-no-hotlink');
    expect(wrapper.find('[data-role="url-mode-hint"]').text()).toContain('DOM_PLUS_VLM');
    expect(wrapper.find('[data-role="url-login-hint"]').text()).toContain('URL_AUTH_REQUIRED');
  });

  it('图片上传：未勾选外发告知不请求；SVG 本地拦截；确认后上传并展示受管资产', async () => {
    const wrapper = mount(GenerationWorkbench);
    await flushPromises();
    await wrapper.find('[data-role="visual-image-entry"]').trigger('click');
    await flushPromises();

    await selectImageFile(wrapper, new File(['svg'], 'vector.svg', { type: 'image/svg+xml' }));
    expect(wrapper.find('[data-role="image-error"]').text()).toContain('不支持 SVG');
    expect(wrapper.find('[data-role="image-upload-submit"]').attributes('disabled')).toBeDefined();
    await wrapper.find('[data-role="image-upload-submit"]').trigger('click');
    expect(vision.uploadVisionImage).not.toHaveBeenCalled();

    await selectImageFile(wrapper, new File(['png-bytes'], 'ref.png', { type: 'image/png' }));
    expect(wrapper.find('[data-role="image-selected-name"]').text()).toBe('ref.png');
    expect(wrapper.find('[data-role="image-consent-hint"]').text()).toContain('未确认不发请求');
    expect(wrapper.find('[data-role="image-upload-submit"]').attributes('disabled')).toBeDefined();

    await wrapper.find('[data-role="image-upload-submit"]').trigger('click');
    await flushPromises();
    expect(vision.uploadVisionImage).not.toHaveBeenCalled();
    expect(wrapper.find('[data-role="image-upload-submit"]').attributes('disabled')).toBeDefined();
    expect(wrapper.find('[data-role="image-error"]').exists()).toBe(false);

    await wrapper.find('[data-role="image-notice-ack"]').setValue(true);
    expect(wrapper.find('[data-role="image-upload-submit"]').attributes('disabled')).toBeUndefined();
    await wrapper.find('[data-role="image-upload-submit"]').trigger('click');
    await flushPromises();

    expect(vision.uploadVisionImage).toHaveBeenCalledTimes(1);
    const [fileArg, optionsArg] = vision.uploadVisionImage.mock.calls[0];
    expect((fileArg as File).name).toBe('ref.png');
    expect(optionsArg).toEqual({ noticeAcknowledged: true, projectId: 'proj1' });
    const assetBox = wrapper.find('[data-role="image-asset-result"]');
    expect(assetBox.text()).toContain('asset-77');
    expect(assetBox.text()).toContain('800×600');
    expect(assetBox.text()).toContain('EXIF 剥离 是');
    expect(wrapper.find('[data-role="image-clone-submit"]').attributes('disabled')).toBeUndefined();
  });

  it('网址校验：非法协议/内网地址拦截且不可提交；缺协议补全提示；合法地址带指令发起克隆', async () => {
    const wrapper = mount(GenerationWorkbench);
    await flushPromises();
    await wrapper.find('[data-role="visual-url-entry"]').trigger('click');
    await flushPromises();

    expect(wrapper.find('[data-role="url-clone-submit"]').attributes('disabled')).toBeDefined();
    await wrapper.find('[data-role="url-input"]').setValue('ftp://example.com');
    expect(wrapper.find('[data-role="url-validation"]').text()).toContain('仅支持 http / https');
    expect(wrapper.find('[data-role="url-submit-blocked"]').exists()).toBe(true);
    expect(wrapper.find('[data-role="url-clone-submit"]').attributes('disabled')).toBeDefined();

    await wrapper.find('[data-role="url-input"]').setValue('http://127.0.0.1/admin');
    expect(wrapper.find('[data-role="url-validation"]').text()).toContain('内网 / 本机 / 元数据地址已被拦截');
    expect(wrapper.find('[data-role="url-clone-submit"]').attributes('disabled')).toBeDefined();

    await wrapper.find('[data-role="url-input"]').setValue('example.com/landing');
    expect(wrapper.find('[data-role="url-validation"]').exists()).toBe(false);
    expect(wrapper.find('[data-role="url-normalized-hint"]').text()).toContain('https://example.com/landing');
    expect(wrapper.find('[data-role="url-clone-submit"]').attributes('disabled')).toBeUndefined();

    await wrapper.find('[data-role="url-instruction-input"]').setValue('保留顶部导航与卡片区');
    await wrapper.find('[data-role="url-clone-submit"]').trigger('click');
    await flushPromises();

    expect(vision.cloneUrlPage).toHaveBeenCalledTimes(1);
    expect(vision.cloneUrlPage).toHaveBeenCalledWith({
      instruction: '保留顶部导航与卡片区',
      projectId: 'proj1',
      pageId: 'page1',
      generateDraftPreview: true,
      multiViewport: true,
      url: 'https://example.com/landing'
    });
    expect(wrapper.find('[data-role="clone-status"]').text()).toContain('生成完成');
    expect(wrapper.find('[data-role="side-by-side-compare"]').exists()).toBe(true);
    expect(wrapper.find('[data-role="compare-unavailable"]').text()).toContain('未返回可渲染预览');
  });
});
