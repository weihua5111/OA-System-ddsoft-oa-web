export interface ContractData {
  name: string;
  type: string;
  amount?: number;
  partyA?: string;
  partyB?: string;
  startDate?: string;
  endDate?: string;
  remark?: string;
}

export interface WorkflowData {
  name: string;
  category?: string;
  priority?: string;
  description?: string;
}

let idCounter = 0;

export function generateUniqueId(): string {
  return `test_${Date.now()}_${++idCounter}`;
}

export function generateTestUsername(): string {
  return `test_user_${generateUniqueId()}`;
}

export function generateTestEmail(): string {
  return `test_${generateUniqueId()}@example.com`;
}

export function generateContractName(): string {
  return `测试合同_${generateUniqueId()}`;
}

export function generateWorkflowName(): string {
  return `测试流程_${generateUniqueId()}`;
}

export function generateContractData(overrides?: Partial<ContractData>): ContractData {
  const uniqueId = generateUniqueId();
  return {
    name: `合同_${uniqueId}`,
    type: '采购合同',
    amount: Math.floor(Math.random() * 100000) + 10000,
    partyA: `甲方公司_${uniqueId}`,
    partyB: `乙方公司_${uniqueId}`,
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    remark: `自动化测试生成的合同数据_${uniqueId}`,
    ...overrides
  };
}

export function generateWorkflowData(overrides?: Partial<WorkflowData>): WorkflowData {
  const uniqueId = generateUniqueId();
  return {
    name: `流程_${uniqueId}`,
    category: '审批流程',
    priority: '普通',
    description: `自动化测试生成的流程数据_${uniqueId}`,
    ...overrides
  };
}

export function generateRandomNumber(min = 1, max = 100): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function generateRandomText(length = 10): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function generateDateRange(): { start: string; end: string } {
  const start = new Date();
  const end = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return {
    start: start.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0]
  };
}

export function generateNoticeData(overrides?: Partial<NoticeData>): NoticeData {
  const uniqueId = generateUniqueId();
  return {
    title: `公告_${uniqueId}`,
    content: `自动化测试生成的公告内容_${uniqueId}`,
    type: '普通',
    level: 'info',
    ...overrides
  };
}

export function generateTaskData(overrides?: Partial<TaskData>): TaskData {
  const uniqueId = generateUniqueId();
  return {
    name: `任务_${uniqueId}`,
    description: `自动化测试生成的任务描述_${uniqueId}`,
    priority: '普通',
    status: 'pending',
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    ...overrides
  };
}

export interface NoticeData {
  title: string;
  content: string;
  type: string;
  level: string;
}

export interface TaskData {
  name: string;
  description: string;
  priority: string;
  status: string;
  dueDate: string;
}
