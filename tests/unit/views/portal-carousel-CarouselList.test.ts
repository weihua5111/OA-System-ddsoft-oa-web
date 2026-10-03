/**
 * 轮播图列表 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CarouselList from '@/views/portal/carousel/CarouselList.vue';

vi.mock('@/service/api/carousel', () => ({
  fetchCarouselList: vi.fn(),
  fetchCarouselDetail: vi.fn(),
  saveCarousel: vi.fn(),
  deleteCarousel: vi.fn(),
  updateCarouselStatus: vi.fn()
}));
vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({ success: vi.fn(), error: vi.fn() })
}));

describe('CarouselList - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    wrapper = mount(CarouselList, {
      props: { loading: false, data: [], selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
  });

  it('应该显示轮播图列表标题', () => {
    expect(wrapper.find('.sidebar-title').text()).toContain('轮播图列表');
  });

  it('应该显示新建按钮', () => {
    expect(wrapper.find('button').exists()).toBe(true);
  });

  it('应该显示列表为空提示', () => {
    expect(wrapper.find('.empty-list, n-empty').exists()).toBe(true);
  });

  it('应该渲染侧边栏布局', () => {
    expect(wrapper.find('.carousel-list-layout').exists()).toBe(true);
  });

  it('应该渲染空内容区域', () => {
    expect(wrapper.find('.empty-content').exists()).toBe(true);
  });
});

describe('CarouselList - 数据加载', () => {
  it('应该正确显示轮播图数量', () => {
    const testData = [
      { id: 1, title: '图片1', imageUrl: '/test1.jpg', status: 1 },
      { id: 2, title: '图片2', imageUrl: '/test2.jpg', status: 1 }
    ];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    expect(wrapper.find('.sidebar-title').text()).toContain('(2)');
  });

  it('应该正确渲染选中状态', () => {
    const testData = [{ id: 1, title: '图片1', imageUrl: '/test1.jpg', status: 1 }];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: 1 },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    expect(wrapper.find('.carousel-item.active').exists()).toBe(true);
  });

  it('应该正确显示轮播图项', () => {
    const testData = [{ id: 1, title: '测试图片', imageUrl: '/test.jpg', status: 1 }];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    expect(wrapper.findAll('.carousel-item').length).toBe(1);
  });

  it('应该显示轮播图标题', () => {
    const testData = [{ id: 1, title: '测试轮播图', imageUrl: '/test.jpg', status: 1 }];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    expect(wrapper.find('.item-title').text()).toBe('测试轮播图');
  });

  it('应该正确显示状态标签', () => {
    const testData = [{ id: 1, title: '图片', imageUrl: '/test.jpg', status: 1 }];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    expect(wrapper.find('.n-tag').text()).toBe('显示');
  });
});

describe('CarouselList - 组件交互', () => {
  it('应该触发选择事件', async () => {
    const testData = [{ id: 1, title: '图片', imageUrl: '/test.jpg', status: 1 }];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    await wrapper.find('.carousel-item').trigger('click');
    expect(wrapper.emitted('select')).toBeTruthy();
  });

  it('应该触发新建事件', async () => {
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: [], selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('add')).toBeTruthy();
  });

  it('应该触发编辑事件', async () => {
    const testData = [{ id: 1, title: '图片', imageUrl: '/test.jpg', status: 1 }];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    const editBtn = wrapper.findAll('button').at(0);
    await editBtn?.trigger('click');
    expect(wrapper.emitted('edit')).toBeTruthy();
  });

  it('应该触发删除事件', async () => {
    const testData = [{ id: 1, title: '图片', imageUrl: '/test.jpg', status: 1 }];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    const deleteBtn = wrapper.findAll('button').at(1);
    await deleteBtn?.trigger('click');
    expect(wrapper.emitted('delete')).toBeTruthy();
  });
});

describe('CarouselList - 状态管理', () => {
  it('应该正确计算选中行', () => {
    const testData = [
      { id: 1, title: '图片1', imageUrl: '/test1.jpg', status: 1 },
      { id: 2, title: '图片2', imageUrl: '/test2.jpg', status: 1 }
    ];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: 1 },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    expect(wrapper.vm.selectedRow).toEqual(testData[0]);
  });

  it('应该正确处理无选中行', () => {
    const testData = [{ id: 1, title: '图片', imageUrl: '/test.jpg', status: 1 }];
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: testData, selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    expect(wrapper.vm.selectedRow).toBeUndefined();
  });

  it('应该正确处理加载状态', () => {
    const wrapper = mount(CarouselList, {
      props: { loading: true, data: [], selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    expect(wrapper.props('loading')).toBe(true);
  });
});

describe('CarouselList - 工具函数', () => {
  it('应该正确处理HTTP URL', () => {
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: [], selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    const url = wrapper.vm.getImageUrl('https://example.com/image.jpg');
    expect(url).toBe('https://example.com/image.jpg');
  });

  it('应该正确处理API路径', () => {
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: [], selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    const url = wrapper.vm.getImageUrl('/api/upload/test.jpg');
    expect(url).toBe('/api/upload/test.jpg');
  });

  it('应该正确处理相对路径', () => {
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: [], selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    const url = wrapper.vm.getImageUrl('upload/test.jpg');
    expect(url).toBe('/api/upload/test.jpg');
  });

  it('应该正确处理空字符串', () => {
    const wrapper = mount(CarouselList, {
      props: { loading: false, data: [], selectedId: null },
      global: {
        stubs: { 'n-data-table': true, 'n-button': true, 'n-image': true, 'n-empty': true, 'n-scrollbar': true }
      }
    });
    const url = wrapper.vm.getImageUrl('');
    expect(url).toBe('');
  });
});
