/**
 * 合同管理 API 测试
 * @description 测试 contract.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchContractList,
  fetchContractDetail,
  createContract,
  updateContract,
  deleteContract,
  submitContract,
  approveContract,
  rejectContract,
  signContract,
  downloadContract,
  exportContract,
  fetchContractCount,
  fetchContractStatistics,
  uploadContractAttachment,
  deleteContractAttachment,
  fetchContractAttachments,
  fetchContractWorkflow,
  fetchContractWorkflowProgress,
  terminateContract,
  renewContract,
  fetchContractRenewalHistory,
  fetchContractTerminationHistory,
} from '@/service/api/contract';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchContractList - 获取合同列表', () => {
  it('should return contract list', async () => {
    const mockData = {
      rows: [
        { id: 'contract-1', contractNo: 'HT2024001', status: 3 },
        { id: 'contract-2', contractNo: 'HT2024002', status: 3 },
      ],
      total: 2,
    };
    mock.onGet(`${BASE_URL}/oa/contract/list`).reply(200, mockData);

    const result = await fetchContractList({ pageNo: 1, pageSize: 10 });
    expect(result.data.rows).toHaveLength(2);
  });

  it('should pass filter parameters', async () => {
    mock.onGet(`${BASE_URL}/oa/contract/list`).reply(200, { rows: [], total: 0 });

    await fetchContractList({ contractNo: 'HT2024', status: 3 });
    expect(mock.history.get[0].params.contractNo).toBe('HT2024');
  });

  it('should handle empty list', async () => {
    mock.onGet(`${BASE_URL}/oa/contract/list`).reply(200, { rows: [], total: 0 });

    const result = await fetchContractList();
    expect(result.data.rows).toHaveLength(0);
  });

  it('should handle API error', async () => {
    mock.onGet(`${BASE_URL}/oa/contract/list`).reply(500, 'Server error');

    await expect(fetchContractList()).rejects.toThrow();
  });
});

describe('fetchContractDetail - 获取合同详情', () => {
  it('should return contract detail', async () => {
    const mockData = {
      id: 'contract-1',
      contractNo: 'HT2024001',
      contractName: '劳动合同',
      status: 3,
      files: [],
    };
    mock.onGet(`${BASE_URL}/oa/contract/contract-1`).reply(200, mockData);

    const result = await fetchContractDetail('contract-1');
    expect(result.data.contractNo).toBe('HT2024001');
  });

  it('should handle 404 error', async () => {
    mock.onGet(`${BASE_URL}/oa/contract/999`).reply(404, 'Not found');

    await expect(fetchContractDetail('999')).rejects.toThrow();
  });
});

describe('createContract - 创建合同', () => {
  it('should create contract successfully', async () => {
    const mockData = 'contract-new';
    mock.onPost(`${BASE_URL}/oa/contract`).reply(200, mockData);

    const result = await createContract({
      contractNo: 'HT2024003',
      contractName: '新合同',
    });
    expect(result.data).toBe('contract-new');
  });

  it('should send complete data', async () => {
    mock.onPost(`${BASE_URL}/oa/contract`).reply(200, 'contract-new');

    await createContract({
      contractNo: 'HT2024003',
      contractName: '完整合同',
      amount: 100000,
      signDate: '2024-01-01',
    });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('updateContract - 更新合同', () => {
  it('should update contract successfully', async () => {
    mock.onPut(`${BASE_URL}/oa/contract/contract-1`).reply(200);

    await expect(updateContract('contract-1', { contractName: '已更新' })).resolves.toBeDefined();
  });
});

describe('deleteContract - 删除合同', () => {
  it('should delete contract successfully', async () => {
    mock.onDelete(`${BASE_URL}/oa/contract/contract-1`).reply(200);

    await expect(deleteContract('contract-1')).resolves.toBeDefined();
  });

  it('should handle delete error', async () => {
    mock.onDelete(`${BASE_URL}/oa/contract/contract-1`).reply(400, 'Cannot delete');

    await expect(deleteContract('contract-1')).rejects.toThrow();
  });
});

describe('submitContract - 提交合同', () => {
  it('should submit contract successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/contract/contract-1/submit`).reply(200);

    await expect(submitContract('contract-1')).resolves.toBeDefined();
  });
});

describe('approveContract - 审批通过', () => {
  it('should approve contract successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/contract/contract-1/approve`).reply(200);

    await expect(approveContract('contract-1')).resolves.toBeDefined();
  });

  it('should pass approval comment', async () => {
    mock.onPost(`${BASE_URL}/oa/contract/contract-1/approve`).reply(200);

    await approveContract('contract-1', { comment: '同意' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('rejectContract - 审批拒绝', () => {
  it('should reject contract successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/contract/contract-1/reject`).reply(200);

    await expect(rejectContract('contract-1', { comment: '材料不全' })).resolves.toBeDefined();
  });
});

describe('signContract - 签署合同', () => {
  it('should sign contract successfully', async () => {
    const mockData = { success: true, signTime: '2024-01-01 10:00:00' };
    mock.onPost(`${BASE_URL}/oa/contract/contract-1/sign`).reply(200, mockData);

    const result = await signContract('contract-1', { signMethod: 'password' });
    expect(result.data.success).toBe(true);
  });
});

describe('downloadContract - 下载合同', () => {
  it('should download contract successfully', async () => {
    const blobData = new Blob(['contract pdf']);
    mock.onGet(`${BASE_URL}/oa/contract/contract-1/download`).reply(200, blobData);

    const result = await downloadContract('contract-1');
    expect(result).toBeDefined();
  });
});

describe('exportContract - 导出合同', () => {
  it('should export contract successfully', async () => {
    const blobData = new Blob(['excel data']);
    mock.onPost(`${BASE_URL}/oa/contract/export`).reply(200, blobData);

    const result = await exportContract({ contractNo: 'HT2024' });
    expect(result).toBeDefined();
  });
});

describe('fetchContractCount - 获取合同数量', () => {
  it('should return contract count', async () => {
    const mockData = {
      total: 100,
      draft: 5,
      pendingSign: 10,
      executing: 70,
      finished: 15,
    };
    mock.onGet(`${BASE_URL}/oa/contract/count`).reply(200, mockData);

    const result = await fetchContractCount();
    expect(result.data.total).toBe(100);
  });
});

describe('fetchContractStatistics - 获取合同统计', () => {
  it('should return statistics', async () => {
    const mockData = {
      total: 100,
      draft: 5,
      executing: 70,
      finished: 10,
      expired30Days: 5,
      expired90Days: 2,
      amount: 10000000,
    };
    mock.onGet(`${BASE_URL}/oa/contract/statistics`).reply(200, mockData);

    const result = await fetchContractStatistics();
    expect(result.data.expired30Days).toBe(5);
  });
});

describe('uploadContractAttachment - 上传合同附件', () => {
  it('should upload attachment successfully', async () => {
    const mockData = { fileId: 'file-new', fileName: '附件.pdf' };
    mock.onPost(`${BASE_URL}/admin/file_upload`).reply(200, mockData);

    const formData = new FormData();
    formData.append('file', new Blob(['pdf']));
    const result = await uploadContractAttachment(formData);
    expect(result.data.fileName).toBe('附件.pdf');
  });
});

describe('deleteContractAttachment - 删除合同附件', () => {
  it('should delete attachment successfully', async () => {
    mock.onDelete(`${BASE_URL}/oa/contract/file/file-1`).reply(200);

    await expect(deleteContractAttachment('file-1')).resolves.toBeDefined();
  });
});

describe('fetchContractAttachments - 获取合同附件列表', () => {
  it('should return attachment list', async () => {
    const mockData = [
      { fileId: 'file-1', fileName: '合同正文.pdf' },
      { fileId: 'file-2', fileName: '附件1.docx' },
    ];
    mock.onGet(`${BASE_URL}/oa/contract/contract-1/attachments`).reply(200, mockData);

    const result = await fetchContractAttachments('contract-1');
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchContractWorkflow - 获取合同审批流程', () => {
  it('should return workflow data', async () => {
    const mockData = {
      workflowId: 'wf-1',
      workflowName: '合同审批',
      nodes: [
        { nodeId: 'node-1', nodeName: '部门审批', status: 'approved' },
        { nodeId: 'node-2', nodeName: 'HR审批', status: 'pending' },
      ],
    };
    mock.onGet(`${BASE_URL}/oa/contract/contract-1/workflow`).reply(200, mockData);

    const result = await fetchContractWorkflow('contract-1');
    expect(result.data.nodes).toHaveLength(2);
  });
});

describe('fetchContractWorkflowProgress - 获取合同审批进度', () => {
  it('should return workflow progress', async () => {
    const mockData = {
      progress: 50,
      currentNode: 'node-2',
      approvedNodes: ['node-1'],
      pendingNodes: ['node-2'],
    };
    mock.onGet(`${BASE_URL}/oa/contract/contract-1/workflow/progress`).reply(200, mockData);

    const result = await fetchContractWorkflowProgress('contract-1');
    expect(result.data.progress).toBe(50);
  });
});

describe('terminateContract - 终止合同', () => {
  it('should terminate contract successfully', async () => {
    mock.onPost(`${BASE_URL}/oa/contract/contract-1/terminate`).reply(200);

    await expect(terminateContract('contract-1', { reason: '双方协商终止' })).resolves.toBeDefined();
  });
});

describe('renewContract - 续签合同', () => {
  it('should renew contract successfully', async () => {
    const mockData = { id: 'contract-new', contractNo: 'HT2024003-R' };
    mock.onPost(`${BASE_URL}/oa/contract/contract-1/renew`).reply(200, mockData);

    const result = await renewContract('contract-1', {
      newEndDate: '2026-01-14',
    });
    expect(result.data.id).toBe('contract-new');
  });
});

describe('fetchContractRenewalHistory - 获取合同续签历史', () => {
  it('should return renewal history', async () => {
    const mockData = [
      { id: 'renew-1', originalEndDate: '2024-01-14', newEndDate: '2025-01-14', createTime: '2024-01-01' },
      { id: 'renew-2', originalEndDate: '2023-01-14', newEndDate: '2024-01-14', createTime: '2023-01-01' },
    ];
    mock.onGet(`${BASE_URL}/oa/contract/contract-1/renewal/history`).reply(200, mockData);

    const result = await fetchContractRenewalHistory('contract-1');
    expect(result.data).toHaveLength(2);
  });
});

describe('fetchContractTerminationHistory - 获取合同终止历史', () => {
  it('should return termination history', async () => {
    const mockData = [
      { id: 'term-1', reason: '双方协商终止', createTime: '2024-01-15' },
    ];
    mock.onGet(`${BASE_URL}/oa/contract/contract-1/termination/history`).reply(200, mockData);

    const result = await fetchContractTerminationHistory('contract-1');
    expect(result.data).toHaveLength(1);
  });
});
