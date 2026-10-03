/**
 * 人员管理类型定义测试
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import type {
  ArchivesForm,
  ArchivesQuery,
  CONTRACT_STATUS_OPTIONS,
  CONTRACT_TYPE_OPTIONS,
  ContractCountdownVO,
  ContractFilePO,
  ContractFilePreviewParams,
  ContractFormData,
  ContractListVO,
  ContractMemberPO,
  ContractPO,
  ContractQuery,
  ContractSignRequest,
  ContractSignResult,
  ContractStatsVO,
  DeptTreeNode,
  EmployeeFamilyPO,
  EmployeeImportTemplate,
  EmployeePO,
  EmployeeQuery,
  EmployeeStatsVO,
  EmployeeWorkPO,
  ExportParams,
  FieldMappingConfig,
  FileInfo,
  GENDER_OPTIONS,
  ImportResult,
  ImportWizardStep,
  JOB_STATUS_OPTIONS,
  MARITAL_OPTIONS,
  OpenEditConfig,
  PersonnelStatsVO,
  REMIND_FREQUENCY_OPTIONS,
  SalaryRecordPO,
  SelectOption,
  USER_TYPE_OPTIONS,
  UploadFileResponse,
  UserArchiveVO,
  UserContactPerson,
  UserDegree,
  UserInfoForm,
  UserJobInfo,
  UserOtherInfo,
  WAGE_STATUS_OPTIONS,
  WageExcelParseResult,
  WageExportParams,
  WageImportResult,
  WageImportTemplate,
  WageItemEditState,
  WageItemPO,
  WagePO,
  WageQuery,
  WageStatsVO
} from '@/types/api/personnel';

describe('personnel.ts 类型定义测试', () => {
  describe('EmployeePO 员工档案', () => {
    it('应该允许创建完整的员工档案对象', () => {
      const employee: EmployeePO = {
        id: '1',
        userId: 100,
        personnelName: '张三',
        loginName: 'zhangsan',
        phone: '13800138000',
        email: 'zhangsan@example.com',
        gender: '1',
        nation: '汉族',
        birthday: '1990-01-01',
        idCard: '110101199001011234',
        nativePlace: '北京',
        maritalStatus: '1',
        politicalStatus: '群众',
        education: '本科',
        graduateSchool: '北京大学',
        major: '计算机科学',
        no: 'EMP001',
        departmentId: 1,
        departmentName: '技术部',
        postName: '高级工程师',
        postLevel: 'P6',
        entryDate: '2020-01-01',
        onJobStatus: '1',
        userType: '1',
        userRole: 'developer',
        contractType: 'formal',
        contractStart: '2020-01-01',
        contractEnd: '2025-01-01',
        salary: 30000,
        avatarUrl: 'https://example.com/avatar.jpg',
        sortOrder: 1,
        allowLogin: '1',
        status: '0',
        createBy: 'admin',
        createTime: '2020-01-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2020-01-01 00:00:00',
        delFlag: '0',
        tenantCode: 'TENANT001'
      };

      expect(employee.personnelName).toBe('张三');
      expect(employee.gender).toBe('1');
      expect(employee.onJobStatus).toBe('1');
      expect(employee.salary).toBe(30000);
    });

    it('应该允许创建最小化的员工档案对象', () => {
      const employee: EmployeePO = {};

      expect(employee.id).toBeUndefined();
      expect(employee.personnelName).toBeUndefined();
      expect(employee.salary).toBeUndefined();
    });

    it('应该正确验证性别枚举值', () => {
      const validGenders: Array<'0' | '1' | '2'> = ['0', '1', '2'];

      validGenders.forEach(gender => {
        const employee: EmployeePO = { gender };
        expect(employee.gender).toBe(gender);
      });
    });

    it('应该正确验证在职状态枚举值', () => {
      const validStatuses: Array<'0' | '1' | '2' | '3' | '4'> = ['0', '1', '2', '3', '4'];

      validStatuses.forEach(status => {
        const employee: EmployeePO = { onJobStatus: status };
        expect(employee.onJobStatus).toBe(status);
      });
    });

    it('应该支持嵌套对象结构', () => {
      const employee: UserArchiveVO = {
        userId: 100,
        id: '1',
        name: '张三',
        loginName: 'zhangsan',
        phone: '13800138000',
        email: 'zhangsan@example.com',
        gender: '1',
        sex: '1',
        birthday: '1990-01-01',
        idCard: '110101199001011234',
        nativePlace: '北京',
        nation: '汉族',
        maritalStatus: '1',
        departmentId: 1,
        departmentName: '技术部',
        company: { name: 'FlowEngine' },
        verified: true,
        userDegreeList: [
          {
            id: 1,
            userId: 100,
            stratDate: '2010-09-01',
            endDate: '2014-07-01',
            school: '北京大学',
            profession: '计算机科学',
            educationalLevel: '本科'
          }
        ],
        userJobInfoList: [
          {
            id: 1,
            userId: 100,
            stratDate: '2014-07-01',
            endDate: '2020-01-01',
            unitName: '某科技公司',
            postName: '工程师'
          }
        ],
        userContactPersonList: [
          {
            id: 1,
            userId: 100,
            name: '李四',
            relation: '父亲',
            phone: '13900139000'
          }
        ]
      };

      expect(employee.company?.name).toBe('FlowEngine');
      expect(employee.userDegreeList?.length).toBe(1);
      expect(employee.userJobInfoList?.length).toBe(1);
      expect(employee.userContactPersonList?.length).toBe(1);
    });
  });

  describe('EmployeeWorkPO 员工工作经历', () => {
    it('应该允许创建完整的工作经历对象', () => {
      const work: EmployeeWorkPO = {
        id: '1',
        employeeId: 'EMP001',
        companyName: '某科技公司',
        postName: '高级工程师',
        startDate: '2020-01-01',
        endDate: '2023-12-31',
        description: '负责系统架构设计',
        sortOrder: 1,
        createBy: 'admin',
        createTime: '2020-01-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2020-01-01 00:00:00',
        delFlag: '0',
        tenantCode: 'TENANT001'
      };

      expect(work.companyName).toBe('某科技公司');
      expect(work.postName).toBe('高级工程师');
    });

    it('应该允许创建最小化的工作经历对象', () => {
      const work: EmployeeWorkPO = {};

      expect(work.id).toBeUndefined();
      expect(work.companyName).toBeUndefined();
    });
  });

  describe('EmployeeFamilyPO 员工家庭成员', () => {
    it('应该允许创建完整的家庭成员对象', () => {
      const family: EmployeeFamilyPO = {
        id: '1',
        employeeId: 'EMP001',
        name: '李四',
        relation: '父亲',
        phone: '13900139000',
        birthday: '1965-01-01',
        workUnit: '某医院',
        sortOrder: 1,
        createBy: 'admin',
        createTime: '2020-01-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2020-01-01 00:00:00',
        delFlag: '0',
        tenantCode: 'TENANT001'
      };

      expect(family.name).toBe('李四');
      expect(family.relation).toBe('父亲');
    });
  });

  describe('WagePO 工资单主表', () => {
    it('应该允许创建完整的工资单对象', () => {
      const wage: WagePO = {
        id: '1',
        wageNo: 'WAGE202604',
        title: '2026年4月工资单',
        wageMonth: '2026-04',
        totalCount: 100,
        totalAmount: 3000000,
        status: '1',
        publishTime: '2026-04-05 10:00:00',
        publishBy: 'admin',
        publishByName: '管理员',
        description: '本月工资单已发布',
        attachments: '/uploads/wage/202604.pdf',
        createBy: 'admin',
        createTime: '2026-04-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2026-04-01 00:00:00',
        delFlag: '0',
        tenantCode: 'TENANT001'
      };

      expect(wage.wageNo).toBe('WAGE202604');
      expect(wage.totalCount).toBe(100);
      expect(wage.totalAmount).toBe(3000000);
      expect(wage.status).toBe('1');
    });

    it('应该正确验证工资单状态枚举', () => {
      const draftWage: WagePO = { status: '0' };
      const publishedWage: WagePO = { status: '1' };

      expect(draftWage.status).toBe('0');
      expect(publishedWage.status).toBe('1');
    });
  });

  describe('WageItemPO 工资明细', () => {
    it('应该允许创建完整的工资明细对象', () => {
      const item: WageItemPO = {
        id: '1',
        wageId: 'WAGE001',
        employeeId: 'EMP001',
        personnelName: '张三',
        phone: '13800138000',
        departmentId: 1,
        departmentName: '技术部',
        year: 2026,
        month: 4,
        attendanceDays: 22,
        basePay: 20000,
        meritPay: 5000,
        bonus: 3000,
        overtimePay: 2000,
        mealAllowance: 500,
        trafficAllowance: 300,
        communicationAllowance: 200,
        positionAllowance: 1000,
        fullAttendanceAllowance: 500,
        otherAllowance: 500,
        netPay: 30000,
        socialSecurity: 2000,
        providentFund: 1500,
        individualTax: 2000,
        lateDeduction: 0,
        absenceDeduction: 0,
        punishment: 0,
        otherDeduction: 0,
        realPay: 24500,
        status: '1',
        createBy: 'admin',
        createTime: '2026-04-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2026-04-01 00:00:00',
        delFlag: '0',
        tenantCode: 'TENANT001'
      };

      expect(item.basePay).toBe(20000);
      expect(item.netPay).toBe(30000);
      expect(item.realPay).toBe(24500);
    });

    it('应该正确计算应发合计和实发工资', () => {
      const item: WageItemPO = {
        basePay: 10000,
        meritPay: 3000,
        bonus: 2000,
        overtimePay: 1000,
        mealAllowance: 300,
        trafficAllowance: 200,
        communicationAllowance: 100,
        positionAllowance: 500,
        fullAttendanceAllowance: 200,
        otherAllowance: 200,
        netPay: 17500,
        socialSecurity: 1000,
        providentFund: 800,
        individualTax: 1500,
        lateDeduction: 0,
        absenceDeduction: 0,
        punishment: 0,
        otherDeduction: 0,
        realPay: 14200
      };

      expect(item.netPay).toBe(17500);
      expect(item.realPay).toBe(14200);
    });
  });

  describe('SalaryRecordPO 薪资记录', () => {
    it('应该允许创建完整的薪资记录对象', () => {
      const record: SalaryRecordPO = {
        id: '1',
        employeeId: 'EMP001',
        employeeName: '张三',
        salaryMonth: '2026-04',
        baseSalary: 20000,
        positionSalary: 5000,
        performanceSalary: 3000,
        allowance: 2000,
        overtimePay: 1000,
        deduction: 500,
        socialSecurity: 2000,
        housingFund: 1500,
        personalIncomeTax: 2500,
        actualSalary: 23500,
        remark: '本月表现优秀',
        createBy: 'admin',
        createTime: '2026-04-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2026-04-01 00:00:00'
      };

      expect(record.employeeName).toBe('张三');
      expect(record.actualSalary).toBe(23500);
    });
  });

  describe('ContractPO 合同', () => {
    it('应该允许创建完整的合同对象', () => {
      const contract: ContractPO = {
        id: '1',
        title: '劳动合同',
        name: '张三劳动合同',
        employeeId: 'EMP001',
        departmentId: 1,
        departmentName: '技术部',
        entryTime: '2020-01-01',
        startTime: '2020-01-01',
        endTime: '2025-01-01',
        type: 'formal',
        status: '1',
        numberOfYears: 5,
        probationTime: 3,
        content: '劳动合同正文...',
        remarks: '备注信息',
        partyA: '公司名称',
        expireDay: 30,
        expireNumber: '1',
        expireContractMember: [{ id: '1', memberId: '1', memberName: '张三', memberPhone: '13800138000' }],
        overdue: '0',
        overdueNumber: '0',
        overdueContractMember: [],
        dataFileList: [
          {
            id: '1',
            fileId: 'file1',
            fileName: '合同.pdf',
            filePath: '/uploads/contract.pdf',
            fileSize: 1024,
            fileType: 'pdf'
          }
        ],
        createBy: 'admin',
        createTime: '2020-01-01 00:00:00',
        updateBy: 'admin',
        updateTime: '2020-01-01 00:00:00',
        delFlag: '0',
        tenantCode: 'TENANT001'
      };

      expect(contract.title).toBe('劳动合同');
      expect(contract.numberOfYears).toBe(5);
      expect(contract.expireContractMember?.length).toBe(1);
      expect(contract.dataFileList?.length).toBe(1);
    });

    it('应该正确验证合同状态枚举', () => {
      const expiredContract: ContractPO = { status: '0' };
      const normalContract: ContractPO = { status: '1' };
      const expiringContract: ContractPO = { status: '2' };

      expect(expiredContract.status).toBe('0');
      expect(normalContract.status).toBe('1');
      expect(expiringContract.status).toBe('2');
    });
  });

  describe('ContractCountdownVO 合同倒计时信息', () => {
    it('应该正确表示未过期的合同', () => {
      const countdown: ContractCountdownVO = {
        daysRemaining: 30,
        hoursRemaining: 720,
        isExpired: false,
        isWarning: true,
        warningDays: 30
      };

      expect(countdown.isExpired).toBe(false);
      expect(countdown.isWarning).toBe(true);
      expect(countdown.daysRemaining).toBe(30);
    });

    it('应该正确表示已过期的合同', () => {
      const countdown: ContractCountdownVO = {
        daysRemaining: -5,
        hoursRemaining: -120,
        isExpired: true,
        isWarning: false,
        warningDays: 30
      };

      expect(countdown.isExpired).toBe(true);
      expect(countdown.isWarning).toBe(false);
      expect(countdown.daysRemaining).toBe(-5);
    });
  });

  describe('选项常量测试', () => {
    it('GENDER_OPTIONS 应该包含正确的性别选项', () => {
      expect(GENDER_OPTIONS).toHaveLength(3);
      expect(GENDER_OPTIONS[0]).toEqual({ label: '未知', value: '0' });
      expect(GENDER_OPTIONS[1]).toEqual({ label: '男', value: '1' });
      expect(GENDER_OPTIONS[2]).toEqual({ label: '女', value: '2' });
    });

    it('MARITAL_OPTIONS 应该包含正确的婚姻状态选项', () => {
      expect(MARITAL_OPTIONS).toHaveLength(4);
      expect(MARITAL_OPTIONS[0]).toEqual({ label: '未婚', value: '0' });
      expect(MARITAL_OPTIONS[1]).toEqual({ label: '已婚', value: '1' });
      expect(MARITAL_OPTIONS[2]).toEqual({ label: '离异', value: '2' });
      expect(MARITAL_OPTIONS[3]).toEqual({ label: '丧偶', value: '3' });
    });

    it('JOB_STATUS_OPTIONS 应该包含正确的在职状态选项', () => {
      expect(JOB_STATUS_OPTIONS).toHaveLength(5);
      expect(JOB_STATUS_OPTIONS[0]).toEqual({ label: '在职', value: '1' });
      expect(JOB_STATUS_OPTIONS[4]).toEqual({ label: '实习', value: '4' });
    });

    it('USER_TYPE_OPTIONS 应该包含正确的用户类型选项', () => {
      expect(USER_TYPE_OPTIONS).toHaveLength(4);
      expect(USER_TYPE_OPTIONS[0]).toEqual({ label: '正式', value: '1' });
      expect(USER_TYPE_OPTIONS[3]).toEqual({ label: '外包', value: '4' });
    });

    it('CONTRACT_TYPE_OPTIONS 应该包含正确的合同类型选项', () => {
      expect(CONTRACT_TYPE_OPTIONS).toHaveLength(4);
      expect(CONTRACT_TYPE_OPTIONS[0]).toEqual({ label: '正式合同', value: 'formal' });
      expect(CONTRACT_TYPE_OPTIONS[3]).toEqual({ label: '劳务合同', value: 'labor' });
    });
  });

  describe('查询参数类型测试', () => {
    it('EmployeeQuery 应该支持正确的查询参数', () => {
      const query: EmployeeQuery = {
        keyword: '张三',
        departmentId: 1,
        onJobStatus: '1',
        contractType: 'formal',
        pageNum: 1,
        pageSize: 20
      };

      expect(query.keyword).toBe('张三');
      expect(query.departmentId).toBe(1);
      expect(query.pageNum).toBe(1);
    });

    it('WageQuery 应该支持正确的工资查询参数', () => {
      const query: WageQuery = {
        status: '1',
        startMonth: '2026-01',
        endMonth: '2026-04',
        keyword: '张三',
        pageNum: 1,
        pageSize: 10
      };

      expect(query.status).toBe('1');
      expect(query.startMonth).toBe('2026-01');
    });

    it('ContractQuery 应该支持正确的合同查询参数', () => {
      const query: ContractQuery = {
        keyword: '劳动合同',
        departmentId: 1,
        type: 'formal',
        status: '1',
        startDate: '2020-01-01',
        endDate: '2025-12-31',
        YM: '2026-04',
        pageNum: 1,
        pageSize: 20
      };

      expect(query.YM).toBe('2026-04');
    });
  });

  describe('统计类型测试', () => {
    it('WageStatsVO 应该包含正确的统计数据', () => {
      const stats: WageStatsVO = {
        totalCount: 100,
        publishedCount: 80,
        draftCount: 20,
        totalAmount: 3000000,
        totalEmployeeCount: 100
      };

      expect(stats.totalCount).toBe(100);
      expect(stats.publishedCount).toBe(80);
    });

    it('EmployeeStatsVO 应该包含正确的人员统计', () => {
      const stats: EmployeeStatsVO = {
        total: 100,
        onJob: 80,
        leave: 10,
        intern: 5,
        probation: 5
      };

      expect(stats.total).toBe(100);
      expect(stats.onJob).toBe(80);
    });

    it('PersonnelStatsVO 应该包含完整的HR统计数据', () => {
      const stats: PersonnelStatsVO = {
        trialCount: 10,
        totalCount: 100,
        newHireCount: 5,
        leaveCount: 3,
        hrCostMonth: 500000,
        hrCostTotal: 6000000,
        onJobCount: 80,
        recruitingCount: 5
      };

      expect(stats.trialCount).toBe(10);
      expect(stats.hrCostMonth).toBe(500000);
    });

    it('ContractStatsVO 应该包含正确的合同统计', () => {
      const stats: ContractStatsVO = {
        formalCount: 50,
        tempCount: 20,
        internCount: 15,
        laborCount: 10,
        expiringCount: 5,
        expiredCount: 2
      };

      expect(stats.formalCount).toBe(50);
      expect(stats.expiringCount).toBe(5);
    });
  });

  describe('导入导出类型测试', () => {
    it('ImportResult 应该正确表示导入结果', () => {
      const result: ImportResult = {
        successCount: 95,
        failCount: 5,
        totalCount: 100,
        failList: [
          { row: 10, reason: '数据格式错误' },
          { row: 25, reason: '必填字段为空' }
        ]
      };

      expect(result.successCount).toBe(95);
      expect(result.failCount).toBe(5);
      expect(result.failList?.length).toBe(2);
    });

    it('WageExcelParseResult 应该正确表示Excel解析结果', () => {
      const result: WageExcelParseResult = {
        headers: ['姓名', '部门', '基本工资', '绩效工资'],
        rows: [
          { 姓名: '张三', 部门: '技术部', 基本工资: 20000, 绩效工资: 5000 },
          { 姓名: '李四', 部门: '市场部', 基本工资: 18000, 绩效工资: 4000 }
        ],
        totalCount: 2,
        errorCount: 0,
        errors: []
      };

      expect(result.headers).toHaveLength(4);
      expect(result.rows).toHaveLength(2);
      expect(result.totalCount).toBe(2);
    });

    it('ExportParams 应该支持正确的导出参数', () => {
      const params: ExportParams = {
        keyword: '技术部',
        departmentId: 1,
        onJobStatus: '1',
        contractType: 'formal',
        startDate: '2020-01-01',
        endDate: '2026-12-31',
        exportFields: ['personnelName', 'departmentName', 'salary']
      };

      expect(params.exportFields).toHaveLength(3);
    });
  });

  describe('DeptTreeNode 部门树节点', () => {
    it('应该允许创建完整的部门树节点', () => {
      const node: DeptTreeNode = {
        id: 1,
        parentId: 0,
        name: '总公司',
        children: [
          {
            id: 2,
            parentId: 1,
            name: '技术部',
            children: [
              { id: 3, parentId: 2, name: '研发组' },
              { id: 4, parentId: 2, name: '测试组' }
            ]
          },
          { id: 5, parentId: 1, name: '市场部' }
        ]
      };

      expect(node.name).toBe('总公司');
      expect(node.children).toHaveLength(2);
      expect(node.children![0].children).toHaveLength(2);
    });

    it('应该支持任意额外属性', () => {
      const node: DeptTreeNode = {
        id: 1,
        parentId: 0,
        name: '技术部',
        extraField: 'extraValue',
        anotherField: 123
      };

      expect((node as any).extraField).toBe('extraValue');
      expect((node as any).anotherField).toBe(123);
    });
  });
});
