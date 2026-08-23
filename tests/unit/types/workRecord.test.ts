/**
 * 工作纪实模块类型定义测试
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import type {
  WorkRecordType,
  CheckinTypeOption,
  BaseWorkRecord,
  DayWorkRecord,
  WeekWorkRecord,
  MonthWorkRecord,
  QuarterWorkRecord,
  DayRecordSearchParams,
  WeekRecordSearchParams,
  MonthRecordSearchParams,
  QuarterRecordSearchParams,
  UpdateRecordContentParams,
  WorkRecordListResponse,
} from '@/types/api/workRecord.d';

describe('workRecord.d.ts 类型定义测试', () => {
  describe('WorkRecordType 工作纪实类型枚举', () => {
    it('应该支持所有工作纪实类型', () => {
      const types: WorkRecordType[] = ['day', 'week', 'month', 'quarter'];

      types.forEach((type) => {
        expect(['day', 'week', 'month', 'quarter']).toContain(type);
      });
    });
  });

  describe('CheckinTypeOption 考勤类型选项', () => {
    it('应该正确表示考勤类型选项', () => {
      const option: CheckinTypeOption = {
        dictCode: 'work_record_type',
        dictLabel: '正常工作',
        dictValue: 'normal',
        dictSort: 1,
      };

      expect(option.dictCode).toBe('work_record_type');
      expect(option.dictLabel).toBe('正常工作');
      expect(option.dictSort).toBe(1);
    });
  });

  describe('BaseWorkRecord 基础纪实记录', () => {
    it('应该允许创建完整的纪实记录', () => {
      const record: BaseWorkRecord = {
        id: '1',
        companyName: 'FlowEngine公司',
        detName: '技术研发部',
        userName: '张三',
        content: '今天完成了模块设计工作...',
        createTime: '2026-04-07 18:00:00',
        updateTime: '2026-04-07 18:00:00',
      };

      expect(record.companyName).toBe('FlowEngine公司');
      expect(record.detName).toBe('技术研发部');
      expect(record.userName).toBe('张三');
      expect(record.content).toBe('今天完成了模块设计工作...');
    });

    it('应该支持最小化创建', () => {
      const record: BaseWorkRecord = {
        id: '1',
        companyName: 'FlowEngine公司',
        detName: '技术研发部',
        userName: '张三',
        content: '工作内容',
      };

      expect(record.id).toBe('1');
      expect(record.createTime).toBeUndefined();
    });
  });

  describe('DayWorkRecord 日工作纪实记录', () => {
    it('应该正确表示日工作纪实记录', () => {
      const record: DayWorkRecord = {
        id: 'D001',
        companyName: 'FlowEngine公司',
        detName: '技术研发部',
        userName: '张三',
        content: '完成了模块A的设计文档编写',
        createTime: '2026-04-07 18:00:00',
        updateTime: '2026-04-07 18:00:00',
        clockInDate: '2026-04-07',
        typeName: '正常工作',
        type: 'normal',
        zhou: '第二周',
        quarter: '第二季度',
      };

      expect(record.clockInDate).toBe('2026-04-07');
      expect(record.type).toBe('normal');
      expect(record.typeName).toBe('正常工作');
      expect(record.zhou).toBe('第二周');
    });

    it('应该支持可选字段', () => {
      const record: DayWorkRecord = {
        id: 'D002',
        companyName: 'FlowEngine公司',
        detName: '技术研发部',
        userName: '李四',
        content: '会议讨论',
        clockInDate: '2026-04-07',
        typeName: '会议',
        type: 'meeting',
      };

      expect(record.zhou).toBeUndefined();
      expect(record.quarter).toBeUndefined();
    });
  });

  describe('WeekWorkRecord 周工作纪实记录', () => {
    it('应该正确表示周工作纪实记录', () => {
      const record: WeekWorkRecord = {
        id: 'W001',
        companyName: 'FlowEngine公司',
        detName: '技术研发部',
        userName: '张三',
        content: '本周完成了项目需求分析和架构设计',
        createTime: '2026-04-07 18:00:00',
        year: '2026',
        moth: '04',
        zhou: '第二周',
        type: 'normal',
        typeName: '正常工作',
      };

      expect(record.year).toBe('2026');
      expect(record.moth).toBe('04');
      expect(record.zhou).toBe('第二周');
    });

    it('应该支持不同的周次', () => {
      const record: WeekWorkRecord = {
        id: 'W002',
        companyName: 'FlowEngine公司',
        detName: '市场部',
        userName: '王五',
        content: '市场推广工作',
        year: '2026',
        moth: '04',
        zhou: '第一周',
      };

      expect(record.zhou).toBe('第一周');
    });
  });

  describe('MonthWorkRecord 月工作纪实记录', () => {
    it('应该正确表示月工作纪实记录', () => {
      const record: MonthWorkRecord = {
        id: 'M001',
        companyName: 'FlowEngine公司',
        detName: '技术研发部',
        userName: '张三',
        content: '本月完成了FlowEngine平台的核心功能开发',
        createTime: '2026-04-01 00:00:00',
        year: '2026',
        moth: '03',
        type: 'normal',
        typeName: '正常工作',
      };

      expect(record.year).toBe('2026');
      expect(record.moth).toBe('03');
    });
  });

  describe('QuarterWorkRecord 季度工作纪实记录', () => {
    it('应该正确表示季度工作纪实记录', () => {
      const record: QuarterWorkRecord = {
        id: 'Q001',
        companyName: 'FlowEngine公司',
        detName: '技术研发部',
        userName: '张三',
        content: 'Q1季度完成了FlowEngine 2.0版本的研发和上线',
        createTime: '2026-04-01 00:00:00',
        year: '2026',
        quarter: 'Q1',
        type: 'normal',
        typeName: '正常工作',
      };

      expect(record.year).toBe('2026');
      expect(record.quarter).toBe('Q1');
    });
  });

  describe('DayRecordSearchParams 日纪实查询参数', () => {
    it('应该支持完整的查询参数', () => {
      const params: DayRecordSearchParams = {
        userName: '张三',
        dept: '技术研发部',
        company: 'FlowEngine公司',
        startDate: '2026-04-01',
        endDate: '2026-04-07',
        type: 'normal',
        pageNo: 1,
        pageSize: 20,
      };

      expect(params.userName).toBe('张三');
      expect(params.pageNo).toBe(1);
      expect(params.pageSize).toBe(20);
    });

    it('应该支持空查询', () => {
      const params: DayRecordSearchParams = {};

      expect(params.userName).toBeUndefined();
      expect(params.pageNo).toBeUndefined();
    });
  });

  describe('WeekRecordSearchParams 周纪实查询参数', () => {
    it('应该支持字符串类型的年月', () => {
      const params: WeekRecordSearchParams = {
        userName: '张三',
        dept: '技术研发部',
        company: 'FlowEngine公司',
        year: '2026',
        moth: '04',
        zhou: '第二周',
        pageNo: 1,
        pageSize: 10,
      };

      expect(params.year).toBe('2026');
      expect(params.moth).toBe('04');
    });

    it('应该支持数字类型的年月', () => {
      const params: WeekRecordSearchParams = {
        year: 2026,
        moth: 4,
        pageNo: 1,
        pageSize: 10,
      };

      expect(params.year).toBe(2026);
      expect(params.moth).toBe(4);
    });
  });

  describe('MonthRecordSearchParams 月纪实查询参数', () => {
    it('应该正确表示月纪实查询参数', () => {
      const params: MonthRecordSearchParams = {
        userName: '张三',
        dept: '技术研发部',
        company: 'FlowEngine公司',
        year: '2026',
        moth: '03',
        pageNo: 1,
        pageSize: 10,
      };

      expect(params.year).toBe('2026');
      expect(params.moth).toBe('03');
    });
  });

  describe('QuarterRecordSearchParams 季度纪实查询参数', () => {
    it('应该正确表示季度纪实查询参数', () => {
      const params: QuarterRecordSearchParams = {
        userName: '张三',
        dept: '技术研发部',
        company: 'FlowEngine公司',
        year: '2026',
        quarter: 'Q1',
        pageNo: 1,
        pageSize: 10,
      };

      expect(params.year).toBe('2026');
      expect(params.quarter).toBe('Q1');
    });
  });

  describe('UpdateRecordContentParams 更新纪实内容参数', () => {
    it('应该正确表示更新参数', () => {
      const params: UpdateRecordContentParams = {
        id: 'D001',
        content: '更新后的工作内容描述...',
      };

      expect(params.id).toBe('D001');
      expect(params.content).toBe('更新后的工作内容描述...');
    });
  });

  describe('WorkRecordListResponse 纪实列表响应', () => {
    it('应该正确表示列表响应', () => {
      const response: WorkRecordListResponse<DayWorkRecord> = {
        code: '200',
        msg: 'success',
        data: [
          {
            id: 'D001',
            companyName: 'FlowEngine公司',
            detName: '技术研发部',
            userName: '张三',
            content: '工作内容1',
            clockInDate: '2026-04-07',
            typeName: '正常工作',
            type: 'normal',
          },
          {
            id: 'D002',
            companyName: 'FlowEngine公司',
            detName: '技术研发部',
            userName: '李四',
            content: '工作内容2',
            clockInDate: '2026-04-07',
            typeName: '正常工作',
            type: 'normal',
          },
        ],
        totalCount: 100,
        totalPage: 10,
      };

      expect(response.code).toBe('200');
      expect(response.data).toHaveLength(2);
      expect(response.totalCount).toBe(100);
      expect(response.totalPage).toBe(10);
    });

    it('应该支持不同类型的纪实记录', () => {
      const response: WorkRecordListResponse<WeekWorkRecord> = {
        code: '200',
        msg: 'success',
        data: [
          {
            id: 'W001',
            companyName: 'FlowEngine公司',
            detName: '技术研发部',
            userName: '张三',
            content: '周工作内容',
            year: '2026',
            moth: '04',
            zhou: '第二周',
          },
        ],
        totalCount: 50,
      };

      expect(response.data[0].zhou).toBe('第二周');
    });
  });
});
