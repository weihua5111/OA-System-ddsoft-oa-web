/**
 * STUDIO-FE-09：视觉复刻客户端与类型工具单测。
 * 覆盖：上传/粘贴外发告知强制门禁（未确认不发请求）、配置归一化、图片与网址校验、
 * 克隆请求与错误提取、SIR/区块编辑校验与指令拼接、阶段/区块推导、详情合并、
 * 轮询（2s 间隔、终态停止、停止清理）、URL 取消与同源预览 URL 构造。
 * 20261228-chenweihua STUDIO-FE-09
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  VisualApiError,
  cancelUrlRun,
  cloneUrlPage,
  cloneVisionImage,
  createVisualRunPoller,
  fetchUrlConfig,
  fetchVisionConfig,
  fetchVisualRun,
  mergeDetail,
  resolveVisionPreviewUrl,
  toVisualErrorInfo,
  uploadVisionImage,
  uploadVisionPaste
} from '../visionClient';
import {
  type VisualRunDetail,
  type VisualRunResult,
  buildInstructionWithEdits,
  deriveVisualBlocks,
  deriveVisualStages,
  describeUrlMode,
  mapVisualError,
  normalizeVisualRunDetail,
  normalizeVisualRunResult,
  validateImageDimensions,
  validateImageFile,
  validateUrlInput,
  validateVisualEdits
} from '../visionTypes';

const requestMock = vi.hoisted(() => vi.fn());

vi.mock('@/service/request', () => ({
  request: requestMock
}));

vi.mock('@/utils/service', () => ({
  getServiceBaseURL: () => ({ baseURL: '/dev-api' })
}));

function makeDetail(status: string, overrides: Partial<VisualRunDetail> = {}): VisualRunDetail {
  return {
    runId: 'run-1',
    status,
    errorCode: '',
    modelKey: 'vision-model',
    cancellable: status === 'RUNNING',
    requestSummary: null,
    resultSummary: null,
    fidelity: null,
    ...overrides
  };
}

const fullSir = {
  sirVersion: '1.0',
  source: { type: 'IMAGE' },
  page: { title: '参考页', archetype: 'landing' },
  sections: [
    {
      id: 's1',
      role: 'hero',
      confidence: 0.92,
      children: [{ id: 'c1', catalogType: 'button', text: '立即体验', confidence: 0.8, children: [] }]
    }
  ],
  tokens: { primary: '#1677ff' }
};

describe('STUDIO-FE-09 视觉配置、上传告知门禁与克隆请求', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('读取并归一化 vision / url 配置（缺失字段回落默认值）', async () => {
    requestMock.mockResolvedValueOnce({
      data: { enabled: false, allowedFormats: ['png', 'jpeg'], maxBytes: 2048, viewports: [1440, 390] },
      error: null
    });
    requestMock.mockResolvedValueOnce({
      data: { enabled: true, modes: ['DOM_ONLY'], vlmEnrichEnabled: false, allowedPorts: [443] },
      error: null
    });

    const vision = await fetchVisionConfig();
    const url = await fetchUrlConfig();

    expect(requestMock).toHaveBeenNthCalledWith(1, { url: '/studio/ai/vision/config', method: 'get' });
    expect(requestMock).toHaveBeenNthCalledWith(2, { url: '/studio/ai/url/config', method: 'get' });
    expect(vision.enabled).toBe(false);
    expect(vision.allowedFormats).toEqual(['PNG', 'JPEG']);
    expect(vision.maxBytes).toBe(2048);
    expect(vision.maxPixels).toBe(40_000_000);
    expect(vision.viewports).toEqual([1440, 390]);
    expect(vision.rejectedFormats).toContain('SVG');
    expect(url.enabled).toBe(true);
    expect(url.allowedPorts).toEqual([443]);
    expect(url.blockPrivateNetworks).toBe(true);
    expect(describeUrlMode(url)).toMatchObject({ degradedExpected: true });
    expect(describeUrlMode(url).modeHint).toContain('DOM_ONLY');
  });

  it('上传与粘贴未确认外发告知时不发任何请求，确认后带 noticeAcknowledged=true 发送', async () => {
    const file = new File(['png-bytes'], 'ref.png', { type: 'image/png' });

    await expect(uploadVisionImage(file, { noticeAcknowledged: false })).rejects.toMatchObject({
      code: 'VISION_NOTICE_REQUIRED',
      retryable: false
    });
    await expect(uploadVisionPaste('base64-data', { noticeAcknowledged: false })).rejects.toMatchObject({
      code: 'VISION_NOTICE_REQUIRED'
    });
    expect(requestMock).not.toHaveBeenCalled();

    requestMock.mockResolvedValueOnce({
      data: {
        asset: {
          assetId: 'asset-1',
          projectId: 'proj-1',
          assetName: 'ref.png',
          format: 'png',
          mimeType: 'image/png',
          fileSize: 9,
          width: 800,
          height: 600,
          sha256: 'abc',
          exifStripped: true,
          metadataStripped: true,
          virusScanStatus: 'CLEAN',
          status: 'ACTIVE'
        },
        requestSummary: { reused: false }
      },
      error: null
    });
    const uploaded = await uploadVisionImage(file, { noticeAcknowledged: true, projectId: 'proj-1' });
    expect(uploaded.assetId).toBe('asset-1');
    expect(uploaded.asset.format).toBe('PNG');
    expect(uploaded.asset.width).toBe(800);
    expect(uploaded.asset.exifStripped).toBe(true);
    const uploadOptions = requestMock.mock.calls[0][0];
    expect(uploadOptions.url).toBe('/studio/ai/vision/upload');
    expect(uploadOptions.method).toBe('post');
    expect(uploadOptions.data).toBeInstanceOf(FormData);
    expect(uploadOptions.data.get('noticeAcknowledged')).toBe('true');
    expect(uploadOptions.data.get('projectId')).toBe('proj-1');
    expect(String(uploadOptions.headers['X-Request-Key'])).toMatch(/^studio-fe-/);

    requestMock.mockResolvedValueOnce({
      data: { asset: { assetId: 'asset-2', format: 'PNG', width: 1, height: 1 }, requestSummary: { reused: true } },
      error: null
    });
    const pasted = await uploadVisionPaste('base64-data', {
      noticeAcknowledged: true,
      fileName: 'paste.png',
      projectId: 'proj-1'
    });
    expect(pasted.assetId).toBe('asset-2');
    expect(pasted.reused).toBe(true);
    const pasteOptions = requestMock.mock.calls[1][0];
    expect(pasteOptions.url).toBe('/studio/ai/vision/upload/paste');
    expect(pasteOptions.data).toEqual({
      imageBase64: 'base64-data',
      fileName: 'paste.png',
      noticeAcknowledged: true,
      projectId: 'proj-1'
    });
  });

  it('图片克隆缺少 assetId 时本地拒绝；成功响应归一化 mapping/diff/sir/draftId/previewToken', async () => {
    await expect(cloneVisionImage({ assetId: '  ' })).rejects.toMatchObject({ code: 'VISION_BAD_REQUEST' });
    expect(requestMock).not.toHaveBeenCalled();

    requestMock.mockResolvedValueOnce({
      data: {
        runId: 'vis-run-1',
        status: 'succeeded',
        mode: 'vlm',
        nodeCount: 12,
        perception: { sir: { sections: [] } },
        mapping: {
          totalElements: 10,
          mappedElements: 8,
          mappingCoverage: 0.8,
          typeCounts: { button: 3, input: 2 },
          unmapped: [{ elementId: 'e1', catalogType: 'custom', reason: '未知控件', suggestion: '人工映射' }]
        },
        diff: {
          initialSsim: 0.5,
          finalSsim: 0.91,
          rounds: 1,
          converged: true,
          stabilized: false,
          stopReason: 'SSIM_TARGET',
          roundRecords: [
            {
              round: 1,
              ssim: 0.91,
              delta: 0.41,
              pixelDiffRatio: 0.04,
              patchedNodeIds: ['n1'],
              accepted: true,
              renderMethod: 'playwright',
              worstTiles: ['tile-2,3']
            }
          ],
          renderMethod: 'playwright',
          renderPlaywrightUsed: true,
          renderOk: true
        },
        sir: fullSir,
        draft: { draftId: 'draft-77' },
        preview: { previewToken: 'ptok-1' }
      },
      error: null
    });

    const result = await cloneVisionImage({
      assetId: 'asset-1',
      instruction: '保留导航',
      projectId: 'proj-1',
      pageId: 'page-9'
    });
    const options = requestMock.mock.calls[0][0];
    expect(options.url).toBe('/studio/ai/vision/clone');
    expect(options.data).toMatchObject({
      assetId: 'asset-1',
      instruction: '保留导航',
      projectId: 'proj-1',
      pageId: 'page-9',
      generateDraftPreview: true,
      multiViewport: true
    });
    expect(result.runId).toBe('vis-run-1');
    expect(result.status).toBe('SUCCEEDED');
    expect(result.mode).toBe('VLM');
    expect(result.mapping).toMatchObject({ totalElements: 10, mappedElements: 8, mappingCoverage: 0.8 });
    expect(result.mapping?.unmapped[0]).toMatchObject({ elementId: 'e1', reason: '未知控件' });
    expect(result.diff?.finalSsim).toBe(0.91);
    expect(result.diff?.roundRecords[0].worstTiles).toEqual(['tile-2,3']);
    expect(result.sir?.sections[0]).toMatchObject({ id: 's1', role: 'hero' });
    expect(result.sir?.sections[0].children[0].text).toBe('立即体验');
    expect(result.sir?.pageTitle).toBe('参考页');
    expect(result.draftId).toBe('draft-77');
    expect(result.previewToken).toBe('ptok-1');
  });

  it('网址克隆校验空地址、保留后端错误码/消息/retryable，并能映射为用户提示', async () => {
    await expect(cloneUrlPage({ url: ' ' })).rejects.toMatchObject({ code: 'URL_BAD_REQUEST' });
    expect(requestMock).not.toHaveBeenCalled();

    requestMock.mockResolvedValueOnce({
      data: null,
      error: {
        response: {
          status: 200,
          data: { code: 500, msg: '目标页面需要登录', data: { errorCode: 'URL_AUTH_REQUIRED', retryable: false } }
        }
      }
    });
    const failure = await cloneUrlPage({ url: 'https://example.com' }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(VisualApiError);
    expect(failure).toMatchObject({ code: 'URL_AUTH_REQUIRED', message: '目标页面需要登录', retryable: false });
    const info = toVisualErrorInfo(failure);
    expect(info.code).toBe('URL_AUTH_REQUIRED');
    expect(info.retryable).toBe(false);
    expect(info.userMessage).toContain('需要登录');
    expect(info.userMessage).toContain('目标页面需要登录');

    requestMock.mockResolvedValueOnce({
      data: {
        runId: 'url-run-1',
        status: 'SUCCEEDED',
        requestedUrl: 'https://example.com/',
        finalUrl: 'https://example.com/home'
      },
      error: null
    });
    const result = await cloneUrlPage({ url: 'https://example.com', instruction: '保留顶部导航' });
    expect(requestMock.mock.calls[1][0].url).toBe('/studio/ai/url/clone');
    expect(requestMock.mock.calls[1][0].data).toMatchObject({
      url: 'https://example.com',
      instruction: '保留顶部导航'
    });
    expect(result.finalUrl).toBe('https://example.com/home');
    expect(result.draftId).toBe('');
    expect(toVisualErrorInfo(new Error('网络中断')).code).toBe('VISUAL_REQUEST_FAILED');
    expect(mapVisualError('MODEL_CAPABILITY_UNAVAILABLE').degraded).toBe(true);
  });

  it('run 详情读取按 kind 切端点、取消 URL 运行与预览地址构造（同源代理）', async () => {
    requestMock.mockResolvedValueOnce({ data: { runId: 'r1', status: 'RUNNING', cancellable: true }, error: null });
    requestMock.mockResolvedValueOnce({ data: { runId: 'r2', status: 'SUCCEEDED', cancellable: false }, error: null });
    const imageDetail = await fetchVisualRun('image', 'r1');
    const urlDetail = await fetchVisualRun('url', 'r2');
    expect(requestMock).toHaveBeenNthCalledWith(1, { url: '/studio/ai/vision/runs/r1', method: 'get' });
    expect(requestMock).toHaveBeenNthCalledWith(2, { url: '/studio/ai/url/runs/r2', method: 'get' });
    expect(imageDetail.cancellable).toBe(true);
    expect(urlDetail.status).toBe('SUCCEEDED');

    requestMock.mockResolvedValueOnce({
      data: { runId: 'r2', cancelled: true, status: 'CANCELLED', note: '已置取消标记' },
      error: null
    });
    const cancelled = await cancelUrlRun('r2');
    expect(requestMock).toHaveBeenLastCalledWith(
      expect.objectContaining({ url: '/studio/ai/url/runs/r2/cancel', method: 'post' })
    );
    expect(cancelled).toEqual({ runId: 'r2', cancelled: true, status: 'CANCELLED', note: '已置取消标记' });

    expect(resolveVisionPreviewUrl('tok/1')).toBe('/dev-api/studio/ai/vision/preview/tok%2F1');
    expect(resolveVisionPreviewUrl('  ')).toBe('');
    await expect(fetchVisualRun('image', '')).rejects.toMatchObject({ code: 'VISION_BAD_REQUEST' });
    await expect(cancelUrlRun('')).rejects.toMatchObject({ code: 'URL_BAD_REQUEST' });
  });
});

describe('STUDIO-FE-09 轮询器（2s 间隔、终态停止、停止清理）', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('默认 2s 轮询 run 详情，终态后自动停止不再请求', async () => {
    const fetchDetail = vi
      .fn()
      .mockResolvedValueOnce(makeDetail('RUNNING'))
      .mockResolvedValueOnce(makeDetail('SUCCEEDED'));
    const onUpdate = vi.fn();
    const poller = createVisualRunPoller({
      runId: 'run-1',
      fetchDetail,
      onUpdate,
      onError: vi.fn()
    });
    expect(fetchDetail).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1999);
    expect(fetchDetail).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchDetail).toHaveBeenCalledTimes(1);
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'RUNNING' }));
    expect(poller.active).toBe(true);

    await vi.advanceTimersByTimeAsync(2000);
    expect(fetchDetail).toHaveBeenCalledTimes(2);
    expect(onUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'SUCCEEDED' }));
    expect(poller.active).toBe(false);

    await vi.advanceTimersByTimeAsync(6000);
    expect(fetchDetail).toHaveBeenCalledTimes(2);
  });

  it('请求出错时回调 onError 并继续轮询；调用 stop 后清理定时器', async () => {
    const fetchDetail = vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValue(makeDetail('RUNNING'));
    const onUpdate = vi.fn();
    const onError = vi.fn();
    const poller = createVisualRunPoller({
      runId: 'run-2',
      fetchDetail,
      intervalMs: 1000,
      onUpdate,
      onError
    });

    await vi.advanceTimersByTimeAsync(1000);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(fetchDetail).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1000);
    expect(fetchDetail).toHaveBeenCalledTimes(2);
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ status: 'RUNNING' }));

    poller.stop();
    expect(poller.active).toBe(false);
    await vi.advanceTimersByTimeAsync(3000);
    expect(fetchDetail).toHaveBeenCalledTimes(2);
  });
});

describe('STUDIO-FE-09 输入校验、阶段/区块推导与 SIR 编辑', () => {
  it('图片格式/大小/像素校验：拒绝 SVG 与超限，合法 PNG 通过', () => {
    const config = {
      enabled: true,
      globalEnabled: true,
      tenantId: '',
      noticeRequired: true,
      noticeText: '',
      providerDescription: '',
      allowedFormats: ['PNG', 'JPEG', 'WEBP'],
      rejectedFormats: ['SVG'],
      maxBytes: 1024,
      maxPixels: 100,
      maxDimension: 20,
      viewports: [1440],
      metadataStripping: true,
      exifStripping: true,
      managedAsset: true,
      ocrMode: '',
      omniparser: ''
    };
    expect(validateImageFile({ name: 'a.svg', type: 'image/svg+xml', size: 10 }, config)).toMatchObject({
      ok: false,
      code: 'VISION_SVG_REJECTED'
    });
    expect(validateImageFile({ name: 'a.gif', type: 'image/gif', size: 10 }, config)).toMatchObject({
      ok: false,
      code: 'VISION_UNSUPPORTED_TYPE'
    });
    expect(validateImageFile({ name: 'a.png', type: 'image/png', size: 0 }, config)).toMatchObject({
      ok: false,
      code: 'VISION_EMPTY_FILE'
    });
    expect(validateImageFile({ name: 'a.png', type: 'image/png', size: 2048 }, config)).toMatchObject({
      ok: false,
      code: 'VISION_TOO_LARGE',
      needsCompression: true
    });
    expect(validateImageFile({ name: 'a.webp', type: 'image/webp', size: 512 }, config)).toMatchObject({
      ok: true,
      format: 'WEBP'
    });
    expect(validateImageDimensions(21, 4, config)).toMatchObject({ ok: false, code: 'VISION_TOO_MANY_PIXELS' });
    expect(validateImageDimensions(11, 10, config)).toMatchObject({ ok: false, code: 'VISION_TOO_MANY_PIXELS' });
    expect(validateImageDimensions(10, 10, config)).toMatchObject({ ok: true });
    expect(validateImageDimensions(0, 0, config)).toMatchObject({ ok: true });
  });

  it('网址校验：空值/协议/凭据/内网/端口拦截，缺协议补全提示，公开地址通过', () => {
    const config = {
      enabled: true,
      globalEnabled: true,
      tenantId: '',
      allowedSchemes: ['http', 'https'],
      allowedPorts: [8443],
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
      noticeText: '',
      loginHint: ''
    };
    expect(validateUrlInput('', config)).toMatchObject({ ok: false, code: 'URL_EMPTY' });
    expect(validateUrlInput('ftp://example.com', config)).toMatchObject({ ok: false, code: 'URL_SCHEME_NOT_ALLOWED' });
    expect(validateUrlInput('http://user:pass@example.com', config)).toMatchObject({
      ok: false,
      code: 'URL_USERINFO_NOT_ALLOWED'
    });
    expect(validateUrlInput('http://127.0.0.1/admin', config)).toMatchObject({
      ok: false,
      code: 'URL_BLOCKED_PRIVATE_ADDRESS'
    });
    expect(validateUrlInput('http://192.168.0.10', config)).toMatchObject({
      ok: false,
      code: 'URL_BLOCKED_PRIVATE_ADDRESS'
    });
    expect(validateUrlInput('https://example.com:9999/a', config)).toMatchObject({
      ok: false,
      code: 'URL_PORT_NOT_ALLOWED'
    });
    expect(validateUrlInput('example.com/landing', config)).toMatchObject({
      ok: true,
      normalized: 'https://example.com/landing'
    });
    expect(validateUrlInput('example.com/landing', config).hint).toContain('https://example.com/landing');
    expect(validateUrlInput('https://example.com:8443/a', config)).toMatchObject({ ok: true });
  });

  it('五阶段状态推导：进行中/完成/受限/失败，且不伪造后端未返回的产物', () => {
    const pendingStages = deriveVisualStages({ result: null, busy: false });
    expect(pendingStages.map(stage => stage.key)).toEqual(['parse', 'sir', 'mapping', 'diff', 'draft']);
    expect(pendingStages.every(stage => stage.state === 'pending')).toBe(true);

    const activeStages = deriveVisualStages({ result: null, busy: true });
    expect(activeStages[0].state).toBe('active');
    expect(activeStages[1].state).toBe('pending');

    const failedStages = deriveVisualStages({ result: null, busy: false, errorMessage: '抓取失败' });
    expect(failedStages[0]).toMatchObject({ state: 'failed', detail: '抓取失败' });
    expect(failedStages[4].state).toBe('pending');

    const bareResult = normalizeVisualRunResult({ runId: 'r1', status: 'SUCCEEDED', mode: 'DOM_ONLY' });
    const bareStages = deriveVisualStages({ result: bareResult, busy: false });
    expect(bareStages[0].state).toBe('done');
    expect(bareStages[1].state).toBe('blocked');
    expect(bareStages[2].state).toBe('blocked');
    expect(bareStages[3].state).toBe('blocked');
    expect(bareStages[4].state).toBe('blocked');
    expect(bareStages[4].detail).toContain('无 draftId');

    const fullResult = normalizeVisualRunResult({
      runId: 'r2',
      status: 'SUCCEEDED',
      mapping: { totalElements: 4, mappedElements: 4, mappingCoverage: 1, typeCounts: {}, unmapped: [] },
      diff: { initialSsim: 0.4, finalSsim: 0.9, rounds: 2, stopReason: 'CONVERGED', roundRecords: [] },
      sir: fullSir,
      draftId: 'draft-1',
      previewToken: 'pt-1'
    });
    const doneStages = deriveVisualStages({ result: fullResult, busy: false });
    expect(doneStages.every(stage => stage.state === 'done')).toBe(true);
    expect(doneStages[3].detail).toContain('SSIM 0.4 → 0.9');
    expect(doneStages[4].detail).toContain('draft-1');
  });

  it('区块推导：映射类型 / 未映射元素 / diff 命中节点，节点重复时去重', () => {
    const result = normalizeVisualRunResult({
      runId: 'r1',
      mapping: {
        totalElements: 3,
        mappedElements: 2,
        mappingCoverage: 0.667,
        typeCounts: { button: 2 },
        unmapped: [{ elementId: 'e1', catalogType: 'chart', reason: '不支持', suggestion: '手工处理' }]
      },
      diff: {
        roundRecords: [
          { round: 1, ssim: 0.8, patchedNodeIds: ['n1'] },
          { round: 2, ssim: 0.9, patchedNodeIds: ['n1', 'n2'] }
        ]
      }
    });
    const blocks = deriveVisualBlocks(result);
    expect(blocks.map(block => block.id)).toEqual(['type:button', 'unmapped:e1', 'patched:n1', 'patched:n2']);
    expect(blocks[0]).toMatchObject({ kind: 'mapped', type: 'button' });
    expect(blocks[1]).toMatchObject({ kind: 'unmapped', detail: '不支持 · 手工处理' });
    expect(blocks[2]).toMatchObject({ kind: 'patched', detail: '第 1 轮视觉 diff 定点 patch（SSIM 0.8）' });
    expect(deriveVisualBlocks(null)).toEqual([]);
  });

  it('SIR 编辑本地校验（超长/控制字符）与指令拼接（含截断到 2000）', () => {
    const sir = normalizeVisualRunResult({ sir: fullSir }).sir;
    const blocks = deriveVisualBlocks(
      normalizeVisualRunResult({
        mapping: {
          totalElements: 1,
          mappedElements: 1,
          mappingCoverage: 1,
          typeCounts: { button: 1 },
          unmapped: []
        }
      })
    );
    expect(validateVisualEdits({ 'section:s1:role': '新标题' }, sir, blocks)).toEqual([]);
    const tooLong = validateVisualEdits({ 'section:s1:role': '标'.repeat(301) }, sir, blocks);
    expect(tooLong[0]).toContain('过长');
    expect(tooLong[0]).toContain('301/300');
    const control = validateVisualEdits({ 'child:c1:text': '文本\u0001坏' }, sir, blocks);
    expect(control[0]).toContain('控制字符');
    expect(validateVisualEdits({ 'block:type:button': '按钮加粗' }, null, blocks)).toEqual([]);

    const merged = buildInstructionWithEdits(
      '保持简洁',
      {
        'section:s1:role': '新标题',
        'child:c1:text': '马上体验'
      },
      sir,
      blocks
    );
    expect(merged).toContain('保持简洁');
    expect(merged).toContain('区块标题「hero」改为「新标题」');
    expect(merged).toContain('元素 button c1 文本改为「马上体验」');
    const blockOnly = buildInstructionWithEdits('保持简洁', { 'block:type:button': '按钮加粗' }, null, blocks);
    expect(blockOnly).toContain('区块「button × 1」标注：按钮加粗');

    const noChange = buildInstructionWithEdits('', { 'section:s1:role': 'hero' }, sir, blocks);
    expect(noChange).toBe('');
    const truncated = buildInstructionWithEdits('x'.repeat(1999), { 'child:c1:text': '新文案' }, sir, blocks);
    expect(truncated).toHaveLength(2000);
  });

  it('run 详情合并进克隆结果：补齐缺失字段且保留已有完整摘要', () => {
    const current: VisualRunResult = normalizeVisualRunResult({ runId: 'r1', status: 'RUNNING', mode: 'DOM_ONLY' });
    const detail: VisualRunDetail = normalizeVisualRunDetail({
      runId: 'r1',
      status: 'SUCCEEDED',
      fidelity: { score: 0.93 },
      resultSummary: {
        mapping: { totalElements: 2, mappedElements: 2, mappingCoverage: 1, typeCounts: { button: 2 }, unmapped: [] },
        diff: {
          initialSsim: 0.4,
          finalSsim: 0.92,
          rounds: 1,
          converged: true,
          roundRecords: [
            {
              round: 1,
              ssim: 0.92,
              delta: 0.52,
              pixelDiffRatio: 0.03,
              patchedNodeIds: ['n1'],
              accepted: true,
              renderMethod: 'playwright',
              worstTiles: ['1,1']
            }
          ]
        },
        sir: fullSir,
        draftId: 'draft-9',
        previewToken: 'pt-9'
      }
    });
    const merged = mergeDetail(current, detail);
    expect(merged?.status).toBe('SUCCEEDED');
    expect(merged?.mapping?.mappedElements).toBe(2);
    expect(merged?.diff?.finalSsim).toBe(0.92);
    expect(merged?.sir?.sections[0].role).toBe('hero');
    expect(merged?.draftId).toBe('draft-9');
    expect(merged?.previewToken).toBe('pt-9');
    expect(merged?.mode).toBe('DOM_ONLY');

    expect(mergeDetail(null, makeDetail('RUNNING', { runId: '' }))).toBeNull();
    expect(mergeDetail(null, makeDetail('SUCCEEDED', { runId: 'r2' }))?.status).toBe('SUCCEEDED');
  });
});
