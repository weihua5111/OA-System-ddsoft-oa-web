/**
 * 门户首页面板本地 Mock 数据
 *
 * 背景：20261128 旧项目模块（/project/*、/portal/portal/project-*）整体下线，
 * 原 panels/mock-data.ts 随之删除。门户首页的公告、用餐两个面板仍依赖其中的
 * 公告假数据与用餐假配置，故把这两块数据迁移到面板目录内独立维护。
 *
 * @author chenweihua
 * @since 2026-11-28
 */

/** 公告类型：公告 / 活动 / 新闻 */
export type NoticeType = 'notice' | 'activity' | 'news';

/** 公告列表项 */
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

/** 公告面板演示数据（后端未接入时兜底展示） */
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
 * 今日用餐记录演示数据
 * 按当前时间判断午餐/晚餐是否已过截止时间，保证面板状态自然
 */
export function mockMealOrder(): any {
  const now = new Date();
  const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();
  // 午餐截止 09:30，晚餐截止 16:30
  const lunchDeadlineMinutes = 9 * 60 + 30;
  const dinnerDeadlineMinutes = 16 * 60 + 30;

  return {
    id: 'meal_order_today',
    haveLunch: currentTotalMinutes < lunchDeadlineMinutes ? 1 : null,
    haveDinner: currentTotalMinutes < dinnerDeadlineMinutes ? null : undefined,
    endLunchTime: '09:30',
    endDinnerTime: '16:30',
    date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  };
}

/** 用餐统计演示数据 */
export function mockMealStatistics(): any {
  return {
    lunch: { ordered: 45, notOrdered: 12 },
    dinner: { ordered: 38, notOrdered: 19 }
  };
}

/** 用餐配置演示数据 */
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
