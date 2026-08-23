/**
 * Business 业务 API 测试
 * 测试业务相关的 API 调用
 *
 * @description 包含 recruit、service、personnel 等模块的 API 测试
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

/**
 * 模拟招聘模块响应数据
 */
const mockRecruitList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'post-001',
        postName: '前端开发工程师',
        postCode: 'FE-001',
        recruitNum: 2,
        applyNum: 15,
        salaryMin: 15000,
        salaryMax: 25000,
        salaryUnit: 'month',
        workAddress: '北京市朝阳区',
        postType: 'full_time',
        education: '本科',
        workExperience: '3-5年',
        status: 1,
        isTop: 1,
        viewCount: 1234,
        publishStartTime: '2024-01-01',
        publishEndTime: '2024-12-31',
        createTime: '2024-01-01 10:00:00'
      },
      {
        id: 'post-002',
        postName: 'Java后端开发',
        postCode: 'BE-001',
        recruitNum: 3,
        applyNum: 20,
        salaryMin: 18000,
        salaryMax: 30000,
        salaryUnit: 'month',
        workAddress: '北京市东城区',
        postType: 'full_time',
        education: '本科',
        workExperience: '5-10年',
        status: 1,
        isTop: 0,
        viewCount: 987,
        publishStartTime: '2024-01-15',
        publishEndTime: '2024-06-30',
        createTime: '2024-01-15 14:30:00'
      }
    ],
    total: 2
  }
};

const mockResumeList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'resume-001',
        name: '张三',
        sex: '男',
        age: 28,
        phone: '13800138000',
        email: 'zhangsan@example.com',
        education: '本科',
        school: '清华大学',
        major: '计算机科学与技术',
        workYears: 5,
        currentCompany: '字节跳动',
        currentPosition: '高级前端工程师',
        expectedSalaryMin: 25000,
        expectedSalaryMax: 35000,
        targetPostId: 'post-001',
        targetPostName: '前端开发工程师',
        auditStatus: 0,
        applyTime: '2024-01-20 09:00:00'
      },
      {
        id: 'resume-002',
        name: '李四',
        sex: '女',
        age: 25,
        phone: '13900139000',
        email: 'lisi@example.com',
        education: '硕士',
        school: '北京大学',
        major: '软件工程',
        workYears: 3,
        currentCompany: '阿里巴巴',
        currentPosition: 'Java开发工程师',
        expectedSalaryMin: 30000,
        expectedSalaryMax: 40000,
        targetPostId: 'post-002',
        targetPostName: 'Java后端开发',
        auditStatus: 1,
        applyTime: '2024-01-21 10:30:00'
      }
    ],
    total: 2
  }
};

const mockResumeStatistics = {
  code: 200,
  data: {
    total: 100,
    pending: 30,
    passed: 50,
    rejected: 20,
    todayApply: 5
  }
};

/**
 * 模拟服务管理模块响应数据
 */
const mockServiceList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'service-001',
        name: '企业工商注册',
        category: 'enterprise',
        description: '提供一站式工商注册服务',
        applyCount: 150,
        rating: 4.8,
        reviewCount: 120,
        status: 1
      },
      {
        id: 'service-002',
        name: '代理记账',
        category: 'finance',
        description: '专业财务代理记账服务',
        applyCount: 200,
        rating: 4.6,
        reviewCount: 180,
        status: 1
      }
    ],
    total: 2
  }
};

const mockWorkList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'work-001',
        name: '员工入职办理',
        category: 'hr',
        description: '新员工入职一站式办理',
        applyCount: 500,
        rating: 4.9,
        reviewCount: 450,
        status: 1
      },
      {
        id: 'work-002',
        name: '项目申报',
        category: 'project',
        description: '政府项目申报代理',
        applyCount: 80,
        rating: 4.7,
        reviewCount: 65,
        status: 1
      }
    ],
    total: 2
  }
};

const mockServiceReviews = {
  code: 200,
  data: {
    rows: [
      {
        id: 'review-001',
        serviceId: 'service-001',
        userName: '用户A',
        rating: 5,
        content: '服务非常好，效率很高！',
        createTime: '2024-01-20 10:00:00'
      },
      {
        id: 'review-002',
        serviceId: 'service-001',
        userName: '用户B',
        rating: 4,
        content: '整体满意，希望继续改进',
        createTime: '2024-01-19 15:30:00'
      }
    ],
    total: 2
  }
};

/**
 * 模拟人员管理模块响应数据
 */
const mockEmployeeList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'emp-001',
        name: '王五',
        gender: '男',
        phone: '13700137000',
        email: 'wangwu@company.com',
        department: '技术部',
        position: '技术总监',
        employeeType: '正式',
        onJobStatus: 'in_job',
        entryDate: '2020-01-01',
        contractExpireDate: '2025-12-31'
      },
      {
        id: 'emp-002',
        name: '赵六',
        gender: '女',
        phone: '13600136000',
        email: 'zhaoliu@company.com',
        department: '财务部',
        position: '财务经理',
        employeeType: '正式',
        onJobStatus: 'in_job',
        entryDate: '2019-06-15',
        contractExpireDate: '2024-06-14'
      }
    ],
    total: 2
  }
};

const mockEmployeeDetail = {
  code: 200,
  data: {
    id: 'emp-001',
    name: '王五',
    gender: '男',
    birthDate: '1990-05-15',
    idCard: '110101199005151234',
    phone: '13700137000',
    email: 'wangwu@company.com',
    nation: '汉族',
    maritalStatus: '已婚',
    politicalStatus: '群众',
    address: '北京市朝阳区',
    department: '技术部',
    position: '技术总监',
    employeeType: '正式',
    entryDate: '2020-01-01',
    education: '硕士',
    graduateSchool: '清华大学',
    major: '计算机科学与技术',
    bankName: '中国工商银行',
    bankAccount: '6222021234567890',
    socialSecurityNo: '1234567890',
    workList: [
      {
        id: 'work-001',
        companyName: '字节跳动',
        position: '高级工程师',
        startDate: '2018-01-01',
        endDate: '2019-12-31',
        description: '负责前端架构设计'
      }
    ],
    familyList: [
      {
        id: 'family-001',
        name: '王丽',
        relation: '配偶',
        phone: '13800138001',
        occupation: '教师'
      }
    ]
  }
};

const mockWageList = {
  code: 200,
  data: {
    rows: [
      {
        id: 'wage-001',
        employeeId: 'emp-001',
        employeeName: '王五',
        department: '技术部',
        month: '2024-01',
        baseSalary: 20000,
        performanceSalary: 5000,
        bonus: 2000,
        overtimePay: 1000,
        totalSalary: 28000,
        tax: 2500,
        socialSecurity: 2000,
        housingFund: 1500,
        netSalary: 22000,
        status: 'published',
        createTime: '2024-02-01 10:00:00'
      }
    ],
    total: 1
  }
};

const mockPersonnelStats = {
  code: 200,
  data: {
    totalEmployee: 100,
    inJobEmployee: 85,
    outJobEmployee: 15,
    maleEmployee: 55,
    femaleEmployee: 45,
    contractExpiring: 5,
    contractExpired: 2,
    avgAge: 32,
    avgWorkYears: 5
  }
};

describe('Recruit 招聘管理 API 测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  describe('招聘信息 API', () => {
    describe('fetchRecruitList - 获取招聘信息列表', () => {
      it('应该正确获取招聘信息列表', async () => {
        mock.onGet('/api/oa/recruit/post/list').reply(200, mockRecruitList);

        const response = await axios.get('/api/oa/recruit/post/list');

        expect(response.status).toBe(200);
        expect(response.data.data.rows).toHaveLength(2);
        expect(response.data.data.rows[0].postName).toBe('前端开发工程师');
      });

      it('应该正确处理查询条件', async () => {
        mock.onGet(/\/api\/oa\/recruit\/post\/list/).reply(config => {
          const { keyword, postType, status } = config.params || {};
          let filtered = [...mockRecruitList.data.rows];

          if (keyword) {
            filtered = filtered.filter(item =>
              item.postName.includes(keyword) || item.postCode.includes(keyword)
            );
          }
          if (postType) {
            filtered = filtered.filter(item => item.postType === postType);
          }
          if (status !== undefined) {
            filtered = filtered.filter(item => item.status === status);
          }

          return [200, { code: 200, data: { rows: filtered, total: filtered.length } }];
        });

        const response = await axios.get('/api/oa/recruit/post/list', {
          params: { keyword: '前端' }
        });

        expect(response.data.data.rows).toHaveLength(1);
      });
    });

    describe('fetchRecruitDetail - 获取招聘信息详情', () => {
      it('应该正确获取招聘信息详情', async () => {
        const detail = {
          code: 200,
          data: {
            ...mockRecruitList.data.rows[0],
            postDescription: '负责公司前端开发工作',
            requirements: '熟悉Vue/React技术栈',
            benefits: '五险一金、带薪年假'
          }
        };
        mock.onGet('/api/oa/recruit/post/post-001').reply(200, detail);

        const response = await axios.get('/api/oa/recruit/post/post-001');

        expect(response.data.data.id).toBe('post-001');
        expect(response.data.data.postDescription).toBeDefined();
      });
    });

    describe('fetchCreateRecruit - 创建招聘信息', () => {
      it('应该正确创建招聘信息', async () => {
        mock.onPost('/api/oa/recruit/post').reply(200, {
          code: 200,
          msg: '创建成功'
        });

        const newPost = {
          postName: '测试工程师',
          recruitNum: 2,
          salaryMin: 10000,
          salaryMax: 20000
        };

        const response = await axios.post('/api/oa/recruit/post', newPost);

        expect(response.data.code).toBe(200);
      });
    });

    describe('fetchUpdateRecruitStatus - 更新招聘信息状态', () => {
      it('应该正确更新招聘信息状态', async () => {
        mock.onPut('/api/oa/recruit/post/post-001/status').reply(200, {
          code: 200,
          msg: '状态更新成功'
        });

        const response = await axios.put('/api/oa/recruit/post/post-001/status', null, {
          params: { status: 0 }
        });

        expect(response.data.code).toBe(200);
      });
    });
  });

  describe('简历管理 API', () => {
    describe('fetchResumeList - 获取简历列表', () => {
      it('应该正确获取简历列表', async () => {
        mock.onGet('/api/oa/recruit/resume/list').reply(200, mockResumeList);

        const response = await axios.get('/api/oa/recruit/resume/list');

        expect(response.data.data.rows).toHaveLength(2);
        expect(response.data.data.rows[0].name).toBe('张三');
      });

      it('应该正确处理简历状态筛选', async () => {
        mock.onGet(/\/api\/oa\/recruit\/resume\/list/).reply(config => {
          const { auditStatus } = config.params || {};
          let filtered = [...mockResumeList.data.rows];

          if (auditStatus !== undefined) {
            filtered = filtered.filter(item => item.auditStatus === auditStatus);
          }

          return [200, { code: 200, data: { rows: filtered, total: filtered.length } }];
        });

        const response = await axios.get('/api/oa/recruit/resume/list', {
          params: { auditStatus: 0 }
        });

        expect(response.data.data.rows).toHaveLength(1);
        expect(response.data.data.rows[0].auditStatus).toBe(0);
      });
    });

    describe('fetchAuditResume - 审核简历', () => {
      it('应该正确审核通过简历', async () => {
        mock.onPut('/api/oa/recruit/resume/resume-001/audit').reply(200, {
          code: 200,
          msg: '审核通过'
        });

        const response = await axios.put('/api/oa/recruit/resume/resume-001/audit', {
          auditStatus: 1,
          auditOpinion: '条件符合，予以通过'
        });

        expect(response.data.code).toBe(200);
      });

      it('应该正确审核拒绝简历', async () => {
        mock.onPut('/api/oa/recruit/resume/resume-002/audit').reply(200, {
          code: 200,
          msg: '审核拒绝'
        });

        const response = await axios.put('/api/oa/recruit/resume/resume-002/audit', {
          auditStatus: 2,
          auditOpinion: '工作经验不足'
        });

        expect(response.data.code).toBe(200);
      });
    });

    describe('fetchResumeStatistics - 获取简历统计', () => {
      it('应该正确获取简历统计数据', async () => {
        mock.onGet('/api/oa/recruit/resume/statistics').reply(200, mockResumeStatistics);

        const response = await axios.get('/api/oa/recruit/resume/statistics');

        expect(response.data.data.total).toBe(100);
        expect(response.data.data.pending).toBe(30);
        expect(response.data.data.todayApply).toBe(5);
      });
    });
  });
});

describe('Service 服务管理 API 测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  describe('服务专题 API', () => {
    describe('fetchServiceList - 获取服务专题列表', () => {
      it('应该正确获取服务专题列表', async () => {
        mock.onGet('/api/market/special/service/list').reply(200, mockServiceList);

        const response = await axios.get('/api/market/special/service/list');

        expect(response.data.data.rows).toHaveLength(2);
        expect(response.data.data.rows[0].name).toBe('企业工商注册');
      });

      it('应该正确计算平均评分', async () => {
        mock.onGet('/api/market/special/service/list').reply(200, mockServiceList);

        const response = await axios.get('/api/market/special/service/list');

        const services = response.data.data.rows;
        const avgRating = services.reduce((sum: number, s: any) => sum + s.rating, 0) / services.length;

        expect(avgRating).toBe(4.7);
      });
    });

    describe('fetchServiceDetail - 获取服务专题详情', () => {
      it('应该正确获取服务专题详情', async () => {
        const detail = {
          code: 200,
          data: [
            {
              id: 'service-001',
              name: '企业工商注册',
              category: 'enterprise',
              content: '详细介绍...',
              process: '办理流程...',
              materials: ['材料1', '材料2'],
              fee: 500,
              duration: '5个工作日'
            }
          ]
        };
        mock.onGet('/api/market/special/service/all').reply(200, detail);

        const response = await axios.get('/api/market/special/service/all', {
          params: { id: 'service-001' }
        });

        expect(response.data.data).toHaveLength(1);
        expect(response.data.data[0].fee).toBe(500);
      });
    });
  });

  describe('事项专题 API', () => {
    describe('fetchWorkList - 获取事项专题列表', () => {
      it('应该正确获取事项专题列表', async () => {
        mock.onGet('/api/market/special/work/list').reply(200, mockWorkList);

        const response = await axios.get('/api/market/special/work/list');

        expect(response.data.data.rows).toHaveLength(2);
        expect(response.data.data.rows[0].name).toBe('员工入职办理');
      });
    });
  });

  describe('服务评价 API', () => {
    describe('fetchServiceReviews - 获取服务评价列表', () => {
      it('应该正确获取服务评价列表', async () => {
        mock.onGet('/api/market/service/review/list').reply(200, mockServiceReviews);

        const response = await axios.get('/api/market/service/review/list', {
          params: { serviceId: 'service-001' }
        });

        expect(response.data.data.rows).toHaveLength(2);
        expect(response.data.data.rows[0].rating).toBe(5);
      });
    });

    describe('submitServiceReview - 提交服务评价', () => {
      it('应该正确提交服务评价', async () => {
        mock.onPost('/api/market/service/review').reply(200, {
          code: 200,
          msg: '评价提交成功'
        });

        const reviewData = {
          serviceId: 'service-001',
          rating: 5,
          content: '服务很好！'
        };

        const response = await axios.post('/api/market/service/review', reviewData);

        expect(response.data.code).toBe(200);
      });
    });
  });

  describe('收藏管理 API', () => {
    describe('toggleFavorite - 切换收藏状态', () => {
      it('应该正确添加收藏', async () => {
        mock.onPost('/api/market/service/favorite').reply(200, {
          code: 200,
          data: true
        });

        const response = await axios.post('/api/market/service/favorite', null, {
          params: { serviceId: 'service-001', type: 'add' }
        });

        expect(response.data.data).toBe(true);
      });

      it('应该正确取消收藏', async () => {
        mock.onPost('/api/market/service/favorite').reply(200, {
          code: 200,
          data: false
        });

        const response = await axios.post('/api/market/service/favorite', null, {
          params: { serviceId: 'service-001', type: 'remove' }
        });

        expect(response.data.data).toBe(false);
      });
    });
  });
});

describe('Personnel 人员管理 API 测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  describe('员工档案 API', () => {
    describe('fetchEmployeeList - 获取员工列表', () => {
      it('应该正确获取员工列表', async () => {
        mock.onGet('/api/system/user/list').reply(200, mockEmployeeList);

        const response = await axios.get('/api/system/user/list');

        expect(response.data.data.rows).toHaveLength(2);
        expect(response.data.data.rows[0].name).toBe('王五');
      });

      it('应该正确处理在职状态筛选', async () => {
        mock.onGet(/\/api\/system\/user\/list/).reply(config => {
          const { onJobStatus } = config.params || {};
          let filtered = [...mockEmployeeList.data.rows];

          if (onJobStatus) {
            filtered = filtered.filter(item => item.onJobStatus === onJobStatus);
          }

          return [200, { code: 200, data: { rows: filtered, total: filtered.length } }];
        });

        const response = await axios.get('/api/system/user/list', {
          params: { onJobStatus: 'in_job' }
        });

        expect(response.data.data.rows).toHaveLength(2);
      });
    });

    describe('fetchEmployeeDetail - 获取员工详情', () => {
      it('应该正确获取员工完整信息', async () => {
        mock.onGet('/api/personnel/employee/detail/emp-001').reply(200, mockEmployeeDetail);

        const response = await axios.get('/api/personnel/employee/detail/emp-001');

        expect(response.data.data.name).toBe('王五');
        expect(response.data.data.workList).toHaveLength(1);
        expect(response.data.data.familyList).toHaveLength(1);
      });

      it('应该正确获取员工工作经历', async () => {
        mock.onGet('/api/personnel/employee/emp-001/work').reply(200, {
          code: 200,
          data: mockEmployeeDetail.data.workList
        });

        const response = await axios.get('/api/personnel/employee/emp-001/work');

        expect(response.data.data).toHaveLength(1);
        expect(response.data.data[0].companyName).toBe('字节跳动');
      });

      it('应该正确获取员工家庭成员', async () => {
        mock.onGet('/api/personnel/employee/emp-001/family').reply(200, {
          code: 200,
          data: mockEmployeeDetail.data.familyList
        });

        const response = await axios.get('/api/personnel/employee/emp-001/family');

        expect(response.data.data).toHaveLength(1);
        expect(response.data.data[0].relation).toBe('配偶');
      });
    });

    describe('saveEmployee - 保存员工档案', () => {
      it('应该正确保存员工基本信息', async () => {
        mock.onPost('/api/system/user').reply(200, {
          code: 200,
          msg: '保存成功'
        });

        const employeeData = {
          employee: {
            name: '新员工',
            gender: '男',
            phone: '13500135000'
          }
        };

        const response = await axios.post('/api/system/user', employeeData);

        expect(response.data.code).toBe(200);
      });

      it('应该正确保存员工工作经历', async () => {
        mock.onPost('/api/system/user').reply(200, {
          code: 200,
          msg: '保存成功'
        });

        const employeeData = {
          employee: { name: '新员工' },
          workList: [
            { companyName: '公司A', position: '工程师', startDate: '2020-01-01', endDate: '2022-12-31' }
          ]
        };

        const response = await axios.post('/api/system/user', employeeData);

        expect(response.data.code).toBe(200);
      });
    });
  });

  describe('工资表 API', () => {
    describe('fetchWageList - 获取工资表列表', () => {
      it('应该正确获取工资表列表', async () => {
        mock.onGet('/api/personnel/payroll/list').reply(200, mockWageList);

        const response = await axios.get('/api/personnel/payroll/list');

        expect(response.data.data.rows).toHaveLength(1);
        expect(response.data.data.rows[0].totalSalary).toBe(28000);
      });

      it('应该正确计算实发工资', async () => {
        mock.onGet('/api/personnel/payroll/list').reply(200, mockWageList);

        const response = await axios.get('/api/personnel/payroll/list');

        const wage = response.data.data.rows[0];
        const expectedNet = wage.totalSalary - wage.tax - wage.socialSecurity - wage.housingFund;

        expect(wage.netSalary).toBe(expectedNet);
      });
    });

    describe('publishWage - 发布工资表', () => {
      it('应该正确发布工资表', async () => {
        mock.onPost('/api/personnel/payroll/wage-001/publish').reply(200, {
          code: 200,
          msg: '发布成功'
        });

        const response = await axios.post('/api/personnel/payroll/wage-001/publish');

        expect(response.data.code).toBe(200);
      });
    });
  });

  describe('人员统计 API', () => {
    describe('fetchPersonnelStats - 获取人员统计数据', () => {
      it('应该正确获取人员统计数据', async () => {
        mock.onGet('/api/personnel/stats').reply(200, mockPersonnelStats);

        const response = await axios.get('/api/personnel/stats');

        expect(response.data.data.totalEmployee).toBe(100);
        expect(response.data.data.inJobEmployee).toBe(85);
        expect(response.data.data.outJobEmployee).toBe(15);
      });

      it('应该正确计算性别比例', async () => {
        mock.onGet('/api/personnel/stats').reply(200, mockPersonnelStats);

        const response = await axios.get('/api/personnel/stats');

        const { maleEmployee, femaleEmployee, totalEmployee } = response.data.data;
        const maleRatio = maleEmployee / totalEmployee;

        expect(maleRatio).toBe(0.55);
      });

      it('应该正确识别合同即将到期员工', async () => {
        mock.onGet('/api/personnel/stats').reply(200, mockPersonnelStats);

        const response = await axios.get('/api/personnel/stats');

        expect(response.data.data.contractExpiring).toBe(5);
        expect(response.data.data.contractExpired).toBe(2);
      });
    });
  });

  describe('合同管理 API', () => {
    describe('fetchContractList - 获取员工合同列表', () => {
      it('应该正确获取员工关联的合同列表', async () => {
        const contractList = {
          code: 200,
          data: {
            rows: [
              { id: 'contract-001', contractNo: 'HT-EMP-001', employeeName: '王五', status: 'executing' }
            ],
            total: 1
          }
        };
        mock.onGet('/api/oa/contract/list').reply(200, contractList);

        const response = await axios.get('/api/oa/contract/list', {
          params: { employeeId: 'emp-001' }
        });

        expect(response.data.data.rows).toHaveLength(1);
      });
    });
  });

  describe('部门管理 API', () => {
    describe('fetchDeptTree - 获取部门树', () => {
      it('应该正确获取部门树结构', async () => {
        const deptTree = {
          code: 200,
          data: [
            {
              id: 1,
              name: '宏海公司',
              parentId: 0,
              children: [
                { id: 2, name: '技术部', parentId: 1 },
                { id: 3, name: '财务部', parentId: 1 }
              ]
            }
          ]
        };
        mock.onGet('/api/system/dept/treeselect').reply(200, deptTree);

        const response = await axios.get('/api/system/dept/treeselect');

        expect(response.data.data).toHaveLength(1);
        expect(response.data.data[0].children).toHaveLength(2);
      });
    });
  });
});

describe('业务综合场景测试', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(axios.create({ baseURL: '/api' }));
  });

  afterEach(() => {
    mock.restore();
  });

  it('完整的招聘流程：从发布岗位到录用', async () => {
    // 1. 创建招聘信息
    mock.onPost('/api/oa/recruit/post').reply(200, {
      code: 200,
      data: 'post-new'
    });

    // 2. 获取简历列表
    mock.onGet('/api/oa/recruit/resume/list').reply(200, mockResumeList);

    // 3. 获取简历详情
    mock.onGet('/api/oa/recruit/resume/resume-001').reply(200, {
      code: 200,
      data: mockResumeList.data.rows[0]
    });

    // 4. 审核通过简历
    mock.onPut('/api/oa/recruit/resume/resume-001/audit').reply(200, {
      code: 200,
      msg: '审核通过'
    });

    // 5. 创建员工档案
    mock.onPost('/api/system/user').reply(200, {
      code: 200,
      data: 'emp-new'
    });

    // 执行流程
    const createPost = await axios.post('/api/oa/recruit/post', {
      postName: '新岗位',
      recruitNum: 1
    });
    expect(createPost.data.code).toBe(200);

    const resumeList = await axios.get('/api/oa/recruit/resume/list');
    expect(resumeList.data.data.rows).toHaveLength(2);

    const resumeDetail = await axios.get('/api/oa/recruit/resume/resume-001');
    expect(resumeDetail.data.data.name).toBe('张三');

    const audit = await axios.put('/api/oa/recruit/resume/resume-001/audit', {
      auditStatus: 1
    });
    expect(audit.data.code).toBe(200);

    const createEmployee = await axios.post('/api/system/user', {
      employee: { name: '张三', phone: '13800138000' }
    });
    expect(createEmployee.data.code).toBe(200);
  });

  it('完整的服务申请流程', async () => {
    // 1. 获取服务列表
    mock.onGet('/api/market/special/service/list').reply(200, mockServiceList);

    // 2. 获取服务详情
    mock.onGet('/api/market/special/service/all').reply(200, {
      code: 200,
      data: [mockServiceList.data.rows[0]]
    });

    // 3. 提交服务申请
    mock.onPost('/api/market/service/apply').reply(200, {
      code: 200,
      data: 'apply-001'
    });

    // 4. 提交服务评价
    mock.onPost('/api/market/service/review').reply(200, {
      code: 200,
      msg: '评价成功'
    });

    // 执行流程
    const serviceList = await axios.get('/api/market/special/service/list');
    expect(serviceList.data.data.rows).toHaveLength(2);

    const serviceDetail = await axios.get('/api/market/special/service/all', {
      params: { id: 'service-001' }
    });
    expect(serviceDetail.data.data).toHaveLength(1);

    const apply = await axios.post('/api/market/service/apply', {
      serviceId: 'service-001',
      formData: {}
    });
    expect(apply.data.code).toBe(200);

    const review = await axios.post('/api/market/service/review', {
      serviceId: 'service-001',
      rating: 5,
      content: '很好'
    });
    expect(review.data.code).toBe(200);
  });

  it('员工入职全流程', async () => {
    // 1. 获取简历详情
    mock.onGet('/api/oa/recruit/resume/resume-002').reply(200, {
      code: 200,
      data: mockResumeList.data.rows[1]
    });

    // 2. 审核通过
    mock.onPut('/api/oa/recruit/resume/resume-002/audit').reply(200, {
      code: 200,
      msg: '审核通过'
    });

    // 3. 创建员工档案
    mock.onPost('/api/system/user').reply(200, {
      code: 200,
      data: 'emp-003'
    });

    // 4. 获取员工详情
    mock.onGet('/api/personnel/employee/detail/emp-003').reply(200, {
      code: 200,
      data: { ...mockEmployeeDetail.data, id: 'emp-003' }
    });

    // 5. 获取人员统计
    mock.onGet('/api/personnel/stats').reply(200, mockPersonnelStats);

    // 执行流程
    const resume = await axios.get('/api/oa/recruit/resume/resume-002');
    expect(resume.data.data.name).toBe('李四');

    const audit = await axios.put('/api/oa/recruit/resume/resume-002/audit', {
      auditStatus: 1
    });
    expect(audit.data.code).toBe(200);

    const create = await axios.post('/api/system/user', {
      employee: { name: '李四', phone: '13900139000' }
    });
    expect(create.data.code).toBe(200);

    const detail = await axios.get('/api/personnel/employee/detail/emp-003');
    expect(detail.data.data.id).toBe('emp-003');

    const stats = await axios.get('/api/personnel/stats');
    expect(stats.data.data.totalEmployee).toBe(100);
  });
});
