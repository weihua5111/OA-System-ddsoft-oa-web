/**
 * 合同类型定义 API 测试
 * @description 测试 contract-types.ts 中的类型定义和枚举
 */
import { describe, it, expect } from 'vitest';
import type {
  ContractBase,
  ContractDetail,
  ContractQuery,
  ContractFormData,
  ContractStatistics,
  ContractStatus,
  WorkflowNode,
  WorkflowConfig,
  ContractFile,
  SignResult,
  ContractExportParams,
  ContractStatusEnum,
  ContractTermUnit,
} from '@/service/api/contract-types';

describe('ContractStatusEnum - 合同状态枚举', () => {
  it('should have correct enum values', () => {
    expect(ContractStatusEnum.DRAFT).toBe(0);
    expect(ContractStatusEnum.PENDING_SIGN).toBe(1);
    expect(ContractStatusEnum.SIGNING).toBe(2);
    expect(ContractStatusEnum.EXECUTING).toBe(3);
    expect(ContractStatusEnum.FINISHED).toBe(4);
    expect(ContractStatusEnum.TERMINATED).toBe(5);
    expect(ContractStatusEnum.RENEWED).toBe(6);
    expect(ContractStatusEnum.REJECTED).toBe(7);
  });
});

  it('should have correct status descriptions', () => {
    expect(ContractStatusEnum[0]).toBe('草稿');
    expect(ContractStatusEnum[1]).toBe('待签署');
    expect(ContractStatusEnum[2]).toBe('签署中');
    expect(ContractStatusEnum[3]).toBe('执行中');
    expect(ContractStatusEnum[4]).toBe('已结束');
  });
});

describe('ContractTermUnit - 合同期限单位枚举', () => {
  it('should have correct unit values', () => {
    expect(ContractTermUnit.DAY).toBe('day');
    expect(ContractTermUnit.MONTH).toBe('month');
    expect(ContractTermUnit.YEAR).toBe('year');
  });
});

describe('ContractBase - 合同基础信息', () => {
  it('should create valid contract base', () => {
    const contract: ContractBase = {
      id: 'contract-1',
      contractNo: 'HT2024001',
      contractName: '劳动合同',
      contractType: 'labor',
      partyA: '甲方公司',
      partyB: '乙方员工',
      signDate: '2024-01-01',
      startDate: '2024-01-15',
      endDate: '2025-01-14',
      status: ContractStatusEnum.EXECUTING,
      amount: 100000,
    };

    expect(contract.contractNo).toBe('HT2024001');
    expect(contract.status).toBe(3);
  });

  it('should work with partial data', () => {
    const contract: ContractBase = {
      contractNo: 'HT2024001',
    };

    expect(contract.contractNo).toBe('HT2024001');
    expect(contract.contractName).toBeUndefined();
  });
});

describe('ContractDetail - 合同详细信息', () => {
  it('should create valid contract detail', () => {
    const detail: ContractDetail = {
      id: 'contract-1',
      contractNo: 'HT2024001',
      contractName: '劳动合同',
      contractType: 'labor',
      partyA: '甲方公司',
      partyB: '乙方员工',
      signDate: '2024-01-01',
      startDate: '2024-01-15',
      endDate: '2025-01-14',
      status: ContractStatusEnum.EXECUTING,
      amount: 100000,
      files: [
        { fileId: 'file-1', fileName: '合同正文.pdf' },
        { fileId: 'file-2', fileName: '附件1.docx' },
      ],
      workflowId: 'wf-1',
      createTime: '2024-01-01 10:00:00',
      updateTime: '2024-01-01 10:00:00',
    };

    expect(detail.files).toHaveLength(2);
    expect(detail.workflowId).toBe('wf-1');
  });
});

describe('ContractQuery - 合同查询参数', () => {
  it('should create valid query params', () => {
    const query: ContractQuery = {
      pageNum: 1,
      pageSize: 10,
      contractNo: 'HT2024',
      contractName: '劳动合同',
      contractType: 'labor',
      status: ContractStatusEnum.EXECUTING,
      startDate: '2024-01-01',
      endDate: '2024-12-31',
    };

    expect(query.pageNum).toBe(1);
    expect(query.status).toBe(3);
  });

  it('should work with empty query', () => {
    const query: ContractQuery = {};

    expect(query.pageNum).toBeUndefined();
  });
});

describe('ContractFormData - 合同表单数据', () => {
  it('should create valid form data', () => {
    const formData: ContractFormData = {
      contractName: '新劳动合同',
      contractType: 'labor',
      partyA: '甲方公司',
      partyB: '乙方员工',
      signDate: '2024-01-01',
      startDate: '2024-01-15',
      endDate: '2025-01-14',
      amount: 100000,
      remark: '备注信息',
    };

    expect(formData.contractName).toBe('新劳动合同');
    expect(formData.amount).toBe(100000);
  });
});

describe('ContractStatistics - 合同统计', () => {
  it('should create valid statistics', () => {
    const stats: ContractStatistics = {
      total: 100,
      draft: 5,
      pendingSign: 10,
      signing: 2,
      executing: 70,
      finished: 10,
      terminated: 3,
      expired30Days: 5,
      expired90Days: 2,
      amount: 10000000,
    };

    expect(stats.total).toBe(100);
    expect(stats.expired30Days).toBe(5);
  });
});

describe('ContractStatus - 合同状态', () => {
  it('should create valid status', () => {
    const status: ContractStatus = {
      value: 3,
      label: '执行中',
      type: 'success',
    };

    expect(status.value).toBe(3);
    expect(status.label).toBe('执行中');
    expect(status.type).toBe('success');
  });
});

describe('WorkflowNode - 工作流节点', () => {
  it('should create valid workflow node', () => {
    const node: WorkflowNode = {
      nodeId: 'node-1',
      nodeName: '部门审批',
      nodeType: 'approval',
      assignee: '张三',
      assigneeName: '张三',
      status: 'pending',
      createTime: '2024-01-01 10:00:00',
      completeTime: '2024-01-02 10:00:00',
    };

    expect(node.nodeName).toBe('部门审批');
    expect(node.status).toBe('pending');
  });
});

describe('WorkflowConfig - 工作流配置', () => {
  it('should create valid workflow config', () => {
    const config: WorkflowConfig = {
      workflowId: 'wf-1',
      workflowName: '合同审批流程',
      nodes: [
        { nodeId: 'node-1', nodeName: '部门审批', nodeType: 'approval', status: 'pending' },
        { nodeId: 'node-2', nodeName: 'HR审批', nodeType: 'approval', status: 'pending' },
      ],
    };

    expect(config.nodes).toHaveLength(2);
    expect(config.workflowName).toBe('合同审批流程');
  });
});

describe('ContractFile - 合同附件', () => {
  it('should create valid contract file', () => {
    const file: ContractFile = {
      fileId: 'file-1',
      fileName: '合同正文.pdf',
      fileSize: 1024000,
      fileType: 'pdf',
      fileUrl: '/files/contract.pdf',
      uploadTime: '2024-01-01 10:00:00',
    };

    expect(file.fileName).toBe('合同正文.pdf');
    expect(file.fileSize).toBe(1024000);
  });
});

describe('SignResult - 签署结果', () => {
  it('should create valid sign result', () => {
    const result: SignResult = {
      success: true,
      signTime: '2024-01-01 10:00:00',
      signPlatform: 'web',
      signMethod: 'password',
    };

    expect(result.success).toBe(true);
    expect(result.signPlatform).toBe('web');
  });

  it('should handle sign failure', () => {
    const result: SignResult = {
      success: false,
      errorMessage: '签署失败：密码错误',
    };

    expect(result.success).toBe(false);
    expect(result.errorMessage).toBe('签署失败：密码错误');
  });
});

describe('ContractExportParams - 合同导出参数', () => {
  it('should create valid export params', () => {
    const params: ContractExportParams = {
      ids: ['contract-1', 'contract-2'],
      contractNo: 'HT2024',
      contractType: 'labor',
      status: ContractStatusEnum.EXECUTING,
      startDate: '2024-01-01',
      endDate: '2024-12-31',
    };

    expect(params.ids).toHaveLength(2);
    expect(params.status).toBe(3);
  });

  it('should work with empty params', () => {
    const params: ContractExportParams = {};

    expect(params.ids).toBeUndefined();
  });
});
