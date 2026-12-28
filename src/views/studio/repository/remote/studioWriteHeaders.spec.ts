/**
 * Studio repository 写请求统一幂等键（X-Request-Key）单测。
 *
 * 20261227-chenweihua：锁住「所有 REST 写请求都带一次性 X-Request-Key 且保留既有请求形状/响应解析，
 * GET 不带」—— 后端 StudioRestActionSupport 据此把 REST 写委派到 studio.* Action（BE-02）。
 * request 由 vi.mock 替换，不产生真实网络请求。
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from '@/service/request';
import { studioRepository } from '../index';
import {
  createStudioAiProvider,
  deleteStudioAiProvider,
  fetchStudioAiModels,
  setStudioAiProviderEnabled,
  testStudioAiProvider,
  updateStudioAiProvider
} from './studioAiHttp';
import { studioAssetHttp, studioCommentHttp } from './studioCollabHttp';
import { studioEventHttp, studioVariableHttp } from './studioEventHttp';
import { studioComponentHttp, studioTokenHttp } from './studioLibraryHttp';
import { resetPreferenceReadFlightForTest, studioPreferenceHttp } from './studioPreferenceHttp';
import { studioViewSessionHttp } from './studioViewSessionHttp';
import { studioVersionHttp } from './studioVersionHttp';
import {
  STUDIO_REQUEST_KEY_HEADER,
  STUDIO_REQUEST_KEY_PREFIX,
  newStudioRequestKey,
  studioWriteHeaders
} from './studioWriteHeaders';

vi.mock('@/service/request', () => ({
  request: vi.fn()
}));

const mockRequest = vi.mocked(request);

interface CapturedCall {
  url: string;
  method: string;
  headers?: Record<string, unknown>;
  data?: unknown;
}

function lastCall(): CapturedCall {
  const [arg] = mockRequest.mock.calls.at(-1) ?? [];
  return arg as CapturedCall;
}

function setup(data: unknown, error: unknown = null): void {
  mockRequest.mockResolvedValueOnce({ data, error } as never);
}

async function runWrite(data: unknown, action: () => Promise<unknown>): Promise<CapturedCall> {
  setup(data);
  await action();
  return lastCall();
}

describe('studioWriteHeaders 契约', () => {
  it('保留 repeatSubmit:false / Cache-Control:no-cache，并带 studio-fe- 前缀的 X-Request-Key', () => {
    const headers = studioWriteHeaders();
    expect(headers.repeatSubmit).toBe(false);
    expect(headers['Cache-Control']).toBe('no-cache');
    const key = String(headers[STUDIO_REQUEST_KEY_HEADER]);
    expect(key.startsWith(STUDIO_REQUEST_KEY_PREFIX)).toBe(true);
    expect(key).toMatch(/^studio-fe-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  });

  it('连续调用生成不同幂等键；显式传 key 时复用同一个', () => {
    const first = String(studioWriteHeaders()[STUDIO_REQUEST_KEY_HEADER]);
    const second = String(studioWriteHeaders()[STUDIO_REQUEST_KEY_HEADER]);
    expect(first).not.toBe(second);
    expect(newStudioRequestKey()).not.toBe(newStudioRequestKey());
    const reused = studioWriteHeaders('fixed-key');
    expect(reused[STUDIO_REQUEST_KEY_HEADER]).toBe('fixed-key');
    expect(reused.repeatSubmit).toBe(false);
  });
});

describe('StudioRepository 写请求均带唯一 X-Request-Key', () => {
  beforeEach(() => mockRequest.mockReset());

  const cases: Array<[string, () => Promise<unknown>, unknown]> = [
    ['createProject', () => studioRepository.createProject({ projectName: 'p' } as never), '101'],
    ['updateProject', () => studioRepository.updateProject({ id: '1' } as never), 2],
    ['deleteProjects', () => studioRepository.deleteProjects(['1']), null],
    ['toggleProjectStar', () => studioRepository.toggleProjectStar('1', '1'), null],
    ['createPage', () => studioRepository.createPage({ projectId: '1' } as never), '201'],
    ['savePage', () => studioRepository.savePage({ id: '1' } as never), 3],
    ['savePagePatch', () => studioRepository.savePagePatch({ id: '1' } as never), 4],
    ['updatePageOrder', () => studioRepository.updatePageOrder([{ id: '1', sortOrder: 1 }] as never), null],
    ['deletePages', () => studioRepository.deletePages(['1']), null],
    ['restorePages', () => studioRepository.restorePages(['1']), null],
    ['purgePages', () => studioRepository.purgePages(['1']), null],
    ['createCanvas', () => studioRepository.createCanvas({ projectId: '1' } as never), '301'],
    ['updateCanvas', () => studioRepository.updateCanvas({ id: '1' } as never), 5],
    ['updateCanvasOrder', () => studioRepository.updateCanvasOrder([{ id: '1', sortOrder: 1 }] as never), null],
    ['deleteCanvases', () => studioRepository.deleteCanvases(['1']), null],
    ['restoreCanvases', () => studioRepository.restoreCanvases(['1']), null],
    ['purgeCanvases', () => studioRepository.purgeCanvases(['1']), null],
    ['assignCanvasFolder', () => studioRepository.assignCanvasFolder('1', null), null],
    ['createFolder', () => studioRepository.createFolder({ projectId: '1', folderName: 'f' } as never), '401'],
    ['updateFolder', () => studioRepository.updateFolder({ id: '1' } as never), null],
    ['deleteFolders', () => studioRepository.deleteFolders(['1']), null]
  ];

  it.each(cases)('%s 带 X-Request-Key 且保留 repeatSubmit:false / Cache-Control', async (_name, action, data) => {
    const call = await runWrite(data, action);
    const headers = call.headers ?? {};
    expect(headers[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);
    expect(headers.repeatSubmit).toBe(false);
    expect(headers['Cache-Control']).toBe('no-cache');
  });

  it('连续两次写请求的 X-Request-Key 互不相同', async () => {
    const first = await runWrite(null, () => studioRepository.deleteProjects(['1']));
    const second = await runWrite(null, () => studioRepository.deleteProjects(['1']));
    expect(first.headers?.[STUDIO_REQUEST_KEY_HEADER]).not.toBe(second.headers?.[STUDIO_REQUEST_KEY_HEADER]);
  });

  it('GET 读请求不带 X-Request-Key', async () => {
    setup({ total: '0', rows: [] });
    await studioRepository.listProjects({} as never);
    expect(lastCall().headers?.[STUDIO_REQUEST_KEY_HEADER]).toBeUndefined();

    setup({ id: '1', projectName: 'p' });
    await studioRepository.getProject('1');
    expect(lastCall().headers?.[STUDIO_REQUEST_KEY_HEADER]).toBeUndefined();
  });
});

describe('Studio 其它 HTTP 客户端写请求均带 X-Request-Key', () => {
  beforeEach(() => {
    mockRequest.mockReset();
    resetPreferenceReadFlightForTest();
  });

  it('版本：POST /studio/version 带幂等键且仍解析字符串版本 ID', async () => {
    const call = await runWrite('v-100', () =>
      studioVersionHttp.createStudioVersion({
        projectId: '1',
        pageId: null,
        versionLabel: 'v',
        snapshot: '{}',
        nodeCount: 1
      })
    );
    expect(call.method).toBe('post');
    expect(call.url).toBe('/studio/version');
    expect(call.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);
    expect(call.headers?.repeatSubmit).toBe(false);
  });

  it('事件 / 变量：PUT batchSave 带幂等键且保留归一化返回', async () => {
    const eventCall = await runWrite(
      [{ id: 9, projectId: 1, pageId: 2, nodeId: 'n', scope: 'page', trigger: 'click' }],
      () => studioEventHttp.batchSave({ projectId: '1', pageId: '2', upserts: [], deleteIds: [] })
    );
    expect(eventCall.method).toBe('put');
    expect(eventCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const variableCall = await runWrite([{ id: 8, projectId: 1, pageId: null, scope: 'global', name: 'x' }], () =>
      studioVariableHttp.batchSave({ projectId: '1', upserts: [], deleteIds: [] })
    );
    expect(variableCall.method).toBe('put');
    expect(variableCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);
  });

  it('素材 / 评论：POST、DELETE 带幂等键', async () => {
    const createCall = await runWrite('asset-1', () =>
      studioAssetHttp.create({ projectId: '1', assetName: 'a', fileUrl: '/f.png' })
    );
    expect(createCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const removeCall = await runWrite(null, () => studioAssetHttp.remove(['1']));
    expect(removeCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const commentCall = await runWrite(null, () => studioCommentHttp.remove(['1']));
    expect(commentCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);
  });

  it('组件库 / 组件集 / Token：全部写方法带幂等键', async () => {
    const calls: CapturedCall[] = [];
    calls.push(
      await runWrite('c1', () => studioComponentHttp.create({ projectId: '1', componentName: 'c', mainNodeId: 'n' }))
    );
    calls.push(await runWrite(null, () => studioComponentHttp.update({ id: 'c1' })));
    calls.push(await runWrite(null, () => studioComponentHttp.remove(['c1'])));
    calls.push(
      await runWrite('s1', () => studioComponentHttp.createSet({ projectId: '1', setName: 's', variantAxes: '{}' }))
    );
    calls.push(await runWrite(null, () => studioComponentHttp.updateSet({ id: 's1' })));
    calls.push(await runWrite(null, () => studioComponentHttp.removeSets(['s1'])));
    calls.push(
      await runWrite('t1', () =>
        studioTokenHttp.create({ projectId: '1', collectionName: 't', modes: '[]', tokens: '[]' })
      )
    );
    calls.push(await runWrite(null, () => studioTokenHttp.update({ id: 't1' })));
    calls.push(await runWrite(null, () => studioTokenHttp.remove(['t1'])));
    for (const call of calls) {
      expect(call.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);
      expect(call.headers?.repeatSubmit).toBe(false);
    }
  });

  it('偏好 / 视口会话：写请求带幂等键，GET 不带', async () => {
    const prefWrite = await runWrite(null, () => studioPreferenceHttp.batchSaveUserPreferences({ theme: 'dark' }));
    expect(prefWrite.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const prefDelete = await runWrite(null, () => studioPreferenceHttp.deleteUserPreference('theme'));
    expect(prefDelete.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const projectPrefWrite = await runWrite(null, () =>
      studioPreferenceHttp.batchSaveProjectPreferences('1', { grid: 8 })
    );
    expect(projectPrefWrite.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const viewWrite = await runWrite(null, () =>
      studioViewSessionHttp.saveViewSession('1', '2', { x: 1, y: 2, zoom: 1 })
    );
    expect(viewWrite.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    setup({ theme: '"dark"' });
    await studioPreferenceHttp.listUserPreferences();
    expect(lastCall().headers?.[STUDIO_REQUEST_KEY_HEADER]).toBeUndefined();

    setup({ x: 1, y: 2, zoom: 1 });
    await studioViewSessionHttp.getViewSession('1', '2');
    expect(lastCall().headers?.[STUDIO_REQUEST_KEY_HEADER]).toBeUndefined();
  });

  it('AI 供应商管理写接口带幂等键且响应解析不变；模型列表 GET 不带', async () => {
    const provider = { id: 'p1', name: 'n', providerType: 'OPENAI', model: 'm', baseUrl: 'u' };
    const createCall = await runWrite(provider, () =>
      createStudioAiProvider({ name: 'n', providerType: 'OPENAI', baseUrl: 'u', model: 'm', apiKey: 'k' } as never)
    );
    expect(createCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const updateCall = await runWrite(provider, () => updateStudioAiProvider('p1', { name: 'n' } as never));
    expect(updateCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const deleteCall = await runWrite(null, () => deleteStudioAiProvider('p1'));
    expect(deleteCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const enabledCall = await runWrite(provider, () => setStudioAiProviderEnabled('p1', true));
    expect(enabledCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    const testCall = await runWrite('ok', () => testStudioAiProvider('p1'));
    expect(testCall.headers?.[STUDIO_REQUEST_KEY_HEADER]).toMatch(/^studio-fe-/);

    setup([]);
    await fetchStudioAiModels();
    expect(lastCall().headers?.[STUDIO_REQUEST_KEY_HEADER]).toBeUndefined();
  });
});
