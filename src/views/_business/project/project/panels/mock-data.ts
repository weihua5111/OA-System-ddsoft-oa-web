/**
 * 新闻公告面板组件 Mock 数据格式说明
 *
 * 路径：D:\20250122\oa\flowengine-reborn\ruoyi-plus-soybean-master\src\views\_business\project\project\panels\
 *
 * 组件清单：
 * - NewsPanel.vue - 新闻面板（轮播图+特色新闻布局，对标j前端 ByTheNews.vue）
 * - NewsPanel2.vue - 新闻面板变体2（热点排行+轮播图+列表）
 * - CalendarPanel.vue - 日程面板（日历+日程列表，对标j前端 calendar.vue）
 * - Calendar2Panel.vue - 日程面板变体2（增强版日历视图）
 *
 * 公共类型定义位置：@/types/api/project
 */

// 从统一类型文件导入
import type { Schedule } from '@/types/api/project';

// ==================== 新闻公告相关类型 ====================

/**
 * 新闻分类
 * @example
 * {
 *   id: "cat_001",
 *   name: "公司新闻",
 *   code: "company_news",
 *   parentId: null,
 *   sort: 1
 * }
 */
export interface NewsCategory {
  id: string;
  name: string;
  code: string;
  parentId?: string;
  sort?: number;
}

/**
 * 新闻文章
 * @example
 * {
 *   id: "news_001",
 *   title: "公司荣获行业创新奖",
 *   category: { id: "cat_001", name: "公司新闻", code: "company_news" },
 *   author: { id: 1001, name: "张三", photo: "/avatar/zhangsan.jpg" },
 *   coverImage: "/upload/news/cover001.jpg",
 *   summary: "近日，我司在XXX评选中荣获...",
 *   content: "<p>详细内容...</p>",
 *   publishStatus: "published",
 *   publishTime: "2026-04-28 10:00:00",
 *   viewCount: 1234,
 *   likeCount: 56,
 *   commentCount: 12,
 *   createTime: "2026-04-28 09:30:00"
 * }
 */
export interface NewsArticle {
  id: string;
  title: string;
  category?: NewsCategory;
  categoryId?: string;
  author?: {
    id: number;
    name: string;
    photo?: string;
  };
  coverImage?: string;
  summary?: string;
  content?: string;
  publishStatus?: string;
  publishTime?: string;
  viewCount?: number;
  likeCount?: number;
  commentCount?: number;
  createTime?: string;
}

/**
 * 新闻查询参数
 */
export interface NewsQuery {
  categoryId?: string;
  keyword?: string;
  publishStatus?: string;
  page?: number;
  pageSize?: number;
  startDate?: string;
  endDate?: string;
}

// ==================== 公告相关类型 ====================

/**
 * 公告类型枚举
 */
export type NoticeType = 'notice' | 'activity' | 'news';

/**
 * 公告项
 * @example
 * {
 *   id: "notice_001",
 *   title: "关于系统升级维护的通知",
 *   type: "notice",
 *   isTop: true,
 *   readStatus: 0,
 *   publishTime: "2026-04-28",
 *   publisher: "系统管理员"
 * }
 */
export interface NoticeItem {
  id: string | number;
  title: string;
  type: NoticeType;
  isTop: boolean;
  readStatus?: number;
  publishTime: string;
  publisher: string;
  coverImage?: string;
  homePageImag?: string;
  columnName?: string;
  articleTitle?: string;
  infoId?: string | number;
}

/**
 * 轮播图项
 * @example
 * {
 *   src: "/image/banner1.jpg",
 *   infoId: "news_001"
 * }
 */
export interface CarouselImage {
  src: string;
  infoId: string;
}

// ==================== 日程相关类型（使用统一类型定义）===================

/**
 * 日程类型枚举（与 @/types/api/project 保持一致）
 */
export type ScheduleType = 'meeting' | 'task' | 'milestone' | 'reminder' | 'other';

/**
 * 日程类型配置
 */
export interface ScheduleTypeConfig {
  text: string;
  color: string;
  bgcolor: string;
}

/**
 * 日程类型配置映射
 */
export const scheduleTypeConfigMap: Record<ScheduleType, ScheduleTypeConfig> = {
  meeting: { text: '会议', color: '#FFD754', bgcolor: '#FFF9E9' },
  task: { text: '任务', color: '#0376F5', bgcolor: '#EFF4FF' },
  milestone: { text: '里程碑', color: '#722ED1', bgcolor: '#F9F0FF' },
  reminder: { text: '提醒', color: '#16D193', bgcolor: '#E8FBF4' },
  other: { text: '其他', color: '#909399', bgcolor: '#F5F5F5' }
};

// ==================== Mock 数据示例 ====================

/**
 * 日程列表 Mock 数据
 */
export const mockScheduleList: Schedule[] = [
  {
    id: 'schedule_001',
    title: '销售分享会',
    type: 'meeting',
    startTime: '2026-04-28 14:30:00',
    endTime: '2026-04-28 16:30:00',
    content: '关于Q2季度销售业绩分享与经验交流',
    location: '会议室A',
    status: 'pending'
  },
  {
    id: 'schedule_002',
    title: '产品研发研讨会议',
    type: 'task',
    startTime: '2026-04-28 09:00:00',
    endTime: '2026-04-28 12:00:00',
    content: '讨论新产品功能规划与技术方案',
    location: '研发中心',
    status: 'ongoing'
  },
  {
    id: 'schedule_003',
    title: '项目里程碑评审',
    type: 'milestone',
    startTime: '2026-04-28 15:00:00',
    endTime: '2026-04-28 16:00:00',
    content: 'FlowEngine 2.0版本里程碑节点评审',
    status: 'pending'
  },
  {
    id: 'schedule_004',
    title: '代码评审会议',
    type: 'meeting',
    startTime: '2026-04-29 10:00:00',
    endTime: '2026-04-29 11:00:00',
    content: '核心模块代码评审',
    location: '会议室B',
    status: 'pending'
  },
  {
    id: 'schedule_005',
    title: '周例会',
    type: 'meeting',
    startTime: '2026-04-30 09:00:00',
    endTime: '2026-04-30 10:00:00',
    location: '视频会议',
    status: 'pending'
  },
  {
    id: 'schedule_006',
    title: '版本发布',
    type: 'milestone',
    startTime: '2026-05-01 00:00:00',
    status: 'pending'
  }
];

// ==================== API 接口定义 ====================

/**
 * 获取日程列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<Schedule[]>>
 */
export async function fetchScheduleList(params: ScheduleQuery): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockScheduleList
  };
}

/**
 * 获取日程统计（按日期）
 * @param params - 年月参数
 * @returns Promise<ApiResult<Record<string, number>>>
 */
export async function fetchTaskListNum(params: { year: number; month: number }): Promise<any> {
  // 模拟返回有日程的日期
  const result: Record<string, number> = {};
  const days = [28, 29, 30];
  days.forEach(day => {
    result[`${params.year}-${params.month}-${day}`] = Math.floor(Math.random() * 3) + 1;
  });
  return {
    code: 0,
    message: 'success',
    data: result
  };
}

/**
 * 获取日历事件
 * @param params - 年月参数
 * @returns Promise<ApiResult<Schedule[]>>
 */
export async function fetchCalendarEvents(params: { year: number; month: number }): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockScheduleList
  };
}

// ==================== 面板配置说明 ====================

/**
 * 日程面板配置项
 */
export interface CalendarPanelConfig {
  /** 页面大小 */
  pageSize?: number;
  /** 是否显示添加按钮 */
  showAdd?: boolean;
  /** 面板标题 */
  panelTitle?: string;
  /** 默认选中日期 */
  defaultDate?: string;
}

/**
 * 获取日程类型配置
 * @param type - 日程类型
 * @returns ScheduleTypeConfig
 */
export function getScheduleTypeConfig(type: ScheduleType): ScheduleTypeConfig {
  return scheduleTypeConfigMap[type] || scheduleTypeConfigMap.other;
}

// ==================== 表格面板相关类型 ====================

/**
 * 表格面板类型
 * - flowForm: 流程表单类型
 * - normal: 普通类型
 */
export type TablePanelType = 'flowForm' | 'normal';

/**
 * 表格数据类型
 */
export interface TableRowData {
  id: string;
  title: string;
  curStep: string;
  userName: string;
  startDate: string;
  status: 'pending' | 'processing' | 'completed' | 'rejected' | 'timeout';
  procId?: string;
  stepId?: string;
  formId?: string;
  instId?: string;
  taskId?: string;
}

/**
 * 表格角标统计
 */
export interface TableCountData {
  totalNum: number;
  myApplyNum: number;
  myApprovalNum: number;
  myApprovalEdNum: number;
  copyToNum: number;
  doNum: number;
  dealNum: number;
  myCcNum: number;
  ccMyNum: number;
  backNum: number;
  urgeNum: number;
  timingOutNum: number;
  timedOutNum: number;
}

/**
 * 表格面板 Mock 数据
 */
export const mockTableRowData: TableRowData[] = [
  {
    id: 'row_001',
    title: '请假申请 - 年假',
    curStep: '部门审批',
    userName: '张三',
    startDate: '2026-04-28 09:30:00',
    status: 'pending',
    procId: 'proc_1001',
    stepId: 'step_101',
    formId: 'form_001',
    instId: 'inst_001',
    taskId: 'task_001'
  },
  {
    id: 'row_002',
    title: '费用报销申请',
    curStep: '财务审批',
    userName: '李四',
    startDate: '2026-04-27 14:20:00',
    status: 'processing',
    procId: 'proc_1002',
    stepId: 'step_102',
    formId: 'form_002',
    instId: 'inst_002',
    taskId: 'task_002'
  },
  {
    id: 'row_003',
    title: '采购申请单',
    curStep: '经理审批',
    userName: '王五',
    startDate: '2026-04-26 10:15:00',
    status: 'completed',
    procId: 'proc_1003',
    stepId: 'step_103',
    formId: 'form_003',
    instId: 'inst_003',
    taskId: 'task_003'
  },
  {
    id: 'row_004',
    title: '加班申请',
    curStep: '人事审批',
    userName: '赵六',
    startDate: '2026-04-25 16:45:00',
    status: 'pending',
    procId: 'proc_1004',
    stepId: 'step_104',
    formId: 'form_004',
    instId: 'inst_004',
    taskId: 'task_004'
  },
  {
    id: 'row_005',
    title: '出差申请',
    curStep: '总经理审批',
    userName: '钱七',
    startDate: '2026-04-24 11:00:00',
    status: 'rejected',
    procId: 'proc_1005',
    stepId: 'step_105',
    formId: 'form_005',
    instId: 'inst_005',
    taskId: 'task_005'
  },
  {
    id: 'row_006',
    title: '转正申请',
    curStep: '部门审批',
    userName: '孙八',
    startDate: '2026-04-23 09:00:00',
    status: 'timeout',
    procId: 'proc_1006',
    stepId: 'step_106',
    formId: 'form_006',
    instId: 'inst_006',
    taskId: 'task_006'
  }
];

/**
 * 表格角标 Mock 数据
 */
export const mockTableCountData: TableCountData = {
  totalNum: 25,
  myApplyNum: 8,
  myApprovalNum: 12,
  myApprovalEdNum: 15,
  copyToNum: 5,
  doNum: 10,
  dealNum: 8,
  myCcNum: 3,
  ccMyNum: 6,
  backNum: 2,
  urgeNum: 1,
  timingOutNum: 3,
  timedOutNum: 1
};

// ==================== 排行榜相关类型 ====================

/**
 * 排行榜类型
 * - task: 任务排行榜
 * - workflow: 流程排行榜
 * - checkin: 考勤排行榜
 */
export type RankingType = 'task' | 'workflow' | 'checkin';

/**
 * 排行榜周期
 * - day: 今日
 * - week: 本周
 * - month: 本月
 * - year: 本年
 */
export type RankingPeriod = 'day' | 'week' | 'month' | 'year';

/**
 * 排行榜项
 */
export interface RankingItem {
  rank: number;
  userId: number;
  userName: string;
  nickName?: string;
  avatar?: string;
  department?: string;
  value: number;
  unit?: string;
  trend?: 'up' | 'down' | 'same';
  change?: number;
  medal?: 'gold' | 'silver' | 'bronze';
}

/**
 * 排行榜 Mock 数据
 */
export const mockRankingList: RankingItem[] = [
  {
    rank: 1,
    userId: 1001,
    userName: '刘禹锡',
    nickName: '刘禹锡',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=liuyuxi',
    department: '财务部经理',
    value: 10,
    unit: 'task',
    trend: 'up',
    change: 3,
    medal: 'gold'
  },
  {
    rank: 2,
    userId: 1002,
    userName: '李白',
    nickName: '李白',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=libai',
    department: '技术部主管',
    value: 9,
    unit: 'task',
    trend: 'up',
    change: 2,
    medal: 'silver'
  },
  {
    rank: 3,
    userId: 1003,
    userName: '杜甫',
    nickName: '杜甫',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=dufu',
    department: '市场部经理',
    value: 8,
    unit: 'task',
    trend: 'same',
    change: 0,
    medal: 'bronze'
  },
  {
    rank: 4,
    userId: 1004,
    userName: '白居易',
    nickName: '白居易',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=baijuyi',
    department: '人力资源部',
    value: 7,
    unit: 'task',
    trend: 'down',
    change: 1
  },
  {
    rank: 5,
    userId: 1005,
    userName: '王维',
    nickName: '王维',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=wangwei',
    department: '销售部',
    value: 6,
    unit: 'task',
    trend: 'up',
    change: 1
  },
  {
    rank: 6,
    userId: 1006,
    userName: '孟浩然',
    nickName: '孟浩然',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=menghaoran',
    department: '产品部',
    value: 5,
    unit: 'task',
    trend: 'same',
    change: 0
  },
  {
    rank: 7,
    userId: 1007,
    userName: '王昌龄',
    nickName: '王昌龄',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=wangchangling',
    department: '运营部',
    value: 4,
    unit: 'task',
    trend: 'down',
    change: 2
  },
  {
    rank: 8,
    userId: 1008,
    userName: '李商隐',
    nickName: '李商隐',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=lishangyin',
    department: '客服部',
    value: 3,
    unit: 'task',
    trend: 'down',
    change: 1
  }
];

// ==================== API 接口定义 ====================

/**
 * 获取表格列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<TableRowData[]>>
 */
export async function fetchTableListMock(params: {
  type?: string;
  formId?: string;
  page?: number;
  pageSize?: number;
}): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockTableRowData
  };
}

/**
 * 获取表格角标数量
 * @param params - 查询参数
 * @returns Promise<ApiResult<TableCountData>>
 */
export async function fetchTableCountMock(params: { formId?: string; type?: string }): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockTableCountData
  };
}

/**
 * 获取排行榜列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<RankingItem[]>>
 */
export async function fetchRankingListMock(params: {
  type?: RankingType;
  period?: RankingPeriod;
  page?: number;
  pageSize?: number;
}): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockRankingList
  };
}

// ==================== 面板配置说明 ====================

/**
 * 表格面板配置项
 */
export interface TablePanelConfig {
  /** 面板类型 */
  tableType?: TablePanelType;
  /** 表单ID */
  formId?: string;
  /** 面板标题 */
  title?: string;
  /** 是否显示新建按钮 */
  showAddButton?: boolean;
  /** 是否显示更多按钮 */
  showMoreButton?: boolean;
  /** 是否显示刷新按钮 */
  showRefreshButton?: boolean;
}

/**
 * 排行榜面板配置项
 */
export interface RankingPanelConfig {
  /** 排行榜类型 */
  rankingType?: RankingType;
  /** 排行周期 */
  rankingPeriod?: RankingPeriod;
  /** 面板标题 */
  title?: string;
  /** 显示数量 */
  pageSize?: number;
  /** 是否显示更多按钮 */
  showMoreButton?: boolean;
  /** 是否显示刷新按钮 */
  showRefreshButton?: boolean;
}

// ==================== 使用示例 ====================

/**
 * 组件使用示例
 *
 * 1. TablePanel.vue 使用
 * ```vue
 * <TablePanel
 *   :tableType="'normal'"
 *   :formId="'form_001'"
 *   title="数据列表"
 *   :showAddButton="false"
 *   :showMoreButton="true"
 *   :showRefreshButton="true"
 *   @row-click="handleRowClick"
 * />
 * ```
 *
 * 2. TablePanel.vue flowForm类型
 * ```vue
 * <TablePanel
 *   :tableType="'flowForm'"
 *   :formId="'flow_form_001'"
 *   title="流程数据"
 * />
 * ```
 *
 * 3. RankingPanel.vue 使用
 * ```vue
 * <RankingPanel
 *   rankingType="task"
 *   rankingPeriod="month"
 *   title="任务排行榜"
 *   :pageSize="10"
 *   :showMoreButton="true"
 *   :showRefreshButton="true"
 *   @item-click="handleItemClick"
 * />
 * ```
 */

// ==================== 使用示例 ====================

/**
 * 组件使用示例
 *
 * 1. CalendarPanel.vue 使用
 * ```vue
 * <CalendarPanel
 *   :config="{
 *     pageSize: 10,
 *     showAdd: true,
 *     panelTitle: '日程安排'
 *   }"
 * />
 * ```
 *
 * 2. Calendar2Panel.vue 使用
 * ```vue
 * <Calendar2Panel
 *   :config="{
 *     pageSize: 20,
 *     showAdd: true,
 *     panelTitle: '日历视图'
 *   }"
 * />
 * ```
 */

/**
 * 新闻列表 Mock 数据
 */
export const mockNewsList: NewsArticle[] = [
  {
    id: 'news_001',
    title: '公司荣获2026年度行业创新奖',
    category: { id: 'cat_001', name: '公司新闻', code: 'company_news' },
    author: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    coverImage: '/image/news-cover-1.jpg',
    summary: '近日，在XXX行业峰会上，我司凭借技术创新实力荣获年度创新奖...',
    viewCount: 2345,
    likeCount: 128,
    commentCount: 23,
    createTime: '2026-04-28 10:00:00'
  },
  {
    id: 'news_002',
    title: '2026年度春季团建活动圆满结束',
    category: { id: 'cat_002', name: '企业文化', code: 'culture' },
    author: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
    coverImage: '/image/news-cover-2.jpg',
    summary: '4月15日，公司组织全体员工前往XXX开展春季团建活动...',
    viewCount: 1890,
    likeCount: 95,
    commentCount: 15,
    createTime: '2026-04-25 15:30:00'
  },
  {
    id: 'news_003',
    title: '新版本产品发布会成功举办',
    category: { id: 'cat_003', name: '产品动态', code: 'product' },
    author: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
    viewCount: 1567,
    likeCount: 78,
    commentCount: 8,
    createTime: '2026-04-20 14:00:00'
  },
  {
    id: 'news_004',
    title: '技术团队荣获最佳技术实践奖',
    category: { id: 'cat_004', name: '技术分享', code: 'tech' },
    author: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
    coverImage: '/image/news-cover-4.jpg',
    summary: '在刚刚结束的XXX技术大会上，我司技术团队分享的微服务架构实践...',
    viewCount: 1234,
    likeCount: 56,
    commentCount: 12,
    createTime: '2026-04-18 09:00:00'
  },
  {
    id: 'news_005',
    title: '员工生日会精彩瞬间',
    category: { id: 'cat_002', name: '企业文化', code: 'culture' },
    author: { id: 1002, name: '李四' },
    viewCount: 890,
    likeCount: 45,
    commentCount: 5,
    createTime: '2026-04-15 16:00:00'
  }
];

/**
 * 新闻分类 Mock 数据
 */
export const mockNewsCategoryList: NewsCategory[] = [
  { id: 'cat_001', name: '公司新闻', code: 'company_news', sort: 1 },
  { id: 'cat_002', name: '企业文化', code: 'culture', sort: 2 },
  { id: 'cat_003', name: '产品动态', code: 'product', sort: 3 },
  { id: 'cat_004', name: '技术分享', code: 'tech', sort: 4 },
  { id: 'cat_005', name: '行业资讯', code: 'industry', sort: 5 }
];

/**
 * 公告列表 Mock 数据
 */
export const mockNoticeList: NoticeItem[] = [
  {
    id: 'notice_001',
    title: '关于系统升级维护的通知',
    type: 'notice',
    isTop: true,
    readStatus: 0,
    publishTime: '2026-04-28',
    publisher: '系统管理员',
    infoId: 'notice_001'
  },
  {
    id: 'notice_002',
    title: '五一劳动节放假安排',
    type: 'notice',
    isTop: true,
    readStatus: 0,
    publishTime: '2026-04-27',
    publisher: '人事部',
    infoId: 'notice_002'
  },
  {
    id: 'notice_003',
    title: '新功能上线公告',
    type: 'notice',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-04-25',
    publisher: '产品部',
    infoId: 'notice_003'
  },
  {
    id: 'notice_004',
    title: '安全漏洞修复通知',
    type: 'notice',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-04-20',
    publisher: '技术部',
    infoId: 'notice_004'
  },
  {
    id: 'notice_005',
    title: '2026年度春季团建活动',
    type: 'activity',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-04-15',
    publisher: '行政部',
    infoId: 'notice_005'
  },
  {
    id: 'notice_006',
    title: '企业文化培训通知',
    type: 'activity',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-04-10',
    publisher: '人力资源部',
    infoId: 'notice_006'
  },
  {
    id: 'notice_007',
    title: '公司荣获行业创新奖',
    type: 'news',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-04-05',
    publisher: '市场部',
    infoId: 'notice_007'
  },
  {
    id: 'notice_008',
    title: '年度优秀员工表彰',
    type: 'news',
    isTop: false,
    readStatus: 1,
    publishTime: '2026-04-01',
    publisher: '人事部',
    infoId: 'notice_008'
  }
];

/**
 * 轮播图 Mock 数据
 */
export const mockCarouselImages: CarouselImage[] = [
  { src: '/image/banner-1.jpg', infoId: 'news_001' },
  { src: '/image/banner-2.jpg', infoId: 'news_002' },
  { src: '/image/banner-3.jpg', infoId: 'news_003' },
  { src: '/image/banner-4.jpg', infoId: 'news_004' }
];

// ==================== API 接口定义 ====================

/**
 * 获取新闻列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<NewsArticle[]>>
 *
 * 请求示例：
 * GET /oa/news/list?categoryId=cat_001&pageSize=10
 *
 * 响应示例：
 * {
 *   code: 0,
 *   message: 'success',
 *   data: [
 *     { id: 'news_001', title: '...', ... }
 *   ]
 * }
 */
export async function fetchNewsList(params: NewsQuery): Promise<any> {
  // 实际项目中替换为真实API调用
  return {
    code: 0,
    message: 'success',
    data: mockNewsList
  };
}

/**
 * 获取新闻分类列表
 * @returns Promise<ApiResult<NewsCategory[]>>
 */
export async function fetchNewsCategoryList(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockNewsCategoryList
  };
}

/**
 * 获取公告列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<NoticeItem[]>>
 */
export async function fetchNoticeList(params: any): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockNoticeList
  };
}

/**
 * 获取轮播图列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<CarouselImage[]>>
 */
export async function fetchCarouselImages(params: any): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockCarouselImages
  };
}

// ==================== 面板配置说明 ====================

/**
 * 新闻面板配置项
 */
export interface NewsPanelConfig {
  /** 新闻分类ID */
  categoryId?: string;
  /** 页面大小 */
  pageSize?: number;
  /** 是否显示更多按钮 */
  showMore?: boolean;
  /** 面板标题 */
  columnTitle?: string;
  /** 是否显示轮播图 */
  showCarousel?: boolean;
}

/**
 * 公告面板配置项
 */
export interface NoticePanelConfig {
  /** 栏目ID */
  columnId?: string;
  /** 页面大小 */
  pageSize?: number;
  /** 是否显示类型标签 */
  showTypeTag?: boolean;
  /** 面板标题 */
  columnTitle?: string;
  /** 是否显示轮播图 */
  showCarousel?: boolean;
}

// ==================== 最近应用相关类型 ====================

/**
 * 最近应用项
 * @example
 * {
 *   id: "1",
 *   name: "OA审批",
 *   icon: "document-text",
 *   lastUsed: "2分钟前",
 *   useCount: 156,
 *   description: "流程审批管理",
 *   url: "/workflow/approval"
 * }
 */
export interface RecentApp {
  id: string;
  name: string;
  icon: string;
  lastUsed: string;
  useCount?: number;
  description?: string;
  url?: string;
}

/**
 * 最近应用查询参数
 */
export interface RecentAppQuery {
  keyword?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'time' | 'frequency';
}

// ==================== 数据选择器相关类型 ====================

/**
 * 数据选择器选项
 * @example
 * {
 *   id: "1",
 *   label: "选项一",
 *   value: "opt1",
 *   disabled: false,
 *   children: [...]
 * }
 */
export interface DataOption {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  children?: DataOption[];
  [key: string]: any;
}

/**
 * 数据选择器配置
 * @example
 * {
 *   mode: "multiple",
 *   showSearch: true,
 *   showModeToggle: true,
 *   placeholder: "请选择...",
 *   max: 10
 * }
 */
export interface DataSelectorConfig {
  mode?: 'single' | 'multiple';
  showSearch?: boolean;
  showModeToggle?: boolean;
  placeholder?: string;
  max?: number;
}

/**
 * Mock最近应用列表
 */
export const mockRecentApps: RecentApp[] = [
  {
    id: '1',
    name: 'OA审批',
    icon: 'document-text',
    lastUsed: '2分钟前',
    useCount: 156,
    description: '流程审批管理',
    url: '/workflow/approval'
  },
  {
    id: '2',
    name: '考勤打卡',
    icon: 'time',
    lastUsed: '10分钟前',
    useCount: 89,
    description: '考勤记录查询',
    url: '/hr/attendance/punch'
  },
  {
    id: '3',
    name: '新闻公告',
    icon: 'newspaper',
    lastUsed: '30分钟前',
    useCount: 234,
    description: '公司新闻公告',
    url: '/news/list'
  },
  {
    id: '4',
    name: '项目管理',
    icon: 'cube',
    lastUsed: '1小时前',
    useCount: 67,
    description: '项目进度管理',
    url: '/project/index'
  },
  {
    id: '5',
    name: '会议预约',
    icon: 'time',
    lastUsed: '2小时前',
    useCount: 45,
    description: '会议室预约',
    url: '/meeting/book'
  },
  {
    id: '6',
    name: '文档中心',
    icon: 'document-text',
    lastUsed: '3小时前',
    useCount: 123,
    description: '文档管理',
    url: '/document/list'
  },
  {
    id: '7',
    name: '数据报表',
    icon: 'cube',
    lastUsed: '1天前',
    useCount: 78,
    description: '数据统计分析',
    url: '/report/list'
  },
  {
    id: '8',
    name: '系统设置',
    icon: 'cube',
    lastUsed: '2天前',
    useCount: 34,
    description: '系统配置管理',
    url: '/system/settings'
  }
];

/**
 * Mock数据选择器选项
 */
export const mockDataOptions: DataOption[] = [
  {
    id: '1',
    label: '选项一',
    value: 'opt1',
    children: [
      { id: '1-1', label: '子选项1-1', value: 'opt1-1' },
      { id: '1-2', label: '子选项1-2', value: 'opt1-2' },
      { id: '1-3', label: '子选项1-3', value: 'opt1-3' }
    ]
  },
  {
    id: '2',
    label: '选项二',
    value: 'opt2',
    disabled: true,
    children: [
      { id: '2-1', label: '子选项2-1', value: 'opt2-1' },
      { id: '2-2', label: '子选项2-2', value: 'opt2-2' }
    ]
  },
  {
    id: '3',
    label: '选项三',
    value: 'opt3',
    children: [
      { id: '3-1', label: '子选项3-1', value: 'opt3-1' },
      { id: '3-2', label: '子选项3-2', value: 'opt3-2' },
      { id: '3-3', label: '子选项3-3', value: 'opt3-3' }
    ]
  },
  { id: '4', label: '选项四', value: 'opt4' },
  { id: '5', label: '选项五', value: 'opt5' },
  { id: '6', label: '选项六', value: 'opt6' }
];

// ==================== 会议相关类型 ====================

/**
 * 会议类型
 */
export interface MeetingType {
  value: string;
  label: string;
}

/**
 * 会议状态
 */
export interface MeetingStatus {
  value: string;
  label: string;
}

/**
 * 会议参与者
 */
export interface MeetingAttendee {
  id: number;
  name: string;
  photo?: string;
}

/**
 * 会议室
 */
export interface MeetingRoom {
  id: string;
  name: string;
}

/**
 * 会议创建人
 */
export interface MeetingCreator {
  id: number;
  name: string;
  photo?: string;
}

/**
 * 会议项 - 对齐j前端数据结构
 * 状态值使用中文：未开始/即将开始/进行中/已完成
 * @example
 * {
 *   id: "meeting_001",
 *   title: "周例会",
 *   type: "1",
 *   status: "进行中",
 *   beginDate: "2026-04-28 14:00:00",
 *   endDate: "2026-04-28 15:00:00",
 *   deadline: "2026-04-28 13:00:00",
 *   roomName: "第一会议室",
 *   userCount: 10,
 *   duration: 60,
 *   createBy: { id: 1001, name: "张三", photo: "/avatar/user1.jpg" },
 *   attendees: [{ id: 1002, name: "李四", photo: "/avatar/user2.jpg" }]
 * }
 */
export interface Meeting {
  id: string;
  title: string;
  type?: string;
  status?: string; // 未开始/即将开始/进行中/已完成
  beginDate?: string;
  endDate?: string;
  deadline?: string;
  location?: string;
  roomName?: string;
  roomId?: string;
  userCount?: number;
  duration?: number;
  organizer?: MeetingCreator;
  createBy?: MeetingCreator;
  attendees?: MeetingAttendee[];
  joinFlag?: string; // 报名标识：0-不参加，1-参加
  signFlag?: string; // 签到标识：0-未签到，1-已签到
}

/**
 * 会议统计
 */
export interface MeetingCount {
  all: number;
  notStarted: number;
  starting: number;
  ongoing: number;
  completed: number;
}

/**
 * 会议查询参数
 */
export interface MeetingQuery {
  status?: string;
  roomId?: string;
  beginBeginDate?: string;
  endBeginDate?: string;
  searchUsers?: string[];
  page?: number;
  pageSize?: number;
}

/**
 * 会议列表 Mock 数据 - 对齐j前端
 * 状态值使用中文：未开始/即将开始/进行中/已完成
 */
export const mockMeetingList: Meeting[] = [
  {
    id: 'meeting_001',
    title: '2026年Q2季度工作规划会议',
    type: '2',
    status: '进行中',
    beginDate: '2026-04-28 14:00:00',
    endDate: '2026-04-28 16:00:00',
    deadline: '2026-04-28 12:00:00',
    roomName: '第一会议室',
    userCount: 15,
    duration: 120,
    createBy: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    attendees: [
      { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
      { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
      { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
      { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
      { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' }
    ]
  },
  {
    id: 'meeting_002',
    title: '技术方案评审会议',
    type: '3',
    status: '即将开始',
    beginDate: '2026-04-28 15:30:00',
    endDate: '2026-04-28 17:00:00',
    deadline: '2026-04-28 15:00:00',
    roomName: '第三会议室',
    userCount: 8,
    duration: 90,
    createBy: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
    attendees: [
      { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
      { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
      { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' }
    ]
  },
  {
    id: 'meeting_003',
    title: '产品需求评审会',
    type: '2',
    status: '未开始',
    beginDate: '2026-04-29 10:00:00',
    endDate: '2026-04-29 11:30:00',
    deadline: '2026-04-29 09:00:00',
    roomName: '第二会议室',
    userCount: 12,
    duration: 90,
    createBy: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
    attendees: [
      { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
      { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
      { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
      { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' }
    ]
  },
  {
    id: 'meeting_004',
    title: '项目周例会',
    type: '1',
    status: '已完成',
    beginDate: '2026-04-27 14:00:00',
    endDate: '2026-04-27 15:00:00',
    deadline: '2026-04-27 13:00:00',
    roomName: '第一会议室',
    userCount: 20,
    duration: 60,
    createBy: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    attendees: [
      { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
      { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
      { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' }
    ]
  },
  {
    id: 'meeting_005',
    title: '新人入职培训',
    type: '4',
    status: '未开始',
    beginDate: '2026-04-30 09:00:00',
    endDate: '2026-04-30 17:00:00',
    deadline: '2026-04-29 18:00:00',
    roomName: '培训室A',
    userCount: 25,
    duration: 480,
    createBy: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
    attendees: [
      { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
      { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' },
      { id: 1007, name: '周九', photo: '/avatar/user7.jpg' }
    ]
  },
  {
    id: 'meeting_006',
    title: '部门月度总结会议',
    type: '1',
    status: '已完成',
    beginDate: '2026-04-25 15:00:00',
    endDate: '2026-04-25 17:00:00',
    deadline: '2026-04-25 14:00:00',
    roomName: '大会议室',
    userCount: 30,
    duration: 120,
    createBy: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
    attendees: [
      { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
      { id: 1002, name: '李四', photo: '/avatar/user2.jpg' }
    ]
  },
  {
    id: 'meeting_007',
    title: '客户需求对接会议',
    type: '2',
    status: '进行中',
    beginDate: '2026-04-28 10:00:00',
    endDate: '2026-04-28 12:00:00',
    deadline: '2026-04-28 09:00:00',
    roomName: 'VIP会议室',
    userCount: 10,
    duration: 120,
    createBy: { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' },
    attendees: [
      { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
      { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
      { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
      { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' }
    ]
  },
  {
    id: 'meeting_008',
    title: '代码评审会议',
    type: '3',
    status: '未开始',
    beginDate: '2026-05-02 14:00:00',
    endDate: '2026-05-02 16:00:00',
    deadline: '2026-05-02 13:00:00',
    roomName: '技术讨论室',
    userCount: 6,
    duration: 120,
    createBy: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
    attendees: [
      { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
      { id: 1002, name: '李四', photo: '/avatar/user2.jpg' }
    ]
  }
];

/**
 * 会议统计 Mock 数据
 */
export const mockMeetingCount: MeetingCount = {
  all: 8,
  notStarted: 3,
  starting: 1,
  ongoing: 2,
  completed: 2
};

/**
 * 会议类型列表 Mock 数据
 */
export const mockMeetingTypeList: MeetingType[] = [
  { value: '1', label: '日常会议' },
  { value: '2', label: '项目会议' },
  { value: '3', label: '评审会议' },
  { value: '4', label: '培训会议' }
];

/**
 * 会议室列表 Mock 数据
 */
export const mockMeetingRoomList: MeetingRoom[] = [
  { id: 'room_001', name: '第一会议室' },
  { id: 'room_002', name: '第二会议室' },
  { id: 'room_003', name: '第三会议室' },
  { id: 'room_004', name: '大会议室' },
  { id: 'room_005', name: 'VIP会议室' },
  { id: 'room_006', name: '培训室A' },
  { id: 'room_007', name: '技术讨论室' }
];

// ==================== 项目相关类型 ====================

/**
 * 项目成员
 */
export interface ProjectMember {
  userId: number;
  userName: string;
  userImage?: string;
  type: string; // 2: 负责人, 3: 项目成员, 5: 监控人, 10: 抄送人
}

/**
 * 项目目标
 */
export interface ProjectTarget {
  id: string;
  name: string;
  progress?: number;
  oaProjectTargetResultList?: any[];
}

/**
 * 项目附件
 */
export interface ProjectAttachment {
  id: string;
  fileName: string;
  filePath: string;
}

/**
 * 项目项
 * @example
 * {
 *   id: "project_001",
 *   title: "OA系统升级项目",
 *   type: "技术开发",
 *   status: "1",
 *   priority: "high",
 *   progress: 75,
 *   description: "对现有OA系统进行全面升级",
 *   cover: "/upload/project/cover001.jpg",
 *   createDate: "2026-04-01 10:00:00",
 *   createBy: { id: 1001, name: "张三", photo: "/avatar/user1.jpg" },
 *   leaderName: "李四",
 *   taskCount: 25,
 *   memberCount: 8,
 *   oaProjectMemberList: [...]
 * }
 */
export interface Project {
  id: string;
  title: string;
  name?: string;
  type?: string;
  status?: string;
  priority?: string;
  progress?: number;
  description?: string;
  comment?: string;
  cover?: string;
  color?: string;
  label?: string;
  emergency?: string;
  serialNo?: string;
  beginDate?: string;
  endDate?: string;
  createDate?: string;
  createTime?: string;
  totalTime?: number;
  createBy?: {
    id: number;
    name: string;
    photo?: string;
  };
  leaderName?: string;
  taskCount?: number;
  memberCount?: number;
  oaProjectMemberList?: ProjectMember[];
  oaProjectTargetList?: ProjectTarget[];
  dataFileList?: ProjectAttachment[];
  projectType?: string;
}

/**
 * 项目统计
 */
export interface ProjectCount {
  all: number;
  notStarted: number;
  ongoing: number;
  timedOut: number;
  paused: number;
  completed: number;
}

/**
 * 项目查询参数
 */
export interface ProjectQuery {
  name?: string;
  status?: string;
  type?: string;
  userType?: string;
  creatByUserId?: string;
  page?: number;
  pageSize?: number;
}

/**
 * 项目列表 Mock 数据
 */
export const mockProjectList: Project[] = [
  {
    id: 'project_001',
    title: 'OA办公系统V3.0升级项目',
    name: 'OA办公系统V3.0升级项目',
    type: '技术开发',
    status: '1',
    priority: 'high',
    progress: 75,
    description: '对现有OA系统进行全面架构升级，提升系统性能和用户体验',
    cover: '/image/project-cover-1.jpg',
    createDate: '2026-03-15 10:00:00',
    createBy: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    leaderName: '李四',
    taskCount: 45,
    memberCount: 8,
    oaProjectMemberList: [
      { userId: 1002, userName: '李四', userImage: '/avatar/user2.jpg', type: '2' },
      { userId: 1003, userName: '王五', userImage: '/avatar/user3.jpg', type: '3' },
      { userId: 1004, userName: '赵六', userImage: '/avatar/user4.jpg', type: '3' },
      { userId: 1005, userName: '钱七', userImage: '/avatar/user5.jpg', type: '3' },
      { userId: 1006, userName: '孙八', userImage: '/avatar/user6.jpg', type: '5' }
    ]
  },
  {
    id: 'project_002',
    title: '客户关系管理系统实施',
    name: '客户关系管理系统实施',
    type: '项目管理',
    status: '1',
    priority: 'high',
    progress: 60,
    description: '部署实施CRM系统，优化客户管理流程',
    cover: '/image/project-cover-2.jpg',
    createDate: '2026-03-20 09:00:00',
    createBy: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
    leaderName: '王五',
    taskCount: 32,
    memberCount: 6,
    oaProjectMemberList: [
      { userId: 1003, userName: '王五', userImage: '/avatar/user3.jpg', type: '2' },
      { userId: 1004, userName: '赵六', userImage: '/avatar/user4.jpg', type: '3' },
      { userId: 1005, userName: '钱七', userImage: '/avatar/user5.jpg', type: '3' }
    ]
  },
  {
    id: 'project_003',
    title: '2026年度品牌推广计划',
    name: '2026年度品牌推广计划',
    type: '市场营销',
    status: '1',
    priority: 'medium',
    progress: 45,
    description: '制定并执行年度品牌推广策略，提升品牌知名度',
    cover: '/image/project-cover-3.jpg',
    createDate: '2026-02-01 14:00:00',
    createBy: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
    leaderName: '赵六',
    taskCount: 28,
    memberCount: 5,
    oaProjectMemberList: [
      { userId: 1004, userName: '赵六', userImage: '/avatar/user4.jpg', type: '2' },
      { userId: 1005, userName: '钱七', userImage: '/avatar/user5.jpg', type: '3' },
      { userId: 1006, userName: '孙八', userImage: '/avatar/user6.jpg', type: '3' },
      { userId: 1007, userName: '周九', userImage: '/avatar/user7.jpg', type: '10' }
    ]
  },
  {
    id: 'project_004',
    title: '内部培训体系建设',
    name: '内部培训体系建设',
    type: '人力资源',
    status: '0',
    priority: 'medium',
    progress: 20,
    description: '建立完善的内部培训体系，提升员工技能水平',
    createDate: '2026-04-10 10:00:00',
    createBy: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
    leaderName: '钱七',
    taskCount: 15,
    memberCount: 4,
    oaProjectMemberList: [
      { userId: 1005, userName: '钱七', userImage: '/avatar/user5.jpg', type: '2' },
      { userId: 1006, userName: '孙八', userImage: '/avatar/user6.jpg', type: '3' }
    ]
  },
  {
    id: 'project_005',
    title: '财务流程优化项目',
    name: '财务流程优化项目',
    type: '流程优化',
    status: '2',
    priority: 'high',
    progress: 30,
    description: '优化财务报销和审批流程，提高效率',
    cover: '/image/project-cover-5.jpg',
    createDate: '2026-03-01 09:00:00',
    createBy: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
    leaderName: '孙八',
    taskCount: 22,
    memberCount: 4,
    oaProjectMemberList: [
      { userId: 1006, userName: '孙八', userImage: '/avatar/user6.jpg', type: '2' },
      { userId: 1007, userName: '周九', userImage: '/avatar/user7.jpg', type: '3' }
    ]
  },
  {
    id: 'project_006',
    title: '移动办公APP开发',
    name: '移动办公APP开发',
    type: '技术开发',
    status: '1',
    priority: 'high',
    progress: 55,
    description: '开发移动端办公应用，支持iOS和Android平台',
    cover: '/image/project-cover-6.jpg',
    createDate: '2026-03-25 11:00:00',
    createBy: { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' },
    leaderName: '周九',
    taskCount: 38,
    memberCount: 7,
    oaProjectMemberList: [
      { userId: 1007, userName: '周九', userImage: '/avatar/user7.jpg', type: '2' },
      { userId: 1001, userName: '张三', userImage: '/avatar/user1.jpg', type: '3' },
      { userId: 1002, userName: '李四', userImage: '/avatar/user2.jpg', type: '3' },
      { userId: 1003, userName: '王五', userImage: '/avatar/user3.jpg', type: '5' }
    ]
  },
  {
    id: 'project_007',
    title: '数据仓库建设项目',
    name: '数据仓库建设项目',
    type: '技术开发',
    status: '3',
    priority: 'medium',
    progress: 100,
    description: '构建企业级数据仓库，实现数据统一管理',
    cover: '/image/project-cover-7.jpg',
    createDate: '2025-10-01 09:00:00',
    createBy: { id: 1007, name: '周九', photo: '/avatar/user7.jpg' },
    leaderName: '吴十',
    taskCount: 50,
    memberCount: 6,
    oaProjectMemberList: [
      { userId: 1001, userName: '吴十', userImage: '/avatar/user1.jpg', type: '2' },
      { userId: 1002, userName: '李四', userImage: '/avatar/user2.jpg', type: '3' }
    ]
  },
  {
    id: 'project_008',
    title: '企业文化建设计划',
    name: '企业文化建设计划',
    type: '行政管理',
    status: '4',
    priority: 'low',
    progress: 40,
    description: '推动企业文化建设，增强团队凝聚力',
    createDate: '2026-01-15 14:00:00',
    createBy: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    leaderName: '郑一',
    taskCount: 12,
    memberCount: 3,
    oaProjectMemberList: [
      { userId: 1002, userName: '郑一', userImage: '/avatar/user2.jpg', type: '2' },
      { userId: 1003, userName: '王五', userImage: '/avatar/user3.jpg', type: '3' }
    ]
  },
  {
    id: 'project_009',
    title: '供应链管理系统升级',
    name: '供应链管理系统升级',
    type: '技术开发',
    status: '1',
    priority: 'medium',
    progress: 35,
    description: '升级现有供应链管理系统，提升物流效率',
    cover: '/image/project-cover-9.jpg',
    createDate: '2026-04-05 10:00:00',
    createBy: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
    leaderName: '冯二',
    taskCount: 30,
    memberCount: 5,
    oaProjectMemberList: [
      { userId: 1003, userName: '冯二', userImage: '/avatar/user3.jpg', type: '2' },
      { userId: 1004, userName: '赵六', userImage: '/avatar/user4.jpg', type: '3' },
      { userId: 1005, userName: '钱七', userImage: '/avatar/user5.jpg', type: '3' }
    ]
  },
  {
    id: 'project_010',
    title: '信息安全加固项目',
    name: '信息安全加固项目',
    type: '技术开发',
    status: '1',
    priority: 'high',
    progress: 65,
    description: '加强信息安全防护，保障系统数据安全',
    cover: '/image/project-cover-10.jpg',
    createDate: '2026-03-10 09:00:00',
    createBy: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
    leaderName: '陈三',
    taskCount: 25,
    memberCount: 4,
    oaProjectMemberList: [
      { userId: 1004, userName: '陈三', userImage: '/avatar/user4.jpg', type: '2' },
      { userId: 1005, userName: '钱七', userImage: '/avatar/user5.jpg', type: '3' }
    ]
  }
];

/**
 * 项目统计 Mock 数据
 */
export const mockProjectCount: ProjectCount = {
  all: 10,
  notStarted: 1,
  ongoing: 6,
  timedOut: 1,
  paused: 1,
  completed: 1
};

// ==================== API 接口定义 ====================

/**
 * 获取会议列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<Meeting[]>>
 */
export async function fetchMeetingListMock(params: MeetingQuery): Promise<any> {
  let filteredList = [...mockMeetingList];

  if (params.status && params.status !== 'all') {
    filteredList = filteredList.filter(m => m.status === params.status);
  }

  const pageSize = params.pageSize || 10;
  const page = params.page || 1;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;

  return {
    code: 0,
    message: 'success',
    data: filteredList.slice(start, end),
    total: filteredList.length
  };
}

/**
 * 获取会议统计
 * @returns Promise<ApiResult<MeetingCount>>
 */
export async function fetchMeetingCountMock(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockMeetingCount
  };
}

/**
 * 获取项目列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<Project[]>>
 */
export async function fetchProjectListMock(params: ProjectQuery): Promise<any> {
  let filteredList = [...mockProjectList];

  if (params.name) {
    filteredList = filteredList.filter(p => p.title?.includes(params.name!) || p.name?.includes(params.name!));
  }

  if (params.status) {
    filteredList = filteredList.filter(p => p.status === params.status);
  }

  if (params.type) {
    filteredList = filteredList.filter(p => p.type === params.type);
  }

  const pageSize = params.pageSize || 12;
  const page = params.page || 1;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;

  return {
    code: 0,
    message: 'success',
    data: filteredList.slice(start, end),
    total: filteredList.length
  };
}

/**
 * 获取项目统计
 * @returns Promise<ApiResult<ProjectCount>>
 */
export async function fetchProjectCountMock(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockProjectCount
  };
}

// ==================== 使用示例 ====================

/**
 * 组件使用示例
 *
 * 1. ConferencePanel.vue 使用
 * ```vue
 * <ConferencePanel />
 * ```
 *
 * 2. ProjectPanel.vue 使用
 * ```vue
 * <ProjectPanel />
 * ```
 *
 * 3. DataCenterPanel.vue 使用
 * ```vue
 * <DataCenterPanel />
 * ```
 *
 * 4. SlideshowPanel.vue 使用
 * ```vue
 * <SlideshowPanel />
 * ```
 */

// ==================== 任务相关类型 ====================

/**
 * 任务项
 * @example
 * {
 *   id: "task_001",
 *   title: "完成系统设计方案",
 *   status: "3",
 *   priority: "1",
 *   deadline: "2026-04-30 18:00:00",
 *   createUser: { id: 1001, name: "张三", photo: "/avatar/user1.jpg" },
 *   executor: { id: 1002, name: "李四", photo: "/avatar/user2.jpg" },
 *   color: "#1890ff",
 *   projectName: "OA系统升级项目"
 * }
 */
export interface Task {
  id?: string;
  taskId?: string | number;
  title: string;
  status: string | number;
  priority?: string | number;
  deadline?: string;
  endDate?: string;
  startDate?: string;
  createUser?: {
    id: number;
    name: string;
    photo?: string;
  };
  executor?: {
    id: number;
    name: string;
    photo?: string;
  };
  color?: string;
  projectName?: string;
  workHour?: number;
  emergenry?: string;
  joinType?: string;
  readFlag?: string | number;
  comment?: string;
  memo?: string;
  label?: string;
  type?: string;
  commentType?: boolean;
  isTask?: boolean;
}

/**
 * 任务统计
 */
export interface TaskCount {
  countAll: number;
  countUnAssign: number;
  countUnstarted: number;
  countOngoing: number;
  countTimeOut: number;
  countFinished: number;
  countPause: number;
}

/**
 * 任务查询参数
 */
export interface TaskQuery {
  status?: string;
  priority?: string;
  joinType?: string;
  title?: string;
  searchUsers?: string[];
  nodeId?: string;
  pageSize?: number;
  page?: number;
  readFlag?: string | number;
  searchType?: string;
}

/**
 * 任务列表 Mock 数据
 */
export const mockTaskList: Task[] = [
  {
    id: 'task_001',
    title: '完成FlowEngine核心模块设计文档',
    status: '3',
    priority: '1',
    deadline: '2026-04-28 18:00:00',
    createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    executor: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
    color: '#1890ff',
    projectName: 'FlowEngine 2.0项目'
  },
  {
    id: 'task_002',
    title: '修复用户登录超时问题',
    status: '4',
    priority: '2',
    deadline: '2026-04-27 12:00:00',
    createUser: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
    executor: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
    color: '#f5212d',
    projectName: 'OA系统维护'
  },
  {
    id: 'task_003',
    title: '优化数据库查询性能',
    status: '3',
    priority: '3',
    deadline: '2026-04-29 17:00:00',
    createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    executor: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
    color: '#1890ff',
    projectName: '系统优化项目'
  },
  {
    id: 'task_004',
    title: '编写单元测试用例',
    status: '2',
    priority: '4',
    deadline: '2026-04-30 18:00:00',
    createUser: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
    executor: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
    color: '#1890ff',
    projectName: '测试项目'
  },
  {
    id: 'task_005',
    title: '完成首页UI改版设计',
    status: '5',
    priority: '2',
    deadline: '2026-04-25 18:00:00',
    createUser: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
    executor: { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' },
    color: '#17d117',
    projectName: 'UI升级项目'
  },
  {
    id: 'task_006',
    title: '集成第三方支付接口',
    status: '1',
    priority: '1',
    deadline: '2026-05-01 18:00:00',
    createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    executor: { id: 1007, name: '周九', photo: '/avatar/user7.jpg' },
    color: '#1890ff',
    projectName: '支付模块开发'
  },
  {
    id: 'task_007',
    title: '更新API接口文档',
    status: '3',
    priority: '4',
    deadline: '2026-04-29 12:00:00',
    createUser: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
    executor: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    color: '#1890ff',
    projectName: '文档整理项目'
  },
  {
    id: 'task_008',
    title: '部署测试环境服务器',
    status: '4',
    priority: '2',
    deadline: '2026-04-26 14:00:00',
    createUser: { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' },
    executor: { id: 1008, name: '吴十', photo: '/avatar/user8.jpg' },
    color: '#f5212d',
    projectName: '运维项目'
  }
];

/**
 * 任务统计 Mock 数据
 */
export const mockTaskCount: TaskCount = {
  countAll: 68,
  countUnAssign: 5,
  countUnstarted: 12,
  countOngoing: 18,
  countTimeOut: 8,
  countFinished: 25,
  countPause: 0
};

// ==================== API 接口定义 ====================

/**
 * 获取任务列表 Mock
 * @param params - 查询参数
 * @returns Promise<ApiResult<Task[]>>
 */
export async function fetchTaskListMock(params: TaskQuery): Promise<any> {
  let filteredList = [...mockTaskList];

  if (params.status && params.status !== 'all') {
    if (params.status === 'ongoing') {
      filteredList = filteredList.filter(t => t.status === '3');
    } else if (params.status === 'timeout') {
      filteredList = filteredList.filter(t => t.status === '4');
    } else {
      filteredList = filteredList.filter(t => t.status === params.status);
    }
  }

  if (params.priority) {
    filteredList = filteredList.filter(t => t.priority === params.priority);
  }

  if (params.title) {
    filteredList = filteredList.filter(t => t.title?.includes(params.title!));
  }

  const pageSize = params.pageSize || 8;
  const page = params.page || 1;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;

  return {
    code: 0,
    message: 'success',
    data: filteredList.slice(start, end),
    total: filteredList.length
  };
}

/**
 * 获取任务统计 Mock
 * @param searchType - 查询类型
 * @returns Promise<ApiResult<TaskCount>>
 */
export async function fetchTaskCountMock(searchType?: string): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockTaskCount
  };
}

// ==================== 数据中心相关类型 ====================

/**
 * 统计卡片数据
 */
export interface StatCard {
  id: string;
  title: string;
  value: number | string;
  unit?: string;
  trend?: {
    label: string;
    value: number;
    direction: 'up' | 'down';
  }[];
  footer?: string;
  progress?: {
    value: number;
    target?: number;
    color: string;
  };
  chartType?: 'area' | 'bar' | 'none';
  chartData?: number[];
}

/**
 * 业务统计数据
 */
export interface BusinessStat {
  id: string;
  name: string;
  todo: number;
  done: number;
  timeout: number;
}

/**
 * 业务排名项
 */
export interface BusinessRank {
  name: string;
  total: number;
}

/**
 * 业务类别占比
 */
export interface BusinessCategory {
  name: string;
  value: number;
  color?: string;
}

/**
 * 月度工作数据
 */
export interface MonthlyWorkStat {
  month: string;
  host: number;
  handle: number;
  tempHandle: number;
  transfer: number;
}

/**
 * 工作小组
 */
export interface WorkGroup {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  memberCount: number;
  leader?: {
    id: number;
    name: string;
    avatar?: string;
  };
  members?: Array<{
    id: number;
    name: string;
    avatar?: string;
  }>;
}

// ==================== 数据中心 Mock 数据 ====================

/**
 * 统计卡片 Mock 数据
 */
export const mockStatCards: StatCard[] = [
  {
    id: 'stat_001',
    title: '月总超时长',
    value: '12,560',
    unit: '小时',
    trend: [
      { label: '周同比', value: 12, direction: 'up' },
      { label: '日同比', value: 11, direction: 'down' }
    ],
    footer: '日均超时：423小时'
  },
  {
    id: 'stat_002',
    title: '月总经办业务数',
    value: 846,
    trend: [{ label: '比上个月增加', value: 25, direction: 'up' }],
    footer: '比上个月增加：25个',
    chartType: 'area',
    chartData: [120, 200, 150, 80, 70, 110, 130, 90, 180, 200, 150, 180]
  },
  {
    id: 'stat_003',
    title: '月总新建业务数',
    value: 660,
    trend: [{ label: '比上个月增加', value: 60, direction: 'up' }],
    footer: '比上个月增加：60%',
    chartType: 'bar',
    chartData: [30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140]
  },
  {
    id: 'stat_004',
    title: '业务办理及时率',
    value: '1,126',
    unit: '个',
    progress: { value: 90, target: 90, color: 'rgba(23, 209, 147, 1)' },
    trend: [
      { label: '月同比', value: 12, direction: 'up' },
      { label: '周环比', value: 1, direction: 'down' }
    ]
  },
  {
    id: 'stat_005',
    title: '业务办理退回率',
    value: '11',
    unit: '个',
    progress: { value: 15, target: 10, color: 'rgba(255, 105, 94, 1)' },
    trend: [
      { label: '月同比', value: 12, direction: 'up' },
      { label: '周环比', value: 11, direction: 'up' }
    ]
  },
  {
    id: 'stat_006',
    title: '业务办理延期率',
    value: '16',
    unit: '个',
    progress: { value: 10, target: 10, color: 'rgba(255, 215, 84, 1)' },
    trend: [
      { label: '月同比', value: 12, direction: 'up' },
      { label: '周环比', value: 11, direction: 'up' }
    ]
  }
];

/**
 * 业务统计 Mock 数据
 */
export const mockBusinessStats: BusinessStat[] = [
  { id: 'biz_001', name: '请假申请', todo: 400, done: 950, timeout: 80 },
  { id: 'biz_002', name: '用人申请', todo: 380, done: 630, timeout: 300 },
  { id: 'biz_003', name: '采购申请', todo: 200, done: 600, timeout: 10 },
  { id: 'biz_004', name: '加班申请', todo: 220, done: 1020, timeout: 5 },
  { id: 'biz_005', name: '加薪流程', todo: 650, done: 800, timeout: 5 },
  { id: 'biz_006', name: '调岗流程', todo: 600, done: 1000, timeout: 5 },
  { id: 'biz_007', name: '离职流程', todo: 400, done: 950, timeout: 10 }
];

/**
 * 业务排名 Mock 数据
 */
export const mockBusinessRanks: BusinessRank[] = [
  { name: '请假申请', total: 520 },
  { name: '用人申请', total: 480 },
  { name: '采购管理', total: 450 },
  { name: '加班申请', total: 380 },
  { name: '加薪流程', total: 320 },
  { name: '调岗流程', total: 280 },
  { name: '离职流程', total: 220 }
];

/**
 * 业务类别占比 Mock 数据
 */
export const mockBusinessCategories: BusinessCategory[] = [
  { name: '人事管理', value: 4544, color: '#38a0ff' },
  { name: '采购管理', value: 332, color: '#ff695e' },
  { name: '资产管理', value: 5000, color: '#6ebe67' },
  { name: '费用管理', value: 2341, color: '#f4cd49' },
  { name: '工程管理', value: 1231, color: '#ff9500' },
  { name: '研发业务', value: 1231, color: '#17d193' },
  { name: '项目管理', value: 320, color: '#0274f5' }
];

/**
 * 月度工作数据 Mock 数据
 */
export const mockMonthlyWorkStats: MonthlyWorkStat[] = [
  { month: '1月', host: 650, handle: 500, tempHandle: 600, transfer: 900 },
  { month: '2月', host: 330, handle: 800, tempHandle: 200, transfer: 834 },
  { month: '3月', host: 50, handle: 900, tempHandle: 700, transfer: 1200 },
  { month: '4月', host: 1070, handle: 100, tempHandle: 1000, transfer: 1400 },
  { month: '5月', host: 200, handle: 1030, tempHandle: 600, transfer: 900 },
  { month: '6月', host: 850, handle: 330, tempHandle: 550, transfer: 800 },
  { month: '7月', host: 900, handle: 550, tempHandle: 400, transfer: 700 },
  { month: '8月', host: 1040, handle: 280, tempHandle: 100, transfer: 750 },
  { month: '9月', host: 650, handle: 300, tempHandle: 600, transfer: 650 },
  { month: '10月', host: 280, handle: 220, tempHandle: 470, transfer: 800 },
  { month: '11月', host: 1000, handle: 300, tempHandle: 520, transfer: 1500 },
  { month: '12月', host: 100, handle: 1000, tempHandle: 800, transfer: 1200 }
];

/**
 * 工作小组 Mock 数据
 */
export const mockWorkGroups: WorkGroup[] = [
  {
    id: 'wg_001',
    title: '企业岗位知识技能提升培训',
    description: '企业相关岗位知识与时俱进实时更新补充，为企业人才提供知识粮食',
    imageUrl: '/image/workgroup-1.jpg',
    memberCount: 25,
    leader: { id: 1, name: '张三', avatar: '/avatar/zhangsan.jpg' }
  },
  {
    id: 'wg_002',
    title: '你的分享会丰富他人的人生',
    description: '您可以分享您在日常生活中、工作中的一些小经验，以提高大家的生活质量和工作效率',
    imageUrl: '/image/workgroup-2.jpg',
    memberCount: 18,
    leader: { id: 2, name: '李四', avatar: '/avatar/lisi.jpg' }
  },
  {
    id: 'wg_003',
    title: '技术经验交流小组',
    description: '定期组织技术分享会，探讨新技术趋势，分享开发经验',
    imageUrl: '/image/workgroup-3.jpg',
    memberCount: 32,
    leader: { id: 3, name: '王五', avatar: '/avatar/wangwu.jpg' }
  },
  {
    id: 'wg_004',
    title: '项目管理知识库',
    description: '建立项目管理知识库，分享项目经验，提高团队协作效率',
    imageUrl: '/image/workgroup-4.jpg',
    memberCount: 15,
    leader: { id: 4, name: '赵六', avatar: '/avatar/zhaoliu.jpg' }
  },
  {
    id: 'wg_005',
    title: '新人入职培训组',
    description: '帮助新员工快速融入团队，了解公司文化和业务流程',
    imageUrl: '/image/workgroup-5.jpg',
    memberCount: 20,
    leader: { id: 5, name: '孙七', avatar: '/avatar/sunqi.jpg' }
  },
  {
    id: 'wg_006',
    title: '创新思维工作坊',
    description: '激发创新思维，鼓励员工提出改进建议，推动企业发展',
    imageUrl: '/image/workgroup-6.jpg',
    memberCount: 12,
    leader: { id: 6, name: '周八', avatar: '/avatar/zhouba.jpg' }
  }
];

// ==================== 数据中心 API 接口定义 ====================

/**
 * 获取统计卡片数据
 */
export async function fetchStatCards(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockStatCards
  };
}

/**
 * 获取业务统计数据
 */
export async function fetchBusinessStats(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockBusinessStats
  };
}

/**
 * 获取业务排名
 */
export async function fetchBusinessRanks(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockBusinessRanks
  };
}

/**
 * 获取业务类别占比
 */
export async function fetchBusinessCategories(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockBusinessCategories
  };
}

/**
 * 获取月度工作数据
 */
export async function fetchMonthlyWorkStats(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockMonthlyWorkStats
  };
}

/**
 * 获取工作小组列表
 */
export async function fetchWorkGroups(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockWorkGroups
  };
}

// ==================== 数据中心面板配置 ====================

/**
 * 数据中心面板配置项
 */
export interface DataCenterPanelConfig {
  /** 是否显示统计卡片 */
  showStatCards?: boolean;
  /** 是否显示柱状图 */
  showBarChart?: boolean;
  /** 是否显示饼图 */
  showPieChart?: boolean;
  /** 是否显示折线图 */
  showLineChart?: boolean;
  /** 时间范围 */
  timeRange?: [number, number];
}

/**
 * 轮播图面板配置项
 */
export interface SlideshowPanelConfig {
  /** 轮播间隔（毫秒） */
  interval?: number;
  /** 每页显示数量 */
  pageSize?: number;
  /** 是否自动播放 */
  autoPlay?: boolean;
  /** 面板标题 */
  columnTitle?: string;
}

// ==================== 业务流程相关类型 ====================

/**
 * 流程任务状态
 */
export type FlowTaskStatus = 'pending' | 'processing' | 'completed' | 'timeout';

/**
 * 流程任务
 * @example
 * {
 *   id: "task_001",
 *   taskId: "TASK_001",
 *   name: "费用报销审批",
 *   title: "张三的费用报销申请",
 *   procId: "PROC_001",
 *   stepId: "STEP_001",
 *   formId: "FORM_001",
 *   frmVer: "1.0",
 *   instId: "INST_001",
 *   curStep: "部门经理审批",
 *   curStepId: "STEP_002",
 *   curHandler: "李四",
 *   userId: 1001,
 *   userName: "张三",
 *   userPhoto: "/avatar/user1.jpg",
 *   startDate: "2026-04-28 10:00:00",
 *   urgency: "紧急",
 *   abstractInFo: "[{\"label\":\"金额\",\"content\":\"5000元\"}]",
 *   consumeTime: "2天3小时",
 *   status: "pending"
 * }
 */
export interface FlowTask {
  id?: string;
  taskId?: string;
  taskid?: string;
  name?: string;
  title?: string;
  procId?: string;
  procid?: string;
  stepId?: string;
  stepid?: string;
  formId?: string;
  formid?: string;
  frmVer?: string;
  frmver?: string;
  instId?: string;
  instid?: string;
  curStep?: string;
  curstep?: string;
  curStepId?: string;
  curHandler?: string;
  curhandler?: string;
  userId?: number | string;
  userName?: string;
  userPhoto?: string;
  startDate?: string;
  startdate?: string;
  createTime?: string;
  urgency?: string;
  urgencyName?: string;
  abstractInFo?: string;
  consumeTime?: string;
  status?: FlowTaskStatus;
  readOnly?: string;
  sn?: string;
}

/**
 * 流程统计数据
 * @example
 * {
 *   doNum: 5,
 *   dealNum: 20,
 *   ccMyNum: 3,
 *   myCcNum: 10,
 *   urgencyNum: 2,
 *   timedOutNum: 1,
 *   timingOutNum: 1
 * }
 */
export interface FlowStatistics {
  doNum: number;
  dealNum: number;
  ccMyNum: number;
  myCcNum: number;
  urgencyNum: number;
  backNum: number;
  urgeNum: number;
  timingOutNum: number;
  timedOutNum: number;
}

/**
 * 流程列表 Mock 数据
 */
export const mockFlowTaskList: FlowTask[] = [
  {
    id: 'task_001',
    taskId: 'TASK_001',
    name: '费用报销审批流程',
    title: '张三的费用报销申请',
    procId: 'PROC_001',
    stepId: 'STEP_002',
    formId: 'FORM_001',
    frmVer: '1.0',
    instId: 'INST_001',
    curStep: '部门经理审批',
    curHandler: '李四',
    userId: 1001,
    userName: '张三',
    userPhoto: '/avatar/user1.jpg',
    startDate: '2026-04-28 10:00:00',
    urgency: '紧急',
    abstractInFo: JSON.stringify([
      { label: '申请人', content: '张三' },
      { label: '报销金额', content: '5000元' },
      { label: '报销类型', content: '差旅费' }
    ]),
    consumeTime: '2小时'
  },
  {
    id: 'task_002',
    taskId: 'TASK_002',
    name: '请假申请流程',
    title: '李四的年假申请',
    procId: 'PROC_002',
    stepId: 'STEP_003',
    formId: 'FORM_002',
    frmVer: '1.0',
    instId: 'INST_002',
    curStep: 'HR审批',
    curHandler: '王五',
    userId: 1002,
    userName: '李四',
    userPhoto: '/avatar/user2.jpg',
    startDate: '2026-04-28 09:00:00',
    urgency: '一般',
    abstractInFo: JSON.stringify([
      { label: '申请人', content: '李四' },
      { label: '请假类型', content: '年假' },
      { label: '请假天数', content: '5天' }
    ]),
    consumeTime: '4小时'
  },
  {
    id: 'task_003',
    taskId: 'TASK_003',
    name: '采购申请流程',
    title: '王五的办公设备采购申请',
    procId: 'PROC_003',
    stepId: 'STEP_004',
    formId: 'FORM_003',
    frmVer: '1.0',
    instId: 'INST_003',
    curStep: '财务审批',
    curHandler: '赵六',
    userId: 1003,
    userName: '王五',
    userPhoto: '/avatar/user3.jpg',
    startDate: '2026-04-27 14:00:00',
    urgency: '紧急',
    abstractInFo: JSON.stringify([
      { label: '申请人', content: '王五' },
      { label: '采购物品', content: '办公电脑' },
      { label: '预算金额', content: '15000元' }
    ]),
    consumeTime: '1天'
  },
  {
    id: 'task_004',
    taskId: 'TASK_004',
    name: '用车申请流程',
    title: '赵六的商务接待用车申请',
    procId: 'PROC_004',
    stepId: 'STEP_005',
    formId: 'FORM_004',
    frmVer: '1.0',
    instId: 'INST_004',
    curStep: '行政审批',
    curHandler: '钱七',
    userId: 1004,
    userName: '赵六',
    userPhoto: '/avatar/user4.jpg',
    startDate: '2026-04-27 10:00:00',
    urgency: '一般',
    abstractInFo: JSON.stringify([
      { label: '申请人', content: '赵六' },
      { label: '用车时间', content: '2026-04-29 09:00' },
      { label: '预计时长', content: '4小时' }
    ]),
    consumeTime: '1天2小时'
  },
  {
    id: 'task_005',
    taskId: 'TASK_005',
    name: '合同审批流程',
    title: '孙八的合同审批申请',
    procId: 'PROC_005',
    stepId: 'STEP_006',
    formId: 'FORM_005',
    frmVer: '1.0',
    instId: 'INST_005',
    curStep: '法务审批',
    curHandler: '周九',
    userId: 1006,
    userName: '孙八',
    userPhoto: '/avatar/user6.jpg',
    startDate: '2026-04-26 16:00:00',
    urgency: '紧急',
    abstractInFo: JSON.stringify([
      { label: '申请人', content: '孙八' },
      { label: '合同类型', content: '采购合同' },
      { label: '合同金额', content: '100000元' }
    ]),
    consumeTime: '2天'
  },
  {
    id: 'task_006',
    taskId: 'TASK_006',
    name: '加班申请流程',
    title: '钱七的周末加班申请',
    procId: 'PROC_006',
    stepId: 'STEP_007',
    formId: 'FORM_006',
    frmVer: '1.0',
    instId: 'INST_006',
    curStep: '部门经理审批',
    curHandler: '吴十',
    userId: 1005,
    userName: '钱七',
    userPhoto: '/avatar/user5.jpg',
    startDate: '2026-04-28 08:00:00',
    urgency: '一般',
    abstractInFo: JSON.stringify([
      { label: '申请人', content: '钱七' },
      { label: '加班日期', content: '2026-04-30' },
      { label: '加班时长', content: '8小时' }
    ]),
    consumeTime: '30分钟'
  },
  {
    id: 'task_007',
    taskId: 'TASK_007',
    name: '名片印制申请',
    title: '郑一的新员工名片申请',
    procId: 'PROC_007',
    stepId: 'STEP_008',
    formId: 'FORM_007',
    frmVer: '1.0',
    instId: 'INST_007',
    curStep: 'HR审批',
    curHandler: '张三',
    userId: 1007,
    userName: '郑一',
    userPhoto: '/avatar/user7.jpg',
    startDate: '2026-04-28 11:00:00',
    urgency: '一般',
    abstractInFo: JSON.stringify([
      { label: '申请人', content: '郑一' },
      { label: '姓名', content: '郑一' },
      { label: '职位', content: '高级工程师' }
    ]),
    consumeTime: '15分钟'
  },
  {
    id: 'task_008',
    taskId: 'TASK_008',
    name: '会议室预约审批',
    title: '冯二的客户接待会议室申请',
    procId: 'PROC_008',
    stepId: 'STEP_009',
    formId: 'FORM_008',
    frmVer: '1.0',
    instId: 'INST_008',
    curStep: '行政审批',
    curHandler: '钱七',
    userId: 1008,
    userName: '冯二',
    userPhoto: '/avatar/user8.jpg',
    startDate: '2026-04-27 15:00:00',
    urgency: '紧急',
    abstractInFo: JSON.stringify([
      { label: '申请人', content: '冯二' },
      { label: '会议室', content: 'VIP会议室' },
      { label: '使用时间', content: '2026-04-29 14:00-17:00' }
    ]),
    consumeTime: '20小时'
  }
];

/**
 * 流程统计 Mock 数据
 */
export const mockFlowStatistics: FlowStatistics = {
  doNum: 8,
  dealNum: 45,
  ccMyNum: 3,
  myCcNum: 12,
  urgencyNum: 4,
  backNum: 1,
  urgeNum: 2,
  timingOutNum: 2,
  timedOutNum: 1
};

/**
 * 获取流程任务列表 Mock
 * @param params 查询参数
 * @returns Promise
 */
export async function fetchFlowTaskListMock(params?: { type?: string; status?: string }): Promise<any> {
  const filteredList = [...mockFlowTaskList];

  return {
    code: 0,
    message: 'success',
    data: filteredList,
    total: filteredList.length
  };
}

/**
 * 获取流程统计 Mock
 * @returns Promise
 */
export async function fetchFlowStatisticsMock(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockFlowStatistics
  };
}

// ==================== 评论相关类型 ====================

/**
 * 评论回复
 * @example
 * {
 *   id: "reply_001",
 *   content: "写得很好，支持！",
 *   createUser: { id: 1002, name: "李四", photo: "/avatar/user2.jpg" },
 *   createTime: "2026-04-28 10:30:00"
 * }
 */
export interface CommentReply {
  id: string;
  content: string;
  createUser: {
    id: number;
    name: string;
    photo?: string;
  };
  createTime: string;
}

/**
 * 评论项
 * @example
 * {
 *   id: "comment_001",
 *   content: "这是一条很棒的评论内容，学到了很多知识！",
 *   createUser: { id: 1001, name: "张三", photo: "/avatar/user1.jpg" },
 *   createTime: "2026-04-28 10:00:00",
 *   likeCount: 25,
 *   isLiked: false,
 *   replyCount: 3,
 *   replies: [...]
 * }
 */
export interface Comment {
  id: string;
  content: string;
  createUser: {
    id: number;
    name: string;
    photo?: string;
  };
  createTime: string;
  likeCount: number;
  isLiked: boolean;
  replyCount?: number;
  replies?: CommentReply[];
}

/**
 * 评论列表 Mock 数据
 */
export const mockCommentList: Comment[] = [
  {
    id: 'comment_001',
    content: '项目进展非常顺利，团队配合默契，感谢各位同事的辛勤付出！继续保持，争取提前完成目标。',
    createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    createTime: '2026-04-28 10:00:00',
    likeCount: 25,
    isLiked: false,
    replyCount: 3,
    replies: [
      {
        id: 'reply_001',
        content: '张三辛苦了！',
        createUser: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
        createTime: '2026-04-28 10:15:00'
      },
      {
        id: 'reply_002',
        content: '期待项目早日上线！',
        createUser: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
        createTime: '2026-04-28 10:30:00'
      }
    ]
  },
  {
    id: 'comment_002',
    content: '关于新功能的设计方案，我有一些优化建议，明天会议室讨论一下？',
    createUser: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' },
    createTime: '2026-04-28 09:30:00',
    likeCount: 18,
    isLiked: true,
    replyCount: 2,
    replies: [
      {
        id: 'reply_003',
        content: '好的，明天下午两点可以吗？',
        createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
        createTime: '2026-04-28 09:45:00'
      }
    ]
  },
  {
    id: 'comment_003',
    content: '周五的技术分享会内容很充实，学到了很多实用的技巧。特别是关于性能优化的部分，非常有帮助！',
    createUser: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
    createTime: '2026-04-27 18:00:00',
    likeCount: 32,
    isLiked: false,
    replyCount: 5,
    replies: []
  },
  {
    id: 'comment_004',
    content: '提醒大家明天上午九点有项目评审会议，请提前准备好相关材料。',
    createUser: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
    createTime: '2026-04-27 16:00:00',
    likeCount: 8,
    isLiked: false,
    replyCount: 1,
    replies: [
      {
        id: 'reply_004',
        content: '收到，已经准备好了！',
        createUser: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
        createTime: '2026-04-27 16:30:00'
      }
    ]
  },
  {
    id: 'comment_005',
    content: '恭喜团队获得本月最佳团队奖！这是对我们工作的肯定，也是激励。继续保持，再创佳绩！',
    createUser: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
    createTime: '2026-04-27 14:00:00',
    likeCount: 45,
    isLiked: true,
    replyCount: 8,
    replies: []
  },
  {
    id: 'comment_006',
    content: '新上线的审批流程确实比以前效率高了很多，点赞！建议后续可以增加移动端审批功能。',
    createUser: { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' },
    createTime: '2026-04-26 11:00:00',
    likeCount: 20,
    isLiked: false,
    replyCount: 2,
    replies: []
  },
  {
    id: 'comment_007',
    content: '周报已提交，请领导审阅。本周完成了XXX模块的开发工作，下周计划开展YYY模块。',
    createUser: { id: 1007, name: '周九', photo: '/avatar/user7.jpg' },
    createTime: '2026-04-26 10:00:00',
    likeCount: 5,
    isLiked: false,
    replyCount: 0,
    replies: []
  },
  {
    id: 'comment_008',
    content: '欢迎新同事加入团队！希望你能尽快融入，大家一起努力，共创辉煌。',
    createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    createTime: '2026-04-25 09:00:00',
    likeCount: 15,
    isLiked: false,
    replyCount: 1,
    replies: [
      {
        id: 'reply_005',
        content: '谢谢大家，我会尽快融入的！',
        createUser: { id: 1008, name: '冯二', photo: '/avatar/user8.jpg' },
        createTime: '2026-04-25 09:30:00'
      }
    ]
  }
];

/**
 * 获取评论列表 Mock
 * @param taskId 任务ID（可选）
 * @returns Promise
 */
export async function fetchCommentListMock(taskId?: string): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockCommentList,
    total: mockCommentList.length
  };
}

/**
 * 添加评论 Mock
 * @param taskId 任务ID
 * @param content 评论内容
 * @returns Promise
 */
export async function addCommentMock(taskId: string, content: string): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: {
      id: `comment_${Date.now()}`,
      content,
      taskId,
      createTime: new Date().toISOString()
    }
  };
}

/**
 * 点赞评论 Mock
 * @param commentId 评论ID
 * @returns Promise
 */
export async function likeCommentMock(commentId: string): Promise<any> {
  return {
    code: 0,
    message: 'success'
  };
}

// ==================== 任务面板相关类型 ====================

/**
 * 任务状态枚举
 */
export type TaskStatus = '0' | '1' | '2' | '3' | '4' | '5' | '9';

/**
 * 任务项
 * @example
 * {
 *   id: "task_001",
 *   title: "完成项目方案设计",
 *   status: "3",
 *   priority: "3",
 *   deadline: "2026-04-28 18:00:00",
 *   executor: { id: 1001, name: "张三", photo: "/api/avatar/zhangsan.jpg" },
 *   color: "#0376f5"
 * }
 */
export interface Task {
  id?: string | number;
  taskId?: string | number;
  title: string;
  status?: string | number;
  priority?: string | number;
  deadline?: string;
  startDate?: string;
  executor?: {
    id: number;
    name: string;
    photo?: string;
  };
  createUser?: {
    id: number;
    name: string;
    photo?: string;
  };
  emergenry?: string | number;
  color?: string;
  label?: string;
  workHour?: number;
  memo?: string;
  description?: string;
  projectId?: string | number;
  projectStageId?: string | number;
  taskNo?: string;
  type?: string;
  commentType?: boolean;
  isTask?: boolean;
}

/**
 * 任务统计
 */
export interface TaskCount {
  countAll: number;
  countUnstarted: number;
  countOngoing: number;
  countFinished: number;
  countTimeOut: number;
  countUnAssign?: number;
  countPause?: number;
}

/**
 * 任务查询参数
 */
export interface TaskQuery {
  status?: string;
  priority?: string | number;
  joinType?: string;
  title?: string;
  searchUsers?: string[];
  nodeId?: string;
  readFlag?: number;
  page?: number;
  pageSize?: number;
}

/**
 * 任务状态映射
 */
export const taskStatusMap: Record<string, { text: string; color: string }> = {
  '0': { text: '待分配', color: '#ff9933' },
  '1': { text: '未开始', color: '#ff9933' },
  '2': { text: '未开始', color: '#ff9933' },
  '3': { text: '进行中', color: '#108de9' },
  '4': { text: '已超时', color: '#f5212d' },
  '5': { text: '已完成', color: '#17d117' },
  '9': { text: '已暂停', color: '#ff9933' }
};

/**
 * 任务优先级映射
 */
export const taskPriorityMap: Record<string, { text: string; color: string }> = {
  '1': { text: '紧急', color: '#d03050' },
  '2': { text: '高', color: '#f0a020' },
  '3': { text: '中', color: '#2080f0' },
  '4': { text: '低', color: '#18a058' },
  '5': { text: '最低', color: '#909399' }
};

// ==================== 文件相关类型 ====================

/**
 * 文件类型
 */
export type FileType = 'dir' | 'file';

/**
 * 文件项
 * @example
 * {
 *   id: "file_001",
 *   fileShowName: "项目文档.docx",
 *   fileType: "file",
 *   fileSize: 1024000,
 *   updateDate: "2026-04-28 10:30:00",
 *   thumbnailPath: "/upload/thumb/file001.jpg",
 *   fileHref: "/upload/docs/file001.docx"
 * }
 */
export interface FileItem {
  id: string | number;
  fileName?: string;
  fileShowName?: string;
  fileType?: FileType;
  fileSize?: number;
  updateDate?: string;
  createDate?: string;
  thumbnailPath?: string;
  fileHref?: string;
  fileParentPath?: string;
  createUser?: {
    id: number;
    name: string;
  };
  shareUser?: {
    id: number;
    name: string;
  };
}

/**
 * 分享给我的文件 Mock 数据
 */
export const mockSharedToMeFiles: FileItem[] = [
  {
    id: 'file_001',
    fileShowName: 'FlowEngine架构设计文档.docx',
    fileType: 'file',
    fileSize: 2048000,
    updateDate: '2026-04-28 10:30:00',
    thumbnailPath: '/image/icons/doc.png',
    fileHref: '/upload/docs/flow-design.docx',
    shareUser: { id: 1001, name: '张三' }
  },
  {
    id: 'file_002',
    fileShowName: '项目周报_第15周.xlsx',
    fileType: 'file',
    fileSize: 156000,
    updateDate: '2026-04-27 16:45:00',
    thumbnailPath: '/image/icons/xls.png',
    fileHref: '/upload/reports/week15.xlsx',
    shareUser: { id: 1002, name: '李四' }
  },
  {
    id: 'file_003',
    fileShowName: '产品原型图集.zip',
    fileType: 'file',
    fileSize: 15600000,
    updateDate: '2026-04-27 11:20:00',
    thumbnailPath: '/image/icons/zip.png',
    fileHref: '/upload/designs/prototype.zip',
    shareUser: { id: 1003, name: '王五' }
  },
  {
    id: 'file_004',
    fileShowName: '会议纪要_20260425.pdf',
    fileType: 'file',
    fileSize: 456000,
    updateDate: '2026-04-25 18:00:00',
    thumbnailPath: '/image/icons/pdf.png',
    fileHref: '/upload/meetings/notes-20260425.pdf',
    shareUser: { id: 1004, name: '赵六' }
  },
  {
    id: 'file_005',
    fileShowName: '技术分享PPT.pptx',
    fileType: 'file',
    fileSize: 8900000,
    updateDate: '2026-04-24 14:30:00',
    thumbnailPath: '/image/icons/ppt.png',
    fileHref: '/upload/presentations/tech-share.pptx',
    shareUser: { id: 1005, name: '孙七' }
  },
  {
    id: 'file_006',
    fileShowName: '数据库设计文档.docx',
    fileType: 'file',
    fileSize: 1250000,
    updateDate: '2026-04-23 09:15:00',
    thumbnailPath: '/image/icons/doc.png',
    fileHref: '/upload/docs/db-design.docx',
    shareUser: { id: 1001, name: '张三' }
  },
  {
    id: 'file_007',
    fileShowName: 'UI设计稿.fig',
    fileType: 'file',
    fileSize: 25600000,
    updateDate: '2026-04-22 17:45:00',
    thumbnailPath: '/image/icons/fig.png',
    fileHref: '/upload/designs/ui-design.fig',
    shareUser: { id: 1003, name: '王五' }
  },
  {
    id: 'file_008',
    fileShowName: '需求文档.md',
    fileType: 'file',
    fileSize: 45000,
    updateDate: '2026-04-21 11:00:00',
    thumbnailPath: '/image/icons/md.png',
    fileHref: '/upload/docs/requirements.md',
    shareUser: { id: 1002, name: '李四' }
  }
];

/**
 * 我分享的文件 Mock 数据
 */
export const mockMySharedFiles: FileItem[] = [
  {
    id: 'file_101',
    fileShowName: 'Q2季度工作总结.pptx',
    fileType: 'file',
    fileSize: 12300000,
    updateDate: '2026-04-28 09:00:00',
    thumbnailPath: '/image/icons/ppt.png',
    fileHref: '/upload/work/q2-summary.pptx'
  },
  {
    id: 'file_102',
    fileShowName: '代码规范文档.docx',
    fileType: 'file',
    fileSize: 890000,
    updateDate: '2026-04-26 15:30:00',
    thumbnailPath: '/image/icons/doc.png',
    fileHref: '/upload/docs/code-standards.docx'
  },
  {
    id: 'file_103',
    fileShowName: '测试报告.pdf',
    fileType: 'file',
    fileSize: 678000,
    updateDate: '2026-04-25 14:20:00',
    thumbnailPath: '/image/icons/pdf.png',
    fileHref: '/upload/reports/test-report.pdf'
  },
  {
    id: 'file_104',
    fileShowName: '项目资料包.zip',
    fileType: 'file',
    fileSize: 89000000,
    updateDate: '2026-04-24 11:00:00',
    thumbnailPath: '/image/icons/zip.png',
    fileHref: '/upload/projects/project-package.zip'
  },
  {
    id: 'file_105',
    fileShowName: 'API接口文档.md',
    fileType: 'file',
    fileSize: 125000,
    updateDate: '2026-04-23 16:45:00',
    thumbnailPath: '/image/icons/md.png',
    fileHref: '/upload/docs/api-docs.md'
  },
  {
    id: 'file_106',
    fileShowName: '部署脚本.sh',
    fileType: 'file',
    fileSize: 12500,
    updateDate: '2026-04-22 10:30:00',
    thumbnailPath: '/image/icons/sh.png',
    fileHref: '/upload/scripts/deploy.sh'
  },
  {
    id: 'file_107',
    fileShowName: '数据字典.xlsx',
    fileType: 'file',
    fileSize: 234000,
    updateDate: '2026-04-21 14:00:00',
    thumbnailPath: '/image/icons/xls.png',
    fileHref: '/upload/docs/data-dictionary.xlsx'
  }
];

// ==================== 文件API接口定义 ====================

/**
 * 获取分享给我的文件列表
 * @returns Promise<ApiResult<FileItem[]>>
 */
export async function fetchSharedToMeFiles(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockSharedToMeFiles
  };
}

/**
 * 获取我分享的文件列表
 * @returns Promise<ApiResult<FileItem[]>>
 */
export async function fetchMySharedFiles(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockMySharedFiles
  };
}

// ==================== 面板配置说明 ====================

/**
 * 任务面板配置项
 */
export interface TaskPanelConfig {
  /** 页面大小 */
  pageSize?: number;
  /** 是否显示统计 */
  showCount?: boolean;
  /** 默认选中的Tab */
  defaultTab?: string;
  /** 面板标题 */
  panelTitle?: string;
}

/**
 * 文件面板配置项
 */
export interface FilePanelConfig {
  /** 页面大小 */
  pageSize?: number;
  /** 默认选中的Tab */
  defaultTab?: string;
  /** 面板标题 */
  panelTitle?: string;
  /** 是否显示分页 */
  showPagination?: boolean;
}

// ==================== 最近应用相关类型 ====================

/**
 * 最近应用项
 * @example
 * {
 *   id: "1",
 *   name: "OA审批",
 *   icon: "document-text",
 *   lastUsed: "2分钟前",
 *   useCount: 156,
 *   description: "流程审批管理",
 *   url: "/workflow/approval",
 *   category: "流程",
 *   hot: true
 * }
 */
export interface RecentApp {
  id: string;
  name: string;
  icon: string;
  iconColor?: string;
  lastUsed: string;
  lastUsedTime?: string;
  useCount: number;
  description?: string;
  url?: string;
  category?: string;
  hot?: boolean;
}

/**
 * 最近应用查询参数
 */
export interface RecentAppQuery {
  keyword?: string;
  page?: number;
  pageSize?: number;
  sortBy?: 'time' | 'frequency';
}

// ==================== API 接口定义 ====================

/**
 * 获取最近应用列表
 * @param params - 查询参数
 * @returns Promise<ApiResult<RecentApp[]>>
 */
export async function fetchRecentApps(params: RecentAppQuery): Promise<any> {
  let filteredList = [...mockRecentApps];

  if (params.keyword) {
    const keyword = params.keyword.toLowerCase();
    filteredList = filteredList.filter(
      app =>
        app.name.toLowerCase().includes(keyword) ||
        app.description?.toLowerCase().includes(keyword) ||
        app.category?.toLowerCase().includes(keyword)
    );
  }

  if (params.sortBy === 'frequency') {
    filteredList.sort((a, b) => b.useCount - a.useCount);
  } else {
    filteredList.sort((a, b) => {
      const timeA = a.lastUsedTime || '';
      const timeB = b.lastUsedTime || '';
      return timeB.localeCompare(timeA);
    });
  }

  const pageSize = params.pageSize || 12;
  const page = params.page || 1;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;

  return {
    code: 0,
    message: 'success',
    data: filteredList.slice(start, end),
    total: filteredList.length
  };
}

/**
 * 获取数据选择器选项
 * @returns Promise<ApiResult<DataOption[]>>
 */
export async function fetchDataOptions(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockDataOptions
  };
}

// ==================== 面板配置说明 ====================

/**
 * 最近应用面板配置项
 */
export interface RecentAppPanelConfig {
  /** 面板标题 */
  title?: string;
  /** 显示数量 */
  pageSize?: number;
  /** 是否显示搜索框 */
  showSearch?: boolean;
  /** 是否显示排序选项 */
  showSort?: boolean;
  /** 是否显示刷新按钮 */
  showRefresh?: boolean;
  /** 默认排序方式 */
  defaultSort?: 'time' | 'frequency';
}

/**
 * 使用示例
 *
 * 1. RecentAppPanel.vue 使用
 * ```vue
 * <RecentAppPanel
 *   :title="'最近应用'"
 *   :page-size="12"
 *   :show-search="true"
 *   :show-sort="true"
 *   :show-refresh="true"
 *   default-sort="time"
 *   @app-click="handleAppClick"
 * />
 * ```
 *
 * 2. DataSelectorPanel.vue 使用
 * ```vue
 * <DataSelectorPanel
 *   :title="'数据选择器'"
 *   mode="multiple"
 *   :show-search="true"
 *   :show-mode-toggle="true"
 *   :show-selected-tags="true"
 *   :max="10"
 *   @change="handleSelectionChange"
 * />
 * ```
 */

// ==================== 关键任务相关类型 ====================

/**
 * 关键任务项
 * 用于关键任务面板组件 KeyTaskPanel.vue
 *
 * @example
 * {
 *   id: "task_001",
 *   title: "FlowEngine 2.0架构设计",
 *   description: "完成新版本核心架构设计与评审",
 *   priority: 5,
 *   status: "2",
 *   deadline: "2026-04-30 18:00:00",
 *   emergenry: "紧急",
 *   color: "#1890ff",
 *   progress: 60,
 *   executor: { id: 1001, name: "张三", photo: "/avatar/user1.jpg" },
 *   createUser: { id: 1002, name: "李四", photo: "/avatar/user2.jpg" }
 * }
 */

/**
 * 任务状态统计
 */
export interface KeyTaskStats {
  all: number;
  unAssign: number;
  unStarted: number;
  ongoing: number;
  timeout: number;
  completed: number;
  paused: number;
}

/**
 * 关键任务 Mock 数据
 */
export const mockKeyTaskList: import('@/types/api/project').Task[] = [
  {
    id: 'task_001',
    title: 'FlowEngine 2.0架构设计',
    description: '完成新版本核心架构设计与评审',
    priority: 5,
    status: '2',
    deadline: '2026-04-30 18:00:00',
    emergenry: '紧急',
    color: '#1890ff',
    progress: 60,
    executor: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' },
    createUser: { id: 1002, name: '李四', photo: '/avatar/user2.jpg' }
  },
  {
    id: 'task_002',
    title: '前端组件库优化',
    description: '优化现有组件性能',
    priority: 4,
    status: '2',
    deadline: '2026-04-29 18:00:00',
    emergenry: '普通',
    color: '#52c41a',
    progress: 40,
    executor: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' },
    createUser: { id: 1001, name: '张三', photo: '/avatar/user1.jpg' }
  },
  {
    id: 'task_003',
    title: '数据库迁移方案',
    description: '制定PostgreSQL迁移方案',
    priority: 5,
    status: '1',
    deadline: '2026-05-01 09:00:00',
    emergenry: '非常紧急',
    color: '#722ed1',
    progress: 0,
    executor: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' },
    createUser: { id: 1003, name: '王五', photo: '/avatar/user3.jpg' }
  },
  {
    id: 'task_004',
    title: 'API接口文档编写',
    description: '编写Flowable流程API文档',
    priority: 3,
    status: '3',
    deadline: '2026-04-27 18:00:00',
    emergenry: '普通',
    color: '#13c2c2',
    progress: 100,
    executor: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' },
    createUser: { id: 1004, name: '赵六', photo: '/avatar/user4.jpg' }
  },
  {
    id: 'task_005',
    title: '性能测试报告',
    description: '完成系统性能测试并输出报告',
    priority: 4,
    status: '4',
    deadline: '2026-04-25 18:00:00',
    emergenry: '紧急',
    color: '#fa541c',
    progress: 80,
    executor: { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' },
    createUser: { id: 1005, name: '钱七', photo: '/avatar/user5.jpg' }
  },
  {
    id: 'task_006',
    title: '用户权限系统重构',
    description: '基于Sa-Token重构权限系统',
    priority: 5,
    status: '2',
    deadline: '2026-05-05 18:00:00',
    emergenry: '紧急',
    color: '#eb2f96',
    progress: 35,
    executor: { id: 1007, name: '周九', photo: '/avatar/user7.jpg' },
    createUser: { id: 1006, name: '孙八', photo: '/avatar/user6.jpg' }
  },
  {
    id: 'task_007',
    title: '移动端适配优化',
    description: '完成移动端界面适配',
    priority: 3,
    status: '0',
    deadline: '2026-05-10 18:00:00',
    emergenry: '普通',
    color: '#fa8c16',
    progress: 0,
    executor: { id: 1008, name: '吴十', photo: '/avatar/user8.jpg' },
    createUser: { id: 1007, name: '周九', photo: '/avatar/user7.jpg' }
  },
  {
    id: 'task_008',
    title: '日志监控系统集成',
    description: '集成ELK日志监控方案',
    priority: 4,
    status: '9',
    deadline: '2026-04-20 18:00:00',
    emergenry: '紧急',
    color: '#f5222d',
    progress: 50,
    executor: { id: 1009, name: '郑一', photo: '/avatar/user9.jpg' },
    createUser: { id: 1008, name: '吴十', photo: '/avatar/user8.jpg' }
  }
];

/**
 * 关键任务统计 Mock 数据
 */
export const mockKeyTaskStats: KeyTaskStats = {
  all: 8,
  unAssign: 1,
  unStarted: 1,
  ongoing: 3,
  timeout: 1,
  completed: 1,
  paused: 1
};

/**
 * 获取关键任务列表 Mock 函数
 * @param params - 查询参数
 * @returns Promise<ApiResult<Task[]>>
 */
export async function fetchKeyTaskListMock(params: {
  status?: string;
  page?: number;
  pageSize?: number;
  priority?: string | number;
}): Promise<any> {
  let filteredList = [...mockKeyTaskList];

  // 按状态筛选
  if (params.status && params.status !== 'all') {
    filteredList = filteredList.filter(task => String(task.status) === params.status);
  }

  // 按优先级筛选
  if (params.priority) {
    const priorityNum = Number(params.priority);
    filteredList = filteredList.filter(task => Number(task.priority) >= priorityNum);
  }

  // 按优先级排序（高优先级在前）
  filteredList.sort((a, b) => {
    return (Number(b.priority) || 0) - (Number(a.priority) || 0);
  });

  const pageSize = params.pageSize || 10;
  const page = params.page || 1;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;

  return {
    code: 0,
    message: 'success',
    data: filteredList.slice(start, end),
    total: filteredList.length
  };
}

// ==================== 统计面板相关类型 ====================

/**
 * 雷达图数据项（API原始格式）
 */
export interface RadarItem {
  item: string;
  个人: number;
  团队: number;
  部门: number;
}

/**
 * 雷达图数据（转换后格式）
 */
export interface TransformedRadarData {
  name: string;
  personal: number;
  team: number;
  department: number;
}

/**
 * 雷达图统计配置
 */
export interface RadarStatConfig {
  /** 维度名称 */
  dimensions: string[];
  /** 最大值 */
  max?: number;
  /** 半径 */
  radius?: string;
  /** 是否显示图例 */
  showLegend?: boolean;
  /** 图例位置 */
  legendPosition?: 'top' | 'bottom' | 'left' | 'right';
}

/**
 * 统计卡片配置
 */
export interface StatCardConfig {
  id: string;
  label: string;
  value: number;
  unit?: string;
  prefix?: string;
  trend?: 'up' | 'down';
  trendValue?: number;
  color?: string;
  gradient?: string[];
}

/**
 * 统计面板配置项
 */
export interface StatisticalPanelConfig {
  /** 面板标题 */
  panelTitle?: string;
  /** 是否显示刷新按钮 */
  showRefresh?: boolean;
  /** 是否显示更多按钮 */
  showMore?: boolean;
  /** 雷达图配置 */
  radarConfig?: RadarStatConfig;
  /** 统计卡片配置 */
  statCards?: StatCardConfig[];
  /** 跳转链接 */
  moreLink?: string;
}

// ==================== 统计面板 Mock 数据 ====================

/**
 * 雷达图维度配置
 */
export const radarDimensions = ['项目管理', '任务完成', '流程效率', '协作沟通', '创新能力'];

/**
 * 雷达图 Mock 数据（API原始格式）
 */
export const mockRadarData: RadarItem[] = [
  { item: '项目管理', 个人: 70, 团队: 60, 部门: 50 },
  { item: '任务完成', 个人: 85, 团队: 75, 部门: 65 },
  { item: '流程效率', 个人: 75, 团队: 80, 部门: 70 },
  { item: '协作沟通', 个人: 80, 团队: 70, 部门: 60 },
  { item: '创新能力', 个人: 65, 团队: 55, 部门: 45 }
];

/**
 * 雷达图 Mock 数据（转换后格式）
 */
export const mockTransformedRadarData: TransformedRadarData[] = [
  { name: '项目管理', personal: 70, team: 60, department: 50 },
  { name: '任务完成', personal: 85, team: 75, department: 65 },
  { name: '流程效率', personal: 75, team: 80, department: 70 },
  { name: '协作沟通', personal: 80, team: 70, department: 60 },
  { name: '创新能力', personal: 65, team: 55, department: 45 }
];

/**
 * 统计卡片 Mock 数据
 */
export const mockStatisticalStatCards: StatCardConfig[] = [
  {
    id: '1',
    label: '项目总数',
    value: 25,
    unit: '个',
    trend: 'up',
    trendValue: 12.5,
    gradient: ['#667eea', '#764ba2']
  },
  {
    id: '2',
    label: '任务完成率',
    value: 86.5,
    unit: '%',
    trend: 'up',
    trendValue: 5.2,
    gradient: ['#f093fb', '#f5576c']
  },
  {
    id: '3',
    label: '流程效率',
    value: 92.3,
    unit: '%',
    trend: 'up',
    trendValue: 3.8,
    gradient: ['#4facfe', '#00f2fe']
  },
  {
    id: '4',
    label: '团队协作',
    value: 88.7,
    unit: '%',
    trend: 'down',
    trendValue: 2.1,
    gradient: ['#43e97b', '#38f9d7']
  }
];

// ==================== 统计面板 API 接口定义 ====================

/**
 * 获取雷达图统计数据
 * @returns Promise<ApiResult<RadarItem[]>>
 *
 * 请求示例：
 * GET /api/workplace/radar
 *
 * 响应示例：
 * {
 *   code: 0,
 *   message: 'success',
 *   result: [
 *     { item: '项目管理', '个人': 70, '团队': 60, '部门': 50 },
 *     { item: '任务完成', '个人': 85, '团队': 75, '部门': 65 },
 *     ...
 *   ]
 * }
 */
export async function fetchRadarData(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    result: mockRadarData
  };
}

/**
 * 转换雷达图数据格式
 * @param apiData - API返回的原始数据
 * @returns 转换后的雷达图数据
 */
export function transformRadarData(apiData: RadarItem[]): TransformedRadarData[] {
  return apiData.map(item => ({
    name: item.item,
    personal: item['个人'],
    team: item['团队'],
    department: item['部门']
  }));
}

/**
 * 获取统计卡片数据
 * @returns Promise<ApiResult<StatCardConfig[]>>
 */
export async function fetchStatisticalStatCards(): Promise<any> {
  return {
    code: 0,
    message: 'success',
    data: mockStatisticalStatCards
  };
}

// ==================== 值班管理面板 Mock 数据 ====================

/**
 * 值班记录 Mock 数据生成函数
 * @param year 年份
 * @param month 月份
 * @returns 值班记录数组
 */
export function mockDutyList(year: number, month: number): any[] {
  const records: DutyRecord[] = [];
  const daysInMonth = new Date(year, month, 0).getDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const isWeekend = new Date(year, month - 1, day).getDay() === 0 || new Date(year, month - 1, day).getDay() === 6;

    // 白班记录
    records.push({
      id: `duty_day_${dateStr}`,
      date: dateStr,
      type: 'day',
      typeText: '白班',
      leaderList: [
        {
          id: 1001 + (day % 5),
          name: ['张三', '李四', '王五', '赵六', '钱七'][day % 5],
          photo: `/avatar/user${(day % 5) + 1}.jpg`
        }
      ],
      ontudyList: [
        { id: 2001 + day, name: `员工${day}A`, photo: `/avatar/user${(day % 8) + 1}.jpg` },
        { id: 2002 + day, name: `员工${day}B`, photo: `/avatar/user${((day + 1) % 8) + 1}.jpg` },
        { id: 2003 + day, name: `员工${day}C`, photo: `/avatar/user${((day + 2) % 8) + 1}.jpg` }
      ],
      isEdit: isWeekend ? 0 : 1,
      status: 'normal'
    });

    // 夜班记录（跳过周末）
    if (!isWeekend) {
      records.push({
        id: `duty_night_${dateStr}`,
        date: dateStr,
        type: 'night',
        typeText: '夜班',
        leaderList: [
          {
            id: 3001 + (day % 5),
            name: ['孙七', '周八', '吴九', '郑十', '冯一'][(day + 2) % 5],
            photo: `/avatar/user${((day + 2) % 8) + 1}.jpg`
          }
        ],
        ontudyList: [
          { id: 4001 + day, name: `夜班${day}A`, photo: `/avatar/user${((day + 3) % 8) + 1}.jpg` },
          { id: 4002 + day, name: `夜班${day}B`, photo: `/avatar/user${((day + 4) % 8) + 1}.jpg` }
        ],
        isEdit: 1,
        status: 'normal'
      });
    }
  }

  return records;
}

/**
 * 值班统计 Mock 数据生成函数
 * @param records 值班记录列表
 * @returns 统计数据
 */
export function mockDutyStatistics(records: any[]): any {
  return {
    total: records.length,
    dayShift: records.filter((r: any) => r.type === 'day').length,
    nightShift: records.filter((r: any) => r.type === 'night').length,
    abnormal: records.filter((r: any) => r.status === 'abnormal').length
  };
}

/**
 * 今日用餐记录 Mock 数据生成函数
 * 模拟已订午餐的情况
 */
export function mockMealOrder(): any {
  const now = new Date();
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTotalMinutes = currentHour * 60 + currentMinute;

  // 午餐截止时间是09:30（570分钟），晚餐截止时间是16:30（990分钟）
  const lunchDeadlineMinutes = 9 * 60 + 30;
  const dinnerDeadlineMinutes = 16 * 60 + 30;

  return {
    id: 'meal_order_today',
    haveLunch: currentTotalMinutes < lunchDeadlineMinutes ? 1 : null, // 午餐未订
    haveDinner: currentTotalMinutes < dinnerDeadlineMinutes ? null : undefined, // 晚餐未订
    endLunchTime: '09:30',
    endDinnerTime: '16:30',
    date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  };
}

/**
 * 用餐统计 Mock 数据生成函数
 */
export function mockMealStatistics(): any {
  return {
    lunch: {
      ordered: 45,
      notOrdered: 12
    },
    dinner: {
      ordered: 38,
      notOrdered: 19
    }
  };
}

/**
 * 用餐配置 Mock 数据生成函数
 */
export function mockMealConfig(): any {
  return {
    id: 'meal_config_001',
    enableLunch: true,
    enableDinner: true,
    lunchDeadline: '09:30',
    dinnerDeadline: '16:30',
    remarks: '请在截止时间前完成订餐，如需取消请联系行政人员',
    lunchFee: 15,
    dinnerFee: 20
  };
}
