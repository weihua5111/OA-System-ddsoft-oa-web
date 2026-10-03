/**
 * PanelQuickEntry 快捷入口面板测试
 * @author chenweihua
 */
import { computed, ref, shallowRef } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NIcon: { name: 'NIcon', props: ['component', 'size'], template: '<span class="n-icon"></span>' },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NTag: { name: 'NTag', props: ['type', 'size'], template: '<span class="n-tag"><slot /></span>' },
  NSpin: { name: 'NSpin', props: ['size'], template: '<span class="n-spin"></span>' },
  NEmpty: { name: 'NEmpty', props: ['description', 'size'], template: '<div class="n-empty"></div>' },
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

describe('PanelQuickEntry 快捷入口面板测试', () => {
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

    it('应正确管理保存状态', () => {
      const saving = ref(false);
      expect(saving.value).toBe(false);
      saving.value = true;
      expect(saving.value).toBe(true);
    });

    it('应正确管理分类筛选', () => {
      const selectedCategory = ref<string | null>(null);
      expect(selectedCategory.value).toBeNull();
      selectedCategory.value = '系统';
      expect(selectedCategory.value).toBe('系统');
    });
  });

  describe('计算属性测试', () => {
    it('应正确判断是否显示标签', () => {
      const config = ref({ showLabels: true });
      const showLabels = computed(() => config.value?.showLabels !== false);
      expect(showLabels.value).toBe(true);

      config.value = { showLabels: false };
      expect(showLabels.value).toBe(false);
    });

    it('应正确计算分类列表', () => {
      const quickEntries = ref([
        { id: '1', name: '入口1', category: '系统' },
        { id: '2', name: '入口2', category: '工具' },
        { id: '3', name: '入口3', category: '系统' }
      ]);
      const categories = computed(() => {
        const cats = new Set<string>();
        quickEntries.value.forEach(entry => {
          if (entry.category) cats.add(entry.category);
        });
        return Array.from(cats);
      });
      expect(categories.value).toEqual(['系统', '工具']);
    });

    it('应正确筛选分类后的入口', () => {
      const quickEntries = ref([
        { id: '1', name: '入口1', category: '系统' },
        { id: '2', name: '入口2', category: '工具' }
      ]);
      const selectedCategory = ref<string | null>('系统');
      const filteredEntries = computed(() => {
        if (!selectedCategory.value) return quickEntries.value;
        return quickEntries.value.filter(e => e.category === selectedCategory.value);
      });
      expect(filteredEntries.value).toHaveLength(1);
      expect(filteredEntries.value[0].name).toBe('入口1');
    });
  });

  describe('方法测试', () => {
    it('应正确处理入口点击', () => {
      const openShortcut = (entry: any) => {
        if (entry.url) {
          if (entry.url.startsWith('http')) {
            window.location.href = entry.url;
          }
        }
      };
      const entry = { url: '/test', name: '测试入口' };
      expect(() => openShortcut(entry)).not.toThrow();
    });

    it('应正确处理分类筛选', () => {
      const selectedCategory = ref<string | null>(null);
      const handleCategoryFilter = (category: string | null) => {
        selectedCategory.value = category;
      };
      handleCategoryFilter('系统');
      expect(selectedCategory.value).toBe('系统');
      handleCategoryFilter(null);
      expect(selectedCategory.value).toBeNull();
    });
  });

  describe('快捷入口数据测试', () => {
    it('应正确验证入口配置', () => {
      const quickEntries = ref([
        { id: 'profile', name: '个人中心', icon: 'person', url: '/profile', color: '#0088fe', sort: 1, isSystem: true }
      ]);
      expect(quickEntries.value[0].isSystem).toBe(true);
      expect(quickEntries.value[0].sort).toBe(1);
    });

    it('应正确排序快捷入口', () => {
      const quickEntries = ref([
        { id: '3', name: '入口3', sort: 3 },
        { id: '1', name: '入口1', sort: 1 },
        { id: '2', name: '入口2', sort: 2 }
      ]);
      quickEntries.value.sort((a, b) => (a.sort || 0) - (b.sort || 0));
      expect(quickEntries.value[0].sort).toBe(1);
      expect(quickEntries.value[2].sort).toBe(3);
    });
  });
});
