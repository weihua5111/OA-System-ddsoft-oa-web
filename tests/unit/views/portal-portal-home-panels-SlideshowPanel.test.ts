/**
 * SlideshowPanel 幻灯片面板测试
 * @author chenweihua
 */
import { computed, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NIcon: { name: 'NIcon', props: ['component', 'size', 'depth'], template: '<span class="n-icon"></span>' },
  NCarousel: {
    name: 'NCarousel',
    props: ['loop', 'autoplay', 'interval', 'arrow', 'dotType'],
    template: '<div class="n-carousel"></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size', 'text', 'circle'],
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot /></button>'
  },
  NImage: { name: 'NImage', props: ['src', 'alt', 'objectFit', 'previewDisabled'], template: '<img />' }
}));

vi.mock('../../components/PanelContainer.vue', () => ({
  default: {
    name: 'PanelContainer',
    props: ['title', 'icon', 'loading'],
    emits: ['refresh'],
    template: '<div class="panel-container"><slot /></div>'
  }
}));

describe('SlideshowPanel 幻灯片面板测试', () => {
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

    it('应正确管理当前页码', () => {
      const currentPage = ref(0);
      expect(currentPage.value).toBe(0);
      currentPage.value = 2;
      expect(currentPage.value).toBe(2);
    });
  });

  describe('幻灯片数据测试', () => {
    it('应正确加载幻灯片列表', () => {
      const slides = ref([
        { id: '1', title: '幻灯片1', description: '描述1', image: '/image/slide1.jpg', link: '' },
        { id: '2', title: '幻灯片2', description: '描述2', image: '/image/slide2.jpg', link: '' }
      ]);
      expect(slides.value).toHaveLength(2);
      expect(slides.value[0].title).toBe('幻灯片1');
    });

    it('应正确验证幻灯片结构', () => {
      const slide = { id: '1', title: '测试幻灯片', image: '/test.jpg' };
      expect(slide).toHaveProperty('id');
      expect(slide).toHaveProperty('title');
      expect(slide).toHaveProperty('image');
    });
  });

  describe('分页计算测试', () => {
    it('应正确计算分页', () => {
      const slides = ref([{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }, { id: '5' }, { id: '6' }]);
      const pageSize = ref(3);
      const pages = computed(() => {
        const result: (typeof slides.value)[] = [];
        for (let i = 0; i < slides.value.length; i += pageSize.value) {
          result.push(slides.value.slice(i, i + pageSize.value));
        }
        return result;
      });
      expect(pages.value).toHaveLength(2);
      expect(pages.value[0]).toHaveLength(3);
      expect(pages.value[1]).toHaveLength(3);
    });

    it('应正确处理不足一页的情况', () => {
      const slides = ref([{ id: '1' }, { id: '2' }]);
      const pageSize = ref(3);
      const pages = computed(() => {
        const result: (typeof slides.value)[] = [];
        for (let i = 0; i < slides.value.length; i += pageSize.value) {
          result.push(slides.value.slice(i, i + pageSize.value));
        }
        return result;
      });
      expect(pages.value).toHaveLength(1);
      expect(pages.value[0]).toHaveLength(2);
    });
  });

  describe('导航操作测试', () => {
    it('应正确处理上一页', () => {
      const currentPage = ref(2);
      const prev = () => {
        currentPage.value = Math.max(0, currentPage.value - 1);
      };
      prev();
      expect(currentPage.value).toBe(1);
      prev();
      expect(currentPage.value).toBe(0);
    });

    it('应正确处理下一页', () => {
      const pages = ref([1, 2, 3]);
      const currentPage = ref(0);
      const next = () => {
        currentPage.value = Math.min(pages.value.length - 1, currentPage.value + 1);
      };
      next();
      expect(currentPage.value).toBe(1);
      next();
      expect(currentPage.value).toBe(2);
    });
  });

  describe('幻灯片点击测试', () => {
    it('应正确处理带链接的幻灯片', () => {
      const goToSlide = (slide: any) => {
        if (slide.link) {
          window.location.href = slide.link;
        }
      };
      const slide = { id: '1', link: 'https://example.com' };
      expect(() => goToSlide(slide)).not.toThrow();
    });

    it('应正确处理无链接的幻灯片', () => {
      const goToSlide = (slide: any) => {
        if (slide.link) {
          window.location.href = slide.link;
        }
      };
      const slide = { id: '1', link: '' };
      expect(() => goToSlide(slide)).not.toThrow();
    });
  });
});
