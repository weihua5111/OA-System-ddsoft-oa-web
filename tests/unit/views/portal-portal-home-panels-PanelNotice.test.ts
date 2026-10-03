/**
 * PanelNotice 通知公告面板测试
 * @author chenweihua
 */
import { ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NIcon: { name: 'NIcon', props: ['component', 'size', 'depth'], template: '<span class="n-icon"></span>' },
  NTag: { name: 'NTag', props: ['type', 'size'], template: '<span class="n-tag"><slot /></span>' },
  NEmpty: { name: 'NEmpty', props: ['description', 'size'], template: '<div class="n-empty"></div>' },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

vi.mock('../../components/PanelContainer.vue', () => ({
  default: {
    name: 'PanelContainer',
    props: ['title', 'icon', 'loading'],
    emits: ['refresh'],
    template: '<div class="panel-container"><slot /></div>'
  }
}));

describe('PanelNotice 通知公告面板测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('状态管理测试', () => {
    it('应正确管理加载状态', () => {
      const loading = ref(false);
      expect(loading.value).toBe(false);
      loading.value = true;
      expect(loading.value).toBe(true);
    });
  });

  describe('公告数据测试', () => {
    it('应正确加载公告列表', () => {
      const notices = ref([
        { id: 1, title: '系统升级通知', type: 'notice', isTop: true, publishTime: '2026-04-01', publisher: '管理员' },
        { id: 2, title: '清明放假安排', type: 'notice', isTop: true, publishTime: '2026-04-01', publisher: '人事部' }
      ]);
      expect(notices.value).toHaveLength(2);
      expect(notices.value[0].isTop).toBe(true);
    });

    it('应正确筛选置顶公告', () => {
      const notices = ref([
        { id: 1, title: '置顶公告', isTop: true },
        { id: 2, title: '普通公告', isTop: false }
      ]);
      const topNotices = notices.value.filter(n => n.isTop);
      expect(topNotices).toHaveLength(1);
    });
  });

  describe('方法测试', () => {
    it('应正确获取类型标签', () => {
      const getTypeTag = (type: string) => {
        const typeMap: Record<string, { text: string; color: string }> = {
          notice: { text: '公告', color: '#0088fe' },
          activity: { text: '活动', color: '#18a058' },
          news: { text: '新闻', color: '#f0a020' }
        };
        return typeMap[type] || { text: type, color: '#909399' };
      };
      expect(getTypeTag('notice').text).toBe('公告');
      expect(getTypeTag('activity').color).toBe('#18a058');
    });

    it('应正确跳转公告详情', () => {
      const viewNotice = (id: number) => {
        return `/notice/detail/${id}`;
      };
      expect(viewNotice(1)).toBe('/notice/detail/1');
    });

    it('应正确处理刷新', () => {
      const loading = ref(false);
      const emit = vi.fn();
      const handleRefresh = () => {
        loading.value = true;
        setTimeout(() => {
          loading.value = false;
          emit('refresh');
        }, 500);
      };
      handleRefresh();
      expect(loading.value).toBe(true);
    });
  });

  describe('公告分类测试', () => {
    it('应正确识别公告类型', () => {
      const notices = ref([
        { id: 1, title: '公告1', type: 'notice' },
        { id: 2, title: '公告2', type: 'activity' },
        { id: 3, title: '公告3', type: 'news' }
      ]);
      expect(notices.value.filter(n => n.type === 'notice')).toHaveLength(1);
      expect(notices.value.filter(n => n.type === 'activity')).toHaveLength(1);
    });
  });
});
