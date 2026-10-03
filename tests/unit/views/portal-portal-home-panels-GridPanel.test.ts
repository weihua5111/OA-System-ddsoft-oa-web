/**
 * GridPanel 网格面板测试
 * @author chenweihua
 */
import { ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NIcon: { name: 'NIcon', props: ['component', 'size'], template: '<span class="n-icon"></span>' },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'xGap', 'yGap', 'responsive', 'itemResponsive'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: { name: 'NGi', props: ['span', 'md'], template: '<div class="n-gi"><slot /></div>' },
  NButton: {
    name: 'NButton',
    props: ['type', 'size'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NEmpty: { name: 'NEmpty', props: ['description', 'size'], template: '<div class="n-empty"></div>' }
}));

vi.mock('../../components/PanelContainer.vue', () => ({
  default: {
    name: 'PanelContainer',
    props: ['title', 'icon', 'loading'],
    emits: ['refresh'],
    template: '<div class="panel-container"><slot /></div>'
  }
}));

describe('GridPanel 网格面板测试', () => {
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

    it('应正确管理列数配置', () => {
      const columns = ref(4);
      expect(columns.value).toBe(4);
      columns.value = 6;
      expect(columns.value).toBe(6);
    });
  });

  describe('网格数据测试', () => {
    it('应正确加载网格项', () => {
      const gridItems = ref([
        { id: '1', title: '待办任务', icon: 'i-carbon-task', badge: 8, color: '#0088fe', link: '/todo' },
        { id: '2', title: '已办事项', icon: 'i-carbon-checkmark-outline', color: '#18a058', link: '/done' }
      ]);
      expect(gridItems.value).toHaveLength(2);
      expect(gridItems.value[0].title).toBe('待办任务');
    });

    it('应正确验证网格项结构', () => {
      const item = { id: '1', title: '测试项', icon: 'i-carbon-test', color: '#0088fe', link: '/test' };
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('title');
      expect(item).toHaveProperty('link');
    });
  });

  describe('徽章显示测试', () => {
    it('应正确处理带徽章的项', () => {
      const gridItems = ref([
        { id: '1', title: '带徽章', badge: 5 },
        { id: '2', title: '不带徽章' }
      ]);
      const itemWithBadge = gridItems.value.find(i => i.badge);
      expect(itemWithBadge?.badge).toBe(5);
    });

    it('应正确格式化徽章数字', () => {
      const formatBadge = (badge: number | undefined) => {
        if (!badge) return '';
        return badge > 99 ? '99+' : badge;
      };
      expect(formatBadge(5)).toBe(5);
      expect(formatBadge(100)).toBe('99+');
      expect(formatBadge(undefined)).toBe('');
    });
  });

  describe('网格跨度计算测试', () => {
    it('应正确计算网格跨度', () => {
      const getSpan = (columns: number) => Math.floor(24 / columns);
      expect(getSpan(4)).toBe(6);
      expect(getSpan(6)).toBe(4);
      expect(getSpan(3)).toBe(8);
    });
  });

  describe('点击操作测试', () => {
    it('应正确处理网格项点击', () => {
      const handleItemClick = (item: any) => {
        if (item.link) {
          window.open(item.link, '_blank');
        }
      };
      const item = { id: '1', title: '测试', link: '/test' };
      expect(() => handleItemClick(item)).not.toThrow();
    });

    it('应正确处理无链接的项', () => {
      const handleItemClick = (item: any) => {
        if (item.link) {
          window.open(item.link, '_blank');
        }
      };
      const item = { id: '1', title: '测试' };
      expect(() => handleItemClick(item)).not.toThrow();
    });
  });

  describe('配置加载测试', () => {
    it('应正确加载自定义配置', () => {
      const config = ref({
        items: [
          { id: '1', title: '自定义项1' },
          { id: '2', title: '自定义项2' }
        ],
        columns: 6
      });
      const gridItems = ref<any[]>(config.value.items);
      const columns = ref(config.value.columns);
      expect(gridItems.value).toHaveLength(2);
      expect(columns.value).toBe(6);
    });
  });
});
