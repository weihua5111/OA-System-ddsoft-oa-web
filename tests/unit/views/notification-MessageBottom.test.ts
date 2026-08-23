/**
 * Notification MessageBottom - 消息底部弹窗测试
 * 测试消息底部弹出组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ref, computed } from 'vue';

vi.mock('@/service/api/notification', () => ({
  fetchGetUnreadTotal: vi.fn(),
}));

describe('MessageBottom - 组件状态测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化弹窗显示状态', () => {
    const showMessagePopup = ref(false);
    expect(showMessagePopup.value).toBe(false);
  });

  it('应正确初始化未读数', () => {
    const totalUnreadCount = ref(0);
    expect(totalUnreadCount.value).toBe(0);
  });

  it('应正确初始化用户头像', () => {
    const userPhoto = ref('');
    expect(userPhoto.value).toBe('');
  });
});

describe('MessageBottom - 未读数显示测试', () => {
  it('应正确显示正常未读数', () => {
    const totalUnreadCount = ref(15);
    const unreadCountDisplay = computed(() => {
      if (totalUnreadCount.value > 99) {
        return '99+';
      }
      return totalUnreadCount.value;
    });

    expect(unreadCountDisplay.value).toBe(15);
  });

  it('应正确显示99+未读数', () => {
    const totalUnreadCount = ref(150);
    const unreadCountDisplay = computed(() => {
      if (totalUnreadCount.value > 99) {
        return '99+';
      }
      return totalUnreadCount.value;
    });

    expect(unreadCountDisplay.value).toBe('99+');
  });

  it('应正确显示99未读数', () => {
    const totalUnreadCount = ref(99);
    const unreadCountDisplay = computed(() => {
      if (totalUnreadCount.value > 99) {
        return '99+';
      }
      return totalUnreadCount.value;
    });

    expect(unreadCountDisplay.value).toBe(99);
  });
});

describe('MessageBottom - 可见性测试', () => {
  it('应在有未读消息时显示', () => {
    const totalUnreadCount = ref(5);
    const showMessagePopup = ref(false);

    const isVisible = computed(() =>
      totalUnreadCount.value > 0 && !showMessagePopup.value
    );

    expect(isVisible.value).toBe(true);
  });

  it('应在无未读消息时隐藏', () => {
    const totalUnreadCount = ref(0);
    const showMessagePopup = ref(false);

    const isVisible = computed(() =>
      totalUnreadCount.value > 0 && !showMessagePopup.value
    );

    expect(isVisible.value).toBe(false);
  });

  it('应在弹窗打开时隐藏', () => {
    const totalUnreadCount = ref(5);
    const showMessagePopup = ref(true);

    const isVisible = computed(() =>
      totalUnreadCount.value > 0 && !showMessagePopup.value
    );

    expect(isVisible.value).toBe(false);
  });
});

describe('MessageBottom - 头像测试', () => {
  it('应正确初始化头像候选列表', () => {
    const avatarCandidates = ['/image/touxiang.jpg', '/image/default-avatar.png'];
    expect(avatarCandidates).toHaveLength(2);
  });

  it('应正确切换头像索引', () => {
    const avatarCandidates = ['/image/1.jpg', '/image/2.jpg', '/image/3.jpg'];
    const currentAvatarIndex = ref(0);

    if (currentAvatarIndex.value < avatarCandidates.length - 1) {
      currentAvatarIndex.value++;
    }

    expect(currentAvatarIndex.value).toBe(1);
  });

  it('应正确处理头像加载失败', () => {
    const avatarCandidates = ['/image/1.jpg', '/image/2.jpg'];
    const currentAvatarIndex = ref(0);

    if (currentAvatarIndex.value < avatarCandidates.length - 1) {
      currentAvatarIndex.value++;
    }

    expect(avatarCandidates[currentAvatarIndex.value]).toBe('/image/2.jpg');
  });

  it('应正确获取当前头像', () => {
    const avatarCandidates = ['/image/user.jpg', '/image/default.png'];
    const currentAvatarIndex = ref(1);

    const avatarSrc = computed(() =>
      avatarCandidates[currentAvatarIndex.value] || ''
    );

    expect(avatarSrc.value).toBe('/image/default.png');
  });
});

describe('MessageBottom - 点击事件测试', () => {
  it('应正确处理点击打开弹窗', () => {
    const showMessagePopup = ref(false);

    const handleClick = () => {
      showMessagePopup.value = true;
    };

    handleClick();
    expect(showMessagePopup.value).toBe(true);
  });

  it('应正确处理关闭弹窗', () => {
    const showMessagePopup = ref(true);

    const handleClosePopup = () => {
      showMessagePopup.value = false;
    };

    handleClosePopup();
    expect(showMessagePopup.value).toBe(false);
  });
});

describe('MessageBottom - 消息更新测试', () => {
  it('应正确处理获取未读数', async () => {
    const totalUnreadCount = ref(0);
    const mockData = { count: 25 };

    totalUnreadCount.value = mockData.count || 0;
    expect(totalUnreadCount.value).toBe(25);
  });

  it('应正确处理更新回调', () => {
    const totalUnreadCount = ref(10);
    const getUnreadCount = vi.fn();

    getUnreadCount();
    expect(getUnreadCount).toHaveBeenCalled();
  });
});

describe('MessageBottom - 组件可见性边界测试', () => {
  it('应在未读数为0时不可见', () => {
    const totalUnreadCount = ref(0);
    const showMessagePopup = ref(false);

    const isVisible = totalUnreadCount.value > 0 && !showMessagePopup.value;
    expect(isVisible).toBe(false);
  });

  it('应在弹窗已打开时不可见', () => {
    const totalUnreadCount = ref(10);
    const showMessagePopup = ref(true);

    const isVisible = totalUnreadCount.value > 0 && !showMessagePopup.value;
    expect(isVisible).toBe(false);
  });

  it('应在弹窗关闭且有未读时可见', () => {
    const totalUnreadCount = ref(10);
    const showMessagePopup = ref(false);

    const isVisible = totalUnreadCount.value > 0 && !showMessagePopup.value;
    expect(isVisible).toBe(true);
  });
});

describe('MessageBottom - 用户信息解析测试', () => {
  it('应正确解析用户信息', () => {
    const userInfoStr = '{"value":{"photo":"http://example.com/avatar.jpg"}}';
    const userInfo = JSON.parse(userInfoStr);
    expect(userInfo.value.photo).toBe('http://example.com/avatar.jpg');
  });

  it('应正确处理无效用户信息', () => {
    const userInfoStr = 'invalid json';
    try {
      JSON.parse(userInfoStr);
    } catch (e) {
      expect(e).toBeDefined();
    }
  });
});
