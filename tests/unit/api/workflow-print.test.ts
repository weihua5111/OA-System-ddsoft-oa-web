/**
 * 流程打印 API 测试
 * @description 测试 modules/workflow/print.ts 中的所有 API 方法
 */
import { describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';

import {
  fetchPrintData,
  fetchPrintProfile,
  fetchPrintFormData,
  fetchPrintOpinions,
  fetchPrintAttachments,
  exportPrintPdf,
  FONT_SIZE_OPTIONS,
  PRINT_CONTENT_OPTIONS,
} from '@/service/api/workflow/print';

const BASE_URL = '/api';

let mock: MockAdapter;

beforeEach(() => {
  mock = new MockAdapter(axios, { delayResponse: 100 });
});

describe('fetchPrintData - 获取打印数据', () => {
  it('should return complete print data', async () => {
    const mockData = {
      profile: {
        instanceId: 'inst-001',
        processDefinitionName: '请假申请',
        startUserName: '张三',
        startTime: '2024-01-15 10:00:00',
        currentStepName: '部门经理审批',
      },
      formConfig: { fields: [] },
      formData: { applicant: '张三', leaveType: '年假', days: 5 },
      opinions: [
        { stepName: '部门经理审批', approver: '李四', opinion: '同意', createTime: '2024-01-15 14:00:00' },
      ],
      attachments: [
        { fileName: '证明材料.pdf', fileUrl: '/uploads/proof.pdf', fileSize: 1024000 },
      ],
      steps: [
        { stepId: 1, stepName: '提交申请', status: 'completed', createTime: '2024-01-15 10:00:00' },
        { stepId: 2, stepName: '部门经理审批', status: 'pending', createTime: '2024-01-15 10:05:00' },
      ],
      headFieldList: [
        { label: '申请单号', value: 'LEAVE-2024-001' },
        { label: '申请时间', value: '2024-01-15 10:00:00' },
      ],
      variables: { approvalStatus: 'pending' },
    };
    mock.onGet(`${BASE_URL}/workflow/print/data`).reply(200, mockData);

    const result = await fetchPrintData({ instanceId: 'inst-001' });
    expect(result.data.profile.instanceId).toBe('inst-001');
    expect(result.data.profile.processDefinitionName).toBe('请假申请');
    expect(result.data.opinions).toHaveLength(1);
    expect(result.data.attachments).toHaveLength(1);
    expect(result.data.steps).toHaveLength(2);
  });

  it('should pass instanceId and optional parameters', async () => {
    mock.onGet(`${BASE_URL}/workflow/print/data`).reply(200, { profile: {}, opinions: [], attachments: [], steps: [], headFieldList: [] });

    await fetchPrintData({ instanceId: 'inst-002', stepId: 'step-1', taskId: 'task-1' });
    expect(mock.history.get[0].params.instanceId).toBe('inst-002');
    expect(mock.history.get[0].params.stepId).toBe('step-1');
    expect(mock.history.get[0].params.taskId).toBe('task-1');
  });
});

describe('fetchPrintProfile - 获取流程概况', () => {
  it('should return flow profile', async () => {
    const mockData = {
      instanceId: 'inst-001',
      processDefinitionKey: 'leave_process',
      processDefinitionName: '请假申请流程',
      processDefinitionVersion: 2,
      startUserId: 1001,
      startUserName: '张三',
      startDeptName: '技术部',
      startTime: '2024-01-15 10:00:00',
      endTime: null,
      currentStepName: '部门经理审批',
      currentStepId: 'step-2',
      businessKey: 'LEAVE-2024-001',
      priority: 'normal',
    };
    mock.onGet(`${BASE_URL}/workflow/instance/inst-001/profile`).reply(200, mockData);

    const result = await fetchPrintProfile('inst-001');
    expect(result.data.instanceId).toBe('inst-001');
    expect(result.data.processDefinitionName).toBe('请假申请流程');
    expect(result.data.startUserName).toBe('张三');
    expect(result.data.startDeptName).toBe('技术部');
  });

  it('should include stepId and taskId parameters', async () => {
    mock.onGet(`${BASE_URL}/workflow/instance/inst-002/profile`).reply(200, {});

    await fetchPrintProfile('inst-002', 'step-new', 'task-new');
    expect(mock.history.get[0].params.stepId).toBe('step-new');
    expect(mock.history.get[0].params.taskId).toBe('task-new');
  });

  it('should handle profile with completed status', async () => {
    const mockData = {
      instanceId: 'inst-003',
      processDefinitionName: '已完成流程',
      startUserName: '王五',
      startTime: '2024-01-10 09:00:00',
      endTime: '2024-01-10 17:00:00',
      currentStepName: null,
    };
    mock.onGet(`${BASE_URL}/workflow/instance/inst-003/profile`).reply(200, mockData);

    const result = await fetchPrintProfile('inst-003');
    expect(result.data.endTime).toBe('2024-01-10 17:00:00');
    expect(result.data.currentStepName).toBeNull();
  });
});

describe('fetchPrintFormData - 获取打印表单数据', () => {
  it('should return form config and data', async () => {
    const mockData = {
      formConfig: {
        layout: 'horizontal',
        fields: [
          { id: 'field-1', type: 'input', label: '申请人', name: 'applicant' },
          { id: 'field-2', type: 'select', label: '请假类型', name: 'leaveType', options: [] },
          { id: 'field-3', type: 'number', label: '请假天数', name: 'days' },
        ],
      },
      formData: {
        applicant: '张三',
        leaveType: '年假',
        days: 5,
        startDate: '2024-01-20',
        endDate: '2024-01-24',
        reason: '回家探亲',
      },
      variables: {
        approvalStatus: 'pending',
        autoApprove: false,
      },
    };
    mock.onGet(`${BASE_URL}/workflow/print/form-data`).reply(200, mockData);

    const result = await fetchPrintFormData({ instanceId: 'inst-001' });
    expect(result.data.formConfig.fields).toHaveLength(3);
    expect(result.data.formData.applicant).toBe('张三');
    expect(result.data.formData.days).toBe(5);
  });

  it('should pass all form parameters', async () => {
    mock.onGet(`${BASE_URL}/workflow/print/form-data`).reply(200, { formConfig: {}, formData: {}, variables: {} });

    await fetchPrintFormData({
      instanceId: 'inst-002',
      stepId: 'step-1',
      taskId: 'task-1',
      formId: 'form-custom',
      formVersion: '2.0',
    });
    expect(mock.history.get[0].params.instanceId).toBe('inst-002');
    expect(mock.history.get[0].params.formId).toBe('form-custom');
    expect(mock.history.get[0].params.formVersion).toBe('2.0');
  });
});

describe('fetchPrintOpinions - 获取打印意见列表', () => {
  it('should return opinion list', async () => {
    const mockData = [
      {
        opinionId: 'op-001',
        stepName: '提交申请',
        approver: '张三',
        approverDept: '技术部',
        opinion: '申请请假5天，请领导审批。',
        createTime: '2024-01-15 10:00:00',
        duration: '0分钟',
      },
      {
        opinionId: 'op-002',
        stepName: '部门经理审批',
        approver: '李四',
        approverDept: '技术部',
        opinion: '同意，假期期间工作已安排妥当。',
        createTime: '2024-01-15 14:00:00',
        duration: '4小时',
      },
    ];
    mock.onGet(`${BASE_URL}/workflow/print/opinions`).reply(200, mockData);

    const result = await fetchPrintOpinions({ instanceId: 'inst-001' });
    expect(result.data).toHaveLength(2);
    expect(result.data[0].opinion).toContain('请假');
    expect(result.data[1].opinion).toBe('同意，假期期间工作已安排妥当。');
  });

  it('should pass instanceId and stepId parameters', async () => {
    mock.onGet(`${BASE_URL}/workflow/print/opinions`).reply(200, []);

    await fetchPrintOpinions({ instanceId: 'inst-002', stepId: 'step-specific' });
    expect(mock.history.get[0].params.instanceId).toBe('inst-002');
    expect(mock.history.get[0].params.stepId).toBe('step-specific');
  });

  it('should handle empty opinions', async () => {
    mock.onGet(`${BASE_URL}/workflow/print/opinions`).reply(200, []);

    const result = await fetchPrintOpinions({ instanceId: 'inst-empty' });
    expect(result.data).toHaveLength(0);
  });
});

describe('fetchPrintAttachments - 获取打印附件列表', () => {
  it('should return attachment list', async () => {
    const mockData = [
      {
        fileId: 'file-001',
        fileName: '请假证明.pdf',
        fileUrl: '/uploads/leave/proof.pdf',
        fileSize: 2048576,
        fileType: 'pdf',
        uploadUser: '张三',
        uploadTime: '2024-01-15 10:05:00',
        downloadCount: 0,
      },
      {
        fileId: 'file-002',
        fileName: '机票行程单.jpg',
        fileUrl: '/uploads/leave/ticket.jpg',
        fileSize: 512000,
        fileType: 'jpg',
        uploadUser: '张三',
        uploadTime: '2024-01-15 10:06:00',
        downloadCount: 1,
      },
    ];
    mock.onGet(`${BASE_URL}/workflow/print/attachments`).reply(200, mockData);

    const result = await fetchPrintAttachments({ instanceId: 'inst-001' });
    expect(result.data).toHaveLength(2);
    expect(result.data[0].fileName).toBe('请假证明.pdf');
    expect(result.data[0].fileSize).toBe(2048576);
  });

  it('should pass instanceId and stepId parameters', async () => {
    mock.onGet(`${BASE_URL}/workflow/print/attachments`).reply(200, []);

    await fetchPrintAttachments({ instanceId: 'inst-002', stepId: 'step-2' });
    expect(mock.history.get[0].params.instanceId).toBe('inst-002');
    expect(mock.history.get[0].params.stepId).toBe('step-2');
  });

  it('should handle various file types', async () => {
    const mockData = [
      { fileId: '1', fileName: 'doc.docx', fileType: 'docx' },
      { fileId: '2', fileName: 'xls.xlsx', fileType: 'xlsx' },
      { fileId: '3', fileName: 'img.png', fileType: 'png' },
    ];
    mock.onGet(`${BASE_URL}/workflow/print/attachments`).reply(200, mockData);

    const result = await fetchPrintAttachments({ instanceId: 'inst-types' });
    expect(result.data).toHaveLength(3);
    expect(result.data.map((f) => f.fileType)).toContain('png');
  });
});

describe('exportPrintPdf - 导出打印数据为PDF', () => {
  it('should export PDF successfully', async () => {
    const blobData = new Blob(['PDF content'], { type: 'application/pdf' });
    mock.onPost(`${BASE_URL}/workflow/print/export-pdf`).reply(200, blobData);

    const result = await exportPrintPdf({ instanceId: 'inst-001' });
    expect(result).toBeDefined();
  });

  it('should send POST request with export options', async () => {
    const blobData = new Blob([''], { type: 'application/pdf' });
    mock.onPost(`${BASE_URL}/workflow/print/export-pdf`).reply(200, blobData);

    await exportPrintPdf({
      instanceId: 'inst-002',
      stepId: 'step-1',
      taskId: 'task-1',
      options: {
        showTitle: true,
        showForm: true,
        showAttachment: true,
        showRelatedData: false,
        showFeedback: true,
        showHeadField: true,
        fontSize: '14px',
      },
    });

    const requestData = JSON.parse(mock.history.post[0].data);
    expect(requestData.instanceId).toBe('inst-002');
    expect(requestData.options.showTitle).toBe(true);
    expect(requestData.options.fontSize).toBe('14px');
  });

  it('should handle export with default options', async () => {
    const blobData = new Blob([''], { type: 'application/pdf' });
    mock.onPost(`${BASE_URL}/workflow/print/export-pdf`).reply(200, blobData);

    await exportPrintPdf({ instanceId: 'inst-003' });
    expect(mock.history.post[0].data).toBeDefined();
  });
});

describe('Font Size Options', () => {
  it('should contain 6 font size options', () => {
    expect(FONT_SIZE_OPTIONS).toHaveLength(6);
  });

  it('should have correct font size values', () => {
    const expectedSizes = ['12px', '14px', '16px', '18px', '20px', '22px'];
    expectedSizes.forEach((size) => {
      expect(FONT_SIZE_OPTIONS.some((opt) => opt.value === size)).toBe(true);
    });
  });
});

describe('Print Content Options', () => {
  it('should contain 6 print content options', () => {
    expect(PRINT_CONTENT_OPTIONS).toHaveLength(6);
  });

  it('should have correct option values and defaults', () => {
    const expectedOptions = [
      { value: 'title', defaultChecked: true },
      { value: 'form', defaultChecked: true },
      { value: 'attachment', defaultChecked: true },
      { value: 'relatedData', defaultChecked: true },
      { value: 'feedback', defaultChecked: true },
      { value: 'headField', defaultChecked: true },
    ];

    expectedOptions.forEach((expected) => {
      const option = PRINT_CONTENT_OPTIONS.find((opt) => opt.value === expected.value);
      expect(option).toBeDefined();
      expect(option!.defaultChecked).toBe(expected.defaultChecked);
    });
  });
});
