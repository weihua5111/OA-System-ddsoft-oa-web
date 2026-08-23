/**
 * IM云同步 API 测试
 * @description 测试 modules/im-cloud-sync.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  uploadPublicKey,
  getPublicKey,
  getPublicKeys,
  syncMessages,
  getSyncSessions,
} from '@/service/api/modules/im-cloud-sync';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('uploadPublicKey - 上传公钥', () => {
  it('should upload public key successfully', async () => {
    mock.onPost(`${BASE_URL}/im/cloud/publicKey`).reply(200, { code: 200, msg: '上传成功' });

    const keyData = { userId: 1, publicKey: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A...', algorithm: 'RSA' };
    const result = await uploadPublicKey(keyData);
    expect(result).toBeDefined();
  });

  it('should handle upload failure', async () => {
    mock.onPost(`${BASE_URL}/im/cloud/publicKey`).reply(500, { msg: '服务器错误' });

    const keyData = { userId: 1, publicKey: 'invalid-key', algorithm: 'RSA' };
    await expect(uploadPublicKey(keyData)).rejects.toBeDefined();
  });

  it('should validate public key parameter', async () => {
    mock.onPost(`${BASE_URL}/im/cloud/publicKey`).reply(200, { code: 200 });

    const keyData = { userId: 1, publicKey: 'test-public-key', algorithm: 'RSA' };
    await uploadPublicKey(keyData);
    expect(mock.history.post[0].data).toContain('publicKey');
  });
});

describe('getPublicKey - 获取用户公钥', () => {
  it('should return public key successfully', async () => {
    const mockData = {
      userId: 1,
      publicKey: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A...',
      algorithm: 'RSA',
      createTime: '2024-01-01 10:00:00',
    };
    mock.onGet(`${BASE_URL}/im/cloud/publicKey/1`).reply(200, mockData);

    const result = await getPublicKey(1);
    expect(result.data.publicKey).toBeDefined();
    expect(result.data.userId).toBe(1);
  });

  it('should handle user without public key', async () => {
    mock.onGet(`${BASE_URL}/im/cloud/publicKey/999`).reply(404, { msg: '公钥不存在' });

    await expect(getPublicKey(999)).rejects.toBeDefined();
  });

  it('should pass correct user ID', async () => {
    mock.onGet(`${BASE_URL}/im/cloud/publicKey/1`).reply(200, { publicKey: 'test' });

    await getPublicKey(1);
    expect(mock.history.get[0].url).toContain('/im/cloud/publicKey/1');
  });
});

describe('getPublicKeys - 批量获取公钥', () => {
  it('should return public keys successfully', async () => {
    const mockData = [
      { userId: 1, publicKey: 'MIIBIjANB...', algorithm: 'RSA' },
      { userId: 2, publicKey: 'MIIBOgAN...', algorithm: 'RSA' },
    ];
    mock.onPost(`${BASE_URL}/im/cloud/publicKeys`).reply(200, mockData);

    const userIds = [1, 2];
    const result = await getPublicKeys(userIds);
    expect(result.data).toHaveLength(2);
  });

  it('should handle empty user IDs', async () => {
    mock.onPost(`${BASE_URL}/im/cloud/publicKeys`).reply(200, []);

    const result = await getPublicKeys([]);
    expect(result.data).toHaveLength(0);
  });

  it('should pass user IDs in request body', async () => {
    mock.onPost(`${BASE_URL}/im/cloud/publicKeys`).reply(200, []);

    const userIds = [1, 2, 3];
    await getPublicKeys(userIds);
    expect(mock.history.post[0].data).toContain('userIds');
  });
});

describe('syncMessages - 执行云同步', () => {
  it('should sync messages successfully', async () => {
    const mockData = {
      syncToken: 'sync-token-123',
      messages: [
        { id: 1, content: '消息1', timestamp: 1704067200000 },
        { id: 2, content: '消息2', timestamp: 1704067201000 },
      ],
      hasMore: false,
    };
    mock.onPost(`${BASE_URL}/im/cloud/sync`).reply(200, mockData);

    const syncParams = {
      userId: 1,
      lastSyncTime: 1704067200000,
      syncType: 'full',
      limit: 100,
    };
    const result = await syncMessages(syncParams);
    expect(result.data.syncToken).toBeDefined();
  });

  it('should handle sync with incremental update', async () => {
    const mockData = {
      syncToken: 'incr-token-456',
      messages: [{ id: 3, content: '新消息', timestamp: 1704153600000 }],
      hasMore: false,
    };
    mock.onPost(`${BASE_URL}/im/cloud/sync`).reply(200, mockData);

    const syncParams = {
      userId: 1,
      lastSyncTime: 1704067200000,
      syncType: 'incremental',
    };
    const result = await syncMessages(syncParams);
    expect(result.data.messages).toHaveLength(1);
  });

  it('should validate sync parameters', async () => {
    mock.onPost(`${BASE_URL}/im/cloud/sync`).reply(200, { messages: [] });

    const syncParams = {
      userId: 1,
      lastSyncTime: 1704067200000,
      syncType: 'full',
    };
    await syncMessages(syncParams);
    expect(mock.history.post[0].data).toContain('userId');
  });

  it('should handle sync failure', async () => {
    mock.onPost(`${BASE_URL}/im/cloud/sync`).reply(500, { msg: '同步服务不可用' });

    const syncParams = {
      userId: 1,
      lastSyncTime: 1704067200000,
      syncType: 'full',
    };
    await expect(syncMessages(syncParams)).rejects.toBeDefined();
  });
});

describe('getSyncSessions - 获取同步会话列表', () => {
  it('should return sync sessions successfully', async () => {
    const mockData = {
      rows: [
        { sessionId: 'session-1', targetId: 2, targetName: '用户2', lastMessage: '你好', lastSyncTime: 1704067200000 },
        { sessionId: 'session-2', targetId: 3, targetName: '用户3', lastMessage: '在吗', lastSyncTime: 1704153600000 },
      ],
      total: 2,
    };
    mock.onGet(`${BASE_URL}/im/cloud/sessions`).reply(200, mockData);

    const result = await getSyncSessions({ userId: 1, pageNum: 1, pageSize: 20 });
    expect(result.data.rows).toHaveLength(2);
    expect(result.data.total).toBe(2);
  });

  it('should handle empty sessions', async () => {
    mock.onGet(`${BASE_URL}/im/cloud/sessions`).reply(200, { rows: [], total: 0 });

    const result = await getSyncSessions({ userId: 1 });
    expect(result.data.rows).toHaveLength(0);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/im/cloud/sessions`).reply(200, { rows: [], total: 0 });

    await getSyncSessions({ userId: 1, targetName: '用户2', pageNum: 1, pageSize: 10 });
    expect(mock.history.get[0].params.targetName).toBe('用户2');
  });

  it('should validate user ID is required', async () => {
    mock.onGet(`${BASE_URL}/im/cloud/sessions`).reply(200, { rows: [] });

    await getSyncSessions({ userId: 1 });
    expect(mock.history.get[0].params.userId).toBe(1);
  });
});
