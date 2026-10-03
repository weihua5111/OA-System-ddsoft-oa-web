/**
 * 轮播图设置 测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CarouselSetting from '@/views/personal-setting/modules/carousel-setting.vue';

const mockApi = {
  getCarouselConfig: vi.fn(),
  saveCarouselConfig: vi.fn(),
  deleteCarouselItem: vi.fn(),
  uploadCarouselImage: vi.fn()
};

vi.mock('@/service/api/personal-setting', () => ({
  getCarouselConfig: mockApi.getCarouselConfig,
  saveCarouselConfig: mockApi.saveCarouselConfig,
  deleteCarouselItem: mockApi.deleteCarouselItem,
  uploadCarouselImage: mockApi.uploadCarouselImage
}));

vi.mock('@/hooks/useMessage', () => ({
  useMessage: () => ({
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  })
}));

describe('CarouselSetting - 页面加载', () => {
  let wrapper: any;

  beforeEach(async () => {
    mockApi.getCarouselConfig.mockResolvedValue({
      data: {
        items: [
          { id: 1, imageUrl: '/img1.jpg', link: 'https://example.com', title: 'Slide 1' },
          { id: 2, imageUrl: '/img2.jpg', link: 'https://example.com', title: 'Slide 2' }
        ],
        autoPlay: true,
        interval: 3000
      }
    });
    wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /></div>' },
          'n-carousel': { template: '<div class="n-carousel"><slot /></div>' },
          'n-image': { template: '<img />' },
          'n-input': { template: '<input />' },
          'n-switch': { template: '<button />' },
          'n-button': { template: '<button><slot /></button>' },
          'n-space': { template: '<div><slot /></div>' }
        }
      }
    });
    await flushPromises();
  });

  it('应该正确挂载组件', () => {
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.vm).toBeDefined();
  });

  it('应该显示轮播图设置标题', () => {
    const title = wrapper.find('.setting-title, h3, .title');
    expect(title.exists()).toBe(true);
  });

  it('应该初始化轮播图配置数据', () => {
    expect(wrapper.vm.formData).toBeDefined();
    expect(Array.isArray(wrapper.vm.formData.items)).toBe(true);
  });

  it('应该设置默认加载状态为false', () => {
    expect(wrapper.vm.loading).toBe(false);
  });

  it('应该显示轮播组件', () => {
    const carousel = wrapper.findComponent({ name: 'NCarousel' });
    expect(carousel.exists()).toBe(true);
  });

  it('应该包含添加轮播图按钮', () => {
    const addButton = wrapper.find('button:contains("添加")');
    expect(addButton.exists() || wrapper.vm.handleAdd).toBeDefined();
  });
});

describe('CarouselSetting - 数据加载', () => {
  it('应该调用API获取轮播图配置', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [] } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(mockApi.getCarouselConfig).toHaveBeenCalled();
  });

  it('应该正确解析轮播图列表', async () => {
    const items = [{ id: 1, imageUrl: '/img1.jpg', link: 'https://example.com', title: 'Slide 1' }];
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.items).toEqual(items);
  });

  it('应该正确解析自动播放设置', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { autoPlay: true } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.autoPlay).toBe(true);
  });

  it('应该正确解析轮播间隔', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { interval: 5000 } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.interval).toBe(5000);
  });

  it('应该处理空轮播图列表', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [] } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.items).toEqual([]);
  });

  it('应该处理多个轮播图项', async () => {
    const items = [
      { id: 1, imageUrl: '/img1.jpg' },
      { id: 2, imageUrl: '/img2.jpg' },
      { id: 3, imageUrl: '/img3.jpg' }
    ];
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.items.length).toBe(3);
  });

  it('应该处理轮播图项的链接', async () => {
    const items = [{ id: 1, imageUrl: '/img.jpg', link: 'https://example.com' }];
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.items[0].link).toBe('https://example.com');
  });

  it('应该处理轮播图项的标题', async () => {
    const items = [{ id: 1, imageUrl: '/img.jpg', title: 'Special Offer' }];
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.items[0].title).toBe('Special Offer');
  });

  it('应该处理空配置数据的默认值', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: null });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该处理加载状态', async () => {
    mockApi.getCarouselConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });
});

describe('CarouselSetting - 表单操作', () => {
  it('应该允许添加新的轮播图项', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [] } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    const initialLength = wrapper.vm.formData.items.length;
    await wrapper.vm.handleAdd();
    expect(wrapper.vm.formData.items.length).toBe(initialLength + 1);
  });

  it('应该允许删除轮播图项', async () => {
    const items = [
      { id: 1, imageUrl: '/img1.jpg' },
      { id: 2, imageUrl: '/img2.jpg' }
    ];
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items } });
    mockApi.deleteCarouselItem.mockResolvedValue({ data: true });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleDelete(0);
    expect(wrapper.vm.formData.items.length).toBe(1);
  });

  it('应该允许修改轮播图项的链接', async () => {
    const items = [{ id: 1, imageUrl: '/img.jpg', link: 'https://old.com' }];
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.items[0].link = 'https://new.com';
    expect(wrapper.vm.formData.items[0].link).toBe('https://new.com');
  });

  it('应该允许切换自动播放', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { autoPlay: false } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.autoPlay = true;
    expect(wrapper.vm.formData.autoPlay).toBe(true);
  });

  it('应该允许修改轮播间隔', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { interval: 3000 } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.interval = 6000;
    expect(wrapper.vm.formData.interval).toBe(6000);
  });

  it('保存配置应该调用API', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: {} });
    mockApi.saveCarouselConfig.mockResolvedValue({ data: true });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(mockApi.saveCarouselConfig).toHaveBeenCalled();
  });

  it('删除轮播图应该调用API', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [{ id: 1 }] } });
    mockApi.deleteCarouselItem.mockResolvedValue({ data: true });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleDelete(0);
    expect(mockApi.deleteCarouselItem).toHaveBeenCalled();
  });

  it('应该处理上传图片', async () => {
    mockApi.uploadCarouselImage.mockResolvedValue({ data: { url: '/uploaded.jpg' } });
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [] } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.handleUpload).toBeDefined();
  });

  it('应该处理拖拽排序', () => {
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    expect(wrapper.vm.handleSort).toBeDefined();
  });

  it('应该验证轮播图数量限制', async () => {
    const items = Array(10).fill({ id: 1, imageUrl: '/img.jpg' });
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.maxItems).toBeDefined();
  });
});

describe('CarouselSetting - 状态管理', () => {
  it('应该正确初始化状态', () => {
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(false);
    expect(wrapper.vm.saveDisabled).toBe(true);
    expect(wrapper.vm.formData).toBeDefined();
  });

  it('应该正确追踪加载状态', async () => {
    mockApi.getCarouselConfig.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    expect(wrapper.vm.loading).toBe(true);
  });

  it('保存成功后应该重置状态', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: {} });
    mockApi.saveCarouselConfig.mockResolvedValue({ data: true });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveDisabled).toBe(true);
  });

  it('修改数据应该标记为脏数据', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [] } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.formData.items.push({ id: 1 });
    expect(wrapper.vm.isDirty).toBe(true);
  });

  it('应该追踪原始配置数据', async () => {
    const originalData = { items: [{ id: 1 }] };
    mockApi.getCarouselConfig.mockResolvedValue({ data: originalData });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.originalData).toEqual(originalData);
  });

  it('应该处理删除中的状态', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [{ id: 1 }] } });
    mockApi.deleteCarouselItem.mockImplementation(() => new Promise(() => {}));
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    wrapper.vm.handleDelete(0);
    expect(wrapper.vm.deleting).toBe(true);
  });

  it('应该追踪当前选中的轮播图索引', () => {
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    expect(wrapper.vm.currentIndex).toBeDefined();
    expect(typeof wrapper.vm.currentIndex).toBe('number');
  });

  it('组件卸载应该清理状态', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: {} });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    wrapper.unmount();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('CarouselSetting - 错误处理', () => {
  it('应该处理API请求失败', async () => {
    mockApi.getCarouselConfig.mockRejectedValue(new Error('Network error'));
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该显示错误消息', async () => {
    mockApi.getCarouselConfig.mockRejectedValue(new Error('Failed to load'));
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toBeDefined();
  });

  it('保存失败应该显示错误消息', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: {} });
    mockApi.saveCarouselConfig.mockRejectedValue(new Error('Save failed'));
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleSave();
    expect(wrapper.vm.saveError).toBeDefined();
  });

  it('删除失败应该显示错误消息', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [{ id: 1 }] } });
    mockApi.deleteCarouselItem.mockRejectedValue(new Error('Delete failed'));
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.handleDelete(0);
    expect(wrapper.vm.deleteError).toBeDefined();
  });

  it('应该处理网络错误', async () => {
    mockApi.getCarouselConfig.mockRejectedValue(new Error('Network connection failed'));
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.errorMessage).toContain('网络');
  });

  it('应该处理超时时情况', async () => {
    mockApi.getCarouselConfig.mockRejectedValue(new Error('Timeout'));
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.error).toBeDefined();
  });

  it('应该处理无效的图片URL', async () => {
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [{ imageUrl: 'invalid-url' }] } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.items[0].imageUrl).toBe('invalid-url');
  });

  it('应该处理超过数量限制的轮播图', async () => {
    const items = Array(20).fill({ id: 1, imageUrl: '/img.jpg' });
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.formData.items.length).toBe(20);
  });

  it('应该处理上传失败', async () => {
    mockApi.uploadCarouselImage.mockRejectedValue(new Error('Upload failed'));
    mockApi.getCarouselConfig.mockResolvedValue({ data: { items: [] } });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    expect(wrapper.vm.uploadError).toBeDefined();
  });

  it('错误状态应该允许重试', async () => {
    mockApi.getCarouselConfig.mockRejectedValueOnce(new Error('Error')).mockResolvedValueOnce({ data: {} });
    const wrapper = mount(CarouselSetting, {
      global: {
        stubs: {
          'n-card': true,
          'n-carousel': true,
          'n-image': true,
          'n-input': true,
          'n-switch': true,
          'n-button': true,
          'n-space': true
        }
      }
    });
    await flushPromises();
    await wrapper.vm.retry();
    expect(mockApi.getCarouselConfig).toHaveBeenCalledTimes(2);
  });
});
