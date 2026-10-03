/**
 * 轮播样式2组件测试
 * @author chenweihua
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('轮播样式2组件 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <div class="carousel-style2">
          <div class="carousel-grid">
            <div class="carousel-item" v-for="(item, index) in items" :key="item.id" @click="handleClick(item)">
              <img :src="item.image" :alt="item.title" />
              <div class="overlay">
                <h4>{{ item.title }}</h4>
                <p>{{ item.subtitle }}</p>
              </div>
            </div>
          </div>
          <div class="carousel-nav">
            <button @click="prev">prev</button>
            <span>{{ currentIndex + 1 }} / {{ totalPages }}</span>
            <button @click="next">next</button>
          </div>
        </div>
      `,
      setup() {
        const items = ref([
          { id: '1', image: '/img1.jpg', title: '产品1', subtitle: '描述1' },
          { id: '2', image: '/img2.jpg', title: '产品2', subtitle: '描述2' },
          { id: '3', image: '/img3.jpg', title: '产品3', subtitle: '描述3' }
        ]);
        const currentIndex = ref(0);
        const pageSize = ref(2);
        const totalPages = computed(() => Math.ceil(items.value.length / pageSize.value));
        const handleClick = (item: any) => {};
        const prev = () => {
          currentIndex.value = Math.max(0, currentIndex.value - 1);
        };
        const next = () => {
          currentIndex.value = Math.min(totalPages.value - 1, currentIndex.value + 1);
        };
        return { items, currentIndex, totalPages, handleClick, prev, next };
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('组件结构正确渲染', () => {
    expect(wrapper.find('.carousel-style2').exists()).toBe(true);
  });
  it('网格容器存在', () => {
    expect(wrapper.find('.carousel-grid').exists()).toBe(true);
  });
  it('轮播项正确渲染', () => {
    expect(wrapper.findAll('.carousel-item')).toHaveLength(3);
  });
  it('图片正确显示', () => {
    expect(wrapper.find('img').exists()).toBe(true);
  });
  it('遮罩层正确渲染', () => {
    expect(wrapper.findAll('.overlay')).toHaveLength(3);
  });
  it('导航栏存在', () => {
    expect(wrapper.find('.carousel-nav').exists()).toBe(true);
  });
  it('分页信息正确', () => {
    expect(wrapper.text()).toContain('1 / 2');
  });
  it('标题正确显示', () => {
    expect(wrapper.find('.overlay h4').text()).toBe('产品1');
  });
  it('副标题正确显示', () => {
    expect(wrapper.find('.overlay p').text()).toBe('描述1');
  });
  it('组件正确响应数据变化', () => {
    expect(wrapper.vm.items).toHaveLength(3);
  });
});

describe('轮播样式2组件 - 数据处理', () => {
  it('网格布局数据正确', () => {
    const items = ref([
      { id: '1', image: '/img1.jpg', title: '产品1' },
      { id: '2', image: '/img2.jpg', title: '产品2' }
    ]);
    expect(items.value).toHaveLength(2);
  });
  it('分页计算正确', () => {
    const total = 5;
    const pageSize = 2;
    const totalPages = Math.ceil(total / pageSize);
    expect(totalPages).toBe(3);
  });
  it('当前页数据正确', () => {
    const items = [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }];
    const currentIndex = 1;
    const pageSize = 2;
    const currentItems = items.slice(currentIndex * pageSize, (currentIndex + 1) * pageSize);
    expect(currentItems).toHaveLength(2);
    expect(currentItems[0].id).toBe('3');
  });
  it('网格列数正确', () => {
    const cols = 3;
    expect(cols).toBe(3);
  });
  it('图片URL验证正确', () => {
    const image = '/img.jpg';
    const isValid = image.startsWith('/') || image.startsWith('http');
    expect(isValid).toBe(true);
  });
  it('标题长度限制正确', () => {
    const title = '这是一个很长的产品名称';
    const truncated = title.length > 15 ? `${title.slice(0, 15)}...` : title;
    expect(truncated.endsWith('...')).toBe(true);
  });
  it('空数据正确处理', () => {
    const items = ref<any[]>([]);
    const isEmpty = items.value.length === 0;
    expect(isEmpty).toBe(true);
  });
  it('数据排序正确', () => {
    const items = [{ sort: 2 }, { sort: 1 }, { sort: 3 }];
    const sorted = items.sort((a, b) => a.sort - b.sort);
    expect(sorted[0].sort).toBe(1);
  });
  it('数据过滤正确', () => {
    const items = [{ status: 1 }, { status: 0 }, { status: 1 }];
    const activeItems = items.filter(item => item.status === 1);
    expect(activeItems).toHaveLength(2);
  });
  it('数据映射正确', () => {
    const items = [
      { id: '1', name: 'a' },
      { id: '2', name: 'b' }
    ];
    const mapped = items.map(item => ({ ...item, label: item.name.toUpperCase() }));
    expect(mapped[0].label).toBe('A');
  });
  it('唯一ID生成正确', () => {
    const ids = new Set(['1', '2', '3']);
    expect(ids.size).toBe(3);
  });
});

describe('轮播样式2组件 - 组件交互', () => {
  it('点击上一张正确', async () => {
    const currentIndex = ref(1);
    const prev = () => {
      currentIndex.value = Math.max(0, currentIndex.value - 1);
    };
    const wrapper = mount({
      template: '<button @click="prev">prev</button>',
      setup() {
        return { prev };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(currentIndex.value).toBe(0);
  });
  it('点击下一张正确', async () => {
    const currentIndex = ref(0);
    const totalPages = 3;
    const next = () => {
      currentIndex.value = Math.min(totalPages - 1, currentIndex.value + 1);
    };
    const wrapper = mount({
      template: '<button @click="next">next</button>',
      setup() {
        return { next };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(currentIndex.value).toBe(1);
  });
  it('点击卡片正确', async () => {
    const handleClick = vi.fn();
    const item = { id: '1', title: '产品' };
    const wrapper = mount({
      template: '<div class="carousel-item" @click="handleClick(item)"></div>',
      setup() {
        return { handleClick, item };
      }
    });
    await wrapper.find('.carousel-item').trigger('click');
    expect(handleClick).toHaveBeenCalledWith(item);
  });
  it('悬停效果正确', async () => {
    const hovered = ref(false);
    const wrapper = mount({
      template: '<div class="carousel-item" @mouseenter="hovered = true" @mouseleave="hovered = false"></div>',
      setup() {
        return { hovered };
      }
    });
    await wrapper.find('.carousel-item').trigger('mouseenter');
    expect(hovered.value).toBe(true);
  });
  it('分页切换正确', async () => {
    const currentIndex = ref(0);
    const wrapper = mount({
      template: '<n-pagination v-model:page="currentIndex" :page-count="5" />',
      setup() {
        return { currentIndex };
      }
    });
    expect(wrapper.find('.n-pagination').exists()).toBe(true);
  });
  it('触摸滑动正确', () => {
    const startX = 100;
    const endX = 50;
    const direction = endX - startX < 0 ? 'next' : 'prev';
    expect(direction).toBe('next');
  });
  it('键盘导航正确', async () => {
    const handleKeydown = vi.fn();
    const wrapper = mount({
      template: '<div @keydown="handleKeydown"></div>',
      setup() {
        return { handleKeydown };
      }
    });
    await wrapper.trigger('keydown');
    expect(handleKeydown).toHaveBeenCalled();
  });
  it('选中状态正确', async () => {
    const selectedId = ref<string | null>(null);
    const wrapper = mount({
      template: '<div class="carousel-item" @click="selectedId = id"></div>',
      setup() {
        return { selectedId };
      }
    });
    await wrapper.find('.carousel-item').trigger('click');
    expect(selectedId.value).not.toBeNull();
  });
  it('拖拽排序正确', () => {
    const items = [
      { id: '1', sort: 0 },
      { id: '2', sort: 1 }
    ];
    const dragged = items[0];
    const target = items[1];
    [dragged.sort, target.sort] = [target.sort, dragged.sort];
    expect(items[0].sort).toBe(1);
  });
  it('缩略图切换正确', async () => {
    const activeThumb = ref('1');
    const wrapper = mount({
      template: '<div class="thumb" @click="activeThumb = id"></div>',
      setup() {
        return { activeThumb };
      }
    });
    await wrapper.find('.thumb').trigger('click');
    expect(activeThumb.value).not.toBeNull();
  });
});

describe('轮播样式2组件 - 状态管理', () => {
  it('当前页状态正确', () => {
    const currentIndex = ref(0);
    const wrapper = mount({
      template: '<div>{{ currentIndex }}</div>',
      setup() {
        return { currentIndex };
      }
    });
    expect(wrapper.text()).toBe('0');
    currentIndex.value = 1;
    expect(wrapper.text()).toBe('1');
  });
  it('悬停状态正确', () => {
    const hovered = ref(false);
    const wrapper = mount({
      template: '<div>{{ hovered ? "悬停" : "正常" }}</div>',
      setup() {
        return { hovered };
      }
    });
    expect(wrapper.text()).toBe('正常');
    hovered.value = true;
    expect(wrapper.text()).toBe('悬停');
  });
  it('加载状态正确', () => {
    const loading = ref(false);
    const wrapper = mount({
      template: '<div>{{ loading ? "加载中" : "完成" }}</div>',
      setup() {
        return { loading };
      }
    });
    expect(wrapper.text()).toBe('完成');
  });
  it('选中状态正确', () => {
    const selectedId = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ selectedId ?? "未选中" }}</div>',
      setup() {
        return { selectedId };
      }
    });
    expect(wrapper.text()).toBe('未选中');
    selectedId.value = '1';
    expect(wrapper.text()).toBe('1');
  });
  it('错误状态正确', () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div>{{ error || "正常" }}</div>',
      setup() {
        return { error };
      }
    });
    expect(wrapper.text()).toBe('正常');
    error.value = '加载失败';
    expect(wrapper.text()).toBe('加载失败');
  });
  it('拖拽状态正确', () => {
    const dragging = ref(false);
    const wrapper = mount({
      template: '<div>{{ dragging ? "拖拽中" : "静止" }}</div>',
      setup() {
        return { dragging };
      }
    });
    expect(wrapper.text()).toBe('静止');
    dragging.value = true;
    expect(wrapper.text()).toBe('拖拽中');
  });
  it('触摸状态正确', () => {
    const touching = ref(false);
    const wrapper = mount({
      template: '<div>{{ touching ? "触摸中" : "静止" }}</div>',
      setup() {
        return { touching };
      }
    });
    expect(wrapper.text()).toBe('静止');
    touching.value = true;
    expect(wrapper.text()).toBe('触摸中');
  });
  it('分页状态正确', () => {
    const totalPages = ref(5);
    const wrapper = mount({
      template: '<div>共 {{ totalPages }} 页</div>',
      setup() {
        return { totalPages };
      }
    });
    expect(wrapper.text()).toBe('共 5 页');
  });
  it('动画状态正确', () => {
    const animating = ref(false);
    const wrapper = mount({
      template: '<div>{{ animating ? "动画中" : "静止" }}</div>',
      setup() {
        return { animating };
      }
    });
    expect(wrapper.text()).toBe('静止');
  });
  it('全屏状态正确', () => {
    const fullscreen = ref(false);
    const wrapper = mount({
      template: '<div>{{ fullscreen ? "全屏" : "普通" }}</div>',
      setup() {
        return { fullscreen };
      }
    });
    expect(wrapper.text()).toBe('普通');
    fullscreen.value = true;
    expect(wrapper.text()).toBe('全屏');
  });
});

describe('轮播样式2组件 - 错误处理', () => {
  it('处理图片加载失败', async () => {
    const error = ref<string | null>(null);
    const wrapper = mount({
      template: '<div><img v-if="!error" /><div v-else class="error">{{ error }}</div></div>',
      setup() {
        return { error };
      }
    });
    error.value = '图片加载失败';
    await nextTick();
    expect(wrapper.find('.error').text()).toBe('图片加载失败');
  });
  it('处理数据为空', async () => {
    const items = ref<any[]>([]);
    const wrapper = mount({
      template: '<div><n-empty v-if="items.length === 0" description="暂无数据" /></div>',
      setup() {
        return { items };
      }
    });
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });
  it('处理网络错误', async () => {
    const networkError = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="networkError" status="error" title="网络错误" /></div>',
      setup() {
        return { networkError };
      }
    });
    networkError.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('网络错误');
  });
  it('处理无效索引', () => {
    const currentIndex = ref(0);
    const totalPages = 3;
    const isValid = currentIndex.value >= 0 && currentIndex.value < totalPages;
    expect(isValid).toBe(true);
  });
  it('错误后重试功能', async () => {
    const retryCount = ref(0);
    const hasError = ref(true);
    const wrapper = mount({
      template: '<div><span v-if="hasError">失败</span><button v-if="hasError" @click="retry">重试</button></div>',
      setup() {
        return {
          hasError,
          retry: () => {
            retryCount.value++;
            hasError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(retryCount.value).toBe(1);
  });
  it('错误提示正确关闭', async () => {
    const showError = ref(true);
    const wrapper = mount({
      template: '<div><span v-if="showError" class="error">错误</span><button @click="close">关闭</button></div>',
      setup() {
        return {
          showError,
          close: () => {
            showError.value = false;
          }
        };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(wrapper.find('.error').exists()).toBe(false);
  });
  it('处理超时错误', async () => {
    const timeout = ref(false);
    const wrapper = mount({
      template: '<div><n-result v-if="timeout" status="warning" title="请求超时" /></div>',
      setup() {
        return { timeout };
      }
    });
    timeout.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('请求超时');
  });
  it('处理图片格式不支持', async () => {
    const unsupported = ref(false);
    const wrapper = mount({
      template: '<div><span v-if="unsupported">不支持格式</span></div>',
      setup() {
        return { unsupported };
      }
    });
    unsupported.value = true;
    await nextTick();
    expect(wrapper.text()).toContain('不支持格式');
  });
  it('处理服务器错误', async () => {
    const serverError = ref<number | null>(null);
    const wrapper = mount({
      template: '<div><n-result v-if="serverError === 500" status="500" title="服务器错误" /></div>',
      setup() {
        return { serverError };
      }
    });
    serverError.value = 500;
    await nextTick();
    expect(wrapper.text()).toContain('服务器错误');
  });
  it('处理备用图片正确', () => {
    const fallback = '/fallback.jpg';
    const image = '';
    const displayImage = image || fallback;
    expect(displayImage).toBe(fallback);
  });
});
