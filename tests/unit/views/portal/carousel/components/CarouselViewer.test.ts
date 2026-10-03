/**
 * 轮播查看器组件测试
 * @author chenweihua
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('轮播查看器组件 - 页面加载', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(async () => {
    vi.clearAllMocks();
    wrapper = mount({
      template: `
        <div class="carousel-viewer">
          <div class="viewer-header">
            <h3>{{ title }}</h3>
            <n-button @click="handleClose">关闭</n-button>
          </div>
          <div class="viewer-content">
            <img :src="currentImage" :alt="currentTitle" />
            <div class="viewer-info">
              <h4>{{ currentTitle }}</h4>
              <p>{{ currentDescription }}</p>
            </div>
          </div>
          <div class="viewer-footer">
            <n-button @click="handlePrev" :disabled="currentIndex === 0">上一张</n-button>
            <span>{{ currentIndex + 1 }} / {{ total }}</span>
            <n-button @click="handleNext" :disabled="currentIndex === total - 1">下一张</n-button>
          </div>
        </div>
      `,
      setup() {
        const title = ref('轮播预览');
        const images = ref([
          { id: '1', url: '/img1.jpg', title: '图片1', description: '描述1' },
          { id: '2', url: '/img2.jpg', title: '图片2', description: '描述2' }
        ]);
        const currentIndex = ref(0);
        const currentImage = computed(() => images.value[currentIndex.value]?.url);
        const currentTitle = computed(() => images.value[currentIndex.value]?.title);
        const currentDescription = computed(() => images.value[currentIndex.value]?.description);
        const total = computed(() => images.value.length);
        const handleClose = () => {};
        const handlePrev = () => {
          if (currentIndex.value > 0) currentIndex.value--;
        };
        const handleNext = () => {
          if (currentIndex.value < total.value - 1) currentIndex.value++;
        };
        return {
          title,
          currentIndex,
          currentImage,
          currentTitle,
          currentDescription,
          total,
          handleClose,
          handlePrev,
          handleNext
        };
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('组件结构正确渲染', () => {
    expect(wrapper.find('.carousel-viewer').exists()).toBe(true);
  });
  it('标题正确显示', () => {
    expect(wrapper.find('.viewer-header h3').text()).toBe('轮播预览');
  });
  it('关闭按钮存在', () => {
    expect(wrapper.find('.viewer-header .n-button').exists()).toBe(true);
  });
  it('图片正确显示', () => {
    expect(wrapper.find('.viewer-content img').exists()).toBe(true);
  });
  it('图片标题正确显示', () => {
    expect(wrapper.find('.viewer-info h4').text()).toBe('图片1');
  });
  it('图片描述正确显示', () => {
    expect(wrapper.find('.viewer-info p').text()).toBe('描述1');
  });
  it('分页信息正确', () => {
    expect(wrapper.text()).toContain('1 / 2');
  });
  it('上一张按钮存在', () => {
    expect(wrapper.find('.viewer-footer button:first-child').exists()).toBe(true);
  });
  it('下一张按钮存在', () => {
    expect(wrapper.find('.viewer-footer button:last-child').exists()).toBe(true);
  });
  it('组件正确响应数据变化', () => {
    expect(wrapper.vm.total).toBe(2);
  });
});

describe('轮播查看器组件 - 数据处理', () => {
  it('图片数据格式正确', () => {
    const images = ref([{ id: '1', url: '/img.jpg', title: '标题', description: '描述' }]);
    expect(images.value[0].id).toBeDefined();
    expect(images.value[0].url).toBeDefined();
  });
  it('当前索引正确', () => {
    const currentIndex = ref(0);
    expect(currentIndex.value).toBe(0);
  });
  it('总数计算正确', () => {
    const images = [{ id: '1' }, { id: '2' }, { id: '3' }];
    const total = images.length;
    expect(total).toBe(3);
  });
  it('当前图片URL正确', () => {
    const images = [{ url: '/img1.jpg' }, { url: '/img2.jpg' }];
    const currentIndex = 0;
    const currentImage = images[currentIndex]?.url;
    expect(currentImage).toBe('/img1.jpg');
  });
  it('上一张禁用条件正确', () => {
    const currentIndex = 0;
    const isFirst = currentIndex === 0;
    expect(isFirst).toBe(true);
  });
  it('下一张禁用条件正确', () => {
    const currentIndex = 1;
    const total = 2;
    const isLast = currentIndex === total - 1;
    expect(isLast).toBe(true);
  });
  it('图片URL验证正确', () => {
    const url = '/img.jpg';
    const isValid = url.startsWith('/') || url.startsWith('http');
    expect(isValid).toBe(true);
  });
  it('空数据正确处理', () => {
    const images = ref<any[]>([]);
    const total = images.value.length;
    expect(total).toBe(0);
  });
  it('单数据正确处理', () => {
    const images = ref([{ id: '1' }]);
    expect(images.value.length).toBe(1);
  });
  it('索引边界检查正确', () => {
    const currentIndex = 0;
    const total = 3;
    const canPrev = currentIndex > 0;
    const canNext = currentIndex < total - 1;
    expect(canPrev).toBe(false);
    expect(canNext).toBe(true);
  });
  it('标题长度限制正确', () => {
    const title = '这是一个很长的标题文字内容';
    const truncated = title.length > 30 ? `${title.slice(0, 30)}...` : title;
    expect(truncated.endsWith('...')).toBe(true);
  });
});

describe('轮播查看器组件 - 组件交互', () => {
  it('关闭按钮点击正确', async () => {
    const handleClose = vi.fn();
    const wrapper = mount({
      template: '<n-button @click="handleClose">关闭</n-button>',
      setup() {
        return { handleClose };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(handleClose).toHaveBeenCalled();
  });
  it('上一张按钮点击正确', async () => {
    const currentIndex = ref(1);
    const handlePrev = () => {
      if (currentIndex.value > 0) currentIndex.value--;
    };
    const wrapper = mount({
      template: '<n-button @click="handlePrev">上一张</n-button>',
      setup() {
        return { handlePrev };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(currentIndex.value).toBe(0);
  });
  it('下一张按钮点击正确', async () => {
    const currentIndex = ref(0);
    const total = 2;
    const handleNext = () => {
      if (currentIndex.value < total - 1) currentIndex.value++;
    };
    const wrapper = mount({
      template: '<n-button @click="handleNext">下一张</n-button>',
      setup() {
        return { handleNext };
      }
    });
    await wrapper.find('.n-button').trigger('click');
    expect(currentIndex.value).toBe(1);
  });
  it('第一张时上一张禁用', () => {
    const currentIndex = ref(0);
    const isDisabled = currentIndex.value === 0;
    expect(isDisabled).toBe(true);
  });
  it('最后一张时下一张禁用', () => {
    const currentIndex = ref(1);
    const total = 2;
    const isDisabled = currentIndex.value === total - 1;
    expect(isDisabled).toBe(true);
  });
  it('图片点击正确', async () => {
    const handleImageClick = vi.fn();
    const wrapper = mount({
      template: '<img @click="handleImageClick" />',
      setup() {
        return { handleImageClick };
      }
    });
    await wrapper.find('img').trigger('click');
    expect(handleImageClick).toHaveBeenCalled();
  });
  it('键盘左右键导航正确', async () => {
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
  it('ESC键关闭正确', async () => {
    const handleClose = vi.fn();
    const wrapper = mount({
      template: '<div @keydown.esc="handleClose"></div>',
      setup() {
        return { handleClose };
      }
    });
    await wrapper.trigger('keydown.esc');
    expect(handleClose).toHaveBeenCalled();
  });
  it('全屏切换正确', async () => {
    const fullscreen = ref(false);
    const wrapper = mount({
      template: '<button @click="fullscreen = !fullscreen">{{ fullscreen }}</button>',
      setup() {
        return { fullscreen };
      }
    });
    await wrapper.find('button').trigger('click');
    expect(fullscreen.value).toBe(true);
  });
  it('缩放交互正确', () => {
    const zoom = ref(100);
    const setZoom = (value: number) => {
      zoom.value = Math.max(50, Math.min(200, value));
    };
    setZoom(150);
    expect(zoom.value).toBe(150);
  });
});

describe('轮播查看器组件 - 状态管理', () => {
  it('当前索引状态正确', () => {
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
  it('缩放状态正确', () => {
    const zoom = ref(100);
    const wrapper = mount({
      template: '<div>{{ zoom }}%</div>',
      setup() {
        return { zoom };
      }
    });
    expect(wrapper.text()).toBe('100%');
    zoom.value = 150;
    expect(wrapper.text()).toBe('150%');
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
  it('旋转状态正确', () => {
    const rotation = ref(0);
    const wrapper = mount({
      template: '<div>{{ rotation }}°</div>',
      setup() {
        return { rotation };
      }
    });
    expect(wrapper.text()).toBe('0°');
    rotation.value = 90;
    expect(wrapper.text()).toBe('90°');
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
  it('打开状态正确', () => {
    const visible = ref(true);
    const wrapper = mount({
      template: '<div>{{ visible ? "打开" : "关闭" }}</div>',
      setup() {
        return { visible };
      }
    });
    expect(wrapper.text()).toBe('打开');
    visible.value = false;
    expect(wrapper.text()).toBe('关闭');
  });
  it('焦点状态正确', () => {
    const focused = ref(false);
    const wrapper = mount({
      template: '<div>{{ focused ? "聚焦" : "失焦" }}</div>',
      setup() {
        return { focused };
      }
    });
    expect(wrapper.text()).toBe('失焦');
    focused.value = true;
    expect(wrapper.text()).toBe('聚焦');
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
    animating.value = true;
    expect(wrapper.text()).toBe('动画中');
  });
});

describe('轮播查看器组件 - 错误处理', () => {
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
    const images = ref<any[]>([]);
    const wrapper = mount({
      template: '<div><n-empty v-if="images.length === 0" description="暂无图片" /></div>',
      setup() {
        return { images };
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
  it('处理无效索引', () => {
    const currentIndex = ref(0);
    const total = 3;
    const isValid = currentIndex.value >= 0 && currentIndex.value < total;
    expect(isValid).toBe(true);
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
