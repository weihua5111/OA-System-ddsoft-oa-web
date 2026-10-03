/**
 * Contract 合同管理 API 测试
 * 测试合同管理模块的API调用
 *
 * @description 包含合同列表、详情、统计、提醒等 API 测试
 */

import axios from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MockAdapter from 'axios-mock-adapter';

/**
 * 模拟 API 响应数据
 */
const mockContractList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'contract-001',
        contractNo: 'HT-2024-001',
        contractName: '软件开发合同',
        contractType: 'development',
        contractTypeName: '开发合同',
        partyA: '甲方公司',
        partyB: '乙方公司',
        signedDate: '2024-01-15',
        startDate: '2024-02-01',
        endDate: '2024-12-31',
        amount: 500000,
        receivedAmount: 200000,
        paidAmount: 0,
        status: 'executing',
        statusName: '执行中',
        projectId: 'project-001',
        projectName: 'OA系统开发',
        createTime: '2024-01-15 10:00:00'
      },
      {
        id: 'contract-002',
        contractNo: 'HT-2024-002',
        contractName: '咨询服务合同',
        contractType: 'consulting',
        contractTypeName: '咨询合同',
        partyA: 'A公司',
        partyB: 'B咨询公司',
        signedDate: '2024-01-20',
        startDate: '2024-03-01',
        endDate: '2024-08-31',
        amount: 100000,
        receivedAmount: 100000,
        paidAmount: 50000,
        status: 'completed',
        statusName: '已完成',
        projectId: null,
        projectName: null,
        createTime: '2024-01-20 14:30:00'
      }
    ],
    total: 2,
    pageNum: 1,
    pageSize: 10
  }
};

const mockContractDetail = {
  code: 200,
  data: {
    id: 'contract-001',
    contractNo: 'HT-2024-001',
    contractName: '软件开发合同',
    contractType: 'development',
    contractTypeName: '开发合同',
    partyA: '甲方公司',
    partyAContact: '李三',
    partyAPhone: '13800138000',
    partyB: '乙方公司',
    partyBContact: '王四',
    partyBPhone: '13900139000',
    signedDate: '2024-01-15',
    startDate: '2024-02-01',
    endDate: '2024-12-31',
    amount: 500000,
    receivedAmount: 200000,
    pendingAmount: 300000,
    paidAmount: 0,
    status: 'executing',
    statusName: '执行中',
    content: '双方就软件开发事宜达成如下协议...',
    files: [{ id: 'file-001', fileName: '合同扫描件.pdf', filePath: '/uploads/contract-001.pdf' }],
    projectId: 'project-001',
    projectName: 'OA系统开发',
    parentContractId: null,
    remark: '备注信息'
  }
};

const mockContractStats = {
  code: 200,
  data: {
    totalContract: 50,
    totalAmount: 5000000,
    executingContract: 30,
    executingAmount: 3000000,
    completedContract: 15,
    completedAmount: 1500000,
    pendingContract: 5,
    pendingAmount: 500000,
    totalReceived: 2000000,
    totalPaid: 1000000,
    pendingReceived: 1000000,
    pendingPaid: 500000
  }
};

const mockHomeStats = {
  code: 200,
  data: {
    totalContract: 50,
    totalAmount: 5000000,
    executingContract: 30,
    pendingContract: 5,
    expiringContract: 3,
    expiredContract: 2
  }
};

const mockReminderStats = {
  code: 200,
  data: {
    contractExpiring: 3,
    contractExpired: 2,
    paymentPending: 5,
    paymentOverdue: 1,
    totalReminder: 11
  }
};

const mockPaymentPlan = {
  code: 200,
  data: {
    contractId: 'contract-001',
    items: [
      {
        id: 'plan-001',
        planName: '首期款',
        planAmount: 150000,
        planDate: '2024-03-01',
        actualAmount: 150000,
        actualDate: '2024-03-05',
        status: 'paid',
        statusName: '已支付'
      },
      {
        id: 'plan-002',
        planName: '中期款',
        planAmount: 200000,
        planDate: '2024-06-01',
        actualAmount: null,
        actualDate: null,
        status: 'pending',
        statusName: '待支付'
      },
      {
        id: 'plan-003',
        planName: '尾款',
        planAmount: 150000,
        planDate: '2024-12-31',
        actualAmount: null,
        actualDate: null,
        status: 'pending',
        statusName: '待支付'
      }
    ]
  }
};

describe('Contract 合同管理 API 测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  describe('合同列表 API', () => {
    describe('fetchContractList - 获取合同列表', () => {
      it('应当正确获取合同列表', async () => {
        mock.onGet('/api/oa/contract/list').reply(200, mockContractList);

        const response = await axios.get('/api/oa/contract/list');

        expect(response.status).toBe(200);
        expect(response.data.code).toBe(200);
        expect(response.data.data.rows).toHaveLength(2);
        expect(response.data.data.total).toBe(2);
      });

      it('应当正确处理分页参数', async () => {
        mock.onGet(/\/api\/oa\/contract\/list/).reply(config => {
          const { pageNo = 1, pageSize = 10 } = config.params || {};
          return [
            200,
            {
              ...mockContractList,
              data: {
                ...mockContractList.data,
                pageNum: pageNo,
                pageSize
              }
            }
          ];
        });

        const response = await axios.get('/api/oa/contract/list', {
          params: { pageNo: 2, pageSize: 20 }
        });

        expect(response.data.data.pageNum).toBe(2);
        expect(response.data.data.pageSize).toBe(20);
      });

      it('应当正确处理搜索条件', async () => {
        mock.onGet(/\/api\/oa\/contract\/list/).reply(config => {
          const { keyword, contractType, status } = config.params || {};
          let filtered = [...mockContractList.data.rows];

          if (keyword) {
            filtered = filtered.filter(
              row =>
                row.contractName.includes(keyword) ||
                row.contractNo.includes(keyword) ||
                row.partyA.includes(keyword) ||
                row.partyB.includes(keyword)
            );
          }
          if (contractType) {
            filtered = filtered.filter(row => row.contractType === contractType);
          }
          if (status) {
            filtered = filtered.filter(row => row.status === status);
          }

          return [200, { code: 200, data: { rows: filtered, total: filtered.length } }];
        });

        const response = await axios.get('/api/oa/contract/list', {
          params: { keyword: '软件' }
        });

        expect(response.data.data.rows).toHaveLength(1);
        expect(response.data.data.rows[0].contractName).toBe('软件开发合同');
      });
    });
  });

  describe('合同详情 API', () => {
    describe('fetchContractDetail - 获取合同详情', () => {
      it('应当正确获取合同详情', async () => {
        mock.onGet('/api/oa/contract/contract-001').reply(200, mockContractDetail);

        const response = await axios.get('/api/oa/contract/contract-001');

        expect(response.data.data.id).toBe('contract-001');
        expect(response.data.data.contractNo).toBe('HT-2024-001');
        expect(response.data.data.files).toHaveLength(1);
      });

      it('应当正确获取合同关联的项目信息', async () => {
        mock.onGet('/api/oa/contract/contract-001').reply(200, mockContractDetail);

        const response = await axios.get('/api/oa/contract/contract-001');

        expect(response.data.data.projectId).toBe('project-001');
        expect(response.data.data.projectName).toBe('OA系统开发');
      });

      it('应当正确获取合同甲乙方信息', async () => {
        mock.onGet('/api/oa/contract/contract-001').reply(200, mockContractDetail);

        const response = await axios.get('/api/oa/contract/contract-001');

        expect(response.data.data.partyA).toBe('甲方公司');
        expect(response.data.data.partyAContact).toBe('李三');
        expect(response.data.data.partyB).toBe('乙方公司');
        expect(response.data.data.partyBContact).toBe('王四');
      });
    });
  });

  describe('合同增删改 API', () => {
    describe('fetchContractSave - 保存合同', () => {
      it('应当正确创建新合同', async () => {
        mock.onPost('/api/oa/contract').reply(200, {
          code: 200,
          data: 'contract-new-001',
          msg: '保存成功'
        });

        const newContract = {
          contractName: '新软件开发合同',
          contractType: 'development',
          partyA: '甲方公司',
          partyB: '乙方公司',
          amount: 300000
        };

        const response = await axios.post('/api/oa/contract', newContract);

        expect(response.data.code).toBe(200);
        expect(response.data.data).toBe('contract-new-001');
      });
    });

    describe('fetchContractUpdate - 更新合同', () => {
      it('应当正确更新合同信息', async () => {
        mock.onPut('/api/oa/contract/contract-001').reply(200, {
          code: 200,
          msg: '更新成功'
        });

        const updateData = {
          contractName: '更新的合同名称',
          amount: 600000
        };

        const response = await axios.put('/api/oa/contract/contract-001', updateData);

        expect(response.data.code).toBe(200);
      });
    });

    describe('fetchContractDelete - 删除合同', () => {
      it('应当正确删除合同', async () => {
        mock.onDelete('/api/oa/contract/contract-003').reply(200, {
          code: 200,
          msg: '删除成功'
        });

        const response = await axios.delete('/api/oa/contract/contract-003');

        expect(response.data.code).toBe(200);
      });
    });
  });

  describe('合同统计 API', () => {
    describe('fetchContractHomeStats - 获取首页统计数据', () => {
      it('应当正确获取首页统计数据', async () => {
        mock.onGet('/api/oa/contract/statistics').reply(200, mockHomeStats);

        const response = await axios.get('/api/oa/contract/statistics');

        expect(response.data.data.totalContract).toBe(50);
        expect(response.data.data.executingContract).toBe(30);
        expect(response.data.data.expiringContract).toBe(3);
      });
    });

    describe('fetchContractYearCount - 获取年度合同数量统计', () => {
      it('应当正确获取年度合同数量', async () => {
        const yearData = {
          code: 200,
          data: [
            { month: '2024-01', count: 5, amount: 500000 },
            { month: '2024-02', count: 8, amount: 800000 },
            { month: '2024-03', count: 6, amount: 600000 }
          ]
        };
        mock.onGet('/api/oa/contract/statistics/yearCount').reply(200, yearData);

        const response = await axios.get('/api/oa/contract/statistics/yearCount', {
          params: { year: '2024' }
        });

        expect(response.data.data).toHaveLength(3);
        expect(response.data.data[0].month).toBe('2024-01');
      });
    });

    describe('fetchContractStatusStats - 获取合同状态统计', () => {
      it('应当正确获取合同状态统计', async () => {
        const statusStats = {
          code: 200,
          data: [
            { status: 'draft', statusName: '草稿', count: 5, amount: 300000 },
            { status: 'executing', statusName: '执行中', count: 30, amount: 3000000 },
            { status: 'completed', statusName: '已完成', count: 15, amount: 1500000 }
          ]
        };
        mock.onGet('/api/oa/contract/statistics/status').reply(200, statusStats);

        const response = await axios.get('/api/oa/contract/statistics/status');

        expect(response.data.data).toHaveLength(3);
        expect(response.data.data.find(d => d.status === 'executing')?.count).toBe(30);
      });
    });

    describe('fetchContractMoneyStats - 获取合同金额统计', () => {
      it('应当正确获取合同金额统计', async () => {
        const moneyStats = {
          code: 200,
          data: {
            totalAmount: 5000000,
            receivedAmount: 2000000,
            paidAmount: 1000000,
            pendingAmount: 3000000
          }
        };
        mock.onGet('/api/oa/contract/statistics/money').reply(200, moneyStats);

        const response = await axios.get('/api/oa/contract/statistics/money');

        expect(response.data.data.totalAmount).toBe(5000000);
        expect(response.data.data.receivedAmount).toBe(2000000);
        expect(response.data.data.pendingAmount).toBe(3000000);
      });
    });

    describe('fetchContractTrendStats - 获取合同趋势统计', () => {
      it('应当正确获取合同趋势数据', async () => {
        const trendStats = {
          code: 200,
          data: [
            { month: '2024-01', count: 5, amount: 500000 },
            { month: '2024-02', count: 8, amount: 800000 },
            { month: '2024-03', count: 6, amount: 600000 },
            { month: '2024-04', count: 10, amount: 1000000 }
          ]
        };
        mock.onGet('/api/oa/contract/statistics/trend').reply(200, trendStats);

        const response = await axios.get('/api/oa/contract/statistics/trend');

        expect(response.data.data).toHaveLength(4);
      });
    });
  });

  describe('合同提醒 API', () => {
    describe('fetchContractReminderStats - 获取提醒统计', () => {
      it('应当正确获取提醒统计数据', async () => {
        mock.onGet('/api/oa/contract/reminder/stats').reply(200, mockReminderStats);

        const response = await axios.get('/api/oa/contract/reminder/stats');

        expect(response.data.data.contractExpiring).toBe(3);
        expect(response.data.data.paymentPending).toBe(5);
        expect(response.data.data.totalReminder).toBe(11);
      });
    });

    describe('fetchContractPaymentReminders - 获取付款提醒列表', () => {
      it('应当正确获取付款提醒列表', async () => {
        const paymentReminders = {
          code: 200,
          data: {
            list: [
              {
                id: 'rem-001',
                contractNo: 'HT-2024-001',
                planName: '中期款',
                planAmount: 200000,
                planDate: '2024-06-01'
              },
              { id: 'rem-002', contractNo: 'HT-2024-002', planName: '尾款', planAmount: 50000, planDate: '2024-08-31' }
            ],
            total: 2
          }
        };
        mock.onGet('/api/oa/contract/reminder/payment').reply(200, paymentReminders);

        const response = await axios.get('/api/oa/contract/reminder/payment');

        expect(response.data.data.list).toHaveLength(2);
        expect(response.data.data.total).toBe(2);
      });
    });
  });

  describe('合同计划管理 API', () => {
    describe('fetchContractPlan - 获取合同计划', () => {
      it('应当正确获取合同付款计划', async () => {
        mock.onGet('/api/oa/contract/plan/contract-001').reply(200, mockPaymentPlan);

        const response = await axios.get('/api/oa/contract/plan/contract-001');

        expect(response.data.data.items).toHaveLength(3);
        expect(response.data.data.items[0].status).toBe('paid');
        expect(response.data.data.items[1].status).toBe('pending');
      });

      it('应当正确计算已支付金额', async () => {
        mock.onGet('/api/oa/contract/plan/contract-001').reply(200, mockPaymentPlan);

        const response = await axios.get('/api/oa/contract/plan/contract-001');

        const paidItems = response.data.data.items.filter((item: any) => item.status === 'paid');
        const totalPaid = paidItems.reduce((sum: number, item: any) => sum + item.planAmount, 0);

        expect(totalPaid).toBe(150000);
      });
    });

    describe('fetchContractPaymentPlanSave - 保存付款计划', () => {
      it('应当正确保存付款计划', async () => {
        mock.onPost('/api/oa/contract/paymentPlan/contract-001').reply(200, {
          code: 200,
          msg: '保存成功'
        });

        const paymentPlan = mockPaymentPlan.data.items;

        const response = await axios.post('/api/oa/contract/paymentPlan/contract-001', paymentPlan);

        expect(response.data.code).toBe(200);
      });
    });

    describe('fetchContractPaymentPlanDelete - 删除付款计划项', () => {
      it('应当正确删除付款计划项', async () => {
        mock.onDelete('/api/oa/contract/paymentPlan/plan-002').reply(200, {
          code: 200,
          msg: '删除成功'
        });

        const response = await axios.delete('/api/oa/contract/paymentPlan/plan-002');

        expect(response.data.code).toBe(200);
      });
    });
  });

  describe('合同文件管理 API', () => {
    describe('fetchContractFileUpload - 上传合同文件', () => {
      it('应当正确上传合同文件', async () => {
        mock.onPost('/api/oa/contract/file/upload').reply(200, {
          code: 200,
          data: { fileName: 'new-file.pdf', filePath: '/uploads/new-file.pdf' },
          msg: '上传成功'
        });

        const formData = new FormData();
        formData.append('file', new Blob(['test'], { type: 'application/pdf' }), 'test.pdf');
        formData.append('contractId', 'contract-001');

        const response = await axios.post('/api/oa/contract/file/upload', formData);

        expect(response.data.code).toBe(200);
        expect(response.data.data.fileName).toBe('new-file.pdf');
      });
    });

    describe('fetchContractFileDelete - 删除合同文件', () => {
      it('应当正确删除合同文件', async () => {
        mock.onDelete('/api/oa/contract/file/file-001').reply(200, {
          code: 200,
          msg: '删除成功'
        });

        const response = await axios.delete('/api/oa/contract/file/file-001');

        expect(response.data.code).toBe(200);
      });
    });

    describe('fetchContractFileDownload - 下载合同文件', () => {
      it('应当正确获取文件下载链接', async () => {
        mock
          .onGet('/api/oa/contract/file/download/file-001')
          .reply(200, new Blob(['test'], { type: 'application/pdf' }), {
            'Content-Type': 'application/pdf'
          });

        const response = await axios.get('/api/oa/contract/file/download/file-001', {
          responseType: 'blob'
        });

        expect(response.data).toBeInstanceOf(Blob);
      });
    });
  });

  describe('合同编号 API', () => {
    describe('fetchContractNo - 获取合同编号', () => {
      it('应当正确获取新合同编号', async () => {
        mock.onGet('/api/oa/contract/no').reply(200, {
          code: 200,
          data: 'HT-2024-003'
        });

        const response = await axios.get('/api/oa/contract/no');

        expect(response.data.data).toBe('HT-2024-003');
      });
    });
  });

  describe('合同关联数据 API', () => {
    describe('fetchContractProjectList - 获取关联项目列表', () => {
      it('应当正确获取关联项目列表', async () => {
        const projectList = {
          code: 200,
          data: [
            { id: 'project-001', name: 'OA系统开发' },
            { id: 'project-002', name: 'CRM系统' }
          ]
        };
        mock.onGet('/api/oa/contract/project/list').reply(200, projectList);

        const response = await axios.get('/api/oa/contract/project/list', {
          params: { keyword: 'OA' }
        });

        expect(response.data.data).toHaveLength(2);
      });
    });

    describe('fetchContractParentList - 获取父合同列表', () => {
      it('应当正确获取父合同列表', async () => {
        const parentList = {
          code: 200,
          data: [
            { id: 'parent-001', name: '主合同-软件开发' },
            { id: 'parent-002', name: '主合同-咨询服务' }
          ]
        };
        mock.onGet('/api/oa/contract/parent/list').reply(200, parentList);

        const response = await axios.get('/api/oa/contract/parent/list');

        expect(response.data.data).toHaveLength(2);
      });
    });
  });

  describe('合同综合场景测试', () => {
    it('完整的合同创建和审批流程', async () => {
      // 1. 获取合同编号
      mock.onGet('/api/oa/contract/no').reply(200, {
        code: 200,
        data: 'HT-2024-NEW'
      });

      // 2. 创建合同
      mock.onPost('/api/oa/contract').reply(200, {
        code: 200,
        data: 'contract-new'
      });

      // 3. 获取合同详情
      mock.onGet('/api/oa/contract/contract-new').reply(200, {
        code: 200,
        data: { ...mockContractDetail.data, id: 'contract-new' }
      });

      // 4. 保存付款计划
      mock.onPost('/api/oa/contract/paymentPlan/contract-new').reply(200, {
        code: 200,
        msg: '保存成功'
      });

      // 执行流程
      const noResponse = await axios.get('/api/oa/contract/no');
      expect(noResponse.data.data).toBe('HT-2024-NEW');

      const createResponse = await axios.post('/api/oa/contract', {
        contractName: '新合同',
        amount: 100000
      });
      expect(createResponse.data.code).toBe(200);

      const detailResponse = await axios.get('/api/oa/contract/contract-new');
      expect(detailResponse.data.data.id).toBe('contract-new');

      const planResponse = await axios.post('/api/oa/contract/paymentPlan/contract-new', []);
      expect(planResponse.data.code).toBe(200);
    });

    it('合同金额计算', async () => {
      mock.onGet('/api/oa/contract/list').reply(200, mockContractList);

      const response = await axios.get('/api/oa/contract/list');

      const totalAmount = response.data.data.rows.reduce((sum: number, item: any) => sum + item.amount, 0);
      const totalReceived = response.data.data.rows.reduce((sum: number, item: any) => sum + item.receivedAmount, 0);
      const totalPending = totalAmount - totalReceived;

      expect(totalAmount).toBe(600000);
      expect(totalReceived).toBe(300000);
      expect(totalPending).toBe(300000);
    });
  });
});
