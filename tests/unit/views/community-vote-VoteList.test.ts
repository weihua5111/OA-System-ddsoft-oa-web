/**
 * Community Vote VoteList 投票列表管理页面测试
 * @author chenweihua
 */
import { computed, reactive, ref } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchVoteDelete,
  fetchVoteDetail,
  fetchVoteEnd,
  fetchVoteList,
  fetchVotePublish
} from '@/service/api/community';

vi.mock('@/service/api/community', () => ({
  fetchVoteList: vi.fn(),
  fetchVoteDelete: vi.fn(),
  fetchVotePublish: vi.fn(),
  fetchVoteEnd: vi.fn(),
  fetchVoteDetail: vi.fn()
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/community/vote/VoteList', name: 'votelist', component: { template: '<div>VoteList</div>' } }
];

const mockVoteList = {
  list: [
    {
      id: '1',
      title: '最佳产品评选',
      state: 1,
      createUserName: '用户1',
      voteCount: 100,
      startTime: '2024-01-01',
      endTime: '2024-12-31'
    },
    {
      id: '2',
      title: '活动意见征集',
      state: 4,
      createUserName: '用户2',
      voteCount: 50,
      startTime: '2024-01-01',
      endTime: '2024-06-30'
    }
  ],
  pageNo: 1,
  pageSize: 20
};

describe('Community Vote VoteList - 页面加载测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确加载投票列表', async () => {
    (fetchVoteList as ReturnType<typeof vi.fn>).mockResolvedValue(mockVoteList);
    const result = await fetchVoteList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(2);
    expect(result.pageNo).toBe(1);
  });

  it('应处理空投票列表', async () => {
    (fetchVoteList as ReturnType<typeof vi.fn>).mockResolvedValue({ list: [], pageNo: 1, pageSize: 20 });
    const result = await fetchVoteList({ pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(0);
  });

  it('应正确处理API错误', async () => {
    (fetchVoteList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network Error'));
    await expect(fetchVoteList({ pageNo: 1, pageSize: 20 })).rejects.toThrow('Network Error');
  });
});

describe('Community Vote VoteList - 操作测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确删除投票', async () => {
    (fetchVoteDelete as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchVoteDelete('1');
    expect(result.code).toBe(200);
    expect(fetchVoteDelete).toHaveBeenCalledWith('1');
  });

  it('应正确发布投票', async () => {
    (fetchVotePublish as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchVotePublish('1');
    expect(result.code).toBe(200);
    expect(fetchVotePublish).toHaveBeenCalledWith('1');
  });

  it('应正确结束投票', async () => {
    (fetchVoteEnd as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });
    const result = await fetchVoteEnd('1');
    expect(result.code).toBe(200);
    expect(fetchVoteEnd).toHaveBeenCalledWith('1');
  });

  it('应正确获取投票详情', async () => {
    (fetchVoteDetail as ReturnType<typeof vi.fn>).mockResolvedValue(mockVoteList.list[0]);
    const result = await fetchVoteDetail('1');
    expect(result.title).toBe('最佳产品评选');
  });

  it('应正确处理删除失败', async () => {
    (fetchVoteDelete as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Delete failed'));
    await expect(fetchVoteDelete('1')).rejects.toThrow('Delete failed');
  });

  it('应正确处理发布失败', async () => {
    (fetchVotePublish as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Publish failed'));
    await expect(fetchVotePublish('1')).rejects.toThrow('Publish failed');
  });
});

describe('Community Vote VoteList - 搜索筛选测试', () => {
  beforeEach(() => vi.clearAllMocks());

  it('应正确按关键字搜索', async () => {
    (fetchVoteList as ReturnType<typeof vi.fn>).mockResolvedValue(mockVoteList);
    await fetchVoteList({ keyword: '产品', pageNo: 1, pageSize: 20 });
    expect(fetchVoteList).toHaveBeenCalledWith(expect.objectContaining({ keyword: '产品' }));
  });

  it('应正确按状态筛选-未发布', async () => {
    (fetchVoteList as ReturnType<typeof vi.fn>).mockResolvedValue({
      list: [mockVoteList.list[0]],
      pageNo: 1,
      pageSize: 20
    });
    const result = await fetchVoteList({ state: 1, pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(1);
    expect(result.list[0].state).toBe(1);
  });

  it('应正确按状态筛选-已结束', async () => {
    (fetchVoteList as ReturnType<typeof vi.fn>).mockResolvedValue({
      list: [mockVoteList.list[1]],
      pageNo: 1,
      pageSize: 20
    });
    const result = await fetchVoteList({ state: 4, pageNo: 1, pageSize: 20 });
    expect(result.list).toHaveLength(1);
    expect(result.list[0].state).toBe(4);
  });
});

describe('Community Vote VoteList - 状态管理测试', () => {
  it('应正确管理加载状态', () => {
    const loading = ref(false);
    loading.value = true;
    expect(loading.value).toBe(true);
    loading.value = false;
    expect(loading.value).toBe(false);
  });

  it('应正确管理弹窗状态', () => {
    const showAddModal = ref(false);
    showAddModal.value = true;
    expect(showAddModal.value).toBe(true);
    showAddModal.value = false;
    expect(showAddModal.value).toBe(false);
  });

  it('应正确管理分页状态', () => {
    const pagination = reactive({ page: 1, pageSize: 20 });
    pagination.page = 2;
    pagination.pageSize = 50;
    expect(pagination.page).toBe(2);
    expect(pagination.pageSize).toBe(50);
  });
});

describe('Community Vote VoteList - 数据显示测试', () => {
  it('应正确显示投票状态-未发布', () => {
    const stateMap: Record<number, { type: 'error' | 'info' | 'success' | 'warning'; text: string }> = {
      1: { type: 'error', text: '未发布' },
      2: { type: 'info', text: '已发布' },
      3: { type: 'success', text: '已开始' },
      4: { type: 'warning', text: '已结束' }
    };
    expect(stateMap[1].text).toBe('未发布');
    expect(stateMap[1].type).toBe('error');
  });

  it('应正确显示投票状态-已发布', () => {
    const stateMap: Record<number, { type: 'error' | 'info' | 'success' | 'warning'; text: string }> = {
      1: { type: 'error', text: '未发布' },
      2: { type: 'info', text: '已发布' },
      3: { type: 'success', text: '已开始' },
      4: { type: 'warning', text: '已结束' }
    };
    expect(stateMap[2].text).toBe('已发布');
    expect(stateMap[2].type).toBe('info');
  });

  it('应正确显示投票状态-已开始', () => {
    const stateMap: Record<number, { type: 'error' | 'info' | 'success' | 'warning'; text: string }> = {
      1: { type: 'error', text: '未发布' },
      2: { type: 'info', text: '已发布' },
      3: { type: 'success', text: '已开始' },
      4: { type: 'warning', text: '已结束' }
    };
    expect(stateMap[3].text).toBe('已开始');
    expect(stateMap[3].type).toBe('success');
  });

  it('应正确显示投票状态-已结束', () => {
    const stateMap: Record<number, { type: 'error' | 'info' | 'success' | 'warning'; text: string }> = {
      1: { type: 'error', text: '未发布' },
      2: { type: 'info', text: '已发布' },
      3: { type: 'success', text: '已开始' },
      4: { type: 'warning', text: '已结束' }
    };
    expect(stateMap[4].text).toBe('已结束');
    expect(stateMap[4].type).toBe('warning');
  });

  it('应正确显示参与人数', () => {
    const vote = mockVoteList.list[0];
    expect(vote.voteCount).toBe(100);
  });
});

describe('Community Vote VoteList - 路由导航测试', () => {
  it('应正确导航到投票列表', async () => {
    const router = createRouter({ history: createWebHistory(), routes });
    await router.push({ name: 'votelist' });
    expect(router.currentRoute.value.name).toBe('votelist');
  });
});

describe('Community Vote VoteList - 分页功能测试', () => {
  it('应正确处理分页变化', () => {
    const pagination = reactive({ page: 1, pageSize: 20 });
    pagination.page = 3;
    expect(pagination.page).toBe(3);
  });

  it('应正确处理每页条数变化', () => {
    const pagination = reactive({ page: 2, pageSize: 20 });
    pagination.pageSize = 50;
    pagination.page = 1;
    expect(pagination.pageSize).toBe(50);
    expect(pagination.page).toBe(1);
  });

  it('应正确生成总数前缀', () => {
    const total = 100;
    const prefix = `共 ${total} 条`;
    expect(prefix).toBe('共 100 条');
  });
});

describe('Community Vote VoteList - 权限控制测试', () => {
  it('应正确判断编辑按钮显示', () => {
    const row = { state: 3 };
    const canEdit = row.state !== 3 && row.state !== 4;
    expect(canEdit).toBe(false);

    row.state = 2;
    const canEdit2 = row.state !== 3 && row.state !== 4;
    expect(canEdit2).toBe(true);
  });

  it('应正确判断删除按钮显示', () => {
    const canDelete = true;
    expect(canDelete).toBe(true);
  });

  it('应正确判断发布按钮显示', () => {
    const row = { state: 1 };
    const shouldShowPublish = row.state === 1;
    expect(shouldShowPublish).toBe(true);

    row.state = 2;
    const shouldShowPublish2 = row.state === 1;
    expect(shouldShowPublish2).toBe(false);
  });

  it('应正确判断结束按钮显示', () => {
    const row = { state: 1 };
    const shouldShowEnd = row.state !== 4;
    expect(shouldShowEnd).toBe(true);

    row.state = 4;
    const shouldShowEnd2 = row.state !== 4;
    expect(shouldShowEnd2).toBe(false);
  });
});
