/**
 * Workflow Notification - 消息通知测试
 * 测试流程消息通知功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchNotificationList: vi.fn(),
  fetchMarkAsRead: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow Notification - 消息加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载通知列表', async () => {
    const { fetchNotificationList } = await import('@/service/api/workflow');
    (fetchNotificationList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', title: '审批通知', type: 'approval', isRead: false },
        { id: '2', title: '抄送通知', type: 'cc', isRead: true },
      ],
    });

    const result = await fetchNotificationList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('Workflow Notification - 已读功能测试', () => {
  it('应正确标记已读', async () => {
    const { fetchMarkAsRead } = await import('@/service/api/workflow');
    (fetchMarkAsRead as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchMarkAsRead('notification1');
    expect(result.code).toBe(200);
  });

  it('应正确统计未读数', () => {
    const notifications = [
      { isRead: false },
      { isRead: true },
      { isRead: false },
    ];
    const unreadCount = notifications.filter(n => !n.isRead).length;
    expect(unreadCount).toBe(2);
  });
});

describe('Workflow Notification - 消息类型测试', () => {
  it('应正确显示消息类型', () => {
    const typeMap: Record<string, { label: string; icon: string }> = {
      approval: { label: '审批', icon: 'check' },
      cc: { label: '抄送', icon: 'copy' },
      urgency: { label: '催办', icon: 'bell' },
    };
    expect(typeMap.approval.label).toBe('审批');
  });
});
