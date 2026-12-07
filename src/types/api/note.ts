/**
 * 笔记类型定义
 * FlowEngine 工具与配置模块
 * 生成时间：2026-04-02
 * 同步自后端：NoteDTO, NoteLabelDTO, NoteShareDTO, NoteRecordDTO
 */

/**
 * 笔记标签
 */
export interface NoteLabel {
  id?: number;
  name: string;
  color?: string;
  icon?: string;
  userId?: string;
  sortOrder?: number;
  useCount?: number;
  createTime?: string;
  updateTime?: string;
}

/**
 * 笔记详情（同步自后端 NoteDTO）
 */
export interface Note {
  id?: number;
  title: string;
  content?: string;
  summary?: string;
  noteType?: number; // 0=富文本，1=Markdown，2=纯文本
  category?: string; // personal=个人，project=项目，shared=共享
  projectId?: number;
  labelIds?: number[];
  colorTag?: string; // red, orange, yellow, green, blue, purple, pink
  isTop?: number; // 0=否，1=是
  isStar?: number; // 0=否，1=是
  visibility?: string; // private=私有，team=团队，public=公开
  likeCount?: number;
  commentCount?: number;
  viewCount?: number;
  status?: number; // 0=草稿，1=已发布
  userId?: string;
  createBy?: string;
  createTime?: string;
  updateBy?: string;
  updateTime?: string;
  labels?: NoteLabel[];

  // 兼容前端字段
  noteTitle?: string;
  noteContent?: string;
  noteLabelList?: NoteLabel[];
  isPinned?: boolean;
  isFavorite?: boolean;
  isShared?: boolean;
  shareUserId?: string;
  shareType?: number;
}

/**
 * 笔记查询参数
 */
export interface NoteQuery {
  pageNo?: number;
  pageSize?: number;
  searchGlobal?: string;
  delFlag?: string;
}

/**
 * 笔记列表响应
 */
export interface NoteListResp {
  data: Note[];
  total: number;
  pageNo: number;
  pageSize: number;
}

/**
 * 笔记保存参数
 */
export interface NoteSaveParams {
  id?: number;
  noteTitle: string;
  noteContent?: string;
  noteLabel?: string;
  operationType?: number;
}

/**
 * 笔记分享信息（同步自后端 NoteShareDTO）
 */
export interface NoteShare {
  id?: number;
  noteId?: number;
  shareCode?: string;
  shareTitle?: string;
  shareType?: string; // link=链接分享，email=邮件分享
  shareScope?: string; // public=公开，private=私密
  accessPassword?: string;
  expireType?: string; // forever=永久，days=限天数，times=限次数
  expireValue?: number;
  maxAccessTimes?: number;
  accessTimes?: number;
  shareBy?: string;
  shareTo?: string;
  enabled?: number;
  expireTime?: string;
  createTime?: string;
}

/**
 * 笔记操作记录（同步自后端 NoteRecordDTO）
 */
export interface NoteRecord {
  id?: number;
  noteId?: number;
  operateType?: string; // create=创建，update=更新，delete=删除，restore=恢复，share=分享，like=点赞，comment=评论
  operateDesc?: string;
  operateDetail?: string;
  operateBy?: string;
  operateName?: string;
  operateIp?: string;
  createTime?: string;

  // /api/note 后端记录字段
  recordType?: string;
  recordInfo?: string;
  accIp?: string;
  accDriver?: string;

  // 兼容前端字段
  operationType?: number;
  operationDesc?: string;
  userId?: string;
  operationTime?: string;
}

/**
 * 操作类型枚举
 */
export const NOTE_OPERATION_TYPE = {
  SAVE: 0,
  DELETE: 1,
  RECOVER: 2
} as const;

/**
 * 标签操作类型枚举
 */
export const LABEL_OPERATION_TYPE = {
  ADD: 1,
  DELETE: 2
} as const;

/**
 * 笔记类型枚举
 */
export const NOTE_TYPE = {
  RICH_TEXT: 0,
  MARKDOWN: 1,
  PLAIN_TEXT: 2
} as const;

/**
 * 笔记类型选项
 */
export const NOTE_TYPE_OPTIONS = [
  { value: 0, label: '富文本' },
  { value: 1, label: 'Markdown' },
  { value: 2, label: '纯文本' }
] as const;

/**
 * 笔记分类选项
 */
export const NOTE_CATEGORY_OPTIONS = [
  { value: 'personal', label: '个人' },
  { value: 'project', label: '项目' },
  { value: 'shared', label: '共享' }
] as const;

/**
 * 可见范围选项
 */
export const NOTE_VISIBILITY_OPTIONS = [
  { value: 'private', label: '私有' },
  { value: 'team', label: '团队' },
  { value: 'public', label: '公开' }
] as const;

/**
 * 颜色标签选项
 */
export const COLOR_TAG_OPTIONS = [
  { value: 'red', label: '红色', color: '#f5222d' },
  { value: 'orange', label: '橙色', color: '#fa8c16' },
  { value: 'yellow', label: '黄色', color: '#fadb14' },
  { value: 'green', label: '绿色', color: '#52c41a' },
  { value: 'blue', label: '蓝色', color: '#1890ff' },
  { value: 'purple', label: '紫色', color: '#722ed1' },
  { value: 'pink', label: '粉色', color: '#eb2f96' }
] as const;
