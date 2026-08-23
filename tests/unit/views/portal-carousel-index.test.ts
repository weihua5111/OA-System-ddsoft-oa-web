/**
 * 轮播图管理页面 测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import CarouselIndex from '@/views/portal/carousel/index.vue';

vi.mock('@/service/api/carousel', () => ({
  fetchCarouselList: vi.fn(),
  fetchCarouselDetail: vi.fn(),
  saveCarousel: vi.fn(),
  deleteCarousel: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('CarouselIndex - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示页面标题', () => {
    expect(wrapper.find('.page-title, h1').exists()).toBe(true);
  });

  it('应该初始化加载状态', () => {
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('CarouselIndex - 数据加载', () => {
  it('应该正确加载轮播图列表', async () => {
    const mockList = [
      { id: 1, title: '轮播图1', status: 1 },
      { id: 2, title: '轮播图2', status: 1 }
    ];
    const { fetchCarouselList } = await import('@/service/api/carousel');
    fetchCarouselList.mockResolvedValue({ data: mockList });
    
    const wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    await flushPromises();
    expect(wrapper.vm.carouselList).toHaveLength(2);
  });

  it('应该处理加载错误', async () => {
    const { fetchCarouselList } = await import('@/service/api/carousel');
    fetchCarouselList.mockRejectedValue(new Error('加载失败'));
    
    const wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    await flushPromises();
    expect(wrapper.vm.carouselList).toHaveLength(0);
  });
});

describe('CarouselIndex - 轮播图操作', () => {
  it('应该打开新建弹窗', () => {
    const wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    wrapper.vm.handleAdd();
    expect(wrapper.vm.modalVisible).toBe(true);
  });

  it('应该打开编辑弹窗', async () => {
    const mockItem = { id: 1, title: '轮播图1' };
    const { fetchCarouselDetail } = await import('@/service/api/carousel');
    fetchCarouselDetail.mockResolvedValue({ data: mockItem });
    
    const wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    await flushPromises();
    await wrapper.vm.handleEdit(mockItem);
    expect(wrapper.vm.modalVisible).toBe(true);
  });

  it('应该执行删除操作', async () => {
    const { deleteCarousel } = await import('@/service/api/carousel');
    deleteCarousel.mockResolvedValue({ data: true });
    
    const wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    await flushPromises();
    await wrapper.vm.handleDelete(1);
    expect(deleteCarousel).toHaveBeenCalledWith(1);
  });
});

describe('CarouselIndex - 状态管理', () => {
  it('应该正确切换选中项', async () => {
    const wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    await flushPromises();
    wrapper.vm.handleSelect({ id: 1 });
    expect(wrapper.vm.selectedId).toBe(1);
  });

  it('应该关闭编辑弹窗', async () => {
    const wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    await flushPromises();
    wrapper.vm.modalVisible = true;
    wrapper.vm.handleCloseModal();
    expect(wrapper.vm.modalVisible).toBe(false);
  });
});

describe('CarouselIndex - 错误处理', () => {
  it('应该处理删除失败', async () => {
    const { deleteCarousel } = await import('@/service/api/carousel');
    deleteCarousel.mockRejectedValue(new Error('删除失败'));
    
    const wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleDelete(1);
    } catch {}
    expect(deleteCarousel).toHaveBeenCalled();
  });

  it('应该处理保存失败', async () => {
    const { saveCarousel } = await import('@/service/api/carousel');
    saveCarousel.mockRejectedValue(new Error('保存失败'));
    
    const wrapper = mount(CarouselIndex, {
      global: { stubs: { 'n-card': true, 'n-spin': true, 'n-space': true } }
    });
    await flushPromises();
    try {
      await wrapper.vm.handleSave({ title: '测试' });
    } catch {}
    expect(saveCarousel).toHaveBeenCalled();
  });
});
