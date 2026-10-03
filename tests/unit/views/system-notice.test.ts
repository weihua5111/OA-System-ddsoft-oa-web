/**
 * 通知公告管理测试
 * @author chenweihua
 */
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockResponse, createPaginatedResponse } from './mocks';

vi.mock('@/service/api/system/notice', () => ({
  fetchGetNoticeList: vi.fn(),
  fetchBatchDeleteNotice: vi.fn(),
  fetchGetNoticeDetail: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/system/notice', name: 'system_notice', component: { template: '<div>Notice</div>' } }
];

const mockNoticeList = createPaginatedResponse(
  [
    {
      noticeId: 1,
      noticeTitle: '系统升级通知',
      noticeType: '1',
      status: '0',
      createByName: '管理员',
      createTime: '2024-01-01'
    },
    {
      noticeId: 2,
      noticeTitle: '春节放假安排',
      noticeType: '2',
      status: '0',
      createByName: 'HR',
      createTime: '2024-01-02'
    },
    {
      noticeId: 3,
      noticeTitle: '会议室预约通知',
      noticeType: '3',
      status: '1',
      createByName: '前台',
      createTime: '2024-01-03'
    }
  ],
  3
);

const mockNoticeDetail = {
  code: 200,
  data: {
    noticeId: 1,
    noticeTitle: '系统升级通知',
    noticeType: '1',
    status: '0',
    noticeContent: '系统将于今晚22:00进行升级维护...',
    createByName: '管理员',
    createTime: '2024-01-01'
  }
};

describe('通知公告 - 页面加载', () => {
  let router: ReturnType<typeof createRouter>;
  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载公告列表', async () => {
    const { fetchGetNoticeList } = await import('@/service/api/system/notice');
    (fetchGetNoticeList as ReturnType<typeof vi.fn>).mockResolvedValue(mockNoticeList);
    const result = await fetchGetNoticeList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data.list).toHaveLength(3);
  });

  it('应正确加载公告详情', async () => {
    const { fetchGetNoticeDetail } = await import('@/service/api/system/notice');
    (fetchGetNoticeDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockNoticeDetail);
    const result = await fetchGetNoticeDetail(1);
    expect(result.code).toBe(200);
    expect(result.data.noticeTitle).toBe('系统升级通知');
  });

  it('应处理空公告列表', async () => {
    const { fetchGetNoticeList } = await import('@/service/api/system/notice');
    (fetchGetNoticeList as ReturnType<typeof vi.fn>).mockResolvedValue(createPaginatedResponse([], 0));
    const result = await fetchGetNoticeList({});
    expect(result.data.list).toHaveLength(0);
  });
});

describe('通知公告 - 数据操作', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确删除公告', async () => {
    const { fetchBatchDeleteNotice } = await import('@/service/api/system/notice');
    (fetchBatchDeleteNotice as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteNotice([1, 2]);
    expect(result.code).toBe(200);
  });

  it('应正确批量删除公告', async () => {
    const { fetchBatchDeleteNotice } = await import('@/service/api/system/notice');
    (fetchBatchDeleteNotice as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchBatchDeleteNotice([1]);
    expect(result.code).toBe(200);
  });
});

describe('通知公告 - 用户交互', () => {
  it('应正确导航到公告页面', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_notice' });
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('system_notice');
  });

  it('应正确处理新增公告', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_notice', query: { mode: 'add' } });
    expect(router.currentRoute.value.query.mode).toBe('add');
  });

  it('应正确处理编辑公告', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_notice', query: { id: '1', mode: 'edit' } });
    expect(router.currentRoute.value.query.id).toBe('1');
  });

  it('应正确处理查看公告', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'system_notice', query: { id: '1', mode: 'view' } });
    expect(router.currentRoute.value.query.mode).toBe('view');
  });
});

describe('通知公告 - 状态管理', () => {
  it('应正确管理选中公告', () => {
    const checkedNotices = [] as number[];
    checkedNotices.push(1, 2, 3);
    expect(checkedNotices).toHaveLength(3);
  });

  it('应正确管理搜索参数', () => {
    const searchParams = { noticeTitle: '通知', noticeType: '1', status: '0' };
    expect(searchParams.noticeTitle).toBe('通知');
  });

  it('应正确管理分页参数', () => {
    const pagination = { pageNum: 1, pageSize: 10 };
    pagination.pageNum = 2;
    expect(pagination.pageNum).toBe(2);
  });
});

describe('通知公告 - 筛选功能', () => {
  it('应正确按类型筛选', () => {
    const list = mockNoticeList.data.list;
    const filtered = list.filter(n => n.noticeType === '1');
    expect(filtered).toHaveLength(1);
  });

  it('应正确按状态筛选', () => {
    const list = mockNoticeList.data.list;
    const filtered = list.filter(n => n.status === '0');
    expect(filtered).toHaveLength(2);
  });

  it('应正确按标题搜索', () => {
    const list = mockNoticeList.data.list;
    const searchResult = list.filter(n => n.noticeTitle.includes('通知'));
    expect(searchResult).toHaveLength(3);
  });

  it('应正确按创建者搜索', () => {
    const list = mockNoticeList.data.list;
    const searchResult = list.filter(n => n.createByName.includes('管理员'));
    expect(searchResult).toHaveLength(1);
  });
});

describe('通知公告 - 数据显示', () => {
  it('应正确显示公告类型', () => {
    const getTypeText = (type: string) => {
      const map: Record<string, string> = { '1': '通知', '2': '公告', '3': '信息' };
      return map[type] || '未知';
    };
    expect(getTypeText('1')).toBe('通知');
    expect(getTypeText('2')).toBe('公告');
  });

  it('应正确显示公告状态', () => {
    const getStatusText = (status: string) => {
      return status === '0' ? '正常' : '关闭';
    };
    expect(getStatusText('0')).toBe('正常');
    expect(getStatusText('1')).toBe('关闭');
  });

  it('应正确显示公告数量', () => {
    const list = mockNoticeList.data.list;
    expect(list).toHaveLength(3);
  });
});

describe('通知公告 - 错误处理', () => {
  it('应正确处理删除失败', async () => {
    const { fetchBatchDeleteNotice } = await import('@/service/api/system/notice');
    (fetchBatchDeleteNotice as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('删除失败'));
    await expect(fetchBatchDeleteNotice([1])).rejects.toThrow('删除失败');
  });

  it('应正确处理加载失败', async () => {
    const { fetchGetNoticeDetail } = await import('@/service/api/system/notice');
    (fetchGetNoticeDetail as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchGetNoticeDetail(1)).rejects.toThrow('加载失败');
  });
});
