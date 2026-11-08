/**
 * 办件进度页的数据契约，对应后端 WorkflowTaskFrontendCompatController#all 返回的 TaskVO。
 *
 * 依赖：GET /workflow/task/all
 * 被依赖：src/service/api/affair-progress.ts、src/views/_business/affair-progress
 * 约束：实测响应里 status / isEnd / holdUpStatus 是字符串而非数字，类型必须保留
 *       number | string，否则「已办结」判断会在运行时静默失配。
 */
export interface AffairTask {
  taskId?: string | null;
  instId?: string | null;
  procId?: string | null;
  procKey?: string | null;
  instName?: string | null;
  processName?: string | null;
  sn?: string | null;
  businessKey?: string | null;
  businessType?: string | null;
  createTime?: string | null;
  status?: number | string | null;
  isEnd?: number | string | null;
  holdUpStatus?: number | string | null;
  stepId?: string | null;
  stepName?: string | null;
  currentStepName?: string | null;
  curstep?: string | null;
}

/** /workflow/task/all 的分页体（request 层已把 R.data 解包到这一层；实测分页字段序列化为字符串） */
export interface AffairTaskList {
  list: AffairTask[];
  total: number | string;
  pageNum: number | string;
  pageSize: number | string;
}

/** 分页取全后的结果（策略见 src/service/api/affair-paging.ts） */
export interface AffairTaskResult {
  tasks: AffairTask[];
  /** 服务端去重并集的总条数 */
  total: number;
  /** true = 因触及累计上限或空页提前结束，已加载数据不完整，页面必须如实提示 */
  truncated: boolean;
}
