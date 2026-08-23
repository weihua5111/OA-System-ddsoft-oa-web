/**
 * 流程模块 Mock 数据
 * 用于开发测试
 */

import type {
  ProcessCategory,
  ProcessDefinition,
  ProcessListNum,
  FlowReportStatistics,
  FlowReportTrend,
  FlowCategoryData,
  FlowDeptData
} from '@/types/api/processStart';

/** Mock 流程分类树 */
export const mockCategoryTree: ProcessCategory[] = [
  {
    id: '1',
    title: '行政办公',
    instNum: 15,
    children: [
      { id: '1-1', title: '请假申请', instNum: 5 },
      { id: '1-2', title: '出差申请', instNum: 3 },
      { id: '1-3', title: '用章申请', instNum: 7 }
    ]
  },
  {
    id: '2',
    title: '人事管理',
    instNum: 20,
    children: [
      { id: '2-1', title: '入职流程', instNum: 8 },
      { id: '2-2', title: '离职流程', instNum: 4 },
      { id: '2-3', title: '转正流程', instNum: 3 },
      { id: '2-4', title: '调岗流程', instNum: 5 }
    ]
  },
  {
    id: '3',
    title: '财务报销',
    instNum: 35,
    children: [
      { id: '3-1', title: '差旅报销', instNum: 12 },
      { id: '3-2', title: '日常报销', instNum: 15 },
      { id: '3-3', title: '采购申请', instNum: 8 }
    ]
  },
  {
    id: '4',
    title: '项目管理',
    instNum: 18,
    children: [
      { id: '4-1', title: '项目立项', instNum: 6 },
      { id: '4-2', title: '项目验收', instNum: 4 },
      { id: '4-3', title: '需求变更', instNum: 8 }
    ]
  },
  {
    id: '5',
    title: '合同管理',
    instNum: 12,
    children: [
      { id: '5-1', title: '合同审批', instNum: 8 },
      { id: '5-2', title: '合同变更', instNum: 4 }
    ]
  }
];

/** Mock 流程列表数据 */
export const mockProcessList: ProcessDefinition[] = [
  {
    id: 'proc-001',
    name: '请假申请流程',
    version: 3,
    categoryId: '1-1',
    categoryName: '请假申请',
    deptName: '行政部',
    description: '员工请假申请，包含年假、病假、事假等类型的审批流程',
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '快速发起',
    collection: false,
    formid: 'form-001',
    stepid: 'step-001'
  },
  {
    id: 'proc-002',
    name: '出差申请流程',
    version: 2,
    categoryId: '1-2',
    categoryName: '出差申请',
    deptName: '行政部',
    description: '员工出差申请，包含差旅费用预算审批',
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 0,
    collection: true,
    formid: 'form-002',
    stepid: 'step-002'
  },
  {
    id: 'proc-003',
    name: '入职办理流程',
    version: 1,
    categoryId: '2-1',
    categoryName: '入职流程',
    deptName: '人力资源部',
    description: '新员工入职手续办理流程',
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '引导办理',
    collection: false,
    formid: 'form-003',
    stepid: 'step-003'
  },
  {
    id: 'proc-004',
    name: '离职申请流程',
    version: 2,
    categoryId: '2-2',
    categoryName: '离职流程',
    deptName: '人力资源部',
    description: '员工离职申请及工作交接流程',
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '快速发起',
    collection: false,
    formid: 'form-004',
    stepid: 'step-004'
  },
  {
    id: 'proc-005',
    name: '差旅报销流程',
    version: 4,
    categoryId: '3-1',
    categoryName: '差旅报销',
    deptName: '财务部',
    description: '员工差旅费用报销审批流程',
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '快速报销',
    collection: true,
    formid: 'form-005',
    stepid: 'step-005'
  },
  {
    id: 'proc-006',
    name: '日常报销流程',
    version: 2,
    categoryId: '3-2',
    categoryName: '日常报销',
    deptName: '财务部',
    description: '日常办公费用报销审批流程',
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 0,
    collection: false,
    formid: 'form-006',
    stepid: 'step-006'
  },
  {
    id: 'proc-007',
    name: '项目立项流程',
    version: 1,
    categoryId: '4-1',
    categoryName: '项目立项',
    deptName: '项目管理部',
    description: '新项目立项申请及评审流程',
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '快速立项',
    collection: false,
    formid: 'form-007',
    stepid: 'step-007'
  },
  {
    id: 'proc-008',
    name: '合同审批流程',
    version: 3,
    categoryId: '5-1',
    categoryName: '合同审批',
    deptName: '法务部',
    description: '各类合同审批流程',
    traditionCreateStatus: 1,
    traditionCreateValue: '发起',
    bootCreateStatus: 1,
    bootCreateValue: '发起审批',
    collection: false,
    formid: 'form-008',
    stepid: 'step-008'
  }
];

/** Mock 流程列表统计数据 */
export const mockProcessListNum: ProcessListNum = {
  recent: 8,
  all: 156,
  favorite: 12
};

/** Mock 流程统计概览 */
export const mockFlowReportStatistics: FlowReportStatistics = {
  totalCount: 1256,
  pendingCount: 89,
  processingCount: 234,
  completedCount: 933,
  averageDuration: 48,
  completionRate: 74.3
};

/** Mock 流程趋势数据 */
export const mockFlowReportTrend: FlowReportTrend[] = [
  { date: '2026-04-01', startCount: 45, completeCount: 38, pendingCount: 7 },
  { date: '2026-04-05', startCount: 52, completeCount: 45, pendingCount: 7 },
  { date: '2026-04-10', startCount: 48, completeCount: 42, pendingCount: 6 },
  { date: '2026-04-15', startCount: 61, completeCount: 55, pendingCount: 6 },
  { date: '2026-04-20', startCount: 58, completeCount: 50, pendingCount: 8 },
  { date: '2026-04-25', startCount: 67, completeCount: 58, pendingCount: 9 },
  { date: '2026-04-28', startCount: 42, completeCount: 35, pendingCount: 7 }
];

/** Mock 流程分类统计 */
export const mockFlowCategoryData: FlowCategoryData[] = [
  { categoryId: '3', categoryName: '财务报销', count: 356, startCount: 356, completeCount: 298, completeRate: 83.7 },
  { categoryId: '4', categoryName: '项目管理', count: 289, startCount: 289, completeCount: 245, completeRate: 84.8 },
  { categoryId: '2', categoryName: '人事管理', count: 234, startCount: 234, completeCount: 198, completeRate: 84.6 },
  { categoryId: '1', categoryName: '行政办公', count: 198, startCount: 198, completeCount: 175, completeRate: 88.4 },
  { categoryId: '5', categoryName: '合同管理', count: 179, startCount: 179, completeCount: 152, completeRate: 84.9 }
];

/** Mock 流程部门统计 */
export const mockFlowDeptData: FlowDeptData[] = [
  { deptId: 'dept-001', deptName: '销售部', count: 456, avgDuration: 24 },
  { deptId: 'dept-002', deptName: '技术部', count: 389, avgDuration: 36 },
  { deptId: 'dept-003', deptName: '财务部', count: 267, avgDuration: 48 },
  { deptId: 'dept-004', deptName: '人力资源部', count: 189, avgDuration: 18 },
  { deptId: 'dept-005', deptName: '行政部', count: 145, avgDuration: 12 }
];

/**
 * Mock API 延迟函数
 */
function delay(ms: number = 300): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Mock 获取流程分类树
 */
export async function mockFetchCategoryTree(): Promise<ProcessCategory[]> {
  await delay();
  return mockCategoryTree;
}

/**
 * Mock 获取流程列表
 */
export async function mockFetchProcessList(params?: {
  kind?: 'recent' | 'query' | 'favorite';
  cateId?: string;
  name?: string;
}): Promise<ProcessDefinition[]> {
  await delay();
  
  let result = [...mockProcessList];
  
  if (params?.kind === 'favorite') {
    result = result.filter(item => item.collection);
  }
  
  if (params?.cateId) {
    result = result.filter(item => item.categoryId === params.cateId);
  }
  
  if (params?.name) {
    result = result.filter(item => 
      item.name.toLowerCase().includes(params.name!.toLowerCase())
    );
  }
  
  return result;
}

/**
 * Mock 获取流程列表统计
 */
export async function mockGetProcessListNum(): Promise<ProcessListNum> {
  await delay(100);
  return mockProcessListNum;
}

/**
 * Mock 获取流程统计概览
 */
export async function mockFetchFlowStatistics(): Promise<FlowReportStatistics> {
  await delay();
  return mockFlowReportStatistics;
}

/**
 * Mock 获取流程趋势
 */
export async function mockFetchFlowTrend(): Promise<FlowReportTrend[]> {
  await delay();
  return mockFlowReportTrend;
}

/**
 * Mock 获取流程分类统计
 */
export async function mockFetchFlowByCategory(): Promise<FlowCategoryData[]> {
  await delay();
  return mockFlowCategoryData;
}

/**
 * Mock 获取流程部门统计
 */
export async function mockFetchFlowByDept(): Promise<FlowDeptData[]> {
  await delay();
  return mockFlowDeptData;
}
