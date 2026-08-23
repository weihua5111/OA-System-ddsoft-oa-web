/**
 * 项目管理模块类型定义
 * ProjectManagement 模块
 * 
 * 定义项目管理相关的接口类型
 */
import type { UserInfo } from '@/types';

/** ========== 项目管理相关类型 ========== */

/**
 * 项目状态枚举
 */
export type ProjectStatus = '0' | '1' | '2' | '3' | '4';

/**
 * 项目状态映射
 */
export const PROJECT_STATUS_MAP: Record<ProjectStatus, { label: string; color: string; bgColor: string }> = {
  '0': { label: '未开始', color: '#909399', bgColor: '#f4f4f5' },
  '1': { label: '进行中', color: '#0088fe', bgColor: '#e6f7ff' },
  '2': { label: '已超时', color: '#f56c6c', bgColor: '#fef0f0' },
  '3': { label: '已完成', color: '#67c23a', bgColor: '#f0f9eb' },
  '4': { label: '已暂停', color: '#e6a23c', bgColor: '#fdf6ec' }
};

/**
 * 紧急程度枚举
 */
export type EmergencyLevel = '1' | '2' | '3';

/**
 * 紧急程度映射
 */
export const EMERGENCY_LEVEL_MAP: Record<EmergencyLevel, { label: string; color: string }> = {
  '1': { label: '一般', color: '#909399' },
  '2': { label: '紧急', color: '#e6a23c' },
  '3': { label: '紧急重要', color: '#f56c6c' }
};

/**
 * 项目成员类型
 */
export type ProjectMemberType = '2' | '3' | '5' | '10' | '11';

/**
 * 项目成员类型映射
 */
export const PROJECT_MEMBER_TYPE_MAP: Record<ProjectMemberType, { label: string; icon: string }> = {
  '2': { label: '负责人', icon: 'person' },
  '3': { label: '项目成员', icon: 'people' },
  '5': { label: '监控人', icon: 'eye' },
  '10': { label: '抄送人', icon: 'copy' },
  '11': { label: '新建人', icon: 'add' }
};

/**
 * 项目成员信息
 */
export interface ProjectMember {
  /** 用户ID */
  userId: number | string;
  /** 用户名 */
  userName?: string;
  /** 用户头像 */
  userImage?: string;
  /** 成员类型 */
  type: ProjectMemberType;
  /** 用户信息 */
  user?: UserInfo;
}

/**
 * 项目成员分类
 */
export interface ProjectMemberCategory {
  /** 负责人列表 */
  directors: ProjectMember[];
  /** 监控人列表 */
  monitors: ProjectMember[];
  /** 抄送人列表 */
  copyUsers: ProjectMember[];
  /** 成员列表 */
  members: ProjectMember[];
  /** 新建人列表 */
  creators: ProjectMember[];
}

/**
 * 项目附件
 */
export interface ProjectFile {
  /** 文件ID */
  id?: string;
  /** 文件名 */
  fileName?: string;
  /** 文件路径 */
  filePath?: string;
  /** 文件URL */
  url?: string;
  /** 上传状态 */
  status?: 'done' | 'uploading' | 'error';
}

/**
 * 项目目标
 */
export interface ProjectTarget {
  /** 目标ID */
  id?: string;
  /** 项目ID */
  projectId?: string;
  /** 目标内容 */
  target?: string;
  /** 阶段ID */
  stageId?: string;
  /** 阶段名称 */
  stageName?: string;
  /** 子目标列表 */
  oaProjectTargetResultList?: ProjectTargetResult[];
  /** 完成状态 */
  status?: number;
  /** 附件 */
  fileName?: string;
}

/**
 * 项目目标结果
 */
export interface ProjectTargetResult {
  /** 结果ID */
  id?: string;
  /** 项目ID */
  projectId?: string;
  /** 配置ID */
  configId?: string;
  /** 结果内容 */
  value?: string;
  /** 完成状态 */
  status?: number;
}

/**
 * 项目里程碑
 */
export interface Milestone {
  /** 里程碑ID */
  id: string;
  /** 里程碑名称 */
  name: string;
  /** 开始时间 */
  startDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 完成进度 */
  progress?: number;
  /** 子节点 */
  children?: Milestone[];
  /** 是否展开 */
  isExpand?: boolean;
}

/**
 * 项目日志
 */
export interface ProjectLog {
  /** 日志ID */
  id: string;
  /** 创建时间 */
  createDate?: string;
  /** 用户ID */
  userId?: number;
  /** 用户名 */
  userName?: string;
  /** 日志内容 */
  memo?: string;
  /** 操作类型 */
  action?: string;
}

/**
 * 项目基本信息
 */
export interface ProjectBase {
  /** 项目ID */
  id: string;
  /** 流水号 */
  serialNo?: string;
  /** 项目名称 */
  name?: string;
  /** 项目标题 */
  title?: string;
  /** 项目描述 */
  description?: string;
  /** 项目内容 */
  comment?: string;
  /** 项目颜色 */
  color?: string;
  /** 项目类型 */
  type?: string;
  /** 紧急程度 */
  emergency?: EmergencyLevel;
  /** 优先级 */
  priority?: number;
  /** 状态 */
  status?: ProjectStatus;
  /** 开始时间 */
  beginDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 创建时间 */
  createDate?: string;
  /** 项目进度 */
  progress?: number;
  /** 项目封面 */
  cover?: string;
  /** 标签 */
  label?: string;
  /** 备注 */
  remarks?: string;
  /** 负责人ID */
  leaderId?: number;
  /** 负责人名称 */
  leaderName?: string;
  /** 是否开启评论 */
  commentFlag?: '0' | '1';
  /** 总时长 */
  totalTime?: string;
  /** 父项目ID */
  parentId?: string;
  /** 父阶段ID */
  parentStageId?: string;
  /** 客户名称 */
  client?: string;
  /** 客户类型 */
  clientType?: string;
  /** 节点名称 */
  nodeName?: string;
}

/**
 * 项目详情（完整）
 */
export interface ProjectDetail extends ProjectBase {
  /** 成员列表 */
  oaProjectMemberList?: ProjectMember[];
  /** 附件列表 */
  dataFileList?: ProjectFile[];
  /** 目标列表 */
  oaProjectTargetList?: ProjectTarget[];
  /** 里程碑列表 */
  oaProjectMilestoneList?: Milestone[];
  /** 节点列表 */
  nodeList?: Array<{ modelId: string; name: string }>;
  /** 父项目列表 */
  parentProjectList?: ProjectBase[];
  /** 子项目列表 */
  childrenProjectList?: ProjectBase[];
}

/**
 * 项目管理主页请求参数
 */
export interface ProjectManagementQuery {
  /** 项目名称 */
  name?: string;
  /** 项目状态 */
  status?: ProjectStatus;
  /** 用户类型（参与类型） */
  userType?: ProjectMemberType;
  /** 创建人ID */
  creatByUserId?: string;
  /** 页面大小 */
  pageSize?: number;
  /** 页码 */
  pageNo?: number;
}

/**
 * 项目统计数据
 */
export interface ProjectManagementStatistics {
  /** 项目总数 */
  total?: number;
  /** 未开始 */
  notStarted?: number;
  /** 进行中 */
  ongoing?: number;
  /** 已超时 */
  timedOut?: number;
  /** 已暂停 */
  paused?: number;
  /** 已完成 */
  done?: number;
}

/**
 * 项目甘特图节点
 */
export interface GanttNode {
  /** 节点ID */
  id: string;
  /** 父节点ID */
  parentId?: string | '0';
  /** 节点名称 */
  name: string;
  /** 开始时间 */
  startDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 工时 */
  workHour?: number;
  /** 进度 */
  progress?: number;
  /** 状态 */
  status?: '0' | '1' | '2' | '3';
  /** 负责人名称 */
  managerName?: string;
  /** 层级 */
  level?: number;
  /** 是否有子节点 */
  hasChildren?: boolean;
  /** 子节点列表 */
  children?: GanttNode[];
  /** 关联任务列表 */
  oaTasks?: TaskItem[];
  /** 关联项目列表 */
  oaProject?: TaskProjectItem[];
  /** 是否展开 */
  isExpand?: boolean;
}

/**
 * 甘特图任务项
 */
export interface TaskItem {
  /** 任务ID */
  id: string;
  /** 任务标题 */
  title: string;
  /** 执行人 */
  executor?: {
    id?: number;
    name?: string;
  };
  /** 开始时间 */
  startDate?: string;
  /** 截止时间 */
  deadline?: string;
  /** 状态 */
  status?: '0' | '1' | '2' | '3';
}

/**
 * 甘特图项目项
 */
export interface TaskProjectItem {
  /** 项目ID */
  id: string;
  /** 项目名称 */
  name: string;
  /** 项目标题 */
  title?: string;
  /** 负责人 */
  client?: string;
  /** 创建时间 */
  createDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 状态 */
  status?: '0' | '1' | '2' | '3';
}

/**
 * 甘特图表格行
 */
export interface GanttTableRow {
  /** 行ID */
  id: string;
  /** 节点名称 */
  name: string;
  /** 负责人 */
  managerName?: string;
  /** 状态 */
  status?: '0' | '1' | '2' | '3';
  /** 开始时间 */
  startDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 工时 */
  workHour?: number;
  /** 关联任务 */
  oaTasks?: TaskItem[];
  /** 关联项目 */
  oaProject?: TaskProjectItem[];
  /** 子节点 */
  children?: GanttTableRow[];
  /** 是否展开 */
  isExpand?: boolean;
  /** 层级 */
  level?: number;
}

/**
 * 项目保存请求
 */
export interface ProjectSaveRequest {
  /** 项目ID（编辑时需要） */
  id?: string;
  /** 流水号 */
  serialNo?: string;
  /** 项目名称 */
  name?: string;
  /** 项目标题 */
  title?: string;
  /** 项目内容 */
  comment?: string;
  /** 项目颜色 */
  color?: string;
  /** 项目类型 */
  type?: string;
  /** 紧急程度 */
  emergency?: EmergencyLevel;
  /** 优先级 */
  priority?: number;
  /** 状态 */
  status?: ProjectStatus;
  /** 开始时间 */
  beginDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 标签 */
  label?: string;
  /** 备注 */
  remarks?: string;
  /** 负责人列表 */
  oaProjectMemberList?: ProjectMember[];
  /** 附件列表 */
  dataFileList?: ProjectFile[];
  /** 目标列表 */
  oaProjectTargetList?: ProjectTarget[];
  /** 客户名称 */
  client?: string;
  /** 客户类型 */
  clientType?: string;
  /** 父项目ID */
  parentId?: string;
  /** 父阶段ID */
  parentStageId?: string;
  /** 是否新建记录 */
  isNewRecord?: boolean;
}

/**
 * 阶段信息
 */
export interface ProjectStage {
  /** 阶段ID */
  id?: string;
  /** 阶段名称 */
  name?: string;
  /** 父阶段ID */
  parentStageId?: string;
  /** 项目ID */
  projectId?: string;
}

/**
 * 项目树形节点
 */
export interface ProjectTreeNode {
  /** 节点ID */
  id: string;
  /** 节点名称 */
  name: string;
  /** 父节点ID */
  parentId?: string | '0';
  /** 负责人名称 */
  managerName?: string;
  /** 开始时间 */
  startDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 工时 */
  workHour?: number;
  /** 状态 */
  status?: '0' | '1' | '2' | '3';
  /** 进度 */
  percentage?: number;
  /** 子节点 */
  children?: ProjectTreeNode[];
  /** 是否有子节点 */
  hasChildren?: boolean;
  /** 任务列表 */
  oaTasks?: TaskItem[];
  /** 项目列表 */
  oaProject?: TaskProjectItem[];
  /** 是否展开 */
  isExpand?: boolean;
  /** 层级 */
  level?: number;
  /** 左侧偏移 */
  bLeft?: number;
}

/**
 * 树形表格列定义
 */
export interface TreeTableColumn {
  /** 列标题 */
  title: string;
  /** 数据键名 */
  key: string;
  /** 列宽 */
  width?: number;
  /** 对齐方式 */
  align?: 'left' | 'center' | 'right';
}

/**
 * 评论项
 */
export interface CommentItem {
  /** 评论ID */
  id: string;
  /** 评论内容 */
  content: string;
  /** 创建时间 */
  createTime?: string;
  /** 创建用户 */
  createUser?: UserInfo;
  /** 点赞数 */
  likeCount?: number;
  /** 是否已点赞 */
  isLiked?: boolean;
  /** 父评论ID */
  parentId?: string;
  /** 子评论列表 */
  children?: CommentItem[];
}

/**
 * 评论提交参数
 */
export interface CommentSubmitParams {
  /** 关联项目ID */
  projectId?: string;
  /** 关联任务ID */
  taskId?: string;
  /** 评论内容 */
  content: string;
  /** 父评论ID */
  parentId?: string;
  /** 附件列表 */
  dataFileList?: ProjectFile[];
}

/**
 * 用户选择器返回结果
 */
export interface UserSelectorResult {
  /** 用户ID */
  id: number;
  /** 用户名 */
  name: string;
  /** 用户头像 */
  photo?: string;
}

/**
 * 项目编辑表单
 */
export interface ProjectFormData {
  /** 项目ID */
  id?: string;
  /** 流水号 */
  serialNo?: string;
  /** 项目标题 */
  title: string;
  /** 项目内容 */
  content?: string;
  /** 项目颜色 */
  color?: string;
  /** 项目类型 */
  type?: string[];
  /** 紧急程度 */
  emergency?: EmergencyLevel;
  /** 优先级 */
  priority?: number;
  /** 开始时间 */
  beginDate?: string;
  /** 结束时间 */
  endDate?: string;
  /** 时间范围 */
  date?: [string, string];
  /** 总时长 */
  totalTime?: string;
  /** 负责人 */
  directors?: UserSelectorResult[];
  /** 监控人 */
  monitors?: UserSelectorResult[];
  /** 抄送人 */
  copyUsers?: UserSelectorResult[];
  /** 项目成员 */
  members?: UserSelectorResult[];
  /** 标签 */
  label?: string[];
  /** 备注 */
  remarks?: string;
  /** 是否开启评论 */
  openComment?: boolean;
  /** 附件列表 */
  dataFileList?: ProjectFile[];
  /** 客户名称 */
  client?: string;
  /** 客户类型 */
  clientType?: string;
  /** 阶段ID */
  nodeId?: string;
  /** 阶段名称 */
  nodeName?: string;
  /** 封面图片 */
  cover?: string;
  /** 父阶段ID */
  parentStageId?: string;
  /** 目标列表 */
  oaProjectTargetList?: ProjectTarget[];
}

/**
 * 甘特图配置选项
 */
export interface GanttOptions {
  /** 任务映射配置 */
  taskMapping?: {
    progress?: string;
  };
  /** 最大行数 */
  maxRows?: number;
  /** 行高 */
  rowHeight?: number;
  /** 日历配置 */
  calendar?: {
    hour?: { display?: boolean };
    gap?: number;
    strokeWidth?: number;
  };
  /** 甘特图配置 */
  chart?: {
    progress?: { bar?: boolean };
    expander?: { display?: boolean };
    grid?: {
      horizontal?: { gap?: number };
    };
  };
  /** 任务列表配置 */
  taskList?: {
    expander?: { straight?: boolean };
    columns?: Array<{
      id: number;
      label: string;
      value: string;
      width?: number;
      expander?: boolean;
      html?: boolean;
      style?: Record<string, unknown>;
      events?: Record<string, (data: { data: GanttNode; column: unknown }) => void>;
    }>;
  };
}

/**
 * 甘特图样式
 */
export interface GanttStyle {
  base?: {
    fill?: string;
    stroke?: string;
  };
}

/** ========== 导出所有类型 ========== */

export {
  // 项目管理相关
  type ProjectMemberType,
  type ProjectMember,
  type ProjectMemberCategory,
  type ProjectFile,
  type ProjectTarget,
  type ProjectTargetResult,
  type Milestone,
  type ProjectLog,
  type ProjectBase,
  type ProjectDetail,
  type ProjectManagementQuery,
  type ProjectManagementStatistics,
  type ProjectSaveRequest,
  type ProjectStage,
  type ProjectFormData,
  
  // 甘特图相关
  type GanttNode,
  type GanttTableRow,
  type GanttOptions,
  type GanttStyle,
  type TaskItem,
  type TaskProjectItem,
  
  // 树形相关
  type ProjectTreeNode,
  type TreeTableColumn,
  
  // 评论相关
  type CommentItem,
  type CommentSubmitParams,
  type UserSelectorResult
};
