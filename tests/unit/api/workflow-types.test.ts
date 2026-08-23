/**
 * 工作流类型测试
 * @description 测试 workflow/types.ts 中的类型定义
 */
import { describe, it, expect } from 'vitest';
import type {
  FlowDefinition,
  FlowDefinitionQuery,
  FlowDefinitionListResp,
  FlowCategory,
  FlowCategoryQuery,
  FlowInstance,
  FlowInstanceQuery,
  FlowTask,
  FlowTaskQuery,
  FlowTaskListResp,
  FlowTaskCount,
  FlowStep,
  StepSetting,
  FlowOpinion,
  FlowOpinionQuery,
  FlowAttachment,
  FlowProfile,
  HeadField,
  FlowFormConfig,
  FormField,
  SelectOption,
  FormTab,
  TaskActionDTO,
  StartProcessDTO,
  WithdrawDTO,
  RejectDTO,
  DelegateDTO,
  TransferDTO,
  AddSignDTO,
  RemoveSignDTO,
  UrgeDTO,
  CCCopyDTO,
  SuspendDTO,
  FlowAuthority,
  FlowAuthorityQuery,
  LedgerColumn,
  LedgerConfig,
  LedgerDataQuery,
  LedgerDataResp,
  FlowStatistics,
  CategoryStatistics,
  HistogramData,
  PieChartData,
  FlowNode,
  FlowEdge,
  TimelineItem,
  TimelineData,
  FlowStamp,
  FlowStampUsage,
  FlowStampUseReq,
  FlowStampUploadReq,
  ExternalApplyResp,
  ExternalStartDTO,
  ExternalQueryResp,
  ExternalStepInfo,
  ExternalSubmitResp,
  PageResp,
  IdReq,
  DeleteReq,
  FlowRelatedData,
  StepDefinition,
  StepDefinitionQuery,
  QuickOpinion,
  WorkNameVariable,
  WorkNameTemplate,
  WorkNameExpressionConfig,
  FlowInstLog,
  FlowInstLogQuery,
  FlowStatisticsQuery,
  DefinitionLaunchCount,
  BookmarkRecord,
  AddBookmarkDTO,
  CcTaskQuery,
  CcTaskRecord,
  OperateLogItem,
  TodoWorkCard,
  DoingWorkCard,
  ReadWorkCard,
  BarChartItem,
  PanelPieItem,
  PanelBarItem,
  PanelStatistics,
  StartProcessResp,
  FlowDefinitionDetail,
} from '@/service/api/workflow/types';

describe('FlowDefinition 类型定义', () => {
  it('应该包含流程定义必要属性', () => {
    const def: FlowDefinition = {
      id: 'def-1',
      key: 'leave-flow',
      name: '请假流程',
      version: 1,
      status: 'published',
      categoryId: 'cat-1',
      categoryName: '行政办公',
    };
    expect(def.key).toBe('leave-flow');
    expect(def.status).toBe('published');
  });

  it('应该支持完整属性', () => {
    const def: FlowDefinition = {
      id: 'def-2',
      key: 'expense-flow',
      name: '报销流程',
      version: 2,
      status: 'published',
      categoryId: 'cat-2',
      categoryName: '财务',
      description: '费用报销审批',
      deptId: 'dept-1',
      deptName: '财务部',
      creatorId: 'user-1',
      creatorName: '管理员',
      createTime: '2024-01-01 00:00:00',
      updateTime: '2024-06-01 00:00:00',
      externalUse: true,
      isDeleted: false,
      icon: 'icon-leave',
      color: '#1890ff',
      defaultUrgency: 'general',
      collection: false,
      formId: 'form-1',
      frmVer: 'v1.0',
    };
    expect(def.version).toBe(2);
    expect(def.externalUse).toBe(true);
    expect(def.collection).toBe(false);
  });
});

describe('FlowInstance 类型定义', () => {
  it('应该包含实例必要属性', () => {
    const inst: FlowInstance = {
      id: 'inst-1',
      definitionId: 'def-1',
      title: '张三的请假申请',
      status: 'running',
      urgency: 'general',
      starterId: 'user-1',
    };
    expect(inst.id).toBe('inst-1');
    expect(inst.status).toBe('running');
  });

  it('应该支持完整属性', () => {
    const inst: FlowInstance = {
      id: 'inst-2',
      definitionId: 'def-1',
      definitionKey: 'leave-flow',
      definitionName: '请假流程',
      title: '李四的请假',
      businessKey: 'LEAVE-2024-001',
      status: 'completed',
      urgency: 'urgent',
      starterId: 'user-2',
      starterName: '李四',
      deptId: 'dept-1',
      deptName: '研发部',
      startTime: '2024-01-01 09:00:00',
      endTime: '2024-01-01 18:00:00',
      currentStepId: 'step-end',
      currentStepName: '结束',
      currentHandlerId: null,
      currentHandlerName: null,
      formId: 'form-1',
      formVersion: 'v1.0',
      withdrawable: false,
      withdrawn: false,
      suspended: false,
      deleted: false,
    };
    expect(inst.businessKey).toBe('LEAVE-2024-001');
    expect(inst.urgency).toBe('urgent');
    expect(inst.withdrawable).toBe(false);
  });
});

describe('FlowTask 类型定义', () => {
  it('应该包含任务必要属性', () => {
    const task: FlowTask = {
      id: 'task-1',
      instanceId: 'inst-1',
      definitionId: 'def-1',
      title: '待审批任务',
      stepId: 'step-1',
      stepName: '部门经理审批',
      status: 'pending',
      urgency: 'general',
      assigneeId: 'user-2',
      assigneeName: '经理',
    };
    expect(task.id).toBe('task-1');
    expect(task.status).toBe('pending');
  });

  it('应该支持完整属性', () => {
    const task: FlowTask = {
      id: 'task-2',
      instanceId: 'inst-1',
      definitionId: 'def-1',
      definitionKey: 'leave-flow',
      definitionName: '请假流程',
      title: '审批任务',
      businessKey: 'LEAVE-2024-001',
      stepId: 'step-1',
      stepName: '部门经理审批',
      status: 'pending',
      type: 'todo',
      urgency: 'urgent',
      assigneeId: 'user-2',
      assigneeName: '王经理',
      candidateUserIds: ['user-2', 'user-3'],
      candidateUserNames: ['王经理', '张总'],
      createTime: '2024-01-01 09:00:00',
      claimTime: '2024-01-01 10:00:00',
      completeTime: null,
      dueDate: '2024-01-03 18:00:00',
      overdue: false,
      opinion: '同意',
      approvalResult: 'pass',
      formId: 'form-1',
      formVersion: 'v1.0',
      withdrawable: true,
      urgeable: true,
      delegatable: true,
      rejectable: true,
      signable: true,
    };
    expect(task.urgency).toBe('urgent');
    expect(task.overdue).toBe(false);
    expect(task.delegatable).toBe(true);
  });
});

describe('FlowAttachment 类型定义', () => {
  it('应该包含附件属性', () => {
    const att: FlowAttachment = {
      id: 'att-1',
      instanceId: 'inst-1',
      stepId: 'step-1',
      fileName: '请假证明.pdf',
      fileUrl: '/files/proof.pdf',
      fileSize: 1024000,
      fileType: 'pdf',
      uploadUserId: 'user-1',
      uploadUserName: '张三',
      createTime: '2024-01-01 09:00:00',
    };
    expect(att.fileName).toBe('请假证明.pdf');
    expect(att.fileSize).toBe(1024000);
  });
});

describe('TaskActionDTO 类型定义', () => {
  it('应该包含操作必要属性', () => {
    const dto: TaskActionDTO = {
      taskId: 'task-1',
      opinion: '同意，同意报销',
      approvalResult: 'pass',
      nextStepId: 'step-2',
      targetUserId: 'user-3',
      variables: { amount: 1000 },
      formData: { approved: true },
    };
    expect(dto.taskId).toBe('task-1');
    expect(dto.approvalResult).toBe('pass');
  });
});

describe('StartProcessDTO 类型定义', () => {
  it('应该包含启动必要属性', () => {
    const dto: StartProcessDTO = {
      definitionId: 'def-1',
      title: '新的请假申请',
      urgency: 'general',
      formData: { leaveType: '年假', days: 3 },
      variables: { urgency: 'normal' },
      firstAssigneeId: 'user-2',
    };
    expect(dto.definitionId).toBe('def-1');
    expect(dto.title).toBe('新的请假申请');
  });
});

describe('FlowOpinion 类型定义', () => {
  it('应该包含意见属性', () => {
    const op: FlowOpinion = {
      id: 'op-1',
      instanceId: 'inst-1',
      stepId: 'step-1',
      stepName: '部门审批',
      userId: 'user-2',
      userName: '王经理',
      userAvatar: 'https://avatar.jpg',
      content: '同意申请',
      type: 'agree',
      result: 'pass',
      score: 5,
      createTime: '2024-01-01 10:00:00',
    };
    expect(op.type).toBe('agree');
    expect(op.result).toBe('pass');
  });
});

describe('FlowProfile 类型定义', () => {
  it('应该包含流程概况', () => {
    const profile: FlowProfile = {
      instanceId: 'inst-1',
      definitionId: 'def-1',
      definitionName: '请假流程',
      categoryName: '行政办公',
      title: '张三的请假',
      businessKey: 'LEAVE-001',
      urgency: 'general',
      starterId: 'user-1',
      starterName: '张三',
      starterAvatar: 'https://avatar.jpg',
      deptName: '研发部',
      startTime: '2024-01-01 09:00:00',
      status: 'running',
      suspendable: false,
      overdue: false,
      withdrawable: true,
      steps: [],
      formConfig: {
        formId: 'form-1',
        formName: '请假单',
        formType: 'custom',
      },
      pcStepShowStyle: 1,
      pcStepShowPosition: 'right',
    };
    expect(profile.status).toBe('running');
    expect(profile.withdrawable).toBe(true);
  });
});

describe('FlowAuthority 类型定义', () => {
  it('应该包含权限属性', () => {
    const auth: FlowAuthority = {
      id: 'auth-1',
      definitionId: 'def-1',
      type: 'start',
      authType: 'user',
      authId: 'user-1',
      authName: '张三',
      authValue: 'user-1',
      createTime: '2024-01-01',
    };
    expect(auth.type).toBe('start');
    expect(auth.authType).toBe('user');
  });
});

describe('LedgerConfig 类型定义', () => {
  it('应该包含台账配置', () => {
    const config: LedgerConfig = {
      id: 'ledger-1',
      definitionId: 'def-1',
      definitionName: '请假流程',
      name: '请假台账',
      url: '/ledger/leave',
      columns: [
        { id: 'col-1', name: '申请人', field: 'starterName', type: 'user' },
        { id: 'col-2', name: '请假天数', field: 'days', type: 'number' },
      ],
      createTime: '2024-01-01',
    };
    expect(config.columns).toHaveLength(2);
    expect(config.columns[0].type).toBe('user');
  });
});

describe('FlowStatistics 类型定义', () => {
  it('应该包含统计属性', () => {
    const stats: FlowStatistics = {
      todoCount: 10,
      doneCount: 50,
      startCount: 100,
      completedCount: 80,
      onTimeRate: 0.95,
    };
    expect(stats.todoCount).toBe(10);
    expect(stats.onTimeRate).toBe(0.95);
  });
});

describe('FlowNode 和 FlowEdge 类型定义', () => {
  it('应该包含流程图节点', () => {
    const node: FlowNode = {
      id: 'node-1',
      name: '开始',
      type: 'start',
      left: 100,
      top: 50,
      width: 40,
      height: 40,
    };
    expect(node.type).toBe('start');
    expect(node.left).toBe(100);
  });

  it('应该包含流程图连线', () => {
    const edge: FlowEdge = {
      id: 'edge-1',
      source: 'node-1',
      target: 'node-2',
      label: '通过',
      type: 'normal',
    };
    expect(edge.source).toBe('node-1');
    expect(edge.target).toBe('node-2');
  });
});

describe('TimelineItem 类型定义', () => {
  it('应该包含时间线项', () => {
    const item: TimelineItem = {
      id: 'tl-1',
      instanceId: 'inst-1',
      stepId: 'step-1',
      stepName: '部门审批',
      type: 'approve',
      status: 'completed',
      operatorId: 'user-2',
      operatorName: '王经理',
      operatorAvatar: 'https://avatar.jpg',
      assigneeId: 'user-2',
      assigneeName: '王经理',
      operateTime: '2024-01-01 10:00:00',
      opinion: '同意',
      result: 'pass',
      overdue: false,
    };
    expect(item.type).toBe('approve');
    expect(item.status).toBe('completed');
  });
});

describe('FlowStamp 类型定义', () => {
  it('应该包含印章信息', () => {
    const stamp: FlowStamp = {
      id: 'stamp-1',
      name: '公司公章',
      type: 'official',
      url: 'https://stamp.png',
      status: 'active',
      userId: 'user-1',
      userName: '管理员',
      deptId: 'dept-1',
      deptName: '行政部',
      validFrom: '2024-01-01',
      validTo: '2024-12-31',
      isDefault: true,
      createTime: '2024-01-01',
    };
    expect(stamp.type).toBe('official');
    expect(stamp.status).toBe('active');
  });
});

describe('ExternalQueryResp 类型定义', () => {
  it('应该包含外部查询响应', () => {
    const resp: ExternalQueryResp = {
      instanceId: 'inst-ext-1',
      definitionId: 'def-1',
      processName: '请假流程',
      title: '外部请假申请',
      businessKey: 'EXT-LEAVE-001',
      sn: 'SN20240101001',
      status: 'running',
      starterId: 'user-ext',
      starterName: '外部用户',
      deptId: 'dept-1',
      deptName: '外部部门',
      startTime: '2024-01-01 09:00:00',
      currentStepId: 'step-1',
      currentStepName: '审批中',
      completedSteps: 1,
      totalSteps: 3,
      formId: 'form-1',
      formVersion: 'v1.0',
      token: 'temp-token-123',
    };
    expect(resp.status).toBe('running');
    expect(resp.completedSteps).toBe(1);
    expect(resp.totalSteps).toBe(3);
  });
});

describe('CcTaskRecord 类型定义', () => {
  it('应该包含抄送记录', () => {
    const record: CcTaskRecord = {
      id: 'cc-1',
      instId: 'inst-1',
      procId: 'def-1',
      name: '请假申请',
      sn: 'LEAVE-001',
      userName: '张三',
      urgency: 'general',
      status: 'pending',
      ccTime: '2024-01-01 09:00:00',
      curhandler: '王经理',
      curstep: '部门审批',
      isru: false,
    };
    expect(record.name).toBe('请假申请');
    expect(record.isru).toBe(false);
  });
});

describe('PanelStatistics 类型定义', () => {
  it('应该包含面板统计', () => {
    const stats: PanelStatistics = {
      todoWork: {
        current: 10,
        monthAdd: 5,
        normal: 8,
        earlyWarning: 1,
        timeout: 1,
        progress: 5,
        done: 50,
        barData: [],
      },
      doingWork: {
        doing: 5,
        completed: 50,
        completionRate: 0.9,
        progress: 3,
        done: 50,
      },
      readWork: {
        current: 3,
        monthAdd: 1,
        progress: 1,
        done: 20,
        barData: [],
      },
      doneWork: {
        current: 50,
        monthDone: 10,
      },
    };
    expect(stats.todoWork.current).toBe(10);
    expect(stats.doingWork.completionRate).toBe(0.9);
  });
});

describe('StartProcessResp 类型定义', () => {
  it('应该包含启动响应', () => {
    const resp: StartProcessResp = {
      instId: 'inst-new-1',
      name: '请假申请',
      sn: 'LEAVE-2024-001',
      starter: 'user-1',
      starterName: '张三',
      procId: 'def-1',
      procKey: 'leave-flow',
      procName: '请假流程',
      status: 0,
      holdUpStatus: 0,
      timeOutStatus: 0,
      urgency: 'general',
      businessKey: 'LEAVE-2024-001',
      businessType: 'leave',
      startTime: '2024-01-01 09:00:00',
      createTime: '2024-01-01 09:00:00',
    };
    expect(resp.instId).toBe('inst-new-1');
    expect(resp.status).toBe(0);
  });
});
