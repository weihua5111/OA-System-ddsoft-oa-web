/**
 * 全局搜索类型定义
 * FlowEngine 工具与配置模块
 * 生成时间: 2026-04-02
 * 更新时间: 2026-08-27 - 扩展全系统搜索
 */

/**
 * 搜索类型枚举
 */
export const SEARCH_TYPE = {
  ALL: 'all',
  WORKFLOW: 'workflow',
  DOCUMENT: 'document',
  TASK: 'task',
  MEETING: 'meeting',
  PROJECT: 'project',
  OBJECTIVE: 'objective',
  SCHEDULE: 'schedule',
  FILE: 'file',
  USER: 'user',
  FORM: 'form',
  NOTE: 'note',
  CONTRACT: 'contract',
  NOTICE: 'notice',
  COMMUNITY: 'community'
} as const;

export const SEARCH_TYPE_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'workflow', label: '流程' },
  { value: 'document', label: '文档' },
  { value: 'task', label: '任务' },
  { value: 'meeting', label: '会议' },
  { value: 'project', label: '项目' },
  { value: 'objective', label: '目标' },
  { value: 'schedule', label: '日程' },
  { value: 'file', label: '文件' },
  { value: 'user', label: '用户' },
  { value: 'form', label: '表单' },
  { value: 'note', label: '笔记' },
  { value: 'contract', label: '合同' },
  { value: 'notice', label: '公告' },
  { value: 'community', label: '社区' }
] as const;

/**
 * 搜索参数
 */
export interface SearchParams {
  keyword: string;
  searchType?: string;
  userId?: string;
  pageNum?: number;
  pageSize?: number;
}

/** 结果项来源表标识，同一分组内混有多张业务表，跳转入口需按来源区分 */
export interface SearchItemSource {
  source?: string;
}

export interface WorkflowSearchItem extends SearchItemSource {
  procId: string;
  procName: string;
  procKey: string;
  procCategory: string;
  status: string;
  createTime: string;
  updateTime: string;
  bizId?: string;
}

export interface DocumentSearchItem extends SearchItemSource {
  id: number;
  title: string;
  content: string;
  docType: string;
  createBy: string;
  createTime: string;
  viewCount: number;
}

export interface TaskSearchItem extends SearchItemSource {
  id: number;
  taskNo: string;
  title: string;
  description: string;
  taskType: string;
  status: string;
  priority: string;
  creator: string;
  createTime: string;
}

export interface MeetingSearchItem extends SearchItemSource {
  id: number;
  meetingNo: string;
  meetingTitle: string;
  content: string;
  meetingType: string;
  hostName: string;
  status: string;
  startTime: string;
  createTime: string;
}

export interface ProjectSearchItem extends SearchItemSource {
  /** 设计项目主键是字符串，与其余项目的数值主键共用字段 */
  id: string | number;
  projectNo: string;
  projectName: string;
  description: string;
  projectType: string;
  status: string;
  managerId: string;
  progress: number;
  createTime: string;
}

export interface FileSearchItem extends SearchItemSource {
  id: number;
  fileName: string;
  filePath: string;
  fileType: string;
  fileSuffix: string;
  fileSize: number;
  description: string;
  createBy: string;
  createTime: string;
}

export interface UserSearchItem {
  userId: number;
  userName: string;
  nickName: string;
  email: string;
  phonenumber: string;
  deptId: string;
  status: string;
}

export interface FormSearchItem {
  id: number;
  formId: string;
  formName: string;
  description: string;
  category: string;
  marketStatus: string;
  createBy: string;
  createTime: string;
}

export interface NoteSearchItem {
  id: number;
  title: string;
  content: string;
  summary: string;
  category: string;
  createBy: string;
  createTime: string;
}

export interface ContractSearchItem extends SearchItemSource {
  id: number;
  contractNo: string;
  contractName: string;
  contractType: string;
  partyA: string;
  partyB: string;
  status: string;
  createTime: string;
}

export interface NoticeSearchItem {
  id: number;
  title: string;
  content: string;
  noticeType: string;
  status: string;
  createBy: string;
  createTime: string;
}

export interface CommunitySearchItem {
  id: number;
  title: string;
  content: string;
  module: string;
  userName: string;
  viewCount: number;
  createTime: string;
}

export interface ObjectiveSearchItem extends SearchItemSource {
  id: number;
  title: string;
  objectiveNo: string;
  objectiveType: string;
  status: string;
  progress: number;
  ownerName: string;
  createTime: string;
  /** 签到类记录指向所属目标，其余指向自身 */
  bizId?: number;
}

export interface ScheduleSearchItem extends SearchItemSource {
  id: number;
  title: string;
  scheduleType: string;
  startTime: string;
  endTime: string;
  location: string;
  createTime: string;
}

export interface OtherSearchItem {
  module: string;
  title: string;
  summary: string;
  url: string;
}

/**
 * 搜索结果
 */
export interface SearchResult {
  keyword: string;
  searchType: string;
  totalCount: number;
  /** 各分组真实命中总数，key 与分组字段名一致（workflows/documents/...），用于判断分组是否还有更多 */
  categoryTotals?: Record<string, number>;
  workflows: WorkflowSearchItem[];
  documents: DocumentSearchItem[];
  tasks: TaskSearchItem[];
  meetings: MeetingSearchItem[];
  projects: ProjectSearchItem[];
  files: FileSearchItem[];
  users: UserSearchItem[];
  forms: FormSearchItem[];
  notes: NoteSearchItem[];
  contracts: ContractSearchItem[];
  notices: NoticeSearchItem[];
  communities: CommunitySearchItem[];
  objectives: ObjectiveSearchItem[];
  schedules: ScheduleSearchItem[];
  others: OtherSearchItem[];
  costTime: number;
}

export interface SearchHistory {
  id: number;
  userId: string;
  keyword: string;
  searchType: string;
  sourceModule: string;
  resultCount: number;
  clickCount: number;
  createTime: string;
}

export interface SearchFavorite {
  id: number;
  userId: string;
  keyword: string;
  name: string;
  searchType: string;
  filterParams: string;
  remark: string;
  sortOrder: number;
  createTime: string;
  updateTime: string;
}

export interface FavoriteParams {
  userId: string;
  keyword: string;
  name?: string;
  searchType?: string;
  remark?: string;
}
